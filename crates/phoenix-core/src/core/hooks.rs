//! Runs the user's commands after what an agent did.
//!
//! The user has approved each word for word, and that is their answer where
//! a chat would ask. Whatever is refused there without a question is refused
//! here too, and where nobody watches only what the routine allows runs.

use super::{Core, Shared};
use crate::agent::AgentLauncher;
use crate::merge::command::{Finished, run};
use crate::recorder::now_ms;
use crate::secret::shell_reads_variables;
use crate::session::lock;
use crate::trigger::Triggers;
use phoenix_permission::{SECRET_TOOL, ToolCall, Verdict, named_for_writing};
use phoenix_protocol::{
    Event, EventKind, HOOK_FILE, HookEvent, HookOutcome, HookRun, MergeOutcome,
};
use serde_json::json;
use std::collections::{HashMap, VecDeque};
use std::path::{Path, PathBuf};
use std::time::Duration;
use tokio::sync::watch;

const LONGEST_RUN: Duration = Duration::from_secs(5 * 60);
/// So many wait for one hook at most.
const MOST_WAITING: usize = 200;
/// Holds the file for the command. Its name is an agent's word: put into the
/// command itself, a part of it could be read as another command.
const FILE_VARIABLE: &str = "PHOENIX_HOOK_FILE";

/// Something that sets a hook off.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Firing {
    session_id: String,
    file: Option<PathBuf>,
}

/// What waits for each hook that runs now.
#[derive(Debug, Default)]
pub(crate) struct HookQueues(HashMap<String, VecDeque<Firing>>);

/// The files that tools at work are about to write, by their call.
#[derive(Debug, Default)]
pub struct Writing(HashMap<String, Vec<String>>);

impl Shared {
    fn folder_of(&self, session_id: &str) -> Option<PathBuf> {
        lock(&self.sessions)
            .get(session_id)
            .map(|entry| entry.cwd.clone())
    }

    /// Whether the command may run after what the chat did.
    fn lets_hook_run(&self, session_id: &str, command: &str) -> bool {
        let Some(policy) = self.policy_for(session_id) else {
            return false;
        };
        let input = json!({ "command": command });
        match policy.evaluate(ToolCall {
            tool: SECRET_TOOL,
            input: &input,
        }) {
            Verdict::Allow => true,
            Verdict::Ask(_) => policy.unwatched.is_none(),
            Verdict::Deny(_) => false,
        }
    }
}

impl<L: AgentLauncher> Core<L> {
    pub fn triggers(&self) -> &Triggers {
        &self.shared.triggers
    }

    /// Notes what the event sets off. Returns the hooks that did not run
    /// already: each is to be run with [`Core::run_hook`].
    pub fn set_hooks_off(&self, event: &Event, writing: &mut Writing) -> Vec<String> {
        let (kind, files) = match &event.kind {
            EventKind::ToolStarted {
                tool_use_id,
                tool,
                input,
            } => {
                let files = named_for_writing(tool, input);
                if !files.is_empty() {
                    writing.0.insert(tool_use_id.clone(), files);
                }
                return Vec::new();
            }
            EventKind::ToolFinished {
                tool_use_id,
                is_error,
                ..
            } => match writing.0.remove(tool_use_id) {
                Some(files) if !is_error => (HookEvent::FileWritten, files),
                _ => return Vec::new(),
            },
            EventKind::TurnFinished { .. } => (HookEvent::TurnFinished, Vec::new()),
            EventKind::SessionEnded { .. } => (HookEvent::SessionEnded, Vec::new()),
            _ => return Vec::new(),
        };
        let session_id = &event.session_id;
        let Some(cwd) = self.shared.folder_of(session_id) else {
            return Vec::new();
        };
        let hooks = self.triggers().set_off(kind, &cwd);
        let firings: Vec<Firing> = if kind == HookEvent::FileWritten {
            files
                .iter()
                .map(|file| Firing {
                    session_id: session_id.clone(),
                    file: Some(cwd.join(file)),
                })
                .collect()
        } else {
            vec![Firing {
                session_id: session_id.clone(),
                file: None,
            }]
        };
        let mut queues = lock(&self.shared.hook_queues);
        let mut idle = Vec::new();
        for hook in hooks {
            if !queues.0.contains_key(&hook) {
                idle.push(hook.clone());
            }
            let queue = queues.0.entry(hook).or_default();
            for firing in &firings {
                // What waits already will see the newest of it.
                if queue.len() < MOST_WAITING && !queue.contains(firing) {
                    queue.push_back(firing.clone());
                }
            }
        }
        idle
    }

    /// Runs the hook for all that waits for it, one after the other.
    pub async fn run_hook(&self, id: &str) {
        loop {
            let next = {
                let mut queues = lock(&self.shared.hook_queues);
                let next = queues.0.get_mut(id).and_then(VecDeque::pop_front);
                if next.is_none() {
                    queues.0.remove(id);
                }
                next
            };
            let Some(firing) = next else {
                return;
            };
            let Some(run) = self.run_hook_for(id, &firing).await else {
                continue;
            };
            if let Err(failure) = self.triggers().hook_ran(id, run) {
                eprintln!("phoenix: what became of a hook was not kept: {failure}");
            }
        }
    }

    /// `None` when it is not to run any more.
    async fn run_hook_for(&self, id: &str, firing: &Firing) -> Option<HookRun> {
        let draft = self.triggers().hook_to_run(id)?;
        let at_ms = now_ms();
        let without_output = |outcome| HookRun {
            at_ms,
            outcome,
            output: String::new(),
        };
        let command = with_file(&draft.command);
        if !self.shared.lets_hook_run(&firing.session_id, &command) {
            return Some(without_output(HookOutcome::Refused));
        }
        if command != draft.command && !shell_reads_variables() {
            return Some(without_output(HookOutcome::NotStarted));
        }
        let file = firing.file.as_deref().map(for_the_shell);
        let variables: Vec<(&str, &str)> = file
            .iter()
            .map(|file| (FILE_VARIABLE, file.as_str()))
            .collect();
        // Nobody stops it before its time.
        let (_nobody, mut halt) = watch::channel(None);
        let Finished {
            outcome, output, ..
        } = run(
            &command,
            &variables,
            Path::new(&draft.folder),
            LONGEST_RUN,
            &mut halt,
        )
        .await;
        let outcome = match outcome {
            MergeOutcome::Passed => HookOutcome::Passed,
            MergeOutcome::Failed { code } => HookOutcome::Failed { code },
            MergeOutcome::TimedOut => HookOutcome::TimedOut,
            _ => HookOutcome::NotStarted,
        };
        Some(HookRun {
            at_ms,
            outcome,
            output,
        })
    }
}

/// The command as the shell gets it: the file is one word there, whatever
/// stands in its name.
fn with_file(command: &str) -> String {
    let bare = format!("${FILE_VARIABLE}");
    command
        .replace(&format!("\"{HOOK_FILE}\""), &format!("\"{bare}\""))
        .replace(HOOK_FILE, &format!("\"{bare}\""))
}

/// Git Bash takes a backslash for something else.
fn for_the_shell(file: &Path) -> String {
    let file = file.to_string_lossy();
    if cfg!(windows) {
        file.replace('\\', "/")
    } else {
        file.into_owned()
    }
}
