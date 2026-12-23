//! Asking the CLI which models it offers.

use crate::cli::ClaudeCli;
use phoenix_platform::ProcessGroup;
use phoenix_protocol::{AgentModel, efforts_to_choose};
use serde_json::{Value, json};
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
    /// that the list does not hold stand right after the default.
    pub async fn models(&self, used: &[String]) -> Option<Vec<AgentModel>> {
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
        models.ok().flatten().map(|listed| offered(&listed, used))
    }
}

/// One entry of the CLI's list.
struct Listed {
    model: AgentModel,
    /// The model behind a short name such as `opus`.
    resolved: Option<String>,
}

impl Listed {
    fn stands_for(&self, id: &str) -> bool {
        let same = |listed: &str| plain_id(listed) == plain_id(id);
        same(&self.model.id)
            || self.resolved.as_deref().is_some_and(same)
            || shown_name(id).is_some_and(|name| name == self.model.name)
    }
}

fn offered(listed: &[Listed], used: &[String]) -> Vec<AgentModel> {
    let mut unlisted: Vec<AgentModel> = Vec::new();
    for id in used {
        let is_known = listed.iter().any(|entry| entry.stands_for(id))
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
    let after_default = listed
        .iter()
        .position(|entry| entry.model.is_default)
        .map_or(0, |default| default + 1);
    let mut models: Vec<AgentModel> = listed.iter().map(|entry| entry.model.clone()).collect();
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

/// `claude-opus-5-6` as the CLI would show it: "Opus 5.6". `None` for an id
/// of another shape.
fn shown_name(id: &str) -> Option<String> {
    let (family, version) = plain_id(id).strip_prefix("claude-")?.split_once('-')?;
    let is_plain =
        family.chars().all(|c| c.is_ascii_lowercase()) && version.split('-').all(is_number);
    let first = family.chars().next().filter(|_| is_plain)?;
    Some(format!(
        "{}{} {}",
        first.to_ascii_uppercase(),
        &family[1..],
        version.replace('-', ".")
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
