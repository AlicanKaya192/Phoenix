//! Files whose content Phoenix neither keeps nor shows.

/// Names of files that hold keys and passwords; `*` stands for any text.
/// At most one `*`, at the start or the end.
const PATTERNS: &[&str] = &[
    ".env",
    ".env.*",
    "*.pem",
    "*.key",
    "*.pfx",
    "*.p12",
    "id_rsa*",
    "id_ed25519*",
];

/// Whether the file at `path` is one whose content is left out, judged by
/// its name alone, in any letter case.
pub fn is_secret(path: &str) -> bool {
    let separators: &[char] = if cfg!(windows) { &['/', '\\'] } else { &['/'] };
    let name = path
        .rsplit(separators)
        .next()
        .unwrap_or(path)
        .to_lowercase();
    PATTERNS
        .iter()
        .any(|pattern| match pattern.split_once('*') {
            Some((start, end)) => name.starts_with(start) && name.ends_with(end),
            None => name == *pattern,
        })
}

/// Arguments that make git leave these files out.
pub(crate) fn all_but_secrets() -> Vec<String> {
    PATTERNS
        .iter()
        .map(|pattern| format!(":(top,exclude,icase,glob)**/{pattern}"))
        .collect()
}

/// Arguments that make git look at these files alone.
pub(crate) fn only_secrets() -> Vec<String> {
    PATTERNS
        .iter()
        .map(|pattern| format!(":(top,icase,glob)**/{pattern}"))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn files_of_keys_are_known_by_name_in_any_case() {
        for path in [
            ".env",
            "a/b/.ENV",
            ".env.production",
            "server.PEM",
            "x.key",
            "x.pfx",
            "x.p12",
            "id_rsa",
            "ssh/id_ed25519.pub",
        ] {
            assert!(is_secret(path), "{path}");
        }
        for path in [
            "environment.ts",
            ".envrc",
            "key.rs",
            "my_id_rsa",
            ".env/a.txt",
            "",
        ] {
            assert!(!is_secret(path), "{path}");
        }
    }
}
