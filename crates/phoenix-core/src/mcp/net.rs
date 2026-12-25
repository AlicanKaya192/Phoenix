//! One request to a server the user connected an account of: over `curl`,
//! to that address alone, with nothing of it on a command line.

use phoenix_platform::curl_over;
use std::process::Stdio;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::process::Command;

const SECONDS_TO_CONNECT: u32 = 10;
/// What one answer may have, its head included.
const LONGEST_ANSWER: u64 = 16 * 1024 * 1024;
/// How the address of a server on this computer begins; it alone is spoken
/// to in the clear.
const THIS_COMPUTER: &str = "http://127.0.0.1";

pub(super) struct Ask<'a> {
    pub url: &'a str,
    pub headers: Vec<(&'a str, String)>,
    /// `None` asks for what is there, anything else is sent.
    pub body: Option<Body>,
    pub seconds: u32,
}

pub(super) enum Body {
    Json(String),
    Form(Vec<(&'static str, String)>),
}

#[derive(Debug, Default, PartialEq, Eq)]
pub(super) struct Answer {
    pub status: u16,
    headers: Vec<(String, String)>,
    pub body: String,
}

impl Answer {
    pub fn header(&self, name: &str) -> Option<&str> {
        self.headers
            .iter()
            .find(|(known, _)| known.eq_ignore_ascii_case(name))
            .map(|(_, value)| value.as_str())
    }

    pub fn is_stream(&self) -> bool {
        self.header("content-type")
            .is_some_and(|kind| kind.trim_start().starts_with("text/event-stream"))
    }
}

/// What came back; `None` when nothing did. Of a stream no more is waited for
/// once `is_enough` says so of a line.
pub(super) async fn ask(ask: Ask<'_>, is_enough: impl Fn(&str) -> bool) -> Option<Answer> {
    let is_here = ask
        .url
        .strip_prefix(THIS_COMPUTER)
        .is_some_and(|rest| rest.is_empty() || rest.starts_with([':', '/', '?']));
    let mut curl = Command::from(curl_over(if is_here { "=http" } else { "=https" })?);
    let mut child = curl
        .args(["--config", "-"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .kill_on_drop(true)
        .spawn()
        .ok()?;
    let mut input = child.stdin.take()?;
    input.write_all(wishes(&ask).as_bytes()).await.ok()?;
    drop(input);
    let mut lines = BufReader::new(child.stdout.take()?.take(LONGEST_ANSWER));
    let mut answer = head(&mut lines).await?;
    if answer.is_stream() {
        let mut line = Vec::new();
        while lines.read_until(b'\n', &mut line).await.ok()? > 0 {
            let text = String::from_utf8_lossy(&line);
            answer.body.push_str(&text);
            if is_enough(text.trim_end()) {
                return Some(answer);
            }
            line.clear();
        }
        return Some(answer);
    }
    let mut body = Vec::new();
    lines.read_to_end(&mut body).await.ok()?;
    answer.body = String::from_utf8_lossy(&body).into_owned();
    child.wait().await.ok()?.success().then_some(answer)
}

/// The head of the answer that counts; a proxy's and a "go on" stand before it.
async fn head(lines: &mut (impl AsyncBufReadExt + Unpin)) -> Option<Answer> {
    loop {
        let mut answer = Answer {
            status: line(lines).await?.split(' ').nth(1)?.parse().ok()?,
            ..Answer::default()
        };
        loop {
            let line = line(lines).await?;
            if line.is_empty() {
                break;
            }
            if let Some((name, value)) = line.split_once(':') {
                let value = value.trim().to_owned();
                answer.headers.push((name.to_owned(), value));
            }
        }
        let goes_on = lines.fill_buf().await.ok()?.starts_with(b"HTTP/");
        if answer.status >= 200 && !goes_on {
            return Some(answer);
        }
    }
}

async fn line(lines: &mut (impl AsyncBufReadExt + Unpin)) -> Option<String> {
    let mut line = Vec::new();
    let read = lines.read_until(b'\n', &mut line).await.ok()?;
    (read > 0).then(|| String::from_utf8_lossy(&line).trim_end().to_owned())
}

/// Goes in by the input: other programs can read a command line.
fn wishes(ask: &Ask) -> String {
    let mut wishes = vec![
        format!("url = {}", quoted(ask.url)),
        "include".to_owned(),
        "no-buffer".to_owned(),
        "globoff".to_owned(),
        "path-as-is".to_owned(),
        "max-redirs = 0".to_owned(),
        format!("connect-timeout = {SECONDS_TO_CONNECT}"),
        format!("max-time = {}", ask.seconds),
        // Ask for nothing first, just send it.
        "header = \"Expect:\"".to_owned(),
    ];
    let mut header = |name: &str, value: &str| {
        wishes.push(format!("header = {}", quoted(&format!("{name}: {value}"))));
    };
    for (name, value) in &ask.headers {
        header(name, value);
    }
    match &ask.body {
        None => {}
        Some(Body::Json(text)) => {
            header("Content-Type", "application/json");
            wishes.push(format!("data-raw = {}", quoted(&in_ascii(text))));
        }
        Some(Body::Form(fields)) => {
            header("Content-Type", "application/x-www-form-urlencoded");
            wishes.push(format!("data-raw = {}", quoted(&form(fields))));
        }
    }
    wishes.join("\n")
}

/// A line break would begin another wish.
fn quoted(text: &str) -> String {
    let text = text.replace(['\r', '\n'], " ");
    format!("\"{}\"", text.replace('\\', "\\\\").replace('"', "\\\""))
}

/// The same JSON, whatever letters `curl` takes the input to be in.
fn in_ascii(json: &str) -> String {
    let mut ascii = String::with_capacity(json.len());
    for char in json.chars() {
        if char.is_ascii() {
            ascii.push(char);
        } else {
            for unit in char.encode_utf16(&mut [0; 2]) {
                ascii.push_str(&format!("\\u{unit:04x}"));
            }
        }
    }
    ascii
}

/// `name=value&…`, as it stands in a query and in a form.
pub(super) fn form(fields: &[(&'static str, String)]) -> String {
    let fields: Vec<String> = fields
        .iter()
        .map(|(name, value)| format!("{name}={}", escaped(value)))
        .collect();
    fields.join("&")
}

fn escaped(text: &str) -> String {
    text.bytes()
        .map(|byte| match byte {
            b'a'..=b'z' | b'A'..=b'Z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' => {
                char::from(byte).to_string()
            }
            _ => format!("%{byte:02X}"),
        })
        .collect()
}

/// The fields of a query, read back.
pub(super) fn fields(query: &str) -> Vec<(String, String)> {
    query
        .split('&')
        .filter_map(|field| field.split_once('='))
        .map(|(name, value)| (read_back(name), read_back(value)))
        .collect()
}

fn read_back(text: &str) -> String {
    let bytes = text.as_bytes();
    let mut read = Vec::with_capacity(bytes.len());
    let mut at = 0;
    while let Some(byte) = bytes.get(at) {
        let hex = bytes
            .get(at + 1..at + 3)
            .and_then(|hex| std::str::from_utf8(hex).ok())
            .and_then(|hex| u8::from_str_radix(hex, 16).ok());
        match (byte, hex) {
            (b'%', Some(byte)) => {
                read.push(byte);
                at += 3;
            }
            (b'+', _) => {
                read.push(b' ');
                at += 1;
            }
            _ => {
                read.push(*byte);
                at += 1;
            }
        }
    }
    String::from_utf8_lossy(&read).into_owned()
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_testkit::model_server::{ModelServer, Step, whole};
    use std::time::{Duration, Instant};

    fn at(url: &str) -> Ask<'_> {
        Ask {
            url,
            headers: vec![("Authorization", "Bearer x\"y\\z".to_owned())],
            body: Some(Body::Json("{\"ad\":\"Muş\\n\"}".to_owned())),
            seconds: 5,
        }
    }

    #[tokio::test]
    async fn what_is_sent_arrives_letter_by_letter() {
        let server = ModelServer::answering(|_| whole("200 OK", "{\"a\":1}"));
        let url = format!("http://127.0.0.1:{}/mcp?a=[1]", server.port);

        let answer = ask(at(&url), |_| false).await.expect("it answers");

        assert_eq!((answer.status, answer.body.as_str()), (200, "{\"a\":1}"));
        let asked = server.requests().remove(0);
        assert!(asked.starts_with("POST /mcp?a=[1] HTTP/1.1\r\n"), "{asked}");
        assert!(
            asked.contains("Authorization: Bearer x\"y\\z\r\n"),
            "{asked}"
        );
        assert!(asked.ends_with("{\"ad\":\"Mu\\u015f\\n\"}"), "{asked}");
    }

    #[tokio::test]
    async fn stream_is_left_once_it_told_enough() {
        let server = ModelServer::answering(|_| {
            vec![
                Step::Send("HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\n\r\n".into()),
                Step::Send("data: bir\n\n".into()),
                Step::Send("data: iki\n\n".into()),
                Step::Hold,
            ]
        });
        let url = format!("http://127.0.0.1:{}/", server.port);
        let since = Instant::now();

        let answer = ask(at(&url), |line| line == "data: iki").await;

        assert_eq!(answer.expect("it answers").body, "data: bir\n\ndata: iki\n");
        assert!(since.elapsed() < Duration::from_secs(4));
    }

    #[tokio::test]
    async fn no_redirect_is_followed_and_nobody_is_no_answer() {
        let other = ModelServer::answering(|_| whole("200 OK", "{}"));
        let head = format!(
            "HTTP/1.1 307 Temporary Redirect\r\nLocation: http://127.0.0.1:{}/\r\nContent-Length: 0\r\n\r\n",
            other.port
        );
        let server = ModelServer::answering(move |_| vec![Step::Send(head.clone())]);
        let url = format!("http://127.0.0.1:{}/", server.port);

        let answer = ask(at(&url), |_| false).await.expect("it answers");
        assert_eq!(answer.status, 307);
        assert_eq!(other.connections(), 0);

        let silent = format!(
            "http://127.0.0.1:{}/",
            phoenix_testkit::model_server::silent_port()
        );
        assert_eq!(ask(at(&silent), |_| false).await, None);
        // The name only begins like this computer's.
        let elsewhere = format!("http://127.0.0.1.ornek.example:{}/", server.port);
        assert_eq!(ask(at(&elsewhere), |_| false).await, None);
    }

    #[test]
    fn fields_come_back_as_they_were() {
        let sent = form(&[("a", "b c&d=ş%".to_owned()), ("e", String::new())]);
        assert_eq!(sent, "a=b%20c%26d%3D%C5%9F%25&e=");
        let read = fields(&sent);
        assert_eq!(read[0], ("a".to_owned(), "b c&d=ş%".to_owned()));
        assert_eq!(fields("a=1+2&b=%zz")[1].1, "%zz");
        assert_eq!(fields("a=1+2")[0].1, "1 2");
    }

    #[test]
    fn no_value_begins_another_wish() {
        let ask = Ask {
            url: "https://a.example/",
            headers: vec![("X", "1\nurl = \"https://b.example/\"".to_owned())],
            body: None,
            seconds: 1,
        };
        let urls = wishes(&ask);
        let urls = urls.lines().filter(|line| line.starts_with("url"));
        assert_eq!(urls.count(), 1);
    }
}
