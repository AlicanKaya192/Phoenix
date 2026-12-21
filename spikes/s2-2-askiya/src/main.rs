//! Spike for G2.2 "pause all" (Ö-089): can a running `claude` turn be
//! suspended for two minutes and resumed without breaking the turn?
//!
//! usage: spike-s2-2-askiya <work dir> [runs] [pause secs]
//!
//! Each run starts `claude` in its own job object, isolated from the user's
//! settings (`--setting-sources project`), and asks it to run a counter
//! script through Bash, then write a paragraph. Every process in the job is
//! suspended twice: while the script (a grandchild) counts, and while the
//! answer streams. A run passes when the counter stood still while
//! suspended, no output arrived while suspended, the counter finished and
//! the CLI ended the turn without an error.

#[cfg(windows)]
mod windows;

fn main() {
    #[cfg(windows)]
    windows::main();
    #[cfg(not(windows))]
    eprintln!("this spike suspends processes through Windows job objects only");
}
