//! What a path in a tool call points at, judged from its text alone: the
//! file may not exist yet, and links are not followed. Only
//! [`leads_inside`] and [`ends_up_inside`] look at the disk.

use crate::grants::Access;
use crate::policy::ToolCall;
use regex::Regex;
use std::env;
use std::fs;
use std::path::{Component, Path, PathBuf, Prefix};
use std::sync::LazyLock;

/// Folders whose files run code or set up a tool: a write there takes
/// effect later, outside any question Phoenix asks.
const CODE_RUNNING_FOLDERS: &[&str] = &[
    ".git", ".claude", ".codex", ".gemini", ".vscode", ".idea", ".husky",
];
const CODE_RUNNING_FILES: &[&str] = &[".mcp.json"];
/// Folders that hold keys and access tokens.
const KEY_FOLDERS: &[&str] = &[".ssh", ".gnupg", ".aws", ".azure", ".kube", ".docker"];
/// Where the agent CLIs keep their sign-in, below the home folder.
const SIGN_IN_FILES: &[&str] = &[
    ".claude/.credentials.json",
    ".codex/auth.json",
    ".gemini/oauth_creds.json",
    ".gemini/gemini-credentials.json",
];

/// Where the agent CLIs look for what the user taught their agents, in the
/// home folder and in a project.
const AGENT_FOLDERS: &[&str] = &[".claude", ".codex", ".gemini", ".agents"];
/// The folders in them that hold commands, skills and agents.
const DEFINITION_FOLDERS: &[&str] = &[
    "commands",
    "skills",
    "agents",
    "prompts",
    "policies",
    "extensions",
];

/// An agent CLI's folder in a command, and any of its definition folders.
static NAMES_AGENT_FOLDER: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"\.(claude|codex|gemini|agents)([^\w-]|$)").expect("pattern compiles")
});
static NAMES_DEFINITION_FOLDER: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"\b(commands|skills|agents|prompts|policies|extensions)\b")
        .expect("pattern compiles")
});
/// What an agent CLI or git runs by itself: the agents' settings with their
/// hooks and servers, and the hooks of a commit. `hooks` and `plugins` count
/// only right below the agent's folder, as projects have folders of that name.
static NAMES_WHAT_STARTS_ITSELF: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r"\.(claude|codex|gemini)[./]*/(hooks|plugins|extensions|policies)\b|\.mcp\.json\b|\.git[./]*/(hooks|config)\b|\.husky\b",
    )
    .expect("pattern compiles")
});
static NAMES_AGENT_SETTINGS: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"\b(settings(\.local)?\.json|config\.toml)\b").expect("pattern compiles")
});
/// The whole folder, or a part of it the text does not spell out: files
/// put there may land among the definitions.
static NAMES_ALL_OF_AGENT_FOLDER: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"\.(claude|codex|gemini|agents)([./]*([^\w./-]|$)|/+[\w.-]*[*?\[{$%])")
        .expect("pattern compiles")
});

static NAMES_POLICY_FILE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"\bphoenix/+policy\.json").expect("pattern compiles"));
static NAMES_PROGRAM_DATA: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"programdata|allusersprofile").expect("pattern compiles"));
/// The name alone, not as a part of a longer one such as `phoenix-core`.
static NAMES_PHOENIX: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(^|[^\w.-])phoenix([^\w-]|$)").expect("pattern compiles"));

/// The short name Windows gives a long one, such as `GIT~1`.
static SHORT_NAME: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"~\d").expect("short name pattern compiles"));

/// Whether `path` is `folder` or below it, compared by name only.
pub fn is_inside(path: &Path, folder: &Path) -> bool {
    match (normalised(path), normalised(folder)) {
        (Some(path), Some(folder)) => path.starts_with(folder),
        _ => false,
    }
}

/// Whether a tool that opens `path` stays in `folder`, whatever links and
/// other spellings lie on the way. A file that is not there yet counts by
/// the folder it would be made in; a path that cannot be followed is out.
pub(crate) fn leads_inside(path: &Path, folder: &Path) -> bool {
    // Another drive or computer is out, and is not even looked at: asking
    // another computer for a file signs in to it.
    let drive = drive_of(path);
    if !path.is_absolute() || drive == Drive::Elsewhere || drive != drive_of(folder) {
        return false;
    }
    let Some(folder) = followed(folder) else {
        return false;
    };
    // Windows applies `..` to the names, other systems to where a link has
    // led. The path has to stay inside either way.
    [normalised(path), Some(path.to_owned())]
        .into_iter()
        .all(|reading| {
            reading
                .and_then(|path| followed(&path))
                .is_some_and(|path| is_inside(&path, &folder))
        })
}

/// Whether a tool that opens `path` ends up in `folder` through a link or
/// another spelling. Where a path leads that cannot be followed is not
/// known, so only a yes says something.
pub(crate) fn ends_up_inside(path: &Path, folder: &Path) -> bool {
    if !path.is_absolute() || drive_of(path) == Drive::Elsewhere {
        return false;
    }
    followed(folder).is_some_and(|folder| {
        [normalised(path), Some(path.to_owned())]
            .into_iter()
            .flatten()
            .filter_map(|path| followed(&path))
            .any(|path| is_inside(&path, &folder))
    })
}

/// Whether a command names the folder of the policy file in one of the ways
/// its whole path does not show: by a variable of Windows, or below a folder
/// the command goes to first.
pub(crate) fn names_policy_place(command: &str) -> bool {
    readings(command).iter().any(|text| {
        NAMES_POLICY_FILE.is_match(text)
            || (NAMES_PROGRAM_DATA.is_match(text) && NAMES_PHOENIX.is_match(text))
    })
}

/// What a command may mean, without quotes: a backslash separates names in
/// PowerShell and disappears in a POSIX shell, so either reading counts.
pub(crate) fn readings(command: &str) -> [String; 2] {
    let unquoted = command.replace(['"', '\''], "").to_lowercase();
    [unquoted.replace('\\', "/"), unquoted.replace('\\', "")]
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Drive {
    /// The system has no drives, or the path names none.
    None,
    Letter(u8),
    /// On another computer, or a device.
    Elsewhere,
}

fn drive_of(path: &Path) -> Drive {
    let Some(Component::Prefix(prefix)) = path.components().next() else {
        return Drive::None;
    };
    match prefix.kind() {
        Prefix::Disk(letter) | Prefix::VerbatimDisk(letter) => {
            Drive::Letter(letter.to_ascii_uppercase())
        }
        _ => Drive::Elsewhere,
    }
}

/// Where the path leads once the links in the part of it that exists are
/// followed; `None` when that cannot be told.
fn followed(path: &Path) -> Option<PathBuf> {
    for part in path.ancestors() {
        match fs::canonicalize(part) {
            Ok(found) => {
                let rest = path.strip_prefix(part).ok()?;
                let is_plain = rest
                    .components()
                    .all(|name| matches!(name, Component::Normal(_)));
                return is_plain.then(|| found.join(rest));
            }
            // A link that leads nowhere yet: writing to it would make a file
            // wherever it points.
            Err(_) if fs::symlink_metadata(part).is_ok() => return None,
            Err(_) => {}
        }
    }
    None
}

/// The path with `.` removed and `..` applied; `None` when `..` climbs
/// above the root or a name is unclear. On Windows, spellings the system
/// reads as the same name become the same: letter case, trailing dots and
/// spaces, and a stream.
pub(crate) fn normalised(path: &Path) -> Option<PathBuf> {
    let mut parts = PathBuf::new();
    for component in path.components() {
        match component {
            Component::CurDir => {}
            Component::ParentDir => {
                if !parts.pop() {
                    return None;
                }
            }
            Component::Normal(name) if cfg!(windows) => {
                let name = name.to_string_lossy().to_lowercase();
                let name = name.split(':').next().unwrap_or_default();
                let name = name.trim_end_matches(['.', ' ']);
                if name.is_empty() {
                    return None;
                }
                parts.push(name);
            }
            Component::Prefix(_) | Component::RootDir if cfg!(windows) => {
                parts.push(component.as_os_str().to_ascii_lowercase());
            }
            other => parts.push(other.as_os_str()),
        }
    }
    Some(parts)
}

/// Separators as `/` and letters in lower case, so a path matches however
/// it is written.
pub(crate) fn unified(text: &str) -> String {
    text.replace('\\', "/").to_lowercase()
}

/// The path a tool would open for `text`, seen from `base`. The CLIs read
/// `~` as the home folder and, on Windows, `/c/` as a drive.
pub(crate) fn resolved(text: &str, base: &Path) -> PathBuf {
    if let Some(rest) = text.strip_prefix('~')
        && (rest.is_empty() || rest.starts_with(['/', '\\']))
        && let Some(home) = env::home_dir()
    {
        return home.join(rest.trim_start_matches(['/', '\\']));
    }
    if cfg!(windows)
        && let Some((drive, rest)) = posix_drive(text)
    {
        return PathBuf::from(format!("{drive}:/{rest}"));
    }
    base.join(text)
}

/// `/c/Users` as `('c', "Users")`.
fn posix_drive(text: &str) -> Option<(char, &str)> {
    let mut rest = text.strip_prefix('/')?.chars();
    let drive = rest.next().filter(char::is_ascii_alphabetic)?;
    let rest = rest.as_str();
    match rest.strip_prefix('/') {
        Some(rest) => Some((drive, rest)),
        None => rest.is_empty().then_some((drive, rest)),
    }
}

/// Whether `text`, a path as an agent writes it, stands for the whole
/// project or more.
pub fn names_the_whole_project(text: &str, project: &Path) -> bool {
    let place = resolved(text, project);
    is_inside(project, &place) || leads_inside(project, &place)
}

/// The folder a file pattern searches, seen from `base`; `None` when what
/// follows its first wildcard may lead out of that folder.
pub(crate) fn searched_folder(pattern: &str, base: &Path) -> Option<PathBuf> {
    let wildcard = pattern.find(['*', '?', '[', '{']).unwrap_or(pattern.len());
    let (literal, rest) = pattern.split_at(wildcard);
    let leads_out = ["..", ":", "~", "{/", ",/", "{\\", ",\\"]
        .iter()
        .any(|part| rest.contains(part));
    if leads_out {
        return None;
    }
    let folder = literal
        .rfind(['/', '\\'])
        .map_or("", |end| &literal[..=end]);
    Some(resolved(folder, base))
}

pub(crate) fn sign_in_files() -> impl Iterator<Item = PathBuf> {
    env::home_dir()
        .into_iter()
        .flat_map(|home| SIGN_IN_FILES.iter().map(move |file| home.join(file)))
}

/// Whether `access` to `path` is never opened in advance: writing a file
/// that runs code or sets a tool up, and touching a key. `project` may
/// itself lie below such a folder; only what is inside it counts then.
pub(crate) fn needs_a_look_every_time(path: &Path, project: &Path, access: Access) -> bool {
    let (Some(path), Some(project)) = (normalised(path), normalised(project)) else {
        return true;
    };
    let names = names_in(path.strip_prefix(&project).unwrap_or(&path));
    let has_one_of = |list: &[&str]| names.iter().any(|name| list.contains(&name.as_str()));
    let runs_code = has_one_of(CODE_RUNNING_FOLDERS)
        || has_one_of(CODE_RUNNING_FILES)
        || names
            .windows(2)
            .any(|pair| pair[0] == ".github" && pair[1] == "workflows");
    let is_shortened = cfg!(windows) && names.iter().any(|name| SHORT_NAME.is_match(name));
    // Also where the project itself is such a folder, as when the user works
    // on a skill: whoever changes it changes what agents do elsewhere.
    let changes_an_agent = is_agent_folder(&project) || lies_in_definitions(&names_in(&path));
    has_one_of(KEY_FOLDERS)
        || is_shortened
        || (access == Access::Write && (runs_code || changes_an_agent))
}

fn names_in(path: &Path) -> Vec<String> {
    path.components()
        .filter(|part| matches!(part, Component::Normal(_)))
        .map(|part| part.as_os_str().to_string_lossy().to_lowercase())
        .collect()
}

fn lies_in_definitions(names: &[String]) -> bool {
    names.windows(2).any(|pair| {
        AGENT_FOLDERS.contains(&pair[0].as_str()) && DEFINITION_FOLDERS.contains(&pair[1].as_str())
    })
}

/// Whether `text`, a command or a path, names a place where an agent CLI
/// finds its commands, skills, agents or settings, a folder that holds them
/// all, or something else that starts by itself.
pub(crate) fn names_agent_definitions(text: &str) -> bool {
    readings(text).iter().any(|text| {
        NAMES_ALL_OF_AGENT_FOLDER.is_match(text)
            || NAMES_WHAT_STARTS_ITSELF.is_match(text)
            || (NAMES_AGENT_FOLDER.is_match(text)
                && (NAMES_DEFINITION_FOLDER.is_match(text) || NAMES_AGENT_SETTINGS.is_match(text)))
    })
}

/// Whether what is done in `folder` lands among an agent CLI's definitions
/// without naming them.
pub(crate) fn is_agent_folder(folder: &Path) -> bool {
    normalised(folder).is_none_or(|folder| {
        let names = names_in(&folder);
        lies_in_definitions(&names)
            || names
                .last()
                .is_some_and(|name| AGENT_FOLDERS.contains(&name.as_str()))
    })
}

/// The texts of `call`'s fields that name a file, folder or file pattern.
pub(crate) fn text_fields<'a>(
    call: ToolCall<'a>,
    fields: &'a [&'a str],
) -> impl Iterator<Item = &'a str> {
    fields
        .iter()
        .filter_map(move |field| call.input[*field].as_str())
}
