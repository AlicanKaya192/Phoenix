//! What becomes of each thing a program in the container opens: a name on
//! the user's list, the model, Phoenix's own helper, or nothing.

use crate::address::{host_name, is_on_the_internet};
use crate::model::{LONGEST_BODY, ModelKey, Unfit, fit};
use phoenix_platform::curl_over;
use std::io;
use std::net::IpAddr;
use std::path::PathBuf;
use std::process::Stdio;
use std::time::Duration;
use tokio::io::{
    AsyncBufRead, AsyncBufReadExt, AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt, BufReader,
    copy, copy_bidirectional, split,
};
use tokio::net::{TcpStream, lookup_host};
use tokio::process::Command;
use tokio::sync::mpsc::UnboundedSender;
use tokio::time::timeout;

/// The only port that is let out: `https`.
const HTTPS: u16 = 443;
const LONGEST_HEAD: u64 = 64 * 1024;
const TIME_TO_CONNECT: Duration = Duration::from_secs(15);
/// How a helper in the container says what it stands for.
const HELPER: &str = "PHOENIX ";
/// What it may stand for. The user's own servers run outside, so none of
/// them is given to a container.
const HELPER_TASKS: &[&str] = &["hook", "mcp"];

/// Phoenix's helper, which runs here and not in the container: so nothing in
/// there holds what opens the core.
#[derive(Debug, Clone, Default)]
pub struct Helper {
    pub program: PathBuf,
    pub environment: Vec<(String, String)>,
}

/// Where one container may go.
#[derive(Debug, Clone, Default)]
pub struct Rules {
    /// The names the user let it out to.
    pub allowed: Vec<String>,
    /// The provider's own, where the CLI in the container is signed in.
    pub provider: Vec<String>,
    /// Set where the key stays outside.
    pub model: Option<ModelKey>,
    pub helper: Helper,
}

impl Rules {
    fn lets_out_to(&self, host: &str) -> bool {
        let mut names = self.allowed.iter().chain(&self.provider);
        names.any(|name| name == host)
    }
}

/// Serves one stream to its end. Told are the names that were refused.
pub(crate) async fn serve<S>(stream: S, rules: &Rules, refused: &UnboundedSender<String>)
where
    S: AsyncRead + AsyncWrite + Unpin + Send,
{
    // A stream that breaks off has nobody left to tell.
    let _ = answer(stream, rules, refused).await;
}

async fn answer<S>(stream: S, rules: &Rules, refused: &UnboundedSender<String>) -> io::Result<()>
where
    S: AsyncRead + AsyncWrite + Unpin + Send,
{
    let mut stream = BufReader::new(stream);
    let first = line(&mut stream, LONGEST_HEAD).await?;
    if let Some(task) = first.strip_prefix(HELPER) {
        return help(stream, task, &rules.helper).await;
    }
    let mut words = first.split(' ');
    let (method, target) = (
        words.next().unwrap_or_default(),
        words.next().unwrap_or_default(),
    );
    let mut head = Head::default();
    let mut left = LONGEST_HEAD;
    loop {
        let line = line(&mut stream, left).await?;
        left = left.saturating_sub(line.len() as u64);
        if line.is_empty() {
            break;
        }
        if let Some((name, value)) = line.split_once(':') {
            head.0
                .push((name.trim().to_ascii_lowercase(), value.trim().to_owned()));
        }
    }
    if method == "CONNECT" {
        return let_out(stream, target, rules, refused).await;
    }
    match &rules.model {
        Some(key) if target.starts_with('/') => {
            ask_model(
                stream,
                (method, target),
                &head,
                key,
                !rules.allowed.is_empty(),
            )
            .await
        }
        _ => say(&mut stream, "403 Forbidden").await,
    }
}

/// The lines of a request between the first and its body.
#[derive(Default)]
struct Head(Vec<(String, String)>);

impl Head {
    fn get(&self, name: &str) -> Option<&str> {
        let mut all = self.0.iter();
        all.find(|(known, _)| known == name)
            .map(|(_, value)| value.as_str())
    }
}

/// One line without its end; an error for one longer than `longest`.
async fn line(from: &mut (impl AsyncBufRead + Unpin), longest: u64) -> io::Result<String> {
    let mut line = Vec::new();
    from.take(longest).read_until(b'\n', &mut line).await?;
    if line.pop() != Some(b'\n') {
        return Err(io::ErrorKind::InvalidData.into());
    }
    if line.last() == Some(&b'\r') {
        line.pop();
    }
    String::from_utf8(line).map_err(|_| io::ErrorKind::InvalidData.into())
}

async fn say(to: &mut (impl AsyncWrite + Unpin), status: &str) -> io::Result<()> {
    let answer = format!("HTTP/1.1 {status}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
    to.write_all(answer.as_bytes()).await?;
    to.shutdown().await
}

/// A way through to a name on the list. What is said on it is between the
/// two ends: it is encrypted, and Phoenix reads none of it.
async fn let_out<S>(
    mut stream: BufReader<S>,
    target: &str,
    rules: &Rules,
    refused: &UnboundedSender<String>,
) -> io::Result<()>
where
    S: AsyncRead + AsyncWrite + Unpin,
{
    let named = target
        .rsplit_once(':')
        .and_then(|(host, port)| Some((host_name(host)?, port.parse::<u16>().ok()?)));
    let Some((host, _)) = named.filter(|(host, port)| *port == HTTPS && rules.lets_out_to(host))
    else {
        // The container has ended if nobody listens.
        let _ = refused.send(target.to_owned());
        return say(&mut stream, "403 Forbidden").await;
    };
    let Some(mut there) = connect(&host).await else {
        return say(&mut stream, "502 Bad Gateway").await;
    };
    stream
        .write_all(b"HTTP/1.1 200 Connection established\r\n\r\n")
        .await?;
    copy_bidirectional(&mut stream, &mut there).await?;
    Ok(())
}

async fn connect(host: &str) -> Option<TcpStream> {
    let looking = timeout(TIME_TO_CONNECT, lookup_host((host, HTTPS)));
    let places = looking.await.ok()?.ok()?;
    for place in places.filter(|place| is_open(place.ip())) {
        if let Ok(Ok(stream)) = timeout(TIME_TO_CONNECT, TcpStream::connect(place)).await {
            return Some(stream);
        }
    }
    None
}

fn is_open(place: IpAddr) -> bool {
    is_on_the_internet(place)
}

/// The helper's own words both ways. A hook that says nothing blocks the
/// call at the other end.
async fn help<S>(stream: BufReader<S>, task: &str, helper: &Helper) -> io::Result<()>
where
    S: AsyncRead + AsyncWrite + Unpin,
{
    if !HELPER_TASKS.contains(&task) {
        return Err(io::ErrorKind::PermissionDenied.into());
    }
    let mut child = Command::new(&helper.program)
        .arg(task)
        .envs(helper.environment.iter().map(|(name, value)| (name, value)))
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .kill_on_drop(true)
        .spawn()?;
    let mut input = child.stdin.take().expect("stdin is piped");
    let mut output = child.stdout.take().expect("stdout is piped");
    let (mut from, mut to) = split(stream);
    let asking = async {
        // The helper may be done before all is read.
        let _ = copy(&mut from, &mut input).await;
        drop(input);
        // Its answer decides when this is over.
        std::future::pending::<()>().await;
    };
    let answering = async {
        copy(&mut output, &mut to).await?;
        to.shutdown().await
    };
    tokio::select! {
        () = asking => Ok(()),
        answered = answering => answered,
    }
}

/// Sends a request on with the user's key, through the computer's own `curl`.
async fn ask_model<S>(
    mut stream: BufReader<S>,
    (method, target): (&str, &str),
    head: &Head,
    key: &ModelKey,
    opens_the_web: bool,
) -> io::Result<()>
where
    S: AsyncRead + AsyncWrite + Unpin,
{
    let (path, query) = target.split_once('?').unwrap_or((target, ""));
    let is_plain = |byte: u8| byte.is_ascii_alphanumeric() || b"=&_-.".contains(&byte);
    if !key.api.takes(method, path) || !query.bytes().all(is_plain) {
        return say(&mut stream, "403 Forbidden").await;
    }
    // Neither could be looked into.
    if head.get("content-encoding").is_some() || head.get("transfer-encoding").is_some() {
        return say(&mut stream, "415 Unsupported Media Type").await;
    }
    let body = if method == "POST" {
        let length = head.get("content-length").and_then(|it| it.parse().ok());
        let Some(length) = length else {
            return say(&mut stream, "411 Length Required").await;
        };
        if length > LONGEST_BODY {
            return say(&mut stream, "413 Content Too Large").await;
        }
        let mut body = vec![0; length];
        stream.read_exact(&mut body).await?;
        match fit(key.api, &body, opens_the_web) {
            Ok(body) if body.len() <= LONGEST_BODY => Some(body),
            Ok(_) => return say(&mut stream, "413 Content Too Large").await,
            Err(Unfit::NotJson) => return say(&mut stream, "400 Bad Request").await,
            Err(Unfit::NamesAnAddress) => return say(&mut stream, "403 Forbidden").await,
        }
    } else {
        None
    };
    let wishes = wishes(target, head, key, body.as_deref());
    let is_here = key.base.starts_with("http://");
    let Some(curl) = curl_over(if is_here { "=http" } else { "=https" }) else {
        return say(&mut stream, "502 Bad Gateway").await;
    };
    let mut child = Command::from(curl)
        .args(["--config", "-"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        // The CLI gives up on an answer by closing the stream.
        .kill_on_drop(true)
        .spawn()?;
    let mut input = child.stdin.take().expect("stdin is piped");
    input.write_all(wishes.as_bytes()).await?;
    drop(input);
    let answer = BufReader::new(child.stdout.take().expect("stdout is piped"));
    let (mut from, mut to) = split(stream);
    let mut nothing = [0; 1];
    tokio::select! {
        passed = pass_back(answer, &mut to) => passed,
        // Nothing more is to come from there but the end.
        _ = from.read(&mut nothing) => Ok(()),
    }
}

/// Goes in by the input: other programs can read a command line, and the key
/// is in it.
fn wishes(target: &str, head: &Head, key: &ModelKey, body: Option<&str>) -> String {
    let mut wishes = vec![
        format!("url = {}", quoted(&format!("{}{target}", key.base))),
        "include".to_owned(),
        "no-buffer".to_owned(),
        "globoff".to_owned(),
        "path-as-is".to_owned(),
        "max-redirs = 0".to_owned(),
        format!("connect-timeout = {}", TIME_TO_CONNECT.as_secs()),
        // Ask for nothing first, just send it.
        "header = \"Expect:\"".to_owned(),
    ];
    let mut header = |name: &str, value: &str| {
        wishes.push(format!("header = {}", quoted(&format!("{name}: {value}"))));
    };
    let (name, value) = key.header();
    header(name, &value);
    for (name, value) in head.0.iter().filter(|(name, _)| key.api.passes_on(name)) {
        header(name, value);
    }
    if let Some(body) = body {
        header("content-type", "application/json");
        wishes.push(format!("data-raw = {}", quoted(body)));
    }
    wishes.join("\n")
}

/// A line break would begin another wish.
fn quoted(text: &str) -> String {
    let text = text.replace(['\r', '\n'], " ");
    format!("\"{}\"", text.replace('\\', "\\\\").replace('"', "\\\""))
}

/// The provider's answer as it comes. Its length is not told: `curl` has put
/// the pieces together, and the end of the stream is the end of the answer.
async fn pass_back(
    mut answer: impl AsyncBufRead + Unpin,
    to: &mut (impl AsyncWrite + Unpin),
) -> io::Result<()> {
    let Ok((status, headers)) = last_head(&mut answer).await else {
        return say(to, "502 Bad Gateway").await;
    };
    let mut head = format!("HTTP/1.1 {status}\r\n");
    let is_ours = |name: &str| {
        [
            "content-length",
            "transfer-encoding",
            "connection",
            "keep-alive",
        ]
        .contains(&name)
    };
    for (name, value) in headers.0.iter().filter(|(name, _)| !is_ours(name)) {
        head.push_str(&format!("{name}: {value}\r\n"));
    }
    head.push_str("connection: close\r\n\r\n");
    to.write_all(head.as_bytes()).await?;
    copy(&mut answer, to).await?;
    to.shutdown().await
}

/// The head of the answer that counts; a proxy's and a "go on" stand before
/// it.
async fn last_head(answer: &mut (impl AsyncBufRead + Unpin)) -> io::Result<(String, Head)> {
    loop {
        let first = line(answer, LONGEST_HEAD).await?;
        let status = first
            .split_once(' ')
            .map(|(_, status)| status.to_owned())
            .ok_or(io::ErrorKind::InvalidData)?;
        let mut head = Head::default();
        loop {
            let line = line(answer, LONGEST_HEAD).await?;
            if line.is_empty() {
                break;
            }
            if let Some((name, value)) = line.split_once(':') {
                head.0
                    .push((name.to_ascii_lowercase(), value.trim().to_owned()));
            }
        }
        let goes_on = status.starts_with('1') || answer.fill_buf().await?.starts_with(b"HTTP/");
        if !goes_on {
            return Ok((status, head));
        }
    }
}

#[cfg(test)]
mod tests;
