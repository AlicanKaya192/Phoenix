//! What agents show the user to set Phoenix up, from the call of the tool to
//! what is on the user's list and in Phoenix's folder of skills.

use super::*;
use crate::core::NewSession;
use crate::library::fakes::{CHANGELOG, Shelf, hub_on, shelf};
use crate::library::{OwnSkills, SkillAnswer, SuggestionError};
use phoenix_protocol::{
    AgentAdding, AgentChoice, AgentPermissions, AskedModel, SkillSourceFinds, WorkspaceSettings,
};

const ADDRESS: &str = "https://github.com/bir/beceriler";
/// The window's own default for an agent the user makes there.
const WINDOWS_DEFAULT: &str = include_str!("../../../../../../apps/desktop/src/ekip/yetkiler.ts");

struct Setup {
    rig: Rig,
    shelf: Arc<Shelf>,
}

/// Phoenix with skills of its own, a GitHub of one repository and the
/// settings it comes with.
fn setup(name: &str) -> Setup {
    let Rig { core, stage, dir } = rig(&format!("kurulum-{name}"));
    drop(core);
    let dir = dir.join("ikinci");
    for folder in ["proje", "veri"] {
        fs::create_dir_all(dir.join(folder)).expect("the folder is made");
    }
    let shelf = Arc::new(shelf(vec![(
        "bir/beceriler",
        vec![("changelog/SKILL.md", CHANGELOG)],
    )]));
    let key = DatabaseKey::from_bytes(&[7; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("veri/phoenix.db"), &key).expect("store opens");
    let own = OwnSkills::new(dir.join("veri/skills"), dir.join("veri/eski"), None);
    let launcher = Scripted(Arc::clone(&stage));
    let core = Core::new(launcher, Recorder::new(store), NoSleepControl)
        .protecting(vec![dir.join("veri")])
        .with_skills(Arc::new(own))
        .with_skill_hub(Arc::new(hub_on(&shelf, dir.join("veri/gecici"))))
        .held_to_policy(Some(policy(&dir)));
    let core = Arc::new(core);
    let tending = Arc::clone(&core);
    tokio::spawn(async move { tending.tend_threads().await });
    Setup {
        rig: Rig { core, stage, dir },
        shelf,
    }
}

impl Setup {
    async fn chat(&self, prompt: &str) -> String {
        let new = NewSession {
            agent: AgentKind::Claude,
            cwd: self.rig.dir.join("proje"),
            prompt: prompt.to_owned(),
            model: None,
            definition_id: None,
        };
        let session = self.rig.core.start_session(new).await.expect("it starts");
        self.rig.announce(&session);
        let begun = |kind: &EventKind| matches!(kind, EventKind::UserMessage { .. });
        self.until("the words", || self.rig.record(&session).iter().any(begun))
            .await;
        session
    }

    async fn until(&self, what: &str, holds: impl Fn() -> bool) {
        for _ in 0..2_000 {
            if holds() {
                return;
            }
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
        panic!("{what} does not come");
    }

    /// The session's agent calls one of Phoenix's tools in its own stream.
    async fn calls(&self, session: &str, tool: &str, input: Value) -> bool {
        let (reply, answer) = oneshot::channel();
        let call = OwnToolCall::new(tool.to_owned(), input, move |done, _| {
            let _ = reply.send(done);
        });
        self.rig.feed(session, AgentOutput::OwnTool(call));
        let answer = timeout(Duration::from_secs(10), answer).await;
        answer.expect("it is answered").expect("it is answered")
    }

    async fn suggests_agent(&self, session: &str) -> bool {
        let input = json!({ "name": "Testçi", "role": "Testleri koşar." });
        self.calls(session, "suggest_agent", input).await
    }

    async fn suggests_skills(&self, session: &str) -> bool {
        let input = json!({ "address": ADDRESS });
        self.calls(session, "suggest_skills_from", input).await
    }

    fn find<T>(&self, session: &str, pick: impl Fn(EventKind) -> Option<T>) -> Option<T> {
        self.rig.record(session).into_iter().rev().find_map(pick)
    }

    /// The id and the fingerprint of the last card with an agent.
    fn agent_card(&self, session: &str) -> Option<(String, String)> {
        self.find(session, |kind| match kind {
            EventKind::AgentSuggested {
                suggestion_id,
                fingerprint,
                ..
            } => Some((suggestion_id, fingerprint)),
            _ => None,
        })
    }

    /// The same for one with an address.
    fn source_card(&self, session: &str) -> Option<(String, String)> {
        self.find(session, |kind| match kind {
            EventKind::SkillSourceSuggested {
                suggestion_id,
                fingerprint,
                ..
            } => Some((suggestion_id, fingerprint)),
            _ => None,
        })
    }

    /// The ids of the skills that were found, with the list's fingerprint.
    fn found(&self, session: &str) -> Option<(String, Vec<String>)> {
        self.find(session, |kind| match kind {
            EventKind::SkillSourceRead {
                fingerprint,
                finds: SkillSourceFinds::Found { skills, .. },
                ..
            } => Some((
                fingerprint,
                skills.into_iter().map(|skill| skill.id).collect(),
            )),
            _ => None,
        })
    }

    fn went_out(&self) -> bool {
        !self.shelf.asked.lock().unwrap().is_empty()
    }

    async fn network(&self, access: &str) {
        let path = policy(&self.rig.dir);
        fs::create_dir_all(path.parent().expect("a folder")).expect("made");
        let text = json!({ "version": 1, "max_network_access": access });
        fs::write(path, text.to_string()).expect("written");
        self.rig.core.read_policy_again().await;
    }
}

#[tokio::test]
async fn suggested_agent_joins_the_list_only_by_the_users_yes_and_only_reads() {
    let setup = setup("ajan");
    let core = &setup.rig.core;
    let session = setup.chat("Bana bir testçi ajan kur").await;
    assert!(setup.rig.launched().sets_up);

    assert!(setup.suggests_agent(&session).await);
    assert_eq!(core.agent_definitions(), []);
    let (id, fingerprint) = setup.agent_card(&session).expect("a card");
    let other = core.answer_agent_suggestion(&session, &id, "0", true, None);
    assert!(matches!(other, Err(SuggestionError::NotWhatWasShown)));
    assert_eq!(core.agent_definitions(), []);

    let added = core.answer_agent_suggestion(&session, &id, &fingerprint, true, None);
    assert_eq!(added.expect("answered"), Some(AgentAdding::Added));
    let agents = core.agent_definitions();
    let [agent] = &agents[..] else {
        panic!("one agent: {agents:?}");
    };
    assert_eq!((&*agent.name, &*agent.role), ("Testçi", "Testleri koşar."));
    assert_eq!(agent.permissions, AgentPermissions::OF_A_NEW_AGENT);
    assert!(!agent.id.is_empty());
    assert!(agent.role_id.is_none() && agent.runs_on.is_none() && agent.character.is_none());
    // What the window sends back is taken.
    core.save_agent_definitions(agents).await.expect("valid");

    let twice = core.answer_agent_suggestion(&session, &id, &fingerprint, true, None);
    assert!(matches!(twice, Err(SuggestionError::NotOpen)));
    assert!(!setup.suggests_agent(&session).await, "the name is taken");
    assert_eq!(core.agent_definitions().len(), 1);
}

#[tokio::test]
async fn suggested_agent_has_the_model_and_the_permissions_left_on_its_card() {
    let setup = setup("ajan-secim");
    let core = &setup.rig.core;
    let session = setup.chat("Bana iki ajan kur").await;
    let wanted = |name: &str| {
        json!({
            "name": name, "role": "Testleri koşar.",
            "permissions": ["run_commands"], "program": "claude", "model": "sonnet",
            "effort": "medium",
        })
    };
    let runs = AgentPermissions {
        run_commands: true,
        ..AgentPermissions::OF_A_NEW_AGENT
    };
    let on = |model: &str| {
        Some(AskedModel {
            agent: AgentKind::Claude,
            model: model.to_owned(),
        })
    };
    let changed = AgentChoice {
        permissions: AgentPermissions::OF_A_NEW_AGENT,
        runs_on: on("opus"),
        effort: Some("high".to_owned()),
    };
    for (name, choice) in [("Bir", None), ("İki", Some(changed))] {
        assert!(setup.calls(&session, "suggest_agent", wanted(name)).await);
        let (id, fingerprint) = setup.agent_card(&session).expect("a card");
        core.answer_agent_suggestion(&session, &id, &fingerprint, true, choice)
            .expect("answered");
    }
    let agents = core.agent_definitions();
    let given: Vec<_> = agents
        .iter()
        .map(|agent| {
            let effort = agent.effort.as_deref();
            (agent.permissions, agent.runs_on.clone(), effort)
        })
        .collect();
    let only_reads = AgentPermissions::OF_A_NEW_AGENT;
    assert_eq!(
        given,
        [
            (runs, on("sonnet"), Some("medium")),
            (only_reads, on("opus"), Some("high"))
        ]
    );
}

#[tokio::test]
async fn suggested_agent_is_not_added_beside_one_that_took_its_name_meanwhile() {
    let setup = setup("ajan-ad");
    let core = &setup.rig.core;
    let session = setup.chat("Bana iki ajan kur").await;
    assert!(setup.suggests_agent(&session).await);
    let first = setup.agent_card(&session).expect("a card");
    assert!(setup.suggests_agent(&session).await);
    let second = setup.agent_card(&session).expect("a card");

    let answer = |(id, fingerprint): &(String, String), add| {
        let answered = core.answer_agent_suggestion(&session, id, fingerprint, add, None);
        answered.expect("answered")
    };
    assert_eq!(answer(&second, true), Some(AgentAdding::Added));
    assert_eq!(answer(&first, true), Some(AgentAdding::Taken));
    assert_eq!(answer(&first, false), None);
    assert_eq!(core.agent_definitions().len(), 1);
}

#[test]
fn a_new_agent_may_do_what_one_made_in_the_settings_may() {
    let start = WINDOWS_DEFAULT
        .split_once("YENI_AJAN_YETKISI: AgentPermissions = {")
        .expect("the window has a default")
        .1;
    let fields = start.split_once('}').expect("it ends").0;
    let given: HashMap<&str, bool> = fields
        .split(',')
        .filter_map(|field| field.split_once(':'))
        .map(|(name, on)| (name.trim(), on.trim() == "true"))
        .collect();
    let core = json!(AgentPermissions::OF_A_NEW_AGENT);
    assert_eq!(json!(given), core);
}

#[tokio::test]
async fn skills_of_an_address_the_user_wrote_are_shown_at_once_and_added_by_them() {
    let setup = setup("adres");
    let core = &setup.rig.core;
    let session = setup.chat(&format!("Şunları kur: {ADDRESS}")).await;

    assert!(setup.suggests_skills(&session).await);
    setup
        .until("the list", || setup.found(&session).is_some())
        .await;

    let (id, _) = setup.source_card(&session).expect("a card");
    let (fingerprint, ids) = setup.found(&session).expect("found");
    let kept = setup.rig.dir.join("veri/skills/changelog/SKILL.md");
    assert!(!kept.exists());
    let refused = core.answer_skill_source(&session, &id, &fingerprint, &ids);
    assert_eq!(refused.expect("settled"), []);
    assert_eq!(fs::read_to_string(kept).expect("added"), CHANGELOG);
}

#[tokio::test]
async fn another_address_is_reached_only_once_the_user_says_look() {
    let setup = setup("sor");
    let core = &setup.rig.core;
    let session = setup.chat("Şu sayfayı oku").await;

    assert!(setup.suggests_skills(&session).await);
    tokio::time::sleep(Duration::from_millis(100)).await;
    assert!(!setup.went_out());

    let (id, fingerprint) = setup.source_card(&session).expect("a card");
    core.look_at_skill_source(&session, id, fingerprint)
        .expect("looked");
    assert!(setup.went_out() && setup.found(&session).is_some());
}

#[tokio::test]
async fn policy_file_keeps_phoenix_from_every_address() {
    let setup = setup("ilke");
    let core = &setup.rig.core;
    let session = setup.chat(ADDRESS).await;
    setup.network("ask").await;
    assert!(setup.suggests_skills(&session).await);
    tokio::time::sleep(Duration::from_millis(100)).await;
    assert!(!setup.went_out(), "the user is asked first");

    setup.network("off").await;
    assert!(!setup.suggests_skills(&session).await);
    let (id, fingerprint) = setup.source_card(&session).expect("the first card");
    let look = core.look_at_skill_source(&session, id.clone(), fingerprint.clone());
    assert!(matches!(look, Err(SuggestionError::Closed)));
    let add = core.answer_skill_source(&session, &id, &fingerprint, &["a".to_owned()]);
    assert!(matches!(add, Err(SuggestionError::Closed)));
    assert!(!setup.went_out());
    let closed = core.answer_skill_source(&session, &id, &fingerprint, &[]);
    assert_eq!(closed.expect("settled"), []);
}

#[tokio::test]
async fn neither_a_run_nobody_watches_nor_an_agents_thread_sets_anything_up() {
    let setup = setup("kimse");
    let run = setup.rig.run(vec![RoutineRule::ReadFiles]).await;
    assert!(!setup.rig.launched().sets_up);
    assert!(!setup.suggests_agent(&run).await);
    assert!(!setup.suggests_skills(&run).await);

    let chat = setup.chat(ADDRESS).await;
    let piece = json!({ "title": "Alt", "task": format!("Şunu kur: {ADDRESS}") });
    assert!(setup.calls(&chat, "start_thread", piece).await);
    let launched = setup.rig.launched();
    assert_ne!(launched.session_id, chat);
    assert!(!launched.sets_up);
    let thread = launched.session_id;
    assert!(!setup.suggests_agent(&thread).await);
    assert!(!setup.suggests_skills(&thread).await);
    assert!(!setup.went_out());
}

#[tokio::test]
async fn both_tools_work_while_agents_may_suggest_no_skill_of_their_own() {
    let setup = setup("kapali");
    let core = &setup.rig.core;
    core.save_workspace_settings(WorkspaceSettings {
        skill_suggestions_on: false,
        ..WorkspaceSettings::default()
    })
    .expect("saved");
    let session = setup.chat("Bana bir testçi ajan kur").await;

    let launched = setup.rig.launched();
    assert!(launched.sets_up && !launched.suggest_skills);
    assert!(setup.suggests_agent(&session).await);
    assert!(setup.suggests_skills(&session).await);
    assert!(setup.agent_card(&session).is_some() && setup.source_card(&session).is_some());
    let skill = json!({ "name": "a", "description": "b", "text": "c" });
    assert!(!setup.calls(&session, "suggest_skill", skill).await);
}

#[tokio::test]
async fn nothing_is_shown_without_a_running_session() {
    let setup = setup("oturumsuz");
    let core = &setup.rig.core;
    let is_refused = |answer: SkillAnswer| !answer.done;
    let input = json!({ "address": ADDRESS });
    assert!(is_refused(core.suggest_agent("yok", &input).await));
    assert!(is_refused(core.suggest_skills_from("yok", &input).await));
}
