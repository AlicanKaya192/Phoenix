//! Masks secrets and machine identifiers before a recorded stream is written
//! to a cassette file.

use regex::{NoExpand, Regex};
use serde_json::{Map, Value};

const SECRET_MASK: &str = "<SECRET>";
const IDENTIFIER_MASK: &str = "<ID>";
const ACCOUNT_MASK: &str = "<ACCOUNT>";
/// Fields that describe the recording user's account (plan, quota, credential
/// lifetime). Everything below them is neutralized.
const ACCOUNT_KEYS: [&str; 5] = [
    "authMode",
    "credential_expires_at",
    "planType",
    "rate_limit_info",
    "rateLimits",
];

/// Order matters: secrets are masked before the looser address patterns.
const PATTERNS: &[(&str, &str)] = &[
    (r"sk-[A-Za-z0-9_-]{20,}", SECRET_MASK),
    (r"gh[pousr]_[A-Za-z0-9]{20,}", SECRET_MASK),
    (r"Bearer\s+[A-Za-z0-9._~+/-]{20,}=*", SECRET_MASK),
    (
        r"eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}",
        SECRET_MASK,
    ),
    (r"\b(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}\b", "<MAC>"),
    // IPv4 only; IPv6 is not covered by this spike.
    (r"\b(?:\d{1,3}\.){3}\d{1,3}\b", "<IP>"),
    (r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", "<EMAIL>"),
];

/// Replaces secrets, network addresses and caller-supplied identifiers.
pub struct Redactor {
    rules: Vec<(Regex, &'static str)>,
}

impl Redactor {
    /// `identifiers` are literal values tied to this machine or its user
    /// (user name, computer name); they are matched case-insensitively.
    pub fn new(identifiers: &[&str]) -> Self {
        let fixed = PATTERNS
            .iter()
            .map(|(pattern, mask)| (compile(pattern), *mask));
        let literal = identifiers
            .iter()
            .filter(|identifier| !identifier.is_empty())
            .map(|identifier| {
                (
                    compile(&format!("(?i){}", regex::escape(identifier))),
                    IDENTIFIER_MASK,
                )
            });
        Self {
            rules: fixed.chain(literal).collect(),
        }
    }

    /// Masks every string inside one JSON line; a line that is not JSON is
    /// masked as plain text.
    pub fn redact_line(&self, line: &str) -> String {
        match serde_json::from_str::<Value>(line) {
            Ok(value) => self.redact_value(value).to_string(),
            Err(_) => self.redact_text(line),
        }
    }

    fn redact_value(&self, value: Value) -> Value {
        match value {
            Value::String(text) => Value::String(self.redact_text(&text)),
            Value::Array(items) => items
                .into_iter()
                .map(|item| self.redact_value(item))
                .collect(),
            Value::Object(fields) => Value::Object(
                fields
                    .into_iter()
                    .map(|(key, field)| {
                        let masked = if ACCOUNT_KEYS.contains(&key.as_str()) {
                            neutralize(field)
                        } else {
                            self.redact_value(field)
                        };
                        (self.redact_text(&key), masked)
                    })
                    .collect::<Map<_, _>>(),
            ),
            other => other,
        }
    }

    fn redact_text(&self, text: &str) -> String {
        self.rules
            .iter()
            .fold(text.to_owned(), |masked, (pattern, mask)| {
                pattern.replace_all(&masked, NoExpand(mask)).into_owned()
            })
    }
}

/// Replaces every value with a neutral one of the same JSON type, so a
/// cassette keeps its structure without the recorded account's data.
fn neutralize(value: Value) -> Value {
    match value {
        Value::String(_) => Value::String(ACCOUNT_MASK.to_owned()),
        Value::Number(_) => Value::from(0),
        Value::Bool(_) => Value::Bool(false),
        Value::Array(items) => items.into_iter().map(neutralize).collect(),
        Value::Object(fields) => Value::Object(
            fields
                .into_iter()
                .map(|(key, field)| (key, neutralize(field)))
                .collect::<Map<_, _>>(),
        ),
        Value::Null => Value::Null,
    }
}

fn compile(pattern: &str) -> Regex {
    Regex::new(pattern).expect("redaction pattern is valid")
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{Value, json};

    fn redact_value(redactor: &Redactor, value: Value) -> Value {
        let line = redactor.redact_line(&value.to_string());
        serde_json::from_str(&line).expect("redacted line stays valid JSON")
    }

    #[test]
    fn masks_api_key_inside_json_string() {
        let key = format!("sk-ant-api03-{}", "A".repeat(40));
        let out = redact_value(
            &Redactor::new(&[]),
            json!({ "text": format!("key is {key}") }),
        );
        assert_eq!(out, json!({ "text": "key is <SECRET>" }));
    }

    #[test]
    fn masks_github_token_bearer_header_and_jwt() {
        let token = format!("ghp_{}", "a".repeat(36));
        let bearer = format!("Bearer {}", "b".repeat(32));
        let jwt = format!("eyJ{0}.{0}.{0}", "c".repeat(12));
        let out = redact_value(&Redactor::new(&[]), json!([token, bearer, jwt]));
        assert_eq!(out, json!(["<SECRET>", "<SECRET>", "<SECRET>"]));
    }

    #[test]
    fn masks_ip_mac_and_email() {
        let out = redact_value(
            &Redactor::new(&[]),
            json!({ "a": "host 192.168.1.24 up", "b": "aa:bb:cc:dd:ee:ff", "c": "mail someone@example.com" }),
        );
        assert_eq!(
            out,
            json!({ "a": "host <IP> up", "b": "<MAC>", "c": "mail <EMAIL>" })
        );
    }

    #[test]
    fn keeps_three_part_version_numbers() {
        let out = redact_value(&Redactor::new(&[]), json!({ "version": "2.1.332" }));
        assert_eq!(out, json!({ "version": "2.1.332" }));
    }

    #[test]
    fn masks_identifier_case_insensitively_in_windows_path() {
        let out = redact_value(
            &Redactor::new(&["Jane"]),
            json!({ "cwd": "C:\\Users\\jane\\Desktop\\proje ığüşöç" }),
        );
        assert_eq!(
            out,
            json!({ "cwd": "C:\\Users\\<ID>\\Desktop\\proje ığüşöç" })
        );
    }

    #[test]
    fn masks_identifier_in_object_keys_and_nested_values() {
        let out = redact_value(
            &Redactor::new(&["DESKTOP-TEST01"]),
            json!({ "desktop-test01": { "list": [{ "host": "DESKTOP-TEST01" }] } }),
        );
        assert_eq!(out, json!({ "<ID>": { "list": [{ "host": "<ID>" }] } }));
    }

    #[test]
    fn empty_identifier_is_ignored() {
        let out = redact_value(&Redactor::new(&[""]), json!({ "text": "unchanged" }));
        assert_eq!(out, json!({ "text": "unchanged" }));
    }

    #[test]
    fn masks_plain_text_when_line_is_not_json() {
        let key = format!("sk-{}", "Z".repeat(30));
        let out = Redactor::new(&[]).redact_line(&format!("not json {key}"));
        assert_eq!(out, "not json <SECRET>");
    }

    #[test]
    fn neutralizes_account_values_but_keeps_their_shape() {
        let out = redact_value(
            &Redactor::new(&[]),
            json!({
                "session_id": "abc",
                "credential_expires_at": "2030-01-01T00:00:00Z",
                "rate_limit_info": {
                    "status": "allowed",
                    "resetsAt": 1797627600,
                    "isUsingOverage": true,
                    "note": null,
                    "unifiedWindows": { "five_hour": { "utilization": 0.51 } }
                },
                "params": { "planType": "free", "authMode": "chatgpt", "rateLimits": { "primary": [{ "usedPercent": 12 }] } }
            }),
        );
        assert_eq!(
            out,
            json!({
                "session_id": "abc",
                "credential_expires_at": "<ACCOUNT>",
                "rate_limit_info": {
                    "status": "<ACCOUNT>",
                    "resetsAt": 0,
                    "isUsingOverage": false,
                    "note": null,
                    "unifiedWindows": { "five_hour": { "utilization": 0 } }
                },
                "params": { "planType": "<ACCOUNT>", "authMode": "<ACCOUNT>", "rateLimits": { "primary": [{ "usedPercent": 0 }] } }
            })
        );
    }
}
