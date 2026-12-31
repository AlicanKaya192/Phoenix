//! The Phoenix core process.
//!
//! usage: phoenixd --data-dir <dir> [--origin <origin>]... [--vault-account <name>]
//!                 [--claude-dir <dir>] [--policy-file <file>]
//!        phoenixd usage --data-dir <dir> [--days <n>] [--claude-dir <dir>]
//!
//! `--policy-file` is for tests, which cannot write to the place of the
//! system the policy file is otherwise looked for at.
//!
//! The second form prints how many sessions were active in the last days
//! in Phoenix and in the CLI's own transcript folder, and exits.
//!
//! The first form prints one line of JSON with the port and the window's token, serves
//! until standard input closes, then stops every agent and exits. Tying
//! its life to standard input means it cannot outlive the window that
//! started it.

use phoenix_adapter_claude::{BrokerLink, ClaudeHistory, NewerModels, clear_pictures};
use phoenix_broker::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_core::{
    ClaudeLauncher, CodexLauncher, Core, GeminiLauncher, KeepAwake, Launchers, Library, OwnSkills,
    Recorder, SkillHub, cli_files_in, finish_restore, obsidian_list,
};
use phoenix_platform::{SleepInhibitor, policy_file};
use phoenix_store::{DatabaseKey, OsKeyVault, OsSecretVault, Store, load_or_create_key};
use phoenixd::{
    API_PORTS, AuditSources, CoreService, OtherPrograms, PhonePlace, Server, ThisBrowser,
    WEB_PAGE_PORTS, WEBHOOK_PORTS, Workspace, keep_checkpoints, making_programs, merge_memories,
    tell_finishes, tend_bridge, tend_github, tend_hooks, tend_later, tend_plugins, tend_routines,
    usage, watch_agents,
};
use serde_json::json;
use std::env;
use std::error::Error;
use std::fs::{File, TryLockError};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime};

const DATABASE_FILE: &str = "phoenix.db";
const LOCK_FILE: &str = "phoenix.lock";
/// How long the core before may take to be gone after a restart. The window
/// waits a little longer for the ready line.
const LEAVES_WITHIN: Duration = Duration::from_secs(10);
const CHECKPOINTS_FOLDER: &str = "checkpoints";
/// Holds the files of branches while the merge queue tries them.
const MERGE_TRIALS_FOLDER: &str = "merges";
/// Holds the commands and skills the user wrote over.
const LIBRARY_COPIES_FOLDER: &str = "library-copies";
const SKILLS_FOLDER: &str = "skills";
/// The files the user writes or takes in, one for each recipe.
const RECIPES_FOLDER: &str = "recipes";
/// Holds the files of the page for a browser; the desktop app puts them there.
const WEB_PAGE_FOLDER: &str = "web";
/// Holds Phoenix's copies of the plugins.
const PLUGINS_FOLDER: &str = "plugins";
/// Keeps the line for phones on the loopback interface while Phoenix is tried
/// with an emulated one; see [`PhonePlace::read`].
const PHONES_AT_VARIABLE: &str = "PHOENIX_PHONES_AT";
const SKILLS_ON_THE_WAY_FOLDER: &str = "skills-on-the-way";
const REMOVED_SKILLS_FOLDER: &str = "removed-skills";
const VAULT_SERVICE: &str = "Phoenix";
const USAGE_COMMAND: &str = "usage";
/// The period the stage gate measures.
const DEFAULT_USAGE_DAYS: u64 = 14;
/// Origins of the packaged window on Windows and on macOS and Linux.
const WINDOW_ORIGINS: &[&str] = &["http://tauri.localhost", "tauri://localhost"];

/// An agent may be told to read a picture again in the same piece of work.
const PICTURES_LAST: Duration = Duration::from_secs(10 * 60);

struct Options {
    data_dir: PathBuf,
    extra_origins: Vec<String>,
    vault_account: Option<String>,
    usage_days: u64,
    claude_projects_dir: Option<PathBuf>,
    policy_file: Option<PathBuf>,
}

impl Options {
    fn from_args(mut arguments: impl Iterator<Item = String>) -> Result<Self, String> {
        let mut options = Self {
            data_dir: PathBuf::new(),
            extra_origins: Vec::new(),
            vault_account: None,
            usage_days: DEFAULT_USAGE_DAYS,
            claude_projects_dir: None,
            policy_file: None,
        };
        while let Some(flag) = arguments.next() {
            let value = arguments
                .next()
                .ok_or_else(|| format!("{flag} needs a value"))?;
            match flag.as_str() {
                "--data-dir" => options.data_dir = PathBuf::from(value),
                "--origin" => options.extra_origins.push(value),
                "--vault-account" => options.vault_account = Some(value),
                "--days" => {
                    options.usage_days = value
                        .parse()
                        .map_err(|_| format!("--days needs a whole number, got {value}"))?;
                }
                "--claude-dir" => options.claude_projects_dir = Some(PathBuf::from(value)),
                "--policy-file" => options.policy_file = Some(PathBuf::from(value)),
                _ => return Err(format!("unknown option {flag}")),
            }
        }
        if options.data_dir.as_os_str().is_empty() {
            return Err("--data-dir is required".to_owned());
        }
        Ok(options)
    }
}

struct Awake(SleepInhibitor);

impl KeepAwake for Awake {
    fn set_active(&self, active: bool) {
        self.0.set_active(active);
    }
}

fn main() -> ExitCode {
    let runtime = tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .build()
        .expect("runtime starts");
    let mut arguments = env::args().skip(1).peekable();
    let outcome = if arguments.peek().map(String::as_str) == Some(USAGE_COMMAND) {
        print_usage(arguments.skip(1))
    } else {
        runtime.block_on(run(arguments))
    };
    match outcome {
        Ok(()) => ExitCode::SUCCESS,
        Err(failure) => {
            eprintln!("phoenixd: {failure}");
            ExitCode::FAILURE
        }
    }
}

fn open_store(options: &Options) -> Result<(Store, DatabaseKey), Box<dyn Error>> {
    std::fs::create_dir_all(&options.data_dir)?;
    let vault = match &options.vault_account {
        Some(account) => OsKeyVault::named(VAULT_SERVICE, account)?,
        None => OsKeyVault::for_application()?,
    };
    let key = load_or_create_key(&vault)?;
    let store = Store::open(&options.data_dir.join(DATABASE_FILE), &key)?;
    Ok((store, key))
}

/// Keeps every other core out for as long as the file is held: two with one
/// record would each write over what the other one knows.
fn hold_folder(data_dir: &Path, limit: Duration) -> Result<File, Box<dyn Error>> {
    const BETWEEN_TRIES: Duration = Duration::from_millis(100);
    std::fs::create_dir_all(data_dir)?;
    let file = File::options()
        .create(true)
        .truncate(false)
        .write(true)
        .open(data_dir.join(LOCK_FILE))?;
    let since = Instant::now();
    loop {
        match file.try_lock() {
            Ok(()) => return Ok(file),
            Err(TryLockError::WouldBlock) if since.elapsed() < limit => {
                std::thread::sleep(BETWEEN_TRIES);
            }
            Err(TryLockError::WouldBlock) => {
                return Err("another Phoenix still works in this data folder".into());
            }
            // Some drives know no locks, and Phoenix opened there before.
            Err(TryLockError::Error(_)) => return Ok(file),
        }
    }
}

/// The store to work with: the one a restore has prepared, if there is one.
fn open_newest_store(options: &Options) -> Result<(Store, DatabaseKey), Box<dyn Error>> {
    let (store, key) = open_store(options)?;
    // It takes the place of a file nobody has open.
    drop(store);
    match finish_restore(&options.data_dir.join(DATABASE_FILE), &key) {
        Ok(true) => eprintln!("phoenixd: the restored store is in place"),
        Ok(false) => {}
        Err(failure) => eprintln!("phoenixd: the restore was not finished: {failure}"),
    }
    open_store(options)
}

fn print_usage(arguments: impl Iterator<Item = String>) -> Result<(), Box<dyn Error>> {
    let options = Options::from_args(arguments)?;
    let (store, _) = open_store(&options)?;
    let sessions = store.sessions()?;
    let report = usage::report(
        &sessions,
        &claude_projects_dir(&options)?,
        options.usage_days,
        SystemTime::now(),
    )?;
    println!("{report}");
    Ok(())
}

/// Where the CLI keeps its transcripts: `--claude-dir`, or the CLI's own
/// default under the home folder.
fn claude_projects_dir(options: &Options) -> Result<PathBuf, String> {
    match &options.claude_projects_dir {
        Some(dir) => Ok(dir.clone()),
        None => Ok(home_dir()?.join(".claude").join("projects")),
    }
}

/// Codex can be told to keep everything in another folder.
fn other_programs() -> Result<OtherPrograms, String> {
    let home = home_dir()?;
    let codex = env::var_os("CODEX_HOME").map_or_else(|| home.join(".codex"), PathBuf::from);
    Ok(OtherPrograms::new(codex, home.join(".gemini")))
}

fn home_dir() -> Result<PathBuf, String> {
    ["USERPROFILE", "HOME"]
        .into_iter()
        .find_map(env::var_os)
        .map(PathBuf::from)
        .ok_or_else(|| "the home folder is not known; pass --claude-dir".to_owned())
}

fn phone_place() -> PhonePlace {
    env::var(PHONES_AT_VARIABLE)
        .ok()
        .and_then(|text| PhonePlace::read(&text))
        .unwrap_or_default()
}

/// Told to the user's own phones, and to nobody else.
fn computer_name() -> String {
    ["COMPUTERNAME", "HOSTNAME"]
        .into_iter()
        .find_map(|name| env::var(name).ok())
        .unwrap_or_else(|| "Phoenix".to_owned())
}

async fn run(arguments: impl Iterator<Item = String>) -> Result<(), Box<dyn Error>> {
    let options = Options::from_args(arguments)?;
    // Let go only with the process, after the last agent has stopped.
    let _folder = hold_folder(&options.data_dir, LEAVES_WITHIN)?;
    let (store, key) = open_newest_store(&options)?;
    let projects_dir = claude_projects_dir(&options)?;
    let claude_history = ClaudeHistory::new(projects_dir.clone());
    // Agents may never read or change Phoenix's own data, whatever the
    // settings say.
    let data_dir = std::path::absolute(&options.data_dir)?;

    let policy = match &options.policy_file {
        Some(file) => Some(std::path::absolute(file)?),
        None => policy_file(),
    };

    let workspace = Arc::new(Workspace::new(data_dir.join(CHECKPOINTS_FOLDER)));

    let origins = WINDOW_ORIGINS
        .iter()
        .map(|origin| (*origin).to_owned())
        .chain(options.extra_origins);
    let server = Server::bind(origins.collect()).await?;
    let address = server.local_addr()?;
    let helper = format!("phoenix-broker{}", env::consts::EXE_SUFFIX);
    let broker = BrokerLink {
        program: env::current_exe()?.with_file_name(helper),
        environment: vec![
            (ADDRESS_VARIABLE.to_owned(), address.to_string()),
            (
                TOKEN_VARIABLE.to_owned(),
                server.gate().broker_token().to_owned(),
            ),
        ],
    };
    let skills = OwnSkills::new(
        data_dir.join(SKILLS_FOLDER),
        data_dir.join(REMOVED_SKILLS_FOLDER),
        home_dir().ok(),
    );
    let skills = Arc::new(
        skills.with_programs(|| making_programs(|name| env::var_os(name).map(PathBuf::from))),
    );
    let skill_hub = Arc::new(SkillHub::new(data_dir.join(SKILLS_ON_THE_WAY_FOLDER)));
    let claude = ClaudeLauncher {
        broker: broker.clone(),
        model: None,
        load_user_settings: true,
        instructions_folder: data_dir.join("instructions"),
        history: claude_history.clone(),
        newer: NewerModels::default(),
    };
    // So that the first session need not wait for it.
    let learner = claude.clone();
    tokio::spawn(async move { learner.learn_newer_models().await });
    let core = Arc::new(
        Core::new(
            Launchers {
                claude,
                // Codex asks for every approval under its strictest policy.
                codex: CodexLauncher {
                    program: None,
                    broker: broker.clone(),
                },
                gemini: GeminiLauncher {
                    cli: None,
                    policy_folder: data_dir.join("gemini"),
                    broker,
                },
            },
            Recorder::new(store),
            Awake(SleepInhibitor::start()),
        )
        .protecting(vec![data_dir.clone()])
        .with_skills(Arc::clone(&skills))
        .with_skill_hub(Arc::clone(&skill_hub))
        .with_recipes(data_dir.join(RECIPES_FOLDER))
        .with_plugins(data_dir.join(PLUGINS_FOLDER))
        .browsing_with(Arc::new(ThisBrowser::find()))
        .held_to_policy(policy)
        .keeping_values_in(OsSecretVault::new(VAULT_SERVICE))
        // Read only when the user asks to import from them.
        .importing_from(
            home_dir()
                .map(|home| cli_files_in(&home))
                .unwrap_or_default(),
        ),
    );
    // Without it the window hears that the queue cannot run; all else works.
    if let Err(failure) = core.merges().trying_in(&data_dir.join(MERGE_TRIALS_FOLDER)) {
        eprintln!("phoenixd: no place to try merges in: {failure}");
    }
    // Told before anybody listens; a record that cannot take it still opens.
    if let Err(failure) = core.close_left_open() {
        eprintln!("sessions left open could not be closed: {failure}");
    }
    let ready = json!({ "port": address.port(), "client_token": server.gate().client_token() });
    println!("{ready}");

    tokio::spawn(keep_checkpoints(
        Arc::clone(&core),
        Arc::clone(&workspace),
        core.subscribe(),
    ));
    tokio::spawn(tell_finishes(Arc::clone(&core), core.subscribe()));
    tokio::spawn(watch_agents(Arc::clone(&core), core.subscribe()));
    tokio::spawn(merge_memories(Arc::clone(&core)));
    tokio::spawn(tend_pictures(projects_dir));
    let routines = tokio::spawn(tend_routines(
        Arc::clone(&core),
        Arc::clone(&workspace),
        core.subscribe(),
    ));
    let later = tokio::spawn(tend_later(Arc::clone(&core)));
    tokio::spawn(tend_github(Arc::clone(&core)));
    let hooks = tokio::spawn(tend_hooks(Arc::clone(&core), core.subscribe()));
    tokio::spawn(tend_bridge(Arc::clone(&core), core.subscribe()));
    let plugins = tokio::spawn(tend_plugins(Arc::clone(&core), core.subscribe()));
    let tending = Arc::clone(&core);
    tokio::spawn(async move { tending.tend_threads().await });
    let program = env::current_exe()?;
    let program_folder = program.parent().unwrap_or(&program).to_owned();
    let backups = core.backups(data_dir.join(DATABASE_FILE), key);
    let service = Arc::new(
        CoreService::new(Arc::clone(&core), claude_history, workspace)
            .with_other_programs(other_programs()?)
            .auditing(AuditSources {
                address,
                database: data_dir.join(DATABASE_FILE),
            })
            .with_library(
                Library::new(home_dir().ok(), data_dir.join(LIBRARY_COPIES_FOLDER))
                    .with_own(skills)
                    .with_hub(skill_hub),
            )
            .with_obsidian(obsidian_list())
            .keeping_notes_out_of(program_folder)
            .with_backups(backups)
            .with_web_page(WEB_PAGE_PORTS, data_dir.join(WEB_PAGE_FOLDER))
            .with_local_api(API_PORTS)
            .await
            .with_webhook(WEBHOOK_PORTS)
            .await
            .with_phones(phone_place(), computer_name())
            .await,
    );
    service.open_web_page().await;
    let serving = tokio::spawn(server.run(Arc::clone(&service)));
    tokio::task::spawn_blocking(wait_for_stdin_to_close).await?;
    serving.abort();
    service.hang_up_on_phones().await;
    // First: a run that ends with Phoenix was not stopped by the user.
    routines.abort();
    later.abort();
    hooks.abort();
    plugins.abort();
    core.merges().close().await;
    core.stop_all_sessions().await;
    Ok(())
}

/// Clears away the pictures of windows that agents have looked at.
async fn tend_pictures(projects_dir: PathBuf) {
    loop {
        let projects_dir = projects_dir.clone();
        // What fails now is tried again the next time.
        let _ =
            tokio::task::spawn_blocking(move || clear_pictures(&projects_dir, PICTURES_LAST)).await;
        tokio::time::sleep(PICTURES_LAST).await;
    }
}

fn wait_for_stdin_to_close() {
    let mut sink = [0u8; 256];
    let mut input = std::io::stdin().lock();
    while matches!(input.read(&mut sink), Ok(read) if read > 0) {}
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn folder_is_held_by_one_core_and_free_once_that_is_gone() {
        let root = env::temp_dir();
        let folder = phoenix_testkit::fresh_dir(&root.to_string_lossy(), "phoenixd-lock");
        let first = hold_folder(&folder.join("veri"), Duration::ZERO).expect("nobody has it");

        let refused = hold_folder(&folder.join("veri"), Duration::ZERO);
        let why = refused.map(|_| ()).expect_err("it is held").to_string();
        assert!(why.contains("another Phoenix"), "{why}");

        let waiting = {
            let folder = folder.join("veri");
            std::thread::spawn(move || hold_folder(&folder, LEAVES_WITHIN).is_ok())
        };
        std::thread::sleep(Duration::from_millis(150));
        drop(first);
        assert!(waiting.join().expect("it does not panic"));
    }
}
