//! What the phone keeps: its own key, and where its computer is. Android gives
//! every app a folder no other one can read, and puts this file back when the
//! app is installed again. It may put it on another phone as well, which is
//! not to become a second one of this.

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
    /// The phone that keeps this. An app before the backup wrote none.
    #[serde(default)]
    phone: Option<String>,
}

impl Saved {
    fn new() -> Self {
        Self {
            key: DeviceKey::generate().to_bytes(),
            computer: None,
            phone: None,
        }
    }

    /// Whether `phone` is the one that kept it. Nothing speaks against it
    /// while one of the two is not known.
    fn is_of(&self, phone: Option<&str>) -> bool {
        match (self.phone.as_deref(), phone) {
            (Some(kept_by), Some(phone)) => kept_by == phone,
            _ => true,
        }
    }
}

pub struct Kept {
    folder: PathBuf,
    saved: Saved,
}

impl Kept {
    /// What cannot be read is as on a new phone: it has to be paired anew. So
    /// is what another phone than `phone` kept, which is how the app calls the
    /// phone it runs on.
    pub fn open(folder: &Path, phone: Option<&str>) -> io::Result<Self> {
        fs::create_dir_all(folder)?;
        let found: Option<Saved> = fs::read(folder.join(FILE))
            .ok()
            .and_then(|bytes| serde_json::from_slice(&bytes).ok());
        let own = found.filter(|saved| saved.is_of(phone));
        let is_as_kept = own
            .as_ref()
            .is_some_and(|saved| phone.is_none() || saved.phone.as_deref() == phone);
        let mut saved = own.unwrap_or_else(Saved::new);
        if phone.is_some() {
            saved.phone = phone.map(str::to_owned);
        }
        let kept = Self {
            folder: folder.to_owned(),
            saved,
        };
        if !is_as_kept {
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
