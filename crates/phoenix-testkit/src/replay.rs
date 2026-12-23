//! Playing a recorded conversation back to the client that has it now.

use serde_json::Value;
use std::fs::{self, File, OpenOptions};
use std::io::{self, BufRead, Lines, StdinLock, Write};
use std::path::Path;

/// What the client has sent so far.
struct Client {
    lines: Lines<StdinLock<'static>>,
    log: File,
    received: Vec<Value>,
    answer: fn(&Value) -> Option<Value>,
}

impl Client {
    /// Reads the next message and logs it; `false` once input has ended.
    fn read_one(&mut self) -> io::Result<bool> {
        let Some(line) = self.lines.next().transpose()? else {
            return Ok(false);
        };
        writeln!(self.log, "{line}")?;
        let message = serde_json::from_str(&line).map_err(io::Error::other)?;
        if let Some(answer) = (self.answer)(&message) {
            let mut output = io::stdout().lock();
            writeln!(output, "{answer}")?;
            output.flush()?;
        }
        self.received.push(message);
        Ok(true)
    }

    /// Waits until the client made the request `id`, or answered ours;
    /// `false` if input ends first.
    fn wait_for(&mut self, id: &Value, answer: bool) -> io::Result<bool> {
        let is_it =
            |message: &Value| message["id"] == *id && message.get("method").is_none() == answer;
        while !self.received.iter().any(is_it) {
            if !self.read_one()? {
                return Ok(false);
            }
        }
        Ok(true)
    }
}

/// Plays `cassette` on standard output as the recorded program would: an
/// answer to one of the client's requests waits for that request, and every
/// request of the program waits for the client's answer. `adjust` may change
/// an answer to what the client asked for, and `answer` gives one to a request
/// that was not recorded. Everything the client sends goes to `log`. Then it waits for input to end.
pub fn replay(
    cassette: &Path,
    log: &Path,
    mut adjust: impl FnMut(&mut Value, &[Value]) -> io::Result<()>,
    answer: fn(&Value) -> Option<Value>,
) -> io::Result<()> {
    let recorded = fs::read_to_string(cassette)?;
    let mut client = Client {
        lines: io::stdin().lock().lines(),
        log: OpenOptions::new().create(true).append(true).open(log)?,
        received: Vec::new(),
        answer,
    };
    let mut output = io::stdout().lock();
    for line in recorded.lines() {
        let mut message: Value = serde_json::from_str(line).map_err(io::Error::other)?;
        let id = message.get("id").cloned();
        let is_request = message.get("method").is_some();
        if let Some(id) = id.as_ref().filter(|_| !is_request)
            && !client.wait_for(id, false)?
        {
            return Ok(());
        }
        adjust(&mut message, &client.received)?;
        writeln!(output, "{message}")?;
        output.flush()?;
        if let Some(id) = id.as_ref().filter(|_| is_request)
            && !client.wait_for(id, true)?
        {
            return Ok(());
        }
    }
    while client.read_one()? {}
    Ok(())
}
