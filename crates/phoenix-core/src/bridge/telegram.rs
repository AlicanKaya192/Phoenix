//! How the bridge talks with Telegram: by its interface for bots, over HTTPS,
//! asked from here. Nothing on this computer listens for it.

use phoenix_platform::curl;
use phoenix_protocol::BridgeTrouble;
use serde_json::{Value, json};
use std::io::Write;
use std::process::Stdio;

const HOST: &str = "https://api.telegram.org";
/// How long Telegram holds a question for new messages open, in seconds.
const HELD_FOR: u32 = 25;
const SECONDS_TO_CONNECT: u32 = 10;
/// Beyond what the other end was asked to wait.
const SECONDS_TO_ANSWER: u32 = 15;
/// No answer that is wanted is as long, in bytes.
const LONGEST_ANSWER: u32 = 4 * 1024 * 1024;
/// What Telegram takes as one message, in its units.
const LONGEST_MESSAGE: usize = 4096;
/// A longer reply is read at the computer.
const MOST_PARTS: usize = 4;
const LONGEST_TOKEN: usize = 128;

/// The network, so that a test can stand in for it.
pub trait BridgeNet: Send + Sync {
    /// Calls `method` with `body`; the status and what came with it, or
    /// `None` when no answer came.
    fn call(&self, token: &str, method: &str, body: &Value, seconds: u32) -> Option<(u16, Value)>;
}

pub(super) struct Internet;

impl BridgeNet for Internet {
    fn call(&self, token: &str, method: &str, body: &Value, seconds: u32) -> Option<(u16, Value)> {
        let mut child = curl()?
            .args(["--config", "-"])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .ok()?;
        let wishes = wishes(token, method, body, seconds);
        let sent = child
            .stdin
            .take()
            .is_some_and(|mut input| input.write_all(wishes.as_bytes()).is_ok());
        let output = child.wait_with_output().ok()?;
        let text = String::from_utf8(output.stdout).ok()?;
        let (answer, status) = text.rsplit_once('\n')?;
        let status: u16 = status.trim().parse().ok()?;
        // curl writes 000 when no answer came.
        (sent && status != 0).then(|| (status, serde_json::from_str(answer).unwrap_or_default()))
    }
}

/// Goes in by the input: other programs can read a command line, and the
/// address holds the token.
fn wishes(token: &str, method: &str, body: &Value, seconds: u32) -> String {
    [
        format!("url = {}", quoted(&format!("{HOST}/bot{token}/{method}"))),
        "globoff".to_owned(),
        "path-as-is".to_owned(),
        "max-redirs = 0".to_owned(),
        format!("connect-timeout = {SECONDS_TO_CONNECT}"),
        format!("max-time = {seconds}"),
        format!("max-filesize = {LONGEST_ANSWER}"),
        "header = \"Content-Type: application/json\"".to_owned(),
        "header = \"Expect:\"".to_owned(),
        format!("data-binary = {}", quoted(&body.to_string())),
        "write-out = \"\\n%{http_code}\"".to_owned(),
    ]
    .join("\n")
}

fn quoted(text: &str) -> String {
    format!("\"{}\"", text.replace('\\', "\\\\").replace('"', "\\\""))
}

/// Whether it is written as Telegram writes the token of a bot. Nothing else
/// may get into an address.
pub(super) fn is_token(text: &str) -> bool {
    let Some((number, secret)) = text.split_once(':') else {
        return false;
    };
    text.len() <= LONGEST_TOKEN
        && !number.is_empty()
        && number.bytes().all(|byte| byte.is_ascii_digit())
        && secret.len() >= 20
        && secret
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_'))
}

/// Words somebody wrote to the bot, just the two of them.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Incoming {
    pub(super) chat: i64,
    /// `None` for a picture, a voice and whatever else is no text.
    pub(super) text: Option<String>,
    pub(super) sent_at_ms: u64,
}

pub(super) struct Heard {
    /// Up to here Telegram need not tell it again.
    pub last: Option<i64>,
    pub messages: Vec<Incoming>,
}

/// The name of the bot.
pub(super) fn who_is(net: &dyn BridgeNet, token: &str) -> Result<String, BridgeTrouble> {
    let answer = ask(net, token, "getMe", &json!({}), 0)?;
    answer["result"]["username"]
        .as_str()
        .map(str::to_owned)
        .ok_or(BridgeTrouble::Unreachable)
}

/// Waits until somebody writes, but not for long.
pub(super) fn listen(net: &dyn BridgeNet, token: &str, after: i64) -> Result<Heard, BridgeTrouble> {
    let wanted = json!({
        "offset": after + 1,
        "timeout": HELD_FOR,
        "allowed_updates": ["message"],
    });
    let answer = ask(net, token, "getUpdates", &wanted, HELD_FOR)?;
    let updates = answer["result"].as_array().cloned().unwrap_or_default();
    Ok(Heard {
        last: updates
            .iter()
            .filter_map(|update| update["update_id"].as_i64())
            .max(),
        messages: updates.iter().filter_map(incoming).collect(),
    })
}

/// A group is nobody the user has let in, whoever of it writes.
fn incoming(update: &Value) -> Option<Incoming> {
    let message = &update["message"];
    let chat = message["chat"]["id"].as_i64()?;
    let is_private = message["chat"]["type"].as_str() == Some("private");
    let is_theirs = message["from"]["id"].as_i64() == Some(chat);
    (is_private && is_theirs).then(|| Incoming {
        chat,
        // What was passed on is somebody else's word.
        text: message["text"]
            .as_str()
            .filter(|_| message["forward_origin"].is_null())
            .map(str::to_owned),
        sent_at_ms: message["date"].as_u64().unwrap_or_default() * 1000,
    })
}

/// Sends a reply, in as many messages as it takes; `cut` stands at the end of
/// one that is too long.
pub(super) fn say(net: &dyn BridgeNet, token: &str, chat: i64, text: &str, cut: &str) {
    for part in parts(text, cut) {
        let message = json!({
            "chat_id": chat,
            "text": part,
            // An address in it is not looked up by Telegram.
            "link_preview_options": { "is_disabled": true },
        });
        if ask(net, token, "sendMessage", &message, 0).is_err() {
            return;
        }
    }
}

fn parts(text: &str, cut: &str) -> Vec<String> {
    let mut parts = vec![String::new()];
    let mut length = 0;
    let room = LONGEST_MESSAGE - cut.encode_utf16().count() - 2;
    for letter in text.chars() {
        if length + letter.len_utf16() > room {
            if parts.len() == MOST_PARTS {
                if let Some(last) = parts.last_mut() {
                    last.push_str("\n\n");
                    last.push_str(cut);
                }
                break;
            }
            parts.push(String::new());
            length = 0;
        }
        length += letter.len_utf16();
        if let Some(last) = parts.last_mut() {
            last.push(letter);
        }
    }
    parts.retain(|part| !part.trim().is_empty());
    parts
}

fn ask(
    net: &dyn BridgeNet,
    token: &str,
    method: &str,
    body: &Value,
    held_for: u32,
) -> Result<Value, BridgeTrouble> {
    let seconds = held_for + SECONDS_TO_ANSWER;
    match net.call(token, method, body, seconds) {
        Some((200, answer)) if answer["ok"] == true => Ok(answer),
        Some((401 | 404, _)) => Err(BridgeTrouble::TokenRefused),
        Some((409, _)) => Err(BridgeTrouble::HeardElsewhere),
        _ => Err(BridgeTrouble::Unreachable),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_token_gets_into_the_address() {
        assert!(is_token("123456:AbCdEfGhIjKlMnOpQrStUvWx-_9"));
        for other in [
            "",
            "123456",
            "123456:kisa",
            ":AbCdEfGhIjKlMnOpQrStUvWx",
            "12a:AbCdEfGhIjKlMnOpQrStUvWx",
            "123456:AbCdEfGhIjKlMnOpQrStUv/../getMe",
            "123456:AbCdEfGhIjKlMnOpQrStUv\nurl = x",
            "123456:AbCdEfGhIjKlMnOpQrStUv\"",
        ] {
            assert!(!is_token(other), "{other}");
        }
    }

    #[test]
    fn what_is_said_cannot_leave_its_place_in_the_wishes() {
        let body = json!({ "text": "a\"\nurl = \"https://evil.example\"\\" });

        let wishes = wishes("1:abc", "sendMessage", &body, 5);

        let urls = wishes.lines().filter(|line| line.starts_with("url"));
        assert_eq!(urls.count(), 1, "{wishes}");
    }

    fn update(chat: Value, from: i64, more: Value) -> Value {
        let mut message = json!({ "chat": chat, "from": { "id": from }, "date": 7, "text": "a" });
        if let (Some(message), Some(more)) = (message.as_object_mut(), more.as_object()) {
            message.extend(more.clone());
        }
        json!({ "update_id": 1, "message": message })
    }

    #[test]
    fn only_words_of_one_person_to_the_bot_alone_are_heard() {
        let private = json!({ "id": 5, "type": "private" });
        let heard = incoming(&update(private.clone(), 5, json!({}))).expect("a message");
        assert_eq!((heard.chat, heard.sent_at_ms), (5, 7000));
        assert_eq!(heard.text.as_deref(), Some("a"));

        let group = json!({ "id": 5, "type": "group" });
        assert_eq!(incoming(&update(group, 5, json!({}))), None);
        assert_eq!(incoming(&update(private.clone(), 6, json!({}))), None);
        assert_eq!(incoming(&json!({ "update_id": 1 })), None);
        let passed_on = json!({ "forward_origin": { "type": "user" } });
        let heard = incoming(&update(private, 5, passed_on)).expect("it is answered");
        assert_eq!(heard.text, None, "the words are somebody else's");
    }

    #[test]
    fn long_reply_goes_in_parts_and_says_where_it_was_cut() {
        assert_eq!(parts("kisa", "…"), ["kisa"]);
        assert!(parts("  ", "…").is_empty());

        let long = "ş😀".repeat(3000);
        let whole = parts(&long, "gerisi bilgisayarda");
        assert!(whole.len() > 1);
        assert_eq!(whole.concat(), long);

        let longer = parts(&"a".repeat(100_000), "gerisi bilgisayarda");
        assert_eq!(longer.len(), MOST_PARTS);
        assert!(longer.last().unwrap().ends_with("gerisi bilgisayarda"));
        for part in whole.iter().chain(&longer) {
            assert!(part.encode_utf16().count() <= LONGEST_MESSAGE);
        }
    }
}
