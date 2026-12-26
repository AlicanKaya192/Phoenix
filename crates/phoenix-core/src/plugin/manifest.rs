//! What a plugin's file says, read strictly: a field nobody knows here could
//! be one the user should have been told of.

use crate::guidelines::is_invisible;
use crate::mcp::{check_endpoint, check_name};
use crate::secret::is_variable_name;
use phoenix_platform::OWN_VARIABLES;
use phoenix_protocol::{
    ApiEventKind, McpEndpoint, McpRefusal, PLUGIN_FOLDER, PluginAbout, PluginCommand,
    PluginListener, PluginRefusal,
};
use serde::Deserialize;
use serde_json::Value;
use std::collections::HashSet;
use std::path::Path;

const SCHEMA: u64 = 1;
/// In characters, for a name, a version, a publisher and a site.
const LONGEST_WORDS: usize = 80;
const LONGEST_DESCRIPTION: usize = 300;
const MOST_LISTED: usize = 20;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Written {
    #[serde(rename = "schema")]
    _schema: u64,
    id: String,
    name: String,
    version: String,
    #[serde(default)]
    publisher: String,
    #[serde(default)]
    description: String,
    events: Option<Events>,
    mcp: Option<Run>,
    /// A program that speaks the Agent Client Protocol.
    agent: Option<Run>,
    #[serde(default)]
    sites: Vec<String>,
    #[serde(default)]
    secrets: Vec<String>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Events {
    command: String,
    #[serde(default)]
    args: Vec<String>,
    kinds: Vec<ApiEventKind>,
    #[serde(default)]
    text: bool,
    #[serde(default)]
    write: bool,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Run {
    command: String,
    #[serde(default)]
    args: Vec<String>,
}

pub(super) struct Manifest {
    pub about: PluginAbout,
    /// The names of the values it needs.
    pub values: Vec<String>,
}

pub(super) fn read(text: &str) -> Result<Manifest, PluginRefusal> {
    let not_understood = |why: String| PluginRefusal::FileNotUnderstood { why };
    // Some editors of Windows put it there.
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    let value: Value =
        serde_json::from_str(text).map_err(|error| not_understood(error.to_string()))?;
    if value["schema"].as_u64().is_some_and(|it| it > SCHEMA) {
        return Err(PluginRefusal::MadeForNewer);
    }
    let written: Written =
        serde_json::from_value(value).map_err(|error| not_understood(error.to_string()))?;
    check_name(&written.id).map_err(|_| PluginRefusal::IdInvalid)?;
    let words = [&written.name, &written.version, &written.publisher];
    if let Some(bad) = words
        .into_iter()
        .chain(&written.sites)
        .find(|words| !is_readable(words, LONGEST_WORDS))
    {
        return Err(not_understood(format!("not one short line: {bad:?}")));
    }
    if !is_readable(&written.description, LONGEST_DESCRIPTION) {
        return Err(not_understood("the description is too long".to_owned()));
    }
    if written.name.trim().is_empty() || written.version.trim().is_empty() {
        return Err(not_understood("name and version must be given".to_owned()));
    }
    if written.sites.len() > MOST_LISTED || written.secrets.len() > MOST_LISTED {
        return Err(not_understood("too many sites or secrets".to_owned()));
    }
    check_values(&written.secrets)?;
    if written.events.is_none() && written.mcp.is_none() && written.agent.is_none() {
        return Err(PluginRefusal::AsksNothing);
    }
    let listener = written.events.map(|events| PluginListener {
        run: PluginCommand {
            command: events.command,
            args: events.args,
        },
        kinds: events.kinds,
        reads: events.text,
        writes: events.write,
    });
    let command = |run: Run| PluginCommand {
        command: run.command,
        args: run.args,
    };
    Ok(Manifest {
        about: PluginAbout {
            id: written.id,
            name: written.name,
            version: written.version,
            publisher: written.publisher,
            description: written.description,
            listener,
            tools: written.mcp.map(command),
            agent: written.agent.map(command),
            sites: written.sites,
        },
        values: written.secrets,
    })
}

/// What the user is shown stands there as it is, and nothing beside it.
fn is_readable(words: &str, limit: usize) -> bool {
    words.chars().count() <= limit
        && !words
            .chars()
            .any(|char| char.is_control() || is_invisible(char))
}

fn check_values(names: &[String]) -> Result<(), PluginRefusal> {
    let mut seen = HashSet::new();
    for name in names {
        let upper = name.to_ascii_uppercase();
        let is_fit = is_variable_name(name)
            && name.len() <= LONGEST_WORDS
            && !upper.starts_with(OWN_VARIABLES);
        if !is_fit || !seen.insert(upper) {
            return Err(PluginRefusal::ValueNameInvalid { name: name.clone() });
        }
    }
    Ok(())
}

/// The command as it is started from `folder`. `has` says whether the plugin
/// brought a file of that name.
pub(super) fn ready(
    run: &PluginCommand,
    folder: &Path,
    has: impl Fn(&str) -> bool,
) -> Result<McpEndpoint, PluginRefusal> {
    let place = folder.display().to_string();
    let filled = |text: &str| text.replace(PLUGIN_FOLDER, &place);
    let own = run.command.replace('\\', "/");
    let own = own.strip_prefix("./").unwrap_or(&own);
    let command = if has(own) {
        folder.join(own).display().to_string()
    } else {
        filled(&run.command)
    };
    let endpoint = McpEndpoint::Command {
        command,
        args: run.args.iter().map(|argument| filled(argument)).collect(),
    };
    match check_endpoint(&endpoint) {
        Ok(()) => Ok(endpoint),
        Err(McpRefusal::SecretInText) => Err(PluginRefusal::SecretInText),
        Err(_) => Err(PluginRefusal::CommandInvalid {
            command: run.command.clone(),
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn whole() -> Value {
        json!({
            "schema": 1,
            "id": "surum-notu",
            "name": "Sürüm notu",
            "version": "0.2.0",
            "events": { "command": "node", "args": ["{folder}/dinle.js"], "kinds": ["turn_finished"] },
        })
    }

    fn with(change: impl FnOnce(&mut Value)) -> Result<Manifest, PluginRefusal> {
        let mut value = whole();
        change(&mut value);
        read(&value.to_string())
    }

    #[test]
    fn nothing_is_asked_for_that_the_file_does_not_say() {
        let manifest = read(&whole().to_string()).expect("it is whole");

        let listener = manifest.about.listener.expect("it listens");
        assert_eq!(listener.kinds, [ApiEventKind::TurnFinished]);
        assert!(!listener.reads && !listener.writes);
        assert_eq!(manifest.about.tools, None);
        assert!(manifest.about.sites.is_empty() && manifest.values.is_empty());
        assert!(read(&format!("\u{feff}{}", whole())).is_ok());
    }

    #[test]
    fn file_the_guide_shows_is_one_phoenix_takes() {
        for guide in [
            include_str!("../../../../docs/plugins.md"),
            include_str!("../../../../docs/plugins.tr.md"),
        ] {
            let shown = guide.split("```json\n").nth(1).expect("an example");
            let shown = shown.split("```").next().expect("its end");
            let about = read(shown).expect("it is whole").about;
            assert!(about.listener.is_some() && about.tools.is_some() && about.agent.is_some());
        }
    }

    #[test]
    fn field_nobody_knows_here_is_refused() {
        for change in [
            (|it: &mut Value| it["izinler"] = json!("hepsi")) as fn(&mut Value),
            |it| it["events"]["shell"] = json!(true),
            |it| it["events"]["kinds"] = json!(["her_sey"]),
            |it| it["name"] = json!("Bir\nİki"),
            |it| it["name"] = json!("gizli\u{202e}"),
            |it| it["name"] = json!(" "),
            |it| it["sites"] = json!(["a".repeat(LONGEST_WORDS + 1)]),
        ] {
            assert!(matches!(
                with(change).map(|_| ()),
                Err(PluginRefusal::FileNotUnderstood { .. })
            ));
        }
    }

    #[test]
    fn file_of_a_newer_phoenix_is_told_apart_from_a_broken_one() {
        let newer = with(|it| {
            it["schema"] = json!(2);
            it["bambaska"] = json!(1);
        });
        assert_eq!(newer.map(|_| ()), Err(PluginRefusal::MadeForNewer));
    }

    #[test]
    fn plugin_has_a_name_a_tool_can_carry_and_something_to_do() {
        for id in ["phoenix-ek", "a__b", "Sürüm", "", "../x"] {
            let refused = with(|it| it["id"] = json!(id));
            assert_eq!(refused.map(|_| ()), Err(PluginRefusal::IdInvalid), "{id}");
        }
        let idle = with(|it| it["events"] = Value::Null);
        assert_eq!(idle.map(|_| ()), Err(PluginRefusal::AsksNothing));
        for names in [json!(["PHOENIX_KEY"]), json!(["A B"]), json!(["A", "a"])] {
            assert!(matches!(
                with(|it| it["secrets"] = names).map(|_| ()),
                Err(PluginRefusal::ValueNameInvalid { .. })
            ));
        }
    }

    #[test]
    fn command_is_a_file_it_brought_or_a_program_of_this_computer() {
        let folder = std::env::temp_dir().join("eklenti");
        let has = |name: &str| name == "bin/dinle.exe";
        let run = |command: &str, args: &[&str]| {
            let run = PluginCommand {
                command: command.to_owned(),
                args: args.iter().map(|it| (*it).to_owned()).collect(),
            };
            ready(&run, &folder, has)
        };

        for own in ["bin/dinle.exe", "./bin/dinle.exe", "bin\\dinle.exe"] {
            let Ok(McpEndpoint::Command { command, .. }) = run(own, &[]) else {
                panic!("{own} is its own");
            };
            assert_eq!(Path::new(&command), folder.join("bin/dinle.exe"));
        }
        let Ok(McpEndpoint::Command { command, args }) = run("node", &["{folder}/a.js"]) else {
            panic!("a bare name is looked up");
        };
        assert_eq!(command, "node");
        assert_eq!(args, [format!("{}/a.js", folder.display())]);
        for bad in ["bin/yok.exe", "../disarida.exe", ""] {
            assert_eq!(
                run(bad, &[]),
                Err(PluginRefusal::CommandInvalid {
                    command: bad.to_owned()
                })
            );
        }
        assert_eq!(
            run("node", &["--password", "cok-gizli"]),
            Err(PluginRefusal::SecretInText)
        );
    }
}
