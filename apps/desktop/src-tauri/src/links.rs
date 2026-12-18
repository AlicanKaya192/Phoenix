//! Which addresses the window may hand to the default browser.

use tauri::Url;

/// Accepts only `https` addresses with a host. Anything else — `http`,
/// `file:`, a custom scheme — could open a local program or file, or send the
/// user somewhere in the clear, so it is refused.
pub fn external_url(candidate: &str) -> Result<Url, String> {
    let refused = || format!("Yalnızca https:// ile başlayan adresler açılabilir: {candidate}");
    let url = Url::parse(candidate).map_err(|_| refused())?;
    let has_host = url.host_str().is_some_and(|host| !host.is_empty());
    if url.scheme() == "https" && has_host {
        Ok(url)
    } else {
        Err(refused())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn https_address_is_accepted() {
        let url = external_url("https://example.com/docs?q=1").unwrap();
        assert_eq!(url.as_str(), "https://example.com/docs?q=1");
    }

    #[test]
    fn http_address_is_refused() {
        assert!(external_url("http://example.com").is_err());
    }

    #[test]
    fn file_address_is_refused() {
        assert!(external_url("file:///C:/Windows/System32/calc.exe").is_err());
    }

    #[test]
    fn script_and_custom_schemes_are_refused() {
        assert!(external_url("javascript:alert(1)").is_err());
        assert!(external_url("ms-settings:privacy").is_err());
    }

    #[test]
    fn address_without_host_is_refused() {
        assert!(external_url("https://").is_err());
    }

    #[test]
    fn text_that_is_not_an_address_is_refused() {
        assert!(external_url("example.com").is_err());
        assert!(external_url("").is_err());
    }
}
