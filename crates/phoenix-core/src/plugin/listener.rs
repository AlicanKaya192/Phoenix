//! A plugin's program at work: it is told what happens on its standard input
//! and may answer on its standard output, a line of JSON each.

use crate::mcp::start_program;
use phoenix_protocol::{McpLaunch, PluginState};
use serde::Deserialize;
use std::io;
use std::path::Path;
use std::time::Duration;
use tokio::io::{AsyncBufRead, AsyncBufReadExt, AsyncWrite, AsyncWriteExt, BufReader};
use tokio::sync::mpsc;

/// A program that does not take a line for so long is not listening.
const TAKES_WITHIN: Duration = Duration::from_secs(30);
/// Longer than any message a program should write, in bytes.
const LONGEST_LINE: usize = 64 * 1024;

/// What a plugin may say. A line that is none of these is its own business.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub(crate) enum Said {
    /// Words for a chat, by its id.
    Send { session: String, text: String },
}

/// Runs the program until it ends or `lines` are over. `Off` for the latter.
pub(crate) async fn listen(
    launch: &McpLaunch,
    folder: &Path,
    lines: mpsc::Receiver<String>,
    said: mpsc::Sender<Said>,
) -> PluginState {
    let Some((mut child, group)) = start_program(launch, folder) else {
        return PluginState::NotStarted;
    };
    let (Some(stdin), Some(stdout)) = (child.stdin.take(), child.stdout.take()) else {
        return PluginState::NotStarted;
    };
    let is_over = tokio::select! {
        is_over = tell(stdin, lines) => is_over,
        () = hear(BufReader::new(stdout), said) => false,
    };
    let state = if is_over {
        PluginState::Off
    } else {
        // Its output is closed; it may still be on its way out.
        const GOING: Duration = Duration::from_secs(2);
        let ended = tokio::time::timeout(GOING, child.wait()).await;
        PluginState::Ended {
            code: ended.ok().and_then(Result::ok).and_then(|it| it.code()),
        }
    };
    drop(group);
    let _ = child.kill().await;
    state
}

/// Whether there is nothing more to tell; else the program takes no more.
async fn tell(mut to: impl AsyncWrite + Unpin, mut lines: mpsc::Receiver<String>) -> bool {
    while let Some(line) = lines.recv().await {
        let line = format!("{line}\n");
        let written = async {
            to.write_all(line.as_bytes()).await?;
            to.flush().await
        };
        if !matches!(
            tokio::time::timeout(TAKES_WITHIN, written).await,
            Ok(Ok(()))
        ) {
            return false;
        }
    }
    true
}

async fn hear(mut from: impl AsyncBufRead + Unpin, said: mpsc::Sender<Said>) {
    let mut line = Vec::new();
    while matches!(next_line(&mut from, &mut line).await, Ok(true)) {
        if let Ok(words) = serde_json::from_slice(&line)
            && said.send(words).await.is_err()
        {
            return;
        }
    }
}

/// Reads the next line that is not too long into `line`; `false` at the end.
async fn next_line(from: &mut (impl AsyncBufRead + Unpin), line: &mut Vec<u8>) -> io::Result<bool> {
    line.clear();
    let mut is_too_long = false;
    loop {
        let piece = from.fill_buf().await?;
        if piece.is_empty() {
            return Ok(false);
        }
        let end = piece.iter().position(|byte| *byte == b'\n');
        let words = &piece[..end.unwrap_or(piece.len())];
        is_too_long |= line.len() + words.len() > LONGEST_LINE;
        if !is_too_long {
            line.extend_from_slice(words);
        }
        let read = end.map_or(piece.len(), |end| end + 1);
        from.consume(read);
        if end.is_some() {
            if !is_too_long {
                return Ok(true);
            }
            line.clear();
            is_too_long = false;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn only_whole_lines_of_a_fit_length_are_heard() {
        let long = "a".repeat(LONGEST_LINE + 1);
        let send = |text: &str| format!(r#"{{"type":"send","session":"s1","text":"{text}"}}"#);
        let output = format!(
            "günaydın\n{}\n{}\n{{\"type\":\"sil\"}}\n{}\n{}",
            send("bir"),
            send(&long),
            send("iki"),
            send("yarım")
        );
        let (sender, mut heard) = mpsc::channel(10);

        hear(output.as_bytes(), sender).await;

        let mut texts = Vec::new();
        while let Some(Said::Send { session, text }) = heard.recv().await {
            assert_eq!(session, "s1");
            texts.push(text);
        }
        assert_eq!(texts, ["bir", "iki"]);
    }
}
