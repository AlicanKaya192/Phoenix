//! The connection to a browser over its DevTools protocol. One task reads
//! and writes it: what the browser wants to fetch waits for an answer even
//! while no agent asks for anything.
//!
//! Only what is sent from here reaches the browser. Nothing of it reads a
//! cookie or what a site has stored.

use futures_util::{SinkExt, StreamExt};
use phoenix_core::{MayVisit, Visit};
use serde_json::{Value, json};
use std::collections::HashMap;
use std::sync::mpsc::{SyncSender, sync_channel};
use std::time::Duration;
use tokio::net::TcpStream;
use tokio::sync::mpsc::{UnboundedReceiver, UnboundedSender, unbounded_channel};
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::{WebSocketStream, client_async};

/// How long the browser has for one answer.
const ANSWERS_WITHIN: Duration = Duration::from_secs(20);
const GONE: &str = "the browser has ended. `open` starts a new one.";

type Answer = Result<Value, String>;

/// One command, and who waits for what came of it.
struct Asked {
    /// The page it is for; `None` is the browser itself.
    session: Option<String>,
    method: &'static str,
    params: Value,
    answer: Option<SyncSender<Answer>>,
}

/// The way to one browser. It is let go when this is dropped.
pub(super) struct Wire {
    commands: UnboundedSender<Asked>,
    /// The session of the one page.
    page: String,
}

impl Wire {
    /// Connects to the browser that listens at `port` under `path`, and
    /// readies its one page. Not for an async thread.
    pub fn connect(
        port: u16,
        path: &str,
        may_visit: MayVisit,
        runtime: &tokio::runtime::Handle,
    ) -> Result<Self, String> {
        let socket = runtime
            .block_on(async {
                let stream = TcpStream::connect(("127.0.0.1", port)).await.ok()?;
                let address = format!("ws://127.0.0.1:{port}{path}");
                Some(client_async(address, stream).await.ok()?.0)
            })
            .ok_or("the browser did not answer.")?;
        let (commands, taken) = unbounded_channel();
        runtime.spawn(
            Talk {
                socket,
                may_visit,
                waiting: HashMap::new(),
                last_id: 0,
                page_target: String::new(),
            }
            .run(taken),
        );
        let mut wire = Self {
            commands,
            page: String::new(),
        };
        wire.page = wire.ready()?;
        Ok(wire)
    }

    fn ready(&self) -> Result<String, String> {
        self.ask_browser("Browser.setDownloadBehavior", json!({ "behavior": "deny" }))?;
        let targets = self.ask_browser("Target.getTargets", json!({}))?;
        let page = targets["targetInfos"]
            .as_array()
            .and_then(|all| all.iter().find(|it| it["type"] == "page"))
            .and_then(|page| page["targetId"].as_str())
            .ok_or("the browser has no page.")?;
        let attached = self.ask_browser(
            "Target.attachToTarget",
            json!({ "targetId": page, "flatten": true }),
        )?;
        let session = attached["sessionId"].as_str().ok_or(GONE)?.to_owned();
        for (method, params) in readying() {
            self.send(Some(&session), method, params)?;
        }
        // Any other page that comes up is closed by the talk.
        self.ask_browser("Target.setAutoAttach", attaching())?;
        Ok(session)
    }

    fn ask_browser(&self, method: &'static str, params: Value) -> Answer {
        self.send(None, method, params)
    }

    /// Asks the page, and waits.
    pub fn ask(&self, method: &'static str, params: Value) -> Answer {
        self.send(Some(&self.page), method, params)
    }

    pub fn has_ended(&self) -> bool {
        self.commands.is_closed()
    }

    fn send(&self, session: Option<&str>, method: &'static str, params: Value) -> Answer {
        let (answer, answered) = sync_channel(1);
        let asked = Asked {
            session: session.map(str::to_owned),
            method,
            params,
            answer: Some(answer),
        };
        self.commands.send(asked).map_err(|_| GONE)?;
        answered
            .recv_timeout(ANSWERS_WITHIN)
            .map_err(|_| "the page did not answer in time.".to_owned())?
    }
}

/// What a page or a frame needs before it runs.
fn readying() -> [(&'static str, Value); 4] {
    [
        ("Page.enable", json!({})),
        (
            "Fetch.enable",
            json!({ "patterns": [{ "urlPattern": "*" }] }),
        ),
        ("Target.setAutoAttach", attaching()),
        ("Runtime.runIfWaitingForDebugger", json!({})),
    ]
}

/// Whatever opens beside waits until it has been looked at.
fn attaching() -> Value {
    json!({ "autoAttach": true, "waitForDebuggerOnStart": true, "flatten": true })
}

struct Talk {
    socket: WebSocketStream<TcpStream>,
    may_visit: MayVisit,
    waiting: HashMap<u64, SyncSender<Answer>>,
    last_id: u64,
    page_target: String,
}

impl Talk {
    async fn run(mut self, mut commands: UnboundedReceiver<Asked>) {
        loop {
            let goes_on = tokio::select! {
                asked = commands.recv() => match asked {
                    Some(asked) => self.write(asked).await,
                    None => false,
                },
                said = self.socket.next() => match said {
                    Some(Ok(Message::Text(text))) => match serde_json::from_str(&text) {
                        Ok(message) => self.hear(&message).await,
                        Err(_) => true,
                    },
                    Some(Ok(Message::Close(_)) | Err(_)) | None => false,
                    Some(Ok(_)) => true,
                },
            };
            if !goes_on {
                break;
            }
        }
        for (_, answer) in self.waiting.drain() {
            let _ = answer.try_send(Err(GONE.to_owned()));
        }
    }

    async fn write(&mut self, asked: Asked) -> bool {
        self.last_id += 1;
        if asked.method == "Target.attachToTarget"
            && let Some(target) = asked.params["targetId"].as_str()
        {
            target.clone_into(&mut self.page_target);
        }
        let mut message = json!({
            "id": self.last_id, "method": asked.method, "params": asked.params,
        });
        if let Some(session) = asked.session {
            message["sessionId"] = json!(session);
        }
        if let Some(answer) = asked.answer {
            self.waiting.insert(self.last_id, answer);
        }
        self.socket
            .send(Message::text(message.to_string()))
            .await
            .is_ok()
    }

    async fn tell(&mut self, session: Option<&str>, method: &'static str, params: Value) -> bool {
        self.write(Asked {
            session: session.map(str::to_owned),
            method,
            params,
            answer: None,
        })
        .await
    }

    async fn hear(&mut self, message: &Value) -> bool {
        if let Some(id) = message["id"].as_u64() {
            if let Some(answer) = self.waiting.remove(&id) {
                let came = match message["error"]["message"].as_str() {
                    Some(error) => Err(error.to_owned()),
                    None => Ok(message["result"].clone()),
                };
                let _ = answer.try_send(came);
            }
            return true;
        }
        let (session, params) = (message["sessionId"].as_str(), &message["params"]);
        match message["method"].as_str() {
            Some("Fetch.requestPaused") => self.decide(session, params).await,
            Some("Page.javascriptDialogOpening") => {
                let no = json!({ "accept": false });
                self.tell(session, "Page.handleJavaScriptDialog", no).await
            }
            Some("Target.attachedToTarget") => self.take_in(params).await,
            _ => true,
        }
    }

    async fn decide(&mut self, session: Option<&str>, params: &Value) -> bool {
        let visit = Visit {
            address: params["request"]["url"].as_str().unwrap_or_default(),
            is_page: params["resourceType"] == "Document",
        };
        let id = &params["requestId"];
        if (self.may_visit)(visit) {
            let on = json!({ "requestId": id });
            self.tell(session, "Fetch.continueRequest", on).await
        } else {
            let no = json!({ "requestId": id, "errorReason": "BlockedByClient" });
            self.tell(session, "Fetch.failRequest", no).await
        }
    }

    /// Something opened beside the page. A frame of it is held to the same;
    /// another page is closed.
    async fn take_in(&mut self, params: &Value) -> bool {
        let (session, target) = (params["sessionId"].as_str(), &params["targetInfo"]);
        let kind = target["type"].as_str().unwrap_or_default();
        if target["targetId"] == self.page_target.as_str() {
            return self
                .tell(session, "Runtime.runIfWaitingForDebugger", json!({}))
                .await;
        }
        if kind == "page" {
            let id = json!({ "targetId": target["targetId"] });
            // Until it goes on, the page that opened it waits for it.
            return self.tell(None, "Target.closeTarget", id).await
                && self
                    .tell(session, "Runtime.runIfWaitingForDebugger", json!({}))
                    .await;
        }
        for (method, params) in readying() {
            if !self.tell(session, method, params).await {
                return false;
            }
        }
        true
    }
}
