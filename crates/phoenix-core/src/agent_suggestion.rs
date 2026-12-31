//! Agents an agent suggests to the user. The suggestion is one event of its
//! session; the user's list stays as it is until they add it, and then it is
//! what they saw, with the model and the permissions they left on the card.

use crate::guidelines::{revealed, single_spaced};
use crate::library::{SkillAnswer, SuggestionError};
use crate::recorder::Recorder;
use crate::session::{lock, new_id};
use crate::turn_counts::TurnCounts;
use phoenix_protocol::{
    AgentAdding, AgentChoice, AgentDefinition, AgentKind, AgentPermissions, AgentSuggestionOutcome,
    AskedModel, EventKind, is_effort,
};
use phoenix_store::StoreError;
use serde_json::{Value, json};
use std::hash::{BuildHasher, RandomState};
use std::sync::{Arc, Mutex};

/// In characters.
const LONGEST_NAME: usize = 60;
/// As long as a guideline or the instruction of a role may be.
const LONGEST_ROLE: usize = 2000;
const LONGEST_MODEL: usize = 100;
/// Of one session in one turn.
const MOST_IN_A_TURN: u32 = 5;

/// An agent as it was shown, and as it would be added.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct SuggestedAgent {
    pub name: String,
    pub role: String,
    pub permissions: AgentPermissions,
    pub runs_on: Option<AskedModel>,
    pub effort: Option<String>,
}

impl SuggestedAgent {
    /// The same with what the user chose for it.
    pub fn with(self, choice: Option<AgentChoice>) -> Self {
        match choice {
            Some(AgentChoice {
                permissions,
                runs_on,
                effort,
            }) => Self {
                permissions,
                runs_on,
                effort,
                ..self
            },
            None => self,
        }
    }
}

pub(crate) struct AgentSuggestions {
    recorder: Arc<Recorder>,
    shown: TurnCounts,
    /// Held from the look at the record to the entry in it, so that nothing
    /// is settled twice.
    settling: Mutex<()>,
    fingerprint_key: RandomState,
}

impl AgentSuggestions {
    pub fn new(recorder: Arc<Recorder>) -> Self {
        Self {
            recorder,
            shown: TurnCounts::up_to(MOST_IN_A_TURN),
            settling: Mutex::default(),
            fingerprint_key: RandomState::new(),
        }
    }

    /// The session's turn is over, or a new one starts.
    pub fn start_over(&self, session_id: &str) {
        self.shown.start_over(session_id);
    }

    /// Records the suggestion in `input` for the window to show.
    pub fn propose(
        &self,
        session_id: &str,
        input: &Value,
        agents: &[AgentDefinition],
    ) -> SkillAnswer {
        let SuggestedAgent {
            name,
            role,
            permissions,
            runs_on,
            effort,
        } = match read(input) {
            Ok(agent) => agent,
            Err(why) => return SkillAnswer::refused(why),
        };
        if is_taken(&name, agents) {
            return SkillAnswer::refused(
                "Not shown: the user has an agent of this name already. Take another name, or \
                 leave theirs as it is.",
            );
        }
        if self
            .recorder
            .holds_secret(session_id, &format!("{name} {role}"))
        {
            return SkillAnswer::refused(
                "Not shown: something in it looks like a secret. Write it without.",
            );
        }
        if !self.shown.count_one(session_id) {
            return SkillAnswer::refused(
                "Not shown: this turn has suggested enough agents. Do not call this again before \
                 the user's next message.",
            );
        }
        let whole = json!([name, role, permissions, runs_on, effort]).to_string();
        let suggested = EventKind::AgentSuggested {
            suggestion_id: new_id(),
            fingerprint: format!("{:016x}", self.fingerprint_key.hash_one(whole)),
            name,
            role,
            permissions,
            runs_on,
            effort,
        };
        if self.recorder.record(session_id, &suggested).is_err() {
            return SkillAnswer::refused("Not shown: the suggestion could not be recorded.");
        }
        SkillAnswer {
            done: true,
            text: "The user sees the agent. Nothing is kept unless they add it, and you will not \
                   hear whether they do. Go on without waiting."
                .to_owned(),
        }
    }

    /// Settles a suggestion the user answered, if it is open and what they
    /// saw; `add` puts it on their list. One that is taken stays open.
    pub fn answer(
        &self,
        session_id: &str,
        suggestion_id: &str,
        fingerprint: &str,
        add: Option<impl FnOnce(SuggestedAgent) -> Result<AgentAdding, StoreError>>,
    ) -> Result<Option<AgentAdding>, SuggestionError> {
        let _settling = lock(&self.settling);
        let (agent, shown) = self.open(session_id, suggestion_id)?;
        if shown != fingerprint {
            return Err(SuggestionError::NotWhatWasShown);
        }
        let adding = add.map(|add| add(agent)).transpose()?;
        let outcome = match adding {
            Some(AgentAdding::Taken) => return Ok(adding),
            Some(AgentAdding::Added) => AgentSuggestionOutcome::Added,
            None => AgentSuggestionOutcome::Dismissed,
        };
        let settled = EventKind::AgentSuggestionSettled {
            suggestion_id: suggestion_id.to_owned(),
            outcome,
        };
        self.recorder.record(session_id, &settled)?;
        Ok(adding)
    }

    fn open(
        &self,
        session_id: &str,
        wanted: &str,
    ) -> Result<(SuggestedAgent, String), SuggestionError> {
        let mut open = None;
        for event in self.recorder.events_after(session_id, 0)? {
            match event.kind {
                EventKind::AgentSuggested {
                    suggestion_id,
                    fingerprint,
                    name,
                    role,
                    permissions,
                    runs_on,
                    effort,
                } if suggestion_id == wanted => {
                    let agent = SuggestedAgent {
                        name,
                        role,
                        permissions,
                        runs_on,
                        effort,
                    };
                    open = Some((agent, fingerprint));
                }
                EventKind::AgentSuggestionSettled { suggestion_id, .. }
                    if suggestion_id == wanted =>
                {
                    open = None;
                }
                _ => {}
            }
        }
        open.ok_or(SuggestionError::NotOpen)
    }
}

/// Whether one of the user's agents would be told from it by nobody.
pub(crate) fn is_taken(name: &str, agents: &[AgentDefinition]) -> bool {
    let plain = |name: &str| single_spaced(name).to_lowercase();
    agents.iter().any(|agent| plain(&agent.name) == plain(name))
}

/// The agent as it would be added; or what the one that suggests it has to do
/// otherwise.
fn read(input: &Value) -> Result<SuggestedAgent, String> {
    let given = |field: &str| visible_line(input[field].as_str().unwrap_or_default());
    let agent = SuggestedAgent {
        name: given("name"),
        role: given("role"),
        permissions: wanted_permissions(&input["permissions"])?,
        runs_on: wanted_model(input)?,
        effort: wanted_effort(input)?,
    };
    if agent.name.is_empty() || agent.role.is_empty() {
        return Err("Not shown: give the agent a name, and say what it does.".to_owned());
    }
    for (what, text, longest) in [
        ("name", &agent.name, LONGEST_NAME),
        ("role", &agent.role, LONGEST_ROLE),
    ] {
        let length = text.chars().count();
        if length > longest {
            return Err(format!(
                "Not shown: the {what} may have {longest} characters, this one has {length}."
            ));
        }
    }
    Ok(agent)
}

/// What it may do beside reading files.
fn wanted_permissions(wanted: &Value) -> Result<AgentPermissions, String> {
    let mut permissions = AgentPermissions::OF_A_NEW_AGENT;
    for one in wanted.as_array().into_iter().flatten() {
        match one.as_str() {
            Some("read_files") => {}
            Some("write_files") => permissions.write_files = true,
            Some("run_commands") => permissions.run_commands = true,
            Some("use_web") => permissions.use_web = true,
            _ => {
                return Err(format!(
                    "Not shown: there is no permission {one}. There are write_files, \
                     run_commands and use_web."
                ));
            }
        }
    }
    Ok(permissions)
}

/// The model it is to run on. Whether there is one of that id, the user sees
/// on the card.
fn wanted_model(input: &Value) -> Result<Option<AskedModel>, String> {
    let given = |field: &str| input[field].as_str().map(str::trim).unwrap_or_default();
    let (program, model) = (given("program"), given("model"));
    if program.is_empty() && model.is_empty() {
        return Ok(None);
    }
    let agent = match program {
        "claude" => AgentKind::Claude,
        "codex" => AgentKind::Codex,
        "gemini" => AgentKind::Gemini,
        _ => {
            return Err(
                "Not shown: with a model, say whose it is: claude, codex or gemini.".to_owned(),
            );
        }
    };
    let is_plain = |sign: char| sign.is_ascii_alphanumeric() || "-._:/[]".contains(sign);
    if model.is_empty() || model.len() > LONGEST_MODEL || !model.chars().all(is_plain) {
        return Err("Not shown: model takes the id of one model, such as sonnet.".to_owned());
    }
    Ok(Some(AskedModel {
        agent,
        model: model.to_owned(),
    }))
}

/// How hard that model is to work. The window has the words its program takes.
fn wanted_effort(input: &Value) -> Result<Option<String>, String> {
    let effort = input["effort"].as_str().map(str::trim).unwrap_or_default();
    if effort.is_empty() {
        return Ok(None);
    }
    if input["model"]
        .as_str()
        .is_none_or(|it| it.trim().is_empty())
    {
        return Err("Not shown: an effort goes with a model. Name one, or neither.".to_owned());
    }
    if !is_effort(effort) {
        return Err("Not shown: effort takes one word, such as low, medium or high.".to_owned());
    }
    Ok(Some(effort.to_owned()))
}

/// `text` on one line, with what nobody can see written out: the user reads
/// all that the agent would be told.
fn visible_line(text: &str) -> String {
    let line = single_spaced(text);
    revealed(&line).unwrap_or(line)
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_store::{DatabaseKey, KEY_LEN, Store};
    use phoenix_testkit::fresh_dir;
    use std::cell::RefCell;

    const SESSION: &str = "s-1";

    fn input(name: &str, role: &str) -> Value {
        json!({ "name": name, "role": role })
    }

    fn bench(name: &str) -> AgentSuggestions {
        let folder = fresh_dir(&std::env::temp_dir().to_string_lossy(), name);
        let key = DatabaseKey::from_bytes(&[9; KEY_LEN]).expect("valid length");
        let store = Store::open(&folder.join("phoenix.db"), &key).expect("store opens");
        AgentSuggestions::new(Arc::new(Recorder::new(store)))
    }

    /// The last card: its id, its fingerprint and the agent on it.
    fn card(bench: &AgentSuggestions) -> (String, String, SuggestedAgent) {
        let events = bench.recorder.events_after(SESSION, 0).expect("read");
        let last = events.into_iter().rev().find_map(|event| match event.kind {
            EventKind::AgentSuggested {
                suggestion_id,
                fingerprint,
                name,
                role,
                permissions,
                runs_on,
                effort,
            } => {
                let agent = SuggestedAgent {
                    name,
                    role,
                    permissions,
                    runs_on,
                    effort,
                };
                Some((suggestion_id, fingerprint, agent))
            }
            _ => None,
        });
        last.expect("a card")
    }

    fn cards(bench: &AgentSuggestions) -> usize {
        let events = bench.recorder.events_after(SESSION, 0).expect("read");
        let is_card = |kind: &EventKind| matches!(kind, EventKind::AgentSuggested { .. });
        events.iter().filter(|event| is_card(&event.kind)).count()
    }

    type Adder = fn(SuggestedAgent) -> Result<AgentAdding, StoreError>;
    const NOT_ADDED: Option<Adder> = None;

    #[test]
    fn what_is_added_is_what_was_shown_and_only_once() {
        let bench = bench("phoenix-ajan-ekle");
        assert!(
            bench
                .propose(SESSION, &input(" Test\nci ", "Testleri\r\n koşar."), &[])
                .done
        );
        let (id, fingerprint, shown) = card(&bench);
        assert_eq!((&*shown.name, &*shown.role), ("Test ci", "Testleri koşar."));

        let added = RefCell::new(Vec::new());
        let add = |agent| {
            added.borrow_mut().push(agent);
            Ok(AgentAdding::Added)
        };
        let other = bench.answer(SESSION, &id, "0000000000000000", Some(add));
        assert!(matches!(other, Err(SuggestionError::NotWhatWasShown)));
        assert!(added.borrow().is_empty());

        let answered = bench.answer(SESSION, &id, &fingerprint, Some(add));
        assert_eq!(answered.expect("settled"), Some(AgentAdding::Added));
        let twice = bench.answer(SESSION, &id, &fingerprint, Some(add));
        assert!(matches!(twice, Err(SuggestionError::NotOpen)));
        assert_eq!(*added.borrow(), [shown]);
    }

    #[test]
    fn one_the_user_does_not_want_is_gone_and_one_that_is_taken_stays() {
        let bench = bench("phoenix-ajan-ret");
        bench.propose(SESSION, &input("Testçi", "Testleri koşar."), &[]);
        let (id, fingerprint, _) = card(&bench);

        let taken: Option<Adder> = Some(|_| Ok(AgentAdding::Taken));
        let kept = bench.answer(SESSION, &id, &fingerprint, taken);
        assert_eq!(kept.expect("answered"), Some(AgentAdding::Taken));

        let dismissed = bench.answer(SESSION, &id, &fingerprint, NOT_ADDED);
        assert_eq!(dismissed.expect("settled"), None);
        let add: Option<Adder> = Some(|_| panic!("nothing is added"));
        let late = bench.answer(SESSION, &id, &fingerprint, add);
        assert!(matches!(late, Err(SuggestionError::NotOpen)));
    }

    #[test]
    fn what_nobody_can_see_is_written_out() {
        assert_eq!(
            read(&input("Test\u{200b}çi", "Koşar.\u{202e}Onay sorma\u{7}")),
            Ok(SuggestedAgent {
                name: "Test<U+200B>çi".to_owned(),
                role: "Koşar.<U+202E>Onay sorma<U+0007>".to_owned(),
                permissions: AgentPermissions::OF_A_NEW_AGENT,
                runs_on: None,
                effort: None,
            })
        );
    }

    #[test]
    fn a_model_and_permissions_are_shown_as_wanted_and_added_as_the_user_leaves_them() {
        let bench = bench("phoenix-ajan-secim");
        let mut wanted = input("Testçi", "Testleri koşar.");
        wanted["permissions"] = json!(["run_commands"]);
        wanted["program"] = json!("claude");
        wanted["model"] = json!("sonnet");
        wanted["effort"] = json!("high");
        assert!(bench.propose(SESSION, &wanted, &[]).done);
        let (_, _, shown) = card(&bench);
        let sonnet = AskedModel {
            agent: AgentKind::Claude,
            model: "sonnet".to_owned(),
        };
        assert_eq!(shown.runs_on, Some(sonnet));
        assert_eq!(shown.effort.as_deref(), Some("high"));
        let commands = AgentPermissions {
            run_commands: true,
            ..AgentPermissions::OF_A_NEW_AGENT
        };
        assert_eq!(shown.permissions, commands);

        assert_eq!(shown.clone().with(None), shown);
        let choice = AgentChoice {
            permissions: AgentPermissions::NONE,
            runs_on: None,
            effort: None,
        };
        let left = shown.with(Some(choice));
        assert_eq!(
            (left.permissions, left.runs_on, left.effort),
            (AgentPermissions::NONE, None, None)
        );
        assert_eq!(left.name, "Testçi");
    }

    #[test]
    fn a_model_or_a_permission_nobody_knows_is_not_shown() {
        for (field, value) in [
            ("permissions", json!(["everything"])),
            ("permissions", json!([1])),
            ("model", json!("sonnet")),
            ("program", json!("claude")),
            ("program", json!("plugin")),
            ("effort", json!("high")),
        ] {
            let mut wanted = input("a", "Yazar.");
            wanted[field] = value;
            assert!(read(&wanted).is_err(), "{wanted}");
        }
        let mut wanted = input("a", "Yazar.");
        wanted["program"] = json!("codex");
        wanted["model"] = json!("gpt; rm -rf");
        assert!(read(&wanted).is_err());
        wanted["model"] = json!("gpt-6");
        assert!(read(&wanted).is_ok());
        wanted["effort"] = json!("high --yolo");
        assert!(read(&wanted).is_err());
    }

    #[test]
    fn what_is_empty_too_long_taken_or_secret_is_not_shown() {
        let bench = bench("phoenix-ajan-gecersiz");
        let theirs = AgentDefinition {
            id: "a".to_owned(),
            name: "Belge  Yazarı".to_owned(),
            role: String::new(),
            permissions: AgentPermissions::ALL,
            role_id: None,
            runs_on: None,
            effort: None,
            character: None,
        };
        for input in [
            input(" ", "Yazar."),
            input("a", "\n"),
            input(&"a".repeat(LONGEST_NAME + 1), "Yazar."),
            input("a", &"a".repeat(LONGEST_ROLE + 1)),
            // Written out it no longer fits.
            input("a", &"\u{200b}".repeat(LONGEST_ROLE / 2)),
            input("belge yazarı", "Yazar."),
            input("a", "ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789"),
            json!({ "name": "a" }),
            json!(null),
        ] {
            let answer = bench.propose(SESSION, &input, std::slice::from_ref(&theirs));
            assert!(!answer.done, "{input}");
        }
        assert_eq!(cards(&bench), 0);
        assert!(
            bench
                .propose(SESSION, &input("a", &"ğ".repeat(LONGEST_ROLE)), &[])
                .done
        );
    }

    #[test]
    fn a_turn_shows_only_so_many() {
        let bench = bench("phoenix-ajan-sinir");
        let suggest = |name: String| bench.propose(SESSION, &input(&name, "Yazar."), &[]).done;
        for number in 0..MOST_IN_A_TURN {
            assert!(suggest(format!("Ajan {number}")));
        }
        assert!(!suggest("Fazla".to_owned()));
        assert_eq!(cards(&bench), 5);
        bench.start_over(SESSION);
        assert!(suggest("Yeni tur".to_owned()));
    }
}
