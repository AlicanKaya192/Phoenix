//! Measuring the computer the tests run on, and processes started for it.

use phoenix_telemetry::{AgentUsage, Sample, Sampler, Usage};
use std::hint::black_box;
use std::io::{self, Read};
use std::path::Path;
use std::process::{Child, Command, Stdio};
use std::time::{Duration, Instant};
use std::{env, process, thread};

/// Set for the processes these tests start from their own program.
const ROLE: &str = "PHOENIX_TELEMETRY_ROLE";
const AGENT: &str = "agent";
const TOOL: &str = "tool";

/// Memory each started process fills.
const FILLED: usize = 32 * 1024 * 1024;
/// An agent and the tool it starts.
const STARTED_PROCESSES: usize = 2;
/// The share of the memory they fill that must be seen; the system may move
/// some of it to disk when memory is short.
const SEEN_MEMORY: u64 = (STARTED_PROCESSES * FILLED / 2) as u64;

const BETWEEN_SAMPLES: Duration = Duration::from_millis(200);
/// Generous, for a computer busy with other work.
const PATIENCE: Duration = Duration::from_secs(60);
const SLOWEST_SAMPLE: Duration = Duration::from_secs(1);
/// Started processes end by themselves after this even if all else fails.
const LONGEST_LIFE: Duration = Duration::from_secs(300);

/// A started process that ends with the test, passed or not. What it
/// started in turn ends when it does.
struct Started(Child);

impl Started {
    fn new(role: &str) -> Self {
        let mut command = Command::new(env::current_exe().expect("the test has a program"));
        command
            .args(["started_process", "--exact", "--ignored"])
            .env(ROLE, role)
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        without_console(&mut command);
        Self(command.spawn().expect("the test program starts again"))
    }

    fn pid(&self) -> u32 {
        self.0.id()
    }

    fn end(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

impl Drop for Started {
    fn drop(&mut self) {
        self.end();
    }
}

/// Windows may start a console host for a program that has a console, which
/// would be one more process to count.
#[cfg(windows)]
fn without_console(command: &mut Command) {
    use std::os::windows::process::CommandExt;
    const DETACHED_PROCESS: u32 = 0x8;
    command.creation_flags(DETACHED_PROCESS);
}

#[cfg(unix)]
fn without_console(_command: &mut Command) {}

/// Not a test: what the processes started here run. It works and holds
/// memory until the pipe from the process that started it closes.
#[test]
#[ignore = "started by the other tests"]
fn started_process() {
    let Ok(role) = env::var(ROLE) else { return };
    thread::spawn(|| {
        let _ = io::stdin().read(&mut [0]);
        process::exit(0);
    });
    let _tool = (role == AGENT).then(|| Started::new(TOOL));
    let memory = black_box(vec![1u8; FILLED]);
    let started = Instant::now();
    while started.elapsed() < LONGEST_LIFE {
        black_box(memory.iter().map(|byte| u64::from(*byte)).sum::<u64>());
    }
}

fn here() -> &'static Path {
    Path::new(env!("CARGO_MANIFEST_DIR"))
}

/// Samples until `wanted` finds what it looks for.
fn sample_until<T>(
    sampler: &mut Sampler,
    roots: &[u32],
    mut wanted: impl FnMut(&Sample) -> Option<T>,
) -> T {
    let started = Instant::now();
    loop {
        let sample = sampler.sample(roots, here());
        if let Some(found) = wanted(&sample) {
            return found;
        }
        assert!(started.elapsed() < PATIENCE, "still not seen: {sample:?}");
        thread::sleep(BETWEEN_SAMPLES);
    }
}

fn agent(sample: &Sample, root: u32) -> Option<&AgentUsage> {
    sample.agents.iter().find(|agent| agent.root == root)
}

fn assert_plausible(usage: Option<Usage>) {
    let usage = usage.expect("it can be measured");
    assert!(usage.used > 0 && usage.used <= usage.total, "{usage:?}");
}

#[test]
fn memory_disk_and_cores_are_known_from_the_first_sample() {
    let sample = Sampler::new().sample(&[], here());

    let threads = thread::available_parallelism().map_or(usize::MAX, usize::from);
    let cores = sample.cores.expect("the cores can be counted");
    assert!(cores > 0 && cores as usize <= threads, "{cores}");
    assert_plausible(sample.memory);
    assert_plausible(sample.disk);
}

#[test]
fn processor_use_is_known_from_the_second_sample_on() {
    let mut sampler = Sampler::new();
    assert_eq!(sampler.sample(&[], here()).cpu_percent, None);
    let _busy = Started::new(TOOL);

    let percent = sample_until(&mut sampler, &[], |sample| {
        sample.cpu_percent.filter(|percent| *percent > 0.0)
    });

    assert!(percent <= 100.0, "{percent}");
}

#[test]
fn an_agent_is_measured_with_what_it_started() {
    let started = Started::new(AGENT);
    let root = started.pid();
    let mut sampler = Sampler::new();
    let threads = thread::available_parallelism().map_or(1, usize::from);
    // Each of the two keeps one thread busy; room for one more, because the
    // counters are not read at the same instant.
    let most = 100.0 * (STARTED_PROCESSES + 1) as f64 / threads as f64;

    let usage = sample_until(&mut sampler, &[root], |sample| {
        let usage = agent(sample, root)?;
        let is_working = usage
            .cpu_percent
            .is_some_and(|percent| percent > 0.0 && percent <= most);
        (is_working && usage.memory >= SEEN_MEMORY && usage.processes == STARTED_PROCESSES)
            .then(|| usage.clone())
    });

    assert!(usage.running_for > Duration::ZERO);
    assert!(usage.running_for < PATIENCE * 2, "{:?}", usage.running_for);
}

#[test]
fn an_agent_has_no_processor_use_in_the_first_sample() {
    let started = Started::new(TOOL);

    let sample = Sampler::new().sample(&[started.pid()], here());

    let usage = agent(&sample, started.pid()).expect("it is running");
    assert_eq!(usage.cpu_percent, None);
    assert_eq!(usage.processes, 1);
}

#[test]
fn an_agent_that_has_ended_is_missing_and_the_others_stay() {
    let mut ended = Started::new(TOOL);
    let running = Started::new(TOOL);
    let roots = [u32::MAX - 1, ended.pid(), running.pid()];
    let mut sampler = Sampler::new();
    sampler.sample(&roots, here());

    ended.end();

    sample_until(&mut sampler, &roots, |sample| {
        let [only] = &sample.agents[..] else {
            return None;
        };
        (only.root == running.pid()).then_some(())
    });
}

#[test]
fn a_folder_that_does_not_exist_has_no_disk() {
    let sample = Sampler::new().sample(&[], &here().join("no-such-folder"));

    assert_eq!(sample.disk, None);
}

#[cfg(windows)]
#[test]
fn a_folder_written_the_long_way_is_on_the_same_disk() {
    let long = here().canonicalize().expect("the folder exists");
    let mut sampler = Sampler::new();

    let total = |disk: Option<Usage>| disk.map(|usage| usage.total);
    let written_long = total(sampler.sample(&[], &long).disk);

    assert!(written_long.is_some());
    assert_eq!(written_long, total(sampler.sample(&[], here()).disk));
}

#[test]
fn graphics_cards_have_a_name_and_a_share() {
    let mut sampler = Sampler::new();
    let first = sampler.sample(&[], here());
    thread::sleep(BETWEEN_SAMPLES);
    let second = sampler.sample(&[], here());

    assert!(first.gpus.iter().all(|gpu| gpu.percent.is_none()));
    assert!(second.gpus.iter().all(|gpu| {
        let is_share = gpu
            .percent
            .is_none_or(|percent| (0.0..=100.0).contains(&percent));
        !gpu.name.is_empty() && is_share
    }));
}

/// Prints what it measured with `--nocapture`.
#[test]
fn a_sample_is_quick() {
    let started = Started::new(AGENT);
    let mut sampler = Sampler::new();
    let mut times: Vec<Duration> = (0..20)
        .map(|_| {
            let begun = Instant::now();
            sampler.sample(&[started.pid(), process::id()], here());
            begun.elapsed()
        })
        .collect();
    times.sort_unstable();

    println!(
        "fastest {:?}, middle {:?}, slowest {:?}",
        times[0], times[10], times[19]
    );
    let sample = sampler.sample(&[started.pid()], here());
    println!("{sample:#?}");
    assert!(agent(&sample, started.pid()).is_some(), "it did measure");
    assert!(times[10] < SLOWEST_SAMPLE, "{times:?}");
}

#[test]
fn a_sampler_can_be_used_on_another_thread() {
    let mut sampler = Sampler::new();

    let sample = thread::spawn(move || sampler.sample(&[], here()));

    assert!(sample.join().expect("it measures").memory.is_some());
}
