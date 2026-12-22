//! Just enough TOML to find the servers in Codex's `config.toml`. Every
//! kind of value is read past; dates and numbers stay as they are written.
//! Anything else than TOML it knows gives nothing at all, never a part.

use serde_json::{Map, Value};
use std::iter::Peekable;
use std::str::Chars;

/// Tables and arrays inside each other; a file a person wrote has a few.
const DEPTH_LIMIT: usize = 16;

pub(super) fn read(text: &str) -> Option<Value> {
    let mut reader = Reader {
        rest: text.trim_start_matches('\u{feff}').chars().peekable(),
        depth: 0,
    };
    let mut root = Map::new();
    let mut table: Vec<String> = Vec::new();
    loop {
        reader.skip_blank_lines();
        match reader.rest.peek() {
            None => return Some(Value::Object(root)),
            Some('[') => table = reader.header(&mut root)?,
            Some(_) => {
                let mut path = table.clone();
                path.extend(reader.key_path()?);
                reader.expect('=')?;
                let value = reader.value()?;
                insert(&mut root, &path, value)?;
            }
        }
        reader.end_of_line()?;
    }
}

/// Puts `value` at `path`; `None` when something is there already.
fn insert(root: &mut Map<String, Value>, path: &[String], value: Value) -> Option<()> {
    let (last, tables) = path.split_last()?;
    let table = descend(root, tables)?;
    if table.contains_key(last) {
        return None;
    }
    table.insert(last.clone(), value);
    Some(())
}

/// The table at `path`, made where it is missing. Of a list of tables the
/// last one is meant.
fn descend<'a>(
    root: &'a mut Map<String, Value>,
    path: &[String],
) -> Option<&'a mut Map<String, Value>> {
    path.iter().try_fold(root, |table, name| {
        let entry = table
            .entry(name.clone())
            .or_insert_with(|| Value::Object(Map::new()));
        match entry {
            Value::Array(items) => items.last_mut()?.as_object_mut(),
            other => other.as_object_mut(),
        }
    })
}

struct Reader<'a> {
    rest: Peekable<Chars<'a>>,
    depth: usize,
}

impl Reader<'_> {
    /// Reads `[a.b]` or `[[a.b]]` and gives the path that holds from here.
    fn header(&mut self, root: &mut Map<String, Value>) -> Option<Vec<String>> {
        self.expect('[')?;
        let is_list = self.take('[');
        let path = self.key_path()?;
        self.expect(']')?;
        if !is_list {
            descend(root, &path)?;
            return Some(path);
        }
        // Without a space between them, but one more is no harm.
        self.expect(']')?;
        let (last, tables) = path.split_last()?;
        descend(root, tables)?
            .entry(last.clone())
            .or_insert_with(|| Value::Array(Vec::new()))
            .as_array_mut()?
            .push(Value::Object(Map::new()));
        Some(path)
    }

    fn key_path(&mut self) -> Option<Vec<String>> {
        let mut path = Vec::new();
        loop {
            self.skip_spaces();
            path.push(match self.rest.peek()? {
                '"' | '\'' => self.line_string()?,
                _ => self.bare_key()?,
            });
            self.skip_spaces();
            if !self.take('.') {
                return Some(path);
            }
        }
    }

    fn bare_key(&mut self) -> Option<String> {
        let mut key = String::new();
        while let Some(char) = self
            .rest
            .next_if(|char| char.is_ascii_alphanumeric() || matches!(char, '-' | '_'))
        {
            key.push(char);
        }
        (!key.is_empty()).then_some(key)
    }

    fn value(&mut self) -> Option<Value> {
        self.skip_spaces();
        match self.rest.peek()? {
            '"' | '\'' => self.string().map(Value::String),
            '[' => self.nested(Self::array),
            '{' => self.nested(Self::inline_table),
            _ => self.bare_value(),
        }
    }

    fn nested(&mut self, read: impl FnOnce(&mut Self) -> Option<Value>) -> Option<Value> {
        if self.depth == DEPTH_LIMIT {
            return None;
        }
        self.depth += 1;
        let value = read(self);
        self.depth -= 1;
        value
    }

    fn array(&mut self) -> Option<Value> {
        self.expect('[')?;
        let mut items = Vec::new();
        loop {
            self.skip_blank_lines();
            if self.take(']') {
                return Some(Value::Array(items));
            }
            items.push(self.value()?);
            self.skip_blank_lines();
            if !self.take(',') {
                self.expect(']')?;
                return Some(Value::Array(items));
            }
        }
    }

    fn inline_table(&mut self) -> Option<Value> {
        self.expect('{')?;
        let mut table = Map::new();
        loop {
            self.skip_blank_lines();
            if self.take('}') {
                return Some(Value::Object(table));
            }
            let path = self.key_path()?;
            self.expect('=')?;
            let value = self.value()?;
            insert(&mut table, &path, value)?;
            self.skip_blank_lines();
            if !self.take(',') {
                self.expect('}')?;
                return Some(Value::Object(table));
            }
        }
    }

    /// A number, a date or a word such as `true`.
    fn bare_value(&mut self) -> Option<Value> {
        let mut text = String::new();
        while let Some(char) = self
            .rest
            .next_if(|char| !matches!(char, ',' | ']' | '}' | '#' | '\n' | '\r'))
        {
            text.push(char);
        }
        match text.trim() {
            "" => None,
            "true" => Some(Value::Bool(true)),
            "false" => Some(Value::Bool(false)),
            other => Some(Value::String(other.to_owned())),
        }
    }

    fn string(&mut self) -> Option<String> {
        let quote = *self.rest.peek()?;
        let mut ahead = self.rest.clone();
        ahead.next();
        if ahead.next() == Some(quote) && ahead.next() == Some(quote) {
            self.rest.nth(2);
            return self.long_string(quote);
        }
        self.line_string()
    }

    fn line_string(&mut self) -> Option<String> {
        let quote = self.rest.next()?;
        let mut text = String::new();
        loop {
            match self.rest.next()? {
                char if char == quote => return Some(text),
                '\n' => return None,
                '\\' if quote == '"' => text.push(self.escaped()?),
                char => text.push(char),
            }
        }
    }

    /// The text up to three quotes in a row; up to two more belong to it.
    fn long_string(&mut self, quote: char) -> Option<String> {
        let mut text = String::new();
        if self.rest.peek() == Some(&'\r') {
            self.rest.next();
        }
        self.rest.next_if_eq(&'\n');
        let mut quotes = 0;
        loop {
            if self.rest.peek() != Some(&quote) && quotes >= 3 {
                text.truncate(text.len() - 3);
                return Some(text);
            }
            match self.rest.next()? {
                char if char == quote => {
                    quotes += 1;
                    text.push(char);
                    continue;
                }
                // A backslash at the end of a line joins it to the next word.
                '\\' if quote == '"' && self.rest.peek().is_some_and(|c| c.is_whitespace()) => {
                    while self.rest.next_if(|char| char.is_whitespace()).is_some() {}
                }
                '\\' if quote == '"' => text.push(self.escaped()?),
                char => text.push(char),
            }
            quotes = 0;
        }
    }

    fn escaped(&mut self) -> Option<char> {
        Some(match self.rest.next()? {
            'b' => '\u{8}',
            't' => '\t',
            'n' => '\n',
            'f' => '\u{c}',
            'r' => '\r',
            '"' => '"',
            '\\' => '\\',
            'u' => self.code_point(4)?,
            'U' => self.code_point(8)?,
            _ => return None,
        })
    }

    fn code_point(&mut self, digits: usize) -> Option<char> {
        let code = (0..digits).try_fold(0u32, |code, _| {
            code.checked_mul(16)?
                .checked_add(self.rest.next()?.to_digit(16)?)
        })?;
        char::from_u32(code)
    }

    fn skip_spaces(&mut self) {
        while self
            .rest
            .next_if(|char| matches!(char, ' ' | '\t'))
            .is_some()
        {}
    }

    fn skip_comment(&mut self) {
        if self.rest.peek() == Some(&'#') {
            while self.rest.next_if(|char| *char != '\n').is_some() {}
        }
    }

    fn skip_blank_lines(&mut self) {
        loop {
            while self.rest.next_if(|char| char.is_whitespace()).is_some() {}
            if self.rest.peek() != Some(&'#') {
                return;
            }
            self.skip_comment();
        }
    }

    /// Nothing but a comment may follow on the line.
    fn end_of_line(&mut self) -> Option<()> {
        self.skip_spaces();
        self.skip_comment();
        self.rest.next_if_eq(&'\r');
        match self.rest.next() {
            None | Some('\n') => Some(()),
            Some(_) => None,
        }
    }

    fn take(&mut self, expected: char) -> bool {
        self.rest.next_if_eq(&expected).is_some()
    }

    fn expect(&mut self, expected: char) -> Option<()> {
        self.skip_spaces();
        self.take(expected).then_some(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn servers_are_read_in_every_form_a_file_may_write_them() {
        let text = r#"
model = "gpt-6"  # yorum
notify = [ "a", # biri
  'b' ,
]
[projects.'C:\kod']
trust_level = "trusted"

[mcp_servers.sema]
command = "uv"
args = ["run", "sema-\"cizici\"", 'C:\tmp']
startup_timeout_sec = 20.5
env = { ANAHTAR = "ş\u015F", "IKI" = 'b' }

[mcp_servers.sema.tools.oku]
approval_mode = "approve"
[mcp_servers."uzak-1"]
url = "https://ornek.test/mcp"
http_headers.X-Bir = "1"
[[kanca]]
ad = 'x'
[[kanca]]
ad = 'y'
"#;

        let read = read(text).expect("the file is read");

        assert_eq!(
            read["mcp_servers"],
            json!({
                "sema": {
                    "command": "uv",
                    "args": ["run", "sema-\"cizici\"", "C:\\tmp"],
                    "startup_timeout_sec": "20.5",
                    "env": { "ANAHTAR": "şş", "IKI": "b" },
                    "tools": { "oku": { "approval_mode": "approve" } },
                },
                "uzak-1": {
                    "url": "https://ornek.test/mcp",
                    "http_headers": { "X-Bir": "1" },
                },
            })
        );
        assert_eq!(read["kanca"], json!([{ "ad": "x" }, { "ad": "y" }]));
        assert_eq!(read["notify"], json!(["a", "b"]));
    }

    #[test]
    fn header_inside_a_long_text_is_no_server() {
        let text = "not = \"\"\"\nbir \\\n   iki\n[mcp_servers.gizli]\ncommand = \"\"x\"\"\n\"\"\"\n\
                    ham = '''\\n''''\nson = \"\"";

        let read = read(text).expect("the file is read");

        assert_eq!(
            read,
            json!({
                "not": "bir iki\n[mcp_servers.gizli]\ncommand = \"\"x\"\"\n",
                "ham": "\\n'",
                "son": "",
            })
        );
    }

    #[test]
    fn file_that_is_not_understood_gives_nothing() {
        let deep = format!("a = {}", "[".repeat(DEPTH_LIMIT + 1));
        for text in [
            "a",
            "a = ",
            "a = \"x",
            "a = \"\"\"x",
            "a = 1\na = 2",
            "[a\nb = 1",
            "a = \"\\x\"",
            "a = \"x\" y",
            "a = \"satir\nsonu\"",
            &deep,
        ] {
            assert_eq!(read(text), None, "{text}");
        }
        assert_eq!(read(""), Some(json!({})));
    }
}
