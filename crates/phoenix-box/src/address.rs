//! Which names a container may reach, and where they may lead.

use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};

const LONGEST_NAME: usize = 253;
const LONGEST_LABEL: usize = 63;

/// The name as it stands on the list; `None` for what is no name of a
/// computer on the internet: an address in numbers, one without a dot, or
/// one with a path or a port.
pub fn host_name(text: &str) -> Option<String> {
    let name = text.trim().trim_end_matches('.').to_ascii_lowercase();
    let labels: Vec<&str> = name.split('.').collect();
    let is_name = name.len() <= LONGEST_NAME
        && labels.len() > 1
        && labels.iter().all(|label| is_label(label))
        // No ending is a number, so this leaves every address out.
        && labels.last().is_some_and(|last| last.contains(|it: char| it.is_ascii_alphabetic()));
    is_name.then_some(name)
}

fn is_label(label: &str) -> bool {
    !label.is_empty()
        && label.len() <= LONGEST_LABEL
        && !label.starts_with('-')
        && !label.ends_with('-')
        && label
            .bytes()
            .all(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit() || byte == b'-')
}

/// Whether `place` is on the internet. A name on the list may lead to this
/// computer or to the user's own network, which nobody allowed.
pub(crate) fn is_on_the_internet(place: IpAddr) -> bool {
    match place {
        IpAddr::V4(place) => is_public_v4(place),
        IpAddr::V6(place) => is_public_v6(place),
    }
}

fn is_public_v4(place: Ipv4Addr) -> bool {
    let [first, second, ..] = place.octets();
    let is_shared = first == 100 && (64..128).contains(&second);
    let is_for_tests = first == 198 && (18..20).contains(&second);
    let is_reserved = first == 0 || first >= 240;
    !(place.is_private()
        || place.is_loopback()
        || place.is_link_local()
        || place.is_multicast()
        || place.is_documentation()
        || is_shared
        || is_for_tests
        || is_reserved)
}

fn is_public_v6(place: Ipv6Addr) -> bool {
    if let Some(inner) = place.to_ipv4_mapped() {
        return is_public_v4(inner);
    }
    // Everything given out so far begins with these three bits.
    let is_given_out = place.segments()[0] & 0xe000 == 0x2000;
    let [first, second, ..] = place.segments();
    // Two old ways to put an address of the shorter kind into a longer one.
    let holds_another = first == 0x2002 || (first == 0x2001 && second == 0);
    is_given_out && !holds_another
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn name_is_kept_in_one_form() {
        for text in ["pypi.org", " PyPI.org ", "pypi.org."] {
            assert_eq!(host_name(text).as_deref(), Some("pypi.org"), "{text}");
        }
        assert!(host_name("xn--rnek-5qa.com.tr").is_some());
    }

    #[test]
    fn what_is_no_name_is_not_taken() {
        for text in [
            "",
            "localhost",
            "1.1.1.1",
            "127.1",
            "[::1]",
            "https://pypi.org",
            "pypi.org/simple",
            "pypi.org:443",
            "*.org",
            "a..org",
            "-a.org",
            "a b.org",
            "a@b.org",
        ] {
            assert_eq!(host_name(text), None, "{text}");
        }
    }

    #[test]
    fn only_what_is_on_the_internet_counts_as_such() {
        let is_open = |text: &str| is_on_the_internet(text.parse().expect("an address"));
        for place in ["1.1.1.1", "151.101.0.223", "2606:4700::1111"] {
            assert!(is_open(place), "{place}");
        }
        for place in [
            "127.0.0.1",
            "10.0.0.1",
            "172.17.0.1",
            "192.168.1.1",
            "169.254.169.254",
            "100.64.0.1",
            "0.0.0.0",
            "255.255.255.255",
            "::1",
            "fe80::1",
            "fd00::1",
            "::ffff:127.0.0.1",
            "2002:7f00:1::",
        ] {
            assert!(!is_open(place), "{place}");
        }
    }
}
