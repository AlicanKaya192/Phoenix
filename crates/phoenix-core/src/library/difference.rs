//! The lines in which two texts differ, for the user to look at before one
//! takes the other's place.

use phoenix_protocol::{DiffHunk, DiffLine, DiffLineKind};

/// Unchanged lines shown around a change.
const CONTEXT: usize = 3;
/// More differing lines than this are shown as all old, then all new: the
/// shortest way between them would take too long to find.
const MAX_STEPS: usize = 1_000;
const MAX_SHOWN_LINES: usize = 5_000;

pub(super) struct Difference {
    pub hunks: Vec<DiffHunk>,
    pub added: u32,
    pub removed: u32,
    /// Lines that are in no hunk because there are too many.
    pub left_out: u32,
}

impl Difference {
    pub fn between(old: &str, new: &str) -> Self {
        let (old, new) = (Side::of(old), Side::of(new));
        let lines = shown_lines(&old, &new);
        let count = |kind| number(lines.iter().filter(|line| line.kind == kind).count());
        let (added, removed) = (count(DiffLineKind::Added), count(DiffLineKind::Removed));
        let (hunks, left_out) = hunks(lines);
        Self {
            hunks,
            added,
            removed,
            left_out,
        }
    }
}

/// The lines of a text. Whether the last one is ended is part of it: a line
/// with an ending and one without are not the same.
struct Side<'a> {
    lines: Vec<&'a str>,
}

impl<'a> Side<'a> {
    fn of(text: &'a str) -> Self {
        Self {
            lines: text.split_inclusive('\n').collect(),
        }
    }
}

fn shown_lines(old: &Side, new: &Side) -> Vec<DiffLine> {
    let (old, new) = (&old.lines, &new.lines);
    let before = old.iter().zip(new).take_while(|(a, b)| a == b).count();
    let after = old[before..]
        .iter()
        .rev()
        .zip(new[before..].iter().rev())
        .take_while(|(a, b)| a == b)
        .count();
    let changed_old = &old[before..old.len() - after];
    let changed_new = &new[before..new.len() - after];
    let steps = shortest_way(changed_old, changed_new).unwrap_or_else(|| {
        let removed = changed_old.iter().map(|_| DiffLineKind::Removed);
        removed
            .chain(changed_new.iter().map(|_| DiffLineKind::Added))
            .collect()
    });
    let same = |count| std::iter::repeat_n(DiffLineKind::Context, count);
    let mut lines = Vec::new();
    let (mut old_at, mut new_at) = (0, 0);
    for kind in same(before).chain(steps).chain(same(after)) {
        let is_old = kind != DiffLineKind::Added;
        let is_new = kind != DiffLineKind::Removed;
        let line = if is_old { old[old_at] } else { new[new_at] };
        old_at += usize::from(is_old);
        new_at += usize::from(is_new);
        lines.push(DiffLine {
            old_line: is_old.then_some(number(old_at)),
            new_line: is_new.then_some(number(new_at)),
            kind,
            text: line.strip_suffix('\n').unwrap_or(line).to_owned(),
        });
        if !line.ends_with('\n') {
            lines.push(DiffLine {
                old_line: None,
                new_line: None,
                kind: DiffLineKind::NoFinalNewline,
                text: String::new(),
            });
        }
    }
    lines
}

/// The fewest lines to take away and put in that turn `old` into `new`
/// (Myers, 1986); `None` when it takes more than [`MAX_STEPS`].
fn shortest_way(old: &[&str], new: &[&str]) -> Option<Vec<DiffLineKind>> {
    // `furthest[d + middle]`: how far into `old` the best way gets on the
    // diagonal `d`, which is the place in `old` less the place in `new`.
    let middle = MAX_STEPS + 1;
    let mut furthest = vec![0_usize; 2 * middle + 1];
    let mut history: Vec<Vec<usize>> = Vec::new();
    for steps in 0..=MAX_STEPS.min(old.len() + new.len()) {
        history.push(furthest[middle - steps..=middle + steps].to_vec());
        for at in (middle - steps..=middle + steps).step_by(2) {
            let mut x = if is_from_above(&furthest, at, middle, steps) {
                furthest[at + 1]
            } else {
                furthest[at - 1] + 1
            };
            // Beyond the end of a side on diagonals that cannot win.
            while let Some(y) = (x + middle).checked_sub(at)
                && x < old.len()
                && y < new.len()
                && old[x] == new[y]
            {
                x += 1;
            }
            furthest[at] = x;
            if x >= old.len() && x + middle >= at + new.len() {
                return Some(way_back(&history, old.len(), new.len()));
            }
        }
    }
    None
}

/// Whether the best way onto a diagonal puts a line in rather than taking
/// one away.
fn is_from_above(furthest: &[usize], at: usize, middle: usize, steps: usize) -> bool {
    at == middle - steps || (at != middle + steps && furthest[at - 1] < furthest[at + 1])
}

fn way_back(history: &[Vec<usize>], old: usize, new: usize) -> Vec<DiffLineKind> {
    let mut way = Vec::new();
    let (mut x, mut y) = (old, new);
    for (steps, furthest) in history.iter().enumerate().rev() {
        if steps == 0 {
            break;
        }
        // `furthest` holds the diagonals from `-steps` to `steps`.
        let at = x + steps - y;
        let from_above = is_from_above(furthest, at, steps, steps);
        let previous_x = if from_above {
            furthest[at + 1]
        } else {
            furthest[at - 1]
        };
        let start = if from_above {
            previous_x
        } else {
            previous_x + 1
        };
        while x > start {
            way.push(DiffLineKind::Context);
            x -= 1;
            y -= 1;
        }
        if from_above {
            way.push(DiffLineKind::Added);
            y -= 1;
        } else {
            way.push(DiffLineKind::Removed);
            x -= 1;
        }
    }
    way.extend(std::iter::repeat_n(DiffLineKind::Context, x));
    way.reverse();
    way
}

/// The changes with the lines around them, and how many lines did not fit.
fn hunks(lines: Vec<DiffLine>) -> (Vec<DiffHunk>, u32) {
    let is_change =
        |line: &DiffLine| matches!(line.kind, DiffLineKind::Added | DiffLineKind::Removed);
    let mut near = vec![false; lines.len()];
    for (at, _) in lines.iter().enumerate().filter(|(_, line)| is_change(line)) {
        // One more, for the mark that a last line has no ending.
        let end = (at + CONTEXT + 1).min(lines.len());
        near[at.saturating_sub(CONTEXT)..end].fill(true);
    }
    let wanted = near.iter().filter(|near| **near).count();
    let mut hunks: Vec<DiffHunk> = Vec::new();
    let (mut old_before, mut new_before) = (0, 0);
    let mut shown = 0;
    let mut is_open = false;
    for (line, near) in lines.into_iter().zip(near) {
        let (old_line, new_line) = (line.old_line, line.new_line);
        if near && shown < MAX_SHOWN_LINES {
            shown += 1;
            if !is_open {
                hunks.push(DiffHunk {
                    old_start: old_before + 1,
                    old_count: 0,
                    new_start: new_before + 1,
                    new_count: 0,
                    heading: String::new(),
                    lines: Vec::new(),
                });
            }
            if let Some(hunk) = hunks.last_mut() {
                hunk.old_count += u32::from(old_line.is_some());
                hunk.new_count += u32::from(new_line.is_some());
                hunk.lines.push(line);
            }
        }
        is_open = near;
        old_before = old_line.unwrap_or(old_before);
        new_before = new_line.unwrap_or(new_before);
    }
    (hunks, number(wanted - shown))
}

fn number(count: usize) -> u32 {
    u32::try_from(count).unwrap_or(u32::MAX)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The hunks in the notation of `diff -u`.
    fn written(difference: &Difference) -> Vec<String> {
        difference
            .hunks
            .iter()
            .flat_map(|hunk| {
                let head = format!(
                    "@@ {},{} {},{}",
                    hunk.old_start, hunk.old_count, hunk.new_start, hunk.new_count
                );
                let lines = hunk.lines.iter().map(|line| {
                    let mark = match line.kind {
                        DiffLineKind::Context => ' ',
                        DiffLineKind::Added => '+',
                        DiffLineKind::Removed => '-',
                        DiffLineKind::NoFinalNewline => '\\',
                    };
                    format!("{mark}{}", line.text)
                });
                std::iter::once(head).chain(lines).collect::<Vec<_>>()
            })
            .collect()
    }

    /// The new text, read off a difference that shows every line.
    fn applied(old: &str, difference: &Difference) -> String {
        let old: Vec<&str> = old.split_inclusive('\n').collect();
        let mut text = String::new();
        let mut next = 0;
        for hunk in &difference.hunks {
            let start = hunk.old_start as usize - 1;
            text.extend(old[next..start].iter().copied());
            next = start;
            for line in &hunk.lines {
                match line.kind {
                    DiffLineKind::Context => {
                        text.push_str(old[next]);
                        next += 1;
                    }
                    DiffLineKind::Removed => next += 1,
                    DiffLineKind::Added => {
                        text.push_str(&line.text);
                        text.push('\n');
                    }
                    DiffLineKind::NoFinalNewline => {}
                }
            }
        }
        text.extend(old[next..].iter().copied());
        text
    }

    #[test]
    fn one_changed_line_is_shown_between_its_neighbours() {
        let old = "1\n2\n3\n4\n5\n6\n7\n8\n9\n";
        let difference = Difference::between(old, &old.replace('5', "beş"));

        assert_eq!((difference.added, difference.removed), (1, 1));
        assert_eq!(difference.left_out, 0);
        assert_eq!(
            written(&difference),
            [
                "@@ 2,7 2,7",
                " 2",
                " 3",
                " 4",
                "-5",
                "+beş",
                " 6",
                " 7",
                " 8"
            ]
        );
        let changed = &difference.hunks[0].lines[3..5];
        assert_eq!((changed[0].old_line, changed[0].new_line), (Some(5), None));
        assert_eq!((changed[1].old_line, changed[1].new_line), (None, Some(5)));
    }

    #[test]
    fn changes_far_apart_get_a_hunk_each() {
        let old: String = (1..=30).map(|line| format!("{line}\n")).collect();
        let new = old.replace("3\n4\n", "3\nx\n4\n").replace("28\n", "");
        let difference = Difference::between(&old, &new);

        assert_eq!((difference.added, difference.removed), (1, 1));
        let heads: Vec<String> = written(&difference)
            .into_iter()
            .filter(|line| line.starts_with('@'))
            .collect();
        assert_eq!(heads, ["@@ 1,6 1,7", "@@ 25,6 26,5"]);
        assert_eq!(applied(&old, &difference), new);
    }

    #[test]
    fn the_same_text_has_no_difference() {
        for text in ["", "a", "a\n", "a\nb"] {
            let difference = Difference::between(text, text);
            assert!(difference.hunks.is_empty(), "{text:?}");
            assert_eq!((difference.added, difference.removed), (0, 0));
        }
    }

    #[test]
    fn an_ending_the_last_line_gets_or_loses_is_a_change() {
        let difference = Difference::between("a\nb", "a\nb\n");
        assert_eq!(written(&difference), ["@@ 1,2 1,2", " a", "-b", "\\", "+b"]);
    }

    #[test]
    fn a_new_and_an_emptied_file_are_shown_whole() {
        assert_eq!(
            written(&Difference::between("", "a\nb\n")),
            ["@@ 1,0 1,2", "+a", "+b"]
        );
        assert_eq!(
            written(&Difference::between("a\nb\n", "")),
            ["@@ 1,2 1,0", "-a", "-b"]
        );
    }

    /// What the user agrees to must be what is written: the shown lines
    /// lead from the one text to the other, in as few steps as there are.
    #[test]
    fn the_shown_lines_lead_from_one_text_to_the_other() {
        let mut seed = 7_u32;
        let mut next = |below: u32| {
            seed = seed.wrapping_mul(1_103_515_245).wrapping_add(12_345);
            (seed >> 16) % below
        };
        for round in 0..400 {
            let mut text = || -> String {
                (0..next(12))
                    .map(|_| format!("{}\n", next(4)))
                    .collect::<String>()
            };
            let (old, new) = (text(), text());
            let difference = Difference::between(&old, &new);

            assert_eq!(applied(&old, &difference), new, "{round}: {old:?} {new:?}");
            let steps = (difference.added + difference.removed) as usize;
            assert_eq!(steps, fewest_steps(&old, &new), "{old:?} {new:?}");
        }
    }

    /// By the plain table of longest common lines.
    fn fewest_steps(old: &str, new: &str) -> usize {
        let (old, new): (Vec<&str>, Vec<&str>) = (old.lines().collect(), new.lines().collect());
        let mut common = vec![vec![0; new.len() + 1]; old.len() + 1];
        for (x, left) in old.iter().enumerate() {
            for (y, right) in new.iter().enumerate() {
                common[x + 1][y + 1] = if left == right {
                    common[x][y] + 1
                } else {
                    common[x][y + 1].max(common[x + 1][y])
                };
            }
        }
        old.len() + new.len() - 2 * common[old.len()][new.len()]
    }

    #[test]
    fn texts_with_little_in_common_are_shown_in_good_time_and_cut() {
        let old: String = (0..9_000).map(|line| format!("eski {line}\n")).collect();
        let new: String = (0..9_000).map(|line| format!("yeni {line}\n")).collect();
        let difference = Difference::between(&old, &new);

        assert_eq!((difference.added, difference.removed), (9_000, 9_000));
        let shown: usize = difference.hunks.iter().map(|hunk| hunk.lines.len()).sum();
        assert_eq!(shown, MAX_SHOWN_LINES);
        assert_eq!(difference.left_out as usize, 18_000 - MAX_SHOWN_LINES);
    }
}
