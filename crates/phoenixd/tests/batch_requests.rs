//! The window's requests about recipes and batches, and a batch on a real git
//! repository.

use phoenix_adapter_claude::ClaudeHistory;
use phoenix_core::{
    AgentLauncher, AgentOutput, AgentSession, Core, KeepAwake, LaunchRequest, ModelsError, Recorder,
};
use phoenix_protocol::{
    AgentDefinition, AgentKind, AgentModel, AgentPermissions, AgentReport, AgentState, Batch,
    BatchDraft, BatchState, BatchTaskState, ErrorCode, EventKind, ModelSpend, RecipeListing,
    RecipeRefusal, RecipeReply, RecipeRequest, Request, ResponseBody, TurnTiming,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenixd::{CoreService, Role, Service, Workspace, tend_routines};
use std::collections::VecDeque;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Arc;
use std::time::Duration;

const RECIPE: &str = "ad: ipucu\nparametreler:\n  dosya: ders.py\nadimlar:\n  - ajan: Yazar\n    gorev: \"{dosya} dosyasını yaz\"\n    komut: \"test {dosya} != kotu.py\"\n";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

/// Agents that write the file they are told of, and one that is their own.
#[derive(Clone)]
struct Writers;

struct Writer {
    folder: PathBuf,
    outputs: VecDeque<EventKind>,
}

impl AgentSession for Writer {
    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        let file = text.lines().find(|line| line.ends_with(".py"));
        let file = file.ok_or("no file is named")?;
        for name in [file, "ortak.txt"] {
            let path = self.folder.join(name);
            let before = fs::read_to_string(&path).unwrap_or_default();
            fs::write(&path, format!("{before}{file}\n")).map_err(|it| it.to_string())?;
        }
        self.outputs.push_back(EventKind::TokensSpent {
            models: vec![ModelSpend {
                model: "m".to_owned(),
                input_tokens: 1,
                cache_read_tokens: 0,
                cache_write_tokens: 0,
                output_tokens: 1,
                cost_micro_usd: Some(10_000),
            }],
            timing: TurnTiming::default(),
        });
        self.outputs.push_back(EventKind::TurnFinished {
            is_error: false,
            context: None,
        });
        Ok(())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        match self.outputs.pop_front() {
            Some(kind) => Some(AgentOutput::Event(kind)),
            None => std::future::pending().await,
        }
    }

    async fn stop(&mut self) {}

    fn process_id(&self) -> Option<u32> {
        None
    }

    fn suspend(&mut self) -> Result<(), String> {
        Ok(())
    }

    fn resume(&mut self) -> Result<(), String> {
        Ok(())
    }

    fn suspension_limit(&self) -> Option<Duration> {
        None
    }
}

impl AgentLauncher for Writers {
    type Session = Writer;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<Writer, AgentState> {
        Ok(Writer {
            folder: request.cwd.clone(),
            outputs: VecDeque::new(),
        })
    }
}

fn git(folder: &Path, args: &[&str]) -> String {
    let output = Command::new("git")
        .current_dir(folder)
        .args(args)
        .output()
        .expect("git runs");
    assert!(output.status.success(), "git {args:?}: {output:?}");
    String::from_utf8_lossy(&output.stdout).trim().to_owned()
}

struct Bench {
    service: CoreService<Writers>,
    project: PathBuf,
}

async fn bench(name: &str) -> Bench {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("yigin-{name}"));
    let project = dir.join("proje");
    fs::create_dir_all(&project).expect("the project folder is made");
    fs::create_dir_all(dir.join("veri")).expect("the data folder is made");
    git(&project, &["init", "-q", "-b", "main"]);
    for (key, value) in [
        ("user.name", "Test"),
        ("user.email", "test@example.invalid"),
        ("core.autocrlf", "false"),
    ] {
        git(&project, &["config", key, value]);
    }
    fs::write(project.join("ders.py"), "bir\n").expect("the file is written");
    git(&project, &["add", "-A"]);
    git(&project, &["commit", "-q", "-m", "ilk"]);

    let key = DatabaseKey::from_bytes(&[8; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("veri/phoenix.db"), &key).expect("store opens");
    let core = Core::new(Writers, Recorder::new(store), NoSleepControl)
        .with_recipes(dir.join("veri/recipes"));
    let core = Arc::new(core);
    let writer = AgentDefinition {
        id: "yazar".to_owned(),
        name: "Yazar".to_owned(),
        role: String::new(),
        permissions: AgentPermissions::ALL,
        role_id: None,
        runs_on: None,
        effort: None,
        character: None,
    };
    core.save_agent_definitions(vec![writer])
        .await
        .expect("it is kept");
    let workspace = Arc::new(Workspace::new(dir.join("veri/checkpoints")));
    tokio::spawn(tend_routines(
        Arc::clone(&core),
        Arc::clone(&workspace),
        core.subscribe(),
    ));
    let history = ClaudeHistory::new(dir.join("projects"));
    Bench {
        service: CoreService::new(core, history, workspace),
        project,
    }
}

impl Bench {
    async fn ask(&self, request: RecipeRequest) -> RecipeReply {
        let request = Request::Recipes { request };
        match self.service.call(Role::Client, request).await {
            Ok(ResponseBody::Recipes { reply }) => reply,
            other => panic!("expected the recipes, got {other:?}"),
        }
    }

    async fn listing_after(&self, request: RecipeRequest) -> RecipeListing {
        match self.ask(request).await {
            RecipeReply::Listing { listing } => listing,
            other => panic!("expected the listing, got {other:?}"),
        }
    }

    async fn refusal(&self, request: RecipeRequest) -> RecipeRefusal {
        match self.ask(request).await {
            RecipeReply::Refused { refusal } => refusal,
            other => panic!("expected a refusal, got {other:?}"),
        }
    }

    async fn approve(&self) {
        let listing = self.listing_after(RecipeRequest::Look).await;
        let recipe = &listing.recipes[0];
        let (name, fingerprint) = (recipe.name.clone(), recipe.fingerprint.clone());
        let approve = RecipeRequest::Approve { name, fingerprint };
        assert!(self.listing_after(approve).await.recipes[0].approved);
    }

    fn draft(&self, values: &[&str]) -> BatchDraft {
        BatchDraft {
            name: "Tür ipuçları".to_owned(),
            project: self.project.display().to_string(),
            recipe: "ipucu".to_owned(),
            parameter: "dosya".to_owned(),
            values: values.iter().map(|value| (*value).to_owned()).collect(),
            rules: Vec::new(),
            refuses_unnamed: false,
            spending_limit_micro_usd: Some(1_000_000),
        }
    }

    async fn until(&self, holds: impl Fn(&Batch) -> bool) -> Batch {
        for _ in 0..600 {
            let listing = self.listing_after(RecipeRequest::Look).await;
            if holds(&listing.batches[0]) {
                return listing.batches[0].clone();
            }
            tokio::time::sleep(Duration::from_millis(30)).await;
        }
        let listing = self.listing_after(RecipeRequest::Look).await;
        panic!("it does not come: {:?}", listing.batches[0]);
    }

    fn worktree_of(&self, branch: &str) -> PathBuf {
        let listed = git(&self.project, &["worktree", "list", "--porcelain"]);
        let entry = listed
            .split("\n\n")
            .find(|entry| entry.ends_with(&format!("refs/heads/{branch}")))
            .expect("the branch has a worktree");
        PathBuf::from(
            entry
                .lines()
                .next()
                .unwrap()
                .trim_start_matches("worktree "),
        )
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn batch_does_its_tasks_in_one_worktree_and_takes_failed_ones_back() {
    let bench = bench("yol").await;
    let text = RECIPE.to_owned();
    bench.listing_after(RecipeRequest::Import { text }).await;
    let draft = bench.draft(&["bir.py", "kotu.py", "iki.py"]);
    let start = |draft: &BatchDraft| RecipeRequest::StartBatch {
        draft: draft.clone(),
    };
    assert_eq!(
        bench.refusal(start(&draft)).await,
        RecipeRefusal::NotApproved
    );
    bench.approve().await;
    bench.listing_after(start(&draft)).await;

    let batch = bench.until(|batch| batch.changes.is_some()).await;

    assert_eq!(batch.state, BatchState::Finished);
    let states: Vec<_> = batch
        .tasks
        .iter()
        .map(|task| (task.state, task.tries))
        .collect();
    assert_eq!(
        states,
        [
            (BatchTaskState::Done, 1),
            (BatchTaskState::Skipped, 3),
            (BatchTaskState::Done, 1),
        ]
    );
    assert_eq!(batch.spent_micro_usd, 50_000);

    let folder = bench.worktree_of(&batch.branch.expect("it has a branch"));
    assert_ne!(folder, bench.project);
    assert!(!folder.join("kotu.py").exists(), "it was taken back");
    let shared = fs::read_to_string(folder.join("ortak.txt")).unwrap();
    assert_eq!(
        shared, "bir.py\niki.py\n",
        "of each try that failed nothing stays"
    );
    let changes = batch.changes.unwrap();
    assert_eq!((changes.files, changes.lines), (3, 4));
    assert!(
        !bench.project.join("bir.py").exists(),
        "the project is as it was"
    );
}

#[tokio::test(flavor = "multi_thread")]
async fn batch_that_could_not_go_well_is_not_started() {
    let bench = bench("ret").await;
    let text = RECIPE.to_owned();
    bench.listing_after(RecipeRequest::Import { text }).await;
    bench.approve().await;
    let refused = async |change: &dyn Fn(&mut BatchDraft)| {
        let mut draft = bench.draft(&["a.py"]);
        change(&mut draft);
        bench.refusal(RecipeRequest::StartBatch { draft }).await
    };
    assert_eq!(
        refused(&|draft| draft.recipe = "yok".to_owned()).await,
        RecipeRefusal::NoSuchRecipe
    );
    assert_eq!(
        refused(&|draft| draft.parameter = "yok".to_owned()).await,
        RecipeRefusal::NoSuchParameter
    );
    assert_eq!(
        refused(&|draft| draft.values = vec!["  ".to_owned()]).await,
        RecipeRefusal::NoValues
    );
    assert_eq!(
        refused(&|draft| draft.project = "C:/yok/boyle".to_owned()).await,
        RecipeRefusal::NoRepository
    );
    assert_eq!(
        refused(&|draft| draft.spending_limit_micro_usd = Some(0)).await,
        RecipeRefusal::BadLimit
    );
    let listing = bench.listing_after(RecipeRequest::Look).await;
    assert!(listing.batches.is_empty());
}

#[tokio::test(flavor = "multi_thread")]
async fn agents_can_ask_for_none_of_it() {
    let bench = bench("rol").await;
    let request = RecipeRequest::Import {
        text: RECIPE.to_owned(),
    };
    let asked = bench
        .service
        .call(Role::Broker, Request::Recipes { request })
        .await;
    let refused = asked.expect_err("it is refused");
    assert_eq!(refused.code, ErrorCode::Forbidden);
}
