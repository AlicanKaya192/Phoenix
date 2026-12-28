//! The preview: the page of the user's own server, in a web view of its own
//! beside the chat.
//!
//! No capability names that web view, so its page can call nothing of the
//! shell. It keeps its cookies in a folder of its own, downloads nothing,
//! opens no window and is given no camera, microphone, place or clipboard.
//! What a page loads into itself is the page's: Phoenix decides only where
//! the preview as a whole goes.

mod address;
mod picked;

use crate::core_process::CoreLink;
use crate::tray::MAIN_WINDOW;
use address::{Reach, reach, site, typed};
use picked::Picked;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;
use tauri::ipc::{Channel, Response};
use tauri::webview::{NewWindowResponse, PageLoadEvent, PermissionResponse, WebviewBuilder};
use tauri::{
    AppHandle, Manager, PhysicalPosition, PhysicalSize, Rect, State, Url, Webview, WebviewUrl,
};

const PREVIEW: &str = "onizleme";
const DATA_FOLDER: &str = "preview";
const PICKER: &str = include_str!("picker.js");
const MARKER: &str = include_str!("marker.js");
/// Until the page has drawn what was just written on it.
const DRAWN_AFTER: Duration = Duration::from_millis(150);
/// The longest side of a picture; the agents' models see no more.
const LONGEST_SIDE: u32 = 1_568;
const LOOK_EVERY: Duration = Duration::from_millis(200);
/// What a web view shows before its first page.
const NO_PAGE: &str = "about:blank";

/// Where the preview stands in the window, in the screen's own pixels.
#[derive(Debug, Clone, Copy, Deserialize)]
pub struct Place {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
}

impl Place {
    fn bounds(self) -> Rect {
        Rect {
            position: PhysicalPosition::new(self.x, self.y).into(),
            size: PhysicalSize::new(self.width, self.height).into(),
        }
    }
}

/// What the window hears of the preview.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Told {
    /// The preview goes there now.
    Opened {
        address: String,
        is_local: bool,
    },
    /// It would go there; the user is asked first.
    Asked {
        address: String,
        site: String,
    },
    /// It never goes there.
    Refused {
        address: String,
    },
    Picked {
        element: Picked,
    },
}

#[derive(Default)]
struct Shown {
    tell: Option<Channel<Told>>,
    own_ports: Vec<u16>,
    /// The sites the user said yes to, until the preview is closed.
    allowed: HashSet<String>,
    /// Waits for the user's yes.
    asked: Option<Url>,
    /// The number of the question for an element that is still open.
    picking: Option<u64>,
    questions: u64,
}

impl Shown {
    /// Whether the preview may go there, and what the window is told of it.
    fn decide(&mut self, url: &Url) -> (bool, Told) {
        let address = url.to_string();
        let reach = reach(url, &self.own_ports);
        let is_local = reach == Reach::Local;
        match reach {
            Reach::Never => (false, Told::Refused { address }),
            Reach::Outside if !self.allowed.contains(&site(url)) => {
                self.asked = Some(url.clone());
                let site = site(url);
                (false, Told::Asked { address, site })
            }
            Reach::Local | Reach::Outside => {
                self.asked = None;
                (true, Told::Opened { address, is_local })
            }
        }
    }

    /// The address that waited, if the user's answer is about its site.
    fn answered(&mut self, about: &str, allow: bool) -> Option<Url> {
        let url = self.asked.take_if(|url| site(url) == about)?;
        allow.then(|| {
            self.allowed.insert(about.to_owned());
            url
        })
    }

    fn start_picking(&mut self) -> u64 {
        self.questions += 1;
        self.picking = Some(self.questions);
        self.questions
    }

    /// The element, unless the question was taken back or answered before.
    fn heard(&mut self, answer: &str, question: u64) -> Option<Picked> {
        if self.picking != Some(question) {
            return None;
        }
        let picked = Picked::read(answer, question)?;
        self.picking = None;
        Some(picked)
    }
}

#[derive(Default)]
pub struct Preview(Mutex<Shown>);

impl Preview {
    fn shown(&self) -> MutexGuard<'_, Shown> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// The lock is let go first: the window may answer at once.
    fn tell(&self, told: Told) {
        let tell = self.shown().tell.clone();
        if let Some(tell) = tell {
            // A window that is gone needs to hear nothing.
            let _ = tell.send(told);
        }
    }

    fn may_go(&self, url: &Url) -> bool {
        if url.as_str() == NO_PAGE {
            return true;
        }
        let (may_go, told) = self.shown().decide(url);
        self.tell(told);
        may_go
    }
}

/// Opens the page the user typed. `tell` hears of this preview until another
/// one is opened with its own.
#[tauri::command]
pub async fn open_preview(
    app: AppHandle,
    preview: State<'_, Preview>,
    link: State<'_, Arc<CoreLink>>,
    address: String,
    place: Place,
    tell: Channel<Told>,
) -> Result<(), String> {
    // Without the core its port is not known, and the preview must not reach it.
    let core = link.wait(Duration::ZERO)?.port;
    let page = tauri::is_dev()
        .then(|| app.config().build.dev_url.as_ref()?.port())
        .flatten();
    {
        let mut shown = preview.shown();
        shown.tell = Some(tell);
        shown.own_ports = [Some(core), page].into_iter().flatten().collect();
    }
    match typed(&address) {
        Some(url) => go(&app, &preview, &url, Some(place)),
        None => {
            preview.tell(Told::Refused { address });
            Ok(())
        }
    }
}

/// Answers for the site the user was asked about, and for no other.
#[tauri::command]
pub async fn answer_preview(
    app: AppHandle,
    preview: State<'_, Preview>,
    site: String,
    allow: bool,
    place: Place,
) -> Result<(), String> {
    let url = preview.shown().answered(&site, allow);
    url.map_or(Ok(()), |url| go(&app, &preview, &url, Some(place)))
}

/// Puts the preview where the window has room for it; without one it is
/// hidden, as it would lie over whatever the window shows there.
#[tauri::command]
pub async fn place_preview(app: AppHandle, place: Option<Place>) -> Result<(), String> {
    let Some(webview) = app.get_webview(PREVIEW) else {
        return Ok(());
    };
    match place {
        Some(place) => webview
            .set_bounds(place.bounds())
            .and_then(|()| webview.show()),
        None => webview.hide(),
    }
    .map_err(failed)
}

#[tauri::command]
pub async fn reload_preview(app: AppHandle) -> Result<(), String> {
    app.get_webview(PREVIEW)
        .map_or(Ok(()), |webview| webview.reload().map_err(failed))
}

/// Ends the preview; what the user allowed ends with it.
#[tauri::command]
pub async fn close_preview(app: AppHandle, preview: State<'_, Preview>) -> Result<(), String> {
    let questions = preview.shown().questions;
    *preview.shown() = Shown {
        questions,
        ..Shown::default()
    };
    app.get_webview(PREVIEW)
        .map_or(Ok(()), |webview| webview.close().map_err(failed))
}

/// Lets the user pick an element of the page, or takes that back.
#[tauri::command]
pub async fn pick_in_preview(
    app: AppHandle,
    preview: State<'_, Preview>,
    on: bool,
) -> Result<(), String> {
    let Some(webview) = app.get_webview(PREVIEW) else {
        return Ok(());
    };
    if !on {
        preview.shown().picking = None;
        return webview.eval(stop_picker()).map_err(failed);
    }
    let question = preview.shown().start_picking();
    webview.eval(start_picker(question)).map_err(failed)?;
    let app = app.clone();
    thread::spawn(move || wait_for_pick(&app, question));
    Ok(())
}

/// What the user does with the marks they draw over the page.
#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(tag = "do", rename_all = "snake_case")]
pub enum Marking {
    Draw {
        tool: MarkTool,
    },
    /// The page takes clicks again; the marks stay.
    Rest,
    Undo,
    Clear,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MarkTool {
    Pen,
    Box,
    Text,
}

impl Marking {
    fn script(self) -> String {
        match self {
            Self::Draw { tool } => {
                let tool = serde_json::json!(tool);
                format!("({MARKER})({tool})")
            }
            Self::Rest => "globalThis.__phoenixMark?.use?.(null)".to_owned(),
            Self::Undo => "globalThis.__phoenixMark?.undo?.()".to_owned(),
            Self::Clear => "globalThis.__phoenixMark?.stop?.()".to_owned(),
        }
    }
}

#[tauri::command]
pub async fn mark_preview(app: AppHandle, marking: Marking) -> Result<(), String> {
    app.get_webview(PREVIEW).map_or(Ok(()), |webview| {
        webview.eval(marking.script()).map_err(failed)
    })
}

/// The page as it stands there with its marks, as a PNG; empty where Phoenix
/// can take no picture.
#[tauri::command]
pub async fn picture_preview(app: AppHandle) -> Result<Response, String> {
    let Some(webview) = app.get_webview(PREVIEW) else {
        return Ok(Response::new(Vec::new()));
    };
    webview
        .eval("globalThis.__phoenixMark?.finish?.()")
        .map_err(failed)?;
    let png = tauri::async_runtime::spawn_blocking(move || {
        thread::sleep(DRAWN_AFTER);
        picture(&webview)
    });
    Ok(Response::new(png.await.map_err(failed)??))
}

#[cfg(windows)]
fn picture(webview: &Webview) -> Result<Vec<u8>, String> {
    let window = webview.window();
    let inside = window.inner_position().map_err(failed)?;
    let (at, size) = (
        webview.position().map_err(failed)?,
        webview.size().map_err(failed)?,
    );
    let part = phoenix_platform::Area {
        left: inside.x + at.x,
        top: inside.y + at.y,
        width: size.width,
        height: size.height,
    };
    let handle = window.hwnd().map_err(failed)?.0 as isize;
    phoenix_platform::picture_of_part(handle, part, LONGEST_SIDE)
        .map(|picture| picture.png)
        .map_err(|error| format!("Sayfanın görüntüsü alınamadı: {error}"))
}

#[cfg(not(windows))]
fn picture(_: &Webview) -> Result<Vec<u8>, String> {
    Ok(Vec::new())
}

/// The page has no way to call the shell, so the shell looks what it left.
fn wait_for_pick(app: &AppHandle, question: u64) {
    loop {
        thread::sleep(LOOK_EVERY);
        let preview = app.state::<Preview>();
        if preview.shown().picking != Some(question) {
            return;
        }
        let Some(webview) = app.get_webview(PREVIEW) else {
            return;
        };
        let asking = app.clone();
        let asked = webview.eval_with_callback(look_at_picker(), move |answer| {
            let preview = asking.state::<Preview>();
            let picked = preview.shown().heard(&answer, question);
            if let Some(element) = picked {
                if let Some(webview) = asking.get_webview(PREVIEW) {
                    // A page that is gone took the picker with it.
                    let _ = webview.eval(stop_picker());
                }
                preview.tell(Told::Picked { element });
            }
        });
        if asked.is_err() {
            return;
        }
    }
}

fn start_picker(question: u64) -> String {
    format!("({PICKER})({question})")
}

fn look_at_picker() -> &'static str {
    "globalThis.__phoenixPick?.picked ?? null"
}

fn stop_picker() -> &'static str {
    "globalThis.__phoenixPick?.stop?.()"
}

/// Goes there if it may; the web view asks `may_go` again, for this address
/// and for every one the page leads to.
fn go(app: &AppHandle, preview: &Preview, url: &Url, place: Option<Place>) -> Result<(), String> {
    let (may_go, told) = preview.shown().decide(url);
    if !may_go {
        preview.tell(told);
        return Ok(());
    }
    if let Some(webview) = app.get_webview(PREVIEW) {
        return webview.navigate(url.clone()).map_err(failed);
    }
    let window = app
        .get_window(MAIN_WINDOW)
        .ok_or("Phoenix'in penceresi yok.")?;
    let place = place.ok_or("Önizlemenin yeri belli değil.")?.bounds();
    window
        .add_child(builder(app, url)?, place.position, place.size)
        .map(drop)
        .map_err(failed)
}

fn builder(app: &AppHandle, url: &Url) -> Result<WebviewBuilder<tauri::Wry>, String> {
    let folder = app.path().app_data_dir().map_err(failed)?.join(DATA_FOLDER);
    let (going, opening) = (app.clone(), app.clone());
    Ok(
        WebviewBuilder::new(PREVIEW, WebviewUrl::External(url.clone()))
            .data_directory(folder)
            .devtools(false)
            .browser_accelerator_keys(false)
            .general_autofill_enabled(false)
            .on_navigation(move |url| going.state::<Preview>().may_go(url))
            // A link to a new window opens in this one, if it may.
            .on_new_window(move |url, _| {
                let _ = go(&opening, &opening.state::<Preview>(), &url, None);
                NewWindowResponse::Deny
            })
            .on_download(|_, _| false)
            .on_permission_request(|_, _| PermissionResponse::Deny)
            .on_page_load(|webview, page| {
                let preview = webview.state::<Preview>();
                let picking = preview.shown().picking;
                if let (PageLoadEvent::Finished, Some(question)) = (page.event(), picking) {
                    let _ = webview.eval(start_picker(question));
                }
            }),
    )
}

fn failed(error: tauri::Error) -> String {
    format!("Önizleme açılamadı: {error}")
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{Value, json};

    fn url(address: &str) -> Url {
        Url::parse(address).expect(address)
    }

    fn may_go(shown: &mut Shown, address: &str) -> bool {
        shown.decide(&url(address)).0
    }

    #[test]
    fn page_of_this_computer_cannot_lead_outside_without_a_yes_for_that_site() {
        let mut shown = Shown::default();
        assert!(may_go(&mut shown, "http://localhost:5173/giris"));
        let (went, told) = shown.decide(&url("https://giris.example.com/oturum?a=1"));
        assert!(!went);
        assert_eq!(
            told,
            Told::Asked {
                address: "https://giris.example.com/oturum?a=1".to_owned(),
                site: "https://giris.example.com".to_owned(),
            }
        );

        // An answer about another site opens nothing and leaves the question.
        assert_eq!(shown.answered("https://example.com", true), None);
        let opened = shown.answered("https://giris.example.com", true);
        assert_eq!(opened, Some(url("https://giris.example.com/oturum?a=1")));
        assert!(may_go(&mut shown, "https://giris.example.com/baska"));
        for other in [
            "http://giris.example.com",
            "https://example.com",
            "https://giris.example.com:8443",
        ] {
            assert!(!may_go(&mut shown, other), "{other}");
        }
    }

    #[test]
    fn no_opens_nothing_and_an_old_question_is_not_answered_later() {
        let mut shown = Shown::default();
        shown.decide(&url("https://example.com/"));
        assert_eq!(shown.answered("https://example.com", false), None);
        assert_eq!(shown.answered("https://example.com", true), None);

        shown.decide(&url("https://example.com/"));
        assert!(may_go(&mut shown, "http://localhost:5173"));
        assert_eq!(shown.answered("https://example.com", true), None);
        assert!(!may_go(&mut shown, "https://example.com/"));
    }

    #[test]
    fn element_is_heard_once_and_only_while_it_is_asked_for() {
        let answer = |turn: u64| {
            let element = json!({
                "turn": turn, "tag": "b", "id": "", "classes": [], "text": "", "width": 1,
                "height": 1,
            });
            json!(element.to_string()).to_string()
        };
        let mut shown = Shown::default();
        assert_eq!(shown.heard(&answer(0), 0), None);

        let first = shown.start_picking();
        assert_eq!(shown.heard("null", first), None);
        let second = shown.start_picking();
        assert_eq!(shown.heard(&answer(first), first), None);
        assert!(shown.heard(&answer(second), second).is_some());
        assert_eq!(shown.heard(&answer(second), second), None);
    }

    #[test]
    fn marks_are_told_as_the_window_writes_them() {
        let script = |marking: Value| {
            let marking: Marking = serde_json::from_value(marking).expect("it is one");
            marking.script()
        };
        let draw = |tool: &str| script(json!({ "do": "draw", "tool": tool }));
        for tool in ["pen", "box", "text"] {
            assert!(draw(tool).ends_with(&format!("(\"{tool}\")")));
        }
        assert!(script(json!({ "do": "rest" })).ends_with("use?.(null)"));
        assert!(script(json!({ "do": "undo" })).ends_with("undo?.()"));
        assert!(script(json!({ "do": "clear" })).ends_with("stop?.()"));
    }

    /// A capability that names a window holds for every web view in it, the
    /// preview too.
    #[test]
    fn no_capability_reaches_the_preview() {
        for text in [
            include_str!("../../capabilities/main.json"),
            include_str!("../../capabilities/ada.json"),
        ] {
            let capability: Value = serde_json::from_str(text).expect("JSON");
            assert_eq!(capability.get("windows"), None);
            assert_eq!(capability.get("remote"), None);
            let webviews = capability["webviews"].as_array().expect("web views");
            assert!(!webviews.is_empty());
            for webview in webviews {
                let name = webview.as_str().expect("a name");
                assert!(name != PREVIEW && !name.contains('*'), "{name}");
            }
        }
    }
}
