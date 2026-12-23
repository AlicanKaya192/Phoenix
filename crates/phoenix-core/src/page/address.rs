//! Telling an address that leads out of the page from one that does not.

/// Schemes that stay in the page, or that no frame of Phoenix's follows.
/// What they stand for is left out all the same; it is only no address the
/// user would be told of.
const LEAD_NOWHERE: &[&str] = &["about", "blob", "data", "javascript", "vbscript"];

/// Whether following `address` would leave the page: a browser reads it
/// without the spaces and control characters in it, and `\` as `/`.
pub(super) fn is_outside(address: &str) -> bool {
    let address: String = address
        .chars()
        .filter(|sign| !sign.is_whitespace() && !sign.is_control())
        .map(|sign| if sign == '\\' { '/' } else { sign })
        .collect();
    if address.starts_with("//") {
        return true;
    }
    let Some((scheme, _)) = address.split_once(':') else {
        return false;
    };
    let is_scheme = scheme.starts_with(|first: char| first.is_ascii_alphabetic())
        && scheme
            .chars()
            .all(|sign| sign.is_ascii_alphanumeric() || "+-.".contains(sign));
    is_scheme && !LEAD_NOWHERE.contains(&scheme.to_ascii_lowercase().as_str())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn address_with_a_host_or_a_program_behind_it_leads_out() {
        for address in [
            "https://dis.example",
            "HTTP://dis.example",
            "//dis.example/x",
            r"\\dis.example\x",
            " h\ntt\tps://dis.example",
            "mailto:a@dis.example",
            "file:///C:/x",
            "ms-settings:privacy",
        ] {
            assert!(is_outside(address), "{address:?}");
        }
    }

    #[test]
    fn place_in_the_page_and_script_are_no_outside_address() {
        for address in [
            "",
            "#ust",
            "a/b",
            "?x=1",
            "javascript:alert(1)",
            "data:text/html,x",
        ] {
            assert!(!is_outside(address), "{address:?}");
        }
    }
}
