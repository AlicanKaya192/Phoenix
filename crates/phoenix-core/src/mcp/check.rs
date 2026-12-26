//! What a server may look like at all, whoever wrote it.

use crate::guidelines::is_invisible;
use crate::secret::is_variable_name;
use phoenix_platform::{OWN_VARIABLES, names_a_program};
use phoenix_protocol::{McpEndpoint, McpRefusal, McpServerDraft, SecretText};
use phoenix_store::{VALUE_LIMIT, mask_secrets};
use serde_json::json;
use std::borrow::Cow;
use std::collections::HashSet;

const NAME_LIMIT: usize = 32;
/// Command and arguments together, in characters.
const TEXT_LIMIT: usize = 8000;
/// Phoenix's own servers and those it adds later.
const RESERVED_PREFIX: &str = "phoenix";
/// Names the CLI itself refuses.
const RESERVED_NAMES: &[&str] = &["constructor", "prototype"];
const SECURE: &str = "https://";
const THIS_COMPUTER: &str = "http://127.0.0.1";
/// Beside letters and digits, what a header's name is made of.
const HEADER_NAME_MARKS: &str = "!#$%&'*+-.^_`|~";
/// What may stand in an address. `$` and braces are missing on purpose: the
/// CLI would put variables of its own environment in their place.
const ADDRESS_MARKS: &str = "-._~:/?#[]@!&'()*+,;=%";

/// Whether the server may be kept; `taken` are the names of the others.
pub(super) fn check<'a>(
    draft: &McpServerDraft,
    mut taken: impl Iterator<Item = &'a str>,
) -> Result<(), McpRefusal> {
    check_name(&draft.name)?;
    if taken.any(|name| name.eq_ignore_ascii_case(&draft.name)) {
        return Err(McpRefusal::NameTaken);
    }
    check_endpoint(&draft.endpoint)?;
    check_variables(draft)
}

/// One server name and one tool name make one tool of the agent's,
/// `mcp__<server>__<tool>`; it must not be readable in two ways.
pub(crate) fn check_name(name: &str) -> Result<(), McpRefusal> {
    let is_word = !name.is_empty()
        && name.len() <= NAME_LIMIT
        && name
            .chars()
            .all(|char| char.is_ascii_alphanumeric() || matches!(char, '-' | '_'));
    if !is_word || name.starts_with(['_', '-']) || name.ends_with('_') || name.contains("__") {
        return Err(McpRefusal::NameInvalid);
    }
    let lowered = name.to_ascii_lowercase();
    if lowered.starts_with(RESERVED_PREFIX) || RESERVED_NAMES.contains(&lowered.as_str()) {
        return Err(McpRefusal::NameReserved);
    }
    Ok(())
}

pub(crate) fn check_endpoint(endpoint: &McpEndpoint) -> Result<(), McpRefusal> {
    match endpoint {
        McpEndpoint::Command { command, args } => {
            if command.trim().is_empty() {
                return Err(McpRefusal::CommandMissing);
            }
            let words = || std::iter::once(command).chain(args);
            let length: usize = words().map(|word| word.chars().count()).sum();
            if length > TEXT_LIMIT || words().any(|word| word.chars().any(is_invisible)) {
                return Err(McpRefusal::TextInvalid);
            }
            if !names_a_program(command) {
                return Err(McpRefusal::CommandNotAbsolute);
            }
        }
        McpEndpoint::Address { url } => {
            if !is_allowed_address(url) {
                return Err(McpRefusal::AddressNotAllowed);
            }
        }
    }
    if holds_a_secret(endpoint) {
        return Err(McpRefusal::SecretInText);
    }
    Ok(())
}

/// `https://<host>…`, or `http://127.0.0.1…` and no other spelling of this
/// computer: another name could lead elsewhere.
pub(super) fn is_allowed_address(url: &str) -> bool {
    let is_plain = url
        .chars()
        .all(|char| char.is_ascii_alphanumeric() || ADDRESS_MARKS.contains(char));
    if !is_plain || url.len() > TEXT_LIMIT {
        return false;
    }
    if let Some(rest) = url.strip_prefix(THIS_COMPUTER) {
        let (authority, _) = split_authority(rest);
        return authority.is_empty() || authority.strip_prefix(':').is_some_and(is_port);
    }
    let Some(rest) = url.strip_prefix(SECURE) else {
        return false;
    };
    let (authority, _) = split_authority(rest);
    let (host, port) = match authority.rsplit_once(':') {
        Some((host, port)) if !port.ends_with(']') => (host, Some(port)),
        _ => (authority, None),
    };
    let is_name = host
        .chars()
        .all(|char| char.is_ascii_alphanumeric() || matches!(char, '-' | '.'));
    let is_ipv6 = host
        .strip_prefix('[')
        .and_then(|host| host.strip_suffix(']'))
        .is_some_and(|host| host.parse::<std::net::Ipv6Addr>().is_ok());
    !host.is_empty() && (is_name || is_ipv6) && port.is_none_or(is_port)
}

/// The host and port, and what follows them.
fn split_authority(rest: &str) -> (&str, &str) {
    rest.split_at(rest.find(['/', '?', '#']).unwrap_or(rest.len()))
}

fn is_port(text: &str) -> bool {
    text.chars().all(|char| char.is_ascii_digit()) && text.parse::<u16>().is_ok_and(|port| port > 0)
}

/// A definition is shown, stored and, once it runs, readable by every
/// program here; a secret belongs in a variable.
fn holds_a_secret(endpoint: &McpEndpoint) -> bool {
    let is_secret = |text: &str| matches!(mask_secrets(text), Cow::Owned(_));
    if let McpEndpoint::Command { command, args } = endpoint {
        // `--token value`, which reads as an assignment only when joined.
        let before = std::iter::once(command).chain(args);
        let is_given = before
            .zip(args)
            .any(|(name, value)| name.starts_with('-') && is_secret(&format!("{name}={value}")));
        if is_given || args.iter().any(|argument| is_secret(argument)) {
            return true;
        }
    }
    // As the store would mask it.
    is_secret(&json!(endpoint).to_string())
}

fn check_variables(draft: &McpServerDraft) -> Result<(), McpRefusal> {
    let is_header = matches!(draft.endpoint, McpEndpoint::Address { .. });
    let mut seen = HashSet::new();
    for variable in &draft.variables {
        let name = || variable.name.clone();
        let upper = variable.name.to_ascii_uppercase();
        let is_valid = if is_header {
            is_header_name(&variable.name)
        } else {
            is_variable_name(&variable.name) && !upper.starts_with(OWN_VARIABLES)
        };
        if !is_valid {
            return Err(McpRefusal::VariableInvalid { name: name() });
        }
        // Windows and HTTP both take two spellings for one name.
        if !seen.insert(upper) {
            return Err(McpRefusal::VariableRepeated { name: name() });
        }
        if let Some(SecretText(value)) = &variable.value {
            let has_line_break = value.contains(['\r', '\n']);
            if value.len() > VALUE_LIMIT || value.contains('\0') || (is_header && has_line_break) {
                return Err(McpRefusal::ValueInvalid { name: name() });
            }
        }
    }
    Ok(())
}

fn is_header_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= NAME_LIMIT * 2
        && name
            .chars()
            .all(|char| char.is_ascii_alphanumeric() || HEADER_NAME_MARKS.contains(char))
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_protocol::McpVariable;

    fn command(command: &str, args: &[&str]) -> McpEndpoint {
        McpEndpoint::Command {
            command: command.to_owned(),
            args: args.iter().map(|arg| (*arg).to_owned()).collect(),
        }
    }

    fn address(url: &str) -> McpEndpoint {
        McpEndpoint::Address {
            url: url.to_owned(),
        }
    }

    fn draft(name: &str, endpoint: McpEndpoint, variables: &[(&str, &str)]) -> McpServerDraft {
        McpServerDraft {
            name: name.to_owned(),
            endpoint,
            variables: variables
                .iter()
                .map(|(name, value)| McpVariable {
                    name: (*name).to_owned(),
                    value: Some(SecretText((*value).to_owned())),
                })
                .collect(),
        }
    }

    fn verdict(draft: &McpServerDraft) -> Result<(), McpRefusal> {
        check(draft, ["odyssey-db"].into_iter())
    }

    #[test]
    fn name_that_could_pass_for_another_server_or_tool_is_refused() {
        let named = |name: &str| verdict(&draft(name, command("db", &[]), &[]));

        for name in ["db", "log_okuyucu", "a-1", "Belge"] {
            assert_eq!(named(name), Ok(()), "{name}");
        }
        let long = "a".repeat(NAME_LIMIT + 1);
        for name in ["", "a b", "çizici", "a__b", "_a", "a_", "a/b", "-a", &long] {
            assert_eq!(named(name), Err(McpRefusal::NameInvalid), "{name}");
        }
        for name in [
            "phoenix",
            "Phoenix",
            "phoenix-vault",
            "PHOENIX-notlar",
            "constructor",
        ] {
            assert_eq!(named(name), Err(McpRefusal::NameReserved), "{name}");
        }
        assert_eq!(named("Odyssey-DB"), Err(McpRefusal::NameTaken));
    }

    #[test]
    fn only_secure_addresses_and_this_computer_are_allowed() {
        for url in [
            "https://ornek.test",
            "https://ornek.test:8443/mcp?a=1&b=2",
            "https://[2001:db8::1]:8443/mcp",
            "http://127.0.0.1",
            "http://127.0.0.1:3000/mcp",
        ] {
            assert_eq!(check_endpoint(&address(url)), Ok(()), "{url}");
        }
        for url in [
            "",
            "ornek.test",
            "http://ornek.test",
            "http://localhost:3000",
            "http://127.0.0.1.ornek.test",
            "http://127.0.0.1@ornek.test/",
            "http://127.0.0.1:3000@ornek.test/",
            "http://127.0.0.1:0",
            "http://127.0.0.1:99999",
            "https://",
            "https:///mcp",
            "https://ad:parola@ornek.test/",
            "https://ornek.test:/",
            "https://ornek.test/${PHOENIX_BROKER_TOKEN}",
            "https://ornek.test/a b",
            "https://ornek.test\\@x",
            "file:///etc/passwd",
            "ws://127.0.0.1:3000",
        ] {
            assert_eq!(
                check_endpoint(&address(url)),
                Err(McpRefusal::AddressNotAllowed),
                "{url}"
            );
        }
    }

    #[test]
    fn command_is_one_program_whose_text_can_all_be_seen() {
        assert_eq!(check_endpoint(&command("npx", &["-y", ""])), Ok(()));
        assert_eq!(
            check_endpoint(&command(" ", &[])),
            Err(McpRefusal::CommandMissing)
        );
        assert_eq!(
            check_endpoint(&command("./server", &[])),
            Err(McpRefusal::CommandNotAbsolute)
        );
        let long = "a".repeat(TEXT_LIMIT);
        for argument in ["a\nb", "a\u{202e}b", "a\u{200b}", "a\0", &long] {
            assert_eq!(
                check_endpoint(&command("db", &[argument])),
                Err(McpRefusal::TextInvalid),
                "{argument:?}"
            );
        }
    }

    #[test]
    fn secret_in_the_command_or_address_is_sent_to_a_variable() {
        for endpoint in [
            command("db", &["--parola=cok-gizli"]),
            command("db", &["--password", "cok-gizli"]),
            command("db", &["ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789"]),
            address("https://ornek.test/mcp?api_key=cokgizli"),
        ] {
            assert_eq!(
                check_endpoint(&endpoint),
                Err(McpRefusal::SecretInText),
                "{endpoint:?}"
            );
        }
        for endpoint in [
            command("db", &["--token-file", "C:/belirtec.txt"]),
            command("db", &["--salt-okuma", "password"]),
        ] {
            assert_eq!(check_endpoint(&endpoint), Ok(()), "{endpoint:?}");
        }
    }

    #[test]
    fn variable_has_a_name_of_its_own_and_a_value_that_can_be_passed() {
        let of_command = |variables: &[(&str, &str)]| {
            verdict(&draft("db", command("db", &[]), variables)).map_err(|refusal| match refusal {
                McpRefusal::VariableInvalid { name } => format!("name {name}"),
                McpRefusal::VariableRepeated { name } => format!("repeated {name}"),
                McpRefusal::ValueInvalid { name } => format!("value {name}"),
                other => format!("{other:?}"),
            })
        };
        let refused = |text: &str| Err(text.to_owned());
        let long = "a".repeat(VALUE_LIMIT + 1);

        assert_eq!(of_command(&[("PAROLA", "a\nb"), ("BOS", "")]), Ok(()));
        assert_eq!(of_command(&[("A B", "1")]), refused("name A B"));
        assert_eq!(
            of_command(&[("phoenix_broker_token", "1")]),
            refused("name phoenix_broker_token")
        );
        assert_eq!(of_command(&[("A", "1"), ("a", "2")]), refused("repeated a"));
        assert_eq!(of_command(&[("A", "1\0")]), refused("value A"));
        assert_eq!(of_command(&[("A", &long)]), refused("value A"));
    }

    #[test]
    fn header_value_cannot_start_another_header() {
        let with = |name: &str, value: &str| {
            verdict(&draft(
                "db",
                address("https://ornek.test"),
                &[(name, value)],
            ))
        };

        assert_eq!(with("Authorization", "Bearer abc"), Ok(()));
        assert!(matches!(
            with("X-A", "1\r\nX-B: 2"),
            Err(McpRefusal::ValueInvalid { .. })
        ));
        assert!(matches!(
            with("X-A: 1", "2"),
            Err(McpRefusal::VariableInvalid { .. })
        ));
    }
}
