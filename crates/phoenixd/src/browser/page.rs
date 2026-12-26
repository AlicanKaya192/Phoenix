//! One browser and its page: starting it, reading the page and acting in it.

use super::wire::Wire;
use phoenix_core::{BrowserPage, LoginForm, MayVisit, PageThing, SeenPage};
use phoenix_platform::{ProcessGroup, without_own_variables};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

const SCRIPT: &str = include_str!("page.js");
/// Where a browser writes how it is reached.
const REACHED_AT: &str = "DevToolsActivePort";
/// How the folder of a profile begins; a word nobody can guess follows.
const PROFILE: &str = "phoenix-browser-";
const WORD_LENGTH: usize = 32;
/// Longer than any browser stays open.
const FORGOTTEN_AFTER: Duration = Duration::from_secs(3 * 60 * 60);
const STARTS_WITHIN: Duration = Duration::from_secs(20);
const LOADS_WITHIN: Duration = Duration::from_secs(15);
const BETWEEN_LOOKS: Duration = Duration::from_millis(150);
/// A page that stays the same for so many looks is taken for done.
const SAME_LOOKS: u32 = 3;
/// Its files are freed a moment after a program ends.
const TRIES_TO_REMOVE: u32 = 20;
const SWITCHES: &[&str] = &[
    "--headless=new",
    "--remote-debugging-port=0",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-sync",
    "--disable-background-networking",
    "--disable-component-update",
    "--disable-default-apps",
    "--disable-domain-reliability",
    "--deny-permission-prompts",
    "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
    "--mute-audio",
    "--window-size=1280,900",
    "about:blank",
];

pub(super) struct Page {
    /// `None` only while it starts.
    wire: Option<Wire>,
    /// The world the last reading ran in; its marks hold only there.
    world: Option<u64>,
    process: Process,
}

/// The program and its profile; both go with it.
struct Process {
    child: Child,
    group: Option<ProcessGroup>,
    profile: PathBuf,
}

impl Drop for Process {
    fn drop(&mut self) {
        if let Some(group) = &self.group {
            let _ = group.terminate();
        }
        let _ = self.child.kill();
        let _ = self.child.wait();
        for _ in 0..TRIES_TO_REMOVE {
            if fs::remove_dir_all(&self.profile).is_ok() || !self.profile.exists() {
                return;
            }
            thread::sleep(BETWEEN_LOOKS);
        }
        eprintln!("phoenixd: the profile of an agent's browser is still there");
    }
}

impl Page {
    pub fn start(
        program: &Path,
        may_visit: MayVisit,
        runtime: &tokio::runtime::Handle,
    ) -> Result<Self, String> {
        let process =
            start(program).map_err(|error| format!("the browser did not start: {error}"))?;
        let mut page = Self {
            wire: None,
            world: None,
            process,
        };
        let (port, path) = page.reached_at()?;
        page.wire = Some(Wire::connect(port, &path, may_visit, runtime)?);
        Ok(page)
    }

    fn reached_at(&mut self) -> Result<(u16, String), String> {
        let file = self.process.profile.join(REACHED_AT);
        let since = Instant::now();
        while since.elapsed() < STARTS_WITHIN {
            let written = fs::read_to_string(&file).unwrap_or_default();
            let mut lines = written.lines();
            if let (Some(port), Some(path)) = (lines.next(), lines.next())
                && let Ok(port) = port.parse()
            {
                return Ok((port, path.to_owned()));
            }
            thread::sleep(BETWEEN_LOOKS);
        }
        Err("the browser did not start in time.".to_owned())
    }

    fn ask(&self, method: &'static str, params: Value) -> Result<Value, String> {
        self.wire
            .as_ref()
            .ok_or("the browser has not started.")?
            .ask(method, params)
    }

    /// A new world beside the page as it is now.
    fn new_world(&mut self) -> Result<(), String> {
        let tree = self.ask("Page.getFrameTree", json!({}))?;
        let frame = &tree["frameTree"]["frame"]["id"];
        let world = self.ask(
            "Page.createIsolatedWorld",
            json!({ "frameId": frame, "worldName": "phoenix" }),
        )?;
        self.world = world["executionContextId"].as_u64();
        Ok(())
    }

    /// Runs one of the script's doings in the world of the last reading.
    fn run(&self, asked: &Value) -> Result<Value, String> {
        let world = self.world.ok_or("look at the page first.")?;
        let came = self.ask(
            "Runtime.evaluate",
            json!({
                "expression": format!("({SCRIPT})({asked})"),
                "contextId": world,
                "returnByValue": true,
            }),
        );
        let came = came.map_err(|_| "the page has changed. Look again.")?;
        if came["exceptionDetails"].is_object() {
            return Err("the page could not be read.".to_owned());
        }
        Ok(came["result"]["value"].clone())
    }

    /// The same for one that says what went wrong, or nothing.
    fn act(&self, asked: &Value) -> Result<(), String> {
        match self.run(asked)?.as_str() {
            Some("") => Ok(()),
            Some(why) => Err(format!("{why}.")),
            None => Err("the page has changed. Look again.".to_owned()),
        }
    }

    /// Waits until the page has loaded and stays as it is, or for as long as
    /// one is waited for.
    fn settle(&mut self) {
        let since = Instant::now();
        let (mut last, mut same) = (String::new(), 0);
        while since.elapsed() < LOADS_WITHIN && same < SAME_LOOKS {
            thread::sleep(BETWEEN_LOOKS);
            let state = self
                .new_world()
                .and_then(|()| self.run(&json!({ "what": "state" })));
            let state = state.ok().and_then(|it| it.as_str().map(str::to_owned));
            match state {
                Some(state) if state.starts_with("complete") && state == last => same += 1,
                Some(state) => (last, same) = (state, 0),
                None => same = 0,
            }
        }
    }
}

fn start(program: &Path) -> std::io::Result<Process> {
    let mut word = [0; 16];
    getrandom::fill(&mut word).map_err(std::io::Error::other)?;
    let word: String = word.iter().map(|byte| format!("{byte:02x}")).collect();
    let profile = std::env::temp_dir().join(format!("{PROFILE}{word}"));
    #[cfg_attr(not(unix), allow(unused_mut))]
    let mut builder = fs::DirBuilder::new();
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut builder, 0o700);
    builder.create(&profile)?;
    let mut command = Command::new(program);
    without_own_variables(&mut command);
    command
        .arg(format!("--user-data-dir={}", profile.display()))
        .args(SWITCHES)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    ProcessGroup::hold_back(&mut command);
    let child = match command.spawn() {
        Ok(child) => child,
        Err(error) => {
            // Nothing is in it yet.
            let _ = fs::remove_dir(&profile);
            return Err(error);
        }
    };
    let mut process = Process {
        group: None,
        profile,
        child,
    };
    process.group = ProcessGroup::let_go(process.child.id())?;
    if let Some(group) = &process.group {
        group.end_with_us()?;
    }
    Ok(process)
}

/// Removes the profiles of browsers that ended together with Phoenix.
pub(super) fn remove_forgotten() {
    let Ok(all) = fs::read_dir(std::env::temp_dir()) else {
        return;
    };
    for entry in all.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        let is_ours = name.strip_prefix(PROFILE).is_some_and(|word| {
            word.len() == WORD_LENGTH && word.chars().all(|char| char.is_ascii_hexdigit())
        });
        // Not one that is a link: what lies behind it is somebody else's.
        let is_old = entry.metadata().is_ok_and(|it| {
            it.is_dir()
                && (it.created().or_else(|_| it.modified()))
                    .is_ok_and(|at| at.elapsed().is_ok_and(|age| age > FORGOTTEN_AFTER))
        });
        if is_ours && is_old {
            let _ = fs::remove_dir_all(entry.path());
        }
    }
}

fn form_of(value: &Value) -> Option<LoginForm> {
    let addresses = value["sends_to"].as_array()?;
    Some(LoginForm {
        page: value["page"].as_str()?.to_owned(),
        // One that is no text would be none to compare with.
        sends_to: (addresses.iter())
            .map(|address| address.as_str().map(str::to_owned))
            .collect::<Option<_>>()?,
        has_username: value["has_username"].as_bool()?,
        has_password: value["has_password"].as_bool()?,
    })
}

fn thing_of(value: &Value, mark: u32) -> Option<PageThing> {
    let text = |name: &str| value[name].as_str().unwrap_or_default().to_owned();
    let holds = |name: &str| value[name].as_bool().unwrap_or(false);
    value.is_object().then(|| PageThing {
        mark,
        kind: text("kind"),
        name: text("name"),
        purpose: text("purpose"),
        is_hidden: holds("is_hidden"),
        sends: holds("sends"),
        searches: holds("searches"),
        login: form_of(&value["login"]),
    })
}

impl BrowserPage for Page {
    fn go(&mut self, address: &str) -> Result<(), String> {
        self.world = None;
        let gone = self.ask("Page.navigate", json!({ "url": address }))?;
        match gone["errorText"].as_str() {
            Some(why) if !why.is_empty() => Err(format!("{why}.")),
            _ => Ok(()),
        }
    }

    fn read(&mut self) -> Result<SeenPage, String> {
        self.settle();
        let seen = self.run(&json!({ "what": "read" }))?;
        let text = |name: &str| seen[name].as_str().unwrap_or_default().to_owned();
        let things = seen["things"]
            .as_array()
            .map(Vec::as_slice)
            .unwrap_or_default();
        Ok(SeenPage {
            address: text("address"),
            title: text("title"),
            text: text("text"),
            things: (1..)
                .zip(things)
                .filter_map(|(mark, thing)| thing_of(thing, mark))
                .collect(),
        })
    }

    fn thing(&mut self, mark: u32) -> Option<PageThing> {
        let thing = self.run(&json!({ "what": "thing", "mark": mark })).ok()?;
        thing_of(&thing, mark)
    }

    fn click(&mut self, mark: u32) -> Result<(), String> {
        self.act(&json!({ "what": "click", "mark": mark }))
    }

    fn write(&mut self, mark: u32, text: &str, send: bool) -> Result<(), String> {
        self.act(&json!({ "what": "write", "mark": mark, "text": text }))?;
        if !send {
            return Ok(());
        }
        // Enter goes where the keys go, and that is the page's to change.
        let holds = self.run(&json!({ "what": "holds_keys", "mark": mark }))?;
        if holds != json!(true) {
            return Err("it is written, but the page took the keys away. Look again.".to_owned());
        }
        for kind in ["keyDown", "keyUp"] {
            let mut key = json!({
                "type": kind, "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13,
            });
            if kind == "keyDown" {
                key["text"] = json!("\r");
            }
            self.ask("Input.dispatchKeyEvent", key)?;
        }
        Ok(())
    }

    fn fill(
        &mut self,
        mark: u32,
        form: &LoginForm,
        username: Option<&str>,
        password: Option<&str>,
    ) -> Result<(), String> {
        self.act(&json!({
            "what": "fill",
            "mark": mark,
            "form": {
                "page": form.page,
                "sends_to": form.sends_to,
                "has_username": form.has_username,
                "has_password": form.has_password,
            },
            "username": username,
            "password": password,
        }))
    }

    fn scroll(&mut self, screens: i32) -> Result<(), String> {
        self.act(&json!({ "what": "scroll", "screens": screens }))
    }

    fn picture(&mut self, hidden: &[String]) -> Result<String, String> {
        if !hidden.is_empty() {
            self.act(&json!({ "what": "cover", "hidden": hidden }))?;
        }
        let taken = self.ask("Page.captureScreenshot", json!({ "format": "png" }));
        if !hidden.is_empty() {
            // A page that is another one by now has nothing covered.
            let _ = self.act(&json!({ "what": "uncover" }));
        }
        let taken = taken?;
        let png = taken["data"].as_str().ok_or("there is no picture.")?;
        Ok(png.to_owned())
    }

    fn has_ended(&mut self) -> bool {
        self.wire.as_ref().is_none_or(Wire::has_ended)
            || !matches!(self.process.child.try_wait(), Ok(None))
    }
}
