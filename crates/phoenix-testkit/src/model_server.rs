//! Stands in for a model server: listens on a free port of this computer,
//! answers what a test tells it to and remembers what it was asked.

use serde_json::{Value, json};
use std::io::{Read, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

/// Between two pieces, so that they arrive as two.
const PIECE_PAUSE: Duration = Duration::from_millis(5);
const HEAD_END: &str = "\r\n\r\n";
const LAST_CHUNK: &str = "0\r\n\r\n";

/// One step of an answer.
#[derive(Debug, Clone)]
pub enum Step {
    Send(String),
    Wait(Duration),
    /// Say nothing more, until the other side hangs up.
    Hold,
}

type Answer = dyn Fn(&str) -> Vec<Step> + Send + Sync;

#[derive(Default)]
struct Seen {
    requests: Mutex<Vec<String>>,
    connections: AtomicUsize,
    hang_ups: AtomicUsize,
}

pub struct ModelServer {
    pub port: u16,
    seen: Arc<Seen>,
}

impl ModelServer {
    /// Answers each request with the steps `answer` gives for its text.
    pub fn answering(answer: impl Fn(&str) -> Vec<Step> + Send + Sync + 'static) -> Self {
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).expect("a port is free");
        let port = listener.local_addr().expect("the port is known").port();
        let seen = Arc::new(Seen::default());
        let (shared, answer): (_, Arc<Answer>) = (Arc::clone(&seen), Arc::new(answer));
        thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                shared.connections.fetch_add(1, Ordering::SeqCst);
                let (seen, answer) = (Arc::clone(&shared), Arc::clone(&answer));
                // A client that hangs up early ends only its own thread.
                thread::spawn(move || serve(stream, &seen, &*answer));
            }
        });
        Self { port, seen }
    }

    /// Sends the same pieces to everyone, then hangs up.
    pub fn sending(pieces: &[&str]) -> Self {
        let steps = sent(pieces);
        Self::answering(move |_| steps.clone())
    }

    /// Offers `models` the way `/v1/models` does and answers a chat with the
    /// steps `chat` gives for the request's JSON.
    pub fn chatting(
        models: &'static [&'static str],
        chat: impl Fn(&Value) -> Vec<Step> + Send + Sync + 'static,
    ) -> Self {
        Self::answering(move |request| {
            if request.starts_with("GET /v1/models ") {
                return whole("200 OK", &model_list(models));
            }
            let body = request.split_once(HEAD_END).map_or("", |(_, body)| body);
            chat(&serde_json::from_str(body).unwrap_or_default())
        })
    }

    /// Every request, whole and in order.
    pub fn requests(&self) -> Vec<String> {
        self.seen.requests.lock().unwrap().clone()
    }

    /// The JSON of every chat request, in order.
    pub fn chats(&self) -> Vec<Value> {
        self.requests()
            .iter()
            .filter(|request| request.starts_with("POST /v1/chat/completions "))
            .filter_map(|request| serde_json::from_str(request.split_once(HEAD_END)?.1).ok())
            .collect()
    }

    pub fn connections(&self) -> usize {
        self.seen.connections.load(Ordering::SeqCst)
    }

    /// How many clients hung up while the server held its answer.
    pub fn hang_ups(&self) -> usize {
        self.seen.hang_ups.load(Ordering::SeqCst)
    }
}

/// A port of this computer that nothing listens on.
pub fn silent_port() -> u16 {
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).expect("a port is free");
    listener.local_addr().expect("the port is known").port()
}

pub fn model_list(models: &[&str]) -> String {
    let data: Vec<Value> = models
        .iter()
        .map(|id| json!({ "id": id, "object": "model", "owned_by": "test" }))
        .collect();
    json!({ "object": "list", "data": data }).to_string()
}

/// An answer that is known before it is sent.
pub fn whole(status: &str, body: &str) -> Vec<Step> {
    vec![Step::Send(format!(
        "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\n\r\n{body}",
        body.len()
    ))]
}

/// The head of a reply that comes in chunks.
pub fn stream_head() -> Step {
    Step::Send(
        "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nTransfer-Encoding: chunked\r\n\r\n"
            .to_owned(),
    )
}

/// One event of a stream, in a chunk of its own.
pub fn stream_event(data: &str) -> Step {
    let line = format!("data: {data}\n\n");
    Step::Send(format!("{:x}\r\n{line}\r\n", line.len()))
}

pub fn stream_text(text: &str) -> Step {
    stream_event(&json!({ "choices": [{ "index": 0, "delta": { "content": text } }] }).to_string())
}

pub fn stream_finish(reason: &str) -> Step {
    let choice = json!({ "index": 0, "delta": {}, "finish_reason": reason });
    stream_event(&json!({ "choices": [choice] }).to_string())
}

/// What ends a whole stream.
pub fn stream_end() -> Vec<Step> {
    vec![stream_event("[DONE]"), Step::Send("0\r\n\r\n".to_owned())]
}

/// A whole reply of `pieces`, without a word on the tokens it used.
pub fn reply(pieces: &[&str]) -> Vec<Step> {
    let mut steps = vec![stream_head()];
    steps.extend(pieces.iter().map(|text| stream_text(text)));
    steps.push(stream_finish("stop"));
    steps.extend(stream_end());
    steps
}

fn sent(pieces: &[&str]) -> Vec<Step> {
    pieces
        .iter()
        .map(|piece| Step::Send((*piece).to_owned()))
        .collect()
}

fn serve(mut stream: TcpStream, seen: &Seen, answer: &Answer) {
    let _ = stream.set_nodelay(true);
    let Some(request) = read_request(&mut stream) else {
        return;
    };
    seen.requests.lock().unwrap().push(request.clone());
    for step in answer(&request) {
        match step {
            Step::Send(text) => {
                if stream.write_all(text.as_bytes()).is_err() {
                    return;
                }
                thread::sleep(PIECE_PAUSE);
            }
            Step::Wait(time) => thread::sleep(time),
            Step::Hold => {
                let mut rest = [0; 64];
                while matches!(stream.read(&mut rest), Ok(count) if count > 0) {}
                seen.hang_ups.fetch_add(1, Ordering::SeqCst);
                return;
            }
        }
    }
}

/// Clients write a header's name in any letter case.
fn header<'a>(head: &'a str, name: &str) -> Option<&'a str> {
    head.lines()
        .filter_map(|line| line.split_once(':'))
        .find(|(named, _)| named.eq_ignore_ascii_case(name))
        .map(|(_, value)| value.trim())
}

fn read_request(stream: &mut TcpStream) -> Option<String> {
    let mut read = Vec::new();
    let mut piece = [0; 4096];
    loop {
        let text = String::from_utf8_lossy(&read);
        if let Some((head, body)) = text.split_once(HEAD_END) {
            let is_whole = match header(head, "transfer-encoding") {
                Some("chunked") => body.ends_with(LAST_CHUNK),
                _ => {
                    let length = header(head, "content-length");
                    let length: usize = length.and_then(|it| it.parse().ok()).unwrap_or(0);
                    read.len() >= head.len() + HEAD_END.len() + length
                }
            };
            if is_whole {
                return Some(text.into_owned());
            }
        }
        match stream.read(&mut piece) {
            Ok(count) if count > 0 => read.extend_from_slice(&piece[..count]),
            _ => return None,
        }
    }
}
