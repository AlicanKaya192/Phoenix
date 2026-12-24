//! Which pages the preview opens: those of this computer at once, any other
//! only once the user said yes to its site, and some never.
//!
//! What is decided on is the address as the web view itself reads it, never
//! the text it came from: `http://127.1` and `http://2130706433` are both
//! this computer, and `http://localhost@example.com` is not.

use tauri::Url;

const THIS_COMPUTER: &[&str] = &["localhost", "127.0.0.1", "[::1]"];
const NAMES_OF_THIS_COMPUTER: &str = ".localhost";
/// Where the window serves Phoenix's own pages and takes its calls.
const PHOENIXS_OWN: &[&str] = &["tauri.localhost", "ipc.localhost", "asset.localhost"];
const LONGEST: usize = 2_048;

/// Where an address leads.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Reach {
    /// A page of this computer.
    Local,
    /// A page of somebody else's; the user is asked about its site.
    Outside,
    /// Phoenix itself, a file, a program, or one that names a user.
    Never,
}

/// `own_ports` are those of Phoenix on this computer: its core, and in
/// development the server of its page.
pub fn reach(url: &Url, own_ports: &[u16]) -> Reach {
    let is_web = matches!(url.scheme(), "http" | "https");
    let names_nobody = url.username().is_empty() && url.password().is_none();
    let Some(host) = url
        .host_str()
        .filter(|_| is_web && names_nobody && url.as_str().len() <= LONGEST)
    else {
        return Reach::Never;
    };
    // A dot at the end names the same computer.
    let host = host.trim_end_matches('.');
    if PHOENIXS_OWN.contains(&host) {
        return Reach::Never;
    }
    if !THIS_COMPUTER.contains(&host) && !host.ends_with(NAMES_OF_THIS_COMPUTER) {
        return Reach::Outside;
    }
    let is_own = url
        .port_or_known_default()
        .is_some_and(|port| own_ports.contains(&port));
    if is_own { Reach::Never } else { Reach::Local }
}

/// The address in what the user typed. Without a scheme it is `http` on this
/// computer, where servers seldom have a certificate, and `https` elsewhere.
pub fn typed(text: &str) -> Option<Url> {
    let text = text.trim();
    if text.contains("://") {
        return Url::parse(text).ok();
    }
    let plain = Url::parse(&format!("http://{text}")).ok()?;
    match reach(&plain, &[]) {
        Reach::Outside => Url::parse(&format!("https://{text}")).ok(),
        _ => Some(plain),
    }
}

/// What a yes of the user covers: the scheme, the host and the port.
pub fn site(url: &Url) -> String {
    url.origin().ascii_serialization()
}

#[cfg(test)]
mod tests {
    use super::*;

    const OWN: &[u16] = &[47_001, 1_420];

    #[test]
    fn address_leads_where_the_web_view_would_go() {
        use Reach::{Local, Never, Outside};
        for (address, wanted) in [
            // This computer, however it is written
            ("http://localhost:5173/ders/12", Local),
            ("https://localhost", Local),
            ("http://LOCALHOST:3000", Local),
            ("http://localhost.:3000", Local),
            ("http://127.0.0.1:8080/?a=1#b", Local),
            ("http://127.1:8080", Local),
            ("http://2130706433:8080", Local),
            ("http://0x7f000001:8080", Local),
            ("http://0177.0.0.1:8080", Local),
            ("http://[::1]:5173", Local),
            ("http://[0:0:0:0:0:0:0:1]:5173", Local),
            ("http://odyssey.localhost:5173", Local),
            ("http:\\\\localhost:5173", Local),
            ("http://localhost:5173/@example.com", Local),
            // Anybody else, also what only looks like this computer
            ("https://example.com", Outside),
            ("http://localhost.example.com", Outside),
            ("http://example.com/localhost", Outside),
            ("http://127.0.0.1.example.com", Outside),
            ("http://xlocalhost", Outside),
            ("http://notlocalhost:5173", Outside),
            ("http://127.0.0.2", Outside),
            ("http://0.0.0.0:5173", Outside),
            ("http://192.168.1.10:5173", Outside),
            ("http://[::ffff:127.0.0.1]:5173", Outside),
            ("http://[fe80::1]", Outside),
            ("http://loc\u{430}lhost", Outside),
            ("http://example.com:47001", Outside),
            // Names a user, to look like another place
            ("http://localhost@example.com", Never),
            ("http://localhost:5173@example.com", Never),
            ("http://ali:gizli@localhost", Never),
            ("https://user@example.com", Never),
            // Phoenix itself
            ("http://127.0.0.1:47001", Never),
            ("http://localhost:47001/oturum", Never),
            ("http://[::1]:47001", Never),
            ("http://baska.localhost:47001", Never),
            ("http://127.1:1420", Never),
            ("http://tauri.localhost", Never),
            ("https://TAURI.localhost/index.html", Never),
            ("http://tauri.localhost.", Never),
            ("http://ipc.localhost/core_connection", Never),
            ("http://asset.localhost/C%3A%5Ca.txt", Never),
            // No page
            ("file:///C:/Windows/win.ini", Never),
            ("data:text/html,<h1>a</h1>", Never),
            ("javascript:alert(1)", Never),
            ("about:srcdoc", Never),
            ("blob:http://localhost:5173/a", Never),
            ("view-source:http://localhost", Never),
            ("ms-settings:privacy", Never),
            ("tauri://localhost", Never),
            ("ws://localhost:5173", Never),
            ("ftp://localhost", Never),
        ] {
            let url = Url::parse(address).expect(address);
            assert_eq!(reach(&url, OWN), wanted, "{address}");
        }
        let long = format!("http://localhost/{}", "a".repeat(LONGEST));
        assert_eq!(reach(&Url::parse(&long).expect("it reads"), OWN), Never);
    }

    #[test]
    fn typed_address_needs_no_scheme_and_opens_no_program() {
        for (text, wanted) in [
            (" localhost:5173 ", Some("http://localhost:5173/")),
            ("127.0.0.1:8080/a", Some("http://127.0.0.1:8080/a")),
            ("odyssey.localhost", Some("http://odyssey.localhost/")),
            ("example.com/a", Some("https://example.com/a")),
            ("http://example.com", Some("http://example.com/")),
            ("javascript:alert(1)", None),
            ("data:text/html,a", None),
            ("", None),
            ("iki kelime", None),
        ] {
            let read = typed(text);
            assert_eq!(read.as_ref().map(Url::as_str), wanted, "{text}");
        }
    }

    #[test]
    fn yes_covers_one_scheme_host_and_port() {
        let of = |text: &str| site(&Url::parse(text).expect(text));
        assert_eq!(
            of("https://example.com/a?b#c"),
            of("https://EXAMPLE.com:443")
        );
        for other in [
            "http://example.com",
            "https://example.com:8443",
            "https://giris.example.com",
        ] {
            assert_ne!(of(other), of("https://example.com"), "{other}");
        }
    }
}
