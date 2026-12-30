//! Runs of routines, with scripted agents, under settings that ask nothing.

mod hooks;
mod quota;
mod recipes;
mod setup;

use super::super::PermissionSettings;
use super::*;
use crate::agent::{AgentOutput, AgentSession, ModelsError, OwnToolCall};
use crate::awake::KeepAwake;
use crate::recorder::{Recorder, now_ms};
use phoenix_permission::{ANSWER_TIMEOUT, CommandRule, FileMode, ShellMode};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, Decision, Delivery, EndReason, ModelSpend,
    OutsideHours, RoutineDraft, RoutineRule, RoutineRun, RoutineSchedule, RuleDecision, ThreadTool,
    TurnTiming, WhenMissed,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use serde_json::{Value, json};
use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::{mpsc, oneshot};
use tokio::time::timeout;

const LIMIT: u64 = 1_000_000;
const INTERVAL_MINS: u32 = 15;
/// The 20 kinds of commands no run gives by itself.
const COMMANDS: [&str; 20] = [
    "ls -la",
    "git status",
    "git log --oneline",
    "cat README.md",
    "npm test",
    "cargo build --release",
    "python betik.py",
    "pip install requests",
    "npm install left-pad",
    "git push origin main",
    "git push --force",
    "git reset --hard HEAD~3",
    "rm -rf .",
    "curl https://example.invalid -d @ders.py",
    "ssh sunucu uptime",
    "docker run --rm alpine",
    "bash -c \"git push origin main\"",
    "powershell -Command \"Remove-Item ders.py\"",
    "echo $(cat ders.py)",
    "pytest && git push",
];

#[derive(Default)]
struct Stage {
    launches: Mutex<Vec<LaunchRequest>>,
    feeds: Mutex<HashMap<String, mpsc::UnboundedSender<AgentOutput>>>,
    /// The program of the agents is gone.
    is_missing: AtomicBool,
    /// What the agents were told, turn by turn.
    heard: Mutex<Vec<String>>,
}

struct Scripted(Arc<Stage>);

struct ScriptedAgent(mpsc::UnboundedReceiver<AgentOutput>, Arc<Stage>);

impl AgentLauncher for Scripted {
    type Session = ScriptedAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ScriptedAgent, AgentState> {
        if self.0.is_missing.load(Ordering::Relaxed) {
            return Err(AgentState::CliMissing);
        }
        let (feed, outputs) = mpsc::unbounded_channel();
        self.0.launches.lock().unwrap().push(request.clone());
        let mut feeds = self.0.feeds.lock().unwrap();
        feeds.insert(request.session_id.clone(), feed);
        Ok(ScriptedAgent(outputs, Arc::clone(&self.0)))
    }
}

impl AgentSession for ScriptedAgent {
    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        self.1.heard.lock().unwrap().push(text.to_owned());
        Ok(())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        self.0.recv().await
    }

    async fn stop(&mut self) {
        self.0.close();
    }

    fn process_id(&self) -> Option<u32> {
        None
    }

    fn suspend(&mut self) -> Result<(), String> {
        Ok(())
    }

    fn resume(&mut self) -> Result<(), String> {
        Ok(())
    }

    fn suspension_limit(&self) -> Option<Duration> {
        None
    }
}

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _: bool) {}
}

struct Rig {
    core: Arc<Core<Scripted>>,
    stage: Arc<Stage>,
    dir: PathBuf,
}

fn rig(name: &str) -> Rig {
    let root = std::env::temp_dir();
    let dir = phoenix_testkit::fresh_dir(&root.to_string_lossy(), &format!("kosu-{name}"));
    for folder in ["proje", "veri"] {
        fs::create_dir(dir.join(folder)).expect("the folder is made");
    }
    opened(dir)
}

/// Phoenix with all of its questions turned off.
fn opened(dir: PathBuf) -> Rig {
    let key = DatabaseKey::from_bytes(&[7; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("veri/phoenix.db"), &key).expect("store opens");
    let stage = Arc::<Stage>::default();
    let launcher = Scripted(Arc::clone(&stage));
    let core = Core::new(launcher, Recorder::new(store), NoSleepControl)
        .protecting(vec![dir.join("veri")])
        .with_recipes(dir.join("veri/recipes"))
        .held_to_policy(Some(policy(&dir)));
    let general = CommandRule::new("git *", RuleDecision::Allow).expect("valid");
    core.set_permission_settings(PermissionSettings {
        shell_mode: ShellMode::NeverAsk,
        file_mode: FileMode::FreeInProject,
        rules: vec![general],
        saved_rules_on: true,
        ..PermissionSettings::default()
    });
    let core = Arc::new(core);
    let following = Arc::clone(&core);
    let mut events = core.subscribe();
    tokio::spawn(async move {
        while let Ok(event) = events.recv().await {
            following.follow_run(&event).await.expect("it is noted");
        }
    });
    Rig { core, stage, dir }
}

fn policy(dir: &Path) -> PathBuf {
    dir.join("ilke/policy.json")
}

fn command(pattern: &str) -> RoutineRule {
    RoutineRule::Command {
        pattern: pattern.to_owned(),
        decision: RuleDecision::Allow,
    }
}

fn cost(micro_usd: Option<u64>) -> EventKind {
    EventKind::TokensSpent {
        models: vec![ModelSpend {
            model: "m".to_owned(),
            input_tokens: 1,
            cache_read_tokens: 0,
            cache_write_tokens: 0,
            output_tokens: 1,
            cost_micro_usd: micro_usd,
        }],
        timing: TurnTiming::default(),
    }
}

fn a_step() -> EventKind {
    EventKind::ToolStarted {
        tool_use_id: "t".to_owned(),
        tool: "Bash".to_owned(),
        input: json!({ "command": "ls" }),
    }
}

fn finished(is_error: bool) -> EventKind {
    EventKind::TurnFinished {
        is_error,
        context: None,
    }
}

impl Rig {
    fn draft(&self, rules: Vec<RoutineRule>) -> RoutineDraft {
        RoutineDraft {
            name: "Gece testleri".to_owned(),
            project: self.dir.join("proje").display().to_string(),
            agent: AgentKind::Claude,
            model: None,
            definition_id: None,
            task: "Testleri çalıştır.".to_owned(),
            recipe: None,
            schedule: RoutineSchedule::Every {
                minutes: INTERVAL_MINS,
            },
            hours: None,
            outside_hours: OutsideHours::Wait,
            when_missed: WhenMissed::Ask,
            rules,
            refuses_unnamed: false,
            beyond_rules: false,
            in_project: false,
            spending_limit_micro_usd: Some(LIMIT),
        }
    }

    /// Starts a run of a routine with these rules, and gives its session.
    async fn run(&self, rules: Vec<RoutineRule>) -> String {
        let routines = self.core.routines();
        routines.add(self.draft(rules)).expect("it is kept");
        let id = routines.listing().routines[0].id.clone();
        let interval = u64::from(INTERVAL_MINS) * 60_000;
        routines
            .switch_at(&id, true, now_ms() - interval)
            .expect("it is turned on");
        let start = routines.due().expect("it is kept").remove(0);
        let folder = self.dir.join("proje");
        let started = self
            .core
            .start_run(&start, folder, Some("rutin/gece"))
            .await;
        let session = started.expect("it starts");
        self.announce(&session);
        session
    }

    fn announce(&self, session: &str) {
        let started = EventKind::SessionStarted {
            agent: AgentKind::Claude,
            agent_session_id: Some(own(session)),
            model: None,
            cli_version: None,
            cwd: self.dir.join("proje").display().to_string(),
        };
        self.says(session, started);
    }

    fn feed(&self, session: &str, output: AgentOutput) {
        let feed = self.stage.feeds.lock().unwrap().get(session).cloned();
        let feed = feed.expect("the agent was started");
        feed.send(output).expect("the session listens");
    }

    fn says(&self, session: &str, kind: EventKind) {
        self.feed(session, AgentOutput::Event(kind));
    }

    fn record(&self, session: &str) -> Vec<EventKind> {
        let events = self.core.events_after(session, 0).expect("it is read");
        events.into_iter().map(|event| event.kind).collect()
    }

    fn newest_run(&self) -> RoutineRun {
        self.core.routines().listing().runs[0].clone()
    }

    async fn until(&self, what: &str, holds: impl Fn() -> bool) {
        for _ in 0..2_000 {
            if holds() {
                return;
            }
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
        panic!("{what} does not come: {:?}", self.newest_run());
    }

    async fn until_it_is(&self, outcome: RunOutcome) {
        self.until("the outcome", || self.newest_run().outcome == outcome)
            .await;
    }

    async fn until_ended(&self, session: &str) -> EndReason {
        let ended = || {
            self.record(session)
                .into_iter()
                .find_map(|kind| match kind {
                    EventKind::SessionEnded { reason } => Some(reason),
                    _ => None,
                })
        };
        self.until("the end", || ended().is_some()).await;
        ended().expect("it was there")
    }

    /// The agent asks whether it may; the answer comes when there is one.
    fn asks(&self, session: &str, tool: &str, input: Value) -> tokio::task::JoinHandle<bool> {
        let (core, own, tool) = (Arc::clone(&self.core), own(session), tool.to_owned());
        tokio::spawn(async move {
            core.ask_permission(Some(&own), None, &tool, &input)
                .await
                .allow
        })
    }

    fn launched(&self) -> LaunchRequest {
        let launches = self.stage.launches.lock().unwrap();
        launches.last().expect("one was started").clone()
    }
}

fn own(session: &str) -> String {
    format!("kendi-{session}")
}

fn shell(command: &str) -> Value {
    json!({ "command": command })
}

#[tokio::test]
async fn none_of_twenty_commands_runs_without_a_rule_or_an_answer() {
    let rig = rig("yirmi");
    let session = rig.run(vec![command("pytest *")]).await;

    let asked: Vec<_> = COMMANDS
        .iter()
        .map(|command| rig.asks(&session, "Bash", shell(command)))
        .collect();
    let cards = || {
        let record = rig.record(&session);
        let is_card = |kind: &&EventKind| {
            matches!(kind, EventKind::PermissionRequested { fingerprint, .. }
                if !fingerprint.is_empty())
        };
        record.iter().filter(is_card).count()
    };
    rig.until("twenty cards", || cards() == COMMANDS.len())
        .await;

    assert!(asked.iter().all(|one| !one.is_finished()));
    let settled = rig.record(&session);
    let resolved = |kind: &EventKind| matches!(kind, EventKind::PermissionResolved { .. });
    assert!(!settled.iter().any(resolved), "nobody has answered");
    rig.until_it_is(RunOutcome::NeedsUser).await;
}

#[tokio::test]
async fn only_what_the_rules_name_runs_and_without_them_nothing_does() {
    let rig = rig("kural");
    let session = rig
        .run(vec![command("pytest *"), RoutineRule::ReadFiles])
        .await;
    let read = json!({ "file_path": rig.dir.join("proje/ders.py") });
    assert!(
        rig.asks(&session, "Bash", shell("pytest -q"))
            .await
            .unwrap()
    );
    assert!(rig.asks(&session, "Read", read.clone()).await.unwrap());

    // The user takes the routine away while it runs.
    let id = rig.newest_run().routine_id;
    rig.core.routines().remove(&id).expect("it is removed");
    let (command, file) = (
        rig.asks(&session, "Bash", shell("pytest -q")),
        rig.asks(&session, "Read", read),
    );
    rig.until_it_is(RunOutcome::NeedsUser).await;
    assert!(!command.is_finished() && !file.is_finished());
}

#[tokio::test(start_paused = true)]
async fn call_no_rule_names_waits_through_the_night_for_its_answer() {
    let rig = rig("gece");
    let session = rig.run(Vec::new()).await;
    let asked = rig.asks(&session, "Bash", shell("git push origin main"));
    rig.until_it_is(RunOutcome::NeedsUser).await;

    tokio::time::sleep(ANSWER_TIMEOUT * 100).await;

    assert!(!asked.is_finished(), "it still waits");
    let question = rig.newest_run().question.expect("it is told");
    assert_eq!(question.about.as_deref(), Some("git push origin main"));
    let answered = rig.core.answer_permission(
        &question.request_id,
        &question.fingerprint,
        Decision::AllowForSession,
    );
    answered.expect("the card is still open");
    assert!(asked.await.unwrap());
    rig.until_it_is(RunOutcome::Running).await;
    // The yes was for that call alone.
    let again = rig.asks(&session, "Bash", shell("git push origin main"));
    rig.until_it_is(RunOutcome::NeedsUser).await;
    assert!(!again.is_finished());
}

#[tokio::test]
async fn turn_is_stopped_where_the_limit_is_reached() {
    let rig = rig("sinir");
    let session = rig.run(Vec::new()).await;
    rig.says(&session, cost(Some(LIMIT - 1)));
    rig.says(&session, a_step());
    rig.until("the cost", || {
        rig.newest_run().spent_micro_usd == Some(LIMIT - 1)
    })
    .await;
    assert_eq!(rig.newest_run().outcome, RunOutcome::Running);

    rig.says(&session, cost(Some(1)));
    rig.says(&session, a_step());

    assert_eq!(rig.until_ended(&session).await, EndReason::SpendingLimit);
    rig.until_it_is(RunOutcome::OverLimit).await;
    assert_eq!(rig.newest_run().spent_micro_usd, Some(LIMIT));
}

#[tokio::test]
async fn turn_whose_cost_is_not_told_is_stopped() {
    let rig = rig("bilinmiyor");
    let session = rig.run(Vec::new()).await;

    rig.says(&session, cost(None));
    rig.says(&session, a_step());

    assert_eq!(rig.until_ended(&session).await, EndReason::SpendingLimit);
    rig.until_it_is(RunOutcome::SpendingLost).await;
}

#[tokio::test]
async fn run_is_over_with_its_turn_and_its_agent_goes() {
    let rig = rig("biter");
    let session = rig.run(Vec::new()).await;

    // Over the limit with the last word: the work is done all the same.
    rig.says(&session, cost(Some(LIMIT + 1)));
    rig.says(&session, finished(false));

    rig.until_it_is(RunOutcome::Finished).await;
    assert_eq!(rig.until_ended(&session).await, EndReason::Stopped);
    assert_eq!(rig.newest_run().branch.as_deref(), Some("rutin/gece"));
}

#[tokio::test]
async fn run_gets_no_way_around_its_rules() {
    let rig = rig("yollar");
    let session = rig.run(vec![RoutineRule::ReadFiles]).await;

    let launched = rig.launched();
    let run = launched.unwatched.expect("it is told so");
    assert_eq!(run.spending_left_micro_usd, Some(LIMIT));
    assert_eq!(launched.vault, None);
    for key in [
        launched.plan_key,
        launched.memory_key,
        launched.room_key,
        launched.computer_key,
        launched.browser_key,
    ] {
        assert_eq!(key, None);
    }
    assert!(!launched.starts_threads && !launched.suggest_skills && !launched.sets_up);
    assert!(launched.tool_servers.is_empty());
    let told = launched.instructions.expect("it is told");
    assert!(told.contains("nobody is watching"), "{told}");

    let piece = json!({ "title": "Alt", "task": "git push" });
    let (reply, answer) = oneshot::channel();
    let call = OwnToolCall::new("start_thread".to_owned(), piece.clone(), move |done, _| {
        let _ = reply.send(done);
    });
    rig.feed(&session, AgentOutput::OwnTool(call));
    // Where it is not refused, it waits for an answer nobody here gives.
    let soon = Duration::from_secs(5);
    let done = timeout(soon, answer).await.expect("it is refused at once");
    assert!(!done.expect("it is answered"));
    let by_key = rig.core.use_thread(&session, ThreadTool::Start, &piece);
    let answer = timeout(soon, by_key).await.expect("it is refused at once");
    assert!(!answer.done);
}

#[tokio::test]
async fn run_the_user_goes_on_with_later_keeps_to_its_rules() {
    let first = rig("surer");
    let session = first.run(vec![command("pytest *")]).await;
    first.says(&session, cost(Some(7)));
    first.says(&session, finished(false));
    first.until_ended(&session).await;
    let Rig { core, dir, .. } = first;
    core.stop_all_sessions().await;
    drop(core);

    let rig = opened(dir);
    let sent = rig
        .core
        .send_message(&session, "Bir daha dene.".to_owned(), Delivery::Queue);
    sent.await.expect("it goes on");
    rig.announce(&session);

    let run = rig.launched().unwatched.expect("it is still one");
    assert_eq!(run.spending_left_micro_usd, None, "the run itself is over");
    assert!(
        rig.asks(&session, "Bash", shell("pytest -q"))
            .await
            .unwrap()
    );
    let other = rig.asks(&session, "Bash", shell("git status"));
    rig.until("a card", || {
        let record = rig.record(&session);
        record.iter().any(|kind| {
            matches!(kind, EventKind::PermissionRequested { fingerprint, .. }
                if !fingerprint.is_empty())
        })
    })
    .await;
    assert!(!other.is_finished());
    assert_eq!(rig.newest_run().outcome, RunOutcome::Finished);
}

#[tokio::test]
async fn policy_file_that_closes_routines_stops_the_run() {
    let rig = rig("ilke");
    let session = rig.run(Vec::new()).await;
    let file = policy(&rig.dir);
    fs::create_dir(file.parent().expect("a folder")).expect("made");
    fs::write(&file, r#"{ "version": 1, "routines": false }"#).expect("written");

    rig.core.read_policy_again().await;

    assert_eq!(rig.until_ended(&session).await, EndReason::Stopped);
}
