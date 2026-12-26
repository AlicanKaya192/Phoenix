//! Asking the CLI which models it offers.

use crate::cli::ClaudeCli;
use crate::newer::NewerModels;
use phoenix_platform::ProcessGroup;
use phoenix_protocol::{AgentModel, efforts_to_choose};
use serde_json::{Value, json};
use std::cmp::Ordering;
use std::process::Stdio;
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, Command};
use tokio::time::timeout;

/// The CLI's own entry for "whatever it would use anyway".
pub(crate) const DEFAULT_MODEL: &str = "default";
const REQUEST_ID: &str = "phoenix-models";
const ANSWER_TIMEOUT: Duration = Duration::from_secs(30);

impl ClaudeCli {
    /// The models the CLI offers this account now, from its answer to
    /// `initialize`; no message is sent, so no turn runs. The answer also
    /// describes the account, which is not read. `None` when the CLI gives
    /// no list in time.
    ///
    /// A new model may work before the CLI lists it, so the ones in `used`
    /// that the list does not hold stand right after the default, and the
    /// newest of a family behind its short name; `newer` keeps those.
    pub async fn models(&self, used: &[String], newer: &NewerModels) -> Option<Vec<AgentModel>> {
        let mut command = Command::new(self.program());
        command
            .args(["-p", "--verbose"])
            .args(["--input-format", "stream-json"])
            .args(["--output-format", "stream-json"])
            .args(["--setting-sources", "project"])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .kill_on_drop(true);
        // Project settings may start programs. Nobody who could not replace
        // the CLI itself can put any in the folder it is installed in.
        if let Some(folder) = self.program().parent() {
            command.current_dir(folder);
        }
        ProcessGroup::hold_back(command.as_std_mut());
        let mut child = command.spawn().ok()?;
        let group = ProcessGroup::let_go(child.id()?).ok()?;

        let models = timeout(ANSWER_TIMEOUT, ask(&mut child)).await;

        if let Some(group) = group {
            // Failure here means the processes are already gone.
            let _ = group.terminate();
        }
        let _ = child.kill().await;
        newer.note_asked();
        let listed = models.ok().flatten()?;
        newer.learn(&listed, used);
        Some(offered(&listed, used, newer))
    }
}

/// One entry of the CLI's list.
pub(crate) struct Listed {
    pub model: AgentModel,
    /// The model behind a short name such as `opus`.
    pub resolved: Option<String>,
}

impl Listed {
    /// `opus` or `default`, not one certain version.
    pub fn is_short_name(&self) -> bool {
        version_of(&self.model.id).is_none()
    }

    /// The entry with the newer model behind its short name, and then the one
    /// it stood for, which can still be chosen by its id.
    fn moved_on(&self, newer: &NewerModels) -> Option<Vec<AgentModel>> {
        let before = self.resolved.as_deref().filter(|_| self.is_short_name())?;
        let now = shown_name(&newer.in_place_of(before)?)?;
        let was = shown_name(before)?;
        let mut model = self.model.clone();
        model.description = model.description.replace(&was, &now);
        if model.is_default {
            return Some(vec![model]);
        }
        model.name = now;
        let earlier = AgentModel {
            id: before.to_owned(),
            name: was,
            ..self.model.clone()
        };
        Some(vec![model, earlier])
    }

    fn stands_for(&self, id: &str) -> bool {
        let same = |listed: &str| plain_id(listed) == plain_id(id);
        same(&self.model.id)
            || self.resolved.as_deref().is_some_and(same)
            || shown_name(id).is_some_and(|name| name == self.model.name)
    }
}

fn offered(listed: &[Listed], used: &[String], newer: &NewerModels) -> Vec<AgentModel> {
    let mut models: Vec<AgentModel> = Vec::new();
    for entry in listed {
        let moved_on = entry.moved_on(newer);
        let entries = moved_on.unwrap_or_else(|| vec![entry.model.clone()]);
        let is_new = |id: &str| models.iter().all(|model| model.id != id);
        let entries: Vec<_> = (entries.into_iter()).filter(|it| is_new(&it.id)).collect();
        models.extend(entries);
    }
    let mut unlisted: Vec<AgentModel> = Vec::new();
    for id in used {
        let is_known = models
            .iter()
            .any(|model| shown_name(id).as_ref() == Some(&model.name))
            || listed.iter().any(|entry| entry.stands_for(id))
            || unlisted
                .iter()
                .any(|model| plain_id(&model.id) == plain_id(id));
        if !is_known {
            unlisted.push(AgentModel {
                id: id.clone(),
                name: shown_name(id).unwrap_or_else(|| id.clone()),
                description: String::new(),
                is_default: false,
                efforts: efforts_of_family(listed, id),
            });
        }
    }
    let after_default = models
        .iter()
        .position(|model| model.is_default)
        .map_or(0, |default| default + 1);
    models.splice(after_default..after_default, unlisted);
    models
}

/// What the CLI says of a model of the same family. A newer one that it does
/// not list yet is told in the same words how hard to work.
fn efforts_of_family(listed: &[Listed], id: &str) -> Option<Vec<String>> {
    let family = |name: &str| name.split(' ').next().map(str::to_owned);
    let wanted = family(&shown_name(id)?);
    listed
        .iter()
        .find(|entry| family(&entry.model.name) == wanted)?
        .model
        .efforts
        .clone()
}

/// The id without the release date and the context size some ids end with.
fn plain_id(id: &str) -> &str {
    let id = id.split('[').next().unwrap_or(id);
    match id.rsplit_once('-') {
        Some((rest, date)) if date.len() == 8 && is_number(date) => rest,
        _ => id,
    }
}

/// `claude-opus-5-6` as its family and its version. `None` for an id of
/// another shape.
pub(crate) fn version_of(id: &str) -> Option<(&str, Vec<u32>)> {
    let (family, version) = plain_id(id).strip_prefix("claude-")?.split_once('-')?;
    let is_family = !family.is_empty() && family.chars().all(|c| c.is_ascii_lowercase());
    let version = version
        .split('-')
        .map(|part| part.parse().ok().filter(|_| is_number(part)))
        .collect::<Option<_>>()?;
    is_family.then_some((family, version))
}

pub(crate) fn newest_first(a: &str, b: &str) -> Ordering {
    let version = |id| version_of(id).map(|(_, version)| version);
    version(b).cmp(&version(a))
}

/// `claude-opus-5-6` as the CLI would show it: "Opus 5.6". `None` for an id
/// of another shape.
fn shown_name(id: &str) -> Option<String> {
    let (family, version) = version_of(id)?;
    let first = family.chars().next()?;
    let version: Vec<String> = version.iter().map(u32::to_string).collect();
    Some(format!(
        "{}{} {}",
        first.to_ascii_uppercase(),
        &family[1..],
        version.join(".")
    ))
}

fn is_number(text: &str) -> bool {
    !text.is_empty() && text.chars().all(|c| c.is_ascii_digit())
}

async fn ask(child: &mut Child) -> Option<Vec<Listed>> {
    let request = json!({
        "type": "control_request",
        "request_id": REQUEST_ID,
        "request": { "subtype": "initialize" },
    });
    let mut stdin = child.stdin.take()?;
    stdin
        .write_all(format!("{request}\n").as_bytes())
        .await
        .ok()?;
    let mut lines = BufReader::new(child.stdout.take()?).lines();
    while let Some(line) = lines.next_line().await.ok()? {
        let Ok(message) = serde_json::from_str::<Value>(&line) else {
            continue;
        };
        if message["type"] == "control_response" && message["response"]["request_id"] == REQUEST_ID
        {
            let listed = message["response"]["response"]["models"].as_array()?;
            return Some(listed.iter().filter_map(listed_model).collect());
        }
    }
    None
}

/// An entry without an id cannot be chosen, so it is left out.
fn listed_model(entry: &Value) -> Option<Listed> {
    let id = entry["value"].as_str()?;
    Some(Listed {
        model: AgentModel {
            id: id.to_owned(),
            name: entry["displayName"].as_str().unwrap_or(id).to_owned(),
            description: entry["description"].as_str().unwrap_or_default().to_owned(),
            is_default: id == DEFAULT_MODEL,
            efforts: efforts_to_choose(
                entry["supportedEffortLevels"]
                    .as_array()
                    .into_iter()
                    .flatten()
                    .filter_map(|level| level.as_str().map(str::to_owned)),
            ),
        },
        resolved: entry["resolvedModel"].as_str().map(str::to_owned),
    })
}
