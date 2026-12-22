//! Which processes a process started, directly or through others.

use std::time::Duration;

/// A running process and the id of the one that started it.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Process {
    pub pid: u32,
    pub parent: u32,
}

/// `root` and every process descended from it; empty when `root` is not
/// running or cannot be read.
///
/// A process keeps its parent's id after the parent has ended, and the id
/// may by then belong to a process started later. So a child older than its
/// parent is not its child. `started` answers `None` for a process that
/// cannot be read; its descent cannot be checked, so it is left out with
/// everything below it.
pub fn family(
    root: u32,
    processes: &[Process],
    mut started: impl FnMut(u32) -> Option<Duration>,
) -> Vec<u32> {
    let is_running = processes.iter().any(|process| process.pid == root);
    let Some(root_started) = started(root).filter(|_| is_running) else {
        return Vec::new();
    };
    let mut found = vec![root];
    let mut unvisited = vec![(root, root_started)];
    while let Some((parent, parent_started)) = unvisited.pop() {
        for child in processes.iter().filter(|process| process.parent == parent) {
            if found.contains(&child.pid) {
                continue;
            }
            if let Some(child_started) = started(child.pid)
                && child_started >= parent_started
            {
                found.push(child.pid);
                unvisited.push((child.pid, child_started));
            }
        }
    }
    found
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Processes as (id, parent, second started; `None` when unreadable).
    fn family_of(root: u32, processes: &[(u32, u32, Option<u64>)]) -> Vec<u32> {
        let listed: Vec<Process> = processes
            .iter()
            .map(|&(pid, parent, _)| Process { pid, parent })
            .collect();
        let mut found = family(root, &listed, |pid| {
            let (_, _, started) = processes.iter().find(|process| process.0 == pid)?;
            started.map(Duration::from_secs)
        });
        found.sort_unstable();
        found
    }

    #[test]
    fn children_and_their_children_belong_to_the_family() {
        let processes = [
            (30, 20, Some(3)),
            (10, 1, Some(1)),
            (20, 10, Some(2)),
            (21, 10, Some(2)),
            (99, 1, Some(5)),
        ];

        assert_eq!(family_of(10, &processes), [10, 20, 21, 30]);
    }

    #[test]
    fn a_process_older_than_its_parent_is_not_its_child() {
        let processes = [(10, 1, Some(100)), (20, 10, Some(50)), (30, 20, Some(200))];

        assert_eq!(family_of(10, &processes), [10]);
    }

    /// Some systems count the start in hundredths of a second.
    #[test]
    fn a_process_started_in_the_same_instant_as_its_parent_is_its_child() {
        let processes = [(10, 1, Some(100)), (20, 10, Some(100))];

        assert_eq!(family_of(10, &processes), [10, 20]);
    }

    #[test]
    fn an_unreadable_process_is_left_out_with_what_it_started() {
        let processes = [
            (10, 1, Some(1)),
            (20, 10, None),
            (30, 20, Some(3)),
            (21, 10, Some(2)),
        ];

        assert_eq!(family_of(10, &processes), [10, 21]);
    }

    #[test]
    fn a_root_that_is_not_running_has_no_family() {
        assert!(family_of(10, &[(20, 10, Some(2))]).is_empty());
    }

    #[test]
    fn a_root_that_cannot_be_read_has_no_family() {
        assert!(family_of(10, &[(10, 1, None), (20, 10, Some(2))]).is_empty());
    }

    /// Windows lists the idle process as its own parent.
    #[test]
    fn a_circle_of_parents_is_followed_once() {
        let processes = [(10, 20, Some(1)), (20, 10, Some(1)), (0, 0, Some(1))];

        assert_eq!(family_of(10, &processes), [10, 20]);
        assert_eq!(family_of(0, &processes), [0]);
    }
}
