//! T27: the user's own terminal is out of the agents' reach. The core, its
//! helpers and everything that talks to them are built without it, so there
//! is nothing an agent, another program or another computer could ask for.

use std::fs;
use std::path::{Path, PathBuf};

/// Where the terminal is made, and where the window opens one.
const MAY_KNOW_IT: [&str; 2] = [
    "crates/phoenix-platform/src/terminal.rs",
    "crates/phoenix-platform/src/lib.rs",
];
/// What a program needs to open one.
const NAMES: [&str; 3] = ["users_shell", "TerminalOutput", "CreatePseudoConsole"];

fn root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .ancestors()
        .nth(2)
        .expect("the tests stand in the repository")
        .to_owned()
}

fn sources_in(folder: &Path, found: &mut Vec<PathBuf>) {
    for entry in fs::read_dir(folder).expect("the folder is read") {
        let path = entry.expect("an entry").path();
        if path.is_dir() {
            sources_in(&path, found);
        } else if path.extension().is_some_and(|suffix| suffix == "rs") {
            found.push(path);
        }
    }
}

#[test]
fn nothing_agents_reach_can_open_or_read_the_terminal() {
    let root = root();
    let mut sources = Vec::new();
    sources_in(&root.join("crates"), &mut sources);
    assert!(sources.len() > 100, "the sources were not found");

    let knowing: Vec<String> = sources
        .iter()
        .filter(|path| {
            let text =
                String::from_utf8_lossy(&fs::read(path).expect("a source is read")).into_owned();
            NAMES.iter().any(|name| text.contains(name))
        })
        .map(|path| {
            path.strip_prefix(&root)
                .expect("it stands in the repository")
                .to_string_lossy()
                .replace('\\', "/")
        })
        .collect();

    let mut expected = MAY_KNOW_IT.map(str::to_owned).to_vec();
    expected.sort();
    let mut knowing = knowing;
    knowing.sort();
    assert_eq!(knowing, expected);
}
