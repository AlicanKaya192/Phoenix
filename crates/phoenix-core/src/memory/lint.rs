//! The check of the memories that needs no model: which say the same, and
//! which name a file the project does not have any more.

use phoenix_protocol::MemoryFinding;
use phoenix_store::StoredMemory;
use regex::Regex;
use std::collections::BTreeSet;
use std::path::Path;
use std::sync::LazyLock;

/// Two texts with this share of their words in common say nearly the same.
const SIMILAR_FROM: f64 = 0.8;
/// More pairs than this many memories have take too long to go through.
const MOST_COMPARED: usize = 500;

/// A path below the project: folders and a file with an ending. One without
/// a folder could lie anywhere, and one that begins elsewhere is not the
/// project's.
static NAMED_FILE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^(?:[\p{L}\p{N}_.@+-]+[/\\])+[\p{L}\p{N}_.@+-]*\.[A-Za-z][A-Za-z0-9]{0,9}$")
        .expect("the pattern of a file's name compiles")
});

pub(super) fn look_over(memories: &[StoredMemory], project: &Path) -> Vec<MemoryFinding> {
    let mut findings = similar(memories);
    // Without the project's folder every file would seem to be gone.
    if project.is_dir() {
        for memory in memories {
            findings.extend(
                missing_files(&memory.text, project)
                    .into_iter()
                    .map(|path| MemoryFinding::MissingFile {
                        id: memory.id.clone(),
                        path,
                    }),
            );
        }
    }
    findings
}

/// Each memory with the ones that say nearly the same, each group once.
fn similar(memories: &[StoredMemory]) -> Vec<MemoryFinding> {
    let words: Vec<BTreeSet<String>> = memories
        .iter()
        .take(MOST_COMPARED)
        .map(|memory| words_of(&memory.text))
        .collect();
    let mut grouped = vec![false; words.len()];
    let mut findings = Vec::new();
    for first in 0..words.len() {
        if grouped[first] {
            continue;
        }
        let mut ids = vec![memories[first].id.clone()];
        for other in first + 1..words.len() {
            if !grouped[other] && are_similar(&words[first], &words[other]) {
                grouped[other] = true;
                ids.push(memories[other].id.clone());
            }
        }
        if ids.len() > 1 {
            findings.push(MemoryFinding::Similar { ids });
        }
    }
    findings
}

fn words_of(text: &str) -> BTreeSet<String> {
    text.to_lowercase()
        .split(|char: char| !char.is_alphanumeric())
        .filter(|word| !word.is_empty())
        .map(str::to_owned)
        .collect()
}

fn are_similar(one: &BTreeSet<String>, other: &BTreeSet<String>) -> bool {
    let shared = one.intersection(other).count();
    let all = one.union(other).count();
    // A few hundred words at most, which a float holds exactly.
    #[allow(clippy::cast_precision_loss)]
    let share = shared as f64 / all.max(1) as f64;
    shared > 0 && share >= SIMILAR_FROM
}

fn missing_files(text: &str, project: &Path) -> Vec<String> {
    let mut missing = Vec::new();
    for word in text.split_whitespace() {
        let word = word
            .trim_matches(|char: char| "\"'`()[]{}<>«»“”‘’".contains(char))
            .trim_end_matches(['.', ',', ';', ':', '!', '?']);
        let word = word.trim_matches(|char: char| "\"'`()[]{}<>«»“”‘’".contains(char));
        let leads_out = word.split(['/', '\\']).any(|part| part == "..");
        if !leads_out
            && NAMED_FILE.is_match(word)
            && !project.join(word.replace('\\', "/")).exists()
            && !missing.iter().any(|known| known == word)
        {
            missing.push(word.to_owned());
        }
    }
    missing
}
