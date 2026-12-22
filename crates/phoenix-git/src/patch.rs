//! Reading what `git diff --raw --numstat --patch -z` writes. The content
//! of the files is only carried along, never acted on.

use crate::secrets::is_secret;
use std::collections::HashMap;
use std::io::{self, BufRead};

/// Lines shown of one file; the rest is counted and left out.
pub const MAX_LINES_PER_FILE: usize = 5_000;
/// Lines shown of all files together.
const MAX_LINES: usize = 50_000;
/// Bytes shown of one line; generated files can be one line of megabytes.
const MAX_LINE_BYTES: usize = 4_096;
const TYPE_CHANGED: &str = "T";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ChangeKind {
    Added,
    Modified,
    Removed,
    Renamed,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FileDiff {
    /// Below the root of the repository, with `/` between folders.
    pub path: String,
    /// Where a renamed file was before.
    pub old_path: Option<String>,
    pub status: ChangeKind,
    pub added: u32,
    pub removed: u32,
    pub binary: bool,
    /// The file holds keys or passwords: its content is not here.
    pub hidden: bool,
    /// Some lines, or the ends of some, were left out.
    pub truncated: bool,
    pub hunks: Vec<Hunk>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Hunk {
    pub old_start: u32,
    pub old_count: u32,
    pub new_start: u32,
    pub new_count: u32,
    /// The function or section the hunk lies in, where git knows it.
    pub heading: String,
    pub lines: Vec<Line>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Line {
    pub old_line: Option<u32>,
    pub new_line: Option<u32>,
    pub kind: LineKind,
    /// Without its line feed; a carriage return before it is kept.
    pub text: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LineKind {
    Context,
    Added,
    Removed,
    /// Says that the line before it ends the file without a line feed.
    NoFinalNewline,
}

/// How many more lines may be shown.
pub(crate) struct LineBudget(usize);

impl LineBudget {
    pub fn new() -> Self {
        Self(MAX_LINES)
    }
}

/// One file of the `--raw` and `--numstat` lists.
pub(crate) struct Change {
    pub path: String,
    pub old_path: Option<String>,
    pub kind: ChangeKind,
    pub is_type_change: bool,
    pub old_id: String,
    pub new_id: String,
    pub new_mode: String,
    pub added: u32,
    pub removed: u32,
    pub binary: bool,
}

/// Reads the two lists, up to where the patch starts.
pub(crate) fn read_changes(output: &mut impl BufRead) -> io::Result<Vec<Change>> {
    let mut changes = Vec::new();
    let mut counts = HashMap::new();
    while let Some(field) = next_field(output)? {
        if field.is_empty() {
            break;
        }
        if let Some(entry) = field.strip_prefix(':') {
            changes.extend(read_raw(entry, output)?);
        } else {
            let (path, count) = read_count(&field, output)?;
            counts.insert(path, count);
        }
    }
    for change in &mut changes {
        // Without a count the file is binary; git writes dashes for it.
        match counts.get(&change.path) {
            Some(Some((added, removed))) => {
                change.added = *added;
                change.removed = *removed;
            }
            Some(None) => change.binary = true,
            None => return Err(not_understood()),
        }
    }
    Ok(changes)
}

/// `100644 100644 <id> <id> M`, then the path, or both paths of a rename.
/// A file in conflict is also listed by its content; that entry counts.
fn read_raw(entry: &str, output: &mut impl BufRead) -> io::Result<Option<Change>> {
    let parts: Vec<&str> = entry.split(' ').collect();
    let [_, new_mode, old_id, new_id, status] = parts[..] else {
        return Err(not_understood());
    };
    let mut path = next_field(output)?.ok_or_else(not_understood)?;
    let mut old_path = None;
    let kind = match &status[..1] {
        "A" => ChangeKind::Added,
        "D" => ChangeKind::Removed,
        "M" | TYPE_CHANGED => ChangeKind::Modified,
        "R" => {
            let new_path = next_field(output)?.ok_or_else(not_understood)?;
            old_path = Some(std::mem::replace(&mut path, new_path));
            ChangeKind::Renamed
        }
        "U" => return Ok(None),
        _ => return Err(not_understood()),
    };
    Ok(Some(Change {
        path,
        old_path,
        kind,
        is_type_change: status == TYPE_CHANGED,
        old_id: old_id.to_owned(),
        new_id: new_id.to_owned(),
        new_mode: new_mode.to_owned(),
        added: 0,
        removed: 0,
        binary: false,
    }))
}

/// `added<tab>removed<tab>path`; for a rename the path is empty here and
/// both follow.
fn read_count(field: &str, output: &mut impl BufRead) -> io::Result<(String, Option<(u32, u32)>)> {
    let mut parts = field.splitn(3, '\t');
    let (Some(added), Some(removed), Some(path)) = (parts.next(), parts.next(), parts.next())
    else {
        return Err(not_understood());
    };
    let path = if path.is_empty() {
        next_field(output)?;
        next_field(output)?.ok_or_else(not_understood)?
    } else {
        path.to_owned()
    };
    Ok((path, added.parse().ok().zip(removed.parse().ok())))
}

/// Reads the lists and the patch after them.
pub(crate) fn read_files(
    output: &mut impl BufRead,
    budget: &mut LineBudget,
) -> io::Result<Vec<FileDiff>> {
    let changes = read_changes(output)?;
    // A patch does not name its file in a way that is safe to read back,
    // but follows the order of the list. A file that became something else,
    // such as a link, has two: one that removes and one that adds.
    let owners: Vec<usize> = changes
        .iter()
        .enumerate()
        .flat_map(|(index, change)| {
            std::iter::repeat_n(index, if change.is_type_change { 2 } else { 1 })
        })
        .collect();
    let mut files: Vec<FileDiff> = changes.into_iter().map(FileDiff::from).collect();
    let mut patches: usize = 0;
    let mut line = Vec::new();
    while next_line(output, &mut line)? {
        if line.starts_with(b"diff --git ") {
            patches += 1;
        } else if line.starts_with(b"@@ ") {
            let owner = patches
                .checked_sub(1)
                .and_then(|patch| owners.get(patch))
                .ok_or_else(not_understood)?;
            read_hunk(&line, output, &mut files[*owner], budget)?;
        }
    }
    if patches != owners.len() {
        return Err(not_understood());
    }
    Ok(files)
}

impl From<Change> for FileDiff {
    fn from(change: Change) -> Self {
        let hidden = is_secret(&change.path) || change.old_path.as_deref().is_some_and(is_secret);
        let (added, removed) = if hidden {
            (0, 0)
        } else {
            (change.added, change.removed)
        };
        Self {
            path: change.path,
            old_path: change.old_path,
            status: change.kind,
            added,
            removed,
            binary: change.binary,
            hidden,
            truncated: false,
            hunks: Vec::new(),
        }
    }
}

/// Reads as many lines as the header promises, so that no line of a file
/// is ever taken for a part of the patch.
fn read_hunk(
    header: &[u8],
    output: &mut impl BufRead,
    file: &mut FileDiff,
    budget: &mut LineBudget,
) -> io::Result<()> {
    let hunk = parse_header(&String::from_utf8_lossy(header)).ok_or_else(not_understood)?;
    let (mut old_left, mut new_left) = (hunk.old_count, hunk.new_count);
    let mut writer = HunkWriter::new(file, budget, hunk);
    let mut line = Vec::new();
    while old_left > 0 || new_left > 0 {
        if !next_line(output, &mut line)? {
            return Err(not_understood());
        }
        let (mark, text) = line.split_first().unwrap_or((&b' ', &[]));
        let kind = match mark {
            b' ' => LineKind::Context,
            b'+' => LineKind::Added,
            b'-' => LineKind::Removed,
            b'\\' => {
                writer.push(LineKind::NoFinalNewline, &[]);
                continue;
            }
            _ => return Err(not_understood()),
        };
        if kind != LineKind::Added {
            old_left = old_left.checked_sub(1).ok_or_else(not_understood)?;
        }
        if kind != LineKind::Removed {
            new_left = new_left.checked_sub(1).ok_or_else(not_understood)?;
        }
        writer.push(kind, text);
    }
    if output.fill_buf()?.first() == Some(&b'\\') {
        next_line(output, &mut line)?;
        writer.push(LineKind::NoFinalNewline, &[]);
    }
    writer.finish();
    Ok(())
}

/// `@@ -1,2 +3,4 @@ heading`; a count of one is not written.
fn parse_header(header: &str) -> Option<Hunk> {
    let (ranges, heading) = header.strip_prefix("@@ -")?.split_once(" @@")?;
    let (old, new) = ranges.split_once(" +")?;
    let range = |text: &str| -> Option<(u32, u32)> {
        match text.split_once(',') {
            Some((start, count)) => Some((start.parse().ok()?, count.parse().ok()?)),
            None => Some((text.parse().ok()?, 1)),
        }
    };
    let ((old_start, old_count), (new_start, new_count)) = (range(old)?, range(new)?);
    Some(Hunk {
        old_start,
        old_count,
        new_start,
        new_count,
        heading: heading.trim().to_owned(),
        lines: Vec::new(),
    })
}

/// Numbers the lines of one hunk and keeps what the limits allow.
struct HunkWriter<'a> {
    file: &'a mut FileDiff,
    budget: &'a mut LineBudget,
    hunk: Hunk,
    old_line: u32,
    new_line: u32,
    left_in_file: usize,
}

impl<'a> HunkWriter<'a> {
    fn new(file: &'a mut FileDiff, budget: &'a mut LineBudget, hunk: Hunk) -> Self {
        let shown: usize = file.hunks.iter().map(|hunk| hunk.lines.len()).sum();
        Self {
            old_line: hunk.old_start,
            new_line: hunk.new_start,
            left_in_file: MAX_LINES_PER_FILE.saturating_sub(shown),
            file,
            budget,
            hunk,
        }
    }

    fn push(&mut self, kind: LineKind, text: &[u8]) {
        let old_line = matches!(kind, LineKind::Context | LineKind::Removed)
            .then(|| next_number(&mut self.old_line));
        let new_line = matches!(kind, LineKind::Context | LineKind::Added)
            .then(|| next_number(&mut self.new_line));
        if self.file.hidden || self.left_in_file == 0 || self.budget.0 == 0 {
            self.file.truncated |= !self.file.hidden;
            return;
        }
        self.left_in_file -= 1;
        self.budget.0 -= 1;
        let mut text = String::from_utf8_lossy(text).into_owned();
        if text.len() > MAX_LINE_BYTES {
            text.truncate(text.floor_char_boundary(MAX_LINE_BYTES));
            self.file.truncated = true;
        }
        self.hunk.lines.push(Line {
            old_line,
            new_line,
            kind,
            text,
        });
    }

    fn finish(self) {
        if !self.hunk.lines.is_empty() {
            self.file.hunks.push(self.hunk);
        }
    }
}

fn next_number(line: &mut u32) -> u32 {
    let number = *line;
    *line = number.saturating_add(1);
    number
}

/// A file git does not know yet, as the change that adds all of it.
pub(crate) fn whole_file(path: String, content: &[u8], budget: &mut LineBudget) -> FileDiff {
    let mut lines: Vec<&[u8]> = content.split(|byte| *byte == b'\n').collect();
    let ends_with_newline = lines.last().is_some_and(|line| line.is_empty());
    if ends_with_newline {
        lines.pop();
    }
    let count = u32::try_from(lines.len()).unwrap_or(u32::MAX);
    let mut file = FileDiff::new_file(path);
    file.added = count;
    if count == 0 {
        return file;
    }
    let hunk = Hunk {
        old_start: 0,
        old_count: 0,
        new_start: 1,
        new_count: count,
        heading: String::new(),
        lines: Vec::new(),
    };
    let mut writer = HunkWriter::new(&mut file, budget, hunk);
    for line in lines {
        writer.push(LineKind::Added, line);
    }
    if !ends_with_newline {
        writer.push(LineKind::NoFinalNewline, &[]);
    }
    writer.finish();
    file
}

impl FileDiff {
    /// A new file of which only the name is told.
    pub(crate) fn new_file(path: String) -> Self {
        Self {
            hidden: is_secret(&path),
            path,
            old_path: None,
            status: ChangeKind::Added,
            added: 0,
            removed: 0,
            binary: false,
            truncated: false,
            hunks: Vec::new(),
        }
    }
}

fn next_field(output: &mut impl BufRead) -> io::Result<Option<String>> {
    let mut field = Vec::new();
    if output.read_until(0, &mut field)? == 0 {
        return Ok(None);
    }
    if field.last() == Some(&0) {
        field.pop();
    }
    Ok(Some(String::from_utf8_lossy(&field).into_owned()))
}

fn next_line(output: &mut impl BufRead, line: &mut Vec<u8>) -> io::Result<bool> {
    line.clear();
    let read = output.read_until(b'\n', line)?;
    if line.last() == Some(&b'\n') {
        line.pop();
    }
    Ok(read > 0)
}

fn not_understood() -> io::Error {
    io::Error::from(io::ErrorKind::InvalidData)
}
