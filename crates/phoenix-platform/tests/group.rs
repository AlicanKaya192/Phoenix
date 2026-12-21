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
fn counting_tree(dir: &Path) -> Child {
    Command::new("cmd")
        .args([
            "/c",
            "for /l %i in (1,1,600) do @(echo %i>>sayac.txt & ping -n 2 127.0.0.1 >nul)",
        ])
        .current_dir(dir)
        .stdout(Stdio::null())
        .spawn()
        .expect("cmd starts")
}

/// As on Windows; the shell leads its own process group, as an agent does.
#[cfg(unix)]
fn counting_tree(dir: &Path) -> Child {
    use std::os::unix::process::CommandExt;
    counting_shell(dir)
        .process_group(0)
        .spawn()
        .expect("sh starts")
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
    let mut child = counting_tree(&dir);
    let group = ProcessGroup::new().expect("groups exist here");
    group.add(child.id()).expect("the shell joins the group");
    assert!(wait_until(Duration::from_secs(20), || lines(&file) >= 2));

    group.suspend().expect("the group is suspended");
    let held = lines(&file);
    thread::sleep(HELD_FOR);
    let still = lines(&file);
    group.resume().expect("the group resumes");
    let moved_on = wait_until(Duration::from_secs(10), || lines(&file) > still);
    let _ = group.terminate();
    let _ = child.wait();

    assert_eq!(still, held, "nothing moves while suspended");
    assert!(moved_on, "the count goes on once resumed");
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
    let mut child = counting_tree(&dir);
    let group = ProcessGroup::holding(child.id()).expect("the shell joins a group");
    assert!(wait_until(Duration::from_secs(20), || lines(&file) >= 2));
    group.suspend().expect("the group is suspended");

    group.terminate().expect("the group is ended");

    let exited = wait_until(Duration::from_secs(10), || {
        matches!(child.try_wait(), Ok(Some(_)))
    });
    assert!(exited, "the process ends even while suspended");
    let emptied = wait_until(Duration::from_secs(10), || {
        group.is_empty().expect("the group can be asked")
    });
    assert!(emptied, "nothing it started is left");
}

/// Phoenix must never signal the group it runs in itself.
#[cfg(unix)]
#[test]
fn a_process_in_its_parents_group_cannot_join() {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "grup-ebeveyn");
    let mut child = counting_shell(&dir).spawn().expect("sh starts");

    let joined = ProcessGroup::holding(child.id());
    let _ = child.kill();
    let _ = child.wait();

    assert!(joined.is_err());
}
