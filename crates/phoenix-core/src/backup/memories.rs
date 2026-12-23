//! What becomes of the memories when a backup is restored: none of them
//! reaches an agent before the user has agreed to it once more.

use phoenix_protocol::{BackupChange, BackupPart, MemoryAct, MemoryLogEntry, MemoryState};
use phoenix_store::{StoredMemory, StoredMemoryLine};
use std::collections::BTreeMap;

pub(super) struct ArrivedMemories {
    pub kept: Vec<StoredMemory>,
    /// The log of the backup, and a line for each project whose memories
    /// wait again.
    pub log: Vec<StoredMemoryLine>,
    /// How many the user had agreed to.
    pub unanswered: u32,
}

impl ArrivedMemories {
    pub fn from_backup(
        memories: Vec<StoredMemory>,
        mut log: Vec<StoredMemoryLine>,
        now: u64,
    ) -> Self {
        let mut waiting: BTreeMap<String, u32> = BTreeMap::new();
        let mut kept = Vec::new();
        for mut memory in memories {
            // A merge says what it does of memories the user has agreed to,
            // and here there are none.
            if memory.state == MemoryState::Waiting && !memory.sources.is_empty() {
                continue;
            }
            if memory.state == MemoryState::Kept {
                *waiting.entry(memory.project.clone()).or_default() += 1;
                memory.state = MemoryState::Waiting;
                memory.kept_at_ms = None;
            }
            kept.push(memory);
        }
        let next = log.last().map_or(0, |line| line.entry.seq) + 1;
        for (seq, (project, count)) in (next..).zip(&waiting) {
            log.push(StoredMemoryLine {
                project: project.clone(),
                entry: MemoryLogEntry {
                    seq,
                    at_ms: now,
                    act: MemoryAct::BackupRestored { count: *count },
                },
            });
        }
        Self {
            kept,
            log,
            unanswered: waiting.values().sum(),
        }
    }

    /// How many there are after the restore instead of those `here`; `None`
    /// when they are the same ones.
    pub fn change_from(&self, here: &[StoredMemory]) -> Option<BackupChange> {
        let number = |count: usize| u32::try_from(count).unwrap_or(u32::MAX);
        (self.kept != here).then(|| BackupChange {
            part: BackupPart::Memory,
            before: Some(number(here.len())),
            after: Some(number(self.kept.len())),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_protocol::{AgentKind, MemoryOrigin, MemorySource};

    fn memory(id: &str, state: MemoryState, sources: &[&str]) -> StoredMemory {
        StoredMemory {
            id: id.to_owned(),
            project: "C:/kod".to_owned(),
            text: id.to_owned(),
            state,
            origin: MemoryOrigin {
                agent: AgentKind::Claude,
                name: None,
                model: None,
                source: MemorySource::Merge,
            },
            sources: sources.iter().map(|id| (*id).to_owned()).collect(),
            merged_into: (state == MemoryState::Archived).then(|| "onaylı".to_owned()),
            proposed_at_ms: 1,
            kept_at_ms: (state == MemoryState::Kept).then_some(2),
        }
    }

    #[test]
    fn every_memory_the_user_had_agreed_to_waits_for_them_again() {
        let backup = vec![
            memory("onaylı", MemoryState::Kept, &[]),
            memory("bekleyen", MemoryState::Waiting, &[]),
            memory("arşivli", MemoryState::Archived, &[]),
            memory("birleştirme", MemoryState::Waiting, &["onaylı"]),
        ];

        let arrived = ArrivedMemories::from_backup(backup, Vec::new(), 9);

        let states: Vec<_> = arrived
            .kept
            .iter()
            .map(|memory| (memory.id.as_str(), memory.state, memory.kept_at_ms))
            .collect();
        assert_eq!(
            states,
            [
                ("onaylı", MemoryState::Waiting, None),
                ("bekleyen", MemoryState::Waiting, None),
                ("arşivli", MemoryState::Archived, None),
            ]
        );
        assert_eq!(arrived.unanswered, 1);
        assert_eq!(arrived.log.len(), 1);
        assert_eq!(
            arrived.log[0].entry.act,
            MemoryAct::BackupRestored { count: 1 }
        );
        assert_eq!(arrived.change_from(&arrived.kept.clone()), None);
        let change = arrived.change_from(&[]).expect("there were none");
        assert_eq!((change.before, change.after), (Some(0), Some(3)));
    }
}
