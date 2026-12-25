//! How a notice goes out: to the address the name was just seen to lead to,
//! and nowhere else, whatever the other end answers.

use super::address::Address;
use phoenix_platform::curl_over;
use std::io::Write;
use std::net::{IpAddr, SocketAddr, ToSocketAddrs};
use std::process::Stdio;

const SECONDS_TO_CONNECT: u32 = 5;
const SECONDS_FOR_ALL: u32 = 10;

/// The network, so that a test can stand in for it.
pub trait NoticeNet: Send + Sync {
    /// Every address the name leads to; none when it leads nowhere.
    fn lookup(&self, host: &str, port: u16) -> Vec<IpAddr>;
    /// Sends `body` to `address` at `place`. What the other end answered, in
    /// one number; `None` when nothing came back.
    fn post(&self, address: &Address, place: IpAddr, body: &str) -> Option<u16>;
}

pub(super) struct Internet;

impl NoticeNet for Internet {
    fn lookup(&self, host: &str, port: u16) -> Vec<IpAddr> {
        (host, port)
            .to_socket_addrs()
            .map(|found| found.map(|address| address.ip()).collect())
            .unwrap_or_default()
    }

    fn post(&self, address: &Address, place: IpAddr, body: &str) -> Option<u16> {
        post_over("=https", address, place, body)
    }
}

fn post_over(protocols: &str, address: &Address, place: IpAddr, body: &str) -> Option<u16> {
    let mut child = curl_over(protocols)?
        .args(["--config", "-"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .ok()?;
    let sent = child.stdin.take().is_some_and(|mut input| {
        input
            .write_all(wishes(address, place, body).as_bytes())
            .is_ok()
    });
    let output = child.wait_with_output().ok()?;
    let status: u16 = std::str::from_utf8(&output.stdout).ok()?.parse().ok()?;
    // curl writes 000 when no answer came.
    (sent && status != 0).then_some(status)
}

/// Goes in by the input: other programs can read a command line, and the
/// address may hold a key.
fn wishes(address: &Address, place: IpAddr, body: &str) -> String {
    let Address { host, port, whole } = address;
    // Written with brackets where the address is of the longer kind.
    let place = SocketAddr::new(place, *port).to_string();
    let place = place.trim_end_matches(&format!(":{port}")).to_owned();
    let nowhere = if cfg!(windows) { "NUL" } else { "/dev/null" };
    [
        format!("url = {}", quoted(whole)),
        // The name is not asked for again: it could lead elsewhere by now.
        format!("resolve = {}", quoted(&format!("{host}:{port}:{place}"))),
        // A proxy would ask for it too.
        "noproxy = \"*\"".to_owned(),
        "globoff".to_owned(),
        "path-as-is".to_owned(),
        "max-redirs = 0".to_owned(),
        format!("connect-timeout = {SECONDS_TO_CONNECT}"),
        format!("max-time = {SECONDS_FOR_ALL}"),
        "header = \"Content-Type: application/json\"".to_owned(),
        // Ask for nothing first, just send it.
        "header = \"Expect:\"".to_owned(),
        format!("data-binary = {}", quoted(body)),
        format!("output = {}", quoted(nowhere)),
        "write-out = \"%{http_code}\"".to_owned(),
    ]
    .join("\n")
}

/// Neither the address nor the body has a line break in it.
fn quoted(text: &str) -> String {
    format!("\"{}\"", text.replace('\\', "\\\\").replace('"', "\\\""))
}

#[cfg(test)]
mod tests {
    use super::super::address::parse;
    use super::*;
    use std::io::Read;
    use std::net::{Ipv4Addr, TcpListener};
    use std::thread::{self, JoinHandle};
    use std::time::Duration;

    const HERE: IpAddr = IpAddr::V4(Ipv4Addr::LOCALHOST);
    const PATIENCE_IN_TENTHS: u32 = 30;
    const BODY: &str = r#"{"state":"finished","session":"a\\1","seconds":3}"#;

    /// Takes one connection, answers it and gives back what came: nothing when
    /// nobody comes.
    fn server(answer: &'static str) -> (u16, JoinHandle<Vec<u8>>) {
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).expect("a port is free");
        let port = listener.local_addr().expect("an address").port();
        listener
            .set_nonblocking(true)
            .expect("it does not wait forever");
        let heard = thread::spawn(move || {
            let Some(mut stream) = (0..PATIENCE_IN_TENTHS).find_map(|_| {
                let come = listener.accept().ok().map(|(stream, _)| stream);
                if come.is_none() {
                    thread::sleep(Duration::from_millis(100));
                }
                come
            }) else {
                return Vec::new();
            };
            stream.set_nonblocking(false).expect("it waits for words");
            stream
                .set_read_timeout(Some(Duration::from_millis(500)))
                .expect("a limit is set");
            let mut heard = Vec::new();
            let mut part = [0; 4096];
            while let Ok(count) = stream.read(&mut part) {
                heard.extend_from_slice(&part[..count]);
                if count == 0 || heard.ends_with(BODY.as_bytes()) {
                    break;
                }
            }
            let _ = stream.write_all(answer.as_bytes());
            heard
        });
        (port, heard)
    }

    fn at(port: u16, path: &str) -> Address {
        parse(&format!("https://kancalar.ornek.example:{port}{path}")).expect("an address")
    }

    /// The same as it goes out, but in the clear, so that it can be read.
    fn in_the_clear(mut address: Address) -> Address {
        address.whole = address.whole.replacen("https", "http", 1);
        address
    }

    #[test]
    fn body_goes_to_the_place_that_was_looked_at_under_its_own_name() {
        let (port, heard) = server("HTTP/1.1 204 No Content\r\n\r\n");
        let address = in_the_clear(at(port, "/a?key=1&b=%5B"));

        let status = post_over("=http", &address, HERE, BODY);

        let heard = String::from_utf8(heard.join().expect("the server ends")).expect("text");
        assert_eq!(status, Some(204));
        assert!(
            heard.starts_with("POST /a?key=1&b=%5B HTTP/1.1\r\n"),
            "{heard}"
        );
        let host = format!("Host: kancalar.ornek.example:{port}\r\n");
        assert!(heard.contains(&host), "{heard}");
        assert!(
            heard.contains("Content-Type: application/json\r\n"),
            "{heard}"
        );
        assert!(heard.ends_with(&format!("\r\n\r\n{BODY}")), "{heard}");
    }

    #[test]
    fn no_redirect_is_followed() {
        let (elsewhere, other) = server("HTTP/1.1 200 OK\r\n\r\n");
        let answer = format!(
            "HTTP/1.1 307 Temporary Redirect\r\nLocation: http://127.0.0.1:{elsewhere}/\r\n\r\n"
        );
        let (port, heard) = server(answer.leak());

        let status = post_over("=http", &in_the_clear(at(port, "/")), HERE, BODY);

        heard.join().expect("the server ends");
        assert_eq!(status, Some(307));
        assert_eq!(other.join().expect("the server ends"), b"");
    }

    #[test]
    fn it_speaks_only_in_secret_and_to_a_server_that_proves_its_name() {
        let (port, heard) = server("HTTP/1.1 200 OK\r\n\r\n");

        let status = Internet.post(&at(port, "/gizli-yol"), HERE, BODY);

        let heard = heard.join().expect("the server ends");
        assert_eq!(status, None);
        // A greeting of TLS, which names the server and nothing more.
        assert_eq!(heard.first(), Some(&0x16));
        let holds = |text: &str| {
            heard
                .windows(text.len())
                .any(|part| part == text.as_bytes())
        };
        assert!(holds("kancalar.ornek.example"));
        assert!(!holds("gizli-yol") && !holds("finished"));

        let (port, heard) = server("HTTP/1.1 200 OK\r\n\r\n");
        let address = in_the_clear(at(port, "/"));
        assert_eq!(Internet.post(&address, HERE, BODY), None);
        assert_eq!(heard.join().expect("the server ends"), b"");
    }

    #[test]
    fn longer_address_stands_in_brackets() {
        let place: IpAddr = "2606:4700::1111".parse().expect("an address");
        let wishes = wishes(&at(8443, "/"), place, BODY);
        let line = r#"resolve = "kancalar.ornek.example:8443:[2606:4700::1111]""#;
        assert!(wishes.lines().any(|wish| wish == line), "{wishes}");
    }
}
