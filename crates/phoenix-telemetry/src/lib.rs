//! What the control room shows about this computer: processor, memory, disk
//! and graphics use, and what each agent uses with everything it started.
//!
//! Only numbers and the graphics card's model name leave this crate.
//! Command lines, user and computer names, addresses and serial numbers are
//! never asked for; the process names some systems return along with the
//! ids are dropped unread.

mod lineage;
#[cfg(any(target_os = "linux", test))]
mod proc_text;
mod usage;

#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "macos")]
mod macos;
#[cfg(not(windows))]
mod no_gpus;
#[cfg(windows)]
mod windows;

#[cfg(target_os = "linux")]
use linux as platform;
#[cfg(target_os = "macos")]
use macos as platform;
#[cfg(windows)]
use windows as platform;

use lineage::family;
use std::collections::HashMap;
use std::path::Path;
use std::time::{Duration, Instant};
use usage::{CpuTimes, GpuReading, Reading, Round, cpu_spent, gpu_percent, percent};

/// This computer at one moment. What cannot be measured is `None`, or
/// missing from its list; nothing is estimated.
#[derive(Clone, Debug, PartialEq)]
pub struct Sample {
    /// Use of all processors together since the previous sample, 0 to 100.
    pub cpu_percent: Option<f64>,
    /// Physical cores, not the threads they run at once.
    pub cores: Option<u32>,
    pub memory: Option<Usage>,
    /// The disk that holds the folder asked about.
    pub disk: Option<Usage>,
    /// Empty where the system does not tell.
    pub gpus: Vec<GpuUsage>,
    /// In the order asked for. An agent that has ended, or that cannot be
    /// read, is missing.
    pub agents: Vec<AgentUsage>,
}

/// An amount in bytes.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Usage {
    pub used: u64,
    pub total: u64,
}

#[derive(Clone, Debug, PartialEq)]
pub struct GpuUsage {
    /// The model, such as "NVIDIA GeForce RTX 5070".
    pub name: String,
    /// Use of its busiest engine since the previous sample, 0 to 100.
    pub percent: Option<f64>,
}

/// What a process and everything it started use together.
#[derive(Clone, Debug, PartialEq)]
pub struct AgentUsage {
    pub root: u32,
    /// The share of all processors together since the previous sample, on
    /// the same scale as `Sample::cpu_percent`.
    pub cpu_percent: Option<f64>,
    /// Bytes of memory that belong to these processes alone; memory they
    /// share with others is not counted.
    pub memory: u64,
    /// The root included.
    pub processes: usize,
    /// How long ago the root started.
    pub running_for: Duration,
}

/// Measures this computer, and compares each measurement with the last one.
pub struct Sampler {
    cores: Option<u32>,
    gpus: platform::Gpus,
    last: Option<Counters>,
}

/// The running totals a sample leaves behind for the next one.
struct Counters {
    cpu: Option<CpuTimes>,
    processes: Round,
    gpus: Vec<GpuReading>,
    gpus_read: Instant,
}

impl Sampler {
    /// Finds what does not change while Phoenix runs. The first sample has
    /// nothing to compare with, so it holds no percentages.
    pub fn new() -> Self {
        Self {
            cores: platform::cores(),
            gpus: platform::Gpus::find(),
            last: None,
        }
    }

    /// Measures now. `agent_roots` are processes Phoenix started and still
    /// holds, so that their ids cannot have passed to others; an agent
    /// started by another one is also part of that one. `disk_of` is an
    /// existing folder.
    pub fn sample(&mut self, agent_roots: &[u32], disk_of: &Path) -> Sample {
        let now = Counters {
            cpu: platform::cpu_times(),
            gpus: self.gpus.read(),
            gpus_read: Instant::now(),
            processes: Round::default(),
        };
        let last = self.last.take();
        let passed = last
            .as_ref()
            .and_then(|last| Some(now.cpu?.since(last.cpu?)));
        let (agents, processes) = measure_agents(agent_roots, last.as_ref(), passed);
        let sample = Sample {
            cpu_percent: passed.and_then(|passed| percent(passed.busy, passed.total)),
            cores: self.cores,
            memory: platform::memory(),
            disk: platform::disk(disk_of),
            gpus: gpu_usage(&now, last.as_ref()),
            agents,
        };
        self.last = Some(Counters { processes, ..now });
        sample
    }
}

impl Default for Sampler {
    fn default() -> Self {
        Self::new()
    }
}

/// `passed` is the time of all processors since the `last` sample.
fn measure_agents(
    roots: &[u32],
    last: Option<&Counters>,
    passed: Option<CpuTimes>,
) -> (Vec<AgentUsage>, Round) {
    let Some(at) = platform::now().filter(|_| !roots.is_empty()) else {
        return (Vec::new(), Round::default());
    };
    let processes = platform::processes();
    // Agents may share processes; each is read once.
    let mut read: HashMap<u32, Option<Reading>> = HashMap::new();
    let mut agents = Vec::new();
    for &root in roots {
        let family: Vec<(u32, Reading)> = family(root, &processes, |pid| {
            let reading = read.entry(pid).or_insert_with(|| platform::read(pid));
            reading.map(|reading| reading.started)
        })
        .into_iter()
        .filter_map(|pid| Some((pid, read[&pid]?)))
        .collect();
        // The root comes first.
        let Some((_, root_reading)) = family.first() else {
            continue;
        };
        let spent = last.and_then(|last| cpu_spent(root, &family, &last.processes));
        agents.push(AgentUsage {
            root,
            cpu_percent: spent
                .zip(passed)
                .and_then(|(spent, passed)| percent(spent, passed.total)),
            memory: family.iter().map(|(_, reading)| reading.memory).sum(),
            processes: family.len(),
            running_for: at.saturating_sub(root_reading.started),
        });
    }
    let readings = read
        .into_iter()
        .filter_map(|(pid, reading)| Some((pid, reading?)))
        .collect();
    (agents, Round { at, readings })
}

fn gpu_usage(now: &Counters, last: Option<&Counters>) -> Vec<GpuUsage> {
    now.gpus
        .iter()
        .map(|gpu| GpuUsage {
            name: gpu.name.clone(),
            percent: last.and_then(|last| {
                let elapsed = now.gpus_read.duration_since(last.gpus_read);
                gpu_percent(gpu, &last.gpus, elapsed)
            }),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::platform;

    /// Idle time mistaken for work would make them equal.
    #[test]
    fn the_processors_have_worked_and_rested_since_the_system_started() {
        let times = platform::cpu_times().expect("the times can be read");

        assert!(!times.busy.is_zero());
        assert!(times.busy < times.total);
    }
}
