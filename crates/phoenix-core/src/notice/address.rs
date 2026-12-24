//! Where a notice may go: to a server on the internet, by its name. An
//! address that leads to this computer, to its network or to the service
//! cloud machines ask about themselves is not taken, whatever it is called.

use phoenix_protocol::NoticeRefusal;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};

const LONGEST: usize = 2048;
const LONGEST_HOST: usize = 253;
const LONGEST_LABEL: usize = 63;
const HTTPS_PORT: u16 = 443;
/// Characters no address holds as they are; one that does may be read
/// differently by the next program.
const UNSAFE: &[u8] = b"\"\\<>^`{|}[]#";
/// Endings that never belong to the internet.
const INNER_ENDINGS: &[&str] = &[
    "localhost",
    "local",
    "internal",
    "intranet",
    "lan",
    "home",
    "corp",
    "private",
    "arpa",
];

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Address {
    pub host: String,
    pub port: u16,
    /// The address as it is asked for.
    pub whole: String,
}

pub(super) fn parse(text: &str) -> Result<Address, NoticeRefusal> {
    let text = text.trim();
    let is_plain = text
        .bytes()
        .all(|byte| byte.is_ascii_graphic() && !UNSAFE.contains(&byte));
    if text.len() > LONGEST || !is_plain {
        return Err(NoticeRefusal::NotUnderstood);
    }
    let (scheme, rest) = text.split_once("://").ok_or(NoticeRefusal::NotUnderstood)?;
    if !scheme.eq_ignore_ascii_case("https") {
        return Err(NoticeRefusal::NotHttps);
    }
    let end = rest.find(['/', '?']).unwrap_or(rest.len());
    let (authority, path) = rest.split_at(end);
    let (host, port) = match authority.split_once(':') {
        Some((host, port)) => (host, read_port(port)?),
        None => (authority, HTTPS_PORT),
    };
    let host = host.to_ascii_lowercase();
    check_name(&host)?;
    Ok(Address {
        whole: format!("https://{host}:{port}{path}"),
        host,
        port,
    })
}

fn read_port(text: &str) -> Result<u16, NoticeRefusal> {
    let is_number = !text.is_empty() && text.bytes().all(|byte| byte.is_ascii_digit());
    text.parse()
        .ok()
        .filter(|port| is_number && *port != 0)
        .ok_or(NoticeRefusal::NotUnderstood)
}

/// A name of the internet. A number in any of the ways one can be written
/// has a last part that begins with a digit, which no name has.
fn check_name(host: &str) -> Result<(), NoticeRefusal> {
    let labels: Vec<&str> = host.split('.').collect();
    let is_name = host.len() <= LONGEST_HOST
        && labels.iter().all(|label| {
            (1..=LONGEST_LABEL).contains(&label.len())
                && label
                    .bytes()
                    .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_'))
        });
    let last = labels.last().copied().unwrap_or_default();
    if !is_name {
        return Err(NoticeRefusal::NotUnderstood);
    }
    let is_number = last.starts_with(|first: char| first.is_ascii_digit());
    if labels.len() < 2 || is_number || INNER_ENDINGS.contains(&last) {
        return Err(NoticeRefusal::InnerNetwork);
    }
    Ok(())
}

/// Whether the address is one of the internet's own.
pub(super) fn is_public(address: IpAddr) -> bool {
    match address {
        IpAddr::V4(address) => is_public_v4(address),
        IpAddr::V6(address) => is_public_v6(address),
    }
}

fn is_public_v4(address: Ipv4Addr) -> bool {
    let [a, b, c, _] = address.octets();
    let is_special = matches!(
        (a, b, c),
        (0 | 10 | 127, _, _)
            // Between a provider and its customers.
            | (100, 64..=127, _)
            // Where cloud machines ask about themselves, among others.
            | (169, 254, _)
            | (172, 16..=31, _)
            | (192, 0, 0 | 2)
            | (192, 88, 99)
            | (192, 168, _)
            | (198, 18..=19, _)
            | (198, 51, 100)
            | (203, 0, 113)
            // Groups, and what was never given out.
            | (224..=255, _, _)
    );
    !is_special
}

/// Only what is given out, less the parts that stand for an address of the
/// older kind or for none.
fn is_public_v6(address: Ipv6Addr) -> bool {
    let [first, second, ..] = address.segments();
    let is_given_out = first & 0xe000 == 0x2000;
    let is_special = match first {
        0x2001 => second < 0x0200 || second == 0x0db8,
        0x2002 => true,
        0x3fff => second < 0x1000,
        _ => false,
    };
    is_given_out && !is_special
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn address_of_the_internet_is_taken_as_it_is_asked_for() {
        assert_eq!(
            parse("  HTTPS://Kancalar.Ornek.example/a/B?key=1&x=%20 "),
            Ok(Address {
                host: "kancalar.ornek.example".to_owned(),
                port: 443,
                whole: "https://kancalar.ornek.example:443/a/B?key=1&x=%20".to_owned(),
            })
        );
        let bare = parse("https://ornek.example:8443").expect("taken");
        assert_eq!(
            (bare.port, bare.whole.as_str()),
            (8443, "https://ornek.example:8443")
        );
        assert!(parse("https://ornek.example?a=1").is_ok());
    }

    #[test]
    fn anything_but_https_is_not_taken() {
        for text in [
            "http://ornek.example/",
            "file://ornek.example/a",
            "ftp://ornek.example",
        ] {
            assert_eq!(parse(text), Err(NoticeRefusal::NotHttps), "{text}");
        }
    }

    #[test]
    fn what_could_be_read_in_two_ways_is_not_understood() {
        for text in [
            "",
            "ornek.example",
            "https:/ornek.example",
            "https://",
            "https:///a",
            "https://ornek.example@evil.example/",
            "https://kullanici:parola@ornek.example/",
            "https://ornek.example#@evil.example/",
            "https://ornek.example\\@evil.example/",
            "https://ornek.example/a b",
            "https://ornek.example/\"\nurl = \"https://evil.example",
            "https://örnek.example/",
            "https://ornek.example./",
            "https://ornek..example/",
            "https://ornek.example:0/",
            "https://ornek.example:65536/",
            "https://ornek.example:+443/",
            "https://ornek.example:/",
            "https://ornek.example:443:80/",
            "https://[::1]/",
            "https://ornek.example/[1-9]",
            "https://ornek.example/{a,b}",
        ] {
            assert_eq!(parse(text), Err(NoticeRefusal::NotUnderstood), "{text:?}");
        }
        let long = format!("https://ornek.example/{}", "a".repeat(LONGEST));
        assert_eq!(parse(&long), Err(NoticeRefusal::NotUnderstood));
    }

    #[test]
    fn number_in_any_writing_and_inner_name_are_not_taken() {
        for host in [
            "127.0.0.1",
            "8.8.8.8",
            "2130706433",
            "0x7f000001",
            "0x7f.1",
            "1.0x1",
            "017700000001",
            "127.1",
            "localhost",
            "a.localhost",
            "yazici.local",
            "metadata.google.internal",
            "modem.lan",
            "sunucu",
            "1.0.0.127.in-addr.arpa",
        ] {
            let text = format!("https://{host}/");
            assert_eq!(parse(&text), Err(NoticeRefusal::InnerNetwork), "{host}");
        }
    }

    #[test]
    fn only_addresses_of_the_internet_are_public() {
        for address in ["1.1.1.1", "93.184.216.34", "172.32.0.1", "2606:4700::1111"] {
            assert!(is_public(address.parse().expect("an address")), "{address}");
        }
        for address in [
            "0.0.0.0",
            "10.1.2.3",
            "100.64.0.1",
            "127.0.0.1",
            "127.255.0.9",
            "169.254.169.254",
            "172.16.0.1",
            "172.31.255.1",
            "192.0.0.1",
            "192.0.2.1",
            "192.168.1.1",
            "198.18.0.1",
            "198.51.100.1",
            "203.0.113.1",
            "224.0.0.1",
            "255.255.255.255",
            "::",
            "::1",
            "::ffff:127.0.0.1",
            "::ffff:8.8.8.8",
            "64:ff9b::7f00:1",
            "2001::1",
            "2001:db8::1",
            "2002:7f00:1::",
            "3fff::1",
            "fc00::1",
            "fd00:ec2::254",
            "fe80::1",
            "ff02::1",
        ] {
            assert!(
                !is_public(address.parse().expect("an address")),
                "{address}"
            );
        }
    }
}
