//! Files whose content Phoenix neither keeps nor shows.

/// Names of files that hold keys and passwords; `*` stands for any text.
/// At most one `*`, at the start or the end.
const PATTERNS: &[&str] = &[
    ".env",
    ".env.*",
    "*.env",
    "*.pem",
    "*.key",
    "*.pfx",
    "*.p12",
    "*.kdbx",
    "id_rsa*",
    "id_dsa*",
    "id_ecdsa*",
    "id_ed25519*",
    ".npmrc",
    ".pypirc",
    ".netrc",
    "_netrc",
    ".pgpass",
    ".git-credentials",
];

/// Whether the file at `path` is one whose content is left out, judged by
/// its name alone, in any letter case.
pub fn is_secret(path: &str) -> bool {
    let separators: &[char] = if cfg!(windows) { &['/', '\\'] } else { &['/'] };
    let name = path.rsplit(separators).next().unwrap_or(path);
    // Windows opens the same file by its name with dots, spaces or a stream
    // after it.
    let name = if cfg!(windows) {
        let file = name.split(':').next().unwrap_or(name);
        file.trim_end_matches(['.', ' '])
    } else {
        name
    };
    let name = name.to_lowercase();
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
            "id_ecdsa",
            "id_dsa",
            "production.env",
            ".npmrc",
            "ev/.netrc",
            "_netrc",
            ".pypirc",
            ".pgpass",
            ".git-credentials",
            "kasa.kdbx",
        ] {
            assert!(is_secret(path), "{path}");
        }
        for path in [
            "environment.ts",
            ".envrc",
            "key.rs",
            "my_id_rsa",
            ".env/a.txt",
            "npmrc.md",
            "env",
            "",
        ] {
            assert!(!is_secret(path), "{path}");
        }
    }

    #[cfg(windows)]
    #[test]
    fn name_that_opens_the_same_file_on_windows_is_known_too() {
        for path in [".env.", ".env ", "a\\x.pem..", ".env::$DATA", "x.key:a"] {
            assert!(is_secret(path), "{path}");
        }
    }
}
