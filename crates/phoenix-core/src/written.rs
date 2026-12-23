//! The files an agent's editing tools changed, as its record shows them. What
//! a command did is not among them.

use phoenix_permission::named_for_writing;
use phoenix_protocol::EventKind;
use std::collections::HashMap;
use std::path::{Path, PathBuf};

/// Goes through a record and gathers the files, each once.
#[derive(Default)]
pub(crate) struct Written {
    /// The files are given as this folder knows them.
    project: Option<PathBuf>,
    begun: HashMap<String, Vec<String>>,
    files: Vec<String>,
}

impl Written {
    pub fn below(project: Option<PathBuf>) -> Self {
        Self {
            project,
            ..Self::default()
        }
    }

    pub fn see(&mut self, kind: &EventKind) {
        match kind {
            EventKind::ToolStarted {
                tool_use_id,
                tool,
                input,
            } => {
                let named = named_for_writing(tool, input);
                self.begun.insert(tool_use_id.clone(), named);
            }
            // One that was refused or failed changed nothing.
            EventKind::ToolFinished {
                tool_use_id,
                is_error: false,
                ..
            } => {
                for file in self.begun.remove(tool_use_id).unwrap_or_default() {
                    let file = self.as_the_project_knows(&file);
                    if !self.files.contains(&file) {
                        self.files.push(file);
                    }
                }
            }
            _ => {}
        }
    }

    /// The files seen since the last time.
    pub fn take(&mut self) -> Vec<String> {
        std::mem::take(&mut self.files)
    }

    /// One elsewhere keeps its whole path.
    fn as_the_project_knows(&self, file: &str) -> String {
        let project = self.project.as_deref();
        let inside = project.and_then(|project| Path::new(file).strip_prefix(project).ok());
        inside.map_or_else(|| file.to_owned(), |file| file.display().to_string())
    }
}
