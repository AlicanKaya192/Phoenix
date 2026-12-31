//! Runs of recipes: a chat for each step, the command between two of them,
//! and batches.

use super::*;
use crate::routine::{BatchPlace, ChoreKind};
use phoenix_protocol::{
    AgentDefinition, AgentPermissions, AskedModel, Batch, BatchChanges, BatchDraft, BatchState,
    BatchTaskState, RecipeProblem, RecipeRefusal, RecipeUse, TRIES_OF_A_TASK,
};

const TWO_STEPS: &str = "ad: iki\nparametreler:\n  dosya: a.py\nadimlar:\n  - ajan: Yazar\n    gorev: \"{dosya} yaz\"\n    komut: \"printf %s {dosya} > komut.txt\"\n  - ajan: Okur\n    gorev: Oku\n";

fn an_agent(name: &str) -> AgentDefinition {
    AgentDefinition {
        id: name.to_lowercase(),
        name: name.to_owned(),
        role: String::new(),
        permissions: AgentPermissions::ALL,
        role_id: None,
        runs_on: None,
        effort: None,
        character: None,
    }
}

impl Rig {
    /// Keeps the recipe with the user's word on it, and an agent for each
    /// name.
    async fn recipe(&self, text: &str) {
        let agents = ["Yazar", "Okur"].map(an_agent);
        self.core
            .save_agent_definitions(agents.to_vec())
            .await
            .expect("they are kept");
        let recipes = self.core.recipes();
        recipes.import(text).expect("it is written");
        for recipe in recipes.all() {
            recipes
                .approve(&recipe.name, &recipe.fingerprint)
                .expect("it is approved");
        }
    }

    async fn begin(&self, start: &RunStart) -> Result<String, CoreError> {
        let folder = self.dir.join("proje");
        let started = self.core.start_run(start, folder, Some("rutin/iki")).await;
        started.inspect(|session| self.announce(session))
    }

    /// Starts a run of a routine that does the recipe.
    async fn recipe_run(&self, values: &[(&str, &str)]) -> Result<String, CoreError> {
        let routines = self.core.routines();
        let mut draft = self.draft(Vec::new());
        draft.task = String::new();
        draft.recipe = Some(RecipeUse {
            name: "iki".to_owned(),
            values: values
                .iter()
                .map(|(name, value)| ((*name).to_owned(), (*value).to_owned()))
                .collect(),
        });
        routines.add(draft).expect("it is kept");
        let id = routines.listing().routines[0].id.clone();
        let interval = u64::from(INTERVAL_MINS) * 60_000;
        routines
            .switch_at(&id, true, now_ms() - interval)
            .expect("it is turned on");
        let start = routines.due().expect("it is kept").remove(0);
        self.begin(&start).await
    }

    /// The agent of the step is done, and what follows has been seen to.
    async fn step_ends(&self, session: &str, micro_usd: Option<u64>) {
        self.says(session, cost(micro_usd));
        self.says(session, finished(false));
        self.until_ended(session).await;
        let mut between = Vec::new();
        for _ in 0..200 {
            between.extend(self.core.routines().take_between());
            if !between.is_empty() || !self.is_open() {
                break;
            }
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
        for run_id in between {
            self.core.go_on(&run_id).await.expect("it is noted");
        }
    }

    fn is_open(&self) -> bool {
        let listing = self.core.routines().listing();
        let batch = self.core.routines().batches().into_iter().next();
        listing
            .runs
            .first()
            .is_some_and(|run| run.outcome.is_open())
            || batch.is_some_and(|batch| batch.state.is_open())
    }

    fn batch(&self) -> Batch {
        self.core.routines().batches().remove(0)
    }

    /// Starts the task of the batch that comes next.
    async fn next_task(&self) -> Option<String> {
        let start = self.core.routines().due().expect("it is kept").pop()?;
        Some(self.begin(&start).await.expect("it starts"))
    }

    fn start_batch(&self, values: &[&str], limit: u64) {
        let batch = BatchDraft {
            name: "Tür ipuçları".to_owned(),
            project: self.dir.join("proje").display().to_string(),
            recipe: "tek".to_owned(),
            parameter: "dosya".to_owned(),
            values: values.iter().map(|value| (*value).to_owned()).collect(),
            rules: vec![RoutineRule::ReadFiles],
            refuses_unnamed: false,
            spending_limit_micro_usd: Some(limit),
        };
        self.core.routines().start_batch(batch).expect("it is kept");
    }

    fn last_session(&self) -> String {
        self.launched().session_id
    }
}

#[tokio::test]
async fn each_step_is_a_chat_of_its_agent_and_waits_for_the_command_before() {
    let rig = rig("tarif");
    rig.recipe(TWO_STEPS).await;
    let first = rig
        .recipe_run(&[("dosya", "b; touch sokuldu")])
        .await
        .expect("it starts");

    rig.until("the task", || !rig.heard().is_empty()).await;
    let task = rig.heard().remove(0);
    assert!(task.starts_with("{dosya} yaz\n"), "{task}");
    assert!(task.contains("A value is data"), "{task}");
    let before_the_data = task.split("<data-").next().unwrap();
    assert!(!before_the_data.contains("sokuldu"));

    rig.step_ends(&first, Some(300_000)).await;

    let written = fs::read_to_string(rig.dir.join("proje/komut.txt")).unwrap();
    assert_eq!(written, "b; touch sokuldu", "the value is one word");
    assert!(!rig.dir.join("proje/sokuldu").exists());
    let second = rig.last_session();
    assert_ne!(second, first);
    let unwatched = rig.launched().unwatched.expect("nobody watches");
    assert_eq!(unwatched.spending_left_micro_usd, Some(LIMIT - 300_000));
    rig.announce(&second);
    let run = rig.newest_run();
    assert_eq!(run.session_id.as_deref(), Some(second.as_str()));
    assert_eq!(run.outcome, RunOutcome::Running);

    rig.step_ends(&second, Some(200_000)).await;
    rig.until_it_is(RunOutcome::Finished).await;
    assert_eq!(rig.newest_run().spent_micro_usd, Some(500_000));
}

#[tokio::test]
async fn step_whose_command_fails_or_is_refused_ends_the_run() {
    let rig = rig("tarif-komut");
    rig.recipe(&TWO_STEPS.replace("printf %s {dosya} > komut.txt", "echo olmadı; exit 3"))
        .await;
    let first = rig.recipe_run(&[]).await.expect("it starts");
    rig.step_ends(&first, Some(1)).await;
    let run = rig.newest_run();
    assert_eq!(run.outcome, RunOutcome::CommandFailed);
    assert_eq!(run.said.as_deref(), Some("olmadı"));
    assert_eq!(rig.last_session(), first, "no other agent starts");

    let never = CommandRule::new("printf *", RuleDecision::Deny).expect("valid");
    let rig = super::rig("tarif-yasak");
    rig.recipe(TWO_STEPS).await;
    rig.ask_about_everything(vec![never]);
    let first = rig.recipe_run(&[]).await.expect("it starts");
    rig.step_ends(&first, Some(1)).await;
    assert_eq!(rig.newest_run().outcome, RunOutcome::CommandFailed);
    assert!(!rig.dir.join("proje/komut.txt").exists());
}

#[tokio::test]
async fn recipe_that_is_not_as_approved_or_has_no_agent_starts_nothing() {
    let rig = rig("tarif-onaysiz");
    rig.recipe(TWO_STEPS).await;
    rig.core
        .recipes()
        .import(&TWO_STEPS.replace("Oku", "Sil"))
        .expect("it is written");
    let failure = rig.recipe_run(&[]).await.expect_err("it does not start");
    assert_eq!(
        Core::<Scripted>::outcome_of(&failure),
        RunOutcome::RecipeNotReady
    );

    for wrong in ["Kimse", "Codexli"] {
        let rig = super::rig(&format!("tarif-{}", wrong.to_lowercase()));
        rig.recipe(&TWO_STEPS.replace("Okur", wrong)).await;
        let mut agents = vec![an_agent("Yazar")];
        let mut silent = an_agent("Codexli");
        silent.runs_on = Some(AskedModel {
            agent: AgentKind::Codex,
            model: "m".to_owned(),
        });
        agents.push(silent);
        rig.core
            .save_agent_definitions(agents)
            .await
            .expect("they are kept");
        assert!(rig.recipe_run(&[]).await.is_err(), "{wrong}");
        assert!(
            rig.stage.launches.lock().unwrap().is_empty(),
            "not even the first step starts"
        );
    }
}

#[tokio::test]
async fn step_works_as_hard_as_its_agent_was_told_to() {
    let rig = rig("tarif-caba");
    rig.recipe(TWO_STEPS).await;
    let mut agents = vec![an_agent("Yazar"), an_agent("Okur")];
    agents[0].runs_on = Some(AskedModel {
        agent: AgentKind::Claude,
        model: "opus".to_owned(),
    });
    agents[0].effort = Some("high".to_owned());
    rig.core
        .save_agent_definitions(agents.clone())
        .await
        .expect("they are kept");
    rig.recipe_run(&[]).await.expect("it starts");
    let launch = rig.launched();
    assert_eq!(launch.model.as_deref(), Some("opus"));
    assert_eq!(launch.effort.as_deref(), Some("high"));

    agents[0].effort = Some("high --yolo".to_owned());
    assert!(rig.core.save_agent_definitions(agents).await.is_err());
}

#[tokio::test]
async fn step_with_a_command_needs_an_agent_that_may_run_one() {
    let rig = rig("tarif-komutsuz");
    rig.recipe(TWO_STEPS).await;
    let may = |yazar: bool, okur: bool| {
        [("Yazar", yazar), ("Okur", okur)].map(|(name, run_commands)| AgentDefinition {
            permissions: AgentPermissions {
                run_commands,
                ..AgentPermissions::ALL
            },
            ..an_agent(name)
        })
    };
    let recipe = rig.core.recipes().all().remove(0);

    // Only the first step has a command.
    let kept = rig.core.save_agent_definitions(may(true, false).to_vec());
    kept.await.expect("they are kept");
    assert_eq!(rig.core.problem_with_agents_of(&recipe), None);

    let kept = rig.core.save_agent_definitions(may(false, true).to_vec());
    kept.await.expect("they are kept");
    let name = "Yazar".to_owned();
    assert_eq!(
        rig.core.problem_with_agents_of(&recipe),
        Some(RecipeProblem::MayNotRunCommands { name })
    );
    let wanted = RecipeUse {
        name: "iki".to_owned(),
        values: Default::default(),
    };
    let refusal = rig.core.problem_with_recipe(&wanted);
    assert_eq!(refusal, Some(RecipeRefusal::HasProblem));
    let started = rig.recipe_run(&[]).await;
    assert!(matches!(started, Err(CoreError::RecipeNotReady)));
}

#[tokio::test]
async fn next_step_does_not_start_over_the_limit_or_without_a_price() {
    for (spent, outcome) in [
        (Some(LIMIT), RunOutcome::OverLimit),
        (None, RunOutcome::SpendingLost),
    ] {
        let rig = rig(&format!("tarif-sinir-{}", spent.is_some()));
        rig.recipe(TWO_STEPS).await;
        let first = rig.recipe_run(&[]).await.expect("it starts");
        rig.step_ends(&first, spent).await;
        rig.until_it_is(outcome).await;
        assert_eq!(rig.last_session(), first);
    }
}

const ONE_STEP: &str = "ad: tek\nparametreler:\n  dosya: a.py\nadimlar:\n  - ajan: Yazar\n    gorev: \"{dosya} yaz\"\n    komut: \"test {dosya} != kotu.py\"\n";

#[tokio::test]
async fn task_that_fails_three_times_is_left_out_and_the_others_are_done() {
    let rig = rig("yigin");
    rig.recipe(ONE_STEP).await;
    rig.start_batch(&["iyi.py", "kotu.py", " iyi.py ", "son.py"], LIMIT);

    let mut started = 0;
    while let Some(session) = rig.next_task().await {
        started += 1;
        rig.step_ends(&session, Some(10_000)).await;
    }

    let batch = rig.batch();
    assert_eq!(started, 2 + TRIES_OF_A_TASK);
    assert_eq!(batch.state, BatchState::Finished);
    let tasks: Vec<_> = batch
        .tasks
        .iter()
        .map(|task| (task.value.as_str(), task.tries, task.state))
        .collect();
    assert_eq!(
        tasks,
        [
            ("iyi.py", 1, BatchTaskState::Done),
            ("kotu.py", TRIES_OF_A_TASK, BatchTaskState::Skipped),
            ("son.py", 1, BatchTaskState::Done),
        ]
    );
    assert_eq!(batch.spent_micro_usd, 50_000);
    assert!(
        rig.core.routines().listing().runs.is_empty(),
        "they stand with the batch and not among the routines"
    );
}

#[tokio::test]
async fn batch_stops_at_the_limit_of_all_its_tasks_and_goes_on_with_a_higher_one() {
    let rig = rig("yigin-sinir");
    rig.recipe(ONE_STEP).await;
    rig.start_batch(&["a.py", "b.py", "c.py"], 100_000);
    let first = rig.next_task().await.expect("it starts");
    rig.step_ends(&first, Some(60_000)).await;
    let second = rig.next_task().await.expect("it starts");
    let left = rig.launched().unwatched.unwrap().spending_left_micro_usd;
    assert_eq!(left, Some(40_000), "what the first one left");
    rig.step_ends(&second, Some(40_000)).await;

    assert!(rig.next_task().await.is_none());
    let batch = rig.batch();
    assert_eq!(batch.state, BatchState::OverLimit);
    assert_eq!(batch.spent_micro_usd, 100_000);

    let routines = rig.core.routines();
    assert!(routines.go_on_with_batch(&batch.id, Some(100_000)).is_err());
    routines
        .go_on_with_batch(&batch.id, Some(200_000))
        .expect("it goes on");
    assert!(rig.next_task().await.is_some());
}

#[tokio::test]
async fn stopped_batch_ends_its_task_and_starts_no_other() {
    let rig = rig("yigin-dur");
    rig.recipe(ONE_STEP).await;
    rig.start_batch(&["a.py", "b.py"], LIMIT);
    let session = rig.next_task().await.expect("it starts");
    let id = rig.batch().id;
    rig.core.stop_batch(&id).await.expect("it stops");
    rig.until_ended(&session).await;
    rig.until("the run", || rig.core.routines().open_runs().is_empty())
        .await;
    assert!(rig.next_task().await.is_none());
    let batch = rig.batch();
    assert_eq!(batch.state, BatchState::Stopped);
    assert_eq!(
        (batch.tasks[0].state, batch.tasks[0].tries),
        (BatchTaskState::Waiting, 0),
        "it was not the task that failed"
    );
    rig.core.routines().remove_batch(&id).expect("it goes");
    assert!(rig.core.routines().batches().is_empty());
}

#[tokio::test]
async fn batch_that_ran_when_phoenix_closed_waits_for_the_user() {
    let rig = rig("yigin-kapan");
    rig.recipe(ONE_STEP).await;
    rig.start_batch(&["a.py", "b.py"], LIMIT);
    rig.next_task().await.expect("it starts");
    let Rig { core, stage, dir } = rig;
    drop((core, stage));
    tokio::time::sleep(Duration::from_millis(50)).await;

    let rig = opened(dir);
    assert!(rig.next_task().await.is_none());
    assert_eq!(rig.batch().state, BatchState::Interrupted);
}

/// A step of each agent, the second one with a command.
const CHECKED_LAST: &str = "ad: tek\nparametreler:\n  dosya: a.py\nadimlar:\n  - ajan: Yazar\n    gorev: \"{dosya} yaz\"\n  - ajan: Okur\n    gorev: Oku\n    komut: \"echo gecti > komut.txt\"\n";

#[tokio::test]
async fn every_step_of_every_task_counts_against_the_limit_of_the_batch() {
    let rig = rig("yigin-adimlar");
    rig.recipe(CHECKED_LAST).await;
    rig.start_batch(&["a.py", "b.py"], 100_000);
    let first = rig.next_task().await.expect("it starts");
    rig.step_ends(&first, Some(30_000)).await;
    let second = rig.last_session();
    rig.announce(&second);
    rig.step_ends(&second, Some(20_000)).await;

    let first = rig.next_task().await.expect("it starts");
    assert_eq!(rig.batch().spent_micro_usd, 50_000);
    rig.step_ends(&first, Some(10_000)).await;
    assert_ne!(rig.last_session(), first);
    let left = rig.launched().unwatched.unwrap().spending_left_micro_usd;
    assert_eq!(left, Some(40_000), "what the steps before left");
}

#[tokio::test]
async fn batch_stops_when_a_task_does_not_tell_its_price() {
    let rig = rig("yigin-fiyatsiz");
    rig.recipe(ONE_STEP).await;
    rig.start_batch(&["a.py", "b.py"], LIMIT);
    let session = rig.next_task().await.expect("it starts");
    rig.step_ends(&session, None).await;
    assert!(rig.next_task().await.is_none());
    assert_eq!(rig.batch().state, BatchState::SpendingLost);
    assert_eq!(rig.batch().tasks[0].state, BatchTaskState::Done);
}

/// A batch that was stopped once the agent of a step was done, and the run it
/// was at.
async fn stopped_between(name: &str) -> (Rig, String) {
    let rig = rig(name);
    rig.recipe(&TWO_STEPS.replace("ad: iki", "ad: tek")).await;
    rig.start_batch(&["a.py", "b.py"], LIMIT);
    let session = rig.next_task().await.expect("it starts");
    rig.says(&session, cost(Some(1)));
    rig.says(&session, finished(false));
    rig.until_ended(&session).await;
    let between = Mutex::new(Vec::new());
    rig.until("the step", || {
        let mut between = between.lock().unwrap();
        between.extend(rig.core.routines().take_between());
        !between.is_empty()
    })
    .await;
    let id = rig.batch().id;
    rig.core.stop_batch(&id).await.expect("it stops");
    let run_id = between.lock().unwrap().remove(0);
    (rig, run_id)
}

#[tokio::test]
async fn batch_stopped_between_two_steps_runs_neither_command_nor_agent() {
    let (rig, run_id) = stopped_between("yigin-arada").await;
    let session = rig.last_session();
    rig.core.go_on(&run_id).await.expect("it is noted");

    assert!(!rig.dir.join("proje/komut.txt").exists());
    assert_eq!(rig.last_session(), session, "no other agent starts");
    assert!(rig.next_task().await.is_none());
    assert_eq!(rig.batch().state, BatchState::Stopped);
}

#[tokio::test]
async fn batch_stopped_as_the_command_passes_has_no_next_step() {
    let (rig, run_id) = stopped_between("yigin-son-an").await;
    let next = rig.core.routines().step_has_passed(&run_id);
    assert!(next.expect("it is kept").is_none());
    assert!(rig.next_task().await.is_none());
    assert_eq!(rig.batch().state, BatchState::Stopped);
}

#[tokio::test]
async fn next_try_waits_until_the_worktree_is_as_it_was() {
    let rig = rig("yigin-geri");
    rig.recipe(ONE_STEP).await;
    rig.start_batch(&["kotu.py"], LIMIT);
    let session = rig.next_task().await.expect("it starts");
    let routines = rig.core.routines();
    let id = rig.batch().id;
    let place = BatchPlace {
        folder: rig.dir.join("proje"),
        branch: "rutin/tek".to_owned(),
    };
    routines.batch_is_in(&id, place).expect("it is kept");
    routines
        .batch_begins_at(&id, "nokta".to_owned())
        .expect("it is kept");
    rig.step_ends(&session, Some(1)).await;

    assert!(rig.next_task().await.is_none(), "it is still dirty");
    let chore = routines.take_chores().remove(0);
    let checkpoint = "nokta".to_owned();
    assert_eq!(chore.kind, ChoreKind::PutBack { checkpoint });
    assert!(routines.take_chores().is_empty(), "it is given out once");
    let done = Ok(BatchChanges { files: 0, lines: 0 });
    routines.chore_is_done(&chore, done).expect("it is kept");
    assert!(rig.next_task().await.is_some());
}
