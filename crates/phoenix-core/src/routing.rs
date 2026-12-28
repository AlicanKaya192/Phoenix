//! Which model a message goes to by the user's own rules. No model is asked:
//! the same text, files and rules always give the same answer.
//!
//! The one thing held to everywhere is in [`Route::settled`]: a session goes
//! up to a higher tier only with the user's yes to this very message, unless
//! they said once that they need not be asked.

use crate::endings::{is_other_form, is_turkish_form};
use crate::guidelines::is_one_line;
use crate::recorder::Recorder;
use crate::session::lock;
use phoenix_protocol::{
    AgentKind, AgentModel, Event, EventKind, RoutedRule, RoutingAnswer, RoutingConditions,
    RoutingOutcome, RoutingQuestion, RoutingRule, RoutingSettings, RoutingStanding, RoutingTarget,
};
use phoenix_store::StoreError;
use std::collections::{HashMap, HashSet};
use std::hash::{BuildHasher, RandomState};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

/// The store's name for the rules.
pub(crate) const MODEL_ROUTING: &str = "model_routing";

/// Far more than anyone keeps in order by hand.
const MOST_RULES: usize = 50;
const MOST_WORDS: usize = 40;
/// In characters. A name stands in one line of the chat.
const LONGEST_NAME: usize = 120;
const LONGEST_WORD: usize = 60;
/// A CLI takes seconds to list its models, and seldom gets a new one.
const MODELS_KEPT: Duration = Duration::from_secs(10 * 60);
/// Longer endings than `.properties` name no file.
const LONGEST_EXTENSION: usize = 10;
/// Endings of addresses that are written without `https://`.
const SITE_ENDINGS: [&str; 3] = ["com", "net", "org"];

/// The rules in use, and what is known of the models they name.
pub(crate) struct Routing {
    recorder: Arc<Recorder>,
    settings: Mutex<RoutingSettings>,
    /// What questions are marked with. New in each run.
    key: RandomState,
    /// The models each CLI listed, and when it did.
    listed: Mutex<HashMap<AgentKind, (Instant, Vec<String>)>>,
}

impl Routing {
    /// Rules that cannot be read pick nothing.
    pub fn new(recorder: Arc<Recorder>) -> Self {
        let settings = recorder
            .setting(MODEL_ROUTING)
            .ok()
            .flatten()
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default();
        Self {
            recorder,
            settings: Mutex::new(settings),
            key: RandomState::new(),
            listed: Mutex::default(),
        }
    }

    pub fn settings(&self) -> RoutingSettings {
        lock(&self.settings).clone()
    }

    pub fn is_on(&self) -> bool {
        lock(&self.settings).on
    }

    /// Saves the rules, then applies them to the next message.
    pub fn save(&self, settings: RoutingSettings) -> Result<(), StoreError> {
        let mut held = lock(&self.settings);
        let saved = serde_json::to_string(&settings).expect("routing rules serialise");
        self.recorder.set_setting(MODEL_ROUTING, &saved)?;
        *held = settings;
        Ok(())
    }

    /// Keeps what a CLI said of its models.
    pub fn note_models(&self, agent: AgentKind, models: &[AgentModel]) {
        let ids = models.iter().map(|model| model.id.clone()).collect();
        lock(&self.listed).insert(agent, (Instant::now(), ids));
    }

    /// Whether the agent's CLI has listed the model lately.
    pub fn is_listed(&self, agent: AgentKind, model: &str) -> bool {
        lock(&self.listed)
            .get(&agent)
            .is_some_and(|(at, ids)| at.elapsed() < MODELS_KEPT && ids.iter().any(|id| id == model))
    }
}

/// What the rules look at in one message.
pub(crate) struct Work<'a> {
    pub text: &'a str,
    /// Files added to it.
    pub attached: u32,
    pub plan_first: bool,
}

/// The first rule that matches, as it stands now.
pub(crate) fn first_match(
    settings: &RoutingSettings,
    work: &Work<'_>,
) -> Option<(RoutedRule, RoutingTarget)> {
    let looked_at = LookedAt::new(work, settings.whole_words);
    let (number, rule) = (1..)
        .zip(&settings.rules)
        .find(|(_, rule)| looked_at.meets(&rule.when))?;
    let routed = RoutedRule {
        id: rule.id.clone(),
        number,
        name: rule.name.clone(),
    };
    Some((routed, rule.to.clone()))
}

/// A message taken apart once for all the rules.
struct LookedAt {
    text: String,
    words: Vec<Word>,
    chars: u32,
    files: u32,
    plan_first: bool,
    /// No word is found with an ending.
    whole_words: bool,
}

impl LookedAt {
    fn new(work: &Work<'_>, whole_words: bool) -> Self {
        Self {
            whole_words,
            text: lower(work.text),
            words: words(work.text),
            chars: count(work.text.trim().chars().count()),
            files: work.attached.saturating_add(files_named(work.text)),
            plan_first: work.plan_first,
        }
    }

    fn meets(&self, when: &RoutingConditions) -> bool {
        let RoutingConditions {
            any_words,
            all_words,
            min_chars,
            max_chars,
            min_files,
            max_files,
            plan_first,
        } = when;
        !is_empty(when)
            && (any_words.is_empty() || any_words.iter().any(|word| self.holds(word)))
            && all_words.iter().all(|word| self.holds(word))
            && min_chars.is_none_or(|least| self.chars >= least)
            && max_chars.is_none_or(|most| self.chars <= most)
            && min_files.is_none_or(|least| self.files >= least)
            && max_files.is_none_or(|most| self.files <= most)
            && (!plan_first || self.plan_first)
    }

    /// Whether `wanted`, a word or a few, stands in the text as it is, or
    /// with an ending at its end.
    fn holds(&self, wanted: &str) -> bool {
        // Between these letters no space says where a word ends.
        if wanted.chars().any(is_written_together) {
            return self.text.contains(&lower(wanted.trim()));
        }
        let wanted = words(wanted);
        let Some((last, first)) = wanted.split_last() else {
            return false;
        };
        self.words.windows(wanted.len()).any(|here| {
            let (end, start) = here.split_last().expect("as long as what is wanted");
            start.iter().zip(first).all(|(one, other)| one.is(other))
                && (end.is(last) || (!self.whole_words && end.is_a_form_of(last)))
        })
    }
}

fn is_empty(when: &RoutingConditions) -> bool {
    *when == RoutingConditions::default()
}

fn count(length: usize) -> u32 {
    u32::try_from(length).unwrap_or(u32::MAX)
}

/// A word in small letters: `I` is the capital of `i` in most languages and
/// of `ı` in Turkish, and the text does not say which it is written in.
struct Word {
    turkish: String,
    other: String,
}

impl Word {
    fn is(&self, other: &Self) -> bool {
        self.turkish == other.turkish || self.other == other.other
    }

    /// Whether it is `stem` as a language of the window bends it.
    fn is_a_form_of(&self, stem: &Self) -> bool {
        is_turkish_form(&self.turkish, &stem.turkish)
            || is_turkish_form(&self.other, &stem.other)
            || is_other_form(&self.other, &stem.other)
    }
}

fn words(text: &str) -> Vec<Word> {
    // Some programs write a dotted i as two characters.
    let text = text.replace('\u{307}', "");
    text.split(|char: char| !char.is_alphanumeric() && char != '_')
        .filter(|word| !word.is_empty())
        .map(|word| Word {
            turkish: lower(&word.replace('I', "ı")),
            other: lower(word),
        })
        .collect()
}

fn lower(text: &str) -> String {
    text.replace('İ', "i").to_lowercase()
}

/// Letters of Chinese, Japanese and Thai.
fn is_written_together(char: char) -> bool {
    matches!(char,
        '\u{0e00}'..='\u{0e7f}' | '\u{3040}'..='\u{30ff}' | '\u{3400}'..='\u{4dbf}'
        | '\u{4e00}'..='\u{9fff}' | '\u{f900}'..='\u{faff}' | '\u{20000}'..='\u{3134f}')
}

/// How many different files a text names.
pub(crate) fn files_named(text: &str) -> u32 {
    let files: HashSet<&str> = text.split_whitespace().filter_map(file_in).collect();
    count(files.len())
}

/// The file a piece of text without spaces names: `src/main.rs`,
/// `@README.md`, `main.rs'yi` or `main.rs:42`.
fn file_in(piece: &str) -> Option<&str> {
    let is_address = piece.contains("://") || piece.starts_with("www.");
    if is_address {
        return None;
    }
    let is_edge = |char: char| !char.is_alphanumeric() && char != '_';
    let path = piece
        .trim_end_matches(is_edge)
        // `.gitignore` begins with its dot.
        .trim_start_matches(|char: char| is_edge(char) && char != '.');
    let path = path.split(['\'', '’', '"', '`', ')', '(']).next()?;
    // A colon ends the path, but for the one after the letter of a drive.
    let after_drive = if path.get(1..2) == Some(":") { 2 } else { 0 };
    let end = path[after_drive..]
        .find(':')
        .map_or(path.len(), |at| after_drive + at);
    let path = &path[..end];
    let name = path.rsplit(['/', '\\']).next()?;
    let (stem, extension) = name.rsplit_once('.')?;
    let is_one_case = extension.chars().all(|char| !char.is_ascii_uppercase())
        || extension.chars().all(|char| !char.is_ascii_lowercase());
    let is_file = !stem.ends_with('.')
        // `e.g`, `z.B`
        && (stem.chars().count() > 1 || extension.len() > 1)
        && extension.len() <= LONGEST_EXTENSION
        && extension.chars().all(|char| char.is_ascii_alphanumeric())
        // `2.1.332` is a version.
        && extension.chars().any(|char| char.is_ascii_alphabetic())
        && is_one_case
        && !(path == name && SITE_ENDINGS.contains(&extension));
    is_file.then_some(path)
}

/// Whether each rule can match something, tell what it is and name a model
/// that `is_model_id` takes.
pub(crate) fn are_valid(settings: &RoutingSettings, is_model_id: fn(&str) -> bool) -> bool {
    let RoutingSettings {
        on: _,
        rules,
        fallback,
        whole_words: _,
        goes_up_unasked: _,
    } = settings;
    let ids: HashSet<&str> = rules.iter().map(|rule| rule.id.as_str()).collect();
    let is_target = |to: &RoutingTarget| match (&to.model, to.agent) {
        // One of these has no model of its own to fall back on.
        (None, agent) => agent.takes_tools(),
        (Some(model), AgentKind::Local) => !model.is_empty(),
        (Some(model), _) => is_model_id(model),
    };
    rules.len() <= MOST_RULES
        && ids.len() == rules.len()
        && !ids.contains("")
        && is_target(fallback)
        && rules.iter().all(|rule| is_target(&rule.to))
        && rules.iter().all(is_named_and_can_match)
}

fn is_named_and_can_match(rule: &RoutingRule) -> bool {
    let RoutingConditions {
        any_words,
        all_words,
        min_chars,
        max_chars,
        min_files,
        max_files,
        plan_first: _,
    } = &rule.when;
    let is_word = |word: &String| {
        word.chars().count() <= LONGEST_WORD && word.chars().any(char::is_alphanumeric)
    };
    let in_order = |least: &Option<u32>, most: &Option<u32>| {
        // "At least none" is no condition.
        *least != Some(0) && least.unwrap_or(0) <= most.unwrap_or(u32::MAX)
    };
    !rule.name.trim().is_empty()
        && is_one_line(&rule.name)
        && rule.name.chars().count() <= LONGEST_NAME
        && !is_empty(&rule.when)
        && any_words.len() + all_words.len() <= MOST_WORDS
        && any_words.iter().chain(all_words).all(is_word)
        && in_order(min_chars, max_chars)
        && in_order(min_files, max_files)
}

/// What a session runs on, as its record tells it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Standing {
    pub runs: RoutingStanding,
    /// The user picked the agent or the model, so no rule has a say.
    pub by_user: bool,
}

impl Standing {
    pub fn from_record(record: &[Event], agent: AgentKind) -> Self {
        let mut standing = Self {
            runs: RoutingStanding {
                agent,
                model: None,
                tier: None,
            },
            by_user: false,
        };
        for event in record {
            match &event.kind {
                EventKind::ModelChosen { model } => {
                    standing.runs.model = Some(model.clone());
                    standing.by_user = true;
                }
                EventKind::ModelLeftToAgent => standing.by_user = true,
                EventKind::ModelChanged { model, .. } => {
                    standing.runs.model.clone_from(model);
                    standing.runs.tier = None;
                    standing.by_user = true;
                }
                EventKind::ModelRouted { standing: runs, .. } => {
                    standing.runs = RoutingStanding {
                        agent,
                        ..runs.clone()
                    };
                }
                _ => {}
            }
        }
        standing
    }
}

/// The last row of the list as something a session runs on.
pub(crate) fn standing_of(target: &RoutingTarget) -> RoutingStanding {
    RoutingStanding {
        agent: target.agent,
        model: target.model.clone(),
        tier: Some(target.tier),
    }
}

/// Where a message goes: only a new session can take another agent.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub(crate) enum Place<'a> {
    New,
    Open(&'a str),
}

/// What a rule picked for one message, on its way with the message.
#[derive(Debug, Clone)]
pub(crate) struct Route {
    rule: RoutedRule,
    pub to: RoutingTarget,
    /// What the window sent along; it counts only for the question it echoes.
    answer: Option<RoutingAnswer>,
    /// The user's yes or no to the question about this message.
    accepted: Option<bool>,
    /// The user wants no question about a dearer model.
    goes_up_unasked: bool,
}

/// What a message runs on, and why.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Settled {
    pub standing: RoutingStanding,
    outcome: RoutingOutcome,
}

/// The model would go up, and the user has not said yes.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct NeedsYes;

impl Route {
    pub fn new(rule: RoutedRule, to: RoutingTarget, answer: Option<RoutingAnswer>) -> Self {
        Self {
            rule,
            to,
            answer,
            accepted: None,
            goes_up_unasked: false,
        }
    }

    pub fn going_up_unasked(self, goes_up_unasked: bool) -> Self {
        Self {
            goes_up_unasked,
            ..self
        }
    }

    pub fn rule(&self) -> &RoutedRule {
        &self.rule
    }

    /// What the message runs on in a place that runs on `from`.
    pub fn settled(&self, place: Place<'_>, from: &RoutingStanding) -> Result<Settled, NeedsYes> {
        let RoutingTarget { tier, agent, model } = &self.to;
        let stays = |outcome| Settled {
            standing: from.clone(),
            outcome,
        };
        let goes = |outcome| Settled {
            standing: standing_of(&self.to),
            outcome,
        };
        if *agent != from.agent && place != Place::New {
            return Ok(stays(RoutingOutcome::OtherAgent));
        }
        if *agent == from.agent && *model == from.model {
            // The same model under a higher name. It may run, but the session
            // does not count as higher for it: the next model would not be
            // asked about then.
            let standing = RoutingStanding {
                tier: from.tier.map(|now| now.min(*tier)),
                ..from.clone()
            };
            return Ok(Settled {
                standing,
                ..stays(RoutingOutcome::Picked)
            });
        }
        if self.goes_up_unasked || from.tier.is_some_and(|now| *tier <= now) {
            return Ok(goes(RoutingOutcome::Picked));
        }
        match self.accepted {
            Some(true) => Ok(goes(RoutingOutcome::Approved)),
            Some(false) => Ok(stays(RoutingOutcome::Declined)),
            None => Err(NeedsYes),
        }
    }

    /// The question the user has to answer first, unless the message came
    /// with the answer to exactly this one.
    pub fn question(
        &mut self,
        routing: &Routing,
        place: Place<'_>,
        text: &str,
        from: &RoutingStanding,
    ) -> Option<RoutingQuestion> {
        if self.settled(place, from).is_ok() {
            return None;
        }
        let RoutedRule { id, number, name } = &self.rule;
        let asked = (place, text, (id, number, name), &self.to, from);
        let fingerprint = format!("{:016x}", routing.key.hash_one(asked));
        let echoed = self
            .answer
            .as_ref()
            .filter(|answer| answer.fingerprint == fingerprint);
        if let Some(answer) = echoed {
            self.accepted = Some(answer.accept);
            return None;
        }
        Some(RoutingQuestion {
            fingerprint,
            rule: self.rule.clone(),
            from: from.clone(),
            to: self.to.clone(),
        })
    }

    /// For the record, just before the message it is about.
    pub fn event(&self, settled: &Settled) -> EventKind {
        EventKind::ModelRouted {
            rule: Some(self.rule.clone()),
            outcome: settled.outcome,
            standing: settled.standing.clone(),
        }
    }
}

/// Whether the rule would ask in a new session, which starts at the tier of
/// the last row.
pub(crate) fn asks_in_new(to: &RoutingTarget, fallback: &RoutingTarget) -> bool {
    let is_the_same = to.agent == fallback.agent && to.model == fallback.model;
    !is_the_same && to.tier > fallback.tier
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_protocol::ModelTier;

    fn rule(name: &str, tier: ModelTier, model: &str, when: RoutingConditions) -> RoutingRule {
        RoutingRule {
            id: name.to_owned(),
            name: name.to_owned(),
            when,
            to: RoutingTarget {
                tier,
                agent: AgentKind::Claude,
                model: Some(model.to_owned()),
            },
        }
    }

    fn any(words: &[&str]) -> RoutingConditions {
        RoutingConditions {
            any_words: words.iter().map(|&word| word.to_owned()).collect(),
            ..RoutingConditions::default()
        }
    }

    fn all(words: &[&str]) -> RoutingConditions {
        RoutingConditions {
            all_words: words.iter().map(|&word| word.to_owned()).collect(),
            ..RoutingConditions::default()
        }
    }

    fn holds_for(when: &RoutingConditions, text: &str, attached: u32, plan_first: bool) -> bool {
        LookedAt::new(
            &Work {
                text,
                attached,
                plan_first,
            },
            false,
        )
        .meets(when)
    }

    fn holds(when: &RoutingConditions, text: &str) -> bool {
        holds_for(when, text, 0, false)
    }

    fn settings(rules: Vec<RoutingRule>) -> RoutingSettings {
        RoutingSettings {
            on: true,
            rules,
            fallback: RoutingTarget::default(),
            whole_words: false,
            goes_up_unasked: false,
        }
    }

    fn picked(settings: &RoutingSettings, text: &str) -> Option<(u32, String)> {
        let work = Work {
            text,
            attached: 0,
            plan_first: false,
        };
        first_match(settings, &work).map(|(rule, _)| (rule.number, rule.name))
    }

    #[test]
    fn upper_one_of_two_rules_that_match_picks() {
        let mut rules = settings(vec![
            rule("belge", ModelTier::Light, "haiku", any(&["readme"])),
            rule("test", ModelTier::Medium, "sonnet", any(&["test"])),
            rule("hepsi", ModelTier::Heavy, "opus", any(&["test", "plan"])),
        ]);

        assert_eq!(
            picked(&rules, "iki test ekle"),
            Some((2, "test".to_owned()))
        );
        assert_eq!(picked(&rules, "plan yap"), Some((3, "hepsi".to_owned())));
        assert_eq!(picked(&rules, "merhaba"), None);

        rules.rules.swap(1, 2);
        assert_eq!(
            picked(&rules, "iki test ekle"),
            Some((2, "hepsi".to_owned()))
        );
    }

    #[test]
    fn words_match_whole_in_any_case_in_turkish_too() {
        for (word, text) in [
            ("test", "Bir TEST yaz"),
            ("test", "test."),
            ("test", "(test'i düzelt)"),
            ("iş", "İŞ büyük"),
            ("İŞ", "bu iş küçük"),
            ("ışık", "IŞIK ekle"),
            ("IŞIK", "ışık ekle"),
            ("fix", "FIX the build"),
            ("FIX", "fix the build"),
            ("istanbul", "İstanbul"),
            ("i\u{307}ş", "iş"),
            ("çoklu modül", "Çoklu  MODÜL işi"),
            ("тест", "Напиши ТЕСТ"),
            ("测试", "请写测试代码"),
            ("テスト", "テストを書いて"),
        ] {
            assert!(holds(&any(&[word]), text), "{word:?} is in {text:?}");
        }
        for (word, text) in [
            ("test", "testere al"),
            ("plan", "a plane"),
            ("test", "tester"),
            ("car", "take care"),
            ("тест", "тестер"),
            ("test", "latest"),
            ("test", "test_geri_tusu"),
            ("sınır", "sinir bozucu"),
            ("kir", "kır evi"),
            ("çoklu modül", "çoklu bir modül"),
            ("çoklu modül", "modül çoklu"),
        ] {
            assert!(!holds(&any(&[word]), text), "{word:?} is not in {text:?}");
        }
    }

    #[test]
    fn word_is_found_with_the_endings_of_every_language_unless_only_whole_ones_count() {
        let whole = |word: &str, text: &str| {
            let work = Work {
                text,
                attached: 0,
                plan_first: false,
            };
            LookedAt::new(&work, true).meets(&any(&[word]))
        };
        for (word, text) in [
            ("test", "testler"),
            ("test", "TESTLERİ düzelt"),
            ("test", "testlerimizden biri"),
            ("test", "teste bak"),
            ("hata", "hatayı bul"),
            ("hata", "hatalarını"),
            ("modül", "modülün"),
            ("kontrol", "kontrolleri ekle"),
            ("düzelt", "bunu düzeltme"),
            ("düzelt", "düzeltmeni istiyorum"),
            ("çoklu modül", "çoklu modülleri"),
            ("ışık", "IŞIKLARI"),
            ("test", "run the tests"),
            ("test", "while TESTING"),
            ("fix", "it is fixed"),
            ("plan", "the planned work"),
            ("write", "writing a page"),
            ("query", "slow queries"),
            ("Test", "die Tests"),
            ("plan", "wir planen"),
            ("fichier", "les fichiers"),
            ("journal", "les journaux"),
            ("função", "duas funções"),
            ("erro", "os erros"),
            ("berkas", "berkasnya"),
            ("тест", "напиши тесты"),
            ("тест", "с тестами"),
            ("ошибка", "исправь ошибку"),
            ("модуль", "в модуле"),
            ("테스트", "테스트를 작성해"),
            ("test", "test를 고쳐"),
        ] {
            assert!(holds(&any(&[word]), text), "{word:?} is in {text:?}");
            assert!(!whole(word, text), "{word:?} is not whole in {text:?}");
        }
        assert!(whole("test", "bir test"));
    }

    #[test]
    fn all_that_a_rule_names_must_hold() {
        assert!(holds(&all(&["test", "modül"]), "modül için test"));
        assert!(!holds(&all(&["test", "modül"]), "test"));
        let both = RoutingConditions {
            max_chars: Some(10),
            ..any(&["test", "deneme"])
        };
        assert!(holds(&both, "deneme"));
        assert!(!holds(&both, "deneme deneme"));
        assert!(!holds(&both, "başka"));
        assert!(
            !holds(&RoutingConditions::default(), "test"),
            "no condition"
        );
    }

    #[test]
    fn length_is_counted_in_letters_with_both_ends_included() {
        let between = RoutingConditions {
            min_chars: Some(3),
            max_chars: Some(5),
            ..RoutingConditions::default()
        };
        for (text, expected) in [
            ("üç", false),
            ("dör", true),
            ("  dör  ", true),
            ("şşşşş", true),
            ("altıaa", false),
        ] {
            assert_eq!(holds(&between, text), expected, "{text:?}");
        }
    }

    #[test]
    fn files_are_those_added_and_those_named() {
        let two = RoutingConditions {
            min_files: Some(2),
            max_files: Some(2),
            ..RoutingConditions::default()
        };
        assert!(holds_for(&two, "src/a.rs dosyasını düzelt", 1, false));
        assert!(!holds_for(&two, "src/a.rs dosyasını düzelt", 0, false));
        assert!(!holds_for(&two, "a.rs b.rs", 1, false));
        let none = RoutingConditions {
            max_files: Some(0),
            ..RoutingConditions::default()
        };
        assert!(holds(&none, "merhaba"));
        assert!(!holds(&none, "main.rs"));
    }

    #[test]
    fn file_names_are_told_from_versions_addresses_and_ends_of_sentences() {
        for (text, expected) in [
            ("tests/test_geri_tusu.py dosyasına iki test ekle", 1),
            ("@README.md ve `src\\main.rs`.", 2),
            ("core.rs'yi aç, sonra (core.rs:42) bak", 1),
            ("C:/kod/a.ts:10 ve C:/kod/b.ts", 2),
            ("LICENSE.TXT", 1),
            (".gitignore", 1),
            ("2.1.332 sürümü çıktı. Bitti.", 0),
            ("https://example.com/a.html www.example.com/b.html", 0),
            ("example.com bir site", 0),
            ("e.g. bu", 0),
            ("bitti.Sonra devam ...et", 0),
            ("app/ders/ altındaki ekranlar", 0),
        ] {
            assert_eq!(files_named(text), expected, "{text:?}");
        }
    }

    #[test]
    fn plan_counts_only_where_the_rule_asks_for_it() {
        let plan = RoutingConditions {
            plan_first: true,
            ..RoutingConditions::default()
        };
        assert!(holds_for(&plan, "x", 0, true));
        assert!(!holds_for(&plan, "x", 0, false));
        assert!(holds_for(&any(&["x"]), "x", 0, true));
    }

    fn is_id(text: &str) -> bool {
        !text.contains(' ')
    }

    #[test]
    fn rule_that_says_nothing_or_can_never_match_is_not_valid() {
        let good = rule("test", ModelTier::Light, "haiku", any(&["test"]));
        assert!(are_valid(&settings(vec![good.clone()]), is_id));
        assert!(are_valid(&RoutingSettings::default(), is_id));

        let changed = |change: fn(&mut RoutingRule)| {
            let mut rule = good.clone();
            change(&mut rule);
            settings(vec![rule])
        };
        for (what, bad) in [
            ("no condition", changed(|rule| rule.when = any(&[]))),
            ("no word", changed(|rule| rule.when = any(&["..."]))),
            ("no name", changed(|rule| rule.name = " ".to_owned())),
            ("two lines", changed(|rule| rule.name = "a\nb".to_owned())),
            ("long name", changed(|rule| rule.name = "a".repeat(121))),
            ("no id", changed(|rule| rule.id.clear())),
            (
                "ends the wrong way round",
                changed(|rule| {
                    rule.when.min_chars = Some(9);
                    rule.when.max_chars = Some(3);
                }),
            ),
            (
                "at least no file",
                changed(|rule| rule.when.min_files = Some(0)),
            ),
            (
                "model that is none",
                changed(|rule| rule.to.model = Some("a b".to_owned())),
            ),
            (
                "local without a model",
                changed(|rule| {
                    rule.to.agent = AgentKind::Local;
                    rule.to.model = None;
                }),
            ),
            (
                "the same id twice",
                settings(vec![good.clone(), good.clone()]),
            ),
        ] {
            assert!(!are_valid(&bad, is_id), "{what}");
        }
        let many = (0..51).map(|n| RoutingRule {
            id: n.to_string(),
            ..good.clone()
        });
        assert!(!are_valid(&settings(many.collect()), is_id));
    }

    fn standing(tier: Option<ModelTier>, model: &str) -> RoutingStanding {
        RoutingStanding {
            agent: AgentKind::Claude,
            model: Some(model.to_owned()),
            tier,
        }
    }

    fn route(tier: ModelTier, model: &str, accepted: Option<bool>) -> Route {
        let rule = rule("kural", tier, model, any(&["x"]));
        let routed = RoutedRule {
            id: rule.id,
            number: 1,
            name: rule.name,
        };
        Route {
            accepted,
            ..Route::new(routed, rule.to, None)
        }
    }

    /// Every way up, from every tier and from none, needs the yes; and only
    /// the ways up do.
    #[test]
    fn no_session_goes_up_without_a_yes() {
        use ModelTier::{Heavy, Light, Medium};
        for from in [None, Some(Light), Some(Medium), Some(Heavy)] {
            for to in [Light, Medium, Heavy] {
                for place in [Place::New, Place::Open("s1")] {
                    let here = standing(from, "eski");
                    let goes_up = from.is_none_or(|from| to > from);
                    let unasked = route(to, "yeni", None).settled(place, &here);
                    assert_eq!(unasked.is_err(), goes_up, "{from:?} to {to:?}");

                    let declined = route(to, "yeni", Some(false)).settled(place, &here);
                    if goes_up {
                        assert_eq!(declined.expect("answered").standing, here);
                    }
                    let approved = route(to, "yeni", Some(true)).settled(place, &here);
                    let runs = approved.expect("answered").standing;
                    assert_eq!(runs, standing(Some(to), "yeni"));
                }
            }
        }
    }

    #[test]
    fn same_model_under_a_higher_name_does_not_lift_the_session() {
        let here = standing(Some(ModelTier::Light), "haiku");

        let free = route(ModelTier::Heavy, "opus", None).going_up_unasked(true);
        let went = free.settled(Place::Open("s1"), &here).expect("no question");
        assert_eq!(went.outcome, RoutingOutcome::Picked);
        assert_eq!(went.standing.model.as_deref(), Some("opus"));

        let settled = route(ModelTier::Heavy, "haiku", None).settled(Place::Open("s1"), &here);

        assert_eq!(settled.expect("nothing to ask").standing, here);
        let next = route(ModelTier::Heavy, "opus", None).settled(Place::Open("s1"), &here);
        assert_eq!(next, Err(NeedsYes));
    }

    #[test]
    fn open_session_keeps_its_agent_and_a_new_one_need_not() {
        let here = RoutingStanding {
            agent: AgentKind::Codex,
            ..standing(Some(ModelTier::Heavy), "gpt")
        };
        let to_claude = route(ModelTier::Light, "haiku", None);

        let open = to_claude.settled(Place::Open("s1"), &here).expect("stays");
        assert_eq!(open.standing, here);
        assert_eq!(open.outcome, RoutingOutcome::OtherAgent);
        let new = to_claude.settled(Place::New, &here).expect("goes");
        assert_eq!(new.standing.agent, AgentKind::Claude);
    }
}
