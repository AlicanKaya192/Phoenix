//! Pictures of windows on their way to an agent. The user takes one, looks at
//! it and sends it with a message. It lives in memory until then, and neither
//! the record nor any file holds it.

use crate::computer::{Computers, base64};
use crate::session::{lock, new_id};
use phoenix_protocol::{MOST_PICTURES, PictureWindow, SentPicture, TakenPicture};
use std::collections::VecDeque;
use std::path::Path;
use std::sync::{Arc, Mutex};

/// The longest side; the agents' models see no more of a larger one.
const LONGEST_SIDE: u32 = 1_568;
/// Taken and not sent: the oldest is let go of first.
const MOST_KEPT: usize = 12;

#[derive(Debug)]
pub(crate) struct Picture {
    pub sent: SentPicture,
    /// A PNG, as base64.
    pub png: String,
}

#[derive(Default)]
pub(crate) struct Pictures {
    taken: Mutex<VecDeque<(String, Arc<Picture>)>>,
}

impl Pictures {
    /// The windows that can be pictured, front to back; `None` on a system
    /// where Phoenix cannot.
    pub fn windows(computers: &Computers) -> Option<Vec<PictureWindow>> {
        let desktop = computers.desktop()?;
        let windows = desktop.windows().into_iter();
        Some(
            windows
                .filter(|window| desktop.place_of(window.handle).is_some())
                .map(|window| PictureWindow {
                    id: window.handle.to_string(),
                    program: called(&window.program),
                    title: window.title,
                })
                .collect(),
        )
    }

    /// `None` when the window is gone or cannot be drawn.
    pub fn take(&self, computers: &Computers, window: &str) -> Option<TakenPicture> {
        let desktop = computers.desktop()?;
        // Only one of the windows that are there, never any other handle.
        let window = desktop
            .windows()
            .into_iter()
            .find(|open| open.handle.to_string() == window)?;
        let picture = desktop.picture(window.handle, LONGEST_SIDE).ok()?;
        let (program, png) = (called(&window.program), base64(&picture.png));
        let id = new_id();
        let kept = Picture {
            sent: SentPicture {
                program: program.clone(),
                width: picture.width,
                height: picture.height,
            },
            png: png.clone(),
        };
        let mut taken = lock(&self.taken);
        taken.push_back((id.clone(), Arc::new(kept)));
        while taken.len() > MOST_KEPT {
            taken.pop_front();
        }
        Some(TakenPicture {
            id,
            program,
            title: window.title,
            width: picture.width,
            height: picture.height,
            png,
        })
    }

    /// The pictures by their ids; `None` when one of them is not there or
    /// they are too many. They stay until [`Self::forget`].
    pub fn named(&self, ids: &[String]) -> Option<Vec<Arc<Picture>>> {
        if ids.len() > MOST_PICTURES {
            return None;
        }
        let taken = lock(&self.taken);
        ids.iter()
            .map(|id| {
                let (_, picture) = taken.iter().find(|(taken, _)| taken == id)?;
                Some(Arc::clone(picture))
            })
            .collect()
    }

    /// Lets go of what was sent, or what the user took out of the message.
    pub fn forget(&self, ids: &[String]) {
        lock(&self.taken).retain(|(id, _)| !ids.contains(id));
    }
}

fn called(program: &Path) -> String {
    let name = program.file_stem().unwrap_or_default();
    name.to_string_lossy().into_owned()
}
