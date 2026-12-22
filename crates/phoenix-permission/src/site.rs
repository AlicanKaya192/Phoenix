//! Which web site an address leads to, for a yes that covers that site only.

/// Endings that name a machine on this computer or its own network.
const LOCAL_ENDINGS: &[&str] = &[
    "localhost",
    "local",
    "internal",
    "intranet",
    "lan",
    "home",
    "corp",
    "arpa",
];

/// The site of a plain web address. `None` when the address is local, is a
/// number, or is written in a way two programs could read differently; such
/// a page is asked every time.
pub(crate) fn site_of(url: &str) -> Option<String> {
    let (scheme, rest) = url.split_once("://")?;
    if !["https", "http"].contains(&scheme.to_ascii_lowercase().as_str()) {
        return None;
    }
    // A sign-in part, a port, a backslash and an escape all stay in the
    // host, where the check of its letters refuses them.
    let host = rest.split(['/', '?', '#']).next()?.to_ascii_lowercase();
    let labels: Vec<&str> = host.split('.').collect();
    let ending = labels.last()?;
    let is_public = labels.len() > 1
        && labels.iter().all(|label| is_plain_label(label))
        && ending.starts_with(|c: char| c.is_ascii_lowercase())
        && !LOCAL_ENDINGS.contains(ending);
    is_public.then_some(host)
}

fn is_plain_label(label: &str) -> bool {
    !label.is_empty()
        && label
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}
