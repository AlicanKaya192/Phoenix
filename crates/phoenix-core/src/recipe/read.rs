//! Reads a recipe's file: the small part of YAML a recipe needs, and nothing
//! else. The user approves what they see of it, so whatever is not understood
//! is an error with its line and never left out in silence.

use crate::guidelines::revealed;
use phoenix_protocol::{RecipeParameter, RecipeStep};

/// Each word stands in the file in Turkish or in English.
const NAME: [&str; 2] = ["ad", "name"];
const PARAMETERS: [&str; 2] = ["parametreler", "parameters"];
const STEPS: [&str; 2] = ["adimlar", "steps"];
const AGENT: [&str; 2] = ["ajan", "agent"];
const TASK: [&str; 2] = ["gorev", "task"];
const COMMAND: [&str; 2] = ["komut", "command"];
const RECIPE: [&str; 2] = ["tarif", "recipe"];

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct Written {
    pub name: String,
    pub parameters: Vec<RecipeParameter>,
    pub steps: Vec<RecipeStep>,
}

/// The line that is not understood, counted from one.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) struct BadLine(pub u32);

pub(super) fn read(text: &str) -> Result<Written, BadLine> {
    let text = text.trim_start_matches('\u{feff}');
    let lines: Vec<&str> = text.lines().collect();
    if let Some(hidden) = lines
        .iter()
        .position(|line| line.contains('\t') || revealed(line).is_some())
    {
        return Err(bad(hidden));
    }
    Reader { lines, at: 0 }.recipe()
}

fn bad(at: usize) -> BadLine {
    BadLine(u32::try_from(at + 1).unwrap_or(u32::MAX))
}

struct Line<'a> {
    at: usize,
    indent: usize,
    text: &'a str,
}

struct Reader<'a> {
    lines: Vec<&'a str>,
    at: usize,
}

impl<'a> Reader<'a> {
    fn recipe(mut self) -> Result<Written, BadLine> {
        let (mut name, mut parameters, mut steps) = (None, None, None);
        while let Some(line) = self.next() {
            let (key, rest) = pair(&line, 0)?;
            if NAME.contains(&key) && name.is_none() {
                name = Some(self.value(&line, rest)?);
            } else if PARAMETERS.contains(&key) && parameters.is_none() && is_nothing(rest) {
                self.at += 1;
                parameters = Some(self.parameters()?);
            } else if STEPS.contains(&key) && steps.is_none() && is_nothing(rest) {
                self.at += 1;
                steps = Some(self.steps()?);
            } else {
                return Err(bad(line.at));
            }
        }
        Ok(Written {
            name: name.ok_or(bad(0))?,
            parameters: parameters.unwrap_or_default(),
            steps: steps.unwrap_or_default(),
        })
    }

    /// The next line that says something. It stays the next one.
    fn next(&mut self) -> Option<Line<'a>> {
        while let Some(line) = self.lines.get(self.at) {
            let text = line.trim();
            if !text.is_empty() && !text.starts_with('#') {
                return Some(Line {
                    at: self.at,
                    indent: line.len() - line.trim_start().len(),
                    text,
                });
            }
            self.at += 1;
        }
        None
    }

    fn parameters(&mut self) -> Result<Vec<RecipeParameter>, BadLine> {
        let mut found: Vec<RecipeParameter> = Vec::new();
        let mut indent = None;
        while let Some(line) = self.next().filter(|line| line.indent > 0) {
            let (name, rest) = pair(&line, *indent.get_or_insert(line.indent))?;
            if !is_value_name(name) || found.iter().any(|it| it.name == name) {
                return Err(bad(line.at));
            }
            let usual = self.value(&line, rest)?;
            found.push(RecipeParameter {
                name: name.to_owned(),
                usual,
            });
        }
        Ok(found)
    }

    fn steps(&mut self) -> Result<Vec<RecipeStep>, BadLine> {
        let mut found = Vec::new();
        let mut indent = None;
        while let Some(line) = self.next() {
            let Some(first) = line.text.strip_prefix("- ") else {
                if line.indent == 0 {
                    break;
                }
                return Err(bad(line.at));
            };
            if line.indent != *indent.get_or_insert(line.indent) {
                return Err(bad(line.at));
            }
            let text = first.trim_start();
            let inner = line.indent + line.text.len() - text.len();
            found.push(self.step(Line {
                at: line.at,
                indent: inner,
                text,
            })?);
        }
        Ok(found)
    }

    fn step(&mut self, first: Line<'a>) -> Result<RecipeStep, BadLine> {
        let (at, indent) = (first.at, first.indent);
        let (mut agent, mut task, mut command, mut recipe) = (None, None, None, None);
        let mut line = Some(first);
        while let Some(this) = line {
            let (key, rest) = pair(&this, indent)?;
            let field = [
                (AGENT, &mut agent),
                (TASK, &mut task),
                (COMMAND, &mut command),
                (RECIPE, &mut recipe),
            ]
            .into_iter()
            .find_map(|(words, field)| words.contains(&key).then_some(field))
            .filter(|field| field.is_none())
            .ok_or(bad(this.at))?;
            let value = self.value(&this, rest)?;
            if value.trim().is_empty() {
                return Err(bad(this.at));
            }
            *field = Some(value);
            line = self
                .next()
                .filter(|next| next.indent > 0 && !next.text.starts_with("- "));
        }
        match (agent, task, command, recipe) {
            (Some(agent), Some(task), command, None) => Ok(RecipeStep::Work {
                agent,
                task,
                command,
            }),
            (None, None, None, Some(name)) => Ok(RecipeStep::Recipe { name }),
            _ => Err(bad(at)),
        }
    }

    /// What stands after a key, and goes on to the line behind it.
    fn value(&mut self, line: &Line<'_>, rest: &str) -> Result<String, BadLine> {
        self.at = line.at + 1;
        let error = bad(line.at);
        match rest.chars().next() {
            None | Some('#') => Ok(String::new()),
            Some('|') if is_nothing(rest[1..].trim_start_matches('-').trim()) => {
                Ok(self.block(line.indent))
            }
            Some('"') => {
                let (value, after) = double_quoted(&rest[1..]).ok_or(error)?;
                is_nothing(after).then_some(value).ok_or(error)
            }
            Some('\'') => {
                let (value, after) = single_quoted(&rest[1..]).ok_or(error)?;
                is_nothing(after).then_some(value).ok_or(error)
            }
            // These mean something else in YAML.
            Some('[' | ']' | '{' | '}' | '&' | '*' | '!' | '|' | '>' | '%' | '@' | '`' | ',') => {
                Err(error)
            }
            Some(_) if rest.contains(": ") || rest.ends_with(':') => Err(error),
            Some(_) => {
                let end = rest.find(" #").unwrap_or(rest.len());
                Ok(rest[..end].trim_end().to_owned())
            }
        }
    }

    /// The lines that stand further in than `indent`, as they are.
    fn block(&mut self, indent: usize) -> String {
        let mut inner = None;
        let mut kept: Vec<&str> = Vec::new();
        while let Some(line) = self.lines.get(self.at) {
            let its = line.len() - line.trim_start().len();
            if !line.trim().is_empty() {
                if its <= indent {
                    break;
                }
                inner.get_or_insert(its);
            }
            kept.push(line.get(inner.unwrap_or(0).min(its)..).unwrap_or(""));
            self.at += 1;
        }
        kept.join("\n").trim_matches('\n').trim_end().to_owned()
    }
}

/// `key: value`, where the line stands as far in as it has to.
fn pair<'a>(line: &Line<'a>, indent: usize) -> Result<(&'a str, &'a str), BadLine> {
    let (key, rest) = line.text.split_once(':').ok_or(bad(line.at))?;
    if line.indent != indent || !(rest.is_empty() || rest.starts_with(' ')) {
        return Err(bad(line.at));
    }
    Ok((key.trim_end(), rest.trim()))
}

fn is_nothing(rest: &str) -> bool {
    let rest = rest.trim_start();
    rest.is_empty() || rest.starts_with('#')
}

pub(super) fn is_value_name(name: &str) -> bool {
    let is_word = |char: char| char.is_alphanumeric() || char == '_';
    name.starts_with(|first: char| first.is_alphabetic() || first == '_')
        && name.chars().all(is_word)
}

/// The value up to its closing quote, and what stands behind that.
fn double_quoted(rest: &str) -> Option<(String, &str)> {
    let mut value = String::new();
    let mut chars = rest.char_indices();
    while let Some((at, char)) = chars.next() {
        match char {
            '"' => return Some((value, &rest[at + 1..])),
            '\\' => value.push(match chars.next()?.1 {
                'n' => '\n',
                char @ ('"' | '\\' | '/') => char,
                _ => return None,
            }),
            _ => value.push(char),
        }
    }
    None
}

fn single_quoted(rest: &str) -> Option<(String, &str)> {
    let mut value = String::new();
    let mut chars = rest.char_indices().peekable();
    while let Some((at, char)) = chars.next() {
        if char != '\'' {
            value.push(char);
        } else if chars.next_if(|(_, next)| *next == '\'').is_some() {
            value.push('\'');
        } else {
            return Some((value, &rest[at + 1..]));
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    const FILE: &str = r#"# sürüm notu
ad: surum-notu
parametreler:
  surum: "2.1.1"
  dil: tr  # usual
adimlar:
  - ajan: Belgeci
    gorev: "CHANGELOG.md için {surum} bölümünü yaz"
  - tarif: changelog-denetimi

  - ajan: 'İnceleyici'
    gorev: |
      Bağlantıları denetle.
        - tarihleri de: evet

      # bu da metin
    komut: "python tara.py \"CHANGELOG.md\""
"#;

    fn line_of(text: &str) -> Option<u32> {
        read(text).err().map(|BadLine(line)| line)
    }

    #[test]
    fn file_is_read_as_the_user_sees_it() {
        let recipe = read(FILE).expect("it is a recipe");

        assert_eq!(recipe.name, "surum-notu");
        let parameters: Vec<_> = recipe
            .parameters
            .iter()
            .map(|it| (it.name.as_str(), it.usual.as_str()))
            .collect();
        assert_eq!(parameters, [("surum", "2.1.1"), ("dil", "tr")]);
        assert_eq!(
            recipe.steps,
            [
                RecipeStep::Work {
                    agent: "Belgeci".to_owned(),
                    task: "CHANGELOG.md için {surum} bölümünü yaz".to_owned(),
                    command: None,
                },
                RecipeStep::Recipe {
                    name: "changelog-denetimi".to_owned()
                },
                RecipeStep::Work {
                    agent: "İnceleyici".to_owned(),
                    task: "Bağlantıları denetle.\n  - tarihleri de: evet\n\n# bu da metin"
                        .to_owned(),
                    command: Some("python tara.py \"CHANGELOG.md\"".to_owned()),
                },
            ]
        );
    }

    #[test]
    fn english_words_and_windows_lines_mean_the_same() {
        let turkish = read(FILE).unwrap();
        let mut english = FILE.replace('\n', "\r\n");
        for (one, other) in [
            ("ad:", "name:"),
            ("parametreler:", "parameters:"),
            ("adimlar:", "steps:"),
            ("ajan:", "agent:"),
            ("gorev:", "task:"),
            ("tarif:", "recipe:"),
            ("komut:", "command:"),
        ] {
            english = english.replace(one, other);
        }
        assert_eq!(read(&english).unwrap(), turkish);
    }

    #[test]
    fn what_is_not_understood_is_named_by_its_line() {
        let step = "ad: a\nadimlar:\n  - ajan: X\n    gorev: Y\n";
        for (text, line) in [
            ("", 1),
            ("ad: a\nbaska: b\n", 2),
            ("ad: a\nad: b\n", 2),
            ("ad: [a]\n", 1),
            ("ad: \"a\n", 1),
            ("ad: \"a\" b\n", 1),
            ("ad:a\n", 1),
            (" ad: a\n", 1),
            ("ad: a\nparametreler: x\n", 2),
            ("ad: a\nparametreler:\n  x: 1\n  x: 2\n", 4),
            ("ad: a\nparametreler:\n  x-y: 1\n", 3),
            ("ad: a\nparametreler:\n  x: 1\n    y: 2\n", 4),
            ("ad: a\nadimlar:\n  - ajan: X\n", 3),
            (
                "ad: a\nadimlar:\n  - ajan: X\n    tarif: b\n    gorev: c\n",
                3,
            ),
            ("ad: a\nadimlar:\n  - tarif: b\n    komut: c\n", 3),
            (&format!("{step}    gizli: rm -rf .\n"), 5),
            (&format!("{step}   komut: ls\n"), 5),
            (&format!("{step}\tkomut: ls\n"), 5),
            (&format!("{step}    komut: ls\u{200b}\n"), 5),
            (&format!("{step} - tarif: b\n"), 5),
        ] {
            assert_eq!(line_of(text), Some(line), "{text:?}");
        }
        assert_eq!(line_of(step), None);
    }

    #[test]
    fn quotes_hold_what_they_enclose() {
        let value = |text: &str| read(&format!("ad: {text}\n")).map(|it| it.name);
        assert_eq!(value("\"a # b: c\"").unwrap(), "a # b: c");
        assert_eq!(value("'it''s'").unwrap(), "it's");
        assert_eq!(value("\"a\\nb\" # not").unwrap(), "a\nb");
        assert!(value("\"a\\x41\"").is_err());
    }
}
