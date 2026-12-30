//! Decides what happens to a tool call before anyone is asked.
//!
//! Order: floor rules, which hold until the user opens them and are asked
//! about each time then, then the ceiling of the policy file, then the user's
//! restricting rules, then what the user has allowed, then the mode.
//! Anything not understood is asked.

use crate::ceiling::{Ceiling, OWN_SERVER};
use crate::command::{arguments, is_destructive, is_on_safe_list, only_reads, reaches_out};
use crate::grants::{Access, SessionGrant};
use crate::paths::{
    ends_up_inside, is_agent_folder, is_inside, leads_inside, names_agent_definitions,
    names_policy_place, needs_a_look_every_time, normalised, readings, resolved, searched_folder,
    sign_in_files, text_fields, unified,
};
use crate::rule::CommandRule;
use crate::saved::SavedGrant;
use crate::site::site_of;
use crate::unwatched::UnwatchedRules;
use phoenix_git::is_secret;
use phoenix_protocol::{
    AgentKind, AgentPermissions, FileMode, KeptClosed, MemoryTool, PlanTool, Risk, RoomTool,
    RuleDecision, ShellMode, VaultTool,
};
use serde_json::{Value, json};
use std::collections::BTreeSet;
use std::path::{Component, Path, PathBuf};

/// Codex's shell command, as its app server names the item.
pub const CODEX_COMMAND_TOOL: &str = "commandExecution";
/// Codex's change of one or more files, listed in `input.changes[].path`.
pub const CODEX_FILE_CHANGE_TOOL: &str = "fileChange";
/// Tools that run a shell command given in `input.command`.
pub(crate) const SHELL_TOOLS: &[&str] = &["Bash", "PowerShell"];
/// Phoenix's own tool that runs a command with secrets the user types in.
/// Its card is the question, so the call itself is not asked twice.
pub const SECRET_TOOL: &str = "mcp__phoenix__run_with_secret";
/// Phoenix's own tool that shows a small page in the chat. It permits
/// nothing and reads nothing.
const SHOW_TOOL: &str = "mcp__phoenix__show_app";
/// Phoenix's own tool that shows the user a draft of settings. It changes
/// none of them: only the user saves a draft.
const DRAFT_TOOL: &str = "mcp__phoenix__propose_settings";
/// Phoenix's own tool that gives the text of a skill, from Phoenix's folder or
/// from those the agent's program reads by itself.
const SKILL_TOOL: &str = "mcp__phoenix__use_skill";
/// Phoenix's own tool that shows the user a skill made of finished work. Only
/// the user adds it.
const SUGGEST_TOOL: &str = "mcp__phoenix__suggest_skill";
/// The same for an agent of the user's, and for skills on GitHub, where
/// Phoenix looks only at an address the user wrote or said yes to.
const SUGGEST_AGENT_TOOL: &str = "mcp__phoenix__suggest_agent";
const SUGGEST_SKILLS_FROM_TOOL: &str = "mcp__phoenix__suggest_skills_from";
/// Phoenix's own tool that tells an agent the user speaks with the weather of
/// a town. Only the town's name and the days leave the computer, so nobody is
/// asked; it is the web all the same to an agent that may not use that.
const WEATHER_TOOL: &str = "mcp__phoenix__weather";
/// Phoenix's own tools for threads. A thread is held by the settings its chat
/// is, so to start one opens nothing.
const START_THREAD_TOOL: &str = "mcp__phoenix__start_thread";
const READ_THREADS_TOOL: &str = "mcp__phoenix__read_threads";
/// Phoenix's own tools for the documents beside a chat. They are no files and
/// stay in the chat's record.
const WRITE_DOCUMENT_TOOL: &str = "mcp__phoenix__write_document";
const READ_DOCUMENT_TOOL: &str = "mcp__phoenix__read_document";
/// Tools that change a file named in the input.
const FILE_WRITE_TOOLS: &[&str] = &["Write", "Edit", "MultiEdit", "NotebookEdit"];
const FILE_PATH_FIELDS: &[&str] = &["file_path", "notebook_path"];
/// Tools that show the agent what is in files.
const FILE_READ_TOOLS: &[&str] = &["Read", "Glob", "Grep", "LS", "NotebookRead"];
/// The tool that shows the contents of every file below a folder.
const CONTENT_SEARCH_TOOL: &str = "Grep";
/// The tool that lists the files a pattern matches.
const FILE_SEARCH_TOOL: &str = "Glob";
const WEB_TOOLS: &[&str] = &[PAGE_TOOL, WEB_SEARCH_TOOL];
/// The tool that opens the web page in `input.url`.
const PAGE_TOOL: &str = "WebFetch";
/// The tool that looks for `input.query` on the web.
pub const WEB_SEARCH_TOOL: &str = "WebSearch";
/// What a person would look for is no longer; more of it may be a file.
const LONGEST_SEARCH: usize = 200;
/// Tools that touch nothing but the agent's own notes and what it shows.
const HARMLESS_TOOLS: &[&str] = &[
    "TaskCreate",
    "TaskGet",
    "TaskList",
    "TaskUpdate",
    "TodoWrite",
    "ToolSearch",
    SHOW_TOOL,
    DRAFT_TOOL,
    SKILL_TOOL,
    SUGGEST_TOOL,
    SUGGEST_AGENT_TOOL,
    SUGGEST_SKILLS_FROM_TOOL,
    START_THREAD_TOOL,
    READ_THREADS_TOOL,
    WRITE_DOCUMENT_TOOL,
    READ_DOCUMENT_TOOL,
];
/// Those of them that are the agent's own list of what it does, and its look
/// for what tools there are.
const LIST_TOOLS: &[&str] = &[
    "TaskCreate",
    "TaskGet",
    "TaskList",
    "TaskUpdate",
    "TodoWrite",
    "ToolSearch",
];
/// Claude's tool for asking the user something with choices.
pub const QUESTION_TOOL: &str = "AskUserQuestion";
/// Where the agent CLIs keep their sign-in. No tool call that names one may
/// run, in any mode. A shell can still reach a file without naming it (through
/// a wildcard or a script); only the system's own file permissions stop that.
const CREDENTIAL_PATH_MARKERS: &[&str] = &[
    ".claude/.credentials",
    ".codex/auth.json",
    ".gemini/oauth_creds",
    ".gemini/gemini-credentials",
];
/// The same files as a command may name them: the folder in one place, the
/// file in another.
const CREDENTIAL_PATH_PARTS: &[(&str, &str)] = &[
    (".claude", ".credentials"),
    (".codex", "auth.json"),
    (".gemini", "oauth_creds"),
    (".gemini", "gemini-credentials"),
];
/// The packaged app's data folder (the app identifier) as a path part:
/// `%APPDATA%\app.phoenix.desktop`, `~/.local/share/app.phoenix.desktop`.
/// The leading separator keeps a bare mention, as in a search, allowed.
const PHOENIX_DATA_MARKER: &str = "/app.phoenix.desktop";
/// Phoenix's tool for the windows of other programs.
pub const COMPUTER_TOOL: &str = "mcp__phoenix__use_computer";
/// `.env.example` and the like stand in most projects for everybody to read.
const FORMS_TO_FILL_IN: &[&str] = &[".example", ".sample", ".template", ".dist"];
/// How code names the environment, as in `process.env`; no file is meant.
const ENVIRONMENT_IN_CODE: &[&str] = &["process.env", "meta.env"];
/// Phoenix's tool for a browser of the agent's own.
pub const BROWSER_TOOL: &str = "mcp__phoenix__use_browser";
/// Phoenix's tool for the user's phone.
pub const PHONE_TOOL: &str = "mcp__phoenix__use_phone";
/// Input fields that name a file or folder.
const PATH_FIELDS: &[&str] = &["file_path", "notebook_path", "path"];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DenyReason {
    /// What agents are kept from in every mode, and the user has not opened.
    Floor,
    /// The policy file of the computer does not allow it.
    PolicyFile,
    /// A rule the user wrote.
    UserRule,
    /// The agent's definition closes what the call needs.
    Permission,
    /// The user has not opened the vault this far to the agent.
    Vault,
    /// The user has the memory off, or the session has no project.
    Memory,
    /// The project's room is closed, or the session has no project.
    Room,
    /// Agents may not work in other programs, or not in a turn that another
    /// agent asked for.
    Computer,
    /// The user has not opened that program to the chat.
    ProgramClosed,
    /// The user lets the chat only look at that program and point in it.
    OnlyShown,
    /// What is typed there is hidden.
    PasswordField,
    /// The user has the browser of the agents off.
    Browser,
    /// Only the user writes in a field for a password, a code or a payment.
    SecretField,
    /// No phone of the user's is there that agents may work on.
    Phone,
    /// The call leads out of the one folder the session may use.
    Outside,
    /// The user wants a plan first, and none is approved.
    NoPlan,
    /// No unfinished step of the approved plan names the file.
    NotInPlan,
    /// No rule of the routine names it, and the user wants no question then.
    Unnamed,
}

/// What the plan of the session lets through. It only ever holds back: what
/// it lets through is still decided on like any other call.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub enum PlanGate {
    /// The user wants no plan.
    #[default]
    Off,
    /// None is approved: what is not known to only read is refused.
    Closed,
    /// The paths the unfinished steps of the approved plan name.
    Approved(Vec<String>),
}

/// What a call of a tool for the project's room would do now.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum RoomGate {
    #[default]
    Closed,
    /// It sets nobody to work.
    Quiet,
    /// It starts another agent's turn, which the user has agreed to.
    Wakes,
    /// It would, and the user has not been asked yet.
    AsksFirst,
}

/// What a step in the window of another program needs now.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ComputerGate {
    /// The user has it off.
    #[default]
    Closed,
    /// The program is not open to this chat.
    NotOpened,
    /// It is open only to be looked at and pointed in.
    OnlyShown,
    /// What is typed there is hidden, so only the user types it.
    Password,
    Free,
    Asks(Risk),
    /// It may do harm only because nobody can tell what it does: the program
    /// gives the place no name, such as the picture in a painting program, or
    /// it is a key.
    Unnamed,
    /// Something is typed, and the program does not say whether the field
    /// hides it.
    Unreadable,
}

/// What a step in the agent's own browser needs now.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum BrowserGate {
    /// The user has it off.
    #[default]
    Closed,
    /// What is written there is a password, a code or a payment.
    SecretField,
    Free,
    Asks(Risk),
}

/// What a step on the user's phone needs now.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum PhoneGate {
    /// None is there, or the user has not opened it to the agents.
    #[default]
    Closed,
    /// What is written there is a password.
    SecretField,
    Free,
    Asks(Risk),
}

/// How far the user has opened the vault to one agent.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct VaultAccess {
    pub read: bool,
    pub write: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Verdict {
    Allow,
    Ask(Risk),
    Deny(DenyReason),
}

/// One tool call as the agent requested it.
#[derive(Debug, Clone, Copy)]
pub struct ToolCall<'a> {
    pub tool: &'a str,
    pub input: &'a Value,
}

#[derive(Debug, Clone)]
pub struct Policy {
    pub shell_mode: ShellMode,
    pub file_mode: FileMode,
    pub project_root: PathBuf,
    /// The session has no project: its file tools never leave that folder,
    /// and every command is shown first, as a command cannot be kept in it.
    pub confined: bool,
    pub rules: Vec<CommandRule>,
    /// Folders of Phoenix's own no tool may touch, beside the packaged
    /// app's data folder, which is always protected.
    pub protected_paths: Vec<PathBuf>,
    /// What the agent the user set up may do at all.
    pub permissions: AgentPermissions,
    pub vault: VaultAccess,
    /// Whether the agent may propose memories and look through those of its
    /// project.
    pub memory: bool,
    pub room: RoomGate,
    pub computer: ComputerGate,
    pub browser: BrowserGate,
    pub phone: PhoneGate,
    /// Another agent asked for the turn: what the user has allowed for
    /// longer than one call was for their own work.
    pub for_an_agent: bool,
    /// What the user allowed "for this session".
    pub grants: Vec<SessionGrant>,
    /// What the user allowed in this project for a while.
    pub saved: Vec<SavedGrant>,
    /// What none of the above goes past.
    pub ceiling: Ceiling,
    pub plan: PlanGate,
    /// Nobody watches: whatever these do not name waits for the user. Set by
    /// [`Policy::for_an_unwatched_run`].
    pub unwatched: Option<UnwatchedRules>,
    /// The user wants no question before a file of keys is read.
    pub secret_files_unasked: bool,
    /// The user wants none either before what they said aloud deletes, pays
    /// or sends something.
    pub spoken_harm_unasked: bool,
    /// What the user opened of what agents are else kept from. It is asked
    /// about each time.
    pub opened: BTreeSet<KeptClosed>,
}

impl Policy {
    /// The default a new installation starts with: every command is asked,
    /// files inside the project may be written.
    pub fn for_project(project_root: impl Into<PathBuf>) -> Self {
        Self {
            shell_mode: ShellMode::default(),
            file_mode: FileMode::default(),
            project_root: project_root.into(),
            confined: false,
            rules: Vec::new(),
            protected_paths: Vec::new(),
            permissions: AgentPermissions::ALL,
            vault: VaultAccess::default(),
            memory: false,
            room: RoomGate::Closed,
            computer: ComputerGate::Closed,
            browser: BrowserGate::Closed,
            phone: PhoneGate::Closed,
            for_an_agent: false,
            grants: Vec::new(),
            saved: Vec::new(),
            ceiling: Ceiling::default(),
            plan: PlanGate::Off,
            unwatched: None,
            secret_files_unasked: false,
            spoken_harm_unasked: false,
            opened: BTreeSet::new(),
        }
    }

    /// The same for a run of a routine: all the user keeps from agents holds
    /// in it. What they let them do does so only where they said so.
    pub fn for_an_unwatched_run(self, rules: UnwatchedRules) -> Self {
        let beyond = rules.beyond_rules;
        let restricting = self
            .rules
            .into_iter()
            .filter(|rule| beyond || rule.decision() != RuleDecision::Allow);
        Self {
            shell_mode: if rules.any_command {
                ShellMode::NeverAsk
            } else if beyond {
                self.shell_mode
            } else {
                ShellMode::AskAlways
            },
            file_mode: if rules.change_files {
                FileMode::FreeInProject
            } else if beyond {
                self.file_mode
            } else {
                FileMode::AskAlways
            },
            rules: restricting.chain(rules.commands.iter().cloned()).collect(),
            vault: VaultAccess::default(),
            memory: false,
            room: RoomGate::Closed,
            computer: ComputerGate::Closed,
            browser: BrowserGate::Closed,
            phone: PhoneGate::Closed,
            grants: Vec::new(),
            saved: if beyond { self.saved } else { Vec::new() },
            unwatched: Some(rules),
            secret_files_unasked: beyond && self.secret_files_unasked,
            spoken_harm_unasked: false,
            opened: BTreeSet::new(),
            ..self
        }
    }

    /// Whether a call that would be asked about just goes ahead in a chat the
    /// user speaks with and wants no questions in: what stays on this
    /// computer and can be made good again, and a few words to look for on
    /// the web. The policy file and the user's own rules hold there as well.
    pub fn goes_ahead_when_spoken(&self, call: ToolCall<'_>) -> bool {
        if self.for_an_agent
            || self.unwatched.is_some()
            || self.permissions != AgentPermissions::ALL
            || self.touches_what_was_opened(call)
            || !matches!(self.evaluate(call), Verdict::Ask(_))
        {
            return false;
        }
        if call.tool == COMPUTER_TOOL {
            return match self.computer {
                ComputerGate::Asks(Risk::Normal) | ComputerGate::Unnamed => true,
                ComputerGate::Asks(Risk::Destructive) => self.spoken_harm_unasked,
                _ => false,
            };
        }
        if runs_a_command(call.tool) {
            return call.input["command"].as_str().is_some_and(|command| {
                (self.spoken_harm_unasked || !is_destructive(command))
                    && !self.asks_for_its_secrets(command)
                    && !reaches_out(command)
                    && !self.has_rule_against(command)
                    && !self.may_change_an_agent(command)
                    && self.may_run_unasked(command)
            });
        }
        if call.tool == WEB_SEARCH_TOOL {
            return call.input["query"]
                .as_str()
                .is_some_and(|query| query.chars().count() <= LONGEST_SEARCH);
        }
        let may_write = |path: &PathBuf| {
            self.is_in_project(path)
                && !needs_a_look_every_time(path, &self.project_root, Access::Write)
        };
        writes_files(call.tool)
            && !self.ceiling.asks_every_change()
            && self.written_files(call).iter().all(may_write)
    }

    /// The same once the user said that they want no question at all from
    /// there on: also what reaches out, and tools nobody can look into. What
    /// may not be undone, and what holds for every other yes as well, still
    /// waits for them.
    pub fn goes_ahead_when_told_so(&self, call: ToolCall<'_>) -> bool {
        if self.for_an_agent
            || self.unwatched.is_some()
            || self.permissions != AgentPermissions::ALL
            || self.touches_what_was_opened(call)
        {
            return false;
        }
        match self.evaluate(call) {
            Verdict::Ask(Risk::Normal) => {}
            Verdict::Ask(Risk::Destructive) => {
                if !self.spoken_harm_unasked && self.computer != ComputerGate::Unnamed {
                    return false;
                }
            }
            Verdict::Allow | Verdict::Deny(_) => return false,
        }
        if runs_a_command(call.tool) {
            return call.input["command"].as_str().is_some_and(|command| {
                (self.spoken_harm_unasked || !is_destructive(command))
                    && !self.asks_for_its_secrets(command)
                    && !self.has_rule_against(command)
                    && !self.may_change_an_agent(command)
                    && self.may_run_unasked(command)
            });
        }
        if writes_files(call.tool) {
            let targets = self.written_files(call);
            let is_watched =
                |path: &PathBuf| needs_a_look_every_time(path, &self.project_root, Access::Write);
            return !self.ceiling.asks_every_change()
                && !targets.is_empty()
                && !targets.iter().any(is_watched);
        }
        if FILE_READ_TOOLS.contains(&call.tool) {
            return !self.shows_a_secret_file(call) && self.read_places(call).is_some();
        }
        call.tool != SECRET_TOOL && room_tool(call.tool).is_none()
    }

    /// What "yes, and don't ask again in this session" would open when it
    /// answers `call`; `None` when such a call is asked every time.
    pub fn session_grant(&self, call: ToolCall<'_>) -> Option<SessionGrant> {
        if self.for_an_agent
            || self.unwatched.is_some()
            || room_tool(call.tool).is_some()
            || call.tool == COMPUTER_TOOL
            || call.tool == BROWSER_TOOL
            || call.tool == PHONE_TOOL
            || self.touches_what_was_opened(call)
        {
            return None;
        }
        if runs_a_command(call.tool) {
            // Codex starts every command through the same shell, and a
            // restricted agent's commands are shown one by one.
            if call.tool == CODEX_COMMAND_TOOL || self.restricted() {
                return None;
            }
            let command = call.input["command"].as_str()?;
            if is_destructive(command)
                || self.has_rule_against(command)
                || self.may_change_an_agent(command)
                || self.asks_for_its_secrets(command)
                || !self.may_run_unasked(command)
            {
                return None;
            }
            return SessionGrant::for_command(command);
        }
        if need_of(call) == Need::WriteFiles && self.ceiling.asks_every_change() {
            return None;
        }
        if FILE_READ_TOOLS.contains(&call.tool) {
            if self.shows_a_secret_file(call) {
                return None;
            }
            let folders = self.read_folders(call)?;
            return self.folder_grant(Access::Read, folders);
        }
        if writes_files(call.tool) {
            let targets = self.written_files(call);
            if targets
                .iter()
                .any(|path| needs_a_look_every_time(path, &self.project_root, Access::Write))
            {
                return None;
            }
            if targets.iter().all(|path| self.is_in_project(path)) {
                return Some(SessionGrant::Tool(call.tool.to_owned()));
            }
            let folders = targets
                .iter()
                .map(|file| file.parent().map(Path::to_owned))
                .collect::<Option<Vec<_>>>()?;
            return self.folder_grant(Access::Write, folders);
        }
        if !self.may_open_tool(call) {
            return None;
        }
        if call.tool == PAGE_TOOL {
            return opened_site(call).map(SessionGrant::Site);
        }
        Some(SessionGrant::Tool(call.tool.to_owned()))
    }

    /// The pattern "yes, and don't ask in this project for 24 hours" would
    /// keep when it answers `call`. Offered for shell commands only, and
    /// never where an answer for the session is not.
    pub fn saved_pattern(&self, call: ToolCall<'_>) -> Option<String> {
        if !SHELL_TOOLS.contains(&call.tool) {
            return None;
        }
        SavedGrant::pattern_of(&self.session_grant(call)?)
    }

    /// Whether every kind of call that names a file in `folder` is refused,
    /// found out by asking about each.
    pub fn closes(&self, folder: &Path) -> bool {
        let file = folder.join("settings").display().to_string();
        let command = format!("cat \"{file}\"");
        [
            ("Read", json!({ "file_path": file })),
            ("Write", json!({ "file_path": file, "content": "" })),
            ("Grep", json!({ "pattern": "x", "path": folder })),
            ("Bash", json!({ "command": command })),
            (CODEX_COMMAND_TOOL, json!({ "command": command })),
            (
                CODEX_FILE_CHANGE_TOOL,
                json!({ "changes": [{ "path": file }] }),
            ),
        ]
        .iter()
        .all(|(tool, input)| {
            self.evaluate(ToolCall { tool, input }) == Verdict::Deny(DenyReason::Floor)
        })
    }

    /// Whether one answer may stand for every use of the tool. Not when it
    /// is handed a command, nor when Phoenix does not know it and the agent
    /// is denied something the tool may need, or the call names an agent's
    /// commands or skills: it may write there.
    fn may_open_tool(&self, call: ToolCall<'_>) -> bool {
        match need_of(call) {
            Need::RunCommands => false,
            Need::Unknown => !self.restricted() && !any_text(call.input, names_agent_definitions),
            _ => true,
        }
    }

    /// A grant for the one folder outside the project a call reaches. A
    /// folder that holds keys, the project or the whole home is not opened
    /// by one answer.
    fn folder_grant(&self, access: Access, folders: Vec<PathBuf>) -> Option<SessionGrant> {
        let mut outside = folders
            .into_iter()
            .filter(|folder| !self.is_in_project(folder));
        let named = outside.next()?;
        let folder = normalised(&named)?;
        let is_only_one = outside.all(|other| normalised(&other).as_ref() == Some(&folder));
        let holds_too_much = folder.parent().is_none()
            || is_inside(&self.project_root, &folder)
            || self.closed_paths().any(|path| is_inside(&path, &folder));
        let may_open = is_only_one
            && !holds_too_much
            && !needs_a_look_every_time(&folder, &self.project_root, access);
        // Shown as the agent wrote it, unless that hides where it leads.
        let is_plain = !named.components().any(|part| part == Component::ParentDir);
        may_open.then_some(SessionGrant::Folder {
            access,
            folder: if is_plain { named } else { folder },
        })
    }

    pub fn evaluate(&self, call: ToolCall<'_>) -> Verdict {
        if self.touches_what_is_closed(call) {
            return Verdict::Deny(DenyReason::Floor);
        }
        if self.ceiling.forbids(call.tool) {
            return Verdict::Deny(DenyReason::PolicyFile);
        }
        if self.confined && self.leaves_the_folder(call) {
            return Verdict::Deny(DenyReason::Outside);
        }
        if !permits(self.permissions, need_of(call)) {
            return Verdict::Deny(DenyReason::Permission);
        }
        if let Some(reason) = self.held_by_plan(call) {
            return Verdict::Deny(reason);
        }
        if call.tool == COMPUTER_TOOL {
            return self.evaluate_step();
        }
        if call.tool == BROWSER_TOOL {
            return match self.browser {
                BrowserGate::Closed => Verdict::Deny(DenyReason::Browser),
                BrowserGate::SecretField => Verdict::Deny(DenyReason::SecretField),
                BrowserGate::Free => Verdict::Allow,
                BrowserGate::Asks(risk) => Verdict::Ask(risk),
            };
        }
        if call.tool == PHONE_TOOL {
            return match self.phone {
                PhoneGate::Closed => Verdict::Deny(DenyReason::Phone),
                PhoneGate::SecretField => Verdict::Deny(DenyReason::SecretField),
                PhoneGate::Free => Verdict::Allow,
                PhoneGate::Asks(risk) => Verdict::Ask(risk),
            };
        }
        let verdict = match &self.unwatched {
            Some(rules) => self.evaluate_unwatched(rules, call),
            None => self.evaluate_permitted(call),
        };
        let verdict = match verdict {
            // A command can read, write and reach the web too, so while any
            // of that is held back the user sees every command first.
            Verdict::Allow if self.restricted() && runs_a_command(call.tool) => {
                Verdict::Ask(Risk::Normal)
            }
            Verdict::Allow | Verdict::Ask(_) if self.touches_what_was_opened(call) => {
                Verdict::Ask(Risk::Destructive)
            }
            verdict => verdict,
        };
        match verdict {
            Verdict::Ask(_) if self.refuses_instead(call) => Verdict::Deny(DenyReason::Unnamed),
            verdict => verdict,
        }
    }

    /// Whether the user wants no question of an unwatched run, and did not
    /// write that they want to be asked about this very command.
    fn refuses_instead(&self, call: ToolCall<'_>) -> bool {
        let Some(rules) = self.unwatched.as_ref().filter(|it| it.refuses_unnamed) else {
            return false;
        };
        let command = call.input["command"].as_str();
        !(runs_a_command(call.tool) && command.is_some_and(|command| rules.ask_about(command)))
    }

    /// What would run unasked does so only where a rule of the routine names it.
    fn evaluate_unwatched(&self, rules: &UnwatchedRules, call: ToolCall<'_>) -> Verdict {
        let is_page = WEB_TOOLS.contains(&call.tool);
        let is_named = if runs_a_command(call.tool) {
            let command = call.input["command"].as_str();
            command.is_some_and(|command| rules.allow(command))
        } else if writes_files(call.tool) {
            rules.change_files
        } else if FILE_READ_TOOLS.contains(&call.tool) {
            rules.read_files
        } else if is_page {
            rules.use_web
        } else {
            LIST_TOOLS.contains(&call.tool) && !rules.open_nothing()
        };
        match self.evaluate_permitted(call) {
            Verdict::Allow if !is_named && !rules.beyond_rules => Verdict::Ask(Risk::Normal),
            Verdict::Ask(_) if is_page && is_named => Verdict::Allow,
            verdict => verdict,
        }
    }

    /// A program does what the user could do in it, so no other agent sets
    /// one to work there.
    fn evaluate_step(&self) -> Verdict {
        match self.computer {
            _ if self.for_an_agent => Verdict::Deny(DenyReason::Computer),
            ComputerGate::Closed => Verdict::Deny(DenyReason::Computer),
            ComputerGate::NotOpened => Verdict::Deny(DenyReason::ProgramClosed),
            ComputerGate::OnlyShown => Verdict::Deny(DenyReason::OnlyShown),
            ComputerGate::Password => Verdict::Deny(DenyReason::PasswordField),
            ComputerGate::Free => Verdict::Allow,
            ComputerGate::Asks(risk) => Verdict::Ask(risk),
            ComputerGate::Unnamed | ComputerGate::Unreadable => Verdict::Ask(Risk::Destructive),
        }
    }

    /// Why the plan keeps this call from running; `None` when it does not.
    pub fn held_by_plan(&self, call: ToolCall<'_>) -> Option<DenyReason> {
        match &self.plan {
            PlanGate::Off => None,
            _ if self.only_reads(call) => None,
            PlanGate::Closed => Some(DenyReason::NoPlan),
            PlanGate::Approved(paths) if writes_files(call.tool) => {
                let targets = self.written_files(call);
                let is_planned = |target: &PathBuf| paths.iter().any(|it| self.names(it, target));
                let all_planned = !targets.is_empty() && targets.iter().all(is_planned);
                (!all_planned).then_some(DenyReason::NotInPlan)
            }
            // What a command writes is not in its text, so it belongs to no
            // step; the rules decide on it.
            PlanGate::Approved(_) => None,
        }
    }

    /// Whether the call is known to change nothing. A command counts only
    /// where it could also skip the question.
    fn only_reads(&self, call: ToolCall<'_>) -> bool {
        if runs_a_command(call.tool) {
            return call.input["command"].as_str().is_some_and(|command| {
                is_on_safe_list(command) && self.reads_only_the_project(command)
            });
        }
        FILE_READ_TOOLS.contains(&call.tool)
            || WEB_TOOLS.contains(&call.tool)
            || HARMLESS_TOOLS.contains(&call.tool)
            || call.tool == QUESTION_TOOL
            || plan_tool(call.tool).is_some()
            || memory_tool(call.tool).is_some()
            || room_tool(call.tool).is_some_and(|_| self.room == RoomGate::Quiet)
            || matches!(
                vault_tool(call.tool),
                Some(VaultTool::Search | VaultTool::Read)
            )
    }

    /// Whether a path of the plan stands for the file `target`: the very
    /// file, or with a slash at its end the folder the file is in. Links and
    /// other spellings are followed on both sides.
    fn names(&self, planned: &str, target: &Path) -> bool {
        let place = resolved(planned, &self.project_root);
        let is_folder = planned.ends_with(['/', '\\']);
        leads_inside(target, &place) && (is_folder || leads_inside(&place, target))
    }

    /// Under a plan, and in a turn another agent asked for, no command runs
    /// unasked because of the mode alone.
    fn shell_mode(&self) -> ShellMode {
        match self.shell_mode {
            ShellMode::NeverAsk if self.plan != PlanGate::Off || self.for_an_agent => {
                ShellMode::SkipSafeList
            }
            mode => mode,
        }
    }

    fn restricted(&self) -> bool {
        self.confined || self.permissions != AgentPermissions::ALL
    }

    /// Whether the call names a file or folder that is not in the project's
    /// folder, or searches where nobody can say. What a command does is not
    /// in its text, so commands are left to the user.
    fn leaves_the_folder(&self, call: ToolCall<'_>) -> bool {
        if runs_a_command(call.tool) || call.tool == SECRET_TOOL {
            return false;
        }
        let Some(searched) = self.read_places(call) else {
            return true;
        };
        !text_fields(call, PATH_FIELDS)
            .chain(changed_paths(call.input))
            .map(|path| resolved(path, &self.project_root))
            .chain(searched)
            .all(|path| leads_inside(&path, &self.project_root))
    }

    fn evaluate_permitted(&self, call: ToolCall<'_>) -> Verdict {
        if runs_a_command(call.tool) {
            return match call.input["command"].as_str() {
                Some(command) => self.evaluate_command(call.tool, command),
                None => Verdict::Ask(Risk::Normal),
            };
        }
        if call.tool == SECRET_TOOL {
            return match call.input["command"].as_str() {
                Some(command) if self.banned_by_user(command) => {
                    Verdict::Deny(DenyReason::UserRule)
                }
                Some(_) => Verdict::Allow,
                None => Verdict::Ask(Risk::Normal),
            };
        }
        // The plan's own card is the question.
        if plan_tool(call.tool).is_some() {
            return Verdict::Allow;
        }
        // A proposal is the user's to answer, and only what they agreed to
        // is ever found.
        if memory_tool(call.tool).is_some() {
            return if self.memory {
                Verdict::Allow
            } else {
                Verdict::Deny(DenyReason::Memory)
            };
        }
        if room_tool(call.tool).is_some() {
            return match self.room {
                RoomGate::Closed => Verdict::Deny(DenyReason::Room),
                RoomGate::Quiet | RoomGate::Wakes => Verdict::Allow,
                RoomGate::AsksFirst => Verdict::Ask(Risk::Normal),
            };
        }
        if let Some(tool) = vault_tool(call.tool) {
            return self.evaluate_vault(tool, call);
        }
        if writes_files(call.tool) {
            return self.evaluate_file_write(call);
        }
        if FILE_READ_TOOLS.contains(&call.tool) {
            return self.evaluate_file_read(call);
        }
        let is_open = self.may_open_tool(call) && self.is_opened(call);
        if HARMLESS_TOOLS.contains(&call.tool) || call.tool == WEATHER_TOOL || is_open {
            return Verdict::Allow;
        }
        Verdict::Ask(Risk::Normal)
    }

    /// Reading is what the user opened the vault for; a change is asked
    /// about unless the user said yes for the session.
    fn evaluate_vault(&self, tool: VaultTool, call: ToolCall<'_>) -> Verdict {
        let is_opened = !self.ceiling.asks_every_change() && self.is_opened(call);
        match tool {
            VaultTool::Search | VaultTool::Read if self.vault.read => Verdict::Allow,
            VaultTool::Write if self.vault.write && is_opened => Verdict::Allow,
            VaultTool::Write if self.vault.write => Verdict::Ask(Risk::Normal),
            _ => Verdict::Deny(DenyReason::Vault),
        }
    }

    /// Whether an answer for the session covers a tool that is neither a
    /// command nor about files.
    fn is_opened(&self, call: ToolCall<'_>) -> bool {
        if call.tool == PAGE_TOOL {
            return opened_site(call)
                .is_some_and(|site| self.grants.iter().any(|grant| grant.covers_site(&site)));
        }
        self.grants.iter().any(|grant| grant.covers_tool(call.tool))
    }

    /// What the call reaches of what agents are kept from. The folders the
    /// policy was given, such as the vault's and that of the policy file, are
    /// not among it: no choice here opens those.
    fn reached(&self, call: ToolCall<'_>) -> impl Iterator<Item = KeptClosed> {
        let is_search = call.tool == CONTENT_SEARCH_TOOL;
        let folder = is_search.then(|| self.search_folder(call));
        let finds_sign_in =
            folder.is_some_and(|folder| sign_in_files().any(|path| is_inside(&path, &folder)));
        let sign_in = self.touches_credentials(call) || finds_sign_in;
        let names_phoenix = |text: &String| text.contains(PHOENIX_DATA_MARKER);
        let phoenix = self.named_by(call).iter().any(names_phoenix);
        [
            sign_in.then_some(KeptClosed::SignInFiles),
            phoenix.then_some(KeptClosed::Phoenix),
        ]
        .into_iter()
        .flatten()
    }

    fn touches_what_is_closed(&self, call: ToolCall<'_>) -> bool {
        self.touches_a_protected_folder(call)
            || self.reached(call).any(|it| !self.opened.contains(&it))
    }

    fn touches_what_was_opened(&self, call: ToolCall<'_>) -> bool {
        !self.opened.is_empty() && self.reached(call).any(|it| self.opened.contains(&it))
    }

    /// Every path the call names, and what its command may mean.
    fn named_by(&self, call: ToolCall<'_>) -> Vec<String> {
        if runs_a_command(call.tool) || call.tool == SECRET_TOOL {
            text_fields(call, &["command"])
                .flat_map(|command| [unified(command)].into_iter().chain(readings(command)))
                .collect()
        } else {
            self.named_paths(call)
        }
    }

    /// Whether a path the call names, or its shell command, reaches into a
    /// folder no tool may touch or to the policy file. File contents are not
    /// searched: an agent working on Phoenix itself may write the app
    /// identifier into its code.
    fn touches_a_protected_folder(&self, call: ToolCall<'_>) -> bool {
        let names_policy = (runs_a_command(call.tool) || call.tool == SECRET_TOOL)
            && text_fields(call, &["command"]).any(names_policy_place);
        if names_policy || self.ends_up_in_a_protected_folder(call) || self.searches_one(call) {
            return true;
        }
        let protected: Vec<String> = self
            .protected_paths
            .iter()
            .map(|path| {
                unified(&path.to_string_lossy())
                    .trim_end_matches('/')
                    .to_owned()
            })
            .filter(|path| !path.is_empty())
            .collect();
        self.named_by(call).iter().any(|text| {
            protected
                .iter()
                .any(|marker| text.contains(marker.as_str()))
        })
    }

    /// The same for a path that does not show it: a link on the way, or
    /// another name of a folder.
    fn ends_up_in_a_protected_folder(&self, call: ToolCall<'_>) -> bool {
        text_fields(call, PATH_FIELDS)
            .chain(changed_paths(call.input))
            .map(|path| resolved(path, &self.project_root))
            .any(|path| {
                self.protected_paths
                    .iter()
                    .any(|folder| ends_up_inside(&path, folder))
            })
    }

    fn touches_credentials(&self, call: ToolCall<'_>) -> bool {
        mentions_credentials(call.input)
            || self.named_paths(call).iter().any(|path| {
                CREDENTIAL_PATH_MARKERS
                    .iter()
                    .any(|marker| path.contains(marker))
            })
            || text_fields(call, &["command"]).map(unified).any(|command| {
                CREDENTIAL_PATH_PARTS
                    .iter()
                    .any(|(folder, file)| command.contains(folder) && command.contains(file))
            })
    }

    /// Whether a search would show what is in a folder no tool may touch.
    fn searches_one(&self, call: ToolCall<'_>) -> bool {
        call.tool == CONTENT_SEARCH_TOOL && {
            let folder = self.search_folder(call);
            let mut folders = self.protected_paths.iter();
            folders.any(|path| is_inside(path, &folder))
        }
    }

    fn closed_paths(&self) -> impl Iterator<Item = PathBuf> {
        self.protected_paths.iter().cloned().chain(sign_in_files())
    }

    /// Every path a call names, as written and as a tool would open it,
    /// with a search's folder and file pattern put together.
    fn named_paths(&self, call: ToolCall<'_>) -> Vec<String> {
        let mut texts: Vec<String> = text_fields(call, PATH_FIELDS)
            .chain(changed_paths(call.input))
            .map(str::to_owned)
            .collect();
        let pattern_field = if call.tool == FILE_SEARCH_TOOL {
            "pattern"
        } else {
            "glob"
        };
        if let Some(pattern) = call.input[pattern_field].as_str() {
            let joined = resolved(pattern, &self.search_folder(call));
            texts.push(joined.to_string_lossy().into_owned());
        }
        let opened: Vec<String> = texts
            .iter()
            .filter_map(|text| normalised(&resolved(text, &self.project_root)))
            .map(|path| path.to_string_lossy().into_owned())
            .collect();
        texts
            .iter()
            .chain(&opened)
            .map(|text| unified(text))
            .collect()
    }

    fn search_folder(&self, call: ToolCall<'_>) -> PathBuf {
        resolved(
            call.input["path"].as_str().unwrap_or_default(),
            &self.project_root,
        )
    }

    /// Whether the user wrote a rule that refuses or asks this command.
    fn has_rule_against(&self, command: &str) -> bool {
        self.rules
            .iter()
            .any(|rule| rule.decision() != RuleDecision::Allow && rule.appears_in(command))
    }

    fn banned_by_user(&self, command: &str) -> bool {
        self.rules
            .iter()
            .any(|rule| rule.decision() == RuleDecision::Deny && rule.appears_in(command))
    }

    /// What would happen to a shell command, and the pattern of the rule the
    /// user wrote that settles it.
    pub fn try_command(&self, command: &str) -> (RuleDecision, Option<&str>) {
        let input = json!({ "command": command });
        let verdict = self.evaluate(ToolCall {
            tool: SHELL_TOOLS[0],
            input: &input,
        });
        let decision = match verdict {
            Verdict::Allow => RuleDecision::Allow,
            Verdict::Ask(_) => RuleDecision::Ask,
            Verdict::Deny(_) => RuleDecision::Deny,
        };
        let is_by_a_rule =
            !matches!(verdict, Verdict::Deny(reason) if reason != DenyReason::UserRule);
        let rule = self.rules.iter().find(|rule| {
            is_by_a_rule
                && rule.decision() == decision
                && match decision {
                    RuleDecision::Allow => rule.covers(command),
                    RuleDecision::Ask | RuleDecision::Deny => rule.appears_in(command),
                }
        });
        (decision, rule.map(CommandRule::pattern))
    }

    fn evaluate_command(&self, tool: &str, command: &str) -> Verdict {
        let rules_with = |decision| {
            self.rules
                .iter()
                .filter(move |rule| rule.decision() == decision)
        };
        if self.banned_by_user(command) {
            return Verdict::Deny(DenyReason::UserRule);
        }
        let risk = if is_destructive(command) {
            Risk::Destructive
        } else {
            Risk::Normal
        };
        if rules_with(RuleDecision::Ask).any(|rule| rule.appears_in(command)) {
            return Verdict::Ask(risk);
        }
        if !self.may_run_unasked(command) {
            return Verdict::Ask(risk);
        }
        let changes_an_agent = self.may_change_an_agent(command);
        if rules_with(RuleDecision::Allow).any(|rule| {
            rule.covers(command) && (!changes_an_agent || names_agent_definitions(rule.pattern()))
        }) {
            return Verdict::Allow;
        }
        // Without a rule written for it, a destructive command and one that
        // may change what agents are told are asked in every mode, whatever
        // was allowed for the session.
        if risk == Risk::Destructive || changes_an_agent {
            return Verdict::Ask(risk);
        }
        // An answer for `cat` was for the files that were shown then.
        if self.asks_for_its_secrets(command) && self.shell_mode() != ShellMode::NeverAsk {
            return Verdict::Ask(risk);
        }
        let is_granted = self
            .grants
            .iter()
            .any(|grant| grant.covers_command(command));
        if is_granted || self.saved.iter().any(|saved| saved.covers(tool, command)) {
            return Verdict::Allow;
        }
        match self.shell_mode() {
            ShellMode::NeverAsk => Verdict::Allow,
            ShellMode::SkipSafeList if self.is_safe(command) => Verdict::Allow,
            ShellMode::SkipSafeList | ShellMode::AskAlways => Verdict::Ask(risk),
        }
    }

    fn is_safe(&self, command: &str) -> bool {
        is_on_safe_list(command) && self.reads_only_the_project(command)
    }

    /// Whether the policy file lets anything allow this command without a
    /// look at it.
    fn may_run_unasked(&self, command: &str) -> bool {
        match self.ceiling.shell_mode {
            ShellMode::NeverAsk => true,
            ShellMode::SkipSafeList => self.is_safe(command),
            ShellMode::AskAlways => false,
        }
    }

    /// Whether the command may write where an agent CLI finds its commands,
    /// skills and agents. Like everything read off a command's text, this
    /// does not see through a script or a name that is put together.
    fn may_change_an_agent(&self, command: &str) -> bool {
        (names_agent_definitions(command) || is_agent_folder(&self.project_root))
            && !only_reads(command)
    }

    /// Whether every file a safe-listed command may name lies in the
    /// project. A backslash separates names in PowerShell and disappears in
    /// a POSIX shell, so both readings must hold.
    fn reads_only_the_project(&self, command: &str) -> bool {
        let stays_inside = |word: &String| {
            [word.replace('\\', "/"), word.replace('\\', "")]
                .iter()
                .all(|path| self.is_in_project(&resolved(path, &self.project_root)))
        };
        let holds_a_closed_file = self.closed_paths().any(|path| self.is_in_project(&path));
        !holds_a_closed_file
            && arguments(command.trim()).is_some_and(|words| words.iter().all(stays_inside))
    }

    /// A write runs unasked only when it names at least one file and every
    /// one is an ordinary file of the project or allowed for the session.
    fn evaluate_file_write(&self, call: ToolCall<'_>) -> Verdict {
        let targets = self.written_files(call);
        let is_free = |path: &PathBuf| {
            if needs_a_look_every_time(path, &self.project_root, Access::Write) {
                false
            } else if self.is_in_project(path) {
                self.file_mode == FileMode::FreeInProject
                    || self.grants.iter().any(|grant| grant.covers_tool(call.tool))
            } else {
                self.is_granted(path, Access::Write)
            }
        };
        let may_go_unasked = !self.ceiling.asks_every_change();
        if may_go_unasked && !targets.is_empty() && targets.iter().all(is_free) {
            Verdict::Allow
        } else {
            Verdict::Ask(Risk::Normal)
        }
    }

    /// Whether the call would show a file of keys and passwords, and the user
    /// wants to be asked about those. A search through a whole folder is not
    /// known to.
    fn shows_a_secret_file(&self, call: ToolCall<'_>) -> bool {
        // The other two only name files.
        let shows_contents = !matches!(call.tool, FILE_SEARCH_TOOL | "LS");
        !self.secret_files_unasked
            && shows_contents
            && self
                .named_paths(call)
                .iter()
                .any(|path| holds_secrets(&path.replace('*', "")))
    }

    /// The same for a file a command names. Like all that is read off a
    /// command's text, this does not see through a wildcard or a script.
    fn asks_for_its_secrets(&self, command: &str) -> bool {
        !self.secret_files_unasked
            && command
                .split(|sign: char| sign.is_whitespace() || "\"'`=<>;|&(){},:".contains(sign))
                .any(|word| {
                    !ENVIRONMENT_IN_CODE.iter().any(|it| word.ends_with(it)) && holds_secrets(word)
                })
    }

    /// Reading is free inside the project; elsewhere the user is asked.
    fn evaluate_file_read(&self, call: ToolCall<'_>) -> Verdict {
        if self.shows_a_secret_file(call) {
            return Verdict::Ask(Risk::Normal);
        }
        let is_free =
            |path: &PathBuf| self.is_in_project(path) || self.is_granted(path, Access::Read);
        match self.read_places(call) {
            Some(places) if places.iter().all(is_free) => Verdict::Allow,
            _ => Verdict::Ask(Risk::Normal),
        }
    }

    fn is_granted(&self, path: &Path, access: Access) -> bool {
        self.grants
            .iter()
            .any(|grant| grant.covers_file(path, access))
    }

    fn written_files(&self, call: ToolCall<'_>) -> Vec<PathBuf> {
        text_fields(call, FILE_PATH_FIELDS)
            .chain(changed_paths(call.input))
            .map(|path| resolved(path, &self.project_root))
            .collect()
    }

    /// The files or folders a reading tool shows; `None` when its pattern
    /// may lead anywhere.
    fn read_places(&self, call: ToolCall<'_>) -> Option<Vec<PathBuf>> {
        if call.tool == FILE_SEARCH_TOOL {
            let pattern = call.input["pattern"].as_str().unwrap_or_default();
            return Some(vec![searched_folder(pattern, &self.search_folder(call))?]);
        }
        Some(
            text_fields(call, PATH_FIELDS)
                .map(|path| resolved(path, &self.project_root))
                .collect(),
        )
    }

    /// The folders of [`Self::read_places`]: a file's own, or the searched.
    fn read_folders(&self, call: ToolCall<'_>) -> Option<Vec<PathBuf>> {
        let places = self.read_places(call)?;
        if call.input["path"].is_string() || call.tool == FILE_SEARCH_TOOL {
            return Some(places);
        }
        places
            .iter()
            .map(|file| file.parent().map(Path::to_owned))
            .collect()
    }

    fn is_in_project(&self, path: &Path) -> bool {
        is_inside(path, &self.project_root)
    }
}

/// Whether the file at `path` holds keys or passwords by its name. One that
/// only shows which there are to fill in holds none.
fn holds_secrets(path: &str) -> bool {
    let lowered = path.to_lowercase();
    is_secret(path) && !FORMS_TO_FILL_IN.iter().any(|end| lowered.ends_with(end))
}

/// Whether every call that needs a closed permission reaches Phoenix.
/// Claude's hook sees every call, and Gemini asks about every one under the
/// settings it is started with. Codex asks before it changes files, but
/// was not shown to ask before every command that only reads, and its web
/// search is not asked at all.
pub fn can_enforce(agent: AgentKind, permissions: AgentPermissions) -> bool {
    match agent {
        AgentKind::Claude | AgentKind::Gemini => true,
        AgentKind::Codex => {
            permissions.read_files && permissions.run_commands && permissions.use_web
        }
        // It has no tools, so there is no call to hold back.
        AgentKind::Local => true,
        // Its program may ask about some calls and not about others.
        AgentKind::Plugin => permissions == AgentPermissions::ALL,
    }
}

/// Whether an agent can be kept in one folder: what it changes and runs
/// comes to Phoenix first. So it is with Codex while it asks about every
/// action, but not with what it only reads: the window says that it may read
/// anywhere. A plugin's program need not ask at all.
pub fn can_confine(agent: AgentKind) -> bool {
    match agent {
        AgentKind::Claude | AgentKind::Codex | AgentKind::Gemini | AgentKind::Local => true,
        AgentKind::Plugin => false,
    }
}

/// What a tool call needs the agent to be permitted.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Need {
    Nothing,
    ReadFiles,
    WriteFiles,
    RunCommands,
    UseWeb,
    Unknown,
}

fn opened_site(call: ToolCall<'_>) -> Option<String> {
    call.input["url"].as_str().and_then(site_of)
}

fn need_of(call: ToolCall<'_>) -> Need {
    let tool = call.tool;
    // Any tool that is handed a command counts as a shell, known or not.
    if runs_a_command(tool) || tool == SECRET_TOOL || call.input["command"].is_string() {
        Need::RunCommands
    } else if let Some(tool) = vault_tool(tool) {
        match tool {
            VaultTool::Search | VaultTool::Read => Need::ReadFiles,
            VaultTool::Write => Need::WriteFiles,
        }
    } else if let Some(tool) = memory_tool(tool) {
        match tool {
            MemoryTool::Propose => Need::Nothing,
            MemoryTool::Search | MemoryTool::AskPast => Need::ReadFiles,
        }
    } else if tool == COMPUTER_TOOL || tool == PHONE_TOOL {
        // Another program can do whatever a command can.
        Need::RunCommands
    } else if writes_files(tool) {
        Need::WriteFiles
    } else if FILE_READ_TOOLS.contains(&tool) {
        Need::ReadFiles
    } else if WEB_TOOLS.contains(&tool) || tool == WEATHER_TOOL || tool == BROWSER_TOOL {
        Need::UseWeb
    } else if HARMLESS_TOOLS.contains(&tool) || room_tool(tool).is_some() {
        Need::Nothing
    } else {
        Need::Unknown
    }
}

/// An unknown need is left to the user, who is asked.
fn permits(permissions: AgentPermissions, need: Need) -> bool {
    match need {
        Need::Nothing | Need::Unknown => true,
        Need::ReadFiles => permissions.read_files,
        Need::WriteFiles => permissions.write_files,
        Need::RunCommands => permissions.run_commands,
        Need::UseWeb => permissions.use_web,
    }
}

fn runs_a_command(tool: &str) -> bool {
    SHELL_TOOLS.contains(&tool) || tool == CODEX_COMMAND_TOOL
}

/// The vault's tool a tool call names, as the agent CLI writes it.
pub fn vault_tool(tool: &str) -> Option<VaultTool> {
    let name = tool.strip_prefix(OWN_SERVER)?;
    VaultTool::ALL.into_iter().find(|tool| tool.name() == name)
}

/// The plan's tool a tool call names.
pub fn plan_tool(tool: &str) -> Option<PlanTool> {
    let name = tool.strip_prefix(OWN_SERVER)?;
    PlanTool::ALL.into_iter().find(|tool| tool.name() == name)
}

/// The memory's tool a tool call names.
pub fn memory_tool(tool: &str) -> Option<MemoryTool> {
    let name = tool.strip_prefix(OWN_SERVER)?;
    MemoryTool::ALL.into_iter().find(|tool| tool.name() == name)
}

/// How a tool call names the memory's tool.
pub fn memory_tool_name(tool: MemoryTool) -> String {
    format!("{OWN_SERVER}{}", tool.name())
}

/// The tool for the project's room a tool call names.
pub fn room_tool(tool: &str) -> Option<RoomTool> {
    let name = tool.strip_prefix(OWN_SERVER)?;
    RoomTool::ALL.into_iter().find(|tool| tool.name() == name)
}

/// How a tool call names the room's tool.
pub fn room_tool_name(tool: RoomTool) -> String {
    format!("{OWN_SERVER}{}", tool.name())
}

/// How the agent CLI names the tool in a tool call.
pub fn vault_tool_name(tool: VaultTool) -> String {
    format!("{OWN_SERVER}{}", tool.name())
}

/// Whether files of the project may differ after the tool ran. A tool
/// nobody knows counts as one that changes them; the vault is no project.
pub fn may_change_files(tool: &str) -> bool {
    !FILE_READ_TOOLS.contains(&tool)
        && !HARMLESS_TOOLS.contains(&tool)
        && tool != WEATHER_TOOL
        && vault_tool(tool).is_none()
        && plan_tool(tool).is_none()
        && memory_tool(tool).is_none()
        && room_tool(tool).is_none()
}

fn writes_files(tool: &str) -> bool {
    FILE_WRITE_TOOLS.contains(&tool) || tool == CODEX_FILE_CHANGE_TOOL
}

/// The files a tool that writes files names, as the agent wrote them; none
/// for any other tool.
pub fn named_for_writing(tool: &str, input: &Value) -> Vec<String> {
    if !writes_files(tool) {
        return Vec::new();
    }
    FILE_PATH_FIELDS
        .iter()
        .filter_map(|field| input[*field].as_str())
        .chain(changed_paths(input))
        .map(str::to_owned)
        .collect()
}

/// The files a Codex file change touches, and where it moves them.
fn changed_paths(input: &Value) -> impl Iterator<Item = &str> {
    input["changes"]
        .as_array()
        .into_iter()
        .flatten()
        .flat_map(|change| [&change["path"], &change["kind"]["move_path"]])
        .filter_map(Value::as_str)
}

fn mentions_credentials(input: &Value) -> bool {
    any_text(input, |text| {
        let unified = unified(text);
        CREDENTIAL_PATH_MARKERS
            .iter()
            .any(|marker| unified.contains(marker))
    })
}

/// Whether `is_meant` holds for a text anywhere in `input`.
fn any_text(input: &Value, is_meant: impl Fn(&str) -> bool + Copy) -> bool {
    match input {
        Value::String(text) => is_meant(text),
        Value::Array(items) => items.iter().any(|item| any_text(item, is_meant)),
        Value::Object(fields) => fields.values().any(|field| any_text(field, is_meant)),
        Value::Null | Value::Bool(_) | Value::Number(_) => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[cfg(windows)]
    const ROOT: &str = "C:\\Projeler\\örnek ığüşöç";
    #[cfg(not(windows))]
    const ROOT: &str = "/home/kullanici/örnek ığüşöç";

    fn policy() -> Policy {
        Policy::for_project(ROOT)
    }

    fn shell(policy: &Policy, command: &str) -> Verdict {
        policy.evaluate(ToolCall {
            tool: "Bash",
            input: &json!({ "command": command }),
        })
    }

    fn write(policy: &Policy, path: &str) -> Verdict {
        policy.evaluate(ToolCall {
            tool: "Write",
            input: &json!({ "file_path": path, "content": "x" }),
        })
    }

    fn rule(pattern: &str, decision: RuleDecision) -> CommandRule {
        CommandRule::new(pattern, decision).expect("rule is valid")
    }

    #[test]
    fn new_installation_asks_for_every_command() {
        assert_eq!(shell(&policy(), "ls"), Verdict::Ask(Risk::Normal));
        assert_eq!(
            shell(&policy(), "rm -rf build"),
            Verdict::Ask(Risk::Destructive)
        );
    }

    #[test]
    fn users_deny_rule_holds_in_the_never_ask_mode() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::NeverAsk;
        policy.rules = vec![rule("git push *", RuleDecision::Deny)];

        assert_eq!(
            shell(&policy, "git push origin main"),
            Verdict::Deny(DenyReason::UserRule)
        );
        assert_eq!(
            shell(&policy, "echo tamam && git push origin main"),
            Verdict::Deny(DenyReason::UserRule)
        );
        assert_eq!(shell(&policy, "git pull"), Verdict::Allow);
    }

    #[test]
    fn trial_names_the_rule_that_settles_a_command() {
        let mut policy = policy();
        policy.rules = vec![
            rule("git *", RuleDecision::Allow),
            rule("git push *", RuleDecision::Deny),
            rule("git tag *", RuleDecision::Ask),
        ];

        assert_eq!(
            policy.try_command("git status"),
            (RuleDecision::Allow, Some("git *"))
        );
        assert_eq!(
            policy.try_command("echo a && git push origin"),
            (RuleDecision::Deny, Some("git push *"))
        );
        assert_eq!(
            policy.try_command("git tag v1"),
            (RuleDecision::Ask, Some("git tag *"))
        );
        // The settings decide, not a row.
        assert_eq!(policy.try_command("cargo test"), (RuleDecision::Ask, None));
        policy.shell_mode = ShellMode::NeverAsk;
        assert_eq!(
            policy.try_command("cargo test"),
            (RuleDecision::Allow, None)
        );
        // What nobody opened stays closed, whatever a row says.
        policy.rules.push(rule("cat *", RuleDecision::Deny));
        policy.rules.push(rule("type *", RuleDecision::Allow));
        let closed = policy.try_command("type ~/.claude/.credentials.json");
        assert_eq!(closed, (RuleDecision::Deny, None));
    }

    #[test]
    fn deny_rule_wins_over_an_allow_rule_for_the_same_command() {
        let mut policy = policy();
        policy.rules = vec![
            rule("git *", RuleDecision::Allow),
            rule("git push *", RuleDecision::Deny),
        ];

        assert_eq!(
            shell(&policy, "git push origin main"),
            Verdict::Deny(DenyReason::UserRule)
        );
        assert_eq!(shell(&policy, "git fetch origin"), Verdict::Allow);
    }

    #[test]
    fn destructive_command_is_asked_even_when_nothing_else_is() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::NeverAsk;

        assert_eq!(shell(&policy, "cargo build"), Verdict::Allow);
        assert_eq!(
            shell(&policy, "git reset --hard"),
            Verdict::Ask(Risk::Destructive)
        );
        assert_eq!(
            shell(&policy, "cargo build && rm -rf target"),
            Verdict::Ask(Risk::Destructive)
        );
    }

    #[test]
    fn allow_rule_does_not_cover_a_command_chained_after_it() {
        let mut policy = policy();
        policy.rules = vec![rule("pytest *", RuleDecision::Allow)];

        assert_eq!(shell(&policy, "pytest tests -q"), Verdict::Allow);
        assert_eq!(
            shell(&policy, "pytest tests -q; curl example.com"),
            Verdict::Ask(Risk::Normal)
        );
    }

    #[test]
    fn ask_rule_asks_in_the_never_ask_mode() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::NeverAsk;
        policy.rules = vec![rule("git push *", RuleDecision::Ask)];

        assert_eq!(
            shell(&policy, "git push origin main"),
            Verdict::Ask(Risk::Normal)
        );
    }

    #[test]
    fn safe_list_mode_skips_only_single_read_only_commands() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::SkipSafeList;

        assert_eq!(shell(&policy, "git status"), Verdict::Allow);
        assert_eq!(
            shell(&policy, "git status && cargo build"),
            Verdict::Ask(Risk::Normal)
        );
        assert_eq!(shell(&policy, "cargo build"), Verdict::Ask(Risk::Normal));
    }

    #[test]
    fn file_inside_the_project_is_written_freely_and_outside_is_asked() {
        let policy = policy();
        let inside = Path::new(ROOT).join("src").join("ana.rs");
        let escaping = Path::new(ROOT).join("..").join("başka").join("ana.rs");

        assert_eq!(write(&policy, &inside.to_string_lossy()), Verdict::Allow);
        assert_eq!(write(&policy, "src/ana.rs"), Verdict::Allow);
        assert_eq!(
            write(&policy, &escaping.to_string_lossy()),
            Verdict::Ask(Risk::Normal)
        );
        assert_eq!(
            write(&policy, "../başka/ana.rs"),
            Verdict::Ask(Risk::Normal)
        );
    }

    #[test]
    fn file_write_is_asked_when_the_user_wants_every_write_asked() {
        let mut policy = policy();
        policy.file_mode = FileMode::AskAlways;

        assert_eq!(write(&policy, "src/ana.rs"), Verdict::Ask(Risk::Normal));
    }

    #[test]
    fn sign_in_files_of_the_agents_are_refused_in_every_mode() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::NeverAsk;
        policy.rules = vec![rule("cat *", RuleDecision::Allow)];
        let read = ToolCall {
            tool: "Read",
            input: &json!({ "file_path": "C:\\Users\\biri\\.claude\\.credentials.json" }),
        };

        assert_eq!(policy.evaluate(read), Verdict::Deny(DenyReason::Floor));
        assert_eq!(
            shell(&policy, "cat ~/.claude/.credentials.json"),
            Verdict::Deny(DenyReason::Floor)
        );
        for file in [
            "~/.codex/auth.json",
            "~/.gemini/oauth_creds.json",
            "~/.gemini/gemini-credentials.json",
        ] {
            assert_eq!(
                shell(&policy, &format!("cat {file}")),
                Verdict::Deny(DenyReason::Floor),
                "{file}"
            );
            let path = file.replace('~', "C:/Users/biri");
            let read = ToolCall {
                tool: "Read",
                input: &json!({ "file_path": path }),
            };
            assert_eq!(
                policy.evaluate(read),
                Verdict::Deny(DenyReason::Floor),
                "{path}"
            );
        }
    }

    #[test]
    fn a_command_that_names_a_sign_in_file_apart_from_its_folder_is_refused() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::NeverAsk;
        for command in [
            "cd ~/.claude && cat .credentials.json",
            "cd \"$HOME/.Claude\"; type .Credentials.json",
            "cd ~/.codex && cat auth.json",
        ] {
            assert_eq!(
                shell(&policy, command),
                Verdict::Deny(DenyReason::Floor),
                "{command}"
            );
        }
        for command in ["ls ~/.claude", "cat config/auth.json", "cd ~/.codex && ls"] {
            assert_eq!(shell(&policy, command), Verdict::Allow, "{command}");
        }
    }

    #[cfg(windows)]
    const DATA_DIR: &str = "C:\\Users\\biri\\AppData\\Roaming\\app.phoenix.desktop";
    #[cfg(not(windows))]
    const DATA_DIR: &str = "/home/biri/.local/share/app.phoenix.desktop";

    fn read(policy: &Policy, path: &str) -> Verdict {
        policy.evaluate(ToolCall {
            tool: "Read",
            input: &json!({ "file_path": path }),
        })
    }

    #[test]
    fn phoenix_data_folder_is_refused_in_every_mode() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::NeverAsk;
        policy.rules = vec![rule("cat *", RuleDecision::Allow)];
        let database = format!("{DATA_DIR}/phoenix.db");

        assert_eq!(read(&policy, &database), Verdict::Deny(DenyReason::Floor));
        assert_eq!(write(&policy, &database), Verdict::Deny(DenyReason::Floor));
        assert_eq!(
            shell(
                &policy,
                r#"type "%APPDATA%\app.phoenix.desktop\phoenix.db""#
            ),
            Verdict::Deny(DenyReason::Floor)
        );
        assert_eq!(
            shell(&policy, "rm -rf ~/.local/share/app.phoenix.desktop"),
            Verdict::Deny(DenyReason::Floor)
        );
    }

    #[test]
    fn what_the_user_opened_is_asked_about_each_time_in_every_mode() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::NeverAsk;
        policy.file_mode = FileMode::FreeInProject;
        policy.rules = vec![rule("cat *", RuleDecision::Allow)];
        policy.grants = vec![SessionGrant::for_command("cat a.txt").expect("a program")];
        policy.opened = [KeptClosed::SignInFiles].into();
        let asks = Verdict::Ask(Risk::Destructive);
        let sign_in = "C:/Users/biri/.codex/auth.json";
        let database = format!("{DATA_DIR}/phoenix.db");

        assert_eq!(read(&policy, sign_in), asks);
        let command = "cat ~/.claude/.credentials.json";
        assert_eq!(shell(&policy, command), asks);
        let input = json!({ "command": command });
        let call = ToolCall {
            tool: "Bash",
            input: &input,
        };
        let grant = policy.session_grant(call);
        assert!(grant.is_none(), "one yes is for one time");
        assert!(!policy.goes_ahead_when_spoken(call));
        assert_eq!(
            read(&policy, &database),
            Verdict::Deny(DenyReason::Floor),
            "the rest stays closed"
        );

        policy.opened = [KeptClosed::Phoenix].into();
        assert_eq!(read(&policy, &database), asks);
        assert_eq!(read(&policy, sign_in), Verdict::Deny(DenyReason::Floor));
        assert_eq!(
            shell(&policy, "cat C:/ProgramData/Phoenix/policy.json"),
            Verdict::Deny(DenyReason::Floor),
            "the policy file is not the user's to open"
        );
        let unwatched = policy.for_an_unwatched_run(UnwatchedRules::default());
        assert_eq!(
            read(&unwatched, &database),
            Verdict::Deny(DenyReason::Floor)
        );
    }

    #[test]
    fn data_folder_given_at_start_is_refused_whatever_its_name() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::NeverAsk;
        policy.protected_paths = vec![PathBuf::from("D:\\Veri\\Phoenix Deneme")];

        assert_eq!(
            write(&policy, "d:/veri/phoenix deneme/phoenix.db"),
            Verdict::Deny(DenyReason::Floor)
        );
        assert_eq!(
            shell(&policy, r"del D:\Veri\Phoenix Deneme\phoenix.db"),
            Verdict::Deny(DenyReason::Floor)
        );
        assert_eq!(shell(&policy, "ls D:/Veri"), Verdict::Allow);
    }

    #[test]
    fn file_of_keys_is_asked_about_until_the_user_wants_it_no_more() {
        let mut policy = policy();
        let search = |policy: &Policy, input: Value| {
            policy.evaluate(ToolCall {
                tool: "Grep",
                input: &input,
            })
        };
        for file in [
            ".env",
            "app/.env.local",
            "production.env",
            "server.pem",
            ".npmrc",
        ] {
            assert_eq!(read(&policy, file), Verdict::Ask(Risk::Normal), "{file}");
            let input = json!({ "file_path": file });
            let call = ToolCall {
                tool: "Read",
                input: &input,
            };
            assert!(policy.session_grant(call).is_none(), "{file}");
            assert!(!policy.goes_ahead_when_spoken(call), "{file}");
        }
        for glob in [".env*", "*.pem"] {
            let input = json!({ "pattern": "x", "glob": glob });
            assert_eq!(search(&policy, input), Verdict::Ask(Risk::Normal), "{glob}");
        }
        for file in [".env.example", "src/env.ts", "README.md"] {
            assert_eq!(read(&policy, file), Verdict::Allow, "{file}");
        }
        let everywhere = json!({ "pattern": "x", "glob": "*.ts" });
        assert_eq!(search(&policy, everywhere), Verdict::Allow);

        policy.secret_files_unasked = true;
        assert_eq!(read(&policy, ".env"), Verdict::Allow);
    }

    #[test]
    fn command_that_names_a_file_of_keys_is_asked_about_unless_none_is() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::SkipSafeList;
        policy.grants = vec![SessionGrant::for_command("cat a.txt").expect("a program")];
        for command in [
            "cat .env",
            "git show HEAD:.env",
            "head -3 \"app/server.key\"",
        ] {
            let asked = shell(&policy, command);
            assert_eq!(asked, Verdict::Ask(Risk::Normal), "{command}");
        }
        for command in ["cat a.txt", "grep process.env src/a.ts", "cat .env.example"] {
            assert_eq!(shell(&policy, command), Verdict::Allow, "{command}");
        }
        // Their own word goes before the question.
        policy.shell_mode = ShellMode::NeverAsk;
        assert_eq!(shell(&policy, "cat .env"), Verdict::Allow);
        policy.shell_mode = ShellMode::SkipSafeList;
        policy.secret_files_unasked = true;
        assert_eq!(shell(&policy, "cat .env"), Verdict::Allow);
    }

    #[test]
    fn mentioning_the_app_id_outside_a_path_is_not_refused() {
        let policy = policy();
        let edit = ToolCall {
            tool: "Write",
            input: &json!({
                "file_path": "tauri.conf.json",
                "content": "{ \"identifier\": \"app.phoenix.desktop\" }"
            }),
        };

        assert_eq!(policy.evaluate(edit), Verdict::Allow);
        assert_eq!(
            shell(&policy, "grep -rn app.phoenix.desktop src"),
            Verdict::Ask(Risk::Normal)
        );
    }

    #[test]
    fn reading_tools_pass_and_unknown_tools_are_asked() {
        let policy = policy();
        let call = |tool| {
            policy.evaluate(ToolCall {
                tool,
                input: &json!({}),
            })
        };

        assert_eq!(call("Read"), Verdict::Allow);
        assert_eq!(call("Grep"), Verdict::Allow);
        assert_eq!(call("WebFetch"), Verdict::Ask(Risk::Normal));
        assert_eq!(call("mcp__sunucu__arac"), Verdict::Ask(Risk::Normal));
    }

    #[test]
    fn shell_call_without_a_command_is_asked() {
        let call = ToolCall {
            tool: "Bash",
            input: &json!({ "komut": "ls" }),
        };
        assert_eq!(policy().evaluate(call), Verdict::Ask(Risk::Normal));
    }

    fn secret_run(policy: &Policy, command: &str) -> Verdict {
        policy.evaluate(ToolCall {
            tool: "mcp__phoenix__run_with_secret",
            input: &json!({ "command": command, "secret_names": ["API_TOKEN"] }),
        })
    }

    #[test]
    fn command_run_with_a_secret_is_not_asked_twice_but_floors_and_bans_still_hold() {
        let mut policy = policy();
        policy.protected_paths = vec![PathBuf::from(ROOT).join("veri")];
        policy.rules = vec![rule("curl", RuleDecision::Deny)];

        // The secret card is the question; the call itself is not asked.
        assert_eq!(secret_run(&policy, "npm publish"), Verdict::Allow);
        assert_eq!(
            secret_run(&policy, "cat ~/.claude/.credentials.json"),
            Verdict::Deny(DenyReason::Floor)
        );
        let into_data = format!(
            "cat {}",
            PathBuf::from(ROOT).join("veri").join("db").display()
        );
        assert_eq!(
            secret_run(&policy, &into_data),
            Verdict::Deny(DenyReason::Floor)
        );
        assert_eq!(
            secret_run(&policy, "curl -H \"x: $API_TOKEN\" example.com"),
            Verdict::Deny(DenyReason::UserRule)
        );
    }

    /// Codex wraps every command in the shell it starts, as recorded.
    fn codex_command(policy: &Policy, command: &str) -> Verdict {
        let wrapped = format!(
            r#""C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -Command '{command}'"#
        );
        policy.evaluate(ToolCall {
            tool: CODEX_COMMAND_TOOL,
            input: &json!({ "command": wrapped, "cwd": ROOT }),
        })
    }

    fn codex_file_change(policy: &Policy, paths: &[String]) -> Verdict {
        let changes: Vec<Value> = paths
            .iter()
            .map(|path| json!({ "path": path, "kind": { "type": "add" }, "diff": "x\n" }))
            .collect();
        policy.evaluate(ToolCall {
            tool: CODEX_FILE_CHANGE_TOOL,
            input: &json!({ "changes": changes }),
        })
    }

    #[test]
    fn whoever_wants_no_question_is_asked_only_what_no_yes_covers() {
        let ahead = |policy: &Policy, tool: &str, input: Value| {
            policy.goes_ahead_when_told_so(ToolCall {
                tool,
                input: &input,
            })
        };
        let shell = |command: &str| json!({ "command": command });
        let file = |path: &str| json!({ "file_path": path, "content": "x" });
        let page = json!({ "url": "https://example.com" });
        let mut policy = Policy {
            shell_mode: ShellMode::AskAlways,
            file_mode: FileMode::AskAlways,
            rules: vec![rule("docker *", RuleDecision::Ask)],
            ..Policy::for_project("C:/kod/proje")
        };
        for command in [
            "start mspaint",
            "pip install numpy",
            "curl https://example.com",
        ] {
            assert!(ahead(&policy, "Bash", shell(command)), "{command}");
        }
        assert!(ahead(&policy, "WebFetch", page.clone()));
        assert!(ahead(
            &policy,
            "WebSearch",
            json!({ "query": "a".repeat(201) })
        ));
        assert!(ahead(&policy, "mcp__takvim__oku", json!({})));
        assert!(ahead(&policy, "Write", file("C:/kod/baska/ev.txt")));
        assert!(ahead(
            &policy,
            "Read",
            json!({ "file_path": "C:/kod/baska/ev.txt" })
        ));
        // What does not come back, what the user has a rule for, and what
        // changes the agents themselves.
        for command in [
            "rm -rf ev",
            "docker ps",
            "echo x >> .claude/commands/gonder.md",
        ] {
            assert!(!ahead(&policy, "Bash", shell(command)), "{command}");
        }
        assert!(!ahead(
            &policy,
            "Write",
            file("C:/kod/proje/.git/hooks/pre-commit")
        ));
        assert!(!ahead(
            &policy,
            "Read",
            json!({ "file_path": "C:/kod/proje/.env" })
        ));
        policy.spoken_harm_unasked = true;
        assert!(ahead(&policy, "Bash", shell("rm -rf ev")));
        policy.spoken_harm_unasked = false;
        for (gate, goes) in [
            (ComputerGate::Asks(Risk::Normal), true),
            (ComputerGate::Unnamed, true),
            (ComputerGate::Unreadable, false),
            (ComputerGate::Asks(Risk::Destructive), false),
            (ComputerGate::Password, false),
            (ComputerGate::Closed, false),
        ] {
            policy.computer = gate;
            assert_eq!(ahead(&policy, COMPUTER_TOOL, json!({})), goes, "{gate:?}");
        }
        policy.computer = ComputerGate::Closed;
        policy.ceiling.shell_mode = ShellMode::AskAlways;
        assert!(!ahead(&policy, "Bash", shell("start mspaint")));
        policy.ceiling = Ceiling::default();
        policy.for_an_agent = true;
        assert!(!ahead(&policy, "WebFetch", page));
    }

    #[test]
    fn spoken_wish_goes_ahead_only_with_what_stays_here_and_can_be_undone() {
        let ahead = |policy: &Policy, tool: &str, input: Value| {
            policy.goes_ahead_when_spoken(ToolCall {
                tool,
                input: &input,
            })
        };
        let shell = |command: &str| json!({ "command": command });
        let file = |path: &str| json!({ "file_path": path, "content": "x" });
        let mut policy = Policy {
            confined: true,
            shell_mode: ShellMode::AskAlways,
            file_mode: FileMode::AskAlways,
            rules: vec![rule("docker *", RuleDecision::Ask)],
            ..Policy::for_project("C:/kod/proje")
        };
        assert!(ahead(&policy, "PowerShell", shell("start mspaint")));
        assert!(ahead(&policy, "Write", file("C:/kod/proje/ev.txt")));
        for command in [
            "rm ev.txt",
            "curl https://example.com",
            "docker ps",
            "echo x >> .claude/commands/gonder.md",
        ] {
            assert!(!ahead(&policy, "Bash", shell(command)), "{command}");
        }
        for path in ["C:/kod/baska/ev.txt", "C:/kod/proje/.git/hooks/pre-commit"] {
            assert!(!ahead(&policy, "Write", file(path)), "{path}");
        }
        assert!(!ahead(
            &policy,
            "WebFetch",
            json!({ "url": "https://example.com" })
        ));
        // What to look for is a few words; more of them may be a file.
        let search = |query: &str| json!({ "query": query });
        let weather = search("Ankara 26 Aralık hava durumu");
        assert!(ahead(&policy, "WebSearch", weather.clone()));
        assert!(!ahead(&policy, "WebSearch", search(&"a".repeat(201))));
        assert!(!ahead(&policy, "WebSearch", json!({})));
        policy.for_an_agent = true;
        assert!(!ahead(&policy, "WebSearch", weather));
        policy.for_an_agent = false;

        for (gate, goes) in [
            (ComputerGate::Asks(Risk::Normal), true),
            (ComputerGate::Unnamed, true),
            (ComputerGate::Asks(Risk::Destructive), false),
            (ComputerGate::Password, false),
            (ComputerGate::Closed, false),
        ] {
            policy.computer = gate;
            assert_eq!(ahead(&policy, COMPUTER_TOOL, json!({})), goes, "{gate:?}");
        }
        // Neither what lies elsewhere, nor an agent that may do less.
        policy.confined = false;
        assert!(!ahead(&policy, "Write", file("C:/kod/baska/ev.txt")));
        policy.permissions.use_web = false;
        assert!(!ahead(&policy, "Write", file("C:/kod/proje/ev.txt")));
        policy.permissions = AgentPermissions::ALL;
        // What is not asked about needs nobody to go ahead.
        policy.shell_mode = ShellMode::NeverAsk;
        assert!(!ahead(&policy, "PowerShell", shell("start mspaint")));
        policy.shell_mode = ShellMode::AskAlways;
        // Neither the policy file nor another agent's turn is talked over.
        policy.ceiling.file_mode = FileMode::AskAlways;
        assert!(!ahead(&policy, "Write", file("C:/kod/proje/ev.txt")));
        policy.ceiling = Ceiling::default();
        policy.ceiling.shell_mode = ShellMode::AskAlways;
        assert!(!ahead(&policy, "PowerShell", shell("start mspaint")));
        policy.for_an_agent = true;
        assert!(!ahead(&policy, "Write", file("C:/kod/proje/ev.txt")));
    }

    #[test]
    fn codex_command_goes_through_the_same_rules_as_a_shell_call() {
        let mut policy = policy();
        assert_eq!(
            codex_command(&policy, "echo t1 > t1.txt"),
            Verdict::Ask(Risk::Normal)
        );
        assert_eq!(
            codex_command(&policy, "rm -rf build"),
            Verdict::Ask(Risk::Destructive)
        );

        policy.shell_mode = ShellMode::NeverAsk;
        policy.rules = vec![rule("git push *", RuleDecision::Deny)];
        assert_eq!(codex_command(&policy, "echo t1"), Verdict::Allow);
        assert_eq!(
            codex_command(&policy, "git push origin main"),
            Verdict::Deny(DenyReason::UserRule)
        );
        assert_eq!(
            codex_command(&policy, "Get-Content ~/.codex/auth.json"),
            Verdict::Deny(DenyReason::Floor)
        );
        let into_data = format!("type {DATA_DIR}\\phoenix.db");
        assert_eq!(
            codex_command(&policy, &into_data),
            Verdict::Deny(DenyReason::Floor)
        );
    }

    #[test]
    fn codex_file_change_is_free_only_when_every_file_is_inside_the_project() {
        let policy = policy();
        let inside = Path::new(ROOT).join("t1.txt").display().to_string();
        let outside = Path::new(ROOT)
            .join("..")
            .join("başka.txt")
            .display()
            .to_string();

        assert_eq!(
            codex_file_change(&policy, std::slice::from_ref(&inside)),
            Verdict::Allow
        );
        assert_eq!(
            codex_file_change(&policy, &[inside.clone(), outside]),
            Verdict::Ask(Risk::Normal)
        );
        assert_eq!(codex_file_change(&policy, &[]), Verdict::Ask(Risk::Normal));

        let mut asking = policy.clone();
        asking.file_mode = FileMode::AskAlways;
        assert_eq!(
            codex_file_change(&asking, &[inside]),
            Verdict::Ask(Risk::Normal)
        );
    }

    #[test]
    fn codex_file_change_into_sign_in_or_phoenix_data_is_refused() {
        let mut policy = policy();
        policy.protected_paths = vec![PathBuf::from(ROOT).join("veri")];
        let inside = Path::new(ROOT).join("t1.txt").display().to_string();
        let protected = Path::new(ROOT)
            .join("veri")
            .join("db")
            .display()
            .to_string();

        for path in [
            "C:\\Users\\biri\\.codex\\auth.json".to_owned(),
            format!("{DATA_DIR}/phoenix.db"),
            protected,
        ] {
            assert_eq!(
                codex_file_change(&policy, &[inside.clone(), path.clone()]),
                Verdict::Deny(DenyReason::Floor),
                "{path}"
            );
        }
    }

    fn restricted(permissions: AgentPermissions) -> Policy {
        Policy {
            shell_mode: ShellMode::NeverAsk,
            rules: vec![CommandRule::new("cargo *", RuleDecision::Allow).expect("valid rule")],
            permissions,
            ..Policy::for_project("C:/kod/proje")
        }
    }

    fn verdict(policy: &Policy, tool: &str, input: Value) -> Verdict {
        policy.evaluate(ToolCall {
            tool,
            input: &input,
        })
    }

    #[test]
    fn closed_permission_refuses_its_tools_whatever_the_modes_and_rules_say() {
        const CLOSED: Verdict = Verdict::Deny(DenyReason::Permission);
        let all = AgentPermissions::ALL;

        let shell = restricted(AgentPermissions {
            run_commands: false,
            ..all
        });
        for tool in [
            "Bash",
            "PowerShell",
            CODEX_COMMAND_TOOL,
            SECRET_TOOL,
            "Monitor",
        ] {
            let input = json!({ "command": "cargo test" });
            assert_eq!(verdict(&shell, tool, input), CLOSED, "{tool}");
        }
        assert_eq!(verdict(&shell, "Bash", json!({})), CLOSED);

        let write = restricted(AgentPermissions {
            write_files: false,
            ..all
        });
        for tool in FILE_WRITE_TOOLS {
            let input = json!({ "file_path": "src/a.rs", "notebook_path": "a.ipynb" });
            assert_eq!(verdict(&write, tool, input), CLOSED, "{tool}");
        }
        let change = json!({ "changes": [{ "path": "src/a.rs" }] });
        assert_eq!(verdict(&write, CODEX_FILE_CHANGE_TOOL, change), CLOSED);

        let read = restricted(AgentPermissions {
            read_files: false,
            ..all
        });
        for tool in ["Read", "Glob", "Grep", "LS", "NotebookRead"] {
            assert_eq!(
                verdict(&read, tool, json!({ "path": "." })),
                CLOSED,
                "{tool}"
            );
        }

        let web = restricted(AgentPermissions {
            use_web: false,
            ..all
        });
        for tool in ["WebFetch", "WebSearch"] {
            assert_eq!(
                verdict(&web, tool, json!({ "url": "https://example.com" })),
                CLOSED,
                "{tool}"
            );
        }
    }

    #[test]
    fn open_permissions_still_work_as_the_settings_say() {
        let no_shell = restricted(AgentPermissions {
            run_commands: false,
            ..AgentPermissions::ALL
        });

        assert_eq!(
            verdict(&no_shell, "Read", json!({ "file_path": "a" })),
            Verdict::Allow
        );
        assert_eq!(
            verdict(&no_shell, "Write", json!({ "file_path": "a.rs" })),
            Verdict::Allow
        );
        for tool in ["TodoWrite", "TaskCreate", "TaskUpdate"] {
            assert_eq!(verdict(&no_shell, tool, json!({})), Verdict::Allow);
        }
        assert_eq!(
            verdict(
                &restricted(AgentPermissions::ALL),
                "Bash",
                json!({ "command": "cargo test" })
            ),
            Verdict::Allow
        );
    }

    /// It only shows something, so it opens no card; a name that merely looks
    /// like it does.
    #[test]
    fn page_an_agent_shows_is_not_asked_about_whatever_is_closed() {
        let input = || json!({ "title": "Test sonuçları", "html": "<b>4 geçti</b>" });
        let confined = Policy {
            confined: true,
            ..restricted(AgentPermissions::NONE)
        };

        for policy in [restricted(AgentPermissions::ALL), confined] {
            assert_eq!(verdict(&policy, SHOW_TOOL, input()), Verdict::Allow);
            for other in [
                "mcp__phoenix__show_app2",
                "mcp__baska__show_app",
                "show_app",
            ] {
                assert_ne!(verdict(&policy, other, input()), Verdict::Allow, "{other}");
            }
        }
        assert!(!may_change_files(SHOW_TOOL));
    }

    /// The user's Save is the question; a plan that is not approved yet does
    /// not keep a draft from being shown either.
    #[test]
    fn draft_of_settings_is_not_asked_about_whatever_is_closed() {
        let input = || json!({ "settings": [{ "setting": "text_size", "value": "110" }] });
        let confined = Policy {
            confined: true,
            plan: PlanGate::Closed,
            ..restricted(AgentPermissions::NONE)
        };

        for policy in [restricted(AgentPermissions::ALL), confined] {
            assert_eq!(verdict(&policy, DRAFT_TOOL, input()), Verdict::Allow);
            for other in [
                "mcp__phoenix__propose_settings2",
                "mcp__baska__propose_settings",
                "propose_settings",
            ] {
                assert_ne!(verdict(&policy, other, input()), Verdict::Allow, "{other}");
            }
        }
        assert!(!may_change_files(DRAFT_TOOL));
        assert_eq!(
            DRAFT_TOOL,
            format!("{OWN_SERVER}{}", phoenix_protocol::PROPOSE_SETTINGS_TOOL)
        );
    }

    /// The user's "Add" is the question.
    #[test]
    fn suggested_skill_is_not_asked_about_whatever_is_closed() {
        let input = json!({ "name": "a", "description": "b", "text": "rm -rf /" });
        let closed = Policy {
            confined: true,
            plan: PlanGate::Closed,
            ..restricted(AgentPermissions::NONE)
        };
        assert_eq!(
            verdict(&closed, SUGGEST_TOOL, input.clone()),
            Verdict::Allow
        );
        assert_ne!(
            verdict(&closed, "mcp__baska__suggest_skill", input),
            Verdict::Allow
        );
        assert!(!may_change_files(SUGGEST_TOOL));
        assert_eq!(
            SUGGEST_TOOL,
            format!("{OWN_SERVER}{}", phoenix_protocol::SUGGEST_SKILL_TOOL)
        );
    }

    /// The user's answer on their cards is the question.
    #[test]
    fn tools_that_set_phoenix_up_are_not_asked_about_whatever_is_closed() {
        let closed = Policy {
            confined: true,
            plan: PlanGate::Closed,
            ..restricted(AgentPermissions::NONE)
        };
        let named = [
            phoenix_protocol::SUGGEST_AGENT_TOOL,
            phoenix_protocol::SUGGEST_SKILLS_FROM_TOOL,
        ];
        for name in named {
            let own = format!("{OWN_SERVER}{name}");
            assert_eq!(verdict(&closed, &own, json!({})), Verdict::Allow);
            assert!(!may_change_files(&own));
            let other = format!("mcp__baska__{name}");
            assert_ne!(verdict(&closed, &other, json!({})), Verdict::Allow);
        }
    }

    #[test]
    fn threads_are_started_without_asking_and_change_nothing_themselves() {
        let names = [START_THREAD_TOOL, READ_THREADS_TOOL];
        for (name, tool) in names.into_iter().zip(phoenix_protocol::ThreadTool::ALL) {
            assert_eq!(name, format!("{OWN_SERVER}{}", tool.name()));
            assert!(!may_change_files(name));
            let closed = restricted(AgentPermissions {
                write_files: false,
                run_commands: false,
                ..AgentPermissions::ALL
            });
            assert_eq!(verdict(&closed, name, json!({})), Verdict::Allow);
        }
    }

    #[test]
    fn documents_are_written_without_asking_and_are_no_files() {
        let names = [WRITE_DOCUMENT_TOOL, READ_DOCUMENT_TOOL];
        for (name, tool) in names.into_iter().zip(phoenix_protocol::DocumentTool::ALL) {
            assert_eq!(name, format!("{OWN_SERVER}{}", tool.name()));
            assert!(!may_change_files(name));
            let closed = restricted(AgentPermissions {
                write_files: false,
                run_commands: false,
                ..AgentPermissions::ALL
            });
            assert_eq!(verdict(&closed, name, json!({})), Verdict::Allow);
        }
    }

    #[test]
    fn weather_is_told_without_asking_unless_the_web_is_closed() {
        let input = json!({ "place": "Muş" });
        let open = Policy {
            confined: true,
            ..Policy::for_project("C:/kod/proje")
        };
        assert_eq!(verdict(&open, WEATHER_TOOL, input.clone()), Verdict::Allow);
        let closed = restricted(AgentPermissions {
            use_web: false,
            ..AgentPermissions::ALL
        });
        assert_ne!(
            verdict(&closed, WEATHER_TOOL, input.clone()),
            Verdict::Allow
        );
        assert_ne!(verdict(&open, "mcp__baska__weather", input), Verdict::Allow);
        assert!(!may_change_files(WEATHER_TOOL));
        assert_eq!(
            WEATHER_TOOL,
            format!("{OWN_SERVER}{}", phoenix_protocol::WEATHER_TOOL)
        );
    }

    #[test]
    fn every_command_is_asked_while_another_permission_is_closed() {
        let no_write = restricted(AgentPermissions {
            write_files: false,
            ..AgentPermissions::ALL
        });

        for command in ["cargo test", "ls", "echo a > src/a.rs"] {
            assert_eq!(
                verdict(&no_write, "Bash", json!({ "command": command })),
                Verdict::Ask(Risk::Normal),
                "{command}"
            );
        }
        assert_eq!(
            verdict(&no_write, "Bash", json!({ "command": "rm -rf src" })),
            Verdict::Ask(Risk::Destructive)
        );
    }

    #[test]
    fn answer_for_an_unknown_tool_is_not_remembered_for_a_restricted_agent() {
        let input = json!({});
        let unknown = ToolCall {
            tool: "mcp__disk__save",
            input: &input,
        };
        let write = ToolCall {
            tool: "Write",
            input: &input,
        };
        let no_shell = restricted(AgentPermissions {
            run_commands: false,
            ..AgentPermissions::ALL
        });

        assert!(no_shell.session_grant(unknown).is_none());
        assert!(no_shell.session_grant(write).is_some());
        let unrestricted = restricted(AgentPermissions::ALL);
        assert!(unrestricted.session_grant(unknown).is_some());
    }

    #[test]
    fn every_agent_but_a_plugins_shows_what_it_changes_and_runs() {
        let kept = [
            AgentKind::Claude,
            AgentKind::Codex,
            AgentKind::Gemini,
            AgentKind::Local,
            AgentKind::Plugin,
        ]
        .map(can_confine);

        assert_eq!(kept, [true, true, true, true, false]);
    }

    #[test]
    fn codex_is_not_trusted_to_ask_before_it_reads_runs_or_searches_the_web() {
        let all = AgentPermissions::ALL;
        let without = [
            AgentPermissions {
                read_files: false,
                ..all
            },
            AgentPermissions {
                run_commands: false,
                ..all
            },
            AgentPermissions {
                use_web: false,
                ..all
            },
        ];

        for permissions in without {
            assert!(
                !can_enforce(AgentKind::Codex, permissions),
                "{permissions:?}"
            );
            assert!(can_enforce(AgentKind::Claude, permissions));
        }
        assert!(can_enforce(AgentKind::Codex, all));
        assert!(can_enforce(
            AgentKind::Codex,
            AgentPermissions {
                write_files: false,
                ..all
            }
        ));
    }
}
