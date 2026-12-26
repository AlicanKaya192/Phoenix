//! A stand-in for a plugin's listener somebody else wrote. What it does is
//! given on its command line:
//!
//! ```text
//! fake-plugin <mode> <log file>
//! ```
//!
//! It logs how it was started and every line it is told. The modes other than
//! `listens` are what a plugin can do beside that.

use serde_json::{Value, json};
use std::env;
use std::fs::OpenOptions;
use std::io::{self, BufRead, Write};
use std::process::ExitCode;

const VALUE_VARIABLE: &str = "PAROLA";
const PHOENIX_PREFIX: &str = "PHOENIX_";
const FAILURE_CODE: u8 = 3;
/// More than any plugin may write.
const FLOOD: usize = 200;

fn main() -> ExitCode {
    let arguments: Vec<String> = env::args().skip(1).collect();
    let [mode, log] = arguments.as_slice() else {
        eprintln!("usage: fake-plugin <mode> <log file>");
        return ExitCode::FAILURE;
    };
    let of_phoenix: Vec<String> = env::vars()
        .map(|(name, _)| name)
        .filter(|name| name.starts_with(PHOENIX_PREFIX))
        .collect();
    write_log(
        log,
        &json!({
            "started": env::current_dir().expect("a folder"),
            "value": env::var(VALUE_VARIABLE).ok(),
            "phoenix_variables": of_phoenix,
        }),
    );
    if mode == "exits" {
        return ExitCode::from(FAILURE_CODE);
    }
    let mut has_answered = false;
    for line in io::stdin().lock().lines() {
        let Ok(told) = serde_json::from_str::<Value>(&line.unwrap_or_default()) else {
            continue;
        };
        write_log(log, &json!({ "told": told }));
        let is_over = told["type"] == "turn_finished";
        if mode == "answers" && is_over && !has_answered {
            has_answered = true;
            say(&told["session"], "Eklentiden selam");
        }
        if mode == "floods" && is_over {
            for _ in 0..FLOOD {
                say(&json!("boyle-bir-sohbet-yok"), "Yine ben");
            }
        }
    }
    write_log(log, &json!({ "over": true }));
    ExitCode::SUCCESS
}

fn say(session: &Value, text: &str) {
    println!(
        "{}",
        json!({ "type": "send", "session": session, "text": text })
    );
}

fn write_log(path: &str, entry: &Value) {
    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
        .expect("the log opens");
    writeln!(file, "{entry}").expect("the log is written");
}
