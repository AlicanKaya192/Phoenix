//! What a process says, up to the moment it ends.

use std::process::{Output, Stdio};
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncRead, BufReader};
use tokio::process::{Child, Command};
use tokio::sync::mpsc::Receiver;
use tokio::time::timeout;

/// How long the last words of a process that has ended may take to arrive.
const LAST_WORDS: Duration = Duration::from_millis(500);

/// How long a program may take for a short answer about itself. The first
/// start after an update is read through by the virus scanner.
const ANSWERS_WITHIN: Duration = Duration::from_secs(30);

/// What a short command says; `None` when it cannot start or does not end in
/// time. It is stopped then.
pub async fn answer_of(command: &mut Command) -> Option<Output> {
    answer_within(command, ANSWERS_WITHIN).await
}

async fn answer_within(command: &mut Command, limit: Duration) -> Option<Output> {
    let answer = command.stdin(Stdio::null()).kill_on_drop(true).output();
    timeout(limit, answer).await.ok()?.ok()
}

/// What a program writes, line by line. A letter it wrote wrongly is shown as
/// one that cannot be read, and the lines after it come as well.
pub struct OutputLines<R> {
    output: BufReader<R>,
}

impl<R: AsyncRead + Unpin> OutputLines<R> {
    pub fn of(output: R) -> Self {
        Self {
            output: BufReader::new(output),
        }
    }

    /// The next line without its end; `None` once there is no more. What was
    /// read is lost when this is dropped while it waits.
    pub async fn next(&mut self) -> Option<String> {
        let mut line = Vec::new();
        let read = self.output.read_until(b'\n', &mut line).await.ok()?;
        if read == 0 {
            return None;
        }
        if line.last() == Some(&b'\n') {
            line.pop();
            if line.last() == Some(&b'\r') {
                line.pop();
            }
        }
        Some(String::from_utf8_lossy(&line).into_owned())
    }
}

/// A longer text is shown again only once it has grown by this share.
const SHOWN_SHARE: usize = 64;

/// A text that comes in pieces and is shown whole each time. What is sent for
/// a long one stays in proportion to its length.
#[derive(Debug, Default)]
pub struct GrowingText {
    text: String,
    shown: usize,
}

impl GrowingText {
    /// All of it with `piece`, when it is time to show it again.
    pub fn add(&mut self, piece: &str) -> Option<&str> {
        self.text.push_str(piece);
        let grown = self.text.len() - self.shown;
        if grown == 0 || grown < self.text.len() / SHOWN_SHARE {
            return None;
        }
        self.shown = self.text.len();
        Some(&self.text)
    }
}

/// The next thing read from `child`; `None` once it has ended and all it said
/// is told. The end of its output alone would not do: a program it started
/// may live on and hold that open. Safe to drop while it waits.
pub async fn next_until_exit<T>(child: &mut Child, output: &mut Receiver<T>) -> Option<T> {
    tokio::select! {
        biased;
        next = output.recv() => return next,
        // However it ended, nothing new comes from it.
        _ = child.wait() => {}
    }
    timeout(LAST_WORDS, output.recv()).await.ok().flatten()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::env;
    use tokio::sync::mpsc;

    /// This test program told to list its tests, which it does at once.
    fn ends_at_once() -> Child {
        Command::new(env::current_exe().expect("the test has a path"))
            .arg("--list")
            .stdout(std::process::Stdio::null())
            .spawn()
            .expect("the program starts")
    }

    #[tokio::test]
    async fn line_with_a_broken_letter_does_not_end_the_lines() {
        let mut lines = OutputLines::of(&b"bir\r\nb\xffr\n\niki\r"[..]);
        let mut read = Vec::new();
        while let Some(line) = lines.next().await {
            read.push(line);
        }
        assert_eq!(read, ["bir", "b\u{fffd}r", "", "iki\r"]);
    }

    #[test]
    fn growing_text_is_shown_with_every_piece_while_short_and_seldom_once_long() {
        let mut short = GrowingText::default();
        assert_eq!(short.add("Mer"), Some("Mer"));
        assert_eq!(short.add(""), None);
        assert_eq!(short.add("haba"), Some("Merhaba"));

        let mut long = GrowingText::default();
        let shown: usize = (0..20_000)
            .filter_map(|_| long.add("ş").map(str::len))
            .sum();
        assert!(shown < 100 * 40_000, "{shown} bytes were shown");
    }

    /// Not a test of its own: the program that never answers.
    #[test]
    #[ignore = "it is started by the test below"]
    fn never_answers() {
        std::thread::sleep(Duration::from_secs(60));
    }

    #[tokio::test]
    async fn program_that_does_not_answer_is_not_waited_for() {
        let this = env::current_exe().expect("the test has a path");
        let mut silent = Command::new(&this);
        silent.args(["never_answers", "--ignored"]);
        let since = std::time::Instant::now();
        assert!(answer_within(&mut silent, LAST_WORDS).await.is_none());
        assert!(since.elapsed() < Duration::from_secs(30));

        let answer = answer_of(Command::new(&this).arg("--list")).await;
        assert!(answer.is_some_and(|answer| answer.status.success()));
        assert!(
            answer_of(&mut Command::new("yok-boyle-program"))
                .await
                .is_none()
        );
    }

    #[tokio::test]
    async fn process_that_ended_says_nothing_more_though_its_output_stays_open() {
        let (still_open, mut output) = mpsc::channel(4);
        let mut child = ends_at_once();
        still_open.send("last").await.expect("somebody listens");
        child.wait().await.expect("it ends");

        assert_eq!(next_until_exit(&mut child, &mut output).await, Some("last"));
        let after = timeout(LAST_WORDS * 10, next_until_exit(&mut child, &mut output));
        assert_eq!(after.await, Ok(None));
        drop(still_open);
    }

    #[tokio::test]
    async fn words_that_arrive_just_after_the_end_are_heard() {
        let (late, mut output) = mpsc::channel(4);
        let mut child = ends_at_once();
        child.wait().await.expect("it ends");
        tokio::spawn(async move {
            tokio::time::sleep(LAST_WORDS / 5).await;
            let _ = late.send("late").await;
        });

        assert_eq!(next_until_exit(&mut child, &mut output).await, Some("late"));
    }
}
