//! Running the user's command on branches that are tried.
//!
//! The words are the user's, but what they start is what agents wrote: it
//! gets none of Phoenix's keys, ends with everything it started, and what it
//! says is cleaned, cut and searched for secrets before anyone sees it.

use crate::guidelines::is_invisible;
use crate::secret::shell;
use crate::session::lock;
use phoenix_platform::{ProcessGroup, without_own_variables};
use phoenix_protocol::MergeOutcome;
use phoenix_store::mask_secrets;
use regex::Regex;
use std::io;
use std::path::Path;
use std::process::Stdio;
use std::sync::{Arc, LazyLock, Mutex};
use std::time::Duration;
use tokio::io::{AsyncRead, AsyncReadExt};
use tokio::process::{Child, Command};
use tokio::sync::watch;
use tokio::task::JoinSet;

/// How much of the end of the output is kept while it runs, in bytes. Far
/// more than is shown, so that a long secret is still found whole.
const KEPT: usize = 256 * 1024;
/// How much of the end is shown, in characters.
const SHOWN: usize = 6_000;
const PIECE: usize = 8 * 1024;
/// The output of a tree that has ended is all there; this is for a process
/// that got away with it.
const LAST_WORDS: Duration = Duration::from_secs(2);

/// What a terminal reads as an order: colours, movements, titles.
static ORDERS: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"\x1b(?:\[[0-?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)|[ -/]*[0-~])")
        .expect("the pattern of a terminal's orders compiles")
});

/// Why a run is to end before it has an answer.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Halt {
    /// The user stopped it.
    Stopped,
    /// Phoenix is closing.
    Closing,
}

pub(crate) struct Finished {
    pub outcome: MergeOutcome,
    pub output: String,
    pub cut: bool,
}

impl Finished {
    fn without_output(outcome: MergeOutcome) -> Self {
        Self {
            outcome,
            output: String::new(),
            cut: false,
        }
    }
}

/// The processes of the command. They end with this, also when the run is
/// given up in the middle.
struct Tree(ProcessGroup);

impl Drop for Tree {
    fn drop(&mut self) {
        // Failure here means the processes are already gone.
        let _ = self.0.terminate();
    }
}

/// Runs `command` in `folder` until it ends, `limit` has passed or `halt`
/// says so. It finds `variables` beside those Phoenix has.
pub(crate) async fn run(
    command: &str,
    variables: &[(&str, &str)],
    folder: &Path,
    limit: Duration,
    halt: &mut watch::Receiver<Option<Halt>>,
) -> Finished {
    let Ok((mut child, tree)) = start(shell(command), variables, folder) else {
        return Finished::without_output(MergeOutcome::NotStarted);
    };
    let tail = Arc::new(Mutex::new(Tail::default()));
    let mut readers = JoinSet::new();
    if let Some(stdout) = child.stdout.take() {
        readers.spawn(read(stdout, Arc::clone(&tail)));
    }
    if let Some(stderr) = child.stderr.take() {
        readers.spawn(read(stderr, Arc::clone(&tail)));
    }
    let outcome = tokio::select! {
        // Asked first, so that a stop is never taken for a failure.
        biased;
        halted = halted(halt) => match halted {
            Halt::Stopped => MergeOutcome::Stopped,
            Halt::Closing => MergeOutcome::Interrupted,
        },
        ended = child.wait() => match ended {
            Ok(status) if status.success() => MergeOutcome::Passed,
            Ok(status) => MergeOutcome::Failed { code: status.code() },
            Err(_) => MergeOutcome::NotStarted,
        },
        () = tokio::time::sleep(limit) => MergeOutcome::TimedOut,
    };
    // Also what it left running behind it: the next trial starts alone.
    drop(tree);
    let _ = child.kill().await;
    let _ = tokio::time::timeout(LAST_WORDS, async {
        while readers.join_next().await.is_some() {}
    })
    .await;
    let (output, cut) = lock(&tail).shown();
    Finished {
        outcome,
        output,
        cut,
    }
}

/// Waits until the run is to end; for ever when nobody can say so any more.
async fn halted(halt: &mut watch::Receiver<Option<Halt>>) -> Halt {
    match halt.wait_for(Option::is_some).await.map(|said| *said) {
        Ok(Some(why)) => why,
        _ => std::future::pending().await,
    }
}

/// Starts the command in a group of its own; where no group can hold it, it
/// does not run, as nothing could end what it starts.
fn start(
    mut command: Command,
    variables: &[(&str, &str)],
    folder: &Path,
) -> io::Result<(Child, Tree)> {
    command
        .current_dir(folder)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    without_own_variables(command.as_std_mut());
    command.envs(variables.iter().copied());
    ProcessGroup::hold_back(command.as_std_mut());
    let child = command.spawn()?;
    let pid = child
        .id()
        .ok_or_else(|| io::Error::other("it has no process"))?;
    let group = ProcessGroup::let_go(pid)?
        .ok_or_else(|| io::Error::other("no group can hold the process"))?;
    let tree = Tree(group);
    tree.0.end_with_us()?;
    Ok((child, tree))
}

async fn read(mut from: impl AsyncRead + Unpin, tail: Arc<Mutex<Tail>>) {
    let mut piece = vec![0; PIECE];
    while let Ok(length @ 1..) = from.read(&mut piece).await {
        lock(&tail).add(&piece[..length]);
    }
}

/// The end of what was written.
#[derive(Default)]
struct Tail {
    bytes: Vec<u8>,
    cut: bool,
}

impl Tail {
    fn add(&mut self, piece: &[u8]) {
        self.bytes.extend_from_slice(piece);
        if self.bytes.len() > 2 * KEPT {
            self.bytes.drain(..self.bytes.len() - KEPT);
            self.cut = true;
        }
    }

    /// The last lines, fit to be shown, and whether there were more.
    fn shown(&self) -> (String, bool) {
        let text = clean(&String::from_utf8_lossy(&self.bytes));
        // Before anything is cut: a part of a secret would not be recognised.
        let text = mask_secrets(&text);
        let text = text.trim_end();
        let length = text.chars().count();
        if length <= SHOWN {
            return (text.to_owned(), self.cut);
        }
        let end: String = text.chars().skip(length - SHOWN).collect();
        let whole_lines = end.split_once('\n').map_or(&*end, |(_, lines)| lines);
        (whole_lines.to_owned(), true)
    }
}

/// The text without orders to a terminal and without what does not show. Of
/// a line that was written over, as progress is, only the last remains.
fn clean(text: &str) -> String {
    let text = ORDERS.replace_all(text, "").replace("\r\n", "\n");
    let lines = text.split('\n').map(|line| {
        let line = line.trim_end_matches('\r');
        let last = line.rsplit('\r').next().unwrap_or(line);
        last.chars()
            .filter(|char| *char == '\t' || !is_invisible(*char))
            .collect::<String>()
    });
    lines.collect::<Vec<_>>().join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_store::MASK;
    use std::fs;
    use std::path::PathBuf;
    use std::time::Instant;

    const LONG: Duration = Duration::from_secs(60);

    fn folder(name: &str) -> PathBuf {
        let temp = std::env::temp_dir();
        phoenix_testkit::fresh_dir(&temp.to_string_lossy(), &format!("phoenix-merge-{name}"))
    }

    fn nobody() -> watch::Receiver<Option<Halt>> {
        watch::channel(None).1
    }

    async fn ran(command: &str) -> Finished {
        run(command, &[], &folder("komut"), LONG, &mut nobody()).await
    }

    #[tokio::test]
    async fn exit_code_decides_and_both_outputs_are_kept() {
        let passed = ran("echo tamam; echo uyari >&2").await;
        assert_eq!(passed.outcome, MergeOutcome::Passed);
        let mut lines: Vec<&str> = passed.output.lines().collect();
        lines.sort_unstable();
        assert_eq!(lines, ["tamam", "uyari"]);
        assert!(!passed.cut);

        let failed = ran("echo olmadi; exit 3").await;
        assert_eq!(failed.outcome, MergeOutcome::Failed { code: Some(3) });
    }

    #[tokio::test]
    async fn command_past_its_limit_ends_with_all_it_started() {
        let folder = folder("sure");
        let command = "(sleep 3; echo alive > left-behind) & wait";

        let limit = Duration::from_secs(1);
        let finished = run(command, &[], &folder, limit, &mut nobody()).await;

        assert_eq!(finished.outcome, MergeOutcome::TimedOut);
        tokio::time::sleep(Duration::from_secs(4)).await;
        assert!(!folder.join("left-behind").exists());
    }

    #[tokio::test]
    async fn stopping_ends_the_command_with_all_it_started() {
        let folder = folder("durdur");
        let command = "echo > basladi; (sleep 3; echo alive > left-behind) & wait";
        let (say, mut halt) = watch::channel(None);
        let began = folder.join("basladi");
        let stopper = async {
            while !began.exists() {
                tokio::time::sleep(Duration::from_millis(20)).await;
            }
            say.send_replace(Some(Halt::Stopped));
        };

        let (finished, ()) = tokio::join!(run(command, &[], &folder, LONG, &mut halt), stopper);

        assert_eq!(finished.outcome, MergeOutcome::Stopped);
        tokio::time::sleep(Duration::from_secs(4)).await;
        assert!(!folder.join("left-behind").exists());
    }

    #[tokio::test]
    async fn what_the_command_leaves_running_ends_with_it() {
        let folder = folder("arka");
        // A shell alone takes three seconds to start while the computer is busy.
        let command = "(sleep 9; echo alive > left-behind) & echo bitti";
        let began = Instant::now();

        let finished = run(command, &[], &folder, LONG, &mut nobody()).await;

        assert_eq!(finished.outcome, MergeOutcome::Passed);
        assert_eq!(finished.output, "bitti");
        assert!(began.elapsed() < Duration::from_secs(9));
        tokio::time::sleep(Duration::from_secs(10).saturating_sub(began.elapsed())).await;
        tokio::time::sleep(Duration::from_secs(1)).await;
        assert!(!folder.join("left-behind").exists());
    }

    #[tokio::test]
    async fn command_that_waits_for_input_finds_none() {
        let finished = ran("read answer; echo \"[$answer]\"").await;

        assert_eq!(finished.output, "[]");
    }

    #[tokio::test]
    async fn long_output_is_kept_from_its_end_in_whole_lines() {
        let finished = ran("seq 1 200000; exit 1").await;

        assert!(finished.cut);
        assert!(finished.output.chars().count() <= SHOWN);
        assert!(finished.output.ends_with("199999\n200000"));
        let first = finished.output.lines().next().expect("there is a line");
        assert_eq!(first.len(), 6, "{first}");
    }

    #[test]
    fn secret_is_hidden_also_where_colours_or_the_cut_would_break_it() {
        let shown = |text: String| {
            let mut tail = Tail::default();
            tail.add(text.as_bytes());
            tail.shown().0
        };

        let coloured = shown("ghp_\u{1b}[31mABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789\u{1b}[0m".into());
        assert_eq!(coloured, MASK);
        let hidden_break = shown("ghp_ABCDEFGH\u{200b}IJKLMNOPQRSTUVWXYZ0123456789".into());
        assert_eq!(hidden_break, MASK);
        // The cut would leave the end of the key, and no beginning to know
        // it by.
        let body = "MIIEvQIBADANBgkqhkiG9w0BAQEFAASC\n".repeat(SHOWN / 30);
        let key = format!("-----BEGIN PRIVATE KEY-----\n{body}-----END PRIVATE KEY-----\nson");
        assert_eq!(shown(key), format!("{MASK}\nson"));
    }

    #[test]
    fn orders_to_a_terminal_and_what_does_not_show_are_left_out() {
        assert_eq!(
            clean(
                "\u{1b}]0;title\u{7}\u{1b}[1;32mok\u{1b}[0m\r\n10%\r50%\r100%\r\n\ta\u{202e}b\u{7}"
            ),
            "ok\n100%\n\tab"
        );
    }

    /// Runs in the process the next test starts, whose environment is the
    /// core's at its worst; alone it finds nothing to tell.
    #[tokio::test]
    async fn environment_of_the_command_is_told() {
        let told = ran("env | grep -E '^(PATH|PHOENIX_|KEPT_)' | cut -c 1-80").await;
        let told = told.output;

        assert!(told.contains("PATH="), "{told}");
        assert!(!told.contains("PHOENIX_"), "{told}");
        if let Some(file) = std::env::var_os("KEPT_FOR_THE_COMMAND") {
            fs::write(file, told).expect("it is told");
        }
    }

    #[test]
    fn none_of_phoenixs_keys_reaches_the_command() {
        let file = folder("ortam").join("ortam.txt");
        let this = std::env::current_exe().expect("the test has a path");

        let ended = std::process::Command::new(this)
            .args([
                "--exact",
                "merge::command::tests::environment_of_the_command_is_told",
            ])
            .env("PHOENIX_BROKER_TOKEN", "a-key")
            .env("PHOENIX_CORE_ADDRESS", "127.0.0.1:1")
            .env("KEPT_FOR_THE_COMMAND", &file)
            .stdout(Stdio::null())
            .status()
            .expect("the test starts");

        assert!(ended.success());
        let told = fs::read_to_string(file).expect("the command ran");
        assert!(told.contains("KEPT_FOR_THE_COMMAND="));
        assert!(!told.contains("a-key"));
    }
}
