//! What the phone keeps: its own key, and where its computer is. Android gives
//! every app a folder no other one can read.

use phoenix_link::{DeviceId, DeviceKey};
use serde::{Deserialize, Serialize};
use std::fs;
use std::io;
use std::net::SocketAddrV4;
use std::path::{Path, PathBuf};

const FILE: &str = "phone.json";
/// Written first, so that a phone that dies meanwhile keeps the old one.
const NEW_FILE: &str = "phone.json.new";

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Computer {
    pub id: DeviceId,
    pub name: String,
    pub addresses: Vec<SocketAddrV4>,
}

#[derive(Serialize, Deserialize)]
struct Saved {
    key: [u8; 32],
    computer: Option<Computer>,
}

pub struct Kept {
    folder: PathBuf,
    saved: Saved,
}

impl Kept {
    /// What cannot be read is as on a new phone: it has to be paired anew.
    pub fn open(folder: &Path) -> io::Result<Self> {
        fs::create_dir_all(folder)?;
        let found = fs::read(folder.join(FILE))
            .ok()
            .and_then(|bytes| serde_json::from_slice(&bytes).ok());
        let is_new = found.is_none();
        let kept = Self {
            folder: folder.to_owned(),
            saved: found.unwrap_or_else(|| Saved {
                key: DeviceKey::generate().to_bytes(),
                computer: None,
            }),
        };
        if is_new {
            kept.save()?;
        }
        Ok(kept)
    }

    pub fn key(&self) -> DeviceKey {
        DeviceKey::from_bytes(&self.saved.key)
    }

    pub fn computer(&self) -> Option<&Computer> {
        self.saved.computer.as_ref()
    }

    pub fn set_computer(&mut self, computer: Option<Computer>) -> io::Result<()> {
        self.saved.computer = computer;
        self.save()
    }

    fn save(&self) -> io::Result<()> {
        let bytes = serde_json::to_vec(&self.saved)?;
        fs::write(self.folder.join(NEW_FILE), bytes)?;
        fs::rename(self.folder.join(NEW_FILE), self.folder.join(FILE))
    }
}
