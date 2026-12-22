//! Hides secret-shaped text before it reaches the event log, the journal or
//! a client.

use regex::{Captures, Regex};
use serde_json::Value;
use std::borrow::Cow;
use std::sync::LazyLock;

/// What a masked secret is replaced with. Language-neutral on purpose.
pub const MASK: &str = "••••••••";

/// Token formats that are secrets wherever they appear.
const TOKEN_PATTERNS: &[&str] = &[
    // Private key blocks, including the lines between the markers.
    r"-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----",
    // Anthropic and OpenAI API keys.
    r"\bsk-[A-Za-z0-9_-]{20,}",
    // GitHub tokens.
    r"\bgh[pousr]_[A-Za-z0-9]{30,}",
    r"\bgithub_pat_[A-Za-z0-9_]{22,}",
    // AWS access key ids.
    r"\bAKIA[0-9A-Z]{16}\b",
    // Slack tokens.
    r"\bxox[abprs]-[A-Za-z0-9-]{10,}",
    // Google API keys.
    r"\bAIza[0-9A-Za-z_-]{35}",
    // JSON Web Tokens.
    r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}",
];

/// `Authorization: Bearer <token>`; the scheme stays, the token goes.
const BEARER_PATTERN: &str = r"(?i)\b(bearer\s+)[A-Za-z0-9._~+/-]{20,}=*";

/// `Authorization: Basic <name and password in base64>`. Only after the
/// header's name, as "basic" is also an ordinary word.
const BASIC_PATTERN: &str =
    r#"(?i)\b(authorization["']?\s*[:=]\s*["']?basic\s+)[A-Za-z0-9+/_-]{4,}=*"#;

/// `name = value` where the name ends in a word that says the value is a
/// secret (`API_KEY`, `client_secret`, `db_parola`). The name and the
/// separator stay readable; only the value is hidden. Names that merely
/// contain such a word (`max_tokens`, `tokenizer`) are left alone.
const ASSIGNMENT_PATTERN: &str = concat!(
    r"(?i)\b([A-Za-z0-9_-]*(?:api[_-]?key|secret(?:[_-]?key)?|token|password|passwd|parola|şifre|sifre)",
    r#"["']?\s*[:=]\s*)("[^"\n]{6,}"|'[^'\n]{6,}'|[^\s"',;]{6,})"#,
);

static TOKENS: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(&TOKEN_PATTERNS.join("|")).expect("token patterns compile"));
static BEARER: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(BEARER_PATTERN).expect("bearer pattern compiles"));
static BASIC: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(BASIC_PATTERN).expect("basic pattern compiles"));
static ASSIGNMENT: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(ASSIGNMENT_PATTERN).expect("assignment pattern compiles"));

/// Returns `text` with every secret-shaped part replaced by [`MASK`].
pub fn mask_secrets(text: &str) -> Cow<'_, str> {
    let keep_prefix = |captures: &Captures| format!("{}{MASK}", &captures[1]);
    let masked = TOKENS.replace_all(text, MASK);
    let masked = replace_owned(masked, &BEARER, keep_prefix);
    let masked = replace_owned(masked, &BASIC, keep_prefix);
    replace_owned(masked, &ASSIGNMENT, keep_prefix)
}

/// Where the first secret-shaped part of `text` begins, in bytes; `None`
/// exactly when [`mask_secrets`] would leave the text as it is.
pub fn first_secret(text: &str) -> Option<usize> {
    let token = TOKENS.find(text).map(|found| found.start());
    // Their first group is the readable part before the secret.
    let named = [&*BEARER, &*BASIC, &*ASSIGNMENT]
        .into_iter()
        .filter_map(|pattern| Some(pattern.captures(text)?.get(1)?.end()));
    token.into_iter().chain(named).min()
}

/// Masks every string inside a JSON value, object keys included.
pub fn mask_json(value: &mut Value) {
    match value {
        Value::String(text) => {
            if let Cow::Owned(masked) = mask_secrets(text) {
                *text = masked;
            }
        }
        Value::Array(items) => items.iter_mut().for_each(mask_json),
        Value::Object(fields) => {
            let masked_fields = std::mem::take(fields)
                .into_iter()
                .map(|(key, mut field)| {
                    mask_json(&mut field);
                    (mask_secrets(&key).into_owned(), field)
                })
                .collect();
            *fields = masked_fields;
        }
        Value::Null | Value::Bool(_) | Value::Number(_) => {}
    }
}

fn replace_owned<'t>(
    text: Cow<'t, str>,
    pattern: &Regex,
    replacement: impl Fn(&Captures) -> String,
) -> Cow<'t, str> {
    match pattern.replace_all(&text, replacement) {
        Cow::Borrowed(_) => text,
        Cow::Owned(replaced) => Cow::Owned(replaced),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    /// Secret-shaped samples; none of them is a real credential.
    const SECRET_SAMPLES: &[&str] = &[
        "sk-ant-api03-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789",
        "sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789",
        "ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789",
        "github_pat_11ABCDEFG0AbCdEfGhIjKl_MnOpQrStUvWxYz",
        "AKIAIOSFODNN7EXAMPLE",
        "xoxb-123456789012-AbCdEfGhIjKl",
        "AIzaSyA1234567890abcdefghijklmnopqrstuv",
        "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlLXBhcnQ",
    ];

    #[test]
    fn every_known_token_format_is_masked() {
        for secret in SECRET_SAMPLES {
            let text = format!("önce {secret} sonra");
            assert_eq!(
                mask_secrets(&text),
                format!("önce {MASK} sonra"),
                "{secret}"
            );
        }
    }

    #[test]
    fn first_secret_is_told_by_where_it_begins() {
        for secret in SECRET_SAMPLES {
            let text = format!("önce {secret} sonra {secret}");
            assert_eq!(first_secret(&text), Some("önce ".len()), "{secret}");
        }
        for (text, before) in [
            ("a\nparola:\n  hunter2hunter2", "a\nparola:\n  "),
            (
                "Authorization: Bearer abcdefghijklmnopqrstuvwxyz012345",
                "Authorization: Bearer ",
            ),
            ("Authorization: Basic YWQ6cGFyb2xh", "Authorization: Basic "),
        ] {
            assert_eq!(first_secret(text), Some(before.len()), "{text}");
        }
        assert_eq!(first_secret("password reset page"), None);
    }

    #[test]
    fn private_key_block_is_masked_as_a_whole() {
        let text = "a\n-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaA==\nAAAA\n-----END OPENSSH PRIVATE KEY-----\nz";
        assert_eq!(mask_secrets(text), format!("a\n{MASK}\nz"));
    }

    #[test]
    fn bearer_token_is_masked_and_the_scheme_stays() {
        let masked = mask_secrets("Authorization: Bearer abcdefghijklmnopqrstuvwxyz012345");
        assert_eq!(masked, format!("Authorization: Bearer {MASK}"));
    }

    #[test]
    fn basic_credentials_are_masked_and_the_scheme_stays() {
        for (text, expected) in [
            (
                "> Authorization: Basic YWQ6cGFyb2xh",
                format!("> Authorization: Basic {MASK}"),
            ),
            (
                "authorization=basic YTpi",
                format!("authorization=basic {MASK}"),
            ),
            (
                r#"{"Authorization": "Basic YWQ6cGFyb2xhMQ=="}"#,
                format!(r#"{{"Authorization": "Basic {MASK}"}}"#),
            ),
        ] {
            assert_eq!(mask_secrets(text), expected, "{text}");
        }
        assert_eq!(
            mask_secrets("a basic understanding"),
            "a basic understanding"
        );
    }

    #[test]
    fn assigned_secret_is_masked_and_its_name_stays() {
        let cases = [
            ("API_KEY=hunter2hunter2", format!("API_KEY={MASK}")),
            ("password: \"correct horse\"", format!("password: {MASK}")),
            ("db_parola = 'çok gizli'", format!("db_parola = {MASK}")),
            (
                "{\"client_secret\": \"abc123def\"}",
                format!("{{\"client_secret\": {MASK}}}"),
            ),
        ];
        for (text, expected) in cases {
            assert_eq!(mask_secrets(text), expected, "{text}");
        }
    }

    #[test]
    fn ordinary_text_is_returned_untouched() {
        let texts = [
            "pytest tests/test_geri_tusu.py -q",
            "The token bucket refills every second.",
            "password reset page",
            "commit 098fb37a1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f",
            "max_tokens=128000",
            "tokenizer = AutoTokenizer.from_pretrained(name)",
        ];
        for text in texts {
            assert!(matches!(mask_secrets(text), Cow::Borrowed(_)), "{text}");
        }
    }

    #[test]
    fn json_strings_are_masked_at_any_depth() {
        let mut value = json!({
            "command": "curl -H 'Authorization: Bearer abcdefghijklmnopqrstuvwxyz012345'",
            "nested": [{"env": "TOKEN=abcdef123456"}, 7, null],
        });
        mask_json(&mut value);
        assert_eq!(
            value,
            json!({
                "command": format!("curl -H 'Authorization: Bearer {MASK}'"),
                "nested": [{"env": format!("TOKEN={MASK}")}, 7, null],
            })
        );
    }
}
