//! What a recipe comes to: its steps in their order, those of the recipes it
//! calls in their place, each with the values it names.

use super::read::{Written, is_value_name};
use phoenix_protocol::{MOST_RECIPE_STEPS, RecipeProblem, RecipeStep};
use regex::{Captures, Regex};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::sync::LazyLock;

/// Holds a value for a command, with the number of the value behind it.
const VARIABLE: &str = "PHOENIX_VALUE_";

/// `{name}`, but not `${NAME}`: that is the shell's.
static PLACE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(\$?)\{([\p{L}_][\p{L}\p{N}_]*)\}").expect("the pattern of a place compiles")
});

/// One step an agent does.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Work {
    /// The name of one of the user's agents.
    pub agent: String,
    /// The places of its values stand in it as they were written.
    pub task: String,
    pub command: Option<String>,
    /// Those it names.
    pub values: Vec<(String, String)>,
}

impl Work {
    /// The command as the shell gets it and the variables that go with it. A
    /// value never becomes a part of the command itself, where it could end
    /// one command and begin another.
    pub fn command_for_the_shell(&self) -> Option<(String, Vec<(String, String)>)> {
        let command = self.command.as_deref()?;
        let mut variables = Vec::new();
        let mut written = String::new();
        let mut quote = None;
        let mut end = 0;
        for place in PLACE.captures_iter(command) {
            let (whole, name) = parts(&place);
            let Some((at, (_, value))) =
                (self.values.iter().enumerate()).find(|(_, (known, _))| name == Some(known))
            else {
                continue;
            };
            let before = &command[end..whole.start()];
            quote = quote_after(before, quote);
            written.push_str(before);
            let variable = format!("{VARIABLE}{}", at + 1);
            written.push_str(&match quote {
                None => format!("\"${{{variable}}}\""),
                Some('"') => format!("${{{variable}}}"),
                Some(_) => format!("'\"${{{variable}}}\"'"),
            });
            end = whole.end();
            variables.push((variable, value.clone()));
        }
        written.push_str(&command[end..]);
        Some((written, variables))
    }
}

/// Where a place stands and the name in it; no name where it is the shell's.
fn parts<'a>(place: &Captures<'a>) -> (regex::Match<'a>, Option<&'a str>) {
    let whole = place.get(0).expect("the whole match is there");
    let name = place[1]
        .is_empty()
        .then(|| place.get(2).expect("a place has a name").as_str());
    (whole, name)
}

/// The quote that is open behind `text`.
fn quote_after(text: &str, mut open: Option<char>) -> Option<char> {
    let mut chars = text.chars();
    while let Some(char) = chars.next() {
        match (open, char) {
            (Some('\''), '\'') | (Some('"'), '"') => open = None,
            (None | Some('"'), '\\') => {
                chars.next();
            }
            (None, '\'' | '"') => open = Some(char),
            _ => {}
        }
    }
    open
}

fn names_in(text: &str) -> impl Iterator<Item = &str> {
    PLACE
        .captures_iter(text)
        .filter_map(|place| parts(&place).1)
}

pub(super) type Values = BTreeMap<String, String>;

/// The steps of the recipe `name` with `values`, and how deep it goes.
pub(super) fn plan(
    name: &str,
    values: &Values,
    most_deep: u32,
    recipe: &dyn Fn(&str) -> Result<Written, RecipeProblem>,
) -> Result<(Vec<Work>, u32), RecipeProblem> {
    let mut planner = Planner {
        recipe,
        most_deep,
        on_the_way: Vec::new(),
        steps: Vec::new(),
        depth: 0,
    };
    planner.add(name, values)?;
    Ok((planner.steps, planner.depth))
}

struct Planner<'a> {
    recipe: &'a dyn Fn(&str) -> Result<Written, RecipeProblem>,
    most_deep: u32,
    on_the_way: Vec<String>,
    steps: Vec<Work>,
    depth: u32,
}

impl Planner<'_> {
    fn add(&mut self, name: &str, given: &Values) -> Result<(), RecipeProblem> {
        if self.on_the_way.iter().any(|before| before == name) {
            return Err(RecipeProblem::Loops);
        }
        let deep = u32::try_from(self.on_the_way.len() + 1).unwrap_or(u32::MAX);
        if deep > self.most_deep {
            return Err(RecipeProblem::TooDeep);
        }
        self.depth = self.depth.max(deep);
        let written = (self.recipe)(name)?;
        let values: Values = written
            .parameters
            .into_iter()
            .map(|it| {
                let value = given.get(&it.name).cloned().unwrap_or(it.usual);
                (it.name, value)
            })
            .collect();
        self.on_the_way.push(name.to_owned());
        // A call that brings nothing would escape the limit on steps, and
        // recipes of such calls alone would take forever to go through.
        if written.steps.is_empty() {
            return Err(RecipeProblem::NoSteps);
        }
        for step in written.steps {
            match step {
                RecipeStep::Recipe { name } => self.add(&name, &values)?,
                RecipeStep::Work {
                    agent,
                    task,
                    command,
                } => {
                    if self.steps.len() >= MOST_RECIPE_STEPS {
                        return Err(RecipeProblem::TooManySteps);
                    }
                    let mut named: Vec<(String, String)> = Vec::new();
                    for name in names_in(&task).chain(command.iter().flat_map(|it| names_in(it))) {
                        if named.iter().any(|(known, _)| known == name) {
                            continue;
                        }
                        debug_assert!(is_value_name(name));
                        let value = values.get(name).ok_or(RecipeProblem::UnknownValue {
                            name: name.to_owned(),
                        })?;
                        named.push((name.to_owned(), value.clone()));
                    }
                    self.steps.push(Work {
                        agent,
                        task,
                        command,
                        values: named,
                    });
                }
            }
        }
        self.on_the_way.pop();
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::super::read::read;
    use super::*;

    /// The recipes by their names; a name is that of its file.
    fn planned(files: &[&str], values: &[(&str, &str)]) -> Result<(Vec<Work>, u32), RecipeProblem> {
        let written: Vec<Written> = files.iter().map(|text| read(text).unwrap()).collect();
        let values = values
            .iter()
            .map(|(name, value)| ((*name).to_owned(), (*value).to_owned()))
            .collect();
        plan(&written[0].name, &values, 3, &|name| {
            let found = written.iter().find(|it| it.name == name);
            found.cloned().ok_or(RecipeProblem::MissingRecipe {
                name: name.to_owned(),
            })
        })
    }

    fn calls(name: &str, other: &str) -> String {
        format!("ad: {name}\nadimlar:\n  - tarif: {other}\n")
    }

    const LEAF: &str = "ad: son\nparametreler:\n  dosya: a.py\n  dil: tr\nadimlar:\n  - ajan: X\n    gorev: \"{dosya} bak\"\n";

    #[test]
    fn called_recipe_stands_in_its_place_with_the_values_it_has_names_for() {
        let top = "ad: ust\nparametreler:\n  dosya: b.py\n  fazla: 1\nadimlar:\n  - ajan: Y\n    gorev: Önce\n  - tarif: son\n";
        let (steps, depth) = planned(&[top, LEAF], &[("dosya", "c.py")]).unwrap();

        assert_eq!(depth, 2);
        let tasks: Vec<&str> = steps.iter().map(|step| step.task.as_str()).collect();
        assert_eq!(tasks, ["Önce", "{dosya} bak"]);
        assert_eq!(steps[0].values, []);
        assert_eq!(
            steps[1].values,
            [("dosya".to_owned(), "c.py".to_owned())],
            "the value goes beside the task and not into it"
        );
    }

    #[test]
    fn recipe_that_calls_itself_or_goes_too_deep_has_no_plan() {
        let looped = [calls("a", "b"), calls("b", "a")];
        let looped: Vec<&str> = looped.iter().map(String::as_str).collect();
        assert_eq!(planned(&looped, &[]), Err(RecipeProblem::Loops));
        assert_eq!(planned(&[&calls("a", "a")], &[]), Err(RecipeProblem::Loops));

        let deep = [calls("a", "b"), calls("b", "c"), calls("c", "son")];
        let mut deep: Vec<&str> = deep.iter().map(String::as_str).collect();
        deep.push(LEAF);
        assert_eq!(planned(&deep, &[]), Err(RecipeProblem::TooDeep));
        assert_eq!(planned(&deep[1..], &[]).unwrap().1, 3);
    }

    #[test]
    fn what_cannot_run_says_why() {
        assert_eq!(planned(&["ad: a\n"], &[]), Err(RecipeProblem::NoSteps));
        let brings_nothing = [
            "ad: a\nadimlar:\n  - tarif: b\n  - ajan: X\n    gorev: Y\n",
            "ad: b\n",
        ];
        assert_eq!(
            planned(&brings_nothing, &[]),
            Err(RecipeProblem::NoSteps),
            "a call that adds no step is not held to the limit on steps"
        );
        assert_eq!(
            planned(&[&calls("a", "yok")], &[]),
            Err(RecipeProblem::MissingRecipe {
                name: "yok".to_owned()
            })
        );
        let typo =
            "ad: a\nparametreler:\n  dosya: x\nadimlar:\n  - ajan: X\n    gorev: \"{dosyq}\"\n";
        assert_eq!(
            planned(&[typo], &[]),
            Err(RecipeProblem::UnknownValue {
                name: "dosyq".to_owned()
            })
        );
        let many = format!(
            "ad: a\nadimlar:\n{}",
            "  - ajan: X\n    gorev: Y\n".repeat(MOST_RECIPE_STEPS + 1)
        );
        assert_eq!(planned(&[&many], &[]), Err(RecipeProblem::TooManySteps));
    }

    #[test]
    fn value_is_one_word_of_the_command_however_it_is_quoted() {
        let shell = |command: &str| {
            let work = Work {
                agent: "X".to_owned(),
                task: "Y".to_owned(),
                command: Some(command.to_owned()),
                values: vec![
                    ("dosya".to_owned(), "a; rm -rf .".to_owned()),
                    ("dil".to_owned(), "tr".to_owned()),
                ],
            };
            work.command_for_the_shell().unwrap()
        };
        for (command, expected) in [
            ("mypy {dosya}", "mypy \"${PHOENIX_VALUE_1}\""),
            ("mypy \"{dosya}\"", "mypy \"${PHOENIX_VALUE_1}\""),
            ("mypy \"x {dosya} y\"", "mypy \"x ${PHOENIX_VALUE_1} y\""),
            ("mypy 'x {dosya}'", "mypy 'x '\"${PHOENIX_VALUE_1}\"''"),
            ("echo \\\" {dosya}", "echo \\\" \"${PHOENIX_VALUE_1}\""),
            ("echo ${dosya} {baska}", "echo ${dosya} {baska}"),
            (
                "a \"{dil}\" {dosya}",
                "a \"${PHOENIX_VALUE_2}\" \"${PHOENIX_VALUE_1}\"",
            ),
        ] {
            let (written, variables) = shell(command);
            assert_eq!(written, expected);
            assert!(!written.contains("rm -rf"));
            for (name, _) in &variables {
                assert!(written.contains(name.as_str()));
            }
        }
        let (_, variables) = shell("mypy {dosya}");
        assert_eq!(
            variables,
            [("PHOENIX_VALUE_1".to_owned(), "a; rm -rf .".to_owned())]
        );
    }
}
