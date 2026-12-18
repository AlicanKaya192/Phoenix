//! The Phoenix core process.
//!
//! usage: phoenixd --data-dir <dir> [--origin <origin>]... [--vault-account <name>]
//!
//! Prints one line of JSON with the port and the window's token, serves
//! until standard input closes, then stops every agent and exits. Tying
//! its life to standard input means it cannot outlive the window that
//! started it.

use phoenix_adapter_claude::BrokerLink;
use phoenix_broker::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_core::{ClaudeLauncher, Core, KeepAwake, Recorder};
use phoenix_platform::SleepInhibitor;
use phoenix_store::{OsKeyVault, Store, load_or_create_key};
use phoenixd::{CoreService, Server};
use serde_json::json;
use std::env;
use std::error::Error;
use std::io::Read;
use std::path::PathBuf;
use std::process::ExitCode;
use std::sync::Arc;

const DATABASE_FILE: &str = "phoenix.db";
const VAULT_SERVICE: &str = "Phoenix";
/// Origins of the packaged window on Windows and on macOS and Linux.
const WINDOW_ORIGINS: &[&str] = &["http://tauri.localhost", "tauri://localhost"];

struct Options {
    data_dir: PathBuf,
    extra_origins: Vec<String>,
    vault_account: Option<String>,
}

impl Options {
    fn from_args() -> Result<Self, String> {
        let mut options = Self {
            data_dir: PathBuf::new(),
            extra_origins: Vec::new(),
            vault_account: None,
        };
        let mut arguments = env::args().skip(1);
        while let Some(flag) = arguments.next() {
            let value = arguments
                .next()
                .ok_or_else(|| format!("{flag} needs a value"))?;
            match flag.as_str() {
                "--data-dir" => options.data_dir = PathBuf::from(value),
                "--origin" => options.extra_origins.push(value),
                "--vault-account" => options.vault_account = Some(value),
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
    match runtime.block_on(run()) {
        Ok(()) => ExitCode::SUCCESS,
        Err(failure) => {
            eprintln!("phoenixd: {failure}");
            ExitCode::FAILURE
        }
    }
}

async fn run() -> Result<(), Box<dyn Error>> {
    let options = Options::from_args()?;
    std::fs::create_dir_all(&options.data_dir)?;
    let vault = match &options.vault_account {
        Some(account) => OsKeyVault::named(VAULT_SERVICE, account)?,
        None => OsKeyVault::for_application()?,
    };
    let key = load_or_create_key(&vault)?;
    let store = Store::open(&options.data_dir.join(DATABASE_FILE), &key)?;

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
    let core = Arc::new(Core::new(
        ClaudeLauncher {
            broker,
            model: None,
            load_user_settings: true,
        },
        Recorder::new(store),
        Awake(SleepInhibitor::start()),
    ));
    let ready = json!({ "port": address.port(), "client_token": server.gate().client_token() });
    println!("{ready}");

    let service = Arc::new(CoreService::new(Arc::clone(&core)));
    let serving = tokio::spawn(server.run(service));
    tokio::task::spawn_blocking(wait_for_stdin_to_close).await?;
    serving.abort();
    core.stop_all_sessions().await;
    Ok(())
}

fn wait_for_stdin_to_close() {
    let mut sink = [0u8; 256];
    let mut input = std::io::stdin().lock();
    while matches!(input.read(&mut sink), Ok(read) if read > 0) {}
}
