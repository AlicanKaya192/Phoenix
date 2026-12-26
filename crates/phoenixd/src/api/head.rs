//! The head of a request, read strictly: what two readers could take in two
//! ways is not taken at all. The local API only answers questions, so a
//! request with a body is not one of its own; the webhook takes one.

/// More than any script needs to ask something, in bytes.
pub(crate) const LONGEST: usize = 8 * 1024;
pub(crate) const END: &[u8] = b"\r\n\r\n";

const VERSION: &str = "HTTP/1.1";
const SCHEME: &str = "bearer ";

#[derive(Debug, Default, PartialEq, Eq)]
pub(crate) struct Head {
    pub method: String,
    pub path: String,
    pub query: Option<String>,
    pub host: Option<String>,
    /// What came after `Authorization: Bearer`.
    pub key: Option<String>,
    /// A web page sent it: a browser says so on its own, and no page can
    /// keep it from doing that.
    pub from_a_page: bool,
    /// Which one, as far as the browser says it.
    pub origin: Option<String>,
    /// It asks for a WebSocket.
    pub upgrades: bool,
    /// Of the body that comes after it, in bytes.
    pub length: Option<usize>,
    /// How a request to the webhook is signed.
    pub time: Option<String>,
    pub nonce: Option<String>,
    pub signature: Option<String>,
}

/// Reads everything before the empty line of a request without a body;
/// `None` for anything out of the ordinary.
pub(crate) fn read(bytes: &[u8]) -> Option<Head> {
    read_with_body(bytes).filter(|head| head.length.is_none_or(|length| length == 0))
}

/// The same for one that may have a body, of a length it tells.
pub(crate) fn read_with_body(bytes: &[u8]) -> Option<Head> {
    read_of_a_page(bytes).filter(|head| !head.upgrades)
}

/// The same for one of a page, which may ask for a WebSocket.
pub(crate) fn read_of_a_page(bytes: &[u8]) -> Option<Head> {
    let text = std::str::from_utf8(bytes).ok()?;
    let mut lines = text.split("\r\n");
    let mut head = asked(lines.next()?)?;
    let mut seen = Vec::new();
    for line in lines {
        let (name, value) = header(line)?;
        let name = name.to_ascii_lowercase();
        match name.as_str() {
            "host" => head.host = Some(value.to_owned()),
            "authorization" => head.key = bearer(value).map(str::to_owned),
            "origin" => {
                head.from_a_page = true;
                head.origin = Some(value.to_owned());
            }
            "referer" => head.from_a_page = true,
            "content-length" => head.length = Some(length(value)?),
            "x-phoenix-time" => head.time = Some(value.to_owned()),
            "x-phoenix-nonce" => head.nonce = Some(value.to_owned()),
            "x-phoenix-signature" => head.signature = Some(value.to_owned()),
            "upgrade" => head.upgrades = true,
            "transfer-encoding" => return None,
            other if other.starts_with("sec-fetch-") => {
                head.from_a_page = true;
                continue;
            }
            _ => continue,
        }
        if seen.contains(&name) {
            return None;
        }
        seen.push(name);
    }
    Some(head)
}

fn asked(line: &str) -> Option<Head> {
    if !is_plain(line) {
        return None;
    }
    let parts: Vec<&str> = line.split(' ').collect();
    let [method, target, VERSION] = parts.as_slice() else {
        return None;
    };
    if !target.starts_with('/') {
        return None;
    }
    let (path, query) = match target.split_once('?') {
        Some((path, query)) => (path, Some(query.to_owned())),
        None => (*target, None),
    };
    Some(Head {
        method: (*method).to_owned(),
        path: path.to_owned(),
        query,
        ..Head::default()
    })
}

fn header(line: &str) -> Option<(&str, &str)> {
    let (name, value) = line.split_once(':')?;
    let is_name = !name.is_empty()
        && name
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_'));
    (is_name && is_plain(value)).then_some((name, value.trim_matches(' ')))
}

/// Digits only: a sign or a list could be read in another way.
fn length(value: &str) -> Option<usize> {
    let is_number = !value.is_empty() && value.bytes().all(|byte| byte.is_ascii_digit());
    is_number.then(|| value.parse().ok())?
}

/// Also keeps a lone line break from hiding in a line.
fn is_plain(text: &str) -> bool {
    text.bytes().all(|byte| (b' '..=b'~').contains(&byte))
}

fn bearer(value: &str) -> Option<&str> {
    let scheme = value.get(..SCHEME.len())?;
    scheme
        .eq_ignore_ascii_case(SCHEME)
        .then(|| &value[SCHEME.len()..])
}

#[cfg(test)]
mod tests {
    use super::*;

    const PLAIN: &str = "GET /v1/sessions?after=3 HTTP/1.1\r\nHost: 127.0.0.1:47800\r\n\
                         Authorization: Bearer phx_read_1\r\nAccept: */*";

    #[test]
    fn question_of_a_script_is_read() {
        assert_eq!(
            read(PLAIN.as_bytes()),
            Some(Head {
                method: "GET".to_owned(),
                path: "/v1/sessions".to_owned(),
                query: Some("after=3".to_owned()),
                host: Some("127.0.0.1:47800".to_owned()),
                key: Some("phx_read_1".to_owned()),
                ..Head::default()
            })
        );
    }

    #[test]
    fn body_is_taken_only_where_it_is_expected_and_of_a_plain_length() {
        let post = "POST /rutin HTTP/1.1\r\nHost: a\r\nX-Phoenix-Time: 5\r\n\
                    X-Phoenix-Nonce: n\r\nX-Phoenix-Signature: s";
        let with = |line: &str| format!("{post}\r\n{line}").into_bytes();
        let head = read_with_body(&with("Content-Length: 12")).expect("read");
        assert_eq!(head.length, Some(12));
        assert_eq!(head.time.as_deref(), Some("5"));
        assert_eq!(head.nonce.as_deref(), Some("n"));
        assert_eq!(head.signature.as_deref(), Some("s"));
        assert_eq!(read(&with("Content-Length: 12")), None);
        assert!(read(&with("Content-Length: 0")).is_some());
        for line in [
            "Content-Length: +12",
            "Content-Length: 12, 12",
            "Content-Length:",
            "Content-Length: 99999999999999999999999",
            "Content-Length: 1\r\nContent-Length: 1",
            "Transfer-Encoding: chunked",
            "X-Phoenix-Nonce: another",
        ] {
            assert_eq!(read_with_body(&with(line)), None, "{line}");
        }
    }

    #[test]
    fn names_and_the_scheme_are_read_in_any_case() {
        let head = read(b"GET / HTTP/1.1\r\nHOST:a\r\nauthorization:  BEARER b").expect("read");
        assert_eq!(head.host.as_deref(), Some("a"));
        assert_eq!(head.key.as_deref(), Some("b"));
    }

    #[test]
    fn what_only_a_browser_sends_gives_a_page_away() {
        for line in [
            "Origin: null",
            "Origin: https://evil.example",
            "Referer: https://evil.example/",
            "Sec-Fetch-Site: cross-site",
            "Sec-Fetch-Mode: no-cors",
        ] {
            let head = read(format!("{PLAIN}\r\n{line}").as_bytes()).expect("read");
            assert!(head.from_a_page, "{line}");
        }
    }

    #[test]
    fn anything_that_could_be_read_in_two_ways_is_not_read() {
        for line in [
            "Host: evil.example",
            "Authorization: Bearer phx_read_2",
            "Transfer-Encoding: chunked",
            "Content-Length: 5",
            "Content-Length: +0",
            "Upgrade: websocket",
            " folded: line",
            "Name : value",
            "no colon",
            "",
            "X: a\nHost: evil.example",
            "X: a\rb",
            "X: ğ",
            "X: \u{0}",
        ] {
            assert_eq!(
                read(format!("{PLAIN}\r\n{line}").as_bytes()),
                None,
                "{line:?}"
            );
        }
        for first in [
            "GET /v1/status HTTP/1.0",
            "GET /v1/status HTTP/2",
            "GET http://127.0.0.1:47800/v1/status HTTP/1.1",
            "GET  /v1/status HTTP/1.1",
            "GET /v1/status",
            "GET v1/status HTTP/1.1",
            "GET /a b HTTP/1.1",
            "",
        ] {
            assert_eq!(read(first.as_bytes()), None, "{first:?}");
        }
        assert_eq!(read(b"GET /\xff HTTP/1.1"), None);
    }

    #[test]
    fn what_is_under_another_scheme_is_no_key() {
        for value in ["Basic YTpi", "phx_read_1", "Bearer", ""] {
            let text = format!("GET / HTTP/1.1\r\nAuthorization: {value}");
            let head = read(text.as_bytes()).expect("read");
            assert_eq!(head.key, None, "{value:?}");
        }
    }
}
