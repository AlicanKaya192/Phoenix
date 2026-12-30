//! Copies of the backups in a repository on the network, where the user
//! wants them. Only what is encrypted ever goes there.

use super::{Backups, opened, place};
use crate::recorder::now_ms;
use crate::session::lock;
use phoenix_git::{FileToSend, GitError, send_file};
use phoenix_protocol::{
    BackupRemote, BackupRemoteProblem, BackupSendProblem, BackupSending, BackupSettings,
};
use phoenix_store::{StoreError, StoreReader};
use std::path::Path;

/// Below it each backup has a branch, so none ever replaces another.
const BRANCHES: &str = "phoenix-backup";
const MESSAGE: &str = "Phoenix backup";
/// Where a backup is made ready, beside the store.
const SCRATCH: &str = "backup-sending";

impl Backups {
    /// Whether backups may go to the repository at `address`, or why it is
    /// not taken.
    pub fn set_remote(
        &self,
        address: Option<&str>,
        on: bool,
    ) -> Result<Option<BackupRemoteProblem>, StoreError> {
        let address = address.map(str::trim).filter(|address| !address.is_empty());
        if let Some(problem) = address.and_then(|address| protocol_of(address).err()) {
            return Ok(Some(problem));
        }
        let _alone = lock(&self.working);
        let settings = self.settings();
        let is_the_same = settings.remote.address.as_deref() == address;
        self.save(&BackupSettings {
            remote: BackupRemote {
                on: on && address.is_some(),
                sent_at_ms: settings.remote.sent_at_ms.filter(|_| is_the_same),
                address: address.map(str::to_owned),
            },
            ..settings
        })?;
        Ok(None)
    }

    /// Sends one of the listed backups to that repository.
    pub fn send(&self, file: &str) -> Result<BackupSending, StoreError> {
        let refused = |problem| Ok(BackupSending::Refused { problem });
        let _alone = lock(&self.working);
        let settings = self.settings();
        let address = settings.remote.address.clone();
        let Some(address) = address.filter(|_| settings.remote.on) else {
            return refused(BackupSendProblem::Off);
        };
        let Ok(protocol) = protocol_of(&address) else {
            return refused(BackupSendProblem::Off);
        };
        let folder = settings.folder.as_deref().map(Path::new);
        let path = folder.map(|folder| (folder, folder.join(file)));
        // A name from the list, never a way to another place.
        let path = path.filter(|(folder, path)| {
            place::backups_in(folder).is_ok_and(|found| found.contains(path))
        });
        let Some((_, path)) = path else {
            return refused(BackupSendProblem::Gone);
        };
        // One made with another computer's key is encrypted all the same, but
        // what it is cannot be told from a damaged one.
        let Ok(reader) = opened(&path, &self.key) else {
            return refused(BackupSendProblem::Gone);
        };
        if !reader.is_encrypted() {
            return refused(BackupSendProblem::Unencrypted);
        }
        let made_at_ms = made_at(&reader);
        drop(reader);
        let stem = path.file_stem().unwrap_or_default().to_string_lossy();
        let branch = format!("{BRANCHES}/{stem}");
        let sent = FileToSend {
            file: &path,
            name: file,
            branch: &branch,
            message: MESSAGE,
            at: made_at_ms / 1000,
        };
        let beside = self.database.parent().unwrap_or(&self.database);
        let scratch = beside.join(format!("{SCRATCH}-{}", now_ms()));
        match send_file(&address, protocol, sent, &scratch) {
            Ok(()) => {
                self.save(&BackupSettings {
                    remote: BackupRemote {
                        sent_at_ms: Some(now_ms()),
                        ..settings.remote.clone()
                    },
                    ..settings
                })?;
                Ok(BackupSending::Sent { branch })
            }
            Err(GitError::NotRun(failure)) => {
                eprintln!("phoenixd: a backup was not sent: {failure}");
                refused(BackupSendProblem::NoGit)
            }
            Err(failure) => {
                eprintln!("phoenixd: a backup was not sent: {failure}");
                refused(BackupSendProblem::NotTaken)
            }
        }
    }
}

fn made_at(reader: &StoreReader) -> u64 {
    let about = reader.about().ok().flatten();
    about.map_or(0, |about| about.made_at_ms)
}

/// The one protocol git may speak to `address`: `https://`, or SSH in either
/// of its spellings. A name or a password for `https` would stand in Phoenix's
/// settings and on the page; git asks for those by itself.
fn protocol_of(address: &str) -> Result<&'static str, BackupRemoteProblem> {
    let not_one = Err(BackupRemoteProblem::NotAnAddress);
    if address.contains(|char: char| char.is_whitespace() || char.is_control()) {
        return not_one;
    }
    let (protocol, place, path) = if let Some(rest) = address.strip_prefix("https://") {
        let Some((place, path)) = rest.split_once('/') else {
            return not_one;
        };
        if place.contains('@') {
            return Err(BackupRemoteProblem::HoldsSignIn);
        }
        ("https", place, path)
    } else if let Some(rest) = address.strip_prefix("ssh://") {
        let Some((place, path)) = rest.split_once('/') else {
            return not_one;
        };
        let (user, place) = place.rsplit_once('@').unwrap_or(("git", place));
        if user.contains(':') {
            return Err(BackupRemoteProblem::HoldsSignIn);
        }
        if !is_plain(user) {
            return not_one;
        }
        ("ssh", place, path)
    } else {
        // As in `git@example.org:me/backups.git`.
        let Some((place, path)) = address.split_once(':') else {
            return not_one;
        };
        let Some((user, place)) = place.split_once('@') else {
            return not_one;
        };
        if !is_plain(user) || place.contains(':') {
            return not_one;
        }
        ("ssh", place, path)
    };
    let host = place.split_once(':').map_or(place, |(host, _)| host);
    let has_path = !path.trim_matches('/').is_empty() && !path.starts_with('-');
    if is_plain(host) && has_path {
        Ok(protocol)
    } else {
        not_one
    }
}

/// What a name of a computer or a user is written with. One that begins with
/// a dash could be taken for an option of a program.
fn is_plain(name: &str) -> bool {
    !name.is_empty()
        && !name.starts_with('-')
        && name
            .chars()
            .all(|char| char.is_ascii_alphanumeric() || matches!(char, '.' | '-' | '_'))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn repositories_are_reached_by_https_or_ssh() {
        for (address, protocol) in [
            ("https://github.com/ben/yedek.git", "https"),
            ("https://git.example.org:8443/ben/yedek", "https"),
            ("ssh://git@example.org/ben/yedek.git", "ssh"),
            ("ssh://git@example.org:2222/ben/yedek.git", "ssh"),
            ("git@github.com:ben/yedek.git", "ssh"),
        ] {
            assert_eq!(protocol_of(address), Ok(protocol), "{address}");
        }
    }

    #[test]
    fn anything_else_is_not_taken() {
        for address in [
            "",
            "yedek",
            "http://example.org/ben/yedek.git",
            "https://github.com",
            "https://github.com/",
            "file:///C:/yedek",
            "C:/yedek",
            "C:\\yedek",
            "ext::sh -c calc",
            "--upload-pack=calc",
            "git@-oProxyCommand=calc:ben/yedek",
            "ssh://-oProxyCommand=calc/ben",
            "ssh://git@/ben",
            "git@example.org:",
        ] {
            assert_eq!(
                protocol_of(address),
                Err(BackupRemoteProblem::NotAnAddress),
                "{address}"
            );
        }
    }

    #[test]
    fn address_with_a_sign_in_is_not_kept() {
        for address in [
            "https://ben:sifre@github.com/ben/yedek.git",
            "https://ben@github.com/ben/yedek.git",
            "ssh://ben:sifre@example.org/yedek.git",
        ] {
            assert_eq!(
                protocol_of(address),
                Err(BackupRemoteProblem::HoldsSignIn),
                "{address}"
            );
        }
    }
}
