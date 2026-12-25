//! How skills are fetched from GitHub: with the computer's own `curl` and
//! `git`, over HTTPS alone. No key, name or setting of the user goes along.

use phoenix_git::{RemoteFiles, remote_files};
use phoenix_platform::curl;
use std::fs;
use std::io::Write;
use std::path::Path;
use std::process::Stdio;

const LONGEST_ANSWER: u64 = 8 * 1024 * 1024;
const SECONDS_FOR_ONE: &str = "15";
const SECONDS_FOR_MANY: &str = "30";
/// Files fetched at once.
const SIDE_BY_SIDE: &str = "12";

pub(super) struct Reply {
    pub status: u16,
    pub body: Vec<u8>,
}

/// The network, so that a test can stand in for it.
pub(super) trait Web: Send + Sync {
    /// `None` when nothing answered.
    fn ask(&self, address: &str) -> Option<Reply>;
    /// Whole files, each `None` when it did not come or is over `limit`.
    fn fetch(&self, addresses: &[String], limit: u64, scratch: &Path) -> Vec<Option<Vec<u8>>>;
    fn files_of(&self, repository: &str, scratch: &Path) -> Option<RemoteFiles>;
}

pub(super) struct GitHub;

impl Web for GitHub {
    fn ask(&self, address: &str) -> Option<Reply> {
        let output = curl()?
            .args(["--max-time", SECONDS_FOR_ONE])
            .args(["--max-filesize", &LONGEST_ANSWER.to_string()])
            .args(["--write-out", "\n%{http_code}"])
            .args(["--", address])
            .stdin(Stdio::null())
            .output()
            .ok()
            .filter(|output| output.status.success())?;
        let at = output.stdout.iter().rposition(|byte| *byte == b'\n')?;
        Some(Reply {
            status: std::str::from_utf8(&output.stdout[at + 1..])
                .ok()?
                .parse()
                .ok()?,
            body: output.stdout[..at].to_vec(),
        })
    }

    fn fetch(&self, addresses: &[String], limit: u64, scratch: &Path) -> Vec<Option<Vec<u8>>> {
        if addresses.is_empty() || fs::create_dir_all(scratch).is_err() {
            return vec![None; addresses.len()];
        }
        let place = |at: usize| scratch.join(at.to_string());
        let asked: String = addresses
            .iter()
            .enumerate()
            .map(|(at, address)| {
                let file = place(at).to_string_lossy().replace('\\', "/");
                format!("url = \"{address}\"\noutput = \"{file}\"\n")
            })
            .collect();
        // Those that did come count, whatever became of the others.
        let _ = run_with(asked.as_bytes(), limit);
        let files = (0..addresses.len())
            .map(|at| {
                fs::read(place(at))
                    .ok()
                    .filter(|content| content.len() as u64 <= limit)
            })
            .collect();
        // Made by this call alone.
        let _ = fs::remove_dir_all(scratch);
        files
    }

    fn files_of(&self, repository: &str, scratch: &Path) -> Option<RemoteFiles> {
        let address = format!("https://github.com/{repository}.git");
        remote_files(&address, "https", scratch).ok()
    }
}

/// The list goes in by the input, where its length does not matter.
fn run_with(list: &[u8], limit: u64) -> Option<()> {
    let mut child = curl()?
        .args(["--fail", "--parallel", "--parallel-max", SIDE_BY_SIDE])
        .args(["--max-time", SECONDS_FOR_MANY])
        .args(["--max-filesize", &limit.to_string()])
        .args(["--config", "-"])
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .ok()?;
    let sent = child
        .stdin
        .take()
        .map(|mut input| input.write_all(list).is_ok());
    child.wait().ok()?;
    sent?.then_some(())
}
