//! Measures this computer for the control room, only while it asks.

use phoenix_protocol::{AgentUse, AmountUsed, ComputerUsage, GpuUse};
use phoenix_telemetry::{Sample, Sampler, Usage};
use std::path::Path;
use std::sync::{Mutex, PoisonError};
use std::thread;
use std::time::{Duration, Instant};

/// Percentages compare two measurements. One this old says nothing about
/// now, so a new one is taken to compare with.
const STALE_AFTER: Duration = Duration::from_secs(5);
const FIRST_LOOK: Duration = Duration::from_millis(200);

#[derive(Default)]
pub(crate) struct Computer(Mutex<Option<Measuring>>);

struct Measuring {
    sampler: Sampler,
    last: Option<Instant>,
}

impl Computer {
    /// Takes a moment, longer the first time; not for an async thread.
    pub fn usage(&self, agents: &[(String, u32)], disk_of: &Path) -> ComputerUsage {
        let mut measuring = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        let measuring = measuring.get_or_insert_with(|| Measuring {
            sampler: Sampler::new(),
            last: None,
        });
        let roots: Vec<u32> = agents.iter().map(|(_, process)| *process).collect();
        if measuring
            .last
            .is_none_or(|last| last.elapsed() > STALE_AFTER)
        {
            measuring.sampler.sample(&roots, disk_of);
            thread::sleep(FIRST_LOOK);
        }
        let sample = measuring.sampler.sample(&roots, disk_of);
        measuring.last = Some(Instant::now());
        reported(sample, agents)
    }
}

fn reported(sample: Sample, agents: &[(String, u32)]) -> ComputerUsage {
    let session_of = |root: u32| {
        agents
            .iter()
            .find(|(_, process)| *process == root)
            .map(|(session_id, _)| session_id.clone())
    };
    ComputerUsage {
        cpu_percent: sample.cpu_percent,
        cores: sample.cores,
        memory: sample.memory.map(amount),
        disk: sample.disk.map(amount),
        gpus: sample
            .gpus
            .into_iter()
            .map(|gpu| GpuUse {
                name: gpu.name,
                percent: gpu.percent,
            })
            .collect(),
        agents: sample
            .agents
            .into_iter()
            .filter_map(|agent| {
                Some(AgentUse {
                    session_id: session_of(agent.root)?,
                    cpu_percent: agent.cpu_percent,
                    memory_bytes: agent.memory,
                    processes: u32::try_from(agent.processes).unwrap_or(u32::MAX),
                    running_for_ms: u64::try_from(agent.running_for.as_millis())
                        .unwrap_or(u64::MAX),
                })
            })
            .collect(),
    }
}

fn amount(usage: Usage) -> AmountUsed {
    AmountUsed {
        used_bytes: usage.used,
        total_bytes: usage.total,
    }
}
