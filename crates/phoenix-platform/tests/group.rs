//! A real process tree held in a group: suspended, nothing moves; resumed,
//! it goes on; ended, nothing of it is left.

#![cfg(any(windows, unix))]

use phoenix_platform::ProcessGroup;
use std::fs;
use std::path::Path;
use std::process::{Child, Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

const HELD_FOR: Duration = Duration::from_millis(2500);

/// A started shell that a failing test does not leave behind.
struct Shell(Child);

impl Drop for Shell {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn lines(file: &Path) -> usize {
    fs::read_to_string(file).map_or(0, |text| text.lines().count())
}

fn wait_until(limit: Duration, mut done: impl FnMut() -> bool) -> bool {
    let until = Instant::now() + limit;
    while Instant::now() < until {
        if done() {
            return true;
        }
        thread::sleep(Duration::from_millis(100));
    }
    false
}

/// A shell that starts a new child for every line it counts into
/// `sayac.txt`: the count moves only while both the shell and the children
/// it starts run.
#[cfg(windows)]
fn counting_tree(dir: &Path) -> Shell {
    Shell(counting_shell(dir).spawn().expect("cmd starts"))
}

#[cfg(windows)]
fn counting_shell(dir: &Path) -> Command {
    let mut command = Command::new("cmd");
    command
        .args([
            "/c",
            "for /l %i in (1,1,600) do @(echo %i>>sayac.txt & ping -n 2 127.0.0.1 >nul)",
        ])
        .current_dir(dir)
        .stdout(Stdio::null());
    command
}

/// As on Windows; the shell leads its own process group, as an agent does.
#[cfg(unix)]
fn counting_tree(dir: &Path) -> Shell {
    use std::os::unix::process::CommandExt;
    let started = counting_shell(dir).process_group(0).spawn();
    Shell(started.expect("sh starts"))
}

#[cfg(unix)]
fn counting_shell(dir: &Path) -> Command {
    let mut command = Command::new("sh");
    command
        .args([
            "-c",
            "i=0; while [ $i -lt 600 ]; do i=$((i+1)); echo $i >> sayac.txt; sleep 0.5; done",
        ])
        .current_dir(dir)
        .stdout(Stdio::null());
    command
}

#[test]
fn suspended_group_stops_the_process_and_what_it_started_until_resumed() {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "grup");
    let file = dir.join("sayac.txt");
    let shell = counting_tree(&dir);
    let group = ProcessGroup::new().expect("groups exist here");
    group.add(shell.0.id()).expect("the shell joins the group");
    assert!(wait_until(Duration::from_secs(20), || lines(&file) >= 2));

    group.suspend().expect("the group is suspended");
    let held = lines(&file);
    thread::sleep(HELD_FOR);
    let still = lines(&file);
    group.resume().expect("the group resumes");
    let moved_on = wait_until(Duration::from_secs(10), || lines(&file) > still);
    let _ = group.terminate();

    assert_eq!(still, held, "nothing moves while suspended");
    assert!(moved_on, "the count goes on once resumed");
}

/// So that nothing it starts can be left out of the group.
#[test]
fn a_process_held_back_joins_its_group_before_it_runs() {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "grup-bekleyen");
    let file = dir.join("sayac.txt");
    let mut command = counting_shell(&dir);
    ProcessGroup::hold_back(&mut command);
    let shell = Shell(command.spawn().expect("the shell starts"));
    // On Unix the group is set before the program runs, so it need not wait.
    if cfg!(windows) {
        thread::sleep(Duration::from_secs(1));
        assert_eq!(lines(&file), 0, "nothing runs before it is let go");
    }

    let group = ProcessGroup::let_go(shell.0.id())
        .expect("the shell is let go")
        .expect("groups exist here");

    let ran = wait_until(Duration::from_secs(20), || lines(&file) >= 2);
    let held = !group.is_empty().expect("the group can be asked");
    let _ = group.terminate();
    assert!(ran, "it runs once let go");
    assert!(held, "it is in the group");
}

#[test]
fn a_process_that_is_not_running_cannot_be_let_go() {
    assert!(ProcessGroup::let_go(u32::MAX - 1).is_err());
}

#[test]
fn a_process_that_is_not_running_cannot_join() {
    let group = ProcessGroup::new().expect("groups exist here");

    assert!(group.add(u32::MAX - 1).is_err());
}

#[test]
fn ending_a_suspended_group_ends_every_process_in_it() {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "grup-son");
    let file = dir.join("sayac.txt");
    let mut shell = counting_tree(&dir);
    let group = ProcessGroup::holding(shell.0.id()).expect("the shell joins a group");
    assert!(wait_until(Duration::from_secs(20), || lines(&file) >= 2));
    group.suspend().expect("the group is suspended");

    group.terminate().expect("the group is ended");

    let exited = wait_until(Duration::from_secs(10), || {
        matches!(shell.0.try_wait(), Ok(Some(_)))
    });
    assert!(exited, "the process ends even while suspended");
    let emptied = wait_until(Duration::from_secs(10), || {
        group.is_empty().expect("the group can be asked")
    });
    assert!(emptied, "nothing it started is left");
}

/// The system closes what a process holds when it ends in any way, so this
/// is what happens when Phoenix is killed.
#[cfg(windows)]
#[test]
fn group_that_ends_with_us_leaves_no_process_when_it_is_let_go() {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "grup-bizimle");
    let file = dir.join("sayac.txt");
    let mut shell = counting_tree(&dir);
    let group = ProcessGroup::holding(shell.0.id()).expect("the shell joins a group");
    group.end_with_us().expect("the group is tied to us");
    assert!(wait_until(Duration::from_secs(20), || lines(&file) >= 2));

    drop(group);

    let exited = wait_until(Duration::from_secs(10), || {
        matches!(shell.0.try_wait(), Ok(Some(_)))
    });
    assert!(exited, "the shell ends with the group");
    let counted = lines(&file);
    thread::sleep(HELD_FOR);
    assert_eq!(lines(&file), counted, "nothing it started goes on");
}

/// Phoenix must never signal the group it runs in itself.
#[cfg(unix)]
#[test]
fn a_process_in_its_parents_group_cannot_join() {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "grup-ebeveyn");
    let shell = Shell(counting_shell(&dir).spawn().expect("sh starts"));

    let joined = ProcessGroup::holding(shell.0.id());

    assert!(joined.is_err());
}
