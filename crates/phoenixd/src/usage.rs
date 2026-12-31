//! How much of the user's Claude work went through Phoenix in a period.
//!
//! Phoenix's side comes from its own event store. Claude's side is counted
//! from the transcript files the CLI keeps, by name and modification time
//! only; the files are never opened.

use phoenix_protocol::SessionSummary;
use std::fmt;
use std::fs;
use std::io;
use std::path::Path;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

const TRANSCRIPT_EXTENSION: &str = "jsonl";
const SECONDS_PER_DAY: u64 = 24 * 60 * 60;
const PERCENT: f64 = 100.0;

/// Sessions that were active in the period, on both sides.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct UsageReport {
    pub days: u64,
    pub phoenix_sessions: usize,
    /// Transcript files of the CLI, which include the sessions Phoenix
    /// itself started.
    pub claude_transcripts: usize,
}

impl UsageReport {
    /// Phoenix's share in percent; `None` when the CLI was not used at all.
    pub fn share_percent(&self) -> Option<f64> {
        (self.claude_transcripts > 0)
            .then(|| self.phoenix_sessions as f64 * PERCENT / self.claude_transcripts as f64)
    }
}

impl fmt::Display for UsageReport {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        writeln!(formatter, "period: last {} days", self.days)?;
        writeln!(formatter, "phoenix sessions: {}", self.phoenix_sessions)?;
        writeln!(formatter, "claude transcripts: {}", self.claude_transcripts)?;
        match self.share_percent() {
            Some(share) => write!(formatter, "share: {share:.1}%"),
            None => write!(formatter, "share: no claude sessions in the period"),
        }
    }
}

/// Counts what was active in the `days` before `now`.
pub fn report(
    sessions: &[SessionSummary],
    claude_projects_dir: &Path,
    days: u64,
    now: SystemTime,
) -> io::Result<UsageReport> {
    let since = now - Duration::from_secs(days * SECONDS_PER_DAY);
    let since_ms = since
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX))
        .unwrap_or(0);
    Ok(UsageReport {
        days,
        phoenix_sessions: sessions
            .iter()
            .filter(|session| session.last_event_at_ms >= since_ms)
            .count(),
        claude_transcripts: count_transcripts(claude_projects_dir, since)?,
    })
}

/// Transcript files directly inside each project folder that changed at or
/// after `since`. A folder that does not exist counts as empty: the CLI
/// may never have been used.
fn count_transcripts(projects_dir: &Path, since: SystemTime) -> io::Result<usize> {
    let projects = match fs::read_dir(projects_dir) {
        Ok(projects) => projects,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(0),
        Err(error) => return Err(error),
    };
    let mut count = 0;
    for project in projects {
        let project = project?;
        if !project.file_type()?.is_dir() {
            continue;
        }
        for transcript in fs::read_dir(project.path())? {
            let transcript = transcript?;
            let is_transcript = transcript
                .path()
                .extension()
                .is_some_and(|extension| extension == TRANSCRIPT_EXTENSION);
            if is_transcript && transcript.metadata()?.modified()? >= since {
                count += 1;
            }
        }
    }
    Ok(count)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs::File;
    use std::path::PathBuf;

    const DAY: Duration = Duration::from_secs(SECONDS_PER_DAY);

    fn now() -> SystemTime {
        UNIX_EPOCH + Duration::from_secs(1_800_000_000)
    }

    fn projects_dir(name: &str) -> PathBuf {
        let root = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../target/test-data/phoenixd"
        );
        phoenix_testkit::fresh_dir(root, name)
    }

    /// Creates an empty file last modified `age` before [`now`].
    fn transcript(dir: &Path, project: &str, name: &str, age: Duration) {
        let project_dir = dir.join(project);
        fs::create_dir_all(&project_dir).expect("project directory is created");
        let file = File::create(project_dir.join(name)).expect("file is created");
        file.set_modified(now() - age).expect("time is set");
    }

    fn session(last_event_age: Duration) -> SessionSummary {
        let last = (now() - last_event_age)
            .duration_since(UNIX_EPOCH)
            .expect("after the epoch");
        SessionSummary {
            session_id: "s".to_owned(),
            title: String::new(),
            cwd: String::new(),
            agent: None,
            started_at_ms: 0,
            last_event_at_ms: u64::try_from(last.as_millis()).expect("fits"),
            running: false,
            removed: false,
            by_phone: false,
            brought_from: None,
            pinned: false,
            symbol: None,
            unread: false,
            group: None,
            forked_from: None,
            under: None,
            beside_session: None,
            thread_of: None,
            routine: None,
            spoken: false,
            scratch: false,
        }
    }

    #[test]
    fn only_what_was_active_in_the_period_is_counted() {
        let dir = projects_dir("period");
        transcript(&dir, "proje-a", "bir.jsonl", DAY);
        transcript(&dir, "proje-a", "iki.jsonl", 13 * DAY);
        transcript(&dir, "proje-b", "eski.jsonl", 15 * DAY);
        transcript(&dir, "proje-b", "notlar.txt", DAY);
        transcript(&dir, "proje-b/alt", "ic-ice.jsonl", DAY);
        let sessions = [session(DAY), session(20 * DAY)];

        let report = report(&sessions, &dir, 14, now()).expect("folders are readable");

        assert_eq!(
            report,
            UsageReport {
                days: 14,
                phoenix_sessions: 1,
                claude_transcripts: 2,
            }
        );
        assert_eq!(report.share_percent(), Some(50.0));
    }

    #[test]
    fn missing_claude_folder_counts_as_no_sessions() {
        let dir = projects_dir("missing").join("yok");

        let report = report(&[session(DAY)], &dir, 14, now()).expect("missing is not an error");

        assert_eq!(report.claude_transcripts, 0);
        assert_eq!(report.share_percent(), None);
    }

    #[test]
    fn report_reads_as_four_plain_lines() {
        let report = UsageReport {
            days: 14,
            phoenix_sessions: 7,
            claude_transcripts: 10,
        };
        assert_eq!(
            report.to_string(),
            "period: last 14 days\nphoenix sessions: 7\nclaude transcripts: 10\nshare: 70.0%"
        );
    }
}
