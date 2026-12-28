//! The model a message goes to by the user's rules, driven with a scripted
//! agent: what is picked, what is asked first and what is on record after.

use phoenix_core::{
    AgentLauncher, AgentOutput, AgentSession, Core, CoreError, KeepAwake, LaunchRequest,
    ModelsError, NewSession, Picked, Recorder,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, Delivery, EventKind, ModelTier, RoutedRule,
    RoutingAnswer, RoutingConditions, RoutingHeld, RoutingInput, RoutingOutcome, RoutingProblem,
    RoutingQuestion, RoutingRule, RoutingSettings, RoutingStanding, RoutingTarget,
    WorkspaceSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::mpsc;

const STEP_TIMEOUT: Duration = Duration::from_secs(10);
const LIGHT: &str = "haiku";
const MEDIUM: &str = "sonnet";
const HEAVY: &str = "opus";

#[derive(Default)]
struct Stage {
    launches: Mutex<Vec<LaunchRequest>>,
    received: Mutex<Vec<String>>,
    feeds: Mutex<Vec<mpsc::UnboundedSender<AgentOutput>>>,
    refuse_with: Mutex<Option<AgentState>>,
    /// Models the CLI no longer lists.
    gone: Mutex<Vec<&'static str>>,
    asked_for_models: Mutex<u32>,
}

struct ScriptedLauncher(Arc<Stage>);

struct ScriptedAgent {
    stage: Arc<Stage>,
    outputs: mpsc::UnboundedReceiver<AgentOutput>,
}

impl AgentLauncher for ScriptedLauncher {
    type Session = ScriptedAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        *self.0.asked_for_models.lock().unwrap() += 1;
        let gone = self.0.gone.lock().unwrap().clone();
        Ok([LIGHT, MEDIUM, HEAVY]
            .into_iter()
            .filter(|id| !gone.contains(id))
            .map(|id| AgentModel {
                id: id.to_owned(),
                name: id.to_owned(),
                description: String::new(),
                is_default: false,
                efforts: None,
            })
            .collect())
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ScriptedAgent, AgentState> {
        if let Some(state) = self.0.refuse_with.lock().unwrap().clone() {
            return Err(state);
        }
        let (feed, outputs) = mpsc::unbounded_channel();
        // Its CLI announces itself as soon as it runs.
        feed.send(AgentOutput::Event(EventKind::SessionStarted {
            agent: request.agent,
            agent_session_id: Some(format!("agent-{}", request.session_id)),
            model: request.model.clone(),
            cli_version: None,
            cwd: request.cwd.display().to_string(),
        }))
        .expect("the receiver is held here");
        self.0.launches.lock().unwrap().push(request.clone());
        self.0.feeds.lock().unwrap().push(feed);
        Ok(ScriptedAgent {
            stage: Arc::clone(&self.0),
            outputs,
        })
    }
}

impl AgentSession for ScriptedAgent {
    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        self.stage.received.lock().unwrap().push(text.to_owned());
        Ok(())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        self.outputs.recv().await
    }

    async fn stop(&mut self) {
        self.outputs.close();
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

struct Asleep;

impl KeepAwake for Asleep {
    fn set_active(&self, _: bool) {}
}

struct Rig {
    core: Core<ScriptedLauncher>,
    stage: Arc<Stage>,
    cwd: PathBuf,
}

fn core_in(cwd: &Path, stage: &Arc<Stage>) -> Core<ScriptedLauncher> {
    let key = DatabaseKey::from_bytes(&[1; KEY_LEN]).expect("valid length");
    let store = Store::open(&cwd.join("phoenix.db"), &key).expect("store opens");
    Core::new(
        ScriptedLauncher(Arc::clone(stage)),
        Recorder::new(store),
        Asleep,
    )
}

/// A core without rules.
fn bare(name: &str) -> Rig {
    let cwd = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("yon-{name}"));
    let stage = Arc::new(Stage::default());
    Rig {
        core: core_in(&cwd, &stage),
        stage,
        cwd,
    }
}

fn target(tier: ModelTier, model: &str) -> RoutingTarget {
    RoutingTarget {
        tier,
        agent: AgentKind::Claude,
        model: Some(model.to_owned()),
    }
}

/// A rule for messages with the word `word`, named after it.
fn rule(word: &str, to: RoutingTarget) -> RoutingRule {
    RoutingRule {
        id: format!("k-{word}"),
        name: format!("{word} işi"),
        when: RoutingConditions {
            any_words: vec![word.to_owned()],
            ..RoutingConditions::default()
        },
        to,
    }
}

/// "belge" is light, "test" medium and "plan" heavy; a new session starts
/// at medium, and "gpt" goes to another agent.
fn rules() -> RoutingSettings {
    RoutingSettings {
        on: true,
        rules: vec![
            rule("belge", target(ModelTier::Light, LIGHT)),
            rule("test", target(ModelTier::Medium, MEDIUM)),
            rule("plan", target(ModelTier::Heavy, HEAVY)),
            rule(
                "gpt",
                RoutingTarget {
                    agent: AgentKind::Codex,
                    model: None,
                    tier: ModelTier::Light,
                },
            ),
        ],
        fallback: target(ModelTier::Medium, MEDIUM),
        whole_words: false,
        goes_up_unasked: false,
    }
}

fn rig(name: &str) -> Rig {
    let rig = bare(name);
    rig.core.save_routing(rules()).expect("the rules are valid");
    rig
}

fn yes(question: &RoutingQuestion) -> RoutingInput {
    answer(question, true)
}

fn answer(question: &RoutingQuestion, accept: bool) -> RoutingInput {
    RoutingInput {
        attached: 0,
        answer: Some(RoutingAnswer {
            fingerprint: question.fingerprint.clone(),
            accept,
        }),
    }
}

fn question_in(held: RoutingHeld) -> RoutingQuestion {
    match held {
        RoutingHeld::Asks { question } => question,
        other => panic!("expected a question, got {other:?}"),
    }
}

impl Rig {
    /// A session as the window describes it; what it says of the agent and
    /// the model is not the user's choice.
    fn described(&self, prompt: &str) -> NewSession {
        NewSession {
            agent: AgentKind::Claude,
            cwd: self.cwd.clone(),
            prompt: prompt.to_owned(),
            model: None,
            definition_id: None,
        }
    }

    async fn pick(&self, prompt: &str, input: &RoutingInput) -> Picked {
        self.core
            .pick_for(self.described(prompt), input)
            .await
            .expect("the rules are looked at")
    }

    async fn held(&self, prompt: &str, input: &RoutingInput) -> RoutingHeld {
        match self.pick(prompt, input).await {
            Picked::Held(held) => held,
            Picked::Go(start) => panic!("it would start: {start:?}"),
        }
    }

    /// Starts a session by the rules and waits until its agent has the text.
    async fn start_with(&self, prompt: &str, input: &RoutingInput) -> String {
        let Picked::Go(start) = self.pick(prompt, input).await else {
            panic!("{prompt:?} is held");
        };
        let session = self.core.start_session(*start).await.expect("it starts");
        self.wait_for(&session, 1).await;
        session
    }

    async fn start(&self, prompt: &str) -> String {
        self.start_with(prompt, &RoutingInput::default()).await
    }

    /// Waits until `turns` messages have reached the session's agent.
    async fn wait_for(&self, session: &str, turns: usize) {
        let reached = || {
            let record = self.record(session);
            let messages = record.iter().filter(|kind| {
                matches!(
                    kind,
                    EventKind::UserMessage { .. } | EventKind::HandoffDelivered { .. }
                )
            });
            let started = record
                .iter()
                .any(|kind| matches!(kind, EventKind::SessionStarted { .. }));
            messages.count() >= turns && started
        };
        self.until(reached).await;
    }

    async fn until(&self, holds: impl Fn() -> bool) {
        let waiting = async {
            while !holds() {
                tokio::time::sleep(Duration::from_millis(5)).await;
            }
        };
        tokio::time::timeout(STEP_TIMEOUT, waiting)
            .await
            .expect("it happens in time");
    }

    async fn send(&self, session: &str, text: &str, input: RoutingInput) -> Option<RoutingHeld> {
        self.deliver(session, text, Delivery::Queue, input).await
    }

    async fn deliver(
        &self,
        session: &str,
        text: &str,
        delivery: Delivery,
        input: RoutingInput,
    ) -> Option<RoutingHeld> {
        self.core
            .send_by_rules(session, text.to_owned(), delivery, input)
            .await
            .expect("the session is there")
    }

    async fn asked(&self, session: &str, text: &str) -> RoutingQuestion {
        let held = self.send(session, text, RoutingInput::default()).await;
        question_in(held.expect("it is held"))
    }

    /// Ends the running turn of the agent launched last.
    async fn finish_turn(&self, session: &str) {
        let ended = |record: &[EventKind]| {
            record
                .iter()
                .filter(|kind| matches!(kind, EventKind::TurnFinished { .. }))
                .count()
        };
        let before = ended(&self.record(session));
        self.stage
            .feeds
            .lock()
            .unwrap()
            .last()
            .expect("an agent runs")
            .send(AgentOutput::Event(EventKind::TurnFinished {
                is_error: false,
                context: None,
            }))
            .expect("the agent is running");
        self.until(|| ended(&self.record(session)) > before).await;
    }

    async fn end(&self, session: &str) {
        self.core.stop_session(session).await.expect("it runs");
        self.until(|| {
            self.record(session)
                .iter()
                .any(|kind| matches!(kind, EventKind::SessionEnded { .. }))
        })
        .await;
    }

    fn record(&self, session: &str) -> Vec<EventKind> {
        self.core
            .events_after(session, 0)
            .expect("the record is read")
            .into_iter()
            .map(|event| event.kind)
            .collect()
    }

    /// What the rules said in the session: which rule, how and to which tier.
    fn routed(&self, session: &str) -> Vec<(Option<u32>, RoutingOutcome, Option<ModelTier>)> {
        routed_in(&self.record(session))
    }

    fn launched(&self) -> Vec<(AgentKind, Option<String>)> {
        let launches = self.stage.launches.lock().unwrap();
        launches
            .iter()
            .map(|request| (request.agent, request.model.clone()))
            .collect()
    }

    fn models(&self) -> Vec<String> {
        self.launched()
            .into_iter()
            .map(|(_, model)| model.unwrap_or_default())
            .collect()
    }

    fn received(&self) -> Vec<String> {
        self.stage.received.lock().unwrap().clone()
    }
}

fn routed_in(record: &[EventKind]) -> Vec<(Option<u32>, RoutingOutcome, Option<ModelTier>)> {
    record
        .iter()
        .filter_map(|kind| match kind {
            EventKind::ModelRouted {
                rule,
                outcome,
                standing,
            } => Some((
                rule.as_ref().map(|rule| rule.number),
                *outcome,
                standing.tier,
            )),
            _ => None,
        })
        .collect()
}

const LOW: Option<ModelTier> = Some(ModelTier::Light);
const MID: Option<ModelTier> = Some(ModelTier::Medium);
const HIGH: Option<ModelTier> = Some(ModelTier::Heavy);

#[tokio::test]
async fn while_the_rules_are_off_nothing_is_different() {
    let rig = bare("kapali");
    let off = RoutingSettings {
        on: false,
        ..rules()
    };
    rig.core.save_routing(off).expect("the rules are valid");

    let session = rig.start("plan yap").await;
    let held = rig
        .send(&session, "test yaz", RoutingInput::default())
        .await;

    assert_eq!(held, None);
    assert_eq!(rig.launched(), [(AgentKind::Claude, None)]);
    let said = rig.record(&session).iter().any(|kind| {
        matches!(
            kind,
            EventKind::ModelRouted { .. } | EventKind::ModelLeftToAgent
        )
    });
    assert!(!said, "nothing about rules is on record");
    assert_eq!(*rig.stage.asked_for_models.lock().unwrap(), 0);
    assert!(!RoutingSettings::default().on, "a new installation");
}

#[tokio::test]
async fn new_session_starts_with_the_model_of_the_first_rule_that_matches() {
    let rig = rig("ilk-kural");

    let light = rig.start("belge için test yaz").await;
    let none = rig.start("merhaba").await;
    let other = rig.start("gpt ile bak").await;

    assert_eq!(
        rig.launched(),
        [
            (AgentKind::Claude, Some(LIGHT.to_owned())),
            (AgentKind::Claude, Some(MEDIUM.to_owned())),
            (AgentKind::Codex, None),
        ]
    );
    let picked = RoutingOutcome::Picked;
    assert_eq!(rig.routed(&light), [(Some(1), picked, LOW)]);
    assert_eq!(rig.routed(&none), [(None, picked, MID)], "the last row");
    assert_eq!(rig.routed(&other), [(Some(4), picked, LOW)]);
    // Before the message it is about.
    assert!(matches!(
        rig.record(&light)[..2],
        [EventKind::ModelRouted { .. }, EventKind::UserMessage { .. }]
    ));
}

#[tokio::test]
async fn model_or_agent_the_user_picked_beats_every_rule() {
    let rig = rig("elle");
    let by_hand = |model: Option<&str>| NewSession {
        model: model.map(str::to_owned),
        ..rig.described("plan yap")
    };

    for model in [Some(LIGHT), None] {
        let new = by_hand(model);
        let session = rig.core.start_session(new).await.expect("it starts");
        rig.wait_for(&session, 1).await;
        rig.finish_turn(&session).await;
        for text in ["plan yap", "belge yaz"] {
            let held = rig.send(&session, text, RoutingInput::default()).await;
            assert_eq!(held, None, "{text} with {model:?}");
            rig.finish_turn(&session).await;
        }
        assert_eq!(rig.routed(&session), []);
        // Continued from the history too.
        rig.end(&session).await;
        let held = rig
            .send(&session, "plan yap", RoutingInput::default())
            .await;
        assert_eq!(held, None);
        rig.wait_for(&session, 4).await;
        assert_eq!(rig.routed(&session), []);
    }

    assert_eq!(rig.models(), [LIGHT, LIGHT, "", ""]);
}

#[tokio::test]
async fn new_session_asks_before_it_goes_above_the_last_row() {
    let rig = rig("yeni-soru");
    let input = RoutingInput::default();

    let question = question_in(rig.held("plan yap", &input).await);

    assert_eq!(
        question.rule,
        RoutedRule {
            id: "k-plan".to_owned(),
            number: 3,
            name: "plan işi".to_owned(),
        }
    );
    assert_eq!(question.to, target(ModelTier::Heavy, HEAVY));
    assert_eq!(question.from.model.as_deref(), Some(MEDIUM));
    assert_eq!(rig.launched(), [], "nothing starts before the answer");

    let declined = rig.start_with("plan yap", &answer(&question, false)).await;
    let approved = rig.start_with("plan yap", &yes(&question)).await;

    assert_eq!(rig.models(), [MEDIUM, HEAVY]);
    assert_eq!(
        rig.routed(&declined),
        [(Some(3), RoutingOutcome::Declined, MID)]
    );
    assert_eq!(
        rig.routed(&approved),
        [(Some(3), RoutingOutcome::Approved, HIGH)]
    );
}

/// An edited message, another rule or another model makes it another question.
#[tokio::test]
async fn yes_counts_for_the_very_message_and_rule_it_was_given_to() {
    let rig = rig("duzenlenen");
    let session = rig.start("test yaz").await;
    rig.finish_turn(&session).await;
    let in_new = question_in(rig.held("plan yap", &RoutingInput::default()).await);
    let in_open = rig.asked(&session, "plan yap").await;

    let edited = rig.held("plan yap ve sil", &yes(&in_new)).await;
    question_in(edited);
    for (text, answer) in [
        ("plan yap ve sil", yes(&in_open)),
        ("plan yap", yes(&in_new)),
    ] {
        let held = rig.send(&session, text, answer).await;
        question_in(held.expect("it is asked again"));
    }

    let mut changed = rules();
    changed.rules[2].to.model = Some(LIGHT.to_owned());
    rig.core.save_routing(changed).expect("valid");
    let held = rig.send(&session, "plan yap", yes(&in_open)).await;
    let again = question_in(held.expect("the model is another one"));
    assert_eq!(again.to.model.as_deref(), Some(LIGHT));

    assert_eq!(rig.models(), [MEDIUM]);
    assert_eq!(rig.received(), ["test yaz"], "nothing was sent");
}

#[tokio::test]
async fn open_session_asks_before_it_goes_up_and_the_message_waits() {
    let rig = rig("acik-soru");
    let session = rig.start("test yaz").await;
    rig.finish_turn(&session).await;

    let question = rig.asked(&session, "plan yap").await;
    assert_eq!(question.from.tier, MID);
    assert_eq!(rig.received(), ["test yaz"]);
    assert_eq!(rig.routed(&session).len(), 1, "nothing is on record of it");

    let no = answer(&question, false);
    assert_eq!(rig.send(&session, "plan yap", no).await, None);
    rig.wait_for(&session, 2).await;
    assert_eq!(rig.models(), [MEDIUM], "it stays on its model");
    rig.finish_turn(&session).await;

    // A no is for one message; the next one is asked about again.
    let question = rig.asked(&session, "plan yap").await;
    assert_eq!(rig.send(&session, "plan yap", yes(&question)).await, None);
    rig.wait_for(&session, 3).await;

    assert_eq!(rig.models(), [MEDIUM, HEAVY]);
    let launches = rig.stage.launches.lock().unwrap().clone();
    let own_session = format!("agent-{session}");
    assert_eq!(
        launches[1].resume.as_deref(),
        Some(own_session.as_str()),
        "the same conversation goes on"
    );
    assert_eq!(
        rig.routed(&session)[1..],
        [
            (Some(3), RoutingOutcome::Declined, MID),
            (Some(3), RoutingOutcome::Approved, HIGH),
        ]
    );
}

#[tokio::test]
async fn session_goes_down_or_stays_level_unasked_and_the_record_tells() {
    let rig = rig("inis");
    let session = rig.start("test yaz").await;
    rig.finish_turn(&session).await;

    for (turns, text) in [(2, "test ekle"), (3, "belge yaz"), (4, "teşekkürler")] {
        let held = rig.send(&session, text, RoutingInput::default()).await;
        assert_eq!(held, None, "{text}");
        rig.wait_for(&session, turns).await;
        rig.finish_turn(&session).await;
    }

    assert_eq!(rig.models(), [MEDIUM, LIGHT], "one switch, no restart more");
    let picked = RoutingOutcome::Picked;
    assert_eq!(
        rig.routed(&session),
        [
            (Some(2), picked, MID),
            (Some(2), picked, MID),
            (Some(1), picked, LOW),
        ],
        "a message no rule matches changes nothing"
    );
    // Back up is up, however it came down.
    rig.asked(&session, "test yaz").await;
}

#[tokio::test]
async fn session_from_the_history_asks_too_and_goes_on_with_its_routed_model() {
    let rig = rig("gecmis");
    let session = rig.start("belge yaz").await;
    rig.end(&session).await;

    let question = rig.asked(&session, "test yaz").await;
    assert_eq!(rig.models(), [LIGHT], "no agent was started to ask");
    let held = rig.send(&session, "devam", RoutingInput::default()).await;
    assert_eq!(held, None);
    rig.wait_for(&session, 2).await;
    rig.end(&session).await;
    rig.until(|| {
        let record = rig.record(&session);
        let ends = record
            .iter()
            .filter(|kind| matches!(kind, EventKind::SessionEnded { .. }));
        ends.count() == 2
    })
    .await;
    assert_eq!(rig.send(&session, "test yaz", yes(&question)).await, None);
    rig.wait_for(&session, 3).await;

    assert_eq!(rig.models(), [LIGHT, LIGHT, MEDIUM]);
    assert_eq!(
        rig.routed(&session)[1..],
        [(Some(2), RoutingOutcome::Approved, MID)]
    );
}

/// The one that goes ahead takes the session down, so the one behind it
/// would go up by the time it is sent.
#[tokio::test]
async fn message_that_waits_is_measured_by_where_the_session_will_be() {
    let rig = rig("kuyruk");
    let session = rig.start("test yaz").await;
    let none = RoutingInput::default();
    assert_eq!(rig.send(&session, "belge yaz", none.clone()).await, None);

    let question = rig.asked(&session, "test ekle").await;
    assert_eq!(question.from.tier, LOW);
    assert_eq!(rig.send(&session, "test ekle", yes(&question)).await, None);
    // Behind a yes to the same tier nothing goes up any more.
    assert_eq!(rig.send(&session, "test bitir", none).await, None);

    rig.finish_turn(&session).await;
    rig.wait_for(&session, 2).await;
    rig.finish_turn(&session).await;
    rig.wait_for(&session, 3).await;
    rig.finish_turn(&session).await;
    rig.wait_for(&session, 4).await;

    assert_eq!(rig.models(), [MEDIUM, LIGHT, MEDIUM]);
    assert_eq!(
        rig.received(),
        ["test yaz", "belge yaz", "test ekle", "test bitir"]
    );
    assert_eq!(
        rig.routed(&session)[1..],
        [
            (Some(1), RoutingOutcome::Picked, LOW),
            (Some(2), RoutingOutcome::Approved, MID),
            (Some(2), RoutingOutcome::Picked, MID),
        ]
    );
}

#[tokio::test]
async fn rules_that_go_off_while_a_message_waits_move_it_nowhere() {
    let rig = rig("kuyrukta-kapanir");
    let session = rig.start("test yaz").await;
    let none = RoutingInput::default();
    assert_eq!(rig.send(&session, "belge yaz", none).await, None);

    let off = RoutingSettings {
        on: false,
        ..rules()
    };
    rig.core.save_routing(off).expect("valid");
    rig.finish_turn(&session).await;
    rig.wait_for(&session, 2).await;

    assert_eq!(rig.models(), [MEDIUM]);
    assert_eq!(rig.routed(&session).len(), 1);
}

/// Without the yes that was never asked for, because the message ahead was
/// to take the session up first, it stays where it is.
#[tokio::test]
async fn message_whose_yes_is_missing_when_it_goes_out_does_not_go_up() {
    let rig = rig("eksik-onay");
    let session = rig.start("test yaz").await;
    let question = rig.asked(&session, "plan yap").await;
    assert_eq!(rig.send(&session, "plan yap", yes(&question)).await, None);
    let none = RoutingInput::default();
    assert_eq!(rig.send(&session, "plan bitir", none).await, None);

    let off = RoutingSettings {
        on: false,
        ..rules()
    };
    rig.core.save_routing(off).expect("valid");
    rig.finish_turn(&session).await;
    rig.wait_for(&session, 2).await;
    rig.core.save_routing(rules()).expect("valid");
    rig.finish_turn(&session).await;
    rig.wait_for(&session, 3).await;

    assert_eq!(rig.models(), [MEDIUM], "nobody said yes to `plan bitir`");
}

#[tokio::test]
async fn words_put_into_a_running_turn_go_to_its_model_and_an_interruption_does_not() {
    let rig = rig("araya");
    let session = rig.start("test yaz").await;

    let joined = rig
        .deliver(
            &session,
            "plan da ekle",
            Delivery::Interject,
            RoutingInput::default(),
        )
        .await;
    assert_eq!(joined, None);
    rig.wait_for(&session, 2).await;
    assert_eq!(rig.models(), [MEDIUM]);
    assert_eq!(rig.routed(&session).len(), 1);

    let cut_in = rig
        .deliver(
            &session,
            "plan yap",
            Delivery::Interrupt,
            RoutingInput::default(),
        )
        .await;
    let question = question_in(cut_in.expect("it is asked about"));
    let cut_in = rig
        .deliver(&session, "plan yap", Delivery::Interrupt, yes(&question))
        .await;
    assert_eq!(cut_in, None);
    rig.wait_for(&session, 3).await;
    assert_eq!(rig.models(), [MEDIUM, HEAVY]);
    assert_eq!(
        rig.routed(&session).last().map(|routed| routed.2),
        Some(HIGH)
    );
}

#[tokio::test]
async fn open_session_never_changes_its_agent() {
    let rig = rig("baska-cli");
    let session = rig.start("test yaz").await;
    rig.finish_turn(&session).await;

    let held = rig
        .send(&session, "gpt ile bak", RoutingInput::default())
        .await;
    rig.wait_for(&session, 2).await;

    assert_eq!(held, None);
    assert_eq!(rig.models(), [MEDIUM]);
    assert_eq!(
        rig.routed(&session)[1..],
        [(Some(4), RoutingOutcome::OtherAgent, MID)]
    );
}

#[tokio::test]
async fn work_that_is_handed_over_is_never_routed() {
    let rig = rig("devir");
    let from = rig.start("test yaz").await;
    let to = rig.start("belge yaz").await;
    let note = || "plan yap, test yaz".to_owned();

    rig.core
        .hand_off(&from, &to, note())
        .await
        .expect("it is handed over");
    let (_, new) = rig
        .core
        .hand_off_to_new(&from, AgentKind::Claude, note())
        .await
        .expect("it is handed over");
    rig.wait_for(&new, 1).await;
    assert_eq!(rig.routed(&new), []);

    rig.stage.feeds.lock().unwrap()[1]
        .send(AgentOutput::Event(EventKind::TurnFinished {
            is_error: false,
            context: None,
        }))
        .expect("the receiver runs");
    rig.wait_for(&to, 2).await;
    assert_eq!(rig.routed(&to).len(), 1, "only its own first message");
    assert_eq!(rig.models(), [MEDIUM, LIGHT, ""]);

    // What the user writes there is routed, and nobody knows its tier.
    let question = rig.asked(&new, "belge yaz").await;
    assert_eq!(question.from.tier, None);
}

#[tokio::test]
async fn chat_that_is_moved_goes_to_the_agent_the_user_picked() {
    let rig = rig("tasima");
    rig.core
        .save_workspace_settings(WorkspaceSettings {
            moving_chats_on: true,
            ..WorkspaceSettings::default()
        })
        .expect("saved");
    let session = rig.start("test yaz").await;
    rig.finish_turn(&session).await;

    let preview = rig
        .core
        .preview_move(&session, AgentKind::Codex)
        .expect("there is something to move");
    let moved = rig
        .core
        .move_session(&session, AgentKind::Codex, &preview.fingerprint)
        .await
        .expect("it moves");
    rig.wait_for(&moved, 1).await;

    assert_eq!(rig.launched()[1], (AgentKind::Codex, None));
    assert_eq!(rig.routed(&moved), []);
}

#[tokio::test]
async fn rule_that_cannot_be_followed_stops_the_job_and_says_why() {
    let rig = rig("durur");
    let policy = rig.cwd.join("policy.json");
    fs::write(&policy, r#"{"version": 1, "providers": ["claude"]}"#).expect("written");
    let none = RoutingInput::default();
    let stopped = |held: RoutingHeld| match held {
        RoutingHeld::Stopped { rule, problem, .. } => (rule.map(|rule| rule.number), problem),
        other => panic!("expected a stop, got {other:?}"),
    };

    let mut local = rules();
    local.rules.push(rule(
        "yerel",
        RoutingTarget {
            tier: ModelTier::Light,
            agent: AgentKind::Local,
            model: Some("ollama/qwen3-coder:30b".to_owned()),
        },
    ));
    rig.core.save_routing(local).expect("valid");
    let held = stopped(rig.held("yerel yap", &none).await);
    assert_eq!(held, (Some(5), RoutingProblem::LocalModelOff));

    let mut brought = rules();
    brought.rules.push(rule(
        "eklenti",
        RoutingTarget {
            tier: ModelTier::Light,
            agent: AgentKind::Plugin,
            model: Some("ornek".to_owned()),
        },
    ));
    rig.core.save_routing(brought).expect("valid");
    let scratch = rig
        .core
        .pick_for_scratch(rig.described("eklenti ile bak"), &none)
        .await
        .expect("the rules are looked at");
    let Picked::Held(scratch) = scratch else {
        panic!("a plugin's agent cannot be kept in its folder");
    };
    assert_eq!(stopped(scratch), (Some(5), RoutingProblem::NeedsProject));

    let session = rig.start("test yaz").await;
    rig.finish_turn(&session).await;
    // What was listed a moment ago is asked about again only when it is not
    // among it, so a new core has to ask. The other models are still there.
    let without = |model| {
        *rig.stage.gone.lock().unwrap() = vec![model];
        Rig {
            core: core_in(&rig.cwd, &rig.stage),
            stage: Arc::clone(&rig.stage),
            cwd: rig.cwd.clone(),
        }
    };
    for (model, text, rule) in [(HEAVY, "plan yap", Some(3)), (MEDIUM, "merhaba", None)] {
        let held = stopped(without(model).held(text, &none).await);
        assert_eq!(held, (rule, RoutingProblem::ModelGone), "{text}");
    }
    let held = without(LIGHT)
        .send(&session, "belge yaz", none.clone())
        .await;
    let held = stopped(held.expect("it is not sent"));
    assert_eq!(held, (Some(1), RoutingProblem::ModelGone));

    let core = core_in(&rig.cwd, &rig.stage).held_to_policy(Some(policy));
    let locked = Rig { core, ..rig };
    let held = stopped(locked.held("gpt ile bak", &none).await);
    assert_eq!(held, (Some(4), RoutingProblem::LockedByPolicy));

    assert_eq!(locked.models(), [MEDIUM], "nothing was started for any");
    assert_eq!(locked.received(), ["test yaz"]);
}

#[tokio::test]
async fn agent_that_is_not_ready_is_told_of_with_the_rule_that_picked_it() {
    let rig = rig("hazir-degil");
    *rig.stage.refuse_with.lock().unwrap() = Some(AgentState::LoginRequired);
    let Picked::Go(start) = rig.pick("gpt ile bak", &RoutingInput::default()).await else {
        panic!("nothing is known of the agent yet");
    };

    let refused = rig.core.start_session((*start).clone()).await;

    let Err(CoreError::AgentNotReady(state)) = refused else {
        panic!("it started");
    };
    let told = start.stopped_by(state).expect("a rule picked it");
    let RoutingHeld::Stopped { rule, to, problem } = told else {
        panic!("nothing is asked");
    };
    assert_eq!(rule.map(|rule| rule.number), Some(4));
    assert_eq!(to.agent, AgentKind::Codex);
    assert_eq!(
        problem,
        RoutingProblem::AgentNotReady {
            state: AgentState::LoginRequired
        }
    );
    let by_hand = phoenix_core::Start::from(rig.described("x"));
    assert_eq!(by_hand.stopped_by(AgentState::LoginRequired), None);
}

/// It was picked for the agent's own model, which rules turned on later must
/// not change.
#[tokio::test]
async fn effort_alone_keeps_the_rules_out() {
    let rig = bare("caba");
    let start =
        phoenix_core::Start::from(rig.described("merhaba")).with_effort(Some("high".to_owned()));
    let session = rig.core.start_session(start).await.expect("it starts");
    rig.wait_for(&session, 1).await;
    rig.end(&session).await;
    rig.core.save_routing(rules()).expect("the rules are valid");

    let held = rig
        .send(&session, "belge için test yaz", RoutingInput::default())
        .await;

    assert_eq!(held, None);
    rig.wait_for(&session, 2).await;
    assert_eq!(
        rig.launched(),
        [(AgentKind::Claude, None), (AgentKind::Claude, None)]
    );
    let launches = rig.stage.launches.lock().unwrap();
    assert_eq!(launches[1].effort.as_deref(), Some("high"));
}

#[tokio::test]
async fn record_names_the_rule_after_it_is_gone_and_after_a_restart() {
    let rig = rig("kayit");
    let session = rig.start("belge yaz").await;
    rig.end(&session).await;
    let before = rig.record(&session);
    rig.core
        .save_routing(RoutingSettings {
            rules: Vec::new(),
            ..rules()
        })
        .expect("saved");
    assert_eq!(rig.record(&session), before);

    let again = Rig {
        core: core_in(&rig.cwd, &rig.stage),
        ..rig
    };

    assert_eq!(again.record(&session), before);
    let Some(EventKind::ModelRouted { rule, standing, .. }) = before.first() else {
        panic!("the rule is on record: {before:?}");
    };
    assert_eq!(rule.as_ref().expect("a rule picked").name, "belge işi");
    assert_eq!(
        *standing,
        RoutingStanding {
            agent: AgentKind::Claude,
            model: Some(LIGHT.to_owned()),
            tier: LOW,
        }
    );
    assert_eq!(again.core.routing().rules, []);
    let held = again.send(&session, "devam", RoutingInput::default()).await;
    assert_eq!(held, None);
    again.wait_for(&session, 2).await;
    assert_eq!(again.models(), [LIGHT, LIGHT]);
}

#[tokio::test]
async fn branch_goes_on_with_the_model_and_the_tier_of_its_place() {
    let rig = rig("catal");
    let session = rig.start("belge yaz").await;
    rig.stage.feeds.lock().unwrap()[0]
        .send(AgentOutput::Event(EventKind::AssistantText {
            text: "yazdım".to_owned(),
        }))
        .expect("the agent runs");
    rig.finish_turn(&session).await;
    let events = rig.core.events_after(&session, 0).expect("read");
    let reply = events
        .iter()
        .find(|event| matches!(event.kind, EventKind::AssistantText { .. }))
        .expect("it answered");
    let question = rig.asked(&session, "test yaz").await;
    assert_eq!(rig.send(&session, "test yaz", yes(&question)).await, None);
    rig.wait_for(&session, 2).await;

    let branch = rig
        .core
        .fork_session(&session, reply.seq)
        .expect("it branches");
    let question = rig.asked(&branch, "test yaz").await;
    assert_eq!(question.from.tier, LOW, "as it was at that message");
    let held = rig.send(&branch, "devam", RoutingInput::default()).await;
    assert_eq!(held, None);
    rig.wait_for(&branch, 1).await;

    assert_eq!(rig.models(), [LIGHT, MEDIUM, LIGHT]);
}

#[tokio::test]
async fn trying_a_rule_gives_the_real_answer_and_starts_nothing() {
    let rig = rig("dene");
    let off = RoutingSettings {
        on: false,
        ..rules()
    };
    rig.core.save_routing(off).expect("valid");

    for (text, number, tier, asks) in [
        ("tests/a.py için belge", Some(1), ModelTier::Light, false),
        ("plan yap", Some(3), ModelTier::Heavy, true),
        ("merhaba", None, ModelTier::Medium, false),
    ] {
        let trial = rig.core.try_routing(text, false);
        assert_eq!(trial.rule.map(|rule| rule.number), number, "{text}");
        assert_eq!((trial.to.tier, trial.asks), (tier, asks), "{text}");
    }
    assert_eq!(rig.core.try_routing("tests/a.py", false).files, 1);

    assert_eq!(rig.launched(), []);
    assert_eq!(rig.core.sessions().expect("listed"), []);
    assert_eq!(*rig.stage.asked_for_models.lock().unwrap(), 0);
}

#[tokio::test]
async fn files_added_and_a_wanted_plan_are_looked_at() {
    let rig = bare("dosya-plan");
    let with = |id: &str, when: RoutingConditions, to: RoutingTarget| RoutingRule {
        id: id.to_owned(),
        name: id.to_owned(),
        when,
        to,
    };
    rig.core
        .save_routing(RoutingSettings {
            on: true,
            rules: vec![
                with(
                    "iki dosya",
                    RoutingConditions {
                        min_files: Some(2),
                        ..RoutingConditions::default()
                    },
                    target(ModelTier::Light, LIGHT),
                ),
                with(
                    "plan",
                    RoutingConditions {
                        plan_first: true,
                        ..RoutingConditions::default()
                    },
                    target(ModelTier::Heavy, HEAVY),
                ),
            ],
            fallback: target(ModelTier::Medium, MEDIUM),
            whole_words: false,
            goes_up_unasked: false,
        })
        .expect("valid");
    let two = RoutingInput {
        attached: 1,
        answer: None,
    };

    let session = rig.start_with("a.rs dosyasına bak", &two).await;
    rig.finish_turn(&session).await;
    let held = rig.send(&session, "devam", RoutingInput::default()).await;
    assert_eq!(held, None);
    rig.wait_for(&session, 2).await;
    rig.finish_turn(&session).await;
    rig.core
        .set_plan_gate(&session, true)
        .await
        .expect("it is there");

    let question = rig.asked(&session, "devam").await;
    assert_eq!(question.rule.number, 2);
    assert_eq!(rig.models(), [LIGHT]);
}

#[tokio::test]
async fn rules_that_are_not_valid_are_refused_whole() {
    let rig = rig("gecersiz");
    let mut bad = rules();
    bad.rules[1].when = RoutingConditions::default();
    bad.fallback = target(ModelTier::Heavy, HEAVY);

    let refused = rig.core.save_routing(bad);

    assert!(matches!(refused, Err(CoreError::InvalidRouting)));
    assert_eq!(rig.core.routing(), rules());
}

/// Whoever sends without an answer, such as another part of the window,
/// cannot get past the question.
#[tokio::test]
async fn message_sent_without_an_answer_is_refused_when_one_is_needed() {
    let rig = rig("cevapsiz");
    let session = rig.start("test yaz").await;
    rig.finish_turn(&session).await;

    let refused = rig
        .core
        .send_message(&session, "plan yap".to_owned(), Delivery::Queue)
        .await;

    assert!(matches!(refused, Err(CoreError::HeldByRouting(_))));
    assert_eq!(rig.received(), ["test yaz"]);
}
