//! The recipes: files of this computer that say what agents do step by step.
//!
//! One runs only as the user has approved it: the approval is kept with the
//! fingerprint of the file, so a file that somebody changed waits again. The
//! recipes it calls are approved each by itself.

mod plan;
mod read;

use crate::guidelines::is_one_line;
use crate::recorder::{Recorder, now_ms};
use crate::session::{lock, new_id};
use phoenix_git::{is_link, look};
use phoenix_protocol::{
    LARGEST_RECIPE, MOST_RECIPE_DEPTH, MOST_RECIPES, Recipe, RecipeProblem, RecipeRefusal,
    RecipeUse, USUAL_RECIPE_DEPTH,
};
use phoenix_store::{StoreError, mask_secrets};
pub(crate) use plan::Work;
use plan::{Values, plan};
use read::{BadLine, Written, read};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use std::fs;
use std::io::{self, Read};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

/// The store's name for the approvals and the depth.
pub(crate) const RECIPES: &str = "recipes";
const ENDING: &str = ".tarif.yaml";
const LONGEST_NAME: usize = 64;
/// Names Windows keeps for devices, with or without an ending.
const DEVICES: &[&str] = &["con", "prn", "aux", "nul"];

/// Why a request came to nothing.
#[derive(Debug, thiserror::Error)]
pub enum RecipeFault {
    #[error("refused: {0:?}")]
    Refused(RecipeRefusal),
    #[error(transparent)]
    Store(#[from] StoreError),
}

impl From<RecipeRefusal> for RecipeFault {
    fn from(refusal: RecipeRefusal) -> Self {
        Self::Refused(refusal)
    }
}

/// Why there is no plan to run.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum NoPlan {
    NoSuchRecipe,
    NotApproved,
    NoSuchValue,
    Problem(RecipeProblem),
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
struct Kept {
    /// The fingerprint the user has approved, by the name of the recipe.
    approved: BTreeMap<String, String>,
    depth: u32,
}

impl Default for Kept {
    fn default() -> Self {
        Self {
            approved: BTreeMap::new(),
            depth: USUAL_RECIPE_DEPTH,
        }
    }
}

/// The recipes' texts by their names, as the files are now.
type Files = BTreeMap<String, String>;

pub struct Recipes {
    recorder: Arc<Recorder>,
    /// Without one there are no recipes.
    folder: Option<PathBuf>,
    kept: Mutex<Kept>,
}

impl Recipes {
    pub(crate) fn new(recorder: Arc<Recorder>) -> Self {
        let saved = recorder.setting(RECIPES).ok().flatten();
        let kept = saved
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default();
        Self {
            recorder,
            folder: None,
            kept: Mutex::new(kept),
        }
    }

    pub(crate) fn keep_in(&mut self, folder: PathBuf) {
        self.folder = Some(folder);
    }

    pub fn folder(&self) -> String {
        let folder = self.folder.as_deref().unwrap_or(Path::new(""));
        folder.display().to_string()
    }

    pub fn depth(&self) -> u32 {
        lock(&self.kept).depth
    }

    /// Every recipe there is, by name, with what keeps it from running.
    pub fn all(&self) -> Vec<Recipe> {
        let files = self.files();
        files
            .iter()
            .map(|(name, text)| self.shown(name, text, &files))
            .collect()
    }

    /// What a file from elsewhere holds, and whether one here has its name.
    pub fn preview(&self, text: &str) -> Result<(Recipe, bool), RecipeRefusal> {
        if text.len() > LARGEST_RECIPE {
            return Err(RecipeRefusal::TooLong);
        }
        let mut files = self.files();
        // Shown with its problem, for the user to see which line it is.
        let name = read(text).map(|recipe| recipe.name).unwrap_or_default();
        let replaces = files.insert(name.clone(), text.to_owned()).is_some();
        Ok((self.shown(&name, text, &files), replaces))
    }

    /// Writes the file. What it says is approved by that no more than before.
    pub fn import(&self, text: &str) -> Result<(), RecipeRefusal> {
        if text.len() > LARGEST_RECIPE {
            return Err(RecipeRefusal::TooLong);
        }
        let written = read(text).map_err(|_| RecipeRefusal::Unreadable)?;
        let name = written.name;
        if !is_file_name(&name) {
            return Err(RecipeRefusal::BadName);
        }
        // Masked in the record, its steps would lack what they are about.
        if mask_secrets(text) != text {
            return Err(RecipeRefusal::HoldsSecret);
        }
        let files = self.files();
        if !files.contains_key(&name) && files.len() >= MOST_RECIPES {
            return Err(RecipeRefusal::TooMany);
        }
        let folder = self.folder.as_deref().ok_or(RecipeRefusal::NotKept)?;
        write(folder, &name, text).map_err(|failure| {
            eprintln!("phoenix: a recipe was not written: {failure}");
            RecipeRefusal::NotKept
        })
    }

    pub fn approve(&self, name: &str, shown: &str) -> Result<(), RecipeFault> {
        let files = self.files();
        let text = files.get(name).ok_or(RecipeRefusal::NoSuchRecipe)?;
        if fingerprint(text) != shown {
            return Err(RecipeRefusal::HasChanged.into());
        }
        if read(text).is_err() {
            return Err(RecipeRefusal::HasProblem.into());
        }
        self.keep(|kept| {
            kept.approved.insert(name.to_owned(), shown.to_owned());
        })?;
        Ok(())
    }

    /// Moves the file aside, below the recipes' folder: it can be put back by
    /// hand.
    pub fn remove(&self, name: &str) -> Result<(), RecipeFault> {
        let folder = self.folder.as_deref().ok_or(RecipeRefusal::NoSuchRecipe)?;
        if !self.files().contains_key(name) {
            return Err(RecipeRefusal::NoSuchRecipe.into());
        }
        let aside = folder.join("kaldirilan");
        let moved = fs::create_dir_all(&aside).and_then(|()| {
            fs::rename(
                folder.join(format!("{name}{ENDING}")),
                aside.join(format!("{name}-{}{ENDING}", now_ms())),
            )
        });
        moved.map_err(|_| RecipeRefusal::NotKept)?;
        self.keep(|kept| {
            kept.approved.remove(name);
        })?;
        Ok(())
    }

    pub fn set_depth(&self, depth: u32) -> Result<(), RecipeFault> {
        if !(1..=MOST_RECIPE_DEPTH).contains(&depth) {
            return Err(RecipeRefusal::BadDepth.into());
        }
        self.keep(|kept| kept.depth = depth)?;
        Ok(())
    }

    /// The steps to run now. Every recipe in it is as the user approved it.
    pub(crate) fn plan(&self, wanted: &RecipeUse) -> Result<Vec<Work>, NoPlan> {
        let files = self.files();
        let text = files.get(&wanted.name).ok_or(NoPlan::NoSuchRecipe)?;
        let written = written(&wanted.name, text).map_err(NoPlan::Problem)?;
        let is_known = |name: &String| written.parameters.iter().any(|it| it.name == *name);
        if !wanted.values.keys().all(is_known) {
            return Err(NoPlan::NoSuchValue);
        }
        let mut called = Vec::new();
        let steps = self.planned(&wanted.name, &wanted.values, &files, Some(&mut called));
        let (steps, _) = steps.map_err(NoPlan::Problem)?;
        let kept = lock(&self.kept);
        let is_approved = |name: &String| {
            kept.approved.get(name) == files.get(name).map(|it| fingerprint(it)).as_ref()
        };
        if called.iter().all(is_approved) {
            Ok(steps)
        } else {
            Err(NoPlan::NotApproved)
        }
    }

    fn planned(
        &self,
        name: &str,
        values: &Values,
        files: &Files,
        called: Option<&mut Vec<String>>,
    ) -> Result<(Vec<Work>, u32), RecipeProblem> {
        let names = Mutex::new(Vec::new());
        let planned = plan(name, values, self.depth(), &|name| {
            lock(&names).push(name.to_owned());
            let text = files.get(name).ok_or(RecipeProblem::MissingRecipe {
                name: name.to_owned(),
            })?;
            written(name, text)
        });
        if let Some(called) = called {
            *called = std::mem::take(&mut *lock(&names));
        }
        planned
    }

    fn shown(&self, name: &str, text: &str, files: &Files) -> Recipe {
        let fingerprint = fingerprint(text);
        let read = read(text).ok();
        let planned = self.planned(name, &Values::new(), files, None);
        let count = |steps: &[Work]| u32::try_from(steps.len()).unwrap_or(u32::MAX);
        let (step_count, depth) = planned
            .as_ref()
            .map_or((0, 0), |(steps, depth)| (count(steps), *depth));
        let (parameters, steps) = read.map(|it| (it.parameters, it.steps)).unwrap_or_default();
        Recipe {
            name: name.to_owned(),
            text: text.to_owned(),
            approved: lock(&self.kept).approved.get(name) == Some(&fingerprint),
            fingerprint,
            parameters,
            steps,
            step_count,
            depth,
            problem: planned.err(),
        }
    }

    fn files(&self) -> Files {
        let Some(entries) = self.folder.as_deref().and_then(|it| fs::read_dir(it).ok()) else {
            return Files::new();
        };
        entries
            .flatten()
            .filter_map(|entry| {
                let file = entry.file_name().into_string().ok()?;
                let name = file.strip_suffix(ENDING)?;
                is_file_name(name).then_some(())?;
                Some((name.to_owned(), text_of(&entry.path())?))
            })
            .take(MOST_RECIPES)
            .collect()
    }

    fn keep(&self, change: impl FnOnce(&mut Kept)) -> Result<(), StoreError> {
        let mut kept = lock(&self.kept);
        let mut now = kept.clone();
        change(&mut now);
        if now != *kept {
            let saved = serde_json::to_string(&now).expect("approvals serialise");
            self.recorder.set_setting(RECIPES, &saved)?;
            *kept = now;
        }
        Ok(())
    }
}

/// The recipe of a file, which has to go by the name of the file.
fn written(name: &str, text: &str) -> Result<Written, RecipeProblem> {
    let written = read(text).map_err(|BadLine(line)| RecipeProblem::Unreadable { line })?;
    if written.name != name {
        return Err(RecipeProblem::Unreadable { line: 1 });
    }
    if mask_secrets(text) != text {
        return Err(RecipeProblem::HoldsSecret);
    }
    Ok(written)
}

/// Its text; `None` for what is no file of a recipe's size.
fn text_of(path: &Path) -> Option<String> {
    let metadata = look(path).ok().flatten()?;
    if is_link(&metadata) || !metadata.is_file() {
        return None;
    }
    let most = u64::try_from(LARGEST_RECIPE).unwrap_or(u64::MAX);
    let mut text = String::new();
    let file = fs::File::open(path).ok()?;
    let read = file.take(most + 1).read_to_string(&mut text).ok()?;
    (read <= LARGEST_RECIPE).then_some(text)
}

/// Written whole or not at all.
fn write(folder: &Path, name: &str, text: &str) -> io::Result<()> {
    fs::create_dir_all(folder)?;
    let on_the_way = folder.join(format!("{}.tmp", new_id()));
    let done = fs::write(&on_the_way, text)
        .and_then(|()| fs::rename(&on_the_way, folder.join(format!("{name}{ENDING}"))));
    if done.is_err() {
        // Our own half of a file.
        let _ = fs::remove_file(&on_the_way);
    }
    done
}

/// Lower case only, as Windows takes two cases for one file.
fn is_file_name(name: &str) -> bool {
    let is_plain = |char: char| char.is_alphanumeric() || matches!(char, '-' | '_');
    !name.is_empty()
        && name.chars().count() <= LONGEST_NAME
        && is_one_line(name)
        && name.chars().all(is_plain)
        && name.to_lowercase() == name
        && !DEVICES.contains(&name)
}

fn fingerprint(text: &str) -> String {
    let digest = Sha256::digest(text.as_bytes());
    digest.iter().map(|byte| format!("{byte:02x}")).collect()
}

#[cfg(test)]
mod tests;
