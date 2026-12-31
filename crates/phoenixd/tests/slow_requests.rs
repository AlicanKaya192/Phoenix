//! Looking at a large repository or at what the machine does can take
//! seconds. What the user decides meanwhile must not stand behind it.

use futures_util::{SinkExt, StreamExt};
use phoenix_protocol::{
    AgentKind, Decision, ErrorCode, Event, EventKind, McpRequest, OutsideHours, Request,
    RequestEnvelope, ResponseBody, RoutineDraft, RoutineRequest, RoutineSchedule, RpcError,
    SUB_PROTOCOL, ServerMessage, SkillChange, WhenMissed,
};
use phoenixd::{Role, Server, Service};
use std::sync::Arc;
use std::time::Duration;
use tokio::net::TcpStream;
use tokio::sync::{Semaphore, broadcast};
use tokio_tungstenite::tungstenite::{ClientRequestBuilder, Message};
use tokio_tungstenite::{WebSocketStream, client_async};

const WINDOW_ORIGIN: &str = "http://tauri.localhost";
const LONG_ENOUGH: Duration = Duration::from_secs(3);

/// Reads the folder's changes, and tries a server, only when the test lets it,
/// and never gets done with anything about backups or with what waits for
/// somebody else.
struct SlowGit {
    let_read: Arc<Semaphore>,
    events: broadcast::Sender<Event>,
}

impl Service for SlowGit {
    async fn call(&self, _role: Role, request: Request) -> Result<ResponseBody, RpcError> {
        if about_backups().contains(&request) || for_somebody_else().contains(&request) {
            return std::future::pending().await;
        }
        let waited_for = match &request {
            Request::ProjectChanges { folder } => Some(folder),
            Request::Mcp {
                request: McpRequest::Try { id, .. },
            } => Some(id),
            Request::Routines {
                request: RoutineRequest::Add { draft } | RoutineRequest::Edit { draft, .. },
            } => Some(&draft.project),
            _ => None,
        };
        if let Some(name) = waited_for {
            let permit = self.let_read.acquire().await.expect("it stays open");
            permit.forget();
            // The error only carries which request this answers.
            return Err(RpcError {
                code: ErrorCode::InvalidRequest,
                message: name.clone(),
                agent_state: None,
                untrusted_folder: None,
            });
        }
        Ok(ResponseBody::Accepted)
    }

    fn events(&self) -> broadcast::Receiver<Event> {
        self.events.subscribe()
    }
}

fn about_backups() -> [Request; 8] {
    let text = String::new;
    [
        Request::ListBackups,
        Request::SetBackupFolder { folder: text() },
        Request::MakeBackup {
            hide_secrets: false,
        },
        Request::PreviewBackup {
            file: text(),
            key_file: None,
        },
        Request::RestoreBackup {
            file: text(),
            key_file: None,
            fingerprint: text(),
            hide_secrets: false,
        },
        Request::ExportBackupKey { folder: text() },
        Request::SetBackupRemote {
            address: None,
            on: false,
        },
        Request::SendBackup { file: text() },
    ]
}

fn mcp(request: McpRequest) -> Request {
    Request::Mcp { request }
}

fn await_account() -> Request {
    mcp(McpRequest::AwaitAccount {
        id: "sunucu".to_owned(),
        fingerprint: String::new(),
        said: String::new(),
    })
}

/// The user on a service's page, a website, or a model.
fn for_somebody_else() -> [Request; 8] {
    let text = String::new;
    [
        await_account(),
        mcp(McpRequest::Connect {
            id: text(),
            fingerprint: text(),
        }),
        mcp(McpRequest::Disconnect { id: text() }),
        Request::FindSkills { query: text() },
        Request::LookAtSkillSource {
            session_id: text(),
            suggestion_id: text(),
            fingerprint: text(),
        },
        Request::AnswerSkillSource {
            session_id: text(),
            suggestion_id: text(),
            fingerprint: text(),
            ids: vec![text()],
        },
        Request::ChangeSkills {
            change: SkillChange::AddFound { id: text() },
        },
        Request::SummariseBranch {
            session_id: text(),
            model: None,
        },
    ]
}

/// Its project is looked at with git before it is kept.
fn routine() -> RoutineDraft {
    RoutineDraft {
        name: "Gece".to_owned(),
        project: "C:/kod/ag-surucusu".to_owned(),
        agent: AgentKind::Claude,
        model: None,
        definition_id: None,
        task: "Testler".to_owned(),
        recipe: None,
        schedule: RoutineSchedule::Every { minutes: 60 },
        hours: None,
        outside_hours: OutsideHours::Wait,
        when_missed: WhenMissed::Ask,
        rules: Vec::new(),
        refuses_unnamed: false,
        beyond_rules: false,
        in_project: false,
        spending_limit_micro_usd: Some(1_000_000),
    }
}

struct Window {
    socket: WebSocketStream<TcpStream>,
    let_read: Arc<Semaphore>,
    events: broadcast::Sender<Event>,
}

impl Window {
    async fn open() -> Self {
        let server = Server::bind(vec![WINDOW_ORIGIN.to_owned()])
            .await
            .expect("server binds");
        let port = server.local_addr().expect("address is known").port();
        let token = server.gate().client_token().to_owned();
        let let_read = Arc::new(Semaphore::new(0));
        let events = broadcast::Sender::new(8);
        let service = SlowGit {
            let_read: Arc::clone(&let_read),
            events: events.clone(),
        };
        tokio::spawn(server.run(Arc::new(service)));
        let uri = format!("ws://127.0.0.1:{port}/")
            .parse()
            .expect("valid URI");
        let upgrade = ClientRequestBuilder::new(uri)
            .with_header("Origin", WINDOW_ORIGIN)
            .with_sub_protocol(SUB_PROTOCOL)
            .with_sub_protocol(token);
        let stream = TcpStream::connect(("127.0.0.1", port))
            .await
            .expect("port is open");
        let (socket, _) = client_async(upgrade, stream)
            .await
            .expect("the window is let in");
        Self {
            socket,
            let_read,
            events,
        }
    }

    async fn ask(&mut self, id: u32, request: Request) {
        let text = serde_json::to_string(&RequestEnvelope { id, request }).expect("it serialises");
        self.socket
            .send(Message::text(text))
            .await
            .expect("it is sent");
    }

    async fn ask_for_changes(&mut self, id: u32) {
        let folder = format!("proje-{id}");
        self.ask(id, Request::ProjectChanges { folder }).await;
    }

    async fn hear(&mut self) -> ServerMessage {
        let message = tokio::time::timeout(LONG_ENOUGH, self.socket.next())
            .await
            .expect("nothing holds the answer up")
            .expect("the connection stays open")
            .expect("the message is readable");
        serde_json::from_str(message.to_text().expect("it is text")).expect("it is known")
    }

    async fn answered(&mut self) -> u32 {
        match self.hear().await {
            ServerMessage::Response { id, .. } => id,
            other => panic!("unexpected message: {other:?}"),
        }
    }
}

#[tokio::test]
async fn an_answer_to_a_card_does_not_wait_for_a_slow_look_at_the_folder() {
    let mut window = Window::open().await;

    window.ask_for_changes(1).await;
    window
        .ask(
            2,
            Request::StopSession {
                session_id: "s-1".to_owned(),
            },
        )
        .await;

    assert_eq!(window.answered().await, 2);
    window.let_read.add_permits(1);
    assert_eq!(window.answered().await, 1);
}

/// A backup of a long record onto a slow stick takes as long as it takes.
#[tokio::test]
async fn neither_an_answer_to_a_card_nor_a_look_at_the_folder_waits_for_a_backup() {
    for request in about_backups() {
        let mut window = Window::open().await;
        window.let_read.add_permits(1);

        window.ask(1, request).await;
        window
            .ask(
                2,
                Request::AnswerPermission {
                    request_id: "r-1".to_owned(),
                    fingerprint: "f".to_owned(),
                    decision: Decision::AllowOnce,
                },
            )
            .await;
        assert_eq!(window.answered().await, 2);
        window.ask_for_changes(3).await;

        assert_eq!(window.answered().await, 3);
    }
}

#[tokio::test]
async fn an_answer_to_a_card_does_not_wait_for_the_trial_of_a_server() {
    let mut window = Window::open().await;

    let trial = McpRequest::Try {
        id: "sunucu".to_owned(),
        fingerprint: String::new(),
    };
    window.ask(1, mcp(trial)).await;
    window.ask(2, Request::PauseAll).await;
    // What else is asked of the servers is quick, and stays in its order.
    window.ask(3, mcp(McpRequest::List)).await;

    assert_eq!(window.answered().await, 2);
    assert_eq!(window.answered().await, 3);
    window.let_read.add_permits(1);
    assert_eq!(window.answered().await, 1);
}

#[tokio::test]
async fn an_answer_to_a_card_does_not_wait_until_a_routine_is_kept() {
    let id = "r-1".to_owned();
    let kept = [
        RoutineRequest::Add { draft: routine() },
        RoutineRequest::Edit {
            id,
            draft: routine(),
        },
    ];
    for request in kept {
        let mut window = Window::open().await;
        window.ask(1, Request::Routines { request }).await;
        window.ask(2, Request::PauseAll).await;
        // Looking at the routines is quick.
        let request = RoutineRequest::Look;
        window.ask(3, Request::Routines { request }).await;

        assert_eq!(window.answered().await, 2);
        assert_eq!(window.answered().await, 3);
        window.let_read.add_permits(1);
        assert_eq!(window.answered().await, 1);
    }
}

#[tokio::test]
async fn events_go_on_during_a_slow_look_at_the_folder() {
    let mut window = Window::open().await;
    window.ask_for_changes(1).await;
    // The second answer shows that the first request was taken.
    window.ask(2, Request::PauseAll).await;
    assert_eq!(window.answered().await, 2);

    window
        .events
        .send(Event {
            seq: 1,
            session_id: "s-1".to_owned(),
            at_ms: 1,
            kind: EventKind::AssistantText {
                text: "selam".to_owned(),
            },
        })
        .expect("the window listens");

    assert!(matches!(window.hear().await, ServerMessage::Event { .. }));
}

/// At the start the window asks for all of them at once.
#[tokio::test]
async fn a_slow_look_at_the_folder_holds_up_neither_the_agents_nor_their_sessions() {
    let mut window = Window::open().await;

    window.ask_for_changes(1).await;
    window.ask(2, Request::AgentStatus).await;
    window.ask(3, Request::ListAgentHistory).await;
    let utc_offset_mins = 0;
    window
        .ask(4, Request::AskAgentQuota { utc_offset_mins })
        .await;

    let mut answered = [
        window.answered().await,
        window.answered().await,
        window.answered().await,
    ];
    answered.sort_unstable();
    assert_eq!(answered, [2, 3, 4]);
    window.let_read.add_permits(1);
    assert_eq!(window.answered().await, 1);
}

/// An older look that came in later would show the window an old state.
#[tokio::test]
async fn slow_looks_are_answered_in_the_order_they_were_asked() {
    let mut window = Window::open().await;
    for id in 1..=5 {
        window.ask_for_changes(id).await;
    }

    window.let_read.add_permits(5);

    for id in 1..=5 {
        let ServerMessage::Response {
            id: answered,
            error: Some(error),
            ..
        } = window.hear().await
        else {
            panic!("the stand-in answers with an error");
        };
        assert_eq!((answered, error.message), (id, format!("proje-{id}")));
    }
}

#[tokio::test]
async fn a_slow_look_is_given_up_when_the_window_goes() {
    let mut window = Window::open().await;
    window.ask_for_changes(1).await;
    window.ask(2, Request::PauseAll).await;
    assert_eq!(window.answered().await, 2);
    let let_read = Arc::clone(&window.let_read);

    drop(window.socket);
    // The service itself holds one, and so does the test; the look that was
    // waiting must not take what is given now.
    tokio::time::sleep(Duration::from_millis(300)).await;
    let_read.add_permits(1);
    tokio::time::sleep(Duration::from_millis(100)).await;

    assert_eq!(let_read.available_permits(), 1);
}

/// The user may take minutes to sign in, or never come back from that page.
#[tokio::test]
async fn nothing_waits_for_what_waits_for_somebody_else() {
    for request in for_somebody_else() {
        let mut window = Window::open().await;

        window.ask(1, request).await;
        let change = Request::ChangeModel {
            session_id: "s-1".to_owned(),
            agent: None,
            model: None,
            effort: None,
        };
        window.ask(2, change).await;
        window
            .ask(
                3,
                mcp(McpRequest::GiveUpAccount {
                    id: "sunucu".to_owned(),
                }),
            )
            .await;

        assert_eq!(window.answered().await, 2);
        assert_eq!(window.answered().await, 3);
    }
}

#[tokio::test]
async fn a_server_is_tried_while_the_user_signs_in_to_another() {
    let mut window = Window::open().await;
    window.let_read.add_permits(1);

    window.ask(1, await_account()).await;
    let trial = McpRequest::Try {
        id: "sunucu".to_owned(),
        fingerprint: String::new(),
    };
    window.ask(2, mcp(trial)).await;

    assert_eq!(window.answered().await, 2);
}
