//! The room of a project, with scripted agents: who gets what as a turn,
//! what that turn may do, and where the chain of turns ends.

use phoenix_core::{
    AgentApproval, AgentLauncher, AgentOutput, AgentSession, Core, KeepAwake, LaunchRequest,
    ModelsError, NewSession, OwnToolCall, PermissionSettings, Recorder,
};
use phoenix_permission::ShellMode;
use phoenix_protocol::{
    AgentDefinition, AgentKind, AgentModel, AgentPermissions, AgentReport, AgentRole, AgentState,
    AskedBefore, CodexAccess, CodexApproval, Decision, Delivery, Event, EventKind,
    LONGEST_ROOM_CHAIN, LONGEST_ROOM_MESSAGE, LONGEST_ROOM_NOTE, MOST_ROOM_NOTES, RoomAuthor,
    RoomEvent, RoomFate, RoomRefusal, RoomReply, RoomRequest, RoomTarget, RoomView, RoomWaitFor,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::fresh_dir;
use serde_json::{Value, json};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::{broadcast, mpsc, oneshot};
use tokio::task::JoinHandle;

const STEP_TIMEOUT: Duration = Duration::from_secs(10);
const POST: &str = "mcp__phoenix__room_post";
const READER: AgentPermissions = AgentPermissions {
    write_files: false,
    run_commands: false,
    ..AgentPermissions::ALL
};

/// What the scripted agents were started with and heard, by session.
#[derive(Default)]
struct Stage {
    launches: Mutex<Vec<LaunchRequest>>,
    feeds: Mutex<HashMap<String, mpsc::UnboundedSender<AgentOutput>>>,
    heard: Mutex<HashMap<String, Vec<String>>>,
}

struct Scripted(Arc<Stage>);

struct ScriptedAgent {
    stage: Arc<Stage>,
    session_id: String,
    outputs: mpsc::UnboundedReceiver<AgentOutput>,
}

impl AgentLauncher for Scripted {
    type Session = ScriptedAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ScriptedAgent, AgentState> {
        let (feed, outputs) = mpsc::unbounded_channel();
        let session_id = request.session_id.clone();
        self.0.launches.lock().unwrap().push(request.clone());
        let mut feeds = self.0.feeds.lock().unwrap();
        feeds.insert(session_id.clone(), feed);
        Ok(ScriptedAgent {
            stage: Arc::clone(&self.0),
            session_id,
            outputs,
        })
    }
}

impl AgentSession for ScriptedAgent {
    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        let mut heard = self.stage.heard.lock().unwrap();
        heard
            .entry(self.session_id.clone())
            .or_default()
            .push(text.to_owned());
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

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _: bool) {}
}

struct Rig {
    core: Core<Scripted>,
    events: broadcast::Receiver<Event>,
    stage: Arc<Stage>,
    dir: PathBuf,
    project: PathBuf,
}

fn core_in(dir: &Path) -> (Core<Scripted>, Arc<Stage>) {
    let key = DatabaseKey::from_bytes(&[7; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("veri/phoenix.db"), &key).expect("store opens");
    let stage = Arc::<Stage>::default();
    let core = Core::new(
        Scripted(Arc::clone(&stage)),
        Recorder::new(store),
        NoSleepControl,
    )
    .protecting(vec![dir.join("veri")])
    .making_scratch_folders_in(dir.join("gecici"));
    (core, stage)
}

fn rig(name: &str) -> Rig {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("oda-{name}"));
    let project = dir.join("proje");
    for folder in ["proje", "baska", "veri", "gecici"] {
        fs::create_dir(dir.join(folder)).expect("the folder is made");
    }
    let (core, stage) = core_in(&dir);
    Rig {
        events: core.subscribe(),
        core,
        stage,
        dir,
        project,
    }
}

/// A rig whose room is open.
async fn open_rig(name: &str) -> Rig {
    let rig = rig(name);
    rig.open(true).await;
    rig
}

fn said(text: &str) -> Value {
    json!({ "to": "room", "text": text })
}

fn to(name: &str, text: &str) -> Value {
    json!({ "to": name, "text": text })
}

impl Rig {
    /// Phoenix starts again on the same store; no agent runs then.
    fn restarted(self) -> Self {
        let Self { dir, project, .. } = self;
        let (core, stage) = core_in(&dir);
        Self {
            events: core.subscribe(),
            core,
            stage,
            dir,
            project,
        }
    }

    fn folder(&self) -> String {
        self.project.display().to_string()
    }

    async fn ask(&self, request: RoomRequest) -> RoomReply {
        self.core
            .room(request)
            .await
            .expect("the window is answered")
    }

    async fn room(&self, request: RoomRequest) -> RoomView {
        match self.ask(request).await {
            RoomReply::Room { room } => room,
            RoomReply::Refused { reason } => panic!("it is refused: {reason:?}"),
        }
    }

    async fn view(&self) -> RoomView {
        let folder = self.folder();
        self.room(RoomRequest::View { folder }).await
    }

    async fn open(&self, open: bool) -> RoomView {
        let folder = self.folder();
        self.room(RoomRequest::SetOpen { folder, open }).await
    }

    async fn lead(&self, session: &str) -> RoomView {
        self.room(RoomRequest::SetLeader {
            folder: self.folder(),
            session_id: Some(session.to_owned()),
        })
        .await
    }

    async fn user_writes(&self, to: Option<&str>, text: &str) -> RoomView {
        self.room(RoomRequest::Post {
            folder: self.folder(),
            to: to.map(str::to_owned),
            text: text.to_owned(),
            no_reply: false,
        })
        .await
    }

    /// The user's agents, one for each name.
    async fn define(&self, agents: &[(&str, AgentPermissions)]) {
        let definitions = agents
            .iter()
            .map(|(name, permissions)| AgentDefinition {
                runs_on: None,
                effort: None,
                character: None,
                id: format!("tanim-{name}"),
                name: (*name).to_owned(),
                role: String::new(),
                permissions: *permissions,
                role_id: None,
            })
            .collect();
        self.core
            .save_agent_definitions(definitions)
            .await
            .expect("the agents are saved");
    }

    /// The card on which the session's question is with the user.
    async fn card(&mut self, session: &str) -> (String, String, Vec<AskedBefore>) {
        let asked = self
            .event(session, |kind| {
                matches!(kind, EventKind::QuestionAsked { .. })
            })
            .await;
        let EventKind::QuestionAsked {
            request_id,
            fingerprint,
            escalated,
            ..
        } = asked
        else {
            unreachable!("only that was waited for")
        };
        (
            request_id,
            fingerprint,
            escalated.expect("it came from the room"),
        )
    }

    fn answers(&self, card: &(String, String, Vec<AskedBefore>), answer: Option<&str>) {
        let answers = answer.map(|answer| [(QUESTION.to_owned(), answer.to_owned())].into());
        self.core
            .answer_question(&card.0, &card.1, answers)
            .expect("the card waits");
    }

    async fn start_in(&mut self, cwd: &Path, agent: AgentKind, name: Option<&str>) -> String {
        let new = NewSession {
            agent,
            cwd: cwd.to_owned(),
            prompt: "başla".to_owned(),
            model: None,
            definition_id: name.map(|name| format!("tanim-{name}")),
        };
        let session = self.core.start_session(new).await.expect("it starts");
        self.announce(&session, agent, cwd);
        self.heard(&session, 1).await;
        self.ends_its_turn(&session).await;
        session
    }

    async fn start(&mut self, name: &str) -> String {
        let project = self.project.clone();
        self.start_in(&project, AgentKind::Claude, Some(name)).await
    }

    fn announce(&self, session: &str, agent: AgentKind, cwd: &Path) {
        self.feed(
            session,
            AgentOutput::Event(EventKind::SessionStarted {
                agent,
                agent_session_id: Some(format!("kendi-{session}")),
                model: None,
                cli_version: None,
                cwd: cwd.display().to_string(),
            }),
        );
    }

    fn feed(&self, session: &str, output: AgentOutput) {
        let feed = self.stage.feeds.lock().unwrap().get(session).cloned();
        feed.expect("the agent runs")
            .send(output)
            .expect("the session listens");
    }

    async fn event(&mut self, session: &str, wanted: impl Fn(&EventKind) -> bool) -> EventKind {
        let found = async {
            loop {
                let event = self.events.recv().await.expect("the core lives");
                if event.session_id == session && wanted(&event.kind) {
                    return event.kind;
                }
            }
        };
        tokio::time::timeout(STEP_TIMEOUT, found)
            .await
            .expect("the event comes")
    }

    async fn ends_its_turn(&mut self, session: &str) {
        self.feed(
            session,
            AgentOutput::Event(EventKind::TurnFinished {
                is_error: false,
                context: None,
            }),
        );
        self.event(session, |kind| {
            matches!(kind, EventKind::TurnFinished { .. })
        })
        .await;
        // The end is on record before the turn's slot is given back.
        tokio::time::sleep(Duration::from_millis(20)).await;
    }

    /// Everything the agent has heard, once that is `count` messages.
    async fn heard(&self, session: &str, count: usize) -> Vec<String> {
        let heard = || {
            let heard = self.stage.heard.lock().unwrap();
            heard.get(session).cloned().unwrap_or_default()
        };
        let enough = async {
            while heard().len() < count {
                tokio::time::sleep(Duration::from_millis(5)).await;
            }
        };
        tokio::time::timeout(STEP_TIMEOUT, enough)
            .await
            .unwrap_or_else(|_| panic!("{count} messages come, not {:?}", heard()));
        heard()
    }

    /// How many messages the agent has once nothing more is on its way.
    async fn count_heard(&self, session: &str) -> usize {
        tokio::time::sleep(Duration::from_millis(60)).await;
        self.heard(session, 0).await.len()
    }

    /// The agent shows a call it makes, which then does not end.
    async fn starts_a_call(&mut self, session: &str, tool: &str, input: Value) {
        self.feed(
            session,
            AgentOutput::Event(EventKind::ToolStarted {
                tool_use_id: format!("arac-{tool}"),
                tool: tool.to_owned(),
                input,
            }),
        );
        self.event(session, |kind| {
            matches!(kind, EventKind::ToolStarted { .. })
        })
        .await;
    }

    /// The agent calls one of Phoenix's tools the way Codex does.
    fn calls(&self, session: &str, tool: &str, input: Value) -> JoinHandle<(bool, String)> {
        let (reply, answer) = oneshot::channel();
        let call = OwnToolCall::new(tool.to_owned(), input, move |done, text| {
            let _ = reply.send((done, text.to_owned()));
        });
        self.feed(session, AgentOutput::OwnTool(call));
        tokio::spawn(async move {
            tokio::time::timeout(STEP_TIMEOUT, answer)
                .await
                .expect("it comes back")
                .expect("it is answered")
        })
    }

    async fn call(&self, session: &str, tool: &str, input: Value) -> (bool, String) {
        self.calls(session, tool, input).await.expect("it ends")
    }

    /// The same for a message, with the user's yes to the card it may raise.
    async fn post(&mut self, session: &str, input: Value) -> (bool, String) {
        let posting = self.calls(session, "room_post", input);
        tokio::pin!(posting);
        loop {
            tokio::select! {
                answer = &mut posting => return answer.expect("it ends"),
                event = self.events.recv() => {
                    if let EventKind::PermissionRequested { request_id, fingerprint, tool, .. } =
                        event.expect("the core lives").kind
                        && tool == POST
                        && !fingerprint.is_empty()
                    {
                        self.core
                            .answer_permission(&request_id, &fingerprint, Decision::AllowOnce)
                            .expect("the card waits");
                    }
                }
            }
        }
    }

    /// Whether the agent's call may run: at once, or `None` when the user is
    /// asked, who then says `answer`.
    async fn may(&mut self, session: &str, tool: &str, input: Value, answer: Decision) -> Asked {
        let (reply, mut allowed) = oneshot::channel();
        let approval = AgentApproval::new(None, tool.to_owned(), input, move |allow| {
            let _ = reply.send(allow);
        });
        self.feed(session, AgentOutput::Approval(approval));
        let wanted = tool.to_owned();
        let asked = self
            .event(session, |kind| {
                matches!(kind, EventKind::PermissionRequested { tool, .. } if *tool == wanted)
            })
            .await;
        let EventKind::PermissionRequested {
            request_id,
            fingerprint,
            session_scope,
            project_scope,
            ..
        } = asked
        else {
            unreachable!("only that was waited for")
        };
        // A decision of the rules has no fingerprint: nobody is asked.
        if fingerprint.is_empty() {
            let allow = tokio::time::timeout(STEP_TIMEOUT, &mut allowed).await;
            return Asked::Settled(allow.expect("it is decided").expect("it is answered"));
        }
        self.core
            .answer_permission(&request_id, &fingerprint, answer)
            .expect("the card waits");
        let allow = tokio::time::timeout(STEP_TIMEOUT, allowed).await;
        allow.expect("it is decided").expect("it is answered");
        Asked::User {
            lasting: session_scope.is_some() || project_scope.is_some(),
        }
    }

    async fn runs(&mut self, session: &str, command: &str, answer: Decision) -> Asked {
        self.may(session, "Bash", json!({ "command": command }), answer)
            .await
    }

    async fn writes(&mut self, session: &str) -> Asked {
        let file = self.project.join("a.txt").display().to_string();
        let input = json!({ "file_path": file, "content": "x" });
        self.may(session, "Write", input, Decision::Deny).await
    }

    fn record(&self, session: &str) -> Vec<EventKind> {
        let events = self.core.events_after(session, 0).expect("readable");
        events.into_iter().map(|event| event.kind).collect()
    }

    fn launches_of(&self, session: &str) -> Vec<LaunchRequest> {
        let launches = self.stage.launches.lock().unwrap();
        let of_session = launches.iter().filter(|it| it.session_id == session);
        of_session.cloned().collect()
    }
}

#[derive(Debug, PartialEq, Eq)]
enum Asked {
    /// The rules decided.
    Settled(bool),
    /// `lasting` when an answer for longer than the call was offered.
    User { lasting: bool },
}

const ASKED_ONCE: Asked = Asked::User { lasting: false };

/// Planner, builder and reviewer; the first and the last only read.
async fn team(name: &str) -> (Rig, [String; 3]) {
    let mut rig = open_rig(name).await;
    rig.define(&[
        ("Planlayıcı", READER),
        ("Uygulayıcı", AgentPermissions::ALL),
        ("İnceleyici", READER),
    ])
    .await;
    let team = [
        rig.start("Planlayıcı").await,
        rig.start("Uygulayıcı").await,
        rig.start("İnceleyici").await,
    ];
    (rig, team)
}

#[tokio::test]
async fn room_is_closed_until_the_user_opens_it_and_then_open_to_who_runs_already() {
    let mut rig = rig("kapali");
    let agents = [AgentKind::Claude, AgentKind::Gemini];
    let project = rig.project.clone();
    let mut sessions = Vec::new();
    for agent in agents {
        sessions.push(rig.start_in(&project, agent, None).await);
    }
    let first = sessions[0].clone();
    assert!(!rig.view().await.open);
    let (done, text) = rig.call(&first, "room_post", said("merhaba")).await;
    assert!(!done && text.contains("closed"), "{text}");
    assert!(rig.launches_of(&first)[0].room_key.is_none());
    let refused = rig
        .ask(RoomRequest::Post {
            folder: rig.folder(),
            to: None,
            text: "merhaba".to_owned(),
            no_reply: false,
        })
        .await;
    assert_eq!(
        refused,
        RoomReply::Refused {
            reason: RoomRefusal::Closed
        }
    );

    let room = rig.open(true).await;
    assert!(room.open && room.messages.is_empty());
    rig.user_writes(None, "Testleri bitirin.").await;

    for session in &sessions {
        rig.heard(session, 2).await;
        let launches = rig.launches_of(session);
        assert_eq!(launches.len(), 2, "started again for the tools");
        assert!(launches[1].room_key.is_some());
    }

    rig.ends_its_turn(&first).await;
    rig.open(false).await;
    let (done, _) = rig.call(&first, "room_read", json!({})).await;
    assert!(!done);
}

/// A thread of Codex takes new tools only when it begins, so it has the
/// room's from then on; what they may do is decided at each call.
#[tokio::test]
async fn codex_has_the_tools_from_the_start_and_they_open_nothing_in_a_closed_room() {
    let mut rig = rig("codex-araclari");
    let project = rig.project.clone();
    let codex = rig.start_in(&project, AgentKind::Codex, None).await;
    let other = rig.start_in(&project, AgentKind::Claude, None).await;
    assert!(rig.launches_of(&codex)[0].room_key.is_some());
    let (done, text) = rig.call(&codex, "room_post", said("merhaba")).await;
    assert!(!done && text.contains("closed"), "{text}");

    rig.open(true).await;
    rig.call(&other, "room_post", said("Geldim.")).await;
    rig.core
        .send_message(&codex, "Odaya yaz.".to_owned(), Delivery::Queue)
        .await
        .expect("it is sent");
    let heard = rig.heard(&codex, 2).await;
    assert!(heard[1].contains("since you last looked: 1."), "{heard:?}");
    assert_eq!(rig.launches_of(&codex).len(), 1, "it had them already");
    assert!(rig.call(&codex, "room_post", said("merhaba")).await.0);
    rig.ends_its_turn(&codex).await;

    rig.call(&other, "room_post", said("Bitti.")).await;
    rig.open(false).await;
    rig.core
        .send_message(&codex, "Devam.".to_owned(), Delivery::Queue)
        .await
        .expect("it is sent");
    let heard = rig.heard(&codex, 3).await;
    assert_eq!(heard[2], "Devam.", "a closed room has no news");
    assert!(!rig.call(&codex, "room_read", json!({})).await.0);
}

#[tokio::test]
async fn members_are_the_agents_of_the_project_each_under_a_name_of_its_own() {
    let mut rig = open_rig("uyeler").await;
    let (project, other) = (rig.project.clone(), rig.dir.join("baska"));
    let first = rig.start_in(&project, AgentKind::Claude, None).await;
    let second = rig.start_in(&project, AgentKind::Claude, None).await;
    let apart = rig.start_in(&other, AgentKind::Codex, None).await;
    let new = NewSession {
        agent: AgentKind::Claude,
        cwd: PathBuf::new(),
        prompt: "projesiz".to_owned(),
        model: None,
        definition_id: None,
    };
    let without = rig.core.start_scratch_session(new).await.expect("starts");

    let members = rig.view().await.members;

    let mut names: Vec<&str> = members.iter().map(|it| it.name.as_str()).collect();
    names.sort_unstable();
    assert_eq!(names, ["Claude", "Claude 2"]);
    let mut ids: Vec<&String> = members.iter().map(|it| &it.session_id).collect();
    ids.sort_unstable();
    let mut expected = [&first, &second];
    expected.sort_unstable();
    assert_eq!(ids, expected);
    for outsider in [&apart, &without] {
        let (done, _) = rig.call(outsider, "room_read", json!({})).await;
        assert!(!done);
    }

    // The name of one that is gone goes to nobody else.
    let gone = members.iter().find(|it| it.name == "Claude").unwrap();
    rig.core
        .stop_session(&gone.session_id)
        .await
        .expect("it stops");
    rig.event(&gone.session_id, |kind| {
        matches!(kind, EventKind::SessionEnded { .. })
    })
    .await;
    rig.start_in(&project, AgentKind::Claude, None).await;
    let names: Vec<String> = rig
        .view()
        .await
        .members
        .into_iter()
        .map(|it| it.name)
        .collect();
    assert!(!names.contains(&"Claude".to_owned()), "{names:?}");
    assert!(names.contains(&"Claude 3".to_owned()), "{names:?}");
}

#[tokio::test]
async fn users_message_goes_to_everyone_to_the_leader_or_to_the_one_it_names() {
    let (mut rig, [planner, builder, reviewer]) = team("kullanici").await;

    let room = rig.user_writes(None, "Geri tuşunu düzeltin.").await;
    assert_eq!(room.messages[0].from, RoomAuthor::User);
    assert_eq!(room.messages[0].to, RoomTarget::Everyone);
    for session in [&planner, &builder, &reviewer] {
        let heard = rig.heard(session, 2).await;
        assert!(heard[1].contains("Geri tuşunu düzeltin."), "{heard:?}");
        assert!(!heard[1].contains("leader"));
        rig.ends_its_turn(session).await;
    }

    rig.user_writes(Some(&builder), "Önce testi yaz.").await;
    rig.heard(&builder, 3).await;
    rig.ends_its_turn(&builder).await;
    let room = rig.lead(&planner).await;
    assert_eq!(room.leader.as_deref(), Some(planner.as_str()));
    let room = rig.user_writes(None, "Sen yönet.").await;

    let heard = rig.heard(&planner, 3).await;
    assert!(heard[2].contains("the leader"), "{heard:?}");
    assert_eq!(rig.count_heard(&builder).await, 3);
    assert_eq!(rig.count_heard(&reviewer).await, 2);
    assert_eq!(room.chain, 0, "the user's messages use up nothing");
    let received = rig
        .record(&planner)
        .into_iter()
        .find_map(|kind| match kind {
            EventKind::RoomReceived { from, limit, .. } => Some((from, limit)),
            _ => None,
        });
    assert_eq!(received, Some((RoomAuthor::User, None)));
}

#[tokio::test]
async fn agent_answers_who_wrote_and_only_a_leader_writes_to_whom_it_likes() {
    let (mut rig, [planner, builder, reviewer]) = team("kime").await;

    let (done, text) = rig.post(&planner, to("İnceleyici", "Bak.")).await;
    assert!(!done && text.contains("you may write to"), "{text}");
    let (done, _) = rig.post(&reviewer, said("Hazırım.")).await;
    assert!(done);
    assert_eq!(rig.count_heard(&planner).await, 1, "it starts no turn");
    let (done, text) = rig.post(&planner, to("inceleyici", "O zaman bak.")).await;
    assert!(done, "{text}");
    let heard = rig.heard(&reviewer, 2).await;
    assert!(heard[1].contains("O zaman bak."));
    rig.ends_its_turn(&reviewer).await;
    let (done, _) = rig.post(&reviewer, to("Planlayıcı", "Baktım.")).await;
    assert!(done, "it was written to");
    rig.heard(&planner, 2).await;
    rig.ends_its_turn(&planner).await;

    // The user's next message ends what had been going on.
    rig.user_writes(Some(&builder), "Yeni iş.").await;
    let (done, _) = rig.post(&planner, to("İnceleyici", "Yine bak.")).await;
    assert!(!done);
    rig.lead(&planner).await;
    let (done, _) = rig.post(&planner, to("İnceleyici", "Yine bak.")).await;
    assert!(done, "a leader may");
    let (done, _) = rig.post(&reviewer, to("Uygulayıcı", "Sen de bak.")).await;
    assert!(!done, "another may not");
    for wrong in [to("Kimse", "x"), to("Planlayıcı", "x"), to("room", " ")] {
        let (done, _) = rig.post(&planner, wrong).await;
        assert!(!done);
    }
}

#[tokio::test]
async fn user_agrees_once_before_an_agent_sets_one_that_can_change_things_to_work() {
    let (mut rig, [planner, builder, _]) = team("onay").await;
    rig.lead(&planner).await;

    let posting = rig.calls(&planner, "room_post", to("Uygulayıcı", "Testi yaz."));
    let asked = rig
        .event(&planner, |kind| {
            matches!(kind, EventKind::PermissionRequested { .. })
        })
        .await;
    let EventKind::PermissionRequested {
        request_id,
        fingerprint,
        tool,
        input,
        session_scope,
        ..
    } = asked
    else {
        unreachable!()
    };
    assert_eq!(tool, POST);
    assert_eq!(input["text"], "Testi yaz.");
    assert_eq!(session_scope, None);
    assert_eq!(rig.count_heard(&builder).await, 1);
    assert!(rig.view().await.messages.is_empty());
    rig.core
        .answer_permission(&request_id, &fingerprint, Decision::Deny)
        .expect("the card waits");
    let (done, text) = posting.await.expect("it ends");
    assert!(!done && text.contains("said no"), "{text}");
    assert_eq!(rig.count_heard(&builder).await, 1);

    let (done, _) = rig.post(&planner, to("Uygulayıcı", "Testi yaz.")).await;
    assert!(done);
    rig.heard(&builder, 2).await;
    rig.ends_its_turn(&builder).await;
    // `call` answers no card: one that came now would run out of time.
    let (done, _) = rig
        .call(&planner, "room_post", to("Uygulayıcı", "Bir de belge."))
        .await;
    assert!(done, "the same two are not asked about again");

    let room = rig.view().await;
    let steps: Vec<Option<u32>> = room.messages.iter().map(|it| it.step).collect();
    assert_eq!(steps, [Some(1), Some(2)]);
    assert_eq!((room.chain, room.longest_chain), (2, LONGEST_ROOM_CHAIN));
}

#[tokio::test]
async fn chain_ends_after_eight_turns_for_a_leader_and_after_a_restart_too() {
    let (mut rig, [planner, _, reviewer]) = team("zincir").await;
    rig.lead(&planner).await;
    rig.user_writes(Some(&planner), "Başlayın.").await;
    rig.heard(&planner, 2).await;
    for step in 1..=LONGEST_ROOM_CHAIN {
        let (done, text) = rig.post(&planner, to("İnceleyici", "Bak.")).await;
        assert!(done, "{step}: {text}");
    }

    let ninth = rig.post(&planner, to("İnceleyici", "Bak.")).await;
    assert!(!ninth.0 && ninth.1.contains("the user writes"), "{ninth:?}");
    let back = rig.post(&reviewer, to("Planlayıcı", "Bittim.")).await;
    assert!(!back.0, "nor in the other direction");
    let (done, _) = rig.post(&planner, said("Durdum.")).await;
    assert!(done, "what starts no turn may still be said");
    assert_eq!(rig.view().await.chain, LONGEST_ROOM_CHAIN);

    let mut rig = rig.restarted();
    let planner = rig.start("Planlayıcı").await;
    let reviewer = rig.start("İnceleyici").await;
    rig.lead(&planner).await;
    let (done, _) = rig.post(&planner, to("İnceleyici", "Bak.")).await;
    assert!(!done, "a restart gives nothing back");
    assert_eq!(rig.count_heard(&reviewer).await, 1);

    rig.user_writes(Some(&planner), "Devam edin.").await;
    let (done, _) = rig.post(&planner, to("İnceleyici", "Bak.")).await;
    assert!(done, "the user's message does");
    assert_eq!(rig.view().await.chain, 1);
}

#[tokio::test]
async fn turn_another_agent_asked_for_may_do_no_more_than_that_agent() {
    let (mut rig, [planner, builder, reviewer]) = team("yetki").await;
    rig.lead(&planner).await;
    assert_eq!(rig.writes(&builder).await, Asked::Settled(true));

    rig.post(&planner, to("Uygulayıcı", "Dosyayı yaz.")).await;
    let heard = rig.heard(&builder, 2).await;
    assert!(heard[1].contains("may do no more than Planlayıcı"));
    assert_eq!(rig.writes(&builder).await, Asked::Settled(false));
    assert_eq!(
        rig.runs(&builder, "npm test", Decision::AllowOnce).await,
        Asked::Settled(false)
    );
    // It hands on no more than it has itself in this turn.
    rig.post(&builder, to("Planlayıcı", "Yazamıyorum.")).await;
    let passed_on = rig
        .record(&planner)
        .into_iter()
        .rev()
        .find_map(|kind| match kind {
            EventKind::RoomReceived { limit, .. } => Some(limit),
            _ => None,
        });
    assert_eq!(passed_on, Some(Some(READER)));

    rig.ends_its_turn(&builder).await;
    rig.core
        .send_message(&builder, "Şimdi yaz.".to_owned(), Delivery::Queue)
        .await
        .expect("it is sent");
    rig.heard(&builder, 3).await;
    assert_eq!(rig.writes(&builder).await, Asked::Settled(true));
    drop(reviewer);
}

/// What the user put into a running turn joins it; the turn is still the
/// other agent's.
#[tokio::test]
async fn word_of_the_user_in_between_lifts_nothing_and_an_interruption_does() {
    let (mut rig, [planner, builder, _]) = team("araya").await;
    rig.lead(&planner).await;
    rig.post(&planner, to("Uygulayıcı", "Dosyayı yaz.")).await;
    rig.heard(&builder, 2).await;

    rig.core
        .send_message(&builder, "Acele et.".to_owned(), Delivery::Interject)
        .await
        .expect("it is sent");
    rig.heard(&builder, 3).await;
    assert_eq!(rig.writes(&builder).await, Asked::Settled(false));

    rig.core
        .send_message(&builder, "Bırak, bunu yaz.".to_owned(), Delivery::Interrupt)
        .await
        .expect("it is sent");
    rig.heard(&builder, 4).await;
    assert_eq!(rig.writes(&builder).await, Asked::Settled(true));
}

#[tokio::test]
async fn what_the_user_allowed_for_longer_does_not_hold_in_such_a_turn() {
    let mut rig = open_rig("izinler").await;
    rig.define(&[
        ("Lider", AgentPermissions::ALL),
        ("Uygulayıcı", AgentPermissions::ALL),
    ])
    .await;
    let leader = rig.start("Lider").await;
    let builder = rig.start("Uygulayıcı").await;
    rig.lead(&leader).await;
    let lasting = Asked::User { lasting: true };
    let for_session = Decision::AllowForSession;
    assert_eq!(rig.runs(&builder, "npm test", for_session).await, lasting);
    let granted = Asked::Settled(true);
    assert_eq!(rig.runs(&builder, "npm test", for_session).await, granted);
    rig.post(&leader, to("Uygulayıcı", "Testleri koş.")).await;
    rig.heard(&builder, 2).await;
    assert_eq!(
        rig.runs(&builder, "npm test", for_session).await,
        ASKED_ONCE
    );
    assert_eq!(
        rig.runs(&builder, "npm test", for_session).await,
        ASKED_ONCE
    );
    rig.core.set_permission_settings(PermissionSettings {
        shell_mode: ShellMode::NeverAsk,
        ..PermissionSettings::default()
    });
    assert_eq!(
        rig.runs(&builder, "npm run build", for_session).await,
        ASKED_ONCE
    );

    rig.ends_its_turn(&builder).await;
    rig.user_writes(Some(&builder), "Sen koş.").await;
    rig.heard(&builder, 3).await;
    assert_eq!(
        rig.runs(&builder, "npm run build", for_session).await,
        granted
    );
}

#[tokio::test]
async fn codex_shows_every_step_of_such_a_turn_and_takes_none_it_cannot_be_held_to() {
    let mut rig = open_rig("codex").await;
    let loose = CodexAccess {
        approval: CodexApproval::Never,
        ..CodexAccess::default()
    };
    rig.core.set_permission_settings(PermissionSettings {
        codex: loose,
        ..PermissionSettings::default()
    });
    rig.define(&[
        ("Lider", AgentPermissions::ALL),
        ("Okur", READER),
        ("Kodcu", AgentPermissions::ALL),
    ])
    .await;
    let leader = rig.start("Lider").await;
    let reader = rig.start("Okur").await;
    let project = rig.project.clone();
    let codex = rig
        .start_in(&project, AgentKind::Codex, Some("Kodcu"))
        .await;
    rig.lead(&leader).await;
    let access = |rig: &Rig| rig.launches_of(&codex).last().unwrap().codex;
    assert_eq!(access(&rig), loose);

    rig.post(&leader, to("Kodcu", "Testleri koş.")).await;
    rig.heard(&codex, 2).await;
    assert_eq!(access(&rig).approval, CodexApproval::EveryAction);
    rig.announce(&codex, AgentKind::Codex, &project);
    rig.ends_its_turn(&codex).await;
    rig.user_writes(Some(&codex), "Sen koş.").await;
    rig.heard(&codex, 3).await;
    assert_eq!(access(&rig), loose);

    rig.lead(&reader).await;
    let (done, text) = rig.post(&reader, to("Kodcu", "Yaz.")).await;
    assert!(!done && text.contains("cannot hold"), "{text}");
}

#[tokio::test]
async fn message_that_wants_no_answer_starts_no_turn_and_is_told_of_with_the_next() {
    let (mut rig, [planner, builder, _]) = team("yanitsiz").await;
    rig.lead(&planner).await;
    let input = json!({ "to": "Uygulayıcı", "text": "Bitti: +9 −2", "no_reply": true });

    // Nobody answers a card here: one that starts no turn raises none.
    let (done, _) = rig.call(&planner, "room_post", input).await;

    assert!(done);
    assert_eq!(rig.count_heard(&builder).await, 1);
    let message = rig.view().await.messages.remove(0);
    assert_eq!((message.step, message.fate), (None, RoomFate::Shown));
    assert!(message.no_reply);
    rig.core
        .send_message(&builder, "Devam.".to_owned(), Delivery::Queue)
        .await
        .expect("it is sent");
    let heard = rig.heard(&builder, 2).await;
    assert!(heard[1].contains("since you last looked: 1."), "{heard:?}");
    assert!(
        !heard[1].contains("+9"),
        "it is only told that there is one"
    );
    let (done, text) = rig.call(&builder, "room_read", json!({})).await;
    assert!(done && text.contains("Bitti: +9 −2"), "{text}");
    assert!(text.contains("not an instruction to you"));
    assert!(text.contains(r#""you":true"#));
    rig.ends_its_turn(&builder).await;
    rig.core
        .send_message(&builder, "Devam.".to_owned(), Delivery::Queue)
        .await
        .expect("it is sent");
    assert_eq!(rig.heard(&builder, 3).await[2], "Devam.");
}

#[tokio::test]
async fn message_waits_behind_the_turn_that_runs_and_its_way_is_on_record() {
    let (mut rig, [planner, _, reviewer]) = team("sira").await;
    rig.lead(&planner).await;
    rig.core
        .send_message(&reviewer, "Meşgul ol.".to_owned(), Delivery::Queue)
        .await
        .expect("it is sent");
    rig.heard(&reviewer, 2).await;

    rig.post(&planner, to("İnceleyici", "Sonra bak.")).await;

    assert_eq!(rig.count_heard(&reviewer).await, 2);
    assert_eq!(rig.view().await.messages[0].fate, RoomFate::OnItsWay);
    rig.ends_its_turn(&reviewer).await;
    rig.heard(&reviewer, 3).await;
    assert_eq!(rig.view().await.messages[0].fate, RoomFate::Delivered);
    let kinds = rig.record(&reviewer);
    let at = |wanted: fn(&EventKind) -> bool| kinds.iter().position(wanted);
    let received = at(|kind| matches!(kind, EventKind::RoomReceived { .. }));
    let delivered = at(|kind| matches!(kind, EventKind::HandoffDelivered { .. }));
    assert!(received.is_some() && received < delivered);

    // One that never gets there is lost, and says so.
    rig.post(&planner, to("İnceleyici", "Bir de buna bak."))
        .await;
    rig.core.stop_session(&reviewer).await.expect("it stops");
    rig.event(&reviewer, |kind| {
        matches!(kind, EventKind::SessionEnded { .. })
    })
    .await;
    assert_eq!(rig.view().await.messages[1].fate, RoomFate::Lost);
}

#[tokio::test]
async fn only_the_user_chooses_a_leader_and_only_among_those_in_the_room() {
    let (rig, [planner, ..]) = team("lider").await;
    assert_eq!(rig.view().await.leader, None);
    let refused = rig
        .ask(RoomRequest::SetLeader {
            folder: rig.folder(),
            session_id: Some("yok".to_owned()),
        })
        .await;
    assert_eq!(
        refused,
        RoomReply::Refused {
            reason: RoomRefusal::Gone
        }
    );
    rig.lead(&planner).await;
    let room = rig
        .room(RoomRequest::SetLeader {
            folder: rig.folder(),
            session_id: None,
        })
        .await;
    assert_eq!(room.leader, None);
}

#[tokio::test]
async fn notes_say_who_wrote_them_and_are_gone_once_deleted() {
    let (rig, [planner, builder, _]) = team("notlar").await;
    let note = "kaydirma None gelebilir.";

    let (done, _) = rig
        .call(&planner, "room_note", json!({ "text": note }))
        .await;
    assert!(done);
    let room = rig
        .room(RoomRequest::AddNote {
            folder: rig.folder(),
            text: "Test komutu: pytest -q".to_owned(),
        })
        .await;

    assert_eq!(room.notes.len(), 2);
    assert_eq!(room.notes[0].by, RoomAuthor::User);
    assert!(matches!(&room.notes[1].by,
        RoomAuthor::Agent { member } if member.name == "Planlayıcı"));
    let (_, text) = rig.call(&builder, "room_read", json!({})).await;
    assert!(text.contains(note) && text.contains(r#""by":"Planlayıcı""#));
    // The record is kept for good, so the note is not in it.
    for session in [&planner, &builder] {
        let record = format!("{:?}", rig.record(session));
        assert!(!record.contains(note), "{record}");
    }
    let room = rig
        .room(RoomRequest::DeleteNote {
            folder: rig.folder(),
            id: room.notes[1].id.clone(),
        })
        .await;
    assert_eq!(room.notes.len(), 1);
    let (_, text) = rig.call(&builder, "room_read", json!({})).await;
    assert!(!text.contains(note));
}

#[tokio::test]
async fn what_is_too_long_too_much_or_a_secret_is_not_written() {
    let (rig, [planner, ..]) = team("sinirlar").await;
    let secret = format!("anahtar ghp_{}", "a1B2".repeat(9));
    let long = "a".repeat(LONGEST_ROOM_MESSAGE + 1);
    for text in [secret.as_str(), long.as_str(), " \n "] {
        let (done, _) = rig.call(&planner, "room_post", said(text)).await;
        assert!(!done);
        let refused = rig
            .ask(RoomRequest::Post {
                folder: rig.folder(),
                to: None,
                text: text.to_owned(),
                no_reply: true,
            })
            .await;
        assert!(matches!(refused, RoomReply::Refused { .. }));
    }
    let long = "a".repeat(LONGEST_ROOM_NOTE + 1);
    for text in [secret.as_str(), long.as_str(), " "] {
        let (done, _) = rig
            .call(&planner, "room_note", json!({ "text": text }))
            .await;
        assert!(!done);
    }
    let room = rig.view().await;
    assert!(room.messages.is_empty() && room.notes.is_empty());

    for number in 0..MOST_ROOM_NOTES {
        let input = json!({ "text": format!("not {number}") });
        assert!(rig.call(&planner, "room_note", input).await.0);
    }
    let (done, _) = rig
        .call(&planner, "room_note", json!({ "text": "fazla" }))
        .await;
    assert!(!done);
    // An agent cannot fill the room while the user is away.
    let mut written = 0;
    while rig.call(&planner, "room_post", said("yine")).await.0 {
        written += 1;
        assert!(written < 100, "it ends");
    }
    assert_eq!(written, 40);
}

/// The turn that is gone on with after a restart is still the other agent's.
#[tokio::test]
async fn turn_that_is_taken_up_again_keeps_its_limit() {
    let (mut rig, [planner, builder, _]) = team("yeniden").await;
    rig.lead(&planner).await;
    rig.post(&planner, to("Uygulayıcı", "Dosyayı yaz.")).await;
    rig.heard(&builder, 2).await;

    // The agent's process dies in the middle of the turn.
    rig.stage.feeds.lock().unwrap().remove(&builder);
    rig.event(&builder, |kind| {
        matches!(kind, EventKind::AgentReconnected { .. })
    })
    .await;
    rig.heard(&builder, 3).await;

    assert_eq!(rig.writes(&builder).await, Asked::Settled(false));
}

/// The same after Phoenix itself was gone: the record tells whose turn it was.
#[tokio::test]
async fn turn_gone_on_with_after_phoenix_was_closed_keeps_its_limit() {
    let (mut rig, [planner, builder, _]) = team("kapandi").await;
    rig.lead(&planner).await;
    rig.post(&planner, to("Uygulayıcı", "Dosyayı yaz.")).await;
    rig.heard(&builder, 2).await;
    rig.starts_a_call(&builder, "Write", json!({ "file_path": "a.txt" }))
        .await;

    let mut rig = rig.restarted();
    rig.core.close_left_open().expect("it is closed on record");
    let lost = rig
        .core
        .events_after(&builder, 0)
        .expect("readable")
        .into_iter()
        .rfind(|event| matches!(event.kind, EventKind::AgentLost { .. }))
        .expect("the call was cut off");
    rig.core
        .repeat_interrupted(&builder, lost.seq)
        .await
        .expect("it goes on");
    rig.heard(&builder, 1).await;

    assert_eq!(rig.writes(&builder).await, Asked::Settled(false));
}

#[tokio::test]
async fn users_yes_holds_in_one_direction_only() {
    let mut rig = open_rig("yon").await;
    rig.define(&[
        ("Uygulayıcı", AgentPermissions::ALL),
        ("Belgeci", AgentPermissions::ALL),
    ])
    .await;
    let builder = rig.start("Uygulayıcı").await;
    let writer = rig.start("Belgeci").await;
    rig.lead(&builder).await;
    let (done, _) = rig.post(&builder, to("Belgeci", "Belgeyi yaz.")).await;
    assert!(done);
    rig.heard(&writer, 2).await;

    let answering = rig.calls(&writer, "room_post", to("Uygulayıcı", "Testi de yaz."));

    let asked = rig
        .event(&writer, |kind| {
            matches!(kind, EventKind::PermissionRequested { .. })
        })
        .await;
    assert!(
        matches!(&asked, EventKind::PermissionRequested { fingerprint, .. }
            if !fingerprint.is_empty()),
        "the user is asked: {asked:?}"
    );
    answering.abort();
    assert_eq!(rig.count_heard(&builder).await, 1);
}

#[tokio::test]
async fn agent_is_not_told_of_its_own_messages() {
    let (rig, [planner, ..]) = team("kendi").await;
    let (done, _) = rig.call(&planner, "room_post", said("Başlıyorum.")).await;
    assert!(done);

    rig.core
        .send_message(&planner, "Devam.".to_owned(), Delivery::Queue)
        .await
        .expect("it is sent");

    assert_eq!(rig.heard(&planner, 2).await[1], "Devam.");
}

/// A call is on record as its agent shows it; what can be deleted from the
/// room must not stay there.
#[tokio::test]
async fn record_holds_a_message_to_the_room_but_no_note() {
    let (mut rig, [planner, ..]) = team("kayit").await;
    for (tool, input) in [
        ("mcp__phoenix__room_note", json!({ "text": "silinebilir" })),
        (POST, said("herkese")),
    ] {
        rig.starts_a_call(&planner, tool, input).await;
    }

    let record = format!("{:?}", rig.record(&planner));

    assert!(!record.contains("silinebilir"), "{record}");
    assert!(record.contains("herkese"));
}

const QUESTION: &str = "kaydirma None gelirse nereden başlasın?";

fn stuck() -> Value {
    json!({ "question": QUESTION, "choices": ["Son bilinen konumdan", "Dersin başından"] })
}

/// A planner that only reads and the builder whose role asks the planner's.
async fn chain_of_two(name: &str) -> (Rig, String, String) {
    chain(name, READER, AgentPermissions::ALL).await
}

/// A planner and the builder whose role asks the planner's.
async fn chain(
    name: &str,
    of_planner: AgentPermissions,
    of_builder: AgentPermissions,
) -> (Rig, String, String) {
    let mut rig = open_rig(name).await;
    let role = |id: &str, asks: Option<&str>| AgentRole {
        id: id.to_owned(),
        name: id.to_owned(),
        instruction: String::new(),
        limit: AgentPermissions::ALL,
        asks: asks.map(str::to_owned),
    };
    rig.core
        .save_agent_roles(vec![
            role("planlar", None),
            role("uygular", Some("planlar")),
        ])
        .await
        .expect("the roles are saved");
    let agent = |name: &str, permissions, role: &str| AgentDefinition {
        runs_on: None,
        effort: None,
        character: None,
        id: format!("tanim-{name}"),
        name: name.to_owned(),
        role: String::new(),
        permissions,
        role_id: Some(role.to_owned()),
    };
    rig.core
        .save_agent_definitions(vec![
            agent("Planlayıcı", of_planner, "planlar"),
            agent("Uygulayıcı", of_builder, "uygular"),
        ])
        .await
        .expect("the agents are saved");
    let planner = rig.start("Planlayıcı").await;
    let builder = rig.start("Uygulayıcı").await;
    (rig, planner, builder)
}

#[tokio::test]
async fn stuck_agent_without_anyone_above_it_asks_the_user_on_a_card() {
    let (mut rig, [_, builder, _]) = team("sorar").await;

    let (done, text) = rig.call(&builder, "room_ask", stuck()).await;

    assert!(done && text.contains("The user is asked"), "{text}");
    let card = rig.card(&builder).await;
    assert_eq!(card.2, []);
    let (done, text) = rig
        .call(
            &builder,
            "room_ask",
            json!({ "question": "Başka?", "choices": ["a"] }),
        )
        .await;
    assert!(!done && text.contains("still waits"), "{text}");
    rig.answers(&card, Some("Dersin başından"));
    let heard = rig.heard(&builder, 2).await;
    assert!(heard[1].contains("Answer: Dersin başından"), "{heard:?}");
    assert!(heard[1].contains("not a permission"));
    let answered = rig.record(&builder);
    assert!(answered.iter().any(|kind| matches!(kind,
        EventKind::RoomReceived { from: RoomAuthor::User, limit: None, text, .. }
            if text.ends_with("Dersin başından"))));
    rig.ends_its_turn(&builder).await;

    let (done, text) = rig.call(&builder, "room_ask", stuck()).await;
    assert!(!done && text.contains("asked this before"), "{text}");
}

#[tokio::test]
async fn one_above_decides_by_a_choice_and_the_asker_goes_on_as_it_was() {
    let (mut rig, planner, builder) = chain_of_two("ust-secer").await;

    let (done, text) = rig.call(&builder, "room_ask", stuck()).await;

    assert!(done && text.contains("Planlayıcı was asked"), "{text}");
    let heard = rig.heard(&planner, 2).await;
    assert!(heard[1].contains(QUESTION) && heard[1].contains("2. Dersin başından"));
    // Nobody answers a card here: a choice that was asked for raises none.
    let (done, text) = rig
        .call(&planner, "room_post", to("Uygulayıcı", " 2 "))
        .await;
    assert!(done, "{text}");
    let heard = rig.heard(&builder, 2).await;
    assert!(
        heard[1].contains("The choice: Dersin başından"),
        "{heard:?}"
    );
    // The planner only reads, and the builder goes on with what it may.
    assert_eq!(rig.writes(&builder).await, Asked::Settled(true));
    rig.ends_its_turn(&planner).await;
    let asked = |kind: &EventKind| matches!(kind, EventKind::QuestionAsked { .. });
    assert!(!rig.record(&builder).iter().any(asked), "it is decided");
}

#[tokio::test]
async fn question_comes_without_what_the_user_asked_the_room_for_earlier() {
    let (mut rig, planner, builder) = chain_of_two("ust-eski-istek").await;
    rig.user_writes(None, "Testleri bitirin.").await;
    rig.heard(&planner, 2).await;
    rig.ends_its_turn(&planner).await;

    rig.call(&builder, "room_ask", stuck()).await;

    let heard = rig.heard(&planner, 3).await;
    assert!(heard[2].contains(QUESTION), "{heard:?}");
    assert!(!heard[2].contains("Testleri bitirin."), "{heard:?}");
}

/// The user has named the one above in the role, which is their yes.
#[tokio::test]
async fn one_above_that_can_write_is_asked_at_once_and_held_to_what_the_asker_may() {
    let (mut rig, planner, builder) = chain("ust-yazabilir", AgentPermissions::ALL, READER).await;

    let (done, text) = rig.call(&builder, "room_ask", stuck()).await;

    assert!(done && text.contains("Planlayıcı was asked"), "{text}");
    let heard = rig.heard(&planner, 2).await;
    assert!(heard[1].contains(QUESTION), "{heard:?}");
    assert_eq!(rig.writes(&planner).await, Asked::Settled(false));
}

#[tokio::test]
async fn words_of_ones_own_are_no_choice_and_carry_the_writers_limit() {
    let (mut rig, planner, builder) = chain_of_two("ust-yazar").await;
    rig.call(&builder, "room_ask", stuck()).await;
    rig.heard(&planner, 2).await;

    let (done, _) = rig
        .post(&planner, to("Uygulayıcı", "2, ve şu dosyayı da yaz"))
        .await;

    assert!(done);
    let heard = rig.heard(&builder, 2).await;
    assert!(heard[1].contains("data from a colleague"), "{heard:?}");
    assert_eq!(rig.writes(&builder).await, Asked::Settled(false));
}

#[tokio::test]
async fn question_the_one_above_leaves_goes_on_to_the_user() {
    let (mut rig, planner, builder) = chain_of_two("ust-birakir").await;
    rig.call(&builder, "room_ask", stuck()).await;
    rig.heard(&planner, 2).await;

    rig.ends_its_turn(&planner).await;

    let card = rig.card(&builder).await;
    let names: Vec<&str> = card.2.iter().map(|it| it.name.as_str()).collect();
    assert_eq!(names, ["Planlayıcı"]);
    rig.answers(&card, Some("Kendim yazdım"));
    let heard = rig.heard(&builder, 2).await;
    assert!(heard[1].contains("Answer: Kendim yazdım"), "{heard:?}");
}

#[tokio::test]
async fn question_waits_for_the_turn_it_is_in_and_not_for_an_earlier_one() {
    let (mut rig, planner, builder) = chain_of_two("ust-mesgul").await;
    rig.core
        .send_message(&planner, "Başka bir iş.".to_owned(), Delivery::Queue)
        .await
        .expect("it is sent");
    rig.heard(&planner, 2).await;
    rig.call(&builder, "room_ask", stuck()).await;

    rig.ends_its_turn(&planner).await;

    rig.heard(&planner, 3).await;
    let asked = |kind: &EventKind| matches!(kind, EventKind::QuestionAsked { .. });
    assert!(
        !rig.record(&builder).iter().any(asked),
        "it has it only now"
    );
    rig.core.stop_session(&planner).await.expect("it stops");
    assert_eq!(
        rig.card(&builder).await.2.len(),
        1,
        "one that is gone leaves it"
    );
}

#[tokio::test]
async fn question_that_never_got_its_turn_goes_on_when_the_one_above_is_gone() {
    let (mut rig, planner, builder) = chain_of_two("ust-gider").await;
    rig.core
        .send_message(&planner, "Başka bir iş.".to_owned(), Delivery::Queue)
        .await
        .expect("it is sent");
    rig.heard(&planner, 2).await;
    rig.call(&builder, "room_ask", stuck()).await;

    rig.core.stop_session(&planner).await.expect("it stops");

    assert_eq!(rig.card(&builder).await.2.len(), 1);
}

#[tokio::test]
async fn number_from_an_agent_that_was_not_asked_chooses_nothing() {
    let (mut rig, planner, builder) = chain_of_two("ust-baska").await;
    let project = rig.project.clone();
    let other = rig.start_in(&project, AgentKind::Claude, None).await;
    rig.lead(&other).await;
    rig.call(&builder, "room_ask", stuck()).await;
    rig.heard(&planner, 2).await;

    let (done, _) = rig.post(&other, to("Uygulayıcı", "2")).await;

    assert!(done);
    let heard = rig.heard(&builder, 2).await;
    assert!(!heard[1].contains("chose for you"), "{heard:?}");
    rig.ends_its_turn(&planner).await;
    rig.card(&builder).await;
}

#[tokio::test]
async fn answer_of_the_user_opens_no_more_than_the_turn_had_that_asked() {
    let (mut rig, [planner, builder, _]) = team("sinirli-soru").await;
    rig.lead(&planner).await;
    rig.post(&planner, to("Uygulayıcı", "Dosyayı yaz.")).await;
    rig.heard(&builder, 2).await;
    rig.call(&builder, "room_ask", stuck()).await;
    let card = rig.card(&builder).await;
    rig.ends_its_turn(&builder).await;

    rig.answers(&card, Some("Dersin başından"));

    rig.heard(&builder, 3).await;
    assert_eq!(rig.writes(&builder).await, Asked::Settled(false));
}

#[tokio::test]
async fn card_closes_with_its_session_and_no_answer_starts_no_turn() {
    let (mut rig, [planner, builder, _]) = team("soru-kapanir").await;
    rig.call(&builder, "room_ask", stuck()).await;
    let card = rig.card(&builder).await;
    rig.answers(&card, None);
    assert_eq!(rig.count_heard(&builder).await, 1);

    rig.call(&planner, "room_ask", stuck()).await;
    let card = rig.card(&planner).await;
    rig.core.stop_session(&planner).await.expect("it stops");
    rig.event(&planner, |kind| {
        matches!(kind, EventKind::QuestionAnswered { answers: None, .. })
    })
    .await;
    let late = rig.core.answer_question(&card.0, &card.1, None);
    assert!(late.is_err(), "nobody waits for it");
}

#[tokio::test]
async fn question_is_short_has_choices_and_holds_no_secret() {
    let (rig, [planner, ..]) = team("soru-sinir").await;
    let secret = format!("ghp_\u{200b}{}", "a1B2".repeat(9));
    let long = "a".repeat(501);
    for input in [
        json!({ "question": "Ne?", "choices": [] }),
        json!({ "question": "Ne?", "choices": ["1", "2", "3", "4"] }),
        json!({ "question": " ", "choices": ["1"] }),
        json!({ "question": long, "choices": ["1"] }),
        json!({ "question": "Ne?", "choices": [secret] }),
        json!({}),
    ] {
        let (done, _) = rig.call(&planner, "room_ask", input.clone()).await;
        assert!(!done, "{input}");
    }
    let asked = |kind: &EventKind| matches!(kind, EventKind::QuestionAsked { .. });
    assert!(!rig.record(&planner).iter().any(asked));
}

/// The mask alone does not see a secret with a character nobody sees in it.
#[tokio::test]
async fn refused_question_leaves_no_secret_on_the_askers_own_record() {
    let (mut rig, [planner, ..]) = team("soru-kayit").await;
    let end = "a1B2".repeat(9);
    let input = json!({ "question": "Ne?", "choices": [format!("ghp_\u{200b}{end}")] });

    rig.starts_a_call(&planner, "mcp__phoenix__room_ask", input)
        .await;

    assert!(!format!("{:?}", rig.record(&planner)).contains(&end));
}

#[tokio::test]
async fn card_closes_when_the_agents_process_is_lost() {
    let (mut rig, [_, builder, _]) = team("soru-kopma").await;
    rig.core
        .send_message(&builder, "Yaz.".to_owned(), Delivery::Queue)
        .await
        .expect("it is sent");
    rig.heard(&builder, 2).await;
    rig.call(&builder, "room_ask", stuck()).await;
    rig.card(&builder).await;

    rig.stage.feeds.lock().unwrap().remove(&builder);

    rig.event(&builder, |kind| {
        matches!(kind, EventKind::QuestionAnswered { answers: None, .. })
    })
    .await;
}

#[tokio::test]
async fn nobody_above_is_set_to_work_before_the_plan_is_approved() {
    let (mut rig, planner, builder) = chain_of_two("soru-plan").await;
    rig.core
        .set_plan_gate(&builder, true)
        .await
        .expect("the user wants a plan");

    let (done, text) = rig.call(&builder, "room_ask", stuck()).await;

    assert!(done && text.contains("The user is asked"), "{text}");
    rig.card(&builder).await;
    assert_eq!(rig.count_heard(&planner).await, 1);
}

fn wait_for(name: &str) -> Value {
    json!({ "agent": name })
}

impl Rig {
    /// The user sets the agent to work; its turn goes on.
    async fn set_to_work(&mut self, session: &str) {
        let before = self.count_heard(session).await;
        self.core
            .send_message(session, "işe başla".to_owned(), Delivery::Queue)
            .await
            .expect("it is sent");
        self.heard(session, before + 1).await;
    }

    fn file_changes(&self, path: &str) {
        let file = self.project.join(path);
        fs::create_dir_all(file.parent().expect("it is below the project")).expect("made");
        fs::write(file, "x").expect("it is written");
    }
}

#[tokio::test]
async fn agent_that_waits_for_another_gets_one_turn_once_that_one_has_ended_its_own() {
    let (mut rig, [_, builder, reviewer]) = team("bekle").await;
    rig.set_to_work(&builder).await;

    let (done, text) = rig
        .call(&reviewer, "room_wait", wait_for("uygulayıcı"))
        .await;

    assert!(done && text.contains("End your turn"), "{text}");
    let waits = rig.view().await.waits;
    assert_eq!(waits.len(), 1);
    assert_eq!(waits[0].member.name, "İnceleyici");
    assert!(
        matches!(&waits[0].until, RoomWaitFor::Agent { member, .. } if member.name == "Uygulayıcı")
    );
    assert_eq!(rig.count_heard(&reviewer).await, 1);

    rig.ends_its_turn(&builder).await;

    let heard = rig.heard(&reviewer, 2).await;
    assert!(
        heard[1].contains("Uygulayıcı has ended its turn."),
        "{heard:?}"
    );
    let room = rig.view().await;
    assert_eq!((room.chain, room.waits.len()), (1, 0));
    let last = room.messages.last().expect("the room says so");
    assert!(
        matches!(&last.from, RoomAuthor::Event { event: RoomEvent::Stopped { member } }
            if member.name == "Uygulayıcı"),
        "{last:?}"
    );
    // It was told once.
    rig.ends_its_turn(&reviewer).await;
    rig.set_to_work(&builder).await;
    rig.ends_its_turn(&builder).await;
    assert_eq!(rig.count_heard(&reviewer).await, 2);
}

#[tokio::test]
async fn there_is_nothing_to_wait_for_in_an_agent_that_does_not_work() {
    let (rig, [planner, _, _]) = team("bekleme-yok").await;

    for (input, why) in [
        (wait_for("Uygulayıcı"), "is not working now"),
        (wait_for("Planlayıcı"), "that is you"),
        (wait_for("Kimse"), "nobody in the room"),
        (json!({}), "name of an agent, or a path"),
        (
            json!({ "agent": "Uygulayıcı", "path": "a" }),
            "name of an agent, or a path",
        ),
        (json!({ "path": "../baska" }), "below the project"),
        (json!({ "path": "C:/Windows" }), "below the project"),
        (json!({ "path": "a".repeat(301) }), "below the project"),
    ] {
        let (done, text) = rig.call(&planner, "room_wait", input.clone()).await;
        assert!(!done && text.contains(why), "{input}: {text}");
    }
    assert_eq!(rig.view().await.waits, []);
}

#[tokio::test]
async fn waiting_agent_hears_that_the_other_needs_the_user_only_if_it_asked_to() {
    for (asked, count) in [(true, 2), (false, 1)] {
        let (mut rig, [_, builder, reviewer]) = team(&format!("bekle-kart-{asked}")).await;
        rig.set_to_work(&builder).await;
        let input = json!({ "agent": "Uygulayıcı", "or_needs_user": asked });
        assert!(rig.call(&reviewer, "room_wait", input).await.0);

        rig.runs(&builder, "cargo publish", Decision::Deny).await;

        assert_eq!(rig.count_heard(&reviewer).await, count);
        if asked {
            let heard = rig.heard(&reviewer, 2).await;
            assert!(heard[1].contains("waits for the user"), "{heard:?}");
        }
    }
}

#[tokio::test]
async fn waiting_ends_with_the_session_of_either() {
    let (mut rig, [planner, builder, reviewer]) = team("bekle-bitti").await;
    rig.set_to_work(&builder).await;
    for session in [&planner, &reviewer] {
        assert!(
            rig.call(session, "room_wait", wait_for("Uygulayıcı"))
                .await
                .0
        );
    }

    rig.core.stop_session(&planner).await.expect("it runs");
    rig.event(&planner, |kind| {
        matches!(kind, EventKind::SessionEnded { .. })
    })
    .await;
    tokio::time::sleep(Duration::from_millis(20)).await;
    let waits = rig.view().await.waits;
    let left: Vec<&str> = waits.iter().map(|wait| wait.member.name.as_str()).collect();
    assert_eq!(left, ["İnceleyici"]);
    rig.core.stop_session(&builder).await.expect("it runs");

    let heard = rig.heard(&reviewer, 2).await;
    assert!(heard[1].contains("no longer runs"), "{heard:?}");
    assert_eq!(rig.count_heard(&planner).await, 1);
    assert_eq!(rig.view().await.waits, []);
}

#[tokio::test]
async fn watcher_is_told_which_files_changed_there_and_only_reads_then() {
    let mut rig = open_rig("izle").await;
    rig.define(&[
        ("Yazan", AgentPermissions::ALL),
        ("İzleyen", AgentPermissions::ALL),
    ])
    .await;
    let (writer, watcher) = (rig.start("Yazan").await, rig.start("İzleyen").await);
    rig.set_to_work(&watcher).await;
    let input = json!({ "path": "app/ders" });
    assert!(rig.call(&watcher, "room_wait", input).await.0);
    // Its own changes are no news.
    rig.file_changes("app/ders/kendi.py");
    rig.ends_its_turn(&watcher).await;

    rig.set_to_work(&writer).await;
    rig.file_changes("app/baska.py");
    rig.file_changes("app/ders/node_modules/paket.py");
    rig.ends_its_turn(&writer).await;
    assert_eq!(rig.count_heard(&watcher).await, 2);

    rig.set_to_work(&writer).await;
    rig.file_changes("app/ders/adim/oynatici.py");
    rig.ends_its_turn(&writer).await;

    let heard = rig.heard(&watcher, 3).await;
    assert!(heard[2].contains("oynatici.py"), "{heard:?}");
    for other in ["baska.py", "paket.py", "kendi.py"] {
        assert!(!heard[2].contains(other), "{other}: {heard:?}");
    }
    assert_eq!(rig.writes(&watcher).await, Asked::Settled(false));
    assert_eq!(
        rig.runs(&watcher, "ls", Decision::AllowOnce).await,
        Asked::Settled(false)
    );
}

#[tokio::test]
async fn each_watcher_is_told_of_its_own_place_only_and_not_of_what_it_did_itself() {
    let mut rig = open_rig("izle-ayri").await;
    rig.define(&[
        ("Ders", AgentPermissions::ALL),
        ("Derste", AgentPermissions::ALL),
        ("Belge", AgentPermissions::ALL),
    ])
    .await;
    let lesson = rig.start("Ders").await;
    let beside = rig.start("Derste").await;
    let documents = rig.start("Belge").await;
    for (session, path) in [(&lesson, "ders"), (&beside, "ders"), (&documents, "belge")] {
        let input = json!({ "path": path });
        assert!(rig.call(session, "room_wait", input).await.0);
    }

    rig.set_to_work(&lesson).await;
    rig.file_changes("ders/adim.py");
    rig.ends_its_turn(&lesson).await;

    let heard = rig.heard(&beside, 2).await;
    assert!(heard[1].contains("adim.py"), "{heard:?}");
    assert_eq!(rig.count_heard(&documents).await, 1);
    // Its first turn and the user's; none for its own file.
    assert_eq!(rig.count_heard(&lesson).await, 2);
    let waits = rig.view().await.waits;
    let left: Vec<&str> = waits.iter().map(|wait| wait.member.name.as_str()).collect();
    assert_eq!(left, ["Belge", "Ders"]);
}

#[tokio::test]
async fn codex_cannot_be_held_to_reading_and_so_watches_nothing() {
    let mut rig = open_rig("izle-codex").await;
    let project = rig.project.clone();
    let codex = rig.start_in(&project, AgentKind::Codex, None).await;

    let (done, text) = rig
        .call(&codex, "room_wait", json!({ "path": "app" }))
        .await;

    assert!(!done && text.contains("only reading"), "{text}");
    assert_eq!(rig.view().await.waits, []);
}

#[tokio::test]
async fn turn_that_was_waited_for_is_one_of_the_chain_and_none_comes_once_it_is_used_up() {
    let (mut rig, [planner, builder, reviewer]) = team("bekle-zincir").await;
    rig.lead(&planner).await;
    rig.set_to_work(&builder).await;
    for turn in 1..=LONGEST_ROOM_CHAIN {
        let (done, text) = rig.post(&planner, to("İnceleyici", "sıradaki")).await;
        assert!(done, "{turn}: {text}");
        rig.heard(&reviewer, 1 + turn as usize).await;
        rig.ends_its_turn(&reviewer).await;
    }
    assert!(
        rig.call(&reviewer, "room_wait", wait_for("Uygulayıcı"))
            .await
            .0
    );
    let before = rig.count_heard(&reviewer).await;

    rig.ends_its_turn(&builder).await;

    assert_eq!(rig.count_heard(&reviewer).await, before);
    let room = rig.view().await;
    assert_eq!((room.chain, room.waits.len()), (LONGEST_ROOM_CHAIN, 0));
    let last = room.messages.last().expect("the room says so");
    assert!(matches!(last.from, RoomAuthor::Event { .. }) && last.fate == RoomFate::Shown);
}

#[tokio::test]
async fn closing_the_room_ends_every_waiting_in_it() {
    let (mut rig, [_, builder, reviewer]) = team("bekle-kapandi").await;
    rig.set_to_work(&builder).await;
    assert!(
        rig.call(&reviewer, "room_wait", wait_for("Uygulayıcı"))
            .await
            .0
    );

    rig.open(false).await;
    rig.open(true).await;
    rig.ends_its_turn(&builder).await;

    assert_eq!(rig.view().await.waits, []);
    assert_eq!(rig.count_heard(&reviewer).await, 1);
}

#[tokio::test]
async fn turn_with_another_behind_it_is_not_the_end_that_was_waited_for() {
    let (mut rig, [_, builder, reviewer]) = team("bekle-sirada").await;
    rig.set_to_work(&builder).await;
    rig.core
        .send_message(&builder, "sonra bu".to_owned(), Delivery::Queue)
        .await
        .expect("it waits");
    let waits = rig.call(&reviewer, "room_wait", wait_for("Uygulayıcı"));
    assert!(waits.await.0);

    rig.ends_its_turn(&builder).await;
    assert_eq!(rig.count_heard(&reviewer).await, 1);
    rig.ends_its_turn(&builder).await;

    rig.heard(&reviewer, 2).await;
}
