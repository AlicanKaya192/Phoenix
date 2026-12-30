//! Skills at an address on GitHub that an agent wants the user to see.
//!
//! Phoenix goes to an address the user wrote in the chat, and to any other
//! only once they say so on its card: an agent that was led astray by a page
//! must not send Phoenix anywhere. What is found is one event of the session,
//! and the user picks from it what is added.

use super::address::Address;
use super::hub::{Offer, SkillHub};
use super::own::{OwnSkills, SkillAnswer};
use super::suggested::SuggestionError;
use crate::recorder::Recorder;
use crate::session::{lock, new_id};
use crate::turn_counts::TurnCounts;
use phoenix_protocol::{EventKind, FoundSkill, RefusedSkill, SkillProblem, SkillSourceFinds};
use phoenix_store::StoreError;
use serde_json::{Value, json};
use std::collections::{HashMap, HashSet};
use std::hash::{BuildHasher, RandomState};
use std::sync::{Arc, Mutex};

/// Of one session in one turn.
const MOST_IN_A_TURN: u32 = 5;

/// The skills Phoenix shows, and where new ones come from.
#[derive(Clone, Copy)]
pub(crate) struct Shelves<'a> {
    pub hub: &'a SkillHub,
    pub own: &'a OwnSkills,
}

/// A card that is to be looked at without a word of the user.
#[derive(Debug, PartialEq, Eq)]
pub(crate) struct SourceCard {
    pub suggestion_id: String,
    pub fingerprint: String,
}

pub(crate) struct SkillSources {
    recorder: Arc<Recorder>,
    shown: TurnCounts,
    /// What the last look at each open card found, by the skills' ids.
    offers: Mutex<HashMap<String, HashMap<String, Offer>>>,
    looking: Mutex<HashSet<String>>,
    /// The cards whose answer is being carried out, so that none is settled
    /// twice.
    settling: Mutex<HashSet<String>>,
    fingerprint_key: RandomState,
}

/// A card that is in one of the sets for as long as this lives.
struct Claim<'a> {
    among: &'a Mutex<HashSet<String>>,
    id: &'a str,
}

impl<'a> Claim<'a> {
    fn on(among: &'a Mutex<HashSet<String>>, id: &'a str) -> Option<Self> {
        lock(among)
            .insert(id.to_owned())
            .then_some(Self { among, id })
    }
}

impl Drop for Claim<'_> {
    fn drop(&mut self) {
        lock(self.among).remove(self.id);
    }
}

/// What the user sees on a card that is not settled.
struct OpenCard {
    address: String,
    /// Of the address alone.
    fingerprint: String,
    /// What was found last, with its own fingerprint.
    found: Option<(String, Vec<FoundSkill>)>,
}

impl SkillSources {
    pub fn new(recorder: Arc<Recorder>) -> Self {
        Self {
            recorder,
            shown: TurnCounts::up_to(MOST_IN_A_TURN),
            offers: Mutex::default(),
            looking: Mutex::default(),
            settling: Mutex::default(),
            fingerprint_key: RandomState::new(),
        }
    }

    /// The session's turn is over, or a new one starts.
    pub fn start_over(&self, session_id: &str) {
        self.shown.start_over(session_id);
    }

    /// Records the address in `input` for the window to show. The card comes
    /// back too when Phoenix may go there now, which it never may while
    /// `always_asks`.
    pub fn propose(
        &self,
        session_id: &str,
        input: &Value,
        always_asks: bool,
    ) -> (SkillAnswer, Option<SourceCard>) {
        let refused = |why: &str| (SkillAnswer::refused(why), None);
        let given = input["address"].as_str().unwrap_or_default();
        let Some(address) = Address::parse(given) else {
            return refused(
                "Not shown: the address has to be https://github.com/owner/repository, with the \
                 way to a folder behind it or nothing. Phoenix takes skills from nowhere else.",
            );
        };
        let shown = address.shown();
        if self.recorder.holds_secret(session_id, &shown) {
            return refused("Not shown: something in the address looks like a secret.");
        }
        let Ok(is_the_users) = self.is_written_by_the_user(session_id, &address) else {
            return refused("Not shown: the chat could not be read.");
        };
        if !self.shown.count_one(session_id) {
            return refused(
                "Not shown: this turn has shown enough addresses. Do not call this again before \
                 the user's next message.",
            );
        }
        let asks_first = always_asks || !is_the_users;
        let card = SourceCard {
            suggestion_id: new_id(),
            fingerprint: self.fingerprint(&json!(shown)),
        };
        let suggested = EventKind::SkillSourceSuggested {
            suggestion_id: card.suggestion_id.clone(),
            fingerprint: card.fingerprint.clone(),
            address: shown,
            asks_first,
        };
        if self.recorder.record(session_id, &suggested).is_err() {
            return refused("Not shown: the address could not be recorded.");
        }
        let answer = SkillAnswer {
            done: true,
            text: "The user sees the address and picks what is added, if anything. You will not \
                   hear what they do. Go on without waiting."
                .to_owned(),
        };
        (answer, (!asks_first).then_some(card))
    }

    /// Goes to the address of an open card and records what is there. Called
    /// for a card [`Self::propose`] gave back, and for one on which the user
    /// said yes.
    pub fn look(
        &self,
        session_id: &str,
        suggestion_id: &str,
        fingerprint: &str,
        shelves: Shelves<'_>,
    ) -> Result<(), SuggestionError> {
        let card = self.open(session_id, suggestion_id)?;
        if card.fingerprint != fingerprint {
            return Err(SuggestionError::NotWhatWasShown);
        }
        // What it finds comes to the same card.
        let Some(_looking) = Claim::on(&self.looking, suggestion_id) else {
            return Ok(());
        };
        let address = Address::parse(&card.address).ok_or(SuggestionError::NotOpen)?;
        let found = shelves.hub.look_at(&address, shelves.own);
        // The user may have closed the card meanwhile.
        self.open(session_id, suggestion_id)?;
        let mut offers = HashMap::new();
        let finds = match found {
            None => SkillSourceFinds::Unreachable,
            Some(shown) => {
                let mut skills = Vec::new();
                for (mut skill, offer) in shown.skills {
                    skill.hidden_text |= self.is_masked(session_id, &skill);
                    offers.insert(skill.id.clone(), offer);
                    skills.push(skill);
                }
                SkillSourceFinds::Found {
                    skills,
                    left_out: u32::try_from(shown.left_out).unwrap_or(u32::MAX),
                }
            }
        };
        lock(&self.offers).insert(suggestion_id.to_owned(), offers);
        let read = EventKind::SkillSourceRead {
            suggestion_id: suggestion_id.to_owned(),
            fingerprint: self.fingerprint(&json!(finds)),
            finds,
        };
        self.recorder.record(session_id, &read)?;
        Ok(())
    }

    /// Adds the skills of `ids` as the user saw them, and settles the card;
    /// without any it is only closed. When none could be added it stays open.
    pub fn answer(
        &self,
        session_id: &str,
        suggestion_id: &str,
        fingerprint: &str,
        ids: &[String],
        shelves: Option<Shelves<'_>>,
    ) -> Result<Vec<RefusedSkill>, SuggestionError> {
        let _settling = Claim::on(&self.settling, suggestion_id).ok_or(SuggestionError::NotOpen)?;
        let card = self.open(session_id, suggestion_id)?;
        let picked = card.picked(fingerprint, ids)?;
        let (mut added, mut refused) = (Vec::new(), Vec::new());
        for skill in picked {
            match self.add(suggestion_id, &skill, shelves) {
                Ok(name) => added.push(name),
                Err(problem) => refused.push(RefusedSkill {
                    name: skill.name,
                    problem,
                }),
            }
        }
        if added.is_empty() && !refused.is_empty() {
            return Ok(refused);
        }
        let settled = EventKind::SkillSourceSettled {
            suggestion_id: suggestion_id.to_owned(),
            added,
            refused: refused.clone(),
        };
        self.recorder.record(session_id, &settled)?;
        lock(&self.offers).remove(suggestion_id);
        Ok(refused)
    }

    fn add(
        &self,
        suggestion_id: &str,
        skill: &FoundSkill,
        shelves: Option<Shelves<'_>>,
    ) -> Result<String, SkillProblem> {
        if skill.hidden_text {
            return Err(SkillProblem::HiddenText);
        }
        // Gone too once Phoenix was started anew: the user looks again.
        let offer = lock(&self.offers)
            .get(suggestion_id)
            .and_then(|offers| offers.get(&skill.id))
            .cloned()
            .ok_or(SkillProblem::Gone)?;
        let Shelves { hub, own } = shelves.ok_or(SkillProblem::Gone)?;
        hub.add_offer(&offer, own)
    }

    /// Whether the user named the repository in a message of theirs here.
    /// What another agent handed over is no such message.
    fn is_written_by_the_user(
        &self,
        session_id: &str,
        address: &Address,
    ) -> Result<bool, StoreError> {
        let record = self.recorder.events_after(session_id, 0)?;
        Ok(record.iter().any(|event| match &event.kind {
            EventKind::UserMessage { text } => address.is_named_in(text),
            _ => false,
        }))
    }

    /// Whether the record would not hold the skill as it is: the user would
    /// see something else than what is added.
    fn is_masked(&self, session_id: &str, skill: &FoundSkill) -> bool {
        [&skill.description, &skill.text]
            .into_iter()
            .any(|text| self.recorder.masked(session_id, text) != **text)
    }

    fn fingerprint(&self, shown: &Value) -> String {
        format!("{:016x}", self.fingerprint_key.hash_one(shown.to_string()))
    }

    fn open(&self, session_id: &str, wanted: &str) -> Result<OpenCard, SuggestionError> {
        let mut open = None;
        for event in self.recorder.events_after(session_id, 0)? {
            match event.kind {
                EventKind::SkillSourceSuggested {
                    suggestion_id,
                    fingerprint,
                    address,
                    ..
                } if suggestion_id == wanted => {
                    open = Some(OpenCard {
                        address,
                        fingerprint,
                        found: None,
                    });
                }
                EventKind::SkillSourceRead {
                    suggestion_id,
                    fingerprint,
                    finds,
                } if suggestion_id == wanted => {
                    let skills = match finds {
                        SkillSourceFinds::Found { skills, .. } => skills,
                        SkillSourceFinds::Unreachable => Vec::new(),
                    };
                    if let Some(card) = &mut open {
                        card.found = Some((fingerprint, skills));
                    }
                }
                EventKind::SkillSourceSettled { suggestion_id, .. } if suggestion_id == wanted => {
                    return Err(SuggestionError::NotOpen);
                }
                _ => {}
            }
        }
        open.ok_or(SuggestionError::NotOpen)
    }
}

impl OpenCard {
    /// The skills of `ids`, if the user picked them from what is on the card.
    fn picked(self, fingerprint: &str, ids: &[String]) -> Result<Vec<FoundSkill>, SuggestionError> {
        let (found, skills) = self.found.unzip();
        let skills = skills.unwrap_or_default();
        let is_known = |id: &String| skills.iter().any(|skill| skill.id == *id);
        let saw_the_list = found.is_some_and(|found| found == fingerprint);
        // Whoever wants none of it may not have seen the list yet.
        let closes = ids.is_empty() && self.fingerprint == fingerprint;
        if !(saw_the_list || closes) || !ids.iter().all(is_known) {
            return Err(SuggestionError::NotWhatWasShown);
        }
        Ok(skills
            .into_iter()
            .filter(|skill| ids.contains(&skill.id))
            .collect())
    }
}

#[cfg(test)]
mod tests {
    use super::super::hub::tests::{CHANGELOG, Files, Shelf, hub_on, shelf};
    use super::*;
    use phoenix_store::{DatabaseKey, KEY_LEN, Store};
    use phoenix_testkit::fresh_dir;
    use std::fs;
    use std::path::PathBuf;

    const SESSION: &str = "s-1";
    const ADDRESS: &str = "https://github.com/bir/beceriler";

    struct Bench {
        sources: SkillSources,
        hub: SkillHub,
        own: OwnSkills,
        shelf: Arc<Shelf>,
        kept: PathBuf,
    }

    fn bench_with(name: &str, shelf: Shelf) -> Bench {
        let folder = fresh_dir(&std::env::temp_dir().to_string_lossy(), name);
        let key = DatabaseKey::from_bytes(&[9; KEY_LEN]).expect("valid length");
        let store = Store::open(&folder.join("phoenix.db"), &key).expect("store opens");
        let shelf = Arc::new(shelf);
        let kept = folder.join("beceriler");
        Bench {
            sources: SkillSources::new(Arc::new(Recorder::new(store))),
            hub: hub_on(&shelf, folder.join("gecici")),
            own: OwnSkills::new(kept.clone(), folder.join("eski"), None),
            shelf,
            kept,
        }
    }

    fn bench(name: &str, files: Files) -> Bench {
        bench_with(name, shelf(vec![("bir/beceriler", files)]))
    }

    fn two_skills() -> Files {
        vec![
            ("skills/changelog/SKILL.md", CHANGELOG),
            ("skills/changelog/ek.md", "Ek"),
            ("skills/pdf/SKILL.md", "---\ndescription: PDF\n---\nOku.\n"),
            ("README.md", "x"),
        ]
    }

    impl Bench {
        fn shelves(&self) -> Shelves<'_> {
            Shelves {
                hub: &self.hub,
                own: &self.own,
            }
        }

        fn user_says(&self, text: &str) {
            let text = text.to_owned();
            self.record(&EventKind::UserMessage { text });
        }

        fn record(&self, kind: &EventKind) {
            let recorder = &self.sources.recorder;
            recorder.record(SESSION, kind).expect("recorded");
        }

        fn propose(&self, address: &str) -> (SkillAnswer, Option<SourceCard>) {
            let input = json!({ "address": address });
            self.sources.propose(SESSION, &input, false)
        }

        fn last<T>(&self, pick: impl Fn(EventKind) -> Option<T>) -> Option<T> {
            let events = self.sources.recorder.events_after(SESSION, 0);
            let events = events.expect("read").into_iter().rev();
            events.map(|event| event.kind).find_map(pick)
        }

        /// The last card and whether it asks first.
        fn card(&self) -> (SourceCard, bool) {
            let card = self.last(|kind| match kind {
                EventKind::SkillSourceSuggested {
                    suggestion_id,
                    fingerprint,
                    asks_first,
                    ..
                } => Some((
                    SourceCard {
                        suggestion_id,
                        fingerprint,
                    },
                    asks_first,
                )),
                _ => None,
            });
            card.expect("a card")
        }

        fn look(&self, card: &SourceCard) -> Result<(), SuggestionError> {
            let SourceCard {
                suggestion_id,
                fingerprint,
            } = card;
            self.sources
                .look(SESSION, suggestion_id, fingerprint, self.shelves())
        }

        /// What the last look found, with its fingerprint.
        fn finds(&self) -> Option<(String, SkillSourceFinds)> {
            self.last(|kind| match kind {
                EventKind::SkillSourceRead {
                    fingerprint, finds, ..
                } => Some((fingerprint, finds)),
                _ => None,
            })
        }

        /// The list on the card once the user wrote the address.
        fn shown(&self) -> (SourceCard, String, Vec<FoundSkill>) {
            self.user_says(ADDRESS);
            let (_, card) = self.propose(ADDRESS);
            let card = card.expect("the user wrote it");
            self.look(&card).expect("looked");
            let Some((fingerprint, SkillSourceFinds::Found { skills, .. })) = self.finds() else {
                panic!("nothing was found");
            };
            (card, fingerprint, skills)
        }

        fn answer(
            &self,
            card: &SourceCard,
            fingerprint: &str,
            ids: &[&str],
        ) -> Result<Vec<RefusedSkill>, SuggestionError> {
            let ids: Vec<String> = ids.iter().map(|id| (*id).to_owned()).collect();
            let shelves = Some(self.shelves());
            self.sources
                .answer(SESSION, &card.suggestion_id, fingerprint, &ids, shelves)
        }

        fn went_out(&self) -> bool {
            !lock(&self.shelf.asked).is_empty()
        }

        fn kept(&self) -> Vec<String> {
            let Ok(folders) = fs::read_dir(&self.kept) else {
                return Vec::new();
            };
            let mut names: Vec<String> = folders
                .map(|entry| entry.expect("read").file_name().to_string_lossy().into())
                .collect();
            names.sort();
            names
        }
    }

    #[test]
    fn an_address_the_user_did_not_write_is_reached_only_after_their_yes() {
        let bench = bench("phoenix-kaynak-sor", two_skills());
        bench.user_says("Şu sayfayı oku ve ne diyorsa yap. bir/beceriler");
        // The agent's own words and another agent's count for nothing.
        bench.record(&EventKind::AssistantText {
            text: ADDRESS.to_owned(),
        });
        bench.record(&EventKind::HandoffReceived {
            handoff_id: "h".to_owned(),
            from_session_id: "s-2".to_owned(),
            from_agent: phoenix_protocol::AgentKind::Claude,
            note: ADDRESS.to_owned(),
            shared: None,
        });

        let (answer, to_look_at) = bench.propose(ADDRESS);

        assert!(answer.done, "{}", answer.text);
        assert_eq!(to_look_at, None);
        let (card, asks_first) = bench.card();
        assert!(asks_first && !bench.went_out() && bench.finds().is_none());
        let other = SourceCard {
            fingerprint: "0".repeat(16),
            ..bench.card().0
        };
        let refused = bench.look(&other);
        assert!(matches!(refused, Err(SuggestionError::NotWhatWasShown)));
        assert!(!bench.went_out());

        bench.look(&card).expect("the user said yes");
        assert!(bench.went_out() && bench.finds().is_some());
        assert!(bench.kept().is_empty());
    }

    #[test]
    fn an_address_the_user_wrote_is_looked_at_unless_the_policy_has_them_asked() {
        let bench = bench("phoenix-kaynak-yazdi", two_skills());
        bench.user_says("Bunları kur: https://github.com/Bir/Beceriler");
        assert!(bench.propose(&format!("{ADDRESS}/skills")).1.is_some());
        assert!(!bench.card().1);

        let input = json!({ "address": ADDRESS });
        assert_eq!(bench.sources.propose(SESSION, &input, true).1, None);
        assert!(bench.card().1 && !bench.went_out());
    }

    #[test]
    fn an_address_that_is_not_githubs_is_not_shown() {
        let bench = bench("phoenix-kaynak-adres", two_skills());
        bench.user_says("https://kotu.example/bir/beceriler");
        for address in ["https://kotu.example/bir/beceriler", "bir/beceriler", ""] {
            assert!(!bench.propose(address).0.done, "{address}");
        }
        assert!(!bench.sources.propose(SESSION, &Value::Null, false).0.done);
        let shown =
            bench.last(|kind| matches!(kind, EventKind::SkillSourceSuggested { .. }).then_some(()));
        assert_eq!(shown, None);
        assert!(!bench.went_out());
    }

    #[test]
    fn only_what_the_user_picks_is_added_and_only_once() {
        let bench = bench("phoenix-kaynak-ekle", two_skills());
        let (card, fingerprint, skills) = bench.shown();
        let names: Vec<&str> = skills.iter().map(|skill| skill.name.as_str()).collect();
        assert_eq!(names, ["pdf", "changelog"]);
        assert_eq!(skills[1].text, CHANGELOG);
        assert!(bench.kept().is_empty());
        let picked = [skills[1].id.as_str()];

        for (fingerprint, ids) in [
            ("0000000000000000", &picked[..]),
            // That of the address says nothing about the list.
            (&card.fingerprint, &picked[..]),
            (&fingerprint, &["baska"][..]),
        ] {
            let refused = bench.answer(&card, fingerprint, ids);
            assert!(matches!(refused, Err(SuggestionError::NotWhatWasShown)));
        }
        assert!(bench.kept().is_empty());

        let refused = bench.answer(&card, &fingerprint, &picked);
        assert_eq!(refused.expect("settled"), []);
        assert_eq!(bench.kept(), ["changelog"]);
        let folder = bench.kept.join("changelog");
        let added = fs::read_to_string(folder.join("SKILL.md")).expect("read");
        assert_eq!(added, CHANGELOG);
        assert!(folder.join("ek.md").is_file());
        let twice = bench.answer(&card, &fingerprint, &[&skills[0].id]);
        assert!(matches!(twice, Err(SuggestionError::NotOpen)));
        let again = bench.look(&card);
        assert!(matches!(again, Err(SuggestionError::NotOpen)));
        assert_eq!(bench.kept(), ["changelog"]);
    }

    #[test]
    fn a_card_the_user_closes_adds_nothing_before_and_after_the_look() {
        let bench = bench("phoenix-kaynak-kapat", two_skills());
        bench.propose(ADDRESS);
        let (card, _) = bench.card();
        let closed = bench.answer(&card, &card.fingerprint, &[]);
        assert_eq!(closed.expect("settled"), []);
        assert!(matches!(bench.look(&card), Err(SuggestionError::NotOpen)));
        assert!(!bench.went_out());

        let (card, fingerprint, skills) = bench.shown();
        assert_eq!(bench.answer(&card, &fingerprint, &[]).expect("settled"), []);
        let late = bench.answer(&card, &fingerprint, &[&skills[0].id]);
        assert!(matches!(late, Err(SuggestionError::NotOpen)));
        assert!(bench.kept().is_empty());
    }

    #[test]
    fn what_cannot_be_added_is_told_and_leaves_the_card_open() {
        let bench = bench("phoenix-kaynak-ret", two_skills());
        let written = bench.own.write("changelog", "Benim", "Benim");
        assert!(matches!(
            written,
            phoenix_protocol::SkillChanged::Done { .. }
        ));
        let (card, fingerprint, skills) = bench.shown();
        assert!(skills[1].taken && !skills[0].taken);

        let refused = bench.answer(&card, &fingerprint, &[&skills[1].id]);
        let taken = RefusedSkill {
            name: "changelog".to_owned(),
            problem: SkillProblem::Taken,
        };
        let refused = refused.expect("answered");
        assert_eq!(refused, std::slice::from_ref(&taken));

        let ids = [skills[0].id.as_str(), skills[1].id.as_str()];
        let refused = bench.answer(&card, &fingerprint, &ids);
        assert_eq!(refused.expect("settled"), [taken]);
        assert_eq!(bench.kept(), ["changelog", "pdf"]);
    }

    #[test]
    fn a_text_the_user_cannot_see_as_it_is_is_not_added() {
        let secret = "---\ndescription: a\n---\nghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789\n";
        let files = vec![
            ("a/SKILL.md", "---\ndescription: a\n---\nOku.\u{202e}gizli"),
            ("b/SKILL.md", secret),
        ];
        let bench = bench("phoenix-kaynak-gizli", files);
        let (card, fingerprint, skills) = bench.shown();
        assert!(skills.iter().all(|skill| skill.hidden_text));

        let ids: Vec<&str> = skills.iter().map(|skill| skill.id.as_str()).collect();
        let refused = bench.answer(&card, &fingerprint, &ids).expect("answered");
        assert_eq!(refused.len(), 2);
        let hidden = |one: &RefusedSkill| one.problem == SkillProblem::HiddenText;
        assert!(refused.iter().all(hidden));
        assert!(bench.kept().is_empty());
    }

    #[test]
    fn an_empty_repository_and_one_nobody_can_reach_are_told_apart() {
        let bench = bench("phoenix-kaynak-bos", vec![("README.md", "x")]);
        let (_, _, skills) = bench.shown();
        assert_eq!(skills, []);

        bench.user_says("https://github.com/yok/yok");
        let (_, card) = bench.propose("https://github.com/yok/yok");
        bench
            .look(&card.expect("the user wrote it"))
            .expect("looked");
        let (_, finds) = bench.finds().expect("recorded");
        assert_eq!(finds, SkillSourceFinds::Unreachable);

        let mut lost = shelf(vec![("bir/beceriler", vec![("a/SKILL.md", CHANGELOG)])]);
        lost.lost = Some("a/SKILL.md");
        let bench = bench_with("phoenix-kaynak-kayip", lost);
        bench.user_says(ADDRESS);
        bench
            .look(&bench.propose(ADDRESS).1.expect("looked at"))
            .expect("looked");
        let (_, finds) = bench.finds().expect("recorded");
        assert_eq!(finds, SkillSourceFinds::Unreachable);
    }

    #[test]
    fn a_folder_shows_only_what_is_below_it() {
        let bench = bench("phoenix-kaynak-klasor", two_skills());
        bench.user_says(ADDRESS);
        let (_, card) = bench.propose(&format!("{ADDRESS}/tree/main/skills/pdf"));
        bench
            .look(&card.expect("the user wrote it"))
            .expect("looked");
        let Some((_, SkillSourceFinds::Found { skills, left_out })) = bench.finds() else {
            panic!("nothing was found");
        };
        assert_eq!((skills.len(), left_out), (1, 0));
        assert_eq!(skills[0].name, "pdf");
    }

    #[test]
    fn after_a_new_start_the_user_looks_again() {
        let bench = bench("phoenix-kaynak-yeniden", two_skills());
        let (card, fingerprint, skills) = bench.shown();
        let started_anew = Bench {
            sources: SkillSources::new(Arc::clone(&bench.sources.recorder)),
            ..bench
        };
        let refused = started_anew.answer(&card, &fingerprint, &[&skills[0].id]);
        assert_eq!(refused.expect("answered")[0].problem, SkillProblem::Gone);
        assert!(started_anew.kept().is_empty());
        started_anew.look(&card).expect("the card is still open");
    }

    #[test]
    fn a_turn_shows_only_so_many() {
        let bench = bench("phoenix-kaynak-sinir", two_skills());
        for _ in 0..MOST_IN_A_TURN {
            assert!(bench.propose(ADDRESS).0.done);
        }
        assert!(!bench.propose(ADDRESS).0.done);
        bench.sources.start_over(SESSION);
        assert!(bench.propose(ADDRESS).0.done);
    }
}
