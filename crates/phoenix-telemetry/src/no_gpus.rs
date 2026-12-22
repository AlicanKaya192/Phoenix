//! Systems that tell a card's use only through its maker's library, or not
//! under a name to show, report no cards.

use crate::usage::GpuReading;

pub struct Gpus;

impl Gpus {
    pub fn find() -> Self {
        Self
    }

    pub fn read(&mut self) -> Vec<GpuReading> {
        Vec::new()
    }
}
