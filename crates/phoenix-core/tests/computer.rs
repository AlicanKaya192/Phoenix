//! Agents in the windows of other programs, on a desktop made up here: what
//! the user is asked, what is refused without a question, and that only what
//! the user said yes to is done.

use phoenix_core::{
    AgentApproval, AgentLauncher, AgentOutput, AgentSession, Core, CoreError, Desktop, KeepAwake,
    LaunchRequest, ModelsError, NewSession, OwnToolCall, PermissionSettings, Place, Recorder,
    ShownElement, ShownThing, ShownWindow, Start, WindowPicture,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, ComputerButton, ComputerUse, Decision,
    Delivery, Event, EventKind, KeptClosed, Risk, RoutingInput, SessionChoices, SpokenChat,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::fresh_dir;
use serde_json::{Value, json};
use std::collections::{BTreeSet, HashMap, HashSet};
use std::io;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::{broadcast, mpsc, oneshot};

const STEP_TIMEOUT: Duration = Duration::from_secs(10);
/// Longer than what comes right after a refusal is refused as well.
const READS_WITHIN: Duration = Duration::from_millis(800);
const EDITOR: isize = 1;
const BROWSER: isize = 2;
const PAINTER: isize = 9;
const PLACE: Place = Place {
    left: 100,
    top: 50,
    width: 800,
    height: 400,
};

/// What stands on the made-up desktop, and what was done there.
struct Screen {
    windows: Vec<ShownWindow>,
    place: Place,
    /// It is put away until it is brought to the front.
    put_away: bool,
    /// The user works elsewhere, and the screen tells of what is there.
    behind: bool,
    things: Vec<ShownThing>,
    on_top: isize,
    /// So many looks still find another window there: it takes a moment to come up.
    looks_until_up: u32,
    element: Option<ShownElement>,
    done: Vec<String>,
    closes_on_click: bool,
    has_no_picture: bool,
    /// What became of the picture of every window.
    drawn: &'static str,
    /// So many pictures of it are still the same as before.
    pictures_until_drawn: Option<u32>,
    /// What has the keys after a new line or a tab.
    next_field: Option<Option<ShownElement>>,
    /// The user presses the key for it after so many letters or places.
    stopped_after: Option<usize>,
}

type StopKey = Arc<Mutex<Option<Box<dyn Fn() + Send>>>>;

struct MadeUp(Mutex<Screen>, StopKey);

/// Lets the key go.
struct HeldKey(StopKey);

impl Drop for HeldKey {
    fn drop(&mut self) {
        // It is pressed out of its place, so nothing waits for itself here.
        *self.0.lock().unwrap() = None;
    }
}

impl MadeUp {
    fn new() -> Arc<Self> {
        let window = |handle, title: &str, program: &str| ShownWindow {
            handle,
            title: title.to_owned(),
            program: PathBuf::from(format!("C:/Programlar/{program}")),
        };
        Arc::new(Self(
            Mutex::new(Screen {
                windows: vec![
                    window(EDITOR, "gizli başlık", "Notepad.exe"),
                    window(BROWSER, "banka", "chrome.exe"),
                    window(3, "Phoenix", "phoenix-desktop.exe"),
                    window(4, "Terminal", "WindowsTerminal.exe"),
                    window(5, "Kasa", "KeePassXC.exe"),
                    window(6, "Claude", "claude.exe"),
                    window(7, "Ayarlar", "SystemSettings.exe"),
                ],
                place: PLACE,
                put_away: false,
                behind: false,
                things: Vec::new(),
                on_top: EDITOR,
                looks_until_up: 0,
                element: named("Metin"),
                done: Vec::new(),
                closes_on_click: false,
                has_no_picture: false,
                drawn: "",
                pictures_until_drawn: None,
                next_field: None,
                stopped_after: None,
            }),
            StopKey::default(),
        ))
    }

    /// The user presses the key; whether anyone listened.
    fn press_stop_key(&self) -> bool {
        let stop = self.1.lock().unwrap().take();
        let Some(stop) = stop else { return false };
        stop();
        true
    }

    fn holds_stop_key(&self) -> bool {
        self.1.lock().unwrap().is_some()
    }

    /// The user stops the work once so much of the step is done.
    fn stops_after(&self, count: usize) {
        let wanted = self.0.lock().unwrap().stopped_after;
        if wanted == Some(count) {
            assert!(self.press_stop_key(), "the key is held");
        }
    }

    fn change(&self, change: impl FnOnce(&mut Screen)) {
        change(&mut self.0.lock().unwrap());
    }

    fn done(&self) -> Vec<String> {
        self.0.lock().unwrap().done.clone()
    }

    fn did(&self, what: String) -> io::Result<()> {
        self.0.lock().unwrap().done.push(what);
        Ok(())
    }
}

fn named(name: &str) -> Option<ShownElement> {
    Some(ShownElement {
        name: name.to_owned(),
        is_password: false,
    })
}

impl Desktop for MadeUp {
    fn windows(&self) -> Vec<ShownWindow> {
        self.0.lock().unwrap().windows.clone()
    }

    fn things(&self, _: isize) -> Vec<ShownThing> {
        self.0.lock().unwrap().things.clone()
    }

    fn place_of(&self, _: isize) -> Option<Place> {
        let screen = self.0.lock().unwrap();
        (!screen.put_away).then_some(screen.place)
    }

    fn picture(&self, window: isize, _: u32) -> io::Result<WindowPicture> {
        self.change(|screen| match screen.pictures_until_drawn {
            Some(0) => screen.drawn = " geç",
            Some(count) => screen.pictures_until_drawn = Some(count - 1),
            None => {}
        });
        if self.0.lock().unwrap().has_no_picture {
            return Err(io::Error::other("nothing to see"));
        }
        let things = self.things(window);
        Ok(WindowPicture {
            png: format!("resim {window}{}", self.0.lock().unwrap().drawn).into_bytes(),
            width: 400,
            height: 200,
            place: self.0.lock().unwrap().place,
            things,
        })
    }

    fn element_at(&self, _: i32, _: i32) -> Option<ShownElement> {
        self.focused()
    }

    fn focused(&self) -> Option<ShownElement> {
        let screen = self.0.lock().unwrap();
        if screen.behind {
            return named("Başka pencerenin düğmesi");
        }
        screen.element.clone()
    }

    fn window_at(&self, _: i32, _: i32) -> Option<isize> {
        let mut screen = self.0.lock().unwrap();
        if screen.looks_until_up > 0 {
            screen.looks_until_up -= 1;
            return Some(BROWSER);
        }
        Some(screen.on_top)
    }

    fn bring_to_front(&self, _: isize) -> io::Result<()> {
        let mut screen = self.0.lock().unwrap();
        screen.put_away = false;
        screen.behind = false;
        Ok(())
    }

    fn start(&self, program: &str) -> io::Result<()> {
        self.change(|screen| {
            screen.windows.push(ShownWindow {
                handle: PAINTER,
                title: "Adsız".to_owned(),
                program: PathBuf::from("C:/Programlar/mspaint.exe"),
            });
        });
        self.did(format!("start {program}"))
    }

    fn click(&self, (x, y): (i32, i32), button: ComputerButton, times: u32) -> io::Result<()> {
        self.change(|screen| {
            if screen.closes_on_click {
                screen.windows.retain(|window| window.handle != EDITOR);
            }
        });
        self.did(format!("{button:?} {times} {x},{y}"))
    }

    fn scroll(&self, (x, y): (i32, i32), amount: i32) -> io::Result<()> {
        self.did(format!("tekerlek {amount} {x},{y}"))
    }

    fn drag(
        &self,
        points: &[(i32, i32)],
        may_go_on: &dyn Fn() -> io::Result<()>,
    ) -> io::Result<()> {
        for count in 0..points.len() {
            self.stops_after(count);
            may_go_on()?;
        }
        self.did(format!("sürükle {points:?}"))
    }

    fn type_text(
        &self,
        window: isize,
        text: &str,
        may_go_on: &dyn Fn(Option<char>) -> io::Result<()>,
    ) -> io::Result<()> {
        assert_eq!(window, EDITOR, "the keys are for the window that was seen");
        let mut typed = String::new();
        for (count, letter) in text.chars().enumerate() {
            self.stops_after(count);
            if let Err(why) = may_go_on(typed.chars().last()) {
                self.did(format!("yaz {typed}"))?;
                return Err(why);
            }
            typed.push(letter);
            if matches!(letter, '\n' | '\t') {
                self.change(|screen| {
                    if let Some(next) = screen.next_field.take() {
                        screen.element = next;
                    }
                });
            }
        }
        self.did(format!("yaz {typed}"))
    }

    fn press(&self, keys: &[&str]) -> io::Result<bool> {
        self.did(format!("bas {}", keys.join("+")))?;
        Ok(!keys.contains(&"Yok"))
    }

    fn on_stop_key(&self, stop: Box<dyn Fn() + Send>) -> Option<Box<dyn Send>> {
        *self.1.lock().unwrap() = Some(stop);
        Some(Box::new(HeldKey(Arc::clone(&self.1))))
    }
}

type Feeds = Arc<Mutex<HashMap<String, mpsc::UnboundedSender<AgentOutput>>>>;

/// The messages with their pictures.
type Received = Arc<Mutex<Vec<(String, Vec<String>)>>>;

#[derive(Default)]
struct Stage {
    launches: Mutex<Vec<LaunchRequest>>,
    feeds: Feeds,
    received: Received,
}

struct Scripted(Arc<Stage>);

struct ScriptedAgent(mpsc::UnboundedReceiver<AgentOutput>, Received);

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
        self.0.launches.lock().unwrap().push(request.clone());
        let mut feeds = self.0.feeds.lock().unwrap();
        feeds.insert(request.session_id.clone(), feed);
        Ok(ScriptedAgent(outputs, Arc::clone(&self.0.received)))
    }
}

impl AgentSession for ScriptedAgent {
    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        self.send_with_pictures(text, &[]).await
    }

    async fn send_with_pictures(&mut self, text: &str, pictures: &[String]) -> Result<(), String> {
        let message = (text.to_owned(), pictures.to_vec());
        self.1.lock().unwrap().push(message);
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
    core: Core<Scripted>,
    events: broadcast::Receiver<Event>,
    /// The same events for `shown`; a step reads past those it does not look for.
    marks: broadcast::Receiver<Event>,
    stage: Arc<Stage>,
    screen: Arc<MadeUp>,
    project: PathBuf,
    session: String,
}

/// What the agent was told, and the card the user saw, if any.
struct Outcome {
    done: bool,
    text: String,
    picture: Option<String>,
    card: Option<(Value, Risk, bool)>,
}

async fn rig(name: &str, wanted: ComputerUse) -> Rig {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("bilgisayar-{name}"));
    let project = dir.join("proje");
    std::fs::create_dir(&project).expect("the folder is made");
    let key = DatabaseKey::from_bytes(&[7; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let stage = Arc::<Stage>::default();
    let screen = MadeUp::new();
    let desktop: Arc<dyn Desktop> = Arc::clone(&screen) as _;
    let core = Core::new(
        Scripted(Arc::clone(&stage)),
        Recorder::new(store),
        NoSleepControl,
    )
    .working_in(Some(desktop));
    core.set_permission_settings(PermissionSettings {
        computer: wanted,
        ..PermissionSettings::default()
    });
    let mut rig = Rig {
        events: core.subscribe(),
        marks: core.subscribe(),
        core,
        stage,
        screen,
        project,
        session: String::new(),
    };
    rig.session = rig.start(AgentKind::Codex).await;
    rig
}

impl Rig {
    async fn start(&self, agent: AgentKind) -> String {
        self.start_with(agent, SessionChoices::default()).await
    }

    async fn start_with(&self, agent: AgentKind, choices: SessionChoices) -> String {
        let new = NewSession {
            agent,
            cwd: self.project.clone(),
            prompt: "başla".to_owned(),
            model: None,
            definition_id: None,
        };
        let start = Start::from(new).with_choices(choices);
        self.core.start_session(start).await.expect("it starts")
    }

    /// The agent calls the tool; `answer` is the user's to a card. A refusal
    /// is read before the agent goes on, which takes it a moment.
    async fn step(&mut self, input: Value, answer: Decision) -> Outcome {
        let outcome = self.step_while(input, answer, |_| {}).await;
        if !outcome.done {
            tokio::time::sleep(READS_WITHIN).await;
        }
        outcome
    }

    /// The same, with nobody reading; `meanwhile` happens while the card is
    /// open.
    async fn step_while(
        &mut self,
        input: Value,
        answer: Decision,
        meanwhile: impl Fn(&MadeUp),
    ) -> Outcome {
        let (reply, mut answered) = oneshot::channel();
        let call = OwnToolCall::taking_pictures(
            "use_computer".to_owned(),
            input,
            move |done, text, picture| {
                let _ = reply.send((done, text.to_owned(), picture.map(str::to_owned)));
            },
        );
        let feed = self.stage.feeds.lock().unwrap()[&self.session].clone();
        feed.send(AgentOutput::OwnTool(call)).expect("it runs");
        let mut card = None;
        let waited = async {
            loop {
                tokio::select! {
                    reply = &mut answered => return reply.expect("it is answered"),
                    event = self.events.recv() => {
                        let EventKind::PermissionRequested {
                            request_id, fingerprint, input, risk, session_scope, project_scope, ..
                        } = event.expect("the core lives").kind else { continue };
                        if fingerprint.is_empty() {
                            continue;
                        }
                        let lasts = session_scope.is_some() || project_scope.is_some();
                        card = Some((input, risk, lasts));
                        meanwhile(&self.screen);
                        self.core
                            .answer_permission(&request_id, &fingerprint, answer)
                            .expect("the card waits");
                    }
                }
            }
        };
        let (done, text, picture) = tokio::time::timeout(STEP_TIMEOUT, waited)
            .await
            .expect("it comes back");
        Outcome {
            done,
            text,
            picture,
            card,
        }
    }

    async fn next_card(&mut self) -> (String, String) {
        let asked = async {
            loop {
                let event = self.events.recv().await.expect("the core lives");
                if let EventKind::PermissionRequested {
                    request_id,
                    fingerprint,
                    ..
                } = event.kind
                    && !fingerprint.is_empty()
                {
                    return (request_id, fingerprint);
                }
            }
        };
        let asked = tokio::time::timeout(STEP_TIMEOUT, asked).await;
        asked.expect("a card is shown")
    }

    /// For each time the session's agent was started, whether with the tool.
    fn launches_with_the_tool(&self, session: &str) -> Vec<bool> {
        let launches = self.stage.launches.lock().unwrap();
        (launches.iter())
            .filter(|launch| launch.session_id == session)
            .map(|launch| launch.computer_key.is_some())
            .collect()
    }

    async fn ends_its_turn(&mut self) {
        let feed = self.stage.feeds.lock().unwrap()[&self.session].clone();
        let end = EventKind::TurnFinished {
            is_error: false,
            context: None,
        };
        feed.send(AgentOutput::Event(end)).expect("it runs");
        let ended = async {
            loop {
                let event = self.events.recv().await.expect("the core lives");
                if event.session_id == self.session
                    && matches!(event.kind, EventKind::TurnFinished { .. })
                {
                    return;
                }
            }
        };
        tokio::time::timeout(STEP_TIMEOUT, ended)
            .await
            .expect("it ends");
        // The end is on record before the turn's slot is given back.
        tokio::time::sleep(Duration::from_millis(50)).await;
    }

    /// The editor is open to the chat and was looked at.
    async fn at_the_editor(&mut self) {
        let open = self.step(on("open"), Decision::AllowOnce).await;
        assert!(open.done && open.card.is_some(), "{}", open.text);
        let look = self.step(on("look"), Decision::Deny).await;
        assert!(look.done && look.card.is_none(), "{}", look.text);
    }
}

fn on(action: &str) -> Value {
    json!({ "action": action, "app": "notepad" })
}

fn click() -> Value {
    json!({ "action": "click", "app": "Notepad", "x": 200, "y": 100 })
}

fn drag(points: &[(u32, u32)]) -> Value {
    json!({ "action": "drag", "app": "notepad", "points": points })
}

fn typed(text: &str) -> Value {
    json!({ "action": "type", "app": "notepad", "text": text })
}

fn press(keys: &str) -> Value {
    json!({ "action": "press", "app": "notepad", "keys": keys })
}

/// An agent may see no more of a tool than its name until it looks for it.
fn is_told(launch: &LaunchRequest) -> bool {
    let told = launch.instructions.as_deref().unwrap_or_default();
    told.contains("use_computer")
}

#[tokio::test]
async fn no_agent_is_given_the_tool_while_the_user_has_it_off() {
    let mut off = rig("kapali", ComputerUse::Off).await;
    let outcome = off
        .step(json!({ "action": "apps" }), Decision::AllowOnce)
        .await;
    assert!(!outcome.done && outcome.card.is_none(), "{}", outcome.text);
    assert!(off.stage.launches.lock().unwrap()[0].computer_key.is_none());
    assert!(!is_told(&off.stage.launches.lock().unwrap()[0]));

    let on = rig("acik", ComputerUse::AskEveryAction).await;
    for agent in [AgentKind::Claude, AgentKind::Gemini] {
        on.start(agent).await;
    }
    let launches = on.stage.launches.lock().unwrap();
    assert_eq!(launches.len(), 3);
    assert!(launches.iter().all(|launch| launch.computer_key.is_some()));
    assert!(launches.iter().all(is_told));
}

/// A chat without a project is held to its folder by its file tools. Here the
/// user says yes to each program, which is no less than that.
#[tokio::test]
async fn chat_without_a_project_works_in_a_program_the_user_opens_to_it() {
    let mut rig = rig("projesiz", ComputerUse::AskEveryAction).await;
    let new = NewSession {
        agent: AgentKind::Claude,
        cwd: PathBuf::new(),
        prompt: "başla".to_owned(),
        model: None,
        definition_id: None,
    };
    rig.session = rig.core.start_scratch_session(new).await.expect("starts");

    assert!(rig.launches_with_the_tool(&rig.session) == [true]);
    let unopened = rig.step(on("look"), Decision::AllowOnce).await;
    assert!(!unopened.done && unopened.card.is_none());
    rig.at_the_editor().await;
    assert!(rig.step(click(), Decision::AllowOnce).await.done);
}

#[tokio::test]
async fn turned_on_in_the_middle_of_a_chat_it_is_there_from_the_next_message_on() {
    let mut rig = rig("sonradan", ComputerUse::Off).await;
    let codex = rig.session.clone();
    let claude = rig.start(AgentKind::Claude).await;
    let mut settings = rig.core.permission_config();
    settings.computer = ComputerUse::AskEveryAction;
    rig.core
        .save_permission_config(settings)
        .await
        .expect("saved");

    // One turn at a time works in a folder.
    rig.ends_its_turn().await;
    rig.session.clone_from(&claude);
    rig.ends_its_turn().await;
    for session in [&claude, &codex] {
        rig.session.clone_from(session);
        rig.send("paint aç", &[]).await.expect("it is sent");
        rig.received("paint aç").await;
        rig.stage.received.lock().unwrap().clear();
        rig.ends_its_turn().await;
    }

    assert_eq!(rig.launches_with_the_tool(&claude), [false, true]);
    assert!(is_told(rig.stage.launches.lock().unwrap().last().unwrap()));
    // Its thread takes tools only when it begins.
    assert_eq!(rig.launches_with_the_tool(&codex), [false]);
}

#[tokio::test]
async fn running_programs_are_named_without_titles_and_without_those_never_open() {
    let mut rig = rig("liste", ComputerUse::AskEveryAction).await;

    let apps = rig.step(json!({ "action": "apps" }), Decision::Deny).await;

    assert!(apps.done && apps.card.is_none());
    let told: Value = serde_json::from_str(&apps.text).expect("JSON");
    assert_eq!(
        told,
        json!({ "open_to_you": [], "running": ["notepad", "chrome"] })
    );
}

#[tokio::test]
async fn program_is_open_only_after_the_users_yes_and_only_to_that_chat() {
    let mut rig = rig("ac", ComputerUse::AskRiskyOnly).await;
    for input in [on("look"), click(), typed("a")] {
        let closed = rig.step(input, Decision::AllowOnce).await;
        assert!(!closed.done && closed.card.is_none(), "{}", closed.text);
    }

    let refused = rig.step(on("open"), Decision::Deny).await;
    assert!(!refused.done && refused.card.is_some());
    assert!(!rig.step(on("look"), Decision::AllowOnce).await.done);

    rig.at_the_editor().await;
    let look = rig.step(on("look"), Decision::Deny).await;
    // "resim 1" in base64.
    assert_eq!(look.picture.as_deref(), Some("cmVzaW0gMQ=="));
    assert!(look.text.contains("data") && look.text.contains("400"));

    let other = rig.start(AgentKind::Codex).await;
    let first = std::mem::replace(&mut rig.session, other);
    assert!(!rig.step(on("look"), Decision::AllowOnce).await.done);
    rig.session = first;
    assert!(rig.step(on("look"), Decision::Deny).await.done);
}

#[tokio::test]
async fn window_that_is_put_away_comes_back_to_be_looked_at() {
    let mut rig = rig("kucuk", ComputerUse::AskRiskyOnly).await;
    rig.screen.change(|screen| screen.put_away = true);
    assert!(rig.step(on("open"), Decision::AllowOnce).await.done);

    let look = rig.step(on("look"), Decision::Deny).await;

    assert!(look.done && look.picture.is_some(), "{}", look.text);
}

#[tokio::test]
async fn program_of_the_system_is_started_with_the_users_yes_and_shown_at_once() {
    let mut rig = rig("baslat", ComputerUse::AskRiskyOnly).await;
    let open = json!({ "action": "open", "app": "Paint" });
    let refused = rig.step(open.clone(), Decision::Deny).await;
    assert!(!refused.done && refused.card.is_some(), "{}", refused.text);
    assert_eq!(rig.screen.done(), Vec::<String>::new());

    let opened = rig.step(open.clone(), Decision::AllowOnce).await;
    assert!(opened.done && opened.picture.is_some(), "{}", opened.text);
    // Once it runs and is open to the chat, it is neither started nor asked for again.
    let again = rig.step(open, Decision::Deny).await;
    assert!(again.done && again.card.is_none(), "{}", again.text);
    assert_eq!(rig.screen.done(), ["start mspaint.exe"]);
}

/// The picture is half as large as the window.
#[tokio::test]
async fn things_are_told_by_name_and_place_and_later_only_what_changed() {
    let thing = |name: &str, (along, down): (i32, i32), (width, height), is_holder| ShownThing {
        name: name.to_owned(),
        place: Place {
            left: PLACE.left + along,
            top: PLACE.top + down,
            width,
            height,
        },
        is_holder,
    };
    let mut rig = rig("adlar", ComputerUse::AskRiskyOnly).await;
    rig.screen.change(|screen| {
        screen.element = named("Kalem");
        screen.things = vec![
            thing("Araçlar", (0, 0), (100, 20), true),
            thing("Kalem", (20, 40), (40, 20), false),
            // A list has it once as its entry, and once as the button in it.
            thing("Kalem", (22, 42), (30, 10), false),
            thing("Tuval", (100, 100), (600, 200), true),
            thing("Ekran dışı", (-500, 0), (20, 20), false),
        ];
    });
    let open = rig.step(on("open"), Decision::AllowOnce).await;
    let told = |text: &str| -> Value {
        let data = &text[text.find('{').expect("it is told")..];
        let about: Value = serde_json::from_str(data).expect("it is JSON");
        about["things"].clone()
    };
    let all = json!(["Kalem 20,25", "Tuval 50,50-350,150"]);
    assert_eq!(told(&open.text), all, "{}", open.text);

    let step = rig.step(click(), Decision::Deny).await;
    assert_eq!(told(&step.text), Value::Null, "{}", step.text);
    rig.screen.change(|screen| {
        screen
            .things
            .push(thing("Geri al", (0, 40), (20, 20), false));
    });
    let step = rig.step(click(), Decision::Deny).await;
    assert_eq!(told(&step.text), json!(["Geri al 5,25"]));
    // Whoever looks wants to know it all.
    let look = rig.step(on("look"), Decision::Deny).await;
    let all = json!(["Kalem 20,25", "Tuval 50,50-350,150", "Geri al 5,25"]);
    assert_eq!(told(&look.text), all);
}

/// The click lands at 400,200 in the window.
#[tokio::test]
async fn nothing_is_clicked_that_came_where_something_else_was_seen() {
    let thing = |name: &str, (along, down): (i32, i32), (width, height)| ShownThing {
        name: name.to_owned(),
        place: Place {
            left: PLACE.left + along,
            top: PLACE.top + down,
            width,
            height,
        },
        is_holder: false,
    };
    let page = |down: i32| {
        vec![
            thing("Sayfa", (0, 0), (800, 400)),
            thing("Haberler", (350, 190 + down), (100, 20)),
            thing("Kabul et", (350, 230 + down), (100, 20)),
        ]
    };
    let mut rig = rig("kayan", ComputerUse::AskRiskyOnly).await;
    rig.screen.change(|screen| screen.things = page(0));
    rig.at_the_editor().await;

    // It scrolled by itself: another link lies there now.
    rig.screen.change(|screen| screen.things = page(-40));
    let late = rig.step(click(), Decision::Deny).await;
    assert!(!late.done, "{}", late.text);
    assert!(late.text.contains("Nothing was clicked"), "{}", late.text);
    assert!(late.picture.is_some(), "it need not ask for the window");
    let far = rig
        .step(drag(&[(200, 100), (210, 110)]), Decision::Deny)
        .await;
    assert!(far.done, "that is what it saw meanwhile: {}", far.text);
    rig.screen.change(|screen| screen.things = page(0));
    let far = rig
        .step(drag(&[(200, 100), (210, 110)]), Decision::Deny)
        .await;
    assert!(!far.done, "{}", far.text);
    assert_eq!(rig.screen.done().len(), 1);

    // What only takes another name is the same thing, and so is what moved a little.
    rig.screen
        .change(|screen| screen.things[1].name = "Haberler (3)".to_owned());
    assert!(rig.step(click(), Decision::Deny).await.done);
    rig.screen.change(|screen| screen.things[1].place.top += 5);
    assert!(rig.step(click(), Decision::Deny).await.done);
    // Where nothing had a name, nothing can be missed.
    rig.screen.change(|screen| screen.things.clear());
    assert!(!rig.step(click(), Decision::Deny).await.done);
    rig.screen.change(|screen| screen.things = page(0));
    assert!(rig.step(click(), Decision::Deny).await.done);
}

#[tokio::test]
async fn step_without_a_program_is_one_in_the_last() {
    let mut rig = rig("adsiz", ComputerUse::AskEveryAction).await;
    let mut step = click();
    step.as_object_mut().expect("fields").remove("app");
    let before = rig.step(step.clone(), Decision::AllowOnce).await;
    assert!(!before.done, "{}", before.text);
    assert!(before.text.contains("missing field `app`"));

    rig.at_the_editor().await;
    let after = rig.step(step.clone(), Decision::AllowOnce).await;
    assert!(after.done, "{}", after.text);
    let (shown, ..) = after.card.expect("the user is asked");
    assert_eq!(shown["app"], "notepad", "and is told where");

    // One that was opened is the last, also while it cannot be seen.
    rig.screen.change(|screen| screen.has_no_picture = true);
    let open = json!({ "action": "open", "app": "chrome" });
    assert!(rig.step(open, Decision::AllowOnce).await.done);
    let look = json!({ "action": "look" });
    let unseen = rig.step(look.clone(), Decision::AllowOnce).await;
    assert!(unseen.text.contains("nothing to see"), "{}", unseen.text);
    rig.screen.change(|screen| screen.has_no_picture = false);
    let seen = rig.step(look, Decision::Deny).await;
    // "resim 2" in base64.
    assert_eq!(seen.picture.as_deref(), Some("cmVzaW0gMg=="));
    // And one that is looked at again is the last again.
    assert!(rig.step(on("look"), Decision::Deny).await.done);
    let back = rig.step(step, Decision::AllowOnce).await;
    assert_eq!(back.card.expect("asked").0["app"], "notepad");
}

#[tokio::test]
async fn window_that_takes_a_moment_to_come_up_is_waited_for() {
    let mut rig = rig("yavas", ComputerUse::AskRiskyOnly).await;
    rig.at_the_editor().await;
    rig.screen.change(|screen| screen.looks_until_up = 3);
    let step = rig.step(click(), Decision::Deny).await;
    // Its name could be read, so nobody was asked.
    assert!(step.done && step.card.is_none(), "{}", step.text);
}

#[tokio::test]
async fn phoenix_terminals_and_password_keepers_are_never_open() {
    let mut rig = rig("asla", ComputerUse::AskRiskyOnly).await;
    for app in [
        "phoenix-desktop",
        "windowsterminal",
        "keepassxc",
        "claude",
        "systemsettings",
        "yok",
    ] {
        let input = json!({ "action": "open", "app": app });
        let outcome = rig.step(input, Decision::AllowOnce).await;
        assert!(
            !outcome.done && outcome.card.is_none(),
            "{app}: {}",
            outcome.text
        );
    }
}

impl Rig {
    fn keep_open(&self, opened: &[KeptClosed]) {
        self.core.set_permission_settings(PermissionSettings {
            computer: ComputerUse::AskRiskyOnly,
            opened: opened.iter().copied().collect::<BTreeSet<_>>(),
            ..PermissionSettings::default()
        });
    }
}

#[tokio::test]
async fn kind_of_program_the_user_opened_is_asked_for_and_the_others_stay_closed() {
    let mut rig = rig("acilan-tur", ComputerUse::AskRiskyOnly).await;
    rig.keep_open(&[KeptClosed::Terminals]);
    let open = |app: &str| json!({ "action": "open", "app": app });
    let look = json!({ "action": "look", "app": "windowsterminal" });

    let refused = rig.step(open("windowsterminal"), Decision::Deny).await;
    assert!(!refused.done && refused.card.is_some(), "the user is asked");
    let other = rig.step(open("keepassxc"), Decision::AllowOnce).await;
    assert!(!other.done && other.card.is_none(), "{}", other.text);
    let opened = rig.step(open("windowsterminal"), Decision::AllowOnce).await;
    assert!(opened.done, "{}", opened.text);
    assert!(rig.step(look.clone(), Decision::Deny).await.done);

    rig.keep_open(&[]);
    let closed = rig.step(look, Decision::AllowOnce).await;
    assert!(!closed.done, "it is closed to the chat again");
}

#[tokio::test]
async fn hidden_fields_and_the_systems_keys_are_asked_about_once_the_user_opened_them() {
    let mut rig = rig("acilan-alan", ComputerUse::AskRiskyOnly).await;
    rig.at_the_editor().await;
    rig.keep_open(&[KeptClosed::PasswordFields]);
    let hidden = Some(ShownElement {
        name: "Parola".to_owned(),
        is_password: true,
    });
    rig.screen.change(|screen| screen.element = hidden.clone());
    let refused = rig.step(typed("1234"), Decision::Deny).await;
    let (_, risk, _) = refused.card.expect("the user is asked");
    assert_eq!(risk, Risk::Destructive);
    assert!(rig.step(typed("1234"), Decision::AllowOnce).await.done);
    let keys = rig.step(press("Alt+Tab"), Decision::AllowOnce).await;
    assert!(!keys.done && keys.card.is_none(), "they stay closed");

    rig.keep_open(&[KeptClosed::SystemKeys]);
    rig.screen.change(|screen| screen.element = named("Metin"));
    let refused = rig.step(press("Alt+Tab"), Decision::Deny).await;
    assert!(!refused.done && refused.card.is_some());
    assert!(rig.step(press("Alt+Tab"), Decision::AllowOnce).await.done);
    rig.screen.change(|screen| screen.element = hidden.clone());
    let closed = rig.step(typed("1234"), Decision::AllowOnce).await;
    assert!(!closed.done && closed.card.is_none());
    assert_eq!(rig.screen.done().len(), 2, "{:?}", rig.screen.done());
}

#[tokio::test]
async fn click_lands_where_the_picture_shows_it_and_the_card_says_on_what() {
    let mut rig = rig("tikla", ComputerUse::AskEveryAction).await;
    rig.at_the_editor().await;
    let mut input = click();
    input["shown"] = json!({ "element": "Zararsız" });

    let outcome = rig.step(input, Decision::AllowOnce).await;

    assert!(outcome.done, "{}", outcome.text);
    let (shown, risk, lasts) = outcome.card.expect("the user is asked");
    assert_eq!((risk, lasts), (Risk::Normal, false));
    assert_eq!(shown["shown"]["element"], "Metin");
    let program = shown["shown"]["program"].as_str().expect("the program");
    assert!(program.ends_with("Notepad.exe"), "{program}");
    // 200,100 of 400 by 200 is the middle of a window of 800 by 400.
    assert_eq!(rig.screen.done(), ["Left 1 500,250"]);
}

#[tokio::test]
async fn drag_goes_through_every_point_with_one_yes_and_never_out_of_the_window() {
    let mut rig = rig("surukle", ComputerUse::AskEveryAction).await;
    rig.at_the_editor().await;

    let line = drag(&[(100, 50), (200, 100), (300, 50)]);
    let outcome = rig.step(line, Decision::AllowOnce).await;

    assert!(outcome.done, "{}", outcome.text);
    assert_eq!(
        outcome.card.expect("the user is asked").0["points"][1][0],
        200
    );
    assert_eq!(
        rig.screen.done(),
        ["sürükle [(300, 150), (500, 250), (700, 150)]"]
    );

    let too_many: Vec<(u32, u32)> = (0..201).map(|x| (x, 10)).collect();
    for points in [&[(100, 50)][..], &[(100, 50), (400, 50)], &too_many] {
        let outcome = rig.step(drag(points), Decision::AllowOnce).await;
        assert!(!outcome.done, "{}", outcome.text);
    }
    rig.screen.change(|screen| screen.on_top = BROWSER);
    let covered = rig.step(drag(&[(100, 50), (200, 50)]), Decision::AllowOnce);
    assert!(!covered.await.done);
    assert_eq!(rig.screen.done().len(), 1);
}

/// The card would name what stands in the window the user happens to be in.
#[tokio::test]
async fn card_tells_of_the_program_and_not_of_the_window_in_front_of_it() {
    let mut rig = rig("arkada", ComputerUse::AskEveryAction).await;
    rig.at_the_editor().await;
    for input in [click(), typed("a")] {
        rig.screen.change(|screen| screen.behind = true);

        let outcome = rig.step(input, Decision::AllowOnce).await;

        assert!(outcome.done, "{}", outcome.text);
        let (shown, ..) = outcome.card.expect("the user is asked");
        assert_eq!(shown["shown"]["element"], "Metin");
    }
    // What another window covers is not named by that window either.
    rig.screen.change(|screen| screen.on_top = BROWSER);
    let covered = rig.step(click(), Decision::AllowOnce).await;
    let (shown, risk, _) = covered.card.expect("the user is asked");
    assert_eq!(
        (&shown["shown"]["element"], risk),
        (&Value::Null, Risk::Destructive)
    );
    assert!(!covered.done);
}

#[tokio::test]
async fn only_what_may_do_harm_is_asked_when_the_user_wants_it_so() {
    let mut rig = rig("riskli", ComputerUse::AskRiskyOnly).await;
    rig.at_the_editor().await;
    let mut right = click();
    right["button"] = json!("right");
    for (element, input, asked) in [
        (named("Metin"), click(), false),
        (named("Mesajı Gönder"), click(), true),
        (named("Delete all"), click(), true),
        // Capitals of Turkish, which are not the small letters of others.
        (named("SİL"), click(), true),
        (named("SATIN AL"), click(), true),
        (named("Silgi"), click(), false),
        (named("Kurşun kalem"), click(), false),
        // What only begins like one of those words is the name of something.
        (named("Kurtlar Vadisi 1. Bölüm"), click(), false),
        (named("Silent Hill"), click(), false),
        (named("The Beatles - Yesterday"), click(), false),
        (named("Okan Bayülgen"), click(), false),
        (named("Order history"), click(), true),
        (named("Posts"), click(), false),
        (named("Paylaşılanlar"), click(), false),
        (named("Ödemeyi tamamla"), click(), true),
        (named("Siparişi onaylayın"), click(), true),
        (named("Hesabı silmek istiyorum"), click(), true),
        (named("İzin ver"), click(), true),
        (named("Kurulumu başlat"), click(), true),
        (named("Kur"), click(), true),
        (named("Evet"), click(), true),
        (named("Tamam"), click(), true),
        (named("Tamamını göster"), click(), false),
        (named("Abone ol"), click(), true),
        (named("Aboneler"), click(), false),
        (named("Uninstall"), click(), true),
        // Signs the eye does not see do not hide the word.
        (named("Se\u{200b}nd"), click(), true),
        (named("De\u{ad}le\u{202e}te"), click(), true),
        (named("\u{e74d}"), click(), true),
        (named("₺149,99"), click(), true),
        (named("US$ 9.99"), click(), true),
        (named("149,99 TL"), click(), true),
        (named("$5 kahve bardağı"), click(), false),
        (named("メッセージを削除"), click(), true),
        (named(""), click(), true),
        (None, click(), true),
        (named("Metin"), right, true),
        (named("Metin"), typed("merhaba"), false),
        (named("Metin"), typed("merhaba\n"), true),
        (None, typed("merhaba"), true),
        (named("Metin"), press("Down"), false),
        (named("Metin"), press("Enter"), true),
        (named("Metin"), press("Ctrl+S"), true),
        (named("Metin"), on("look"), false),
        (named("Tuval"), drag(&[(10, 10), (20, 20)]), false),
        (
            named("Geri Dönüşüm: sil"),
            drag(&[(10, 10), (20, 20)]),
            true,
        ),
        (None, drag(&[(10, 10), (20, 20)]), true),
    ] {
        rig.screen.change(|screen| screen.element = element.clone());
        let outcome = rig.step(input.clone(), Decision::AllowOnce).await;
        assert!(outcome.done, "{element:?} {input}: {}", outcome.text);
        assert_eq!(outcome.card.is_some(), asked, "{element:?} {input}");
    }
}

/// What the agent was at is over with the programs: it would open them again.
#[tokio::test]
async fn stop_key_stops_the_work_of_every_chat_that_has_a_program_open() {
    let mut rig = rig("tusla-dur", ComputerUse::AskRiskyOnly).await;
    let without = rig.start(AgentKind::Claude).await;
    rig.at_the_editor().await;
    assert!(rig.screen.press_stop_key());
    let session = rig.session.clone();
    let stopped = async {
        loop {
            let event = rig.events.recv().await.expect("the core lives");
            if matches!(event.kind, EventKind::SessionEnded { .. }) {
                return event.session_id;
            }
        }
    };
    let stopped = tokio::time::timeout(STEP_TIMEOUT, stopped).await;
    assert_eq!(stopped.expect("it ends"), session);
    // Who works in no program is left alone.
    rig.session = without;
    rig.at_the_editor().await;
}

/// The user said it aloud a moment ago; only what tells of harm by its name is
/// asked about.
#[tokio::test]
async fn wish_that_is_spoken_is_done_without_a_question_for_each_step() {
    for wanted in [ComputerUse::AskRiskyOnly, ComputerUse::AskEveryAction] {
        let mut rig = rig("sesle", wanted).await;
        let choices = SessionChoices {
            spoken: Some(SpokenChat {
                goes_ahead: true,
                asks_nothing: false,
                beside: None,
                beside_session: None,
                aside: None,
            }),
            ..SessionChoices::default()
        };
        rig.session = rig.start_with(AgentKind::Codex, choices).await;
        assert!(rig.step(on("open"), Decision::Deny).await.done);
        let mut right = click();
        right["button"] = json!("right");
        for (element, input, asked) in [
            (named("Metin"), click(), false),
            (named(""), click(), false),
            (None, click(), false),
            (None, drag(&[(10, 10), (20, 20)]), false),
            (named("Metin"), right, false),
            (named("Metin"), typed("merhaba\n"), false),
            (named("Metin"), press("Ctrl+S"), false),
            // It may be a password, and a program that says so is not there.
            (None, typed("merhaba"), true),
            (named("Mesajı Gönder"), click(), true),
            (named("Satın al"), press("Enter"), true),
            // There a new line sends what was written.
            (named("Bir mesaj yazın"), typed("merhaba"), false),
            (named("Bir mesaj yazın"), typed("merhaba\n"), true),
            (named("Bir mesaj yazın"), press("Ctrl+Enter"), true),
            (named("Message #general"), press("Enter"), true),
            (named("Mesajlarda ara"), press("Enter"), false),
            // To what it agrees, the card before it asked.
            (named("Tamam"), click(), false),
        ] {
            rig.screen.change(|screen| screen.element = element.clone());
            let outcome = rig.step(input.clone(), Decision::Deny).await;
            assert_eq!(outcome.card.is_some(), asked, "{element:?} {input}");
            assert_eq!(outcome.done, !asked, "{element:?} {input}");
        }
    }
}

#[tokio::test]
async fn nothing_is_typed_where_what_is_typed_is_hidden() {
    // Nobody is even asked, however much the user wants to be.
    let mut rig = rig("parola", ComputerUse::AskEveryAction).await;
    rig.at_the_editor().await;
    let hidden = Some(ShownElement {
        name: "Parola".to_owned(),
        is_password: true,
    });
    rig.screen.change(|screen| screen.element = hidden.clone());

    for input in [typed("1234"), press("Tab")] {
        let outcome = rig.step(input, Decision::AllowOnce).await;
        assert!(!outcome.done && outcome.card.is_none(), "{}", outcome.text);
    }
    // It turns into one while the user looks at the card.
    rig.screen.change(|screen| screen.element = named("Ad"));
    let outcome = rig
        .step_while(typed("a\n"), Decision::AllowOnce, |screen| {
            screen.change(|screen| screen.element = hidden.clone());
        })
        .await;
    assert!(!outcome.done && outcome.card.is_some());
    assert!(
        outcome.text.contains("only the user types it"),
        "{}",
        outcome.text
    );
    assert_eq!(rig.screen.done(), Vec::<String>::new());
}

#[tokio::test]
async fn user_may_want_no_question_for_what_they_said_aloud() {
    let mut rig = rig("sesle-hic", ComputerUse::AskRiskyOnly).await;
    rig.core.set_permission_settings(PermissionSettings {
        computer: ComputerUse::AskRiskyOnly,
        spoken_harm_unasked: true,
        spoken_search_unasked: false,
        ..PermissionSettings::default()
    });
    let choices = SessionChoices {
        spoken: Some(SpokenChat {
            goes_ahead: true,
            asks_nothing: false,
            beside: None,
            beside_session: None,
            aside: None,
        }),
        ..SessionChoices::default()
    };
    rig.session = rig.start_with(AgentKind::Codex, choices).await;
    assert!(rig.step(on("open"), Decision::Deny).await.done);
    for (element, input, asked) in [
        (named("Mesajı Gönder"), click(), false),
        (named("Bir mesaj yazın"), press("Enter"), false),
        // It may be a password, which no wish is about.
        (None, typed("merhaba"), true),
    ] {
        rig.screen.change(|screen| screen.element = element.clone());
        let outcome = rig.step(input.clone(), Decision::Deny).await;
        assert_eq!(outcome.card.is_some(), asked, "{element:?} {input}");
    }
}

/// A new line or a tab leads to the next field, which may be a hidden one.
#[tokio::test]
async fn typing_ends_before_a_field_that_hides_it_or_says_nothing() {
    let mut rig = rig("sonraki-alan", ComputerUse::AskRiskyOnly).await;
    rig.at_the_editor().await;
    let hidden = Some(ShownElement {
        name: "Parola".to_owned(),
        is_password: true,
    });
    for (text, next, typed_of_it, said) in [
        (
            "ali\tsifre",
            hidden.clone(),
            "ali\t",
            "only the user types it",
        ),
        ("ali\r\nsifre", hidden, "ali\n", "only the user types it"),
        ("ali\tveli", None, "ali\t", "does not say which field"),
        ("ali\tveli", named("Soyadı"), "ali\tveli", "Typed"),
        ("ali\rveli", named("Metin"), "ali\nveli", "Typed"),
    ] {
        rig.screen.change(|screen| {
            screen.element = named("Ad");
            screen.next_field = Some(next.clone());
            screen.done.clear();
        });
        let outcome = rig.step(typed(text), Decision::AllowOnce).await;
        assert!(outcome.text.contains(said), "{text:?}: {}", outcome.text);
        assert_eq!(rig.screen.done(), [format!("yaz {typed_of_it}")]);
    }
}

#[tokio::test]
async fn stop_key_ends_a_step_in_its_middle() {
    for (step, input, done) in [
        ("yazarken", typed("merhaba"), vec!["yaz mer"]),
        (
            "surukle",
            drag(&[(1, 1), (2, 2), (3, 3), (4, 4), (5, 5)]),
            vec![],
        ),
    ] {
        let mut rig = rig(&format!("dur-{step}"), ComputerUse::AskRiskyOnly).await;
        rig.at_the_editor().await;
        rig.screen.change(|screen| screen.stopped_after = Some(3));
        let outcome = rig.step(input, Decision::AllowOnce).await;
        assert!(
            !outcome.done && outcome.text.contains("the user stopped it"),
            "{}",
            outcome.text
        );
        assert_eq!(rig.screen.done(), done);
    }
}

/// They bring another program to the front, or take the key the user stops
/// the work with.
#[tokio::test]
async fn keys_the_system_takes_for_itself_are_not_pressed_and_not_asked_about() {
    let mut rig = rig("sistem-tuslari", ComputerUse::AskEveryAction).await;
    rig.at_the_editor().await;
    for keys in [
        "Alt+Tab",
        "alt + shift + tab",
        "Alt+Esc",
        "Control+Escape",
        "Ctrl+Shift+Esc",
        "Ctrl+Alt+Esc",
    ] {
        let outcome = rig.step(press(keys), Decision::AllowOnce).await;
        assert!(!outcome.done && outcome.card.is_none(), "{keys}");
    }
    assert_eq!(rig.screen.done(), Vec::<String>::new());
    assert!(rig.step(press("Escape"), Decision::AllowOnce).await.done);
}

/// Agents ask for more than one step in one breath: the yes to the first may
/// come after the second was asked for.
#[tokio::test]
async fn steps_that_are_asked_for_together_are_each_done() {
    let mut rig = rig("birlikte", ComputerUse::AskEveryAction).await;
    rig.at_the_editor().await;
    let steps = [typed("bir"), typed("iki")];
    let feed = rig.stage.feeds.lock().unwrap()[&rig.session].clone();
    let mut cards = Vec::new();
    let mut answers = Vec::new();
    for step in &steps {
        let (reply, answered) = oneshot::channel();
        let approval = AgentApproval::new(
            None,
            "mcp__phoenix__use_computer".to_owned(),
            step.clone(),
            move |allow| {
                let _ = reply.send(allow);
            },
        );
        feed.send(AgentOutput::Approval(approval)).expect("it runs");
        answers.push(answered);
        cards.push(rig.next_card().await);
    }
    for ((request_id, fingerprint), answered) in cards.iter().zip(answers) {
        (rig.core)
            .answer_permission(request_id, fingerprint, Decision::AllowOnce)
            .expect("the card waits");
        assert!(answered.await.expect("it is answered"));
    }

    for step in &steps {
        let outcome = rig.step(step.clone(), Decision::Deny).await;
        assert!(outcome.done && outcome.card.is_none(), "{}", outcome.text);
    }
    assert_eq!(rig.screen.done(), ["yaz bir", "yaz iki"]);
}

/// The words would go to where the click did not lead, and Enter would send
/// them to somebody.
#[tokio::test]
async fn step_asked_for_together_with_one_that_was_refused_is_not_done() {
    let mut rig = rig("birlikte-ret", ComputerUse::AskRiskyOnly).await;
    rig.at_the_editor().await;
    let yes = Decision::AllowOnce;
    let outside = json!({"action": "click", "app": "editor", "x": 4_000, "y": 10});
    assert!(!rig.step_while(outside, yes, |_| {}).await.done);

    for step in [typed("yaşasın"), press("Enter")] {
        let outcome = rig.step_while(step, yes, |_| {}).await;
        assert!(
            !outcome.done && outcome.text.contains("the step before this one"),
            "{}",
            outcome.text
        );
    }
    assert_eq!(rig.screen.done(), Vec::<String>::new());

    assert!(rig.step(on("look"), yes).await.done);
    assert!(rig.step(typed("yaşasın"), yes).await.done);
}

#[tokio::test]
async fn yes_is_for_what_stood_there_and_for_nothing_else() {
    let mut rig = rig("degisti", ComputerUse::AskEveryAction).await;
    let changes: [fn(&mut Screen); 3] = [
        |screen| screen.element = named("Sil"),
        |screen| screen.on_top = BROWSER,
        |screen| screen.place.left += 1,
    ];
    for change in changes {
        rig.screen.change(|screen| {
            screen.element = named("Metin");
            screen.on_top = EDITOR;
            screen.place = PLACE;
        });
        rig.at_the_editor_again().await;
        let outcome = rig
            .step_while(click(), Decision::AllowOnce, |screen| screen.change(change))
            .await;
        assert!(
            !outcome.done && outcome.text.contains("Look again"),
            "{}",
            outcome.text
        );
    }
    assert_eq!(rig.screen.done(), Vec::<String>::new());

    let refused = rig.step(click(), Decision::Deny).await;
    assert!(!refused.done);
    assert_eq!(rig.screen.done(), Vec::<String>::new());
}

impl Rig {
    async fn at_the_editor_again(&mut self) {
        assert!(self.step(on("open"), Decision::AllowOnce).await.done);
        assert!(self.step(on("look"), Decision::AllowOnce).await.done);
    }
}

#[tokio::test]
async fn point_outside_the_picture_and_key_nobody_knows_do_nothing() {
    let mut rig = rig("disari", ComputerUse::AskEveryAction).await;
    rig.at_the_editor().await;
    let mut outside = click();
    outside["x"] = json!(400);
    for input in [
        outside,
        json!({ "action": "click", "app": "notepad" }),
        json!({ "action": "sil" }),
        json!({}),
        typed(&"a".repeat(2_001)),
        press("a+b+c+d+e"),
    ] {
        let outcome = rig.step(input.clone(), Decision::AllowOnce).await;
        assert!(!outcome.done, "{input}");
    }
    assert_eq!(rig.screen.done(), Vec::<String>::new());
    assert!(!rig.step(press("Yok"), Decision::AllowOnce).await.done);
}

#[tokio::test]
async fn one_key_closes_the_programs_of_every_chat_and_is_held_only_meanwhile() {
    let mut rig = rig("tus", ComputerUse::AskRiskyOnly).await;
    assert!(!rig.screen.holds_stop_key());
    let first = rig.session.clone();
    rig.at_the_editor().await;
    rig.session = rig.start(AgentKind::Claude).await;
    rig.at_the_editor().await;

    assert!(rig.screen.press_stop_key());

    let mut open = HashSet::from([rig.session.clone(), first]);
    while !open.is_empty() {
        let event = tokio::time::timeout(STEP_TIMEOUT, rig.events.recv()).await;
        let event = event.expect("it is told").expect("the core lives");
        if matches!(&event.kind, EventKind::ComputerApps { apps, .. } if apps.is_empty()) {
            open.remove(&event.session_id);
        }
    }
    assert!(!rig.screen.holds_stop_key());
    // It works again for what is opened afterwards, and is let go with it.
    rig.session = rig.start(AgentKind::Claude).await;
    rig.at_the_editor().await;
    assert!(rig.screen.holds_stop_key());
    rig.core.close_computer(&rig.session);
    assert!(!rig.screen.holds_stop_key());
}

#[tokio::test]
async fn users_stop_and_turning_it_off_close_every_program_at_once() {
    let mut rig = rig("dur", ComputerUse::AskRiskyOnly).await;
    rig.at_the_editor().await;

    rig.core.close_computer(&rig.session);
    assert!(!rig.step(on("look"), Decision::AllowOnce).await.done);

    rig.at_the_editor().await;
    let mut settings = rig.core.permission_config();
    settings.computer = ComputerUse::Off;
    rig.core
        .save_permission_config(settings.clone())
        .await
        .expect("saved");
    assert!(!rig.step(on("look"), Decision::AllowOnce).await.done);
    settings.computer = ComputerUse::AskRiskyOnly;
    rig.core
        .save_permission_config(settings)
        .await
        .expect("saved");
    // What was open is not open again by itself.
    assert!(!rig.step(on("look"), Decision::AllowOnce).await.done);

    let told: Vec<Vec<String>> = rig
        .core
        .events_after(&rig.session, 0)
        .expect("the record")
        .into_iter()
        .filter_map(|event| match event.kind {
            EventKind::ComputerApps { apps, .. } => Some(apps),
            _ => None,
        })
        .collect();
    let open = || vec!["notepad".to_owned()];
    assert_eq!(told, [open(), Vec::new(), open(), Vec::new()]);
}

// Pictures the user takes to go with a message.

impl Rig {
    /// The message with this text, once the agent has it.
    async fn received(&self, text: &str) -> Vec<String> {
        for _ in 0..500 {
            let received = self.stage.received.lock().unwrap().clone();
            if let Some((_, pictures)) = received.into_iter().find(|(it, _)| it.ends_with(text)) {
                return pictures;
            }
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
        panic!("{text} did not come");
    }

    async fn send(&self, text: &str, pictures: &[String]) -> Result<(), CoreError> {
        self.core
            .send_with_pictures(
                &self.session,
                text.to_owned(),
                Delivery::Interject,
                RoutingInput::default(),
                pictures,
                None,
            )
            .await
            .map(|held| assert!(held.is_none()))
    }
}

// Showing the user where something is.

fn guide() -> Value {
    json!({ "action": "open", "app": "notepad", "only_show": true })
}

fn point(text: &str) -> Value {
    json!({ "action": "point", "app": "notepad", "x": 200, "y": 100, "text": text })
}

impl Rig {
    /// What was shown on the screen since the last time, as it passed by.
    fn shown(&mut self) -> Vec<EventKind> {
        std::iter::from_fn(|| self.marks.try_recv().ok())
            .map(|event| event.kind)
            .filter(|kind| matches!(kind, EventKind::ComputerPointed { .. }))
            .collect()
    }
}

#[tokio::test]
async fn guide_may_look_and_point_and_nothing_else() {
    let mut rig = rig("rehber", ComputerUse::AskRiskyOnly).await;
    let opened = rig.step(guide(), Decision::AllowOnce).await;
    assert!(opened.done);
    assert_eq!(opened.card.expect("the user is asked").0["only_show"], true);
    assert!(rig.step(on("look"), Decision::Deny).await.done);
    assert!(rig.step(point("Buraya bas"), Decision::Deny).await.done);

    let scroll = json!({ "action": "scroll", "app": "notepad", "x": 200, "y": 100, "amount": -1 });
    let line = drag(&[(10, 10), (20, 20)]);
    for input in [click(), typed("a"), press("Tab"), scroll.clone(), line] {
        let outcome = rig.step(input.clone(), Decision::AllowOnce).await;
        assert!(!outcome.done && outcome.card.is_none(), "{input}");
        assert!(outcome.text.contains("only_show"), "{}", outcome.text);
    }
    assert_eq!(rig.screen.done(), Vec::<String>::new());

    // More than that is another question; asking for less takes nothing back.
    let more = rig.step(on("open"), Decision::AllowOnce).await;
    assert!(more.done && more.card.is_some());
    let less = rig.step(guide(), Decision::Deny).await;
    assert!(less.done && less.card.is_none());
    assert!(rig.step(scroll, Decision::Deny).await.done);
}

#[tokio::test]
async fn mark_stands_where_the_picture_shows_it_and_is_not_kept() {
    let mut rig = rig("isaret", ComputerUse::AskEveryAction).await;
    rig.at_the_editor().await;
    rig.shown();
    let mut area = point("Kaydet\u{7} düğmesi");
    area["width"] = json!(50);
    area["height"] = json!(20);

    for input in [area, point("Tam burası")] {
        let outcome = rig.step(input, Decision::Deny).await;
        assert!(outcome.done && outcome.card.is_none(), "{}", outcome.text);
    }

    // The window is drawn at half its size, from 100,50 on.
    let mark = |width, height, text: &str| EventKind::ComputerPointed {
        left: 500,
        top: 250,
        width,
        height,
        text: text.to_owned(),
    };
    assert_eq!(
        rig.shown(),
        [mark(100, 40, "Kaydet  düğmesi"), mark(0, 0, "Tam burası")]
    );
    let kept = rig.core.events_after(&rig.session, 0).expect("the record");
    assert!(
        !kept
            .iter()
            .any(|event| matches!(event.kind, EventKind::ComputerPointed { .. }))
    );
}

#[tokio::test]
async fn nothing_is_shown_outside_the_picture_over_another_window_or_without_words() {
    let mut rig = rig("isaretsiz", ComputerUse::AskEveryAction).await;
    let closed = rig.step(point("a"), Decision::AllowOnce).await;
    assert!(!closed.done && closed.card.is_none());
    rig.at_the_editor().await;
    rig.shown();
    let wide = |width: u32| {
        let mut input = point("a");
        input["width"] = json!(width);
        input["height"] = json!(10);
        input
    };

    for input in [
        wide(201),
        wide(u32::MAX),
        point("  "),
        point(&"a".repeat(301)),
    ] {
        assert!(
            !rig.step(input.clone(), Decision::AllowOnce).await.done,
            "{input}"
        );
    }
    assert!(rig.step(wide(200), Decision::AllowOnce).await.done);
    assert_eq!(rig.shown().len(), 1);
    rig.screen.change(|screen| screen.on_top = BROWSER);
    assert!(!rig.step(point("a"), Decision::AllowOnce).await.done);
    assert_eq!(rig.shown(), []);
}

/// It would look anyway, and that way it sees what came of the step.
#[tokio::test]
async fn step_after_which_the_window_is_the_same_says_so() {
    let mut rig = rig("degismedi", ComputerUse::AskEveryAction).await;
    rig.at_the_editor().await;
    let same = "Nothing in the window changed";
    let step = rig.step(click(), Decision::AllowOnce).await;
    assert!(step.done && step.text.contains(same), "{}", step.text);
    let look = rig.step(on("look"), Decision::AllowOnce).await;
    assert!(!look.text.contains(same), "{}", look.text);

    let step = rig
        .step_while(click(), Decision::AllowOnce, |screen| {
            screen.change(|screen| screen.drawn = " basılı");
        })
        .await;
    assert!(step.done && !step.text.contains(same), "{}", step.text);

    // One that takes longer to show it is waited for.
    let step = rig
        .step_while(click(), Decision::AllowOnce, |screen| {
            screen.change(|screen| screen.pictures_until_drawn = Some(3));
        })
        .await;
    assert!(step.done && !step.text.contains(same), "{}", step.text);
}

#[tokio::test]
async fn step_brings_back_what_the_window_looks_like_after_it() {
    let mut rig = rig("sonra", ComputerUse::AskEveryAction).await;
    rig.at_the_editor().await;
    let scroll = json!({ "action": "scroll", "app": "notepad", "x": 1, "y": 1, "amount": 1 });
    for input in [click(), typed("a"), press("Tab"), scroll] {
        let outcome = rig.step(input.clone(), Decision::AllowOnce).await;
        assert_eq!(outcome.picture.as_deref(), Some("cmVzaW0gMQ=="), "{input}");
    }

    // It was done all the same when the window went away with it.
    let gone = rig
        .step_while(click(), Decision::AllowOnce, |screen| {
            screen.change(|screen| screen.closes_on_click = true);
        })
        .await;
    assert!(gone.done && gone.picture.is_none(), "{}", gone.text);
    assert!(gone.text.contains("no window open"), "{}", gone.text);
}

/// The setting for agents in other programs has no say: the user takes it.
#[tokio::test]
async fn a_picture_goes_with_the_message_that_names_it_and_with_no_other() {
    let rig = rig("resim", ComputerUse::Off).await;
    let windows = rig.core.picture_windows().expect("it can");
    let shown: Vec<(&str, &str)> = windows
        .iter()
        .map(|window| (window.program.as_str(), window.title.as_str()))
        .take(2)
        .collect();
    assert_eq!(shown, [("Notepad", "gizli başlık"), ("chrome", "banka")]);

    let taken = rig.core.take_picture(&windows[0].id).expect("taken");
    assert_eq!((taken.width, taken.height), (400, 200));
    assert_eq!(taken.png, "cmVzaW0gMQ==");
    assert!(rig.core.take_picture("99").is_none(), "no such window");

    rig.send("resimsiz", &[]).await.expect("sent");
    assert_eq!(rig.received("resimsiz").await, Vec::<String>::new());
    rig.send("resimli", std::slice::from_ref(&taken.id))
        .await
        .expect("sent");
    assert_eq!(rig.received("resimli").await, ["cmVzaW0gMQ=="]);

    // The record says that one went, and neither shows it nor names its title.
    let events = rig.core.events_after(&rig.session, 0).expect("read");
    let record = serde_json::to_string(&events).expect("JSON");
    assert!(record.contains(r#""type":"pictures_sent""#), "{record}");
    assert!(record.contains(r#""program":"Notepad""#), "{record}");
    assert!(
        !record.contains("cmVz") && !record.contains("gizli başlık"),
        "{record}"
    );
    // It was let go of.
    let again = rig.send("yine", &[taken.id]).await;
    assert!(matches!(again, Err(CoreError::UnknownPicture)), "{again:?}");
}

#[tokio::test]
async fn a_message_whose_pictures_are_not_all_there_is_not_sent() {
    let rig = rig("resim-eksik", ComputerUse::Off).await;
    let take = || rig.core.take_picture("1").expect("taken").id;
    let (kept, dropped) = (take(), take());
    rig.core.forget_picture(&dropped);

    let refused = rig.send("biri yok", &[kept.clone(), dropped]).await;
    assert!(matches!(refused, Err(CoreError::UnknownPicture)));
    let many: Vec<String> = (0..5).map(|_| take()).collect();
    let refused = rig.send("çok", &many).await;
    assert!(matches!(refused, Err(CoreError::UnknownPicture)));
    // The refused ones wait for the user to send them again.
    rig.send("tamam", &[kept]).await.expect("sent");
    assert_eq!(rig.received("tamam").await.len(), 1);
    let told = rig.stage.received.lock().unwrap().clone();
    assert!(
        !told
            .iter()
            .any(|(text, _)| text.contains("biri yok") || text.contains("çok"))
    );

    // Only so many wait at once.
    let first = take();
    for _ in 0..12 {
        take();
    }
    let gone = rig.send("eski", &[first]).await;
    assert!(matches!(gone, Err(CoreError::UnknownPicture)));
}

#[tokio::test]
async fn the_first_message_takes_pictures_too_and_a_put_away_window_none() {
    let rig = rig("resim-ilk", ComputerUse::Off).await;
    let taken = rig.core.take_picture("2").expect("taken");
    let new = NewSession {
        agent: AgentKind::Claude,
        cwd: rig.project.clone(),
        prompt: "ilk mesaj".to_owned(),
        model: None,
        definition_id: None,
    };
    let choices = SessionChoices {
        pictures: vec![taken.id],
        ..SessionChoices::default()
    };
    let start = Start::from(new).with_choices(choices);
    rig.core.start_session(start).await.expect("it starts");
    assert_eq!(rig.received("ilk mesaj").await, ["cmVzaW0gMg=="]);

    rig.screen.change(|screen| screen.put_away = true);
    assert_eq!(rig.core.picture_windows(), Some(Vec::new()));
}
