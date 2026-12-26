//! A short name such as `opus` stands for the newest model the CLI knew when
//! it was built. The account can have a newer one before that; the CLI is
//! then told which model its short names mean.

use crate::models::{Listed, newest_first, version_of};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant};

/// What was learnt is looked up again after this.
const FRESH: Duration = Duration::from_secs(60 * 60);
/// The CLI says so in place of an answer, with the id behind it.
const REFUSAL: &str = "issue with the selected model (";

/// Shared by the sessions and whoever lists the models.
#[derive(Debug, Clone, Default)]
pub struct NewerModels(Arc<Mutex<Known>>);

#[derive(Debug, Default)]
struct Known {
    /// By family, such as `opus`: the id its short name is to mean.
    by_family: BTreeMap<String, String>,
    /// The account did not get in to these.
    refused: BTreeSet<String>,
    asked: Option<Instant>,
}

impl NewerModels {
    /// Nobody has asked the CLI for its list yet.
    pub fn is_unknown(&self) -> bool {
        self.known().asked.is_none()
    }

    pub fn is_old(&self) -> bool {
        (self.known().asked).is_some_and(|asked| asked.elapsed() > FRESH)
    }

    /// Whatever came of it.
    pub(crate) fn note_asked(&self) {
        self.known().asked = Some(Instant::now());
    }

    /// `used` are ids that have answered this account.
    pub(crate) fn learn(&self, listed: &[Listed], used: &[String]) {
        let mut known = self.known();
        let mut by_family = BTreeMap::new();
        for entry in listed.iter().filter(|entry| entry.is_short_name()) {
            let Some((family, version)) = entry.resolved.as_deref().and_then(version_of) else {
                continue;
            };
            let mut newer: Vec<&String> = used
                .iter()
                .filter(|id| !known.refused.contains(without_size(id)))
                .filter(|id| version_of(id).is_some_and(|(of, v)| of == family && v > version))
                .collect();
            newer.sort_by(|a, b| newest_first(a, b));
            if let Some(id) = newer.first() {
                by_family.insert(family.to_owned(), without_size(id).to_owned());
            }
        }
        known.by_family = by_family;
    }

    /// The newer model behind the short name that stands for `id`.
    pub(crate) fn in_place_of(&self, id: &str) -> Option<String> {
        let (family, _) = version_of(id)?;
        self.known().by_family.get(family).cloned()
    }

    /// What the CLI reads its short names from. What the user has set
    /// themself stays.
    pub(crate) fn environment(&self) -> Vec<(String, String)> {
        (self.known().by_family.iter())
            .map(|(family, id)| (variable(family), id.clone()))
            .filter(|(name, _)| std::env::var_os(name).is_none())
            .collect()
    }

    /// Reads what the CLI says in place of an answer. A model the account
    /// has no way in to is not put behind a short name again.
    pub(crate) fn note_refusal(&self, line: &str) {
        let Some((_, after)) = line.split_once(REFUSAL) else {
            return;
        };
        let refused = without_size(after.split(')').next().unwrap_or_default());
        let mut known = self.known();
        // An agent that only quotes the sentence names none of these.
        if known.by_family.values().any(|id| id == refused) {
            known.by_family.retain(|_, id| id != refused);
            known.refused.insert(refused.to_owned());
        }
    }

    fn known(&self) -> MutexGuard<'_, Known> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

fn variable(family: &str) -> String {
    format!("ANTHROPIC_DEFAULT_{}_MODEL", family.to_ascii_uppercase())
}

/// The CLI decides itself how much context the account may use.
fn without_size(id: &str) -> &str {
    id.split('[').next().unwrap_or(id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_protocol::AgentModel;

    fn listed(id: &str, resolved: &str) -> Listed {
        Listed {
            model: AgentModel {
                id: id.to_owned(),
                name: id.to_owned(),
                description: String::new(),
                is_default: id == "default",
                efforts: None,
            },
            resolved: Some(resolved.to_owned()),
        }
    }

    fn learnt(used: &[&str]) -> NewerModels {
        let newer = NewerModels::default();
        let used: Vec<String> = used.iter().map(|&id| id.to_owned()).collect();
        let list = [
            listed("default", "claude-opus-5-5"),
            listed("opus", "claude-opus-5-5"),
            listed("haiku", "claude-haiku-5-5"),
            listed("claude-sonnet-5", "claude-sonnet-5"),
        ];
        newer.learn(&list, &used);
        newer
    }

    fn told(newer: &NewerModels) -> Vec<(String, String)> {
        newer.environment()
    }

    #[test]
    fn short_name_means_the_newest_model_that_has_answered() {
        let used = [
            "claude-opus-5-6[1m]",
            "claude-opus-5-10",
            "claude-opus-5-9-20270101",
            "claude-haiku-4-5-20251001",
        ];
        let opus = (
            "ANTHROPIC_DEFAULT_OPUS_MODEL".to_owned(),
            "claude-opus-5-10".to_owned(),
        );
        assert_eq!(told(&learnt(&used)), [opus]);
    }

    #[test]
    fn nothing_is_told_when_the_cli_knows_the_newest_or_has_no_short_name() {
        let used = ["claude-opus-5-5", "claude-opus-4-8", "claude-sonnet-5-6"];
        assert!(told(&learnt(&used)).is_empty());
    }

    #[test]
    fn model_the_account_cannot_use_is_left_for_what_the_cli_knows() {
        let newer = learnt(&["claude-opus-5-6"]);
        newer.note_refusal("There's an issue with the selected model (claude-haiku-5-5). It may");
        assert_eq!(told(&newer).len(), 1, "that was another model");

        newer.note_refusal(
            "There's an issue with the selected model (claude-opus-5-6[1m]). It may not exist",
        );
        assert!(told(&newer).is_empty());
        let again = [listed("opus", "claude-opus-5-5")];
        newer.learn(&again, &["claude-opus-5-6".to_owned()]);
        assert!(told(&newer).is_empty(), "and it is not tried again");
    }
}
