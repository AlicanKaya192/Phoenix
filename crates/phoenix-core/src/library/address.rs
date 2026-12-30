//! The address of a repository on GitHub, and whether the user wrote it.

const GITHUB: &str = "https://github.com/";
/// What a page of GitHub puts between a repository and a folder of it: one of
/// these, and the branch.
const VIEWS: [&str; 2] = ["tree", "blob"];

/// A public repository, or a folder of it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct Address {
    /// `owner/name`.
    pub repository: String,
    /// Empty for all of it.
    pub folder: String,
}

impl Address {
    /// `None` for whatever is no plain address of a repository or a folder on
    /// github.com. The branch an address names is left out: Phoenix looks at
    /// the one the repository shows by itself.
    pub fn parse(text: &str) -> Option<Self> {
        let rest = text.trim().strip_prefix(GITHUB)?;
        let mut parts = rest.strip_suffix('/').unwrap_or(rest).split('/');
        let owner = parts.next().filter(|name| is_repository_part(name))?;
        let name = parts.next()?;
        let name = name.strip_suffix(".git").unwrap_or(name);
        if !is_repository_part(name) {
            return None;
        }
        let mut folder: Vec<&str> = parts.collect();
        if folder.first().is_some_and(|view| VIEWS.contains(view)) {
            folder.drain(..folder.len().min(2));
        }
        // The page of the skill's own file stands for its folder.
        folder.pop_if(|last| *last == super::scan::SKILL_FILE);
        folder
            .iter()
            .all(|name| is_folder_name(name))
            .then(|| Self {
                repository: format!("{owner}/{name}"),
                folder: folder.join("/"),
            })
    }

    /// As the user reads it, without a branch.
    pub fn shown(&self) -> String {
        if self.folder.is_empty() {
            format!("{GITHUB}{}", self.repository)
        } else {
            format!("{GITHUB}{}/{}", self.repository, self.folder)
        }
    }

    /// Whether `path` is below the folder.
    pub fn holds(&self, path: &str) -> bool {
        self.folder.is_empty()
            || path
                .strip_prefix(&self.folder)
                .is_some_and(|rest| rest.starts_with('/'))
    }

    /// Whether `text` names the repository by its address on GitHub. Its bare
    /// `owner/name` does not count: a way to a file looks the same.
    pub fn is_named_in(&self, text: &str) -> bool {
        let text = text.to_ascii_lowercase();
        let host = "github.com/";
        text.match_indices(host).any(|(at, _)| {
            let named: String = text[at + host.len()..]
                .chars()
                .take_while(|sign| is_plain(*sign) || *sign == '/')
                .collect();
            stands_alone(&text[..at]) && self.is_repository(&named)
        })
    }

    /// Whether what follows the host in small letters is this repository, or
    /// something in it.
    fn is_repository(&self, named: &str) -> bool {
        let mut parts = named.split('/');
        let (Some(owner), Some(name)) = (parts.next(), parts.next()) else {
            return false;
        };
        // The full stop may end the user's sentence.
        let name = name.trim_end_matches('.');
        let name = name.strip_suffix(".git").unwrap_or(name);
        format!("{owner}/{name}") == self.repository.to_ascii_lowercase()
    }
}

/// Whether a host that follows `before` is a whole one, and no part of
/// another address.
fn stands_alone(before: &str) -> bool {
    let before = before.strip_suffix("www.").unwrap_or(before);
    let before = ["https://", "http://"]
        .iter()
        .find_map(|scheme| before.strip_suffix(scheme))
        .unwrap_or(before);
    !before
        .chars()
        .next_back()
        .is_some_and(|sign| is_plain(sign) || matches!(sign, '/' | '@' | ':' | '=' | '%'))
}

fn is_plain(sign: char) -> bool {
    sign.is_ascii_alphanumeric() || matches!(sign, '-' | '_' | '.')
}

/// Goes into addresses as it is.
pub(super) fn is_repository_part(part: &str) -> bool {
    !part.is_empty() && !part.starts_with(['-', '.']) && part.chars().all(is_plain)
}

fn is_folder_name(name: &str) -> bool {
    !matches!(name, "" | "." | "..") && name.chars().all(is_plain)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn address(text: &str) -> Address {
        Address::parse(text).expect(text)
    }

    #[test]
    fn a_repository_or_a_folder_of_it_is_an_address() {
        for (text, shown) in [
            (" https://github.com/Bir/beceriler ", "Bir/beceriler"),
            ("https://github.com/bir/beceriler.git", "bir/beceriler"),
            ("https://github.com/bir/beceriler/", "bir/beceriler"),
            (
                "https://github.com/bir/beceriler/skills/pdf",
                "bir/beceriler/skills/pdf",
            ),
            (
                "https://github.com/bir/beceriler/tree/main",
                "bir/beceriler",
            ),
            (
                "https://github.com/bir/beceriler/tree/main/.claude/skills/",
                "bir/beceriler/.claude/skills",
            ),
            (
                "https://github.com/bir/beceriler/blob/main/pdf/SKILL.md",
                "bir/beceriler/pdf",
            ),
        ] {
            assert_eq!(address(text).shown(), format!("https://github.com/{shown}"));
        }
    }

    #[test]
    fn nothing_else_is_one() {
        for text in [
            "",
            "bir/beceriler",
            "github.com/bir/beceriler",
            "http://github.com/bir/beceriler",
            "https://gitlab.com/bir/beceriler",
            "https://github.com.kotu.example/bir/beceriler",
            "https://raw.githubusercontent.com/bir/beceriler",
            "https://ben:sifre@github.com/bir/beceriler",
            "https://github.com@kotu.example/bir/beceriler",
            "https://github.com:8443/bir/beceriler",
            "git@github.com:bir/beceriler.git",
            "file:///C:/bir/beceriler",
            "https://github.com/bir",
            "https://github.com/bir/",
            "https://github.com//beceriler",
            "https://github.com/-bir/beceriler",
            "https://github.com/bir/..",
            "https://github.com/bir/beceriler/../../iki/kotu",
            "https://github.com/bir/beceriler/a//b",
            "https://github.com/bir/beceriler?tab=readme",
            "https://github.com/bir/beceriler#readme",
            "https://github.com/bir/beceriler/a%2fb",
            "https://github.com/bir/beceriler\nx",
        ] {
            assert_eq!(Address::parse(text), None, "{text}");
        }
    }

    #[test]
    fn the_user_wrote_it_only_where_the_whole_address_stands() {
        let asked = address("https://github.com/bir/beceriler/skills");
        for said in [
            "https://github.com/bir/beceriler",
            "Şunu kur: https://github.com/Bir/Beceriler.git, olur mu",
            "(github.com/bir/beceriler)",
            "www.github.com/bir/beceriler.",
            "http://github.com/bir/beceriler/tree/main/baska",
            "https://github.com/bir/beceriler?tab=readme",
        ] {
            assert!(asked.is_named_in(said), "{said}");
        }
        for said in [
            "",
            "bir/beceriler klasörüne bak",
            "https://github.com/bir",
            "https://github.com/bir/beceriler-2",
            "https://github.com/iki/bir/beceriler",
            "https://gitlab.com/bir/beceriler",
            "https://kotugithub.com/bir/beceriler",
            "https://kotu.example/github.com/bir/beceriler",
            "https://ben@github.com/bir/beceriler",
            "https://kotu.example/?a=github.com/bir/beceriler",
        ] {
            assert!(!asked.is_named_in(said), "{said}");
        }
    }

    #[test]
    fn a_folder_holds_what_is_below_it() {
        let folder = address("https://github.com/bir/beceriler/skills");
        assert!(folder.holds("skills/pdf/SKILL.md"));
        assert!(!folder.holds("skills2/pdf/SKILL.md"));
        assert!(address("https://github.com/bir/beceriler").holds("SKILL.md"));
    }
}
