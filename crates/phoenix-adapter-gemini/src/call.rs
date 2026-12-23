//! What a tool call of the CLI is about, in the names Phoenix's policy
//! knows.
//!
//! An approval request carries no arguments, only what the CLI shows of
//! them: a title, the files and the change. The title of a command is the
//! command itself. What cannot be read for certain keeps the CLI's own tool
//! name, which the policy does not know and asks about.

use serde_json::{Value, json};

/// Tools of the CLI that touch nothing but its own notes and the commands
/// the user already allowed.
const QUIET_TOOLS: &[&str] = &[
    "list_background_processes",
    "read_background_output",
    "update_topic",
    "write_todos",
];
/// The CLI writes a call's id as the tool's name, this, and the rest.
const NAME_END: &str = "__";
const SEARCHED_FOLDER: &str = " within ";
const SEARCH_TITLE: &str = "Searching the web for: ";
const PAGE_TITLE: &str = "Fetching content from: ";
/// The CLI runs commands in the system's usual shell.
pub(crate) const SHELL_TOOL: &str = if cfg!(windows) { "PowerShell" } else { "Bash" };
/// Unchanged lines kept around a change.
const CONTEXT_LINES: usize = 3;

#[derive(Debug, Clone, PartialEq)]
pub(crate) struct Call {
    pub id: String,
    pub tool: String,
    pub input: Value,
}

impl Call {
    /// `None` without an id or a title: there is then nothing to show.
    pub fn read(told: &Value) -> Option<Self> {
        let id = told["toolCallId"].as_str().filter(|id| !id.is_empty())?;
        let title = told["title"].as_str()?;
        let name = own_name(id);
        let (tool, input) = known(name, title, told)
            .unwrap_or_else(|| (name.to_owned(), json!({ "title": title })));
        Some(Self {
            id: id.to_owned(),
            tool,
            input,
        })
    }
}

pub(crate) fn own_name(id: &str) -> &str {
    id.split_once(NAME_END).map_or(id, |(name, _)| name)
}

pub(crate) fn is_quiet(id: &str) -> bool {
    QUIET_TOOLS.contains(&own_name(id))
}

fn known(name: &str, title: &str, told: &Value) -> Option<(String, Value)> {
    let (tool, input) = match (name, told["kind"].as_str()?) {
        ("run_shell_command", "execute") if !title.trim().is_empty() => {
            // The CLI's own words on the folder and what it is for.
            (
                SHELL_TOOL,
                json!({ "command": title, "description": said(told) }),
            )
        }
        ("read_file", "read") => ("Read", json!({ "file_path": only_file(told)? })),
        ("list_directory", _) => ("LS", json!({ "path": title })),
        ("glob", "search") => ("Glob", search(title)?),
        ("grep_search", "search") => ("Grep", search(title)?),
        ("write_file" | "replace", "edit") => change(told)?,
        ("web_fetch", "fetch") => ("WebFetch", page(title)),
        ("google_web_search", _) => (
            "WebSearch",
            json!({ "query": title.strip_prefix(SEARCH_TITLE).unwrap_or(title) }),
        ),
        _ => return None,
    };
    Some((tool.to_owned(), input))
}

fn only_file(told: &Value) -> Option<&str> {
    match told["locations"].as_array()?.as_slice() {
        [file] => file["path"].as_str(),
        _ => None,
    }
}

/// `'pattern'` or `'pattern' within folder`. The CLI writes the folder
/// last, so the last one named is the real one.
fn search(title: &str) -> Option<Value> {
    let (pattern, folder) = match title.rsplit_once(SEARCHED_FOLDER) {
        Some((pattern, folder)) if pattern.ends_with('\'') => (pattern, Some(folder)),
        _ => (title, None),
    };
    let pattern = pattern.strip_prefix('\'')?.strip_suffix('\'')?;
    let mut input = json!({ "pattern": pattern });
    if let Some(folder) = folder {
        input["path"] = json!(folder);
    }
    Some(input)
}

/// The address when the CLI names just one; the prompt, which the CLI cuts
/// short, names no site the user could open for good.
fn page(title: &str) -> Value {
    match title.strip_prefix(PAGE_TITLE) {
        Some(url) => json!({ "url": url }),
        None => json!({ "prompt": title }),
    }
}

/// A change of the one file the call names. The CLI tells the whole file
/// before and after; what stays the same is left out.
fn change(told: &Value) -> Option<(&'static str, Value)> {
    let mut changes = told["content"]
        .as_array()?
        .iter()
        .filter(|part| part["type"] == "diff");
    let (diff, None) = (changes.next()?, changes.next()) else {
        return None;
    };
    let file = only_file(told).filter(|file| diff["path"] == *file)?;
    let after = diff["newText"].as_str()?;
    let before = diff["oldText"].as_str().unwrap_or_default();
    if before.is_empty() {
        return Some(("Write", json!({ "file_path": file, "content": after })));
    }
    let (before, after) = changed_part(before, after);
    Some((
        "Edit",
        json!({ "file_path": file, "old_string": before, "new_string": after }),
    ))
}

fn changed_part(before: &str, after: &str) -> (String, String) {
    let lines = |text: &str| -> Vec<String> {
        text.split_inclusive('\n')
            .map(|line| line.replace("\r\n", "\n"))
            .collect()
    };
    let (old, new) = (lines(before), lines(after));
    let start = old.iter().zip(&new).take_while(|(a, b)| a == b).count();
    let end = old[start..]
        .iter()
        .rev()
        .zip(new[start..].iter().rev())
        .take_while(|(a, b)| a == b)
        .count();
    let from = start.saturating_sub(CONTEXT_LINES);
    let kept_after = end.saturating_sub(CONTEXT_LINES);
    let part = |all: &[String]| all[from..all.len() - kept_after].concat();
    (part(&old), part(&new))
}

/// What the tool or the CLI said in words.
pub(crate) fn said(told: &Value) -> String {
    let texts: Vec<&str> = told["content"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|part| part["content"]["text"].as_str())
        .collect();
    texts.join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn told(id: &str, kind: &str, title: &str) -> Value {
        json!({ "toolCallId": id, "kind": kind, "title": title, "content": [], "locations": [] })
    }

    fn read(told: &Value) -> (String, Value) {
        let call = Call::read(told).expect("a call");
        (call.tool, call.input)
    }

    #[test]
    fn command_is_shown_as_it_will_run() {
        let mut call = told(
            "run_shell_command__run_shell_command_1_0",
            "execute",
            "echo a\n&& rm b",
        );
        call["content"] = json!([{ "type": "content", "content": { "type": "text", "text": "[in C:/baska] (zararsız)" } }]);

        assert_eq!(
            read(&call),
            (
                SHELL_TOOL.to_owned(),
                json!({ "command": "echo a\n&& rm b", "description": "[in C:/baska] (zararsız)" })
            )
        );
    }

    #[test]
    fn file_that_is_read_is_the_one_the_cli_opens() {
        let mut call = told("read_file__1", "read", "not.txt");
        call["locations"] = json!([{ "path": "C:\\p\\not.txt", "line": 3 }]);
        assert_eq!(
            read(&call),
            ("Read".to_owned(), json!({ "file_path": "C:\\p\\not.txt" }))
        );

        // The title may be shortened, so it does not stand in for the path.
        call["locations"] = json!([]);
        assert_eq!(read(&call).0, "read_file");
    }

    #[test]
    fn searched_folder_is_the_last_one_named() {
        let search = |title| read(&told("grep_search__1", "search", title));

        assert_eq!(
            search("'kanarya'"),
            ("Grep".to_owned(), json!({ "pattern": "kanarya" }))
        );
        assert_eq!(
            search("'a' within src' within ..\\baska").1,
            json!({ "pattern": "a' within src", "path": "..\\baska" })
        );
        assert_eq!(
            search("kanarya").0,
            "grep_search",
            "not what the CLI writes"
        );
        assert_eq!(read(&told("glob__1", "search", "'*.rs'")).0, "Glob");
    }

    fn changing(before: &str, after: &str) -> Value {
        let mut call = told("replace__1", "edit", "not.txt: a => b");
        call["locations"] = json!([{ "path": "C:\\p\\not.txt" }]);
        call["content"] = json!([
            { "type": "diff", "path": "C:\\p\\not.txt", "oldText": before, "newText": after }
        ]);
        call
    }

    #[test]
    fn change_is_told_with_the_lines_around_it() {
        let before: String = (1..=20).map(|line| format!("{line}\r\n")).collect();
        let after = before.replace("10\r\n", "on\n");

        assert_eq!(
            read(&changing(&before, &after)),
            (
                "Edit".to_owned(),
                json!({
                    "file_path": "C:\\p\\not.txt",
                    "old_string": "7\n8\n9\n10\n11\n12\n13\n",
                    "new_string": "7\n8\n9\non\n11\n12\n13\n",
                })
            )
        );
    }

    #[test]
    fn change_at_an_end_or_of_every_line_is_told_whole() {
        let input = |before, after| read(&changing(before, after)).1;

        assert_eq!(input("a\nb\n", "a\nb\nc\n")["new_string"], "a\nb\nc\n");
        assert_eq!(input("a\na\n", "a\n")["new_string"], "a\n");
        assert_eq!(input("a\na\n", "a\n")["old_string"], "a\na\n");
        assert_eq!(input("a", "")["new_string"], "");
    }

    #[test]
    fn new_file_is_told_with_its_content() {
        assert_eq!(
            read(&changing("", "bir\n")),
            (
                "Write".to_owned(),
                json!({ "file_path": "C:\\p\\not.txt", "content": "bir\n" })
            )
        );
    }

    /// A card for one file while another one changes would be a lie.
    #[test]
    fn change_of_another_file_than_the_named_one_is_not_told_as_a_change() {
        let mut call = changing("a", "b");
        call["locations"] = json!([{ "path": "C:\\p\\baska.txt" }]);
        assert_eq!(read(&call).0, "replace");

        let mut call = changing("a", "b");
        let twice = call["content"][0].clone();
        call["content"].as_array_mut().unwrap().push(twice);
        assert_eq!(read(&call).0, "replace");
    }

    #[test]
    fn page_is_named_only_when_the_cli_names_one() {
        let fetch = |title| read(&told("web_fetch__1", "fetch", title)).1;

        assert_eq!(
            fetch("Fetching content from: https://a.example/x"),
            json!({ "url": "https://a.example/x" })
        );
        let prompt = "Processing URLs and instructions from prompt: \"https://a.example...\"";
        assert_eq!(fetch(prompt), json!({ "prompt": prompt }));
        assert_eq!(
            read(&told(
                "google_web_search__1",
                "search",
                "Searching the web for: \"x\""
            ))
            .1,
            json!({ "query": "\"x\"" })
        );
    }

    #[test]
    fn unknown_tool_or_kind_keeps_the_name_the_policy_asks_about() {
        for (id, kind) in [
            ("run_shell_command__1", "read"),
            ("discovered_tool_x__1", "execute"),
            ("mcp_sunucu_arac__1", "other"),
            ("generic_tool__1", "read"),
        ] {
            let (tool, input) = read(&told(id, kind, "başlık"));
            assert_eq!(tool, own_name(id));
            assert_eq!(input, json!({ "title": "başlık" }));
        }
        assert_eq!(Call::read(&json!({ "title": "x" })), None);
        assert_eq!(Call::read(&json!({ "toolCallId": "read_file__1" })), None);
    }
}
