//! What a process says, up to the moment it ends.

use std::time::Duration;
use tokio::process::Child;
use tokio::sync::mpsc::Receiver;
use tokio::time::timeout;

/// How long the last words of a process that has ended may take to arrive.
const LAST_WORDS: Duration = Duration::from_millis(500);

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
    use tokio::process::Command;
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
