//! Hides secret-shaped text before it reaches the event log, the journal or
//! a client.

use regex::{Captures, Regex};
use serde_json::Value;
use std::borrow::Cow;
use std::sync::LazyLock;

/// What a masked secret is replaced with. Language-neutral on purpose.
pub const MASK: &str = "••••••••";

/// Where a token may begin: at the start of a word, or right after a line
/// break written as `\n`, whose letter would count as part of the word.
const WORD_START: &str = r"\\(?:[nrt]|u[0-9A-Fa-f]{4})|\b";

/// Private key blocks, including the lines between the markers.
const PRIVATE_KEY_PATTERN: &str =
    r"-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----";

/// Token formats that are secrets wherever they appear.
const TOKEN_PATTERNS: &[&str] = &[
    // Anthropic and OpenAI API keys.
    r"sk-[A-Za-z0-9_-]{20,}",
    // GitHub tokens.
    r"gh[pousr]_[A-Za-z0-9]{30,}",
    r"github_pat_[A-Za-z0-9_]{22,}",
    // AWS access key ids.
    r"AKIA[0-9A-Z]{16}\b",
    // Slack tokens.
    r"xox[abprs]-[A-Za-z0-9-]{10,}",
    // Google API keys.
    r"AIza[0-9A-Za-z_-]{35}",
    // Keys of Phoenix's own local API.
    r"phx_[a-z]+_[A-Za-z0-9]{40,}",
    // JSON Web Tokens.
    r"eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}",
];

/// `Authorization: Bearer <token>`; the scheme stays, the token goes.
const BEARER_PATTERN: &str = r"bearer\s+)[A-Za-z0-9._~+/-]{20,}=*";

/// `Authorization: Basic <name and password in base64>`. Only after the
/// header's name, as "basic" is also an ordinary word.
const BASIC_PATTERN: &str = r#"authorization["']?\s*[:=]\s*["']?basic\s+)[A-Za-z0-9+/_-]{4,}=*"#;

/// `name = value` where the name ends in a word that says the value is a
/// secret (`API_KEY`, `client_secret`, `db_parola`). The name and the
/// separator stay readable; only the value is hidden. Names that merely
/// contain such a word (`max_tokens`, `tokenizer`) are left alone.
const ASSIGNMENT_PATTERN: &str = concat!(
    r"(?i)\b([A-Za-z0-9_-]*(?:api[_-]?key|secret(?:[_-]?key)?|token|password|passwd|parola|şifre|sifre)",
    r#"["']?\s*[:=]\s*)("[^"\n]{6,}"|'[^'\n]{6,}'|[^\s"',;]{6,})"#,
);

static TOKENS: LazyLock<Regex> = LazyLock::new(|| {
    let tokens = TOKEN_PATTERNS.join("|");
    Regex::new(&format!("({WORD_START})(?:{tokens})|{PRIVATE_KEY_PATTERN}"))
        .expect("token patterns compile")
});
static BEARER: LazyLock<Regex> = LazyLock::new(|| after_word_start(BEARER_PATTERN));
static BASIC: LazyLock<Regex> = LazyLock::new(|| after_word_start(BASIC_PATTERN));
static ASSIGNMENT: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(ASSIGNMENT_PATTERN).expect("assignment pattern compiles"));

/// `rest` closes the group of what stays readable, which opens here.
fn after_word_start(rest: &str) -> Regex {
    Regex::new(&format!("(?i)((?:{WORD_START}){rest}")).expect("header patterns compile")
}

/// Returns `text` with every secret-shaped part replaced by [`MASK`].
pub fn mask_secrets(text: &str) -> Cow<'_, str> {
    let keep_prefix = |captures: &Captures| {
        let readable = captures.get(1).map_or("", |group| group.as_str());
        format!("{readable}{MASK}")
    };
    let masked = TOKENS.replace_all(text, keep_prefix);
    let masked = replace_owned(masked, &BEARER, keep_prefix);
    let masked = replace_owned(masked, &BASIC, keep_prefix);
    replace_owned(masked, &ASSIGNMENT, keep_prefix)
}

/// Where the first secret-shaped part of `text` begins, in bytes; `None`
/// exactly when [`mask_secrets`] would leave the text as it is.
pub fn first_secret(text: &str) -> Option<usize> {
    // Their first group is what stays readable before the secret; a private
    // key block has nothing before it.
    [&*TOKENS, &*BEARER, &*BASIC, &*ASSIGNMENT]
        .into_iter()
        .filter_map(|pattern| {
            let found = pattern.captures(text)?;
            let readable = found.get(1).map(|group| group.end());
            readable.or_else(|| found.get(0).map(|whole| whole.start()))
        })
        .min()
}

/// Whether a secret is still readable in `text`. Unlike [`first_secret`] it
/// takes text that went through the mask for what it is: `password: ••••••••`
/// looks like an assigned secret itself.
pub fn holds_secret(text: &str) -> bool {
    [&*TOKENS, &*BEARER, &*BASIC, &*ASSIGNMENT]
        .into_iter()
        .any(|pattern| {
            pattern.captures_iter(text).any(|found| {
                let readable = found.get(1).map_or(0, |group| group.len());
                let secret = &found[0][readable..];
                !secret.trim_start_matches(['"', '\'']).starts_with(MASK)
            })
        })
}

/// The same for every string inside a JSON value, object keys included.
pub fn json_holds_secret(value: &Value) -> bool {
    match value {
        Value::String(text) => holds_secret(text),
        Value::Array(items) => items.iter().any(json_holds_secret),
        Value::Object(fields) => fields
            .iter()
            .any(|(key, field)| holds_secret(key) || json_holds_secret(field)),
        Value::Null | Value::Bool(_) | Value::Number(_) => false,
    }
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
        "phx_read_0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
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

    /// Text that holds other text as code writes it, such as a file of JSON.
    #[test]
    fn secret_right_after_an_escaped_line_break_is_masked_too() {
        let key = format!("sk-{}", "a1".repeat(12));
        for escape in ["\\n", "\\r\\n", "\\t", "\\u000a"] {
            for (secret, readable) in [
                (key.clone(), ""),
                (format!("AKIA{}", "A1".repeat(8)), ""),
                (format!("Bearer {}", "b2".repeat(12)), "Bearer "),
                (
                    format!("Authorization: Basic {}", "c3".repeat(6)),
                    "Authorization: Basic ",
                ),
            ] {
                let text = format!("ilk satır{escape}{secret}");

                assert_eq!(
                    mask_secrets(&text),
                    format!("ilk satır{escape}{readable}{MASK}"),
                    "{text}"
                );
                let begins = "ilk satır".len() + escape.len() + readable.len();
                assert_eq!(first_secret(&text), Some(begins), "{text}");
            }
        }
        // A backslash alone is a folder's, and so is what follows it.
        let path = r"C:\new\task-list";
        assert_eq!(mask_secrets(path), path);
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
    fn a_secret_is_seen_until_it_is_masked_and_not_after() {
        let private_key =
            "-----BEGIN OPENSSH PRIVATE KEY-----\nAAAA\n-----END OPENSSH PRIVATE KEY-----";
        let samples = SECRET_SAMPLES.iter().copied().chain([
            private_key,
            "Authorization: Bearer abcdefghijklmnopqrstuvwxyz012345",
            "Authorization: Basic YWQ6cGFyb2xh",
            "API_KEY=hunter2hunter2",
            "password: \"correct horse\"",
            "db_parola = 'çok gizli'",
            // The mask takes the brace for a part of the value the second
            // time, so masking again would change it.
            "{\"client_secret\": \"abc123def\"}",
            "TOKEN=abcdef123456 password=hunter2hunter2",
        ]);
        for sample in samples {
            assert!(holds_secret(sample), "{sample}");
            assert!(!holds_secret(&mask_secrets(sample)), "{sample}");
        }
        assert!(holds_secret(&format!(
            "a_token={MASK} b_token=hunter2hunter2"
        )));
        assert!(!holds_secret("password reset page"));
    }

    #[test]
    fn secret_is_seen_in_a_key_and_at_any_depth_of_json() {
        let secret = "TOKEN=abcdef123456";
        for value in [json!([{ "env": secret }]), json!({ secret: 1 })] {
            assert!(json_holds_secret(&value), "{value}");
            let mut masked = value;
            mask_json(&mut masked);
            assert!(!json_holds_secret(&masked), "{masked}");
        }
        // Masked by the name of the field only as text, never as JSON.
        assert!(!json_holds_secret(&json!({ "password": "hunter2" })));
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
