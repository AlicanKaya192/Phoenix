//! Newer versions of Phoenix: looking for one, fetching it and handing over to
//! its installer. Nothing is fetched or installed until the user says so, and
//! what was not signed with a key of Phoenix's is never run.

use crate::core_process::CoreLink;
use base64::Engine;
use base64::prelude::BASE64_STANDARD;
use serde::Serialize;
use std::mem;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant};
use tauri::ipc::Channel;
use tauri::{AppHandle, State};
use tauri_plugin_updater::{Error, Update, UpdaterExt};

/// Every package of a release lies below this address.
const PACKAGES: &str = "https://github.com/AlicanKaya192/Phoenix/releases/download/";
/// Signs instead of the key in `tauri.conf.json` when that one is lost or
/// known to others.
const RESERVE_KEY: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IENENTY5RERENERBMzgzOEMKUldTTWc2Tk4zWjFXeldqZkFvR1BPU2cwT2RDa2h1QVF2cWlOWHVvblJTTzFTU0gxRzR6WW9tVE8K";
/// Another place to look, for trying an update out. Read by development
/// builds only; the signature is asked for there as well.
const TRIED_ADDRESS_VARIABLE: &str = "PHOENIX_UPDATE_ADDRESS";
const LOOKING_TIMEOUT: Duration = Duration::from_secs(15);
/// How long the core may take to stop its agents before the installer runs.
const CORE_TIMEOUT: Duration = Duration::from_secs(30);
/// How often the page is told how far the package is.
const TELLING_PAUSE: Duration = Duration::from_millis(150);

#[derive(Default)]
pub struct Updates {
    found: Mutex<Option<Update>>,
    /// Fetched and proven to be Phoenix's own.
    package: Mutex<Option<Vec<u8>>>,
    stop: Mutex<Option<Box<dyn Fn() + Send>>>,
}

#[derive(Serialize)]
pub struct Found {
    version: String,
    notes: Option<String>,
}

/// How much of the package has come.
#[derive(Clone, Copy, Serialize)]
pub struct Come {
    bytes: usize,
    of: Option<u64>,
}

/// Why nothing came of it, by a name the page has words for.
#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Trouble {
    /// No answer, or none that names a version.
    Unreachable,
    /// The address or the signature is not Phoenix's.
    NotOurs,
    Stopped,
    /// The agents did not stop in time; the version that runs is untouched.
    CoreBusy,
    NotInstalled,
}

impl From<Error> for Trouble {
    fn from(error: Error) -> Self {
        match error {
            Error::Minisign(_)
            | Error::Base64(_)
            | Error::SignatureUtf8(_)
            | Error::MissingSignedVersion
            | Error::SignedVersionMismatch { .. } => Self::NotOurs,
            _ => Self::Unreachable,
        }
    }
}

/// Asks whether there is a newer version; nothing but the question leaves the
/// computer.
#[tauri::command]
pub async fn look_for_update(
    app: AppHandle,
    updates: State<'_, Updates>,
) -> Result<Option<Found>, Trouble> {
    let tried = cfg!(debug_assertions)
        .then(|| std::env::var(TRIED_ADDRESS_VARIABLE).ok())
        .flatten()
        .and_then(|address| address.parse::<tauri::Url>().ok());
    let packages = tried.as_ref().map_or(PACKAGES.to_owned(), origin);
    let builder = || {
        let builder = app.updater_builder().timeout(LOOKING_TIMEOUT);
        match &tried {
            Some(address) => builder.endpoints(vec![address.clone()]),
            None => Ok(builder),
        }
    };
    let Some(mut update) = newer(builder()?.build()?.check().await)? else {
        *lock(&updates.found) = None;
        return Ok(None);
    };
    if key_of(&update.signature).is_some_and(|key| Some(key) == key_of(RESERVE_KEY)) {
        let reserve = builder()?.pubkey(RESERVE_KEY).build()?;
        let Some(signed) = reserve.restore_update(update.raw_json)? else {
            return Ok(None);
        };
        update = signed;
    }
    if !update.download_url.as_str().starts_with(&packages) {
        return Err(Trouble::NotOurs);
    }
    // A large package takes longer than the question for it.
    update.timeout = None;
    let found = Found {
        version: update.version.clone(),
        notes: update.body.clone(),
    };
    *lock(&updates.found) = Some(update);
    *lock(&updates.package) = None;
    Ok(Some(found))
}

/// An address that answers without a release has none to offer; that is no lost
/// connection, and the version that runs is the newest one.
fn newer<T>(checked: Result<Option<T>, Error>) -> Result<Option<T>, Trouble> {
    match checked {
        Err(Error::ReleaseNotFound) => Ok(None),
        checked => Ok(checked?),
    }
}

/// Fetches the version that was found and keeps it once its signature holds.
#[tauri::command]
pub async fn fetch_update(updates: State<'_, Updates>, tell: Channel<Come>) -> Result<(), Trouble> {
    let update = lock(&updates.found).clone().ok_or(Trouble::Unreachable)?;
    let task = tauri::async_runtime::spawn(async move {
        let mut bytes = 0;
        let mut told = None::<Instant>;
        update
            .download(
                |more, of| {
                    bytes += more;
                    if told.is_none_or(|last| last.elapsed() >= TELLING_PAUSE) {
                        told = Some(Instant::now());
                        // The page may have been drawn anew; the package comes all the same.
                        let _ = tell.send(Come { bytes, of });
                    }
                },
                || {},
            )
            .await
    });
    let running = task.inner().abort_handle();
    *lock(&updates.stop) = Some(Box::new(move || running.abort()));
    let fetched = task.await;
    *lock(&updates.stop) = None;
    // The task ends without a result only when it was told to.
    let package = fetched.map_err(|_| Trouble::Stopped)??;
    *lock(&updates.package) = Some(package);
    Ok(())
}

/// Ends the fetching. What has come lies in memory only and goes with it.
#[tauri::command]
pub fn stop_fetching_update(updates: State<'_, Updates>) {
    if let Some(stop) = lock(&updates.stop).as_ref() {
        stop();
    }
}

/// Lets the core finish, then hands over to the installer, which opens the
/// new version. The installer needs the core's file to be free.
#[tauri::command]
pub async fn install_update(
    app: AppHandle,
    updates: State<'_, Updates>,
    link: State<'_, Arc<CoreLink>>,
) -> Result<(), Trouble> {
    let update = lock(&updates.found).clone();
    let (Some(update), Some(package)) = (update, mem::take(&mut *lock(&updates.package))) else {
        return Err(Trouble::Unreachable);
    };
    let link = Arc::clone(&link);
    let (package, installed) = tauri::async_runtime::spawn_blocking(move || {
        if !link.close(CORE_TIMEOUT) {
            return (Some(package), Err(Trouble::CoreBusy));
        }
        // On Windows this ends the app once the installer runs.
        let installed = update.install(&package).map_err(|_| Trouble::NotInstalled);
        (None, installed)
    })
    .await
    .map_err(|_| Trouble::NotInstalled)?;
    if installed == Err(Trouble::CoreBusy) {
        *lock(&updates.package) = package;
        return installed;
    }
    // Also after a failure: without its core the window can do nothing more.
    app.request_restart();
    installed
}

/// The first part of an address, with the slash everything else comes after.
fn origin(address: &tauri::Url) -> String {
    format!("{}/", address.origin().ascii_serialization())
}

/// The number of the key that something was signed with, or that a public key
/// has. Both are a comment and a line that begins with two letters and it.
fn key_of(encoded: &str) -> Option<[u8; 8]> {
    let text = String::from_utf8(BASE64_STANDARD.decode(encoded).ok()?).ok()?;
    let line = BASE64_STANDARD.decode(text.lines().nth(1)?.trim()).ok()?;
    line.get(2..10)?.try_into().ok()
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn configured_key() -> String {
        let config: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        config["plugins"]["updater"]["pubkey"]
            .as_str()
            .unwrap()
            .to_owned()
    }

    #[test]
    fn the_two_keys_are_told_apart() {
        let key = key_of(&configured_key());
        assert!(key.is_some());
        assert!(key_of(RESERVE_KEY).is_some());
        assert_ne!(key, key_of(RESERVE_KEY));
    }

    #[test]
    fn a_signature_that_is_none_has_no_key() {
        assert_eq!(key_of(""), None);
        assert_eq!(key_of("not base64"), None);
        assert_eq!(key_of(&BASE64_STANDARD.encode("one line")), None);
        assert_eq!(key_of(&BASE64_STANDARD.encode("two\nRWQ=")), None);
    }

    /// Without it an old version with its own true signature could be given
    /// out as a new one.
    #[test]
    fn the_version_has_to_be_signed_too() {
        let config: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        let updater = &config["plugins"]["updater"];
        assert_eq!(updater["requireSignedVersion"], true);
        assert!(updater.get("dangerousInsecureTransportProtocol").is_none());
        let address = updater["endpoints"][0].as_str().unwrap();
        assert!(address.starts_with("https://github.com/AlicanKaya192/Phoenix/releases/"));
    }

    #[test]
    fn a_wrong_signature_is_not_taken_for_a_lost_connection() {
        assert_eq!(Trouble::from(Error::MissingSignedVersion), Trouble::NotOurs);
        let lost = newer::<()>(Err(Error::Network("no answer".to_owned())));
        assert_eq!(lost, Err(Trouble::Unreachable));
    }

    #[test]
    fn nothing_published_means_that_the_newest_runs() {
        assert_eq!(newer::<()>(Err(Error::ReleaseNotFound)), Ok(None));
        assert_eq!(newer(Ok(Some(1))), Ok(Some(1)));
    }
}
