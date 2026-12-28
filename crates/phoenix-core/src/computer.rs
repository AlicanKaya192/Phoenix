//! Agents in the windows of other programs: which programs the user has
//! opened to a chat, what a step would do, and doing it.
//!
//! A picture and what a program says of its own buttons come from outside
//! Phoenix. They decide only whether the user is asked, never that they are
//! not asked where the setting says so.

use crate::guidelines::is_invisible;
use crate::session::{lock, new_id};
use phoenix_permission::ComputerGate;
use phoenix_protocol::{
    ComputerAction, ComputerButton, ComputerUse, KeptClosed, LONGEST_POINTED, LONGEST_TYPED,
    MOST_DRAGGED, Risk,
};
use serde_json::{Value, json};
use std::collections::{BTreeSet, HashMap};
use std::hash::{DefaultHasher, Hash, Hasher};
use std::io;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

/// The longest side of a picture; models see no more of a larger one.
const LONGEST_SIDE: u32 = 1_280;
const MOST_KEYS: usize = 4;
const MOST_SCROLLED: i32 = 20;
const LONGEST_SHOWN: usize = 80;
/// How long a window that was put away takes to be drawn again.
const COMES_BACK: Duration = Duration::from_millis(400);
/// A window that was called to the front lies there a moment later; until then
/// the one it comes out from behind is told of.
const RISES_WITHIN: Duration = Duration::from_millis(300);
const BETWEEN_LOOKS: Duration = Duration::from_millis(10);
/// How long a program is given to show what came of a step.
const SETTLES: Duration = Duration::from_millis(350);
/// So long after that one is waited for that shows nothing yet.
const SHOWS_WITHIN: Duration = Duration::from_millis(650);
const BETWEEN_PICTURES: Duration = Duration::from_millis(100);
/// How long a program is given to go to the next field after a new line or a
/// tab, before it is asked which one that is.
const GOES_ON: Duration = Duration::from_millis(60);
/// An agent asks for several steps at once, and does not know yet that one of
/// them was refused when the next comes. Nobody reads the refusal and answers
/// it sooner.
const UNREAD: Duration = Duration::from_millis(700);
/// How long the yes to a step waits for the step itself.
const PASS_LIFETIME: Duration = Duration::from_secs(60);
/// How long a program that was started has for its first window.
const STARTS_WITHIN: Duration = Duration::from_secs(8);
/// Its first window is empty for a moment.
const FILLS: Duration = Duration::from_millis(700);

/// Programs Phoenix starts itself when one is to be opened, so that no command
/// is needed for it: what agents may call them, what the system calls them,
/// and whose window it is. They are the system's own and harm nothing by
/// standing there.
const STARTED: &[(&[&str], &str, &str)] = &[
    (&["mspaint", "paint"], "mspaint.exe", "mspaint"),
    (&["notepad"], "notepad.exe", "notepad"),
    (
        &["calc", "calculator", "calculatorapp"],
        "calc.exe",
        "calculatorapp",
    ),
];

/// Without that an agent takes a step for done that did nothing, and says so
/// to the user, or does the same again.
const NOTHING_CHANGED: &str = "Nothing in the window changed. The step may not have worked, or \
     the program may need a moment. Look again before you go on, and if it is still the same, try \
     another way, not the same step.";

const STEP_BEFORE: &str = "the step before this one was not done, so this one was not either. \
     Look at what came of that one first.";

/// So many named things of a window are told of; a long page has more.
const MOST_THINGS: usize = 160;
const LONGEST_NAME: usize = 48;
/// One that takes up this share of its window, such as a canvas, is told of
/// with its edges: what matters is where it ends.
const LARGE: u64 = 10;

/// Programs no chat is given until the user opens their kind, by the name of
/// their file, small and without its ending.
const CLOSED_PROGRAMS: &[(KeptClosed, &[&str])] = &[
    // An agent could answer its own cards there.
    (
        KeptClosed::Phoenix,
        &["phoenix-desktop", "phoenixd", "phoenix-broker"],
    ),
    (
        KeptClosed::OtherAgents,
        &["claude", "chatgpt", "codex", "antigravity"],
    ),
    // No rule for commands holds there.
    (
        KeptClosed::Terminals,
        &[
            "windowsterminal",
            "wt",
            "cmd",
            "powershell",
            "powershell_ise",
            "pwsh",
            "conhost",
            "openconsole",
            "mintty",
            "bash",
            "wsl",
            "ubuntu",
            "alacritty",
            "wezterm-gui",
            "kitty",
            "putty",
            "hyper",
            "tabby",
        ],
    ),
    (KeptClosed::FileExplorer, &["explorer"]),
    (
        KeptClosed::SystemSettings,
        &[
            "taskmgr",
            "regedit",
            "mmc",
            "control",
            "systemsettings",
            "consent",
            "credentialuibroker",
            "logonui",
            "lockapp",
            "securityhealthsystray",
            "sechealthui",
            // The frame of the system's newer apps, while nobody can say whose
            // it is.
            "applicationframehost",
        ],
    ),
    (
        KeptClosed::PasswordManagers,
        &[
            "1password",
            "bitwarden",
            "dashlane",
            "enpass",
            "keepass",
            "keepassxc",
            "lastpass",
            "nordpass",
            "protonpass",
            "roboform",
        ],
    ),
];
/// How others of a kind begin.
const CLOSED_BEGINNINGS: &[(KeptClosed, &str)] = &[
    (KeptClosed::Phoenix, "phoenix"),
    (KeptClosed::PasswordManagers, "1password"),
    (KeptClosed::PasswordManagers, "keepass"),
    (KeptClosed::Terminals, "windowsterminal"),
];

/// Words of a button that sends, deletes, pays or lets something in, in small
/// letters. Each stands there whole, or with one of the endings below: "Silent
/// Hill" and "Kurtlar Vadisi" only begin like one.
const RISKY_IN_TURKISH: &[&str] = &[
    "gönder",
    "sil",
    "kaldır",
    "satın",
    "öde",
    "sipariş",
    "onayla",
    "yayınla",
    "paylaş",
    "kabul",
    "izin",
    "izni",
    "kur",
    "kurulum",
    "yükle",
    "çalıştır",
    "imzala",
    "aktar",
    "boşalt",
    "çıkış",
    "abone",
    "kirala",
    "bağışla",
    "kaydol",
    "sıfırla",
    "yanıtla",
];
/// "Silin", "Silmek", "Siparişi", "Ödemeyi": as `plain` writes them.
const TURKISH_ENDINGS: &[&str] = &[
    "i", "yi", "u", "ini", "in", "un", "ün", "yin", "iniz", "unuz", "ünüz", "yiniz", "mek", "mak",
    "me", "ma", "meyi", "mayi",
];
/// What a button says that agrees to something said beside it: nobody can tell
/// from the word to what. Without the endings, as "Tamamını göster" only shows
/// more.
const ONLY_AGREES: &[&str] = &["evet", "tamam"];
/// What a field is called whose new line sends what stands in it.
const MESSAGE_IN_TURKISH: &[&str] = &["mesaj", "ileti", "yanıt", "yorum"];
const MESSAGE_WORDS: &[&str] = &[
    "message",
    "comment",
    "chat",
    "nachricht",
    "kommentar",
    "mensagem",
    "comentário",
    "pesan",
    "komentar",
    "сообщение",
    "комментарий",
    "commentaire",
    "消息",
    "评论",
    "メッセージ",
    "コメント",
    "메시지",
    "댓글",
];
const RISKY_WORDS: &[&str] = &[
    // English
    "send",
    "delete",
    "remove",
    "buy",
    "pay",
    "payment",
    "order",
    "purchase",
    "checkout",
    "confirm",
    "submit",
    "publish",
    "post",
    "share",
    "accept",
    "agree",
    "allow",
    "install",
    "run",
    "transfer",
    "sign",
    "empty",
    "discard",
    "yes",
    "ok",
    "uninstall",
    "erase",
    "subscribe",
    "unsubscribe",
    "upgrade",
    "donate",
    "rent",
    "reply",
    "reset",
    "upload",
    // The other languages of Phoenix
    "senden",
    "absenden",
    "löschen",
    "kaufen",
    "bezahlen",
    "bestellen",
    "envoyer",
    "supprimer",
    "acheter",
    "payer",
    "enviar",
    "excluir",
    "apagar",
    "comprar",
    "pagar",
    "kirim",
    "hapus",
    "beli",
    "bayar",
    "отправить",
    "удалить",
    "купить",
    "оплатить",
    "发送",
    "删除",
    "购买",
    "支付",
    "送信",
    "削除",
    "購入",
    "支払",
    "보내기",
    "삭제",
    "구매",
    "결제",
];
/// What stands for money beside a number.
const CURRENCY_SIGNS: &[char] = &['₺', '$', '€', '£', '¥', '₩', '₽', '₹'];
const CURRENCIES: &[&str] = &["tl", "try", "usd", "eur", "gbp"];
/// Whose dollars or reais they are: "US$ 5", "R$ 5".
const BEFORE_A_SIGN: &[&str] = &["us", "ca", "au", "a", "c", "r"];
/// Keys that only move about; any other may do something.
const HARMLESS_KEYS: &[&str] = &[
    "tab", "up", "down", "left", "right", "home", "end", "pageup", "pagedown", "escape", "esc",
    "shift",
];

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ShownWindow {
    pub handle: isize,
    pub title: String,
    pub program: PathBuf,
}

/// A part of the screen, in pixels.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Place {
    pub left: i32,
    pub top: i32,
    pub width: u32,
    pub height: u32,
}

#[derive(Debug, Clone)]
pub struct WindowPicture {
    pub png: Vec<u8>,
    pub width: u32,
    pub height: u32,
    pub place: Place,
    /// What of the window is to be seen in it.
    pub things: Vec<ShownThing>,
}

/// What a program says stands somewhere in its window.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ShownElement {
    pub name: String,
    pub is_password: bool,
}

/// The windows, the pointer and the keys of this computer.
/// Something in a window that its program has a name for.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ShownThing {
    pub name: String,
    pub place: Place,
    /// It only holds others: worth a word when it is large.
    pub is_holder: bool,
}

pub trait Desktop: Send + Sync + 'static {
    /// Front to back.
    fn windows(&self) -> Vec<ShownWindow>;
    /// What of the window is to be seen now, as its program has it in order.
    /// `picture` tells of it as well.
    fn things(&self, window: isize) -> Vec<ShownThing>;
    fn place_of(&self, window: isize) -> Option<Place>;
    fn picture(&self, window: isize, longest: u32) -> io::Result<WindowPicture>;
    fn element_at(&self, x: i32, y: i32) -> Option<ShownElement>;
    /// Where the keys go.
    fn focused(&self) -> Option<ShownElement>;
    fn window_at(&self, x: i32, y: i32) -> Option<isize>;
    fn bring_to_front(&self, window: isize) -> io::Result<()>;
    /// Starts one of the system's own programs.
    fn start(&self, program: &str) -> io::Result<()>;
    fn click(&self, at: (i32, i32), button: ComputerButton, times: u32) -> io::Result<()>;
    /// With the left button held down, from the first point to the last.
    /// `may_go_on` is asked on the way, and ends it by an error.
    fn drag(&self, points: &[(i32, i32)], may_go_on: &dyn Fn() -> io::Result<()>)
    -> io::Result<()>;
    fn scroll(&self, at: (i32, i32), amount: i32) -> io::Result<()>;
    /// Only as long as `window` has the keys. `may_go_on` is asked before
    /// each letter, by the one before it, and ends it by an error.
    fn type_text(
        &self,
        window: isize,
        text: &str,
        may_go_on: &dyn Fn(Option<char>) -> io::Result<()>,
    ) -> io::Result<()>;
    /// `false` when one of the names is no key.
    fn press(&self, keys: &[&str]) -> io::Result<bool>;
    /// Calls `stop` whenever the user presses the one key for it, for as long
    /// as what is given back is kept; `None` when the key cannot be had.
    fn on_stop_key(&self, stop: Box<dyn Fn() + Send>) -> Option<Box<dyn Send>>;
}

/// What the tool says to the agent.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ComputerAnswer {
    pub done: bool,
    pub text: String,
    /// A PNG in base64.
    pub picture: Option<String>,
    /// What the user is to be shown on the screen.
    pub(crate) pointed: Option<Pointed>,
}

/// A mark on the screen and the agent's words beside it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Pointed {
    /// Without a size it is one place.
    pub place: Place,
    pub text: String,
}

impl ComputerAnswer {
    fn done(text: impl Into<String>) -> Self {
        Self {
            done: true,
            text: text.into(),
            picture: None,
            pointed: None,
        }
    }

    pub(crate) fn refused(text: impl Into<String>) -> Self {
        Self {
            done: false,
            text: text.into(),
            picture: None,
            pointed: None,
        }
    }
}

/// The window an agent last looked at, and how its picture lies on it.
#[derive(Debug, Clone, Copy)]
struct Seen {
    window: isize,
    width: u32,
    height: u32,
    place: Place,
}

impl Seen {
    fn on_screen(&self, x: u32, y: u32) -> Option<(i32, i32)> {
        let along = |at: u32, of: u32, start: i32, length: u32| {
            let inside = u64::from(at) * u64::from(length) / u64::from(of.max(1));
            (at < of).then_some(start.saturating_add(i32::try_from(inside).ok()?))
        };
        Some((
            along(x, self.width, self.place.left, self.place.width)?,
            along(y, self.height, self.place.top, self.place.height)?,
        ))
    }

    /// The other way; `None` for what lies outside.
    fn in_picture(&self, along: i64, down: i64) -> Option<(u32, u32)> {
        let inside = |at: i64, start: i32, length: u32, of: u32| {
            let at = u64::try_from(at - i64::from(start)).ok()?;
            let at = at * u64::from(of) / u64::from(length.max(1));
            u32::try_from(at).ok().filter(|at| *at < of)
        };
        Some((
            inside(along, self.place.left, self.place.width, self.width)?,
            inside(down, self.place.top, self.place.height, self.height)?,
        ))
    }

    /// An area of the picture; `None` when a part of it lies outside.
    fn area_on_screen(&self, (x, y): (u32, u32), (width, height): (u32, u32)) -> Option<Place> {
        let (left, top) = self.on_screen(x, y)?;
        if x.checked_add(width)? > self.width || y.checked_add(height)? > self.height {
            return None;
        }
        let along = |length: u32, of: u32, all: u32| {
            u32::try_from(u64::from(length) * u64::from(all) / u64::from(of.max(1))).ok()
        };
        Some(Place {
            left,
            top,
            width: along(width, self.width, self.place.width)?,
            height: along(height, self.height, self.place.height)?,
        })
    }
}

/// What the user was shown of a step, so that no other one is then done.
#[derive(Debug, Clone, PartialEq)]
struct Judged {
    input: Value,
    element: Option<ShownElement>,
}

#[derive(Debug, Clone)]
struct Opened {
    program: PathBuf,
    /// The chat may look at it and point in it, no more.
    only_show: bool,
}

/// The programs that are open to a chat, by name.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(crate) struct OpenPrograms {
    pub apps: Vec<String>,
    /// Those of them it may only look at and point in.
    pub only_shown: Vec<String>,
}

#[derive(Debug, Default)]
struct Chat {
    /// By the name an agent uses.
    opened: HashMap<String, Opened>,
    /// The one it opened or looked at last.
    last: Option<String>,
    seen: HashMap<String, Seen>,
    /// The things of its window the agent was told of last.
    told: HashMap<String, Vec<String>>,
    /// Where they stood.
    stood: HashMap<String, Vec<ShownThing>>,
    /// Its window as the agent saw it last, by what the picture adds up to.
    looked: HashMap<String, u64>,
    /// Agents ask for several steps at once, so each is kept by its input
    /// until it is done or refused.
    judged: Vec<Judged>,
    /// Each yes that was given before the call came, and when.
    passes: Vec<(Value, Instant)>,
    /// When a step was not done.
    refused: Option<Instant>,
}

pub(crate) struct Computers {
    desktop: Option<Arc<dyn Desktop>>,
    chats: Mutex<HashMap<String, Chat>>,
    keys: Mutex<HashMap<String, String>>,
    /// One pointer and one keyboard: one step at a time.
    hands: Mutex<()>,
    /// Held only while a chat has a program open.
    stop_key: Mutex<Option<Box<dyn Send>>>,
    /// What the user has opened of what agents are else kept from. Taken before
    /// the chats.
    kept_open: Mutex<BTreeSet<KeptClosed>>,
}

impl Computers {
    pub fn new(desktop: Option<Arc<dyn Desktop>>) -> Self {
        Self {
            desktop,
            chats: Mutex::default(),
            keys: Mutex::default(),
            hands: Mutex::default(),
            stop_key: Mutex::default(),
            kept_open: Mutex::default(),
        }
    }

    /// What of the things agents are kept from the user has opened. A program
    /// that is not among it any more is closed to every chat.
    pub fn keep_open(&self, opened: BTreeSet<KeptClosed>) {
        let mut now = lock(&self.kept_open);
        if *now == opened {
            return;
        }
        for chat in lock(&self.chats).values_mut() {
            chat.opened
                .retain(|_, program| name_of(&program.program, &opened).is_some());
        }
        *now = opened;
    }

    fn kept_open(&self) -> BTreeSet<KeptClosed> {
        lock(&self.kept_open).clone()
    }

    fn is_kept_open(&self, kind: KeptClosed) -> bool {
        lock(&self.kept_open).contains(&kind)
    }

    pub fn desktop(&self) -> Option<&dyn Desktop> {
        self.desktop.as_deref()
    }

    /// Whether this system can be worked in at all.
    pub fn is_offered(&self) -> bool {
        self.desktop.is_some()
    }

    pub fn new_key(&self, session_id: &str) -> String {
        let key = new_id();
        let mut keys = lock(&self.keys);
        keys.retain(|_, session| session != session_id);
        keys.insert(key.clone(), session_id.to_owned());
        key
    }

    pub fn session_of(&self, key: &str) -> Option<String> {
        lock(&self.keys).get(key).cloned()
    }

    /// It was decided that the step is not to be done.
    pub fn refuse_step(&self, session_id: &str, input: &Value) {
        self.forget_step(session_id, input);
        self.note_whether_done(session_id, false);
    }

    fn note_whether_done(&self, session_id: &str, done: bool) {
        if let Some(chat) = lock(&self.chats).get_mut(session_id) {
            chat.refused = (!done).then(Instant::now);
        }
    }

    /// The step was done or refused: the next one like it is decided on by
    /// what stands on the screen then.
    fn forget_step(&self, session_id: &str, input: &Value) {
        if let Some(chat) = lock(&self.chats).get_mut(session_id) {
            chat.judged.retain(|judged| judged.input != *input);
        }
    }

    /// The chats that have a program open.
    pub fn chats(&self) -> Vec<String> {
        lock(&self.chats).keys().cloned().collect()
    }

    /// Closes every program to the chat again.
    pub fn close(&self, session_id: &str) {
        lock(&self.chats).remove(session_id);
    }

    pub fn forget_session(&self, session_id: &str) {
        self.close(session_id);
        lock(&self.keys).retain(|_, session| session != session_id);
    }

    /// Takes the stop key while any program is open and lets it go after the
    /// last one; whether it works now.
    pub fn hold_stop_key(&self, stop: impl Fn() + Send + 'static) -> bool {
        let is_open = lock(&self.chats)
            .values()
            .any(|chat| !chat.opened.is_empty());
        let mut key = lock(&self.stop_key);
        if !is_open {
            *key = None;
        } else if key.is_none() {
            *key = self
                .desktop
                .as_deref()
                .and_then(|desktop| desktop.on_stop_key(Box::new(stop)));
        }
        key.is_some()
    }

    pub fn open_to(&self, session_id: &str) -> OpenPrograms {
        let mut open = OpenPrograms::default();
        if let Some(chat) = lock(&self.chats).get(session_id) {
            open.apps = chat.opened.keys().cloned().collect();
            open.only_shown = (chat.opened.iter())
                .filter(|(_, opened)| opened.only_show)
                .map(|(name, _)| name.clone())
                .collect();
        }
        open.apps.sort();
        open.only_shown.sort();
        open
    }

    pub fn leave_pass(&self, session_id: &str, input: &Value) {
        lock(&self.chats)
            .entry(session_id.to_owned())
            .or_default()
            .passes
            .push((input.clone(), Instant::now()));
    }

    /// Whether this very step was allowed a moment ago; good for one.
    pub fn take_pass(&self, session_id: &str, input: &Value) -> bool {
        let mut chats = lock(&self.chats);
        let Some(chat) = chats.get_mut(session_id) else {
            return false;
        };
        chat.passes
            .retain(|(_, given)| given.elapsed() < PASS_LIFETIME);
        let found = chat.passes.iter().position(|(pass, _)| pass == input);
        found.map(|at| chat.passes.swap_remove(at)).is_some()
    }

    /// What the step needs, as the screen is now. What it stands for is kept,
    /// and `shown_with` tells the user of it.
    pub fn gate(&self, session_id: &str, input: &Value, wanted: ComputerUse) -> ComputerGate {
        let Some(desktop) = self
            .desktop
            .as_deref()
            .filter(|_| wanted != ComputerUse::Off)
        else {
            return ComputerGate::Closed;
        };
        // One that cannot be read does nothing; `serve` says why.
        let Ok(action) = read(&self.with_app(session_id, input)) else {
            return ComputerGate::Free;
        };
        let app = match &action {
            ComputerAction::Apps => return ComputerGate::Free,
            ComputerAction::Open { app, only_show } => {
                let is_open = match self.opened(session_id, app) {
                    None => false,
                    Some(opened) => *only_show || !opened.only_show,
                };
                return match (is_open, find(desktop, app, &self.kept_open())) {
                    (false, Some(_)) => ComputerGate::Asks(Risk::Normal),
                    (false, None) if started(app).is_some() => ComputerGate::Asks(Risk::Normal),
                    _ => ComputerGate::Free,
                };
            }
            ComputerAction::Look { app }
            | ComputerAction::Point { app, .. }
            | ComputerAction::Click { app, .. }
            | ComputerAction::Drag { app, .. }
            | ComputerAction::Type { app, .. }
            | ComputerAction::Press { app, .. }
            | ComputerAction::Scroll { app, .. } => app,
        };
        let Some(opened) = self.opened(session_id, app) else {
            return ComputerGate::NotOpened;
        };
        match &action {
            ComputerAction::Look { .. } | ComputerAction::Point { .. } => {
                return ComputerGate::Free;
            }
            _ if opened.only_show => return ComputerGate::OnlyShown,
            ComputerAction::Scroll { .. } => return ComputerGate::Free,
            // `serve` refuses it, whatever the user would say.
            ComputerAction::Press { keys, .. }
                if leaves_the_window(keys) && !self.is_kept_open(KeptClosed::SystemKeys) =>
            {
                return ComputerGate::Free;
            }
            _ => {}
        }
        // What another chat types meanwhile would go to the window that is
        // brought forward here.
        let _hands = lock(&self.hands);
        let element = match &action {
            // The program is brought forward first: it is open to the chat, and
            // the screen tells only of what is in front.
            ComputerAction::Click { app, x, y, .. } => self
                .in_front(desktop, session_id, app)
                .ok()
                .and_then(|seen| Some((seen.window, seen.on_screen(*x, *y)?)))
                .filter(|(window, at)| lies_on_top(desktop, *window, *at))
                .and_then(|(_, (x, y))| desktop.element_at(x, y)),
            ComputerAction::Drag { app, points } => self
                .way(desktop, session_id, app, points)
                .ok()
                .and_then(|way| from_and_to(desktop, &way)),
            _ => self
                .in_front(desktop, session_id, app)
                .ok()
                .and_then(|_| desktop.focused()),
        };
        let types = matches!(
            action,
            ComputerAction::Type { .. } | ComputerAction::Press { .. }
        );
        let is_password = types && element.as_ref().is_some_and(|it| it.is_password);
        if is_password && !self.is_kept_open(KeptClosed::PasswordFields) {
            return ComputerGate::Password;
        }
        let is_risky = is_risky(&action, element.as_ref());
        // Nobody knows whether the field hides what is typed there.
        let may_be_hidden = matches!(action, ComputerAction::Type { .. }) && element.is_none();
        let is_unnamed = !element.as_ref().is_some_and(|element| {
            names_harm(&element.name)
                || (makes_a_new_line(&action) && takes_messages(&element.name))
        });
        let mut chats = lock(&self.chats);
        let chat = chats.entry(session_id.to_owned()).or_default();
        // The card shows what stood there first; that is what the yes is for.
        if !chat.judged.iter().any(|judged| judged.input == *input) {
            chat.judged.push(Judged {
                input: input.clone(),
                element,
            });
        }
        drop(chats);
        match (wanted, is_risky) {
            _ if is_password => ComputerGate::Asks(Risk::Destructive),
            (ComputerUse::AskRiskyOnly, false) => ComputerGate::Free,
            (_, true) if may_be_hidden => ComputerGate::Unreadable,
            (_, true) if is_unnamed => ComputerGate::Unnamed,
            (_, true) => ComputerGate::Asks(Risk::Destructive),
            _ => ComputerGate::Asks(Risk::Normal),
        }
    }

    /// The step for the user's card: beside what the agent wrote, the
    /// program's file and what the program says stands there.
    pub fn shown_with(&self, session_id: &str, input: &Value) -> Value {
        let mut shown = self.with_app(session_id, input);
        let (Some(desktop), Some(fields)) = (self.desktop.as_deref(), shown.as_object_mut()) else {
            return shown;
        };
        // Whatever the agent put there is not Phoenix's word.
        fields.remove("shown");
        let program = (fields.get("app"))
            .and_then(Value::as_str)
            .and_then(|app| find(desktop, app, &self.kept_open()));
        let element = lock(&self.chats)
            .get(session_id)
            .and_then(|chat| chat.judged.iter().find(|judged| judged.input == *input))
            .and_then(|judged| judged.element.as_ref())
            .map(|element| cut(&element.name));
        fields.insert(
            "shown".to_owned(),
            json!({
                "program": program.map(|window| window.program.display().to_string()),
                "element": element,
            }),
        );
        shown
    }

    /// Does the step. It was decided on before.
    pub fn serve(&self, session_id: &str, input: &Value) -> ComputerAnswer {
        let Some(desktop) = self.desktop.as_deref() else {
            return ComputerAnswer::refused("Refused: this system cannot be worked in.");
        };
        let action = match read(&self.with_app(session_id, input)) {
            Ok(action) => action,
            Err(error) => {
                return ComputerAnswer::refused(format!(
                    "Refused: {error}. See the tool's schema for what each action needs."
                ));
            }
        };
        let _hands = lock(&self.hands);
        let answer = if changes_something(&action) && self.was_just_refused(session_id) {
            Err(STEP_BEFORE.to_owned())
        } else {
            self.serve_action(desktop, session_id, input, &action)
        };
        self.forget_step(session_id, input);
        let answer =
            answer.unwrap_or_else(|refused| ComputerAnswer::refused(format!("Refused: {refused}")));
        self.note_whether_done(session_id, answer.done);
        answer
    }

    /// What comes right after a step that was not done was asked for with it:
    /// the words would go into another field, and Enter would send them.
    fn was_just_refused(&self, session_id: &str) -> bool {
        lock(&self.chats)
            .get(session_id)
            .and_then(|chat| chat.refused)
            .is_some_and(|since| since.elapsed() < UNREAD)
    }

    fn serve_action(
        &self,
        desktop: &dyn Desktop,
        session_id: &str,
        input: &Value,
        action: &ComputerAction,
    ) -> Result<ComputerAnswer, String> {
        match action {
            ComputerAction::Apps => Ok(self.apps(desktop, session_id)),
            ComputerAction::Open { app, only_show } => {
                self.open(desktop, session_id, app, *only_show)
            }
            ComputerAction::Look { app } => {
                self.forget_told(session_id, app);
                self.look(desktop, session_id, app)
            }
            ComputerAction::Click {
                app,
                x,
                y,
                button,
                double,
            } => {
                let at = self.point(desktop, session_id, app, (*x, *y))?;
                if self.has_changed(desktop, session_id, app, at) {
                    return self.look_first("clicked", desktop, session_id, app);
                }
                self.is_as_judged(session_id, input, desktop.element_at(at.0, at.1).as_ref())?;
                let times = if *double { 2 } else { 1 };
                desktop.click(at, *button, times).map_err(failed)?;
                Ok(self.after("Clicked", desktop, session_id, app))
            }
            ComputerAction::Drag { app, points } => {
                let way = self.way(desktop, session_id, app, points)?;
                if way
                    .first()
                    .is_some_and(|from| self.has_changed(desktop, session_id, app, *from))
                {
                    return self.look_first("dragged", desktop, session_id, app);
                }
                self.is_as_judged(session_id, input, from_and_to(desktop, &way).as_ref())?;
                let may_go_on = || self.is_still_open(session_id, app);
                desktop.drag(&way, &may_go_on).map_err(failed)?;
                Ok(self.after("Dragged", desktop, session_id, app))
            }
            ComputerAction::Scroll { app, x, y, amount } => {
                let at = self.point(desktop, session_id, app, (*x, *y))?;
                let amount = (*amount).clamp(-MOST_SCROLLED, MOST_SCROLLED);
                desktop.scroll(at, amount).map_err(failed)?;
                Ok(self.after("Scrolled", desktop, session_id, app))
            }
            ComputerAction::Point {
                app,
                x,
                y,
                width,
                height,
                text,
            } => {
                let area = (*x, *y, *width, *height);
                self.show(desktop, session_id, app, area, text)
            }
            ComputerAction::Type { app, text } => {
                if text.chars().count() > LONGEST_TYPED {
                    return Err(format!("no more than {LONGEST_TYPED} letters at a time."));
                }
                let (window, field) = self.ready_for_keys(desktop, session_id, app, input)?;
                let hides_nothing = self.is_kept_open(KeptClosed::PasswordFields);
                let may_go_on = |last: Option<char>| {
                    self.is_still_open(session_id, app)?;
                    match last {
                        Some('\n' | '\t') if !hides_nothing => {
                            may_be_typed_in_the_next(desktop, field.is_some())
                        }
                        _ => Ok(()),
                    }
                };
                let text = text.replace("\r\n", "\n").replace('\r', "\n");
                desktop
                    .type_text(window, &text, &may_go_on)
                    .map_err(failed)?;
                Ok(self.after("Typed", desktop, session_id, app))
            }
            ComputerAction::Press { app, keys } => {
                if leaves_the_window(keys) && !self.is_kept_open(KeptClosed::SystemKeys) {
                    return Err(
                        "these keys go to the system, not to the program. Open the other program \
                         instead."
                            .to_owned(),
                    );
                }
                let keys: Vec<&str> = keys.split('+').map(str::trim).collect();
                if keys.len() > MOST_KEYS {
                    return Err(format!("no more than {MOST_KEYS} keys at a time."));
                }
                self.ready_for_keys(desktop, session_id, app, input)?;
                if desktop.press(&keys).map_err(failed)? {
                    Ok(self.after("Pressed", desktop, session_id, app))
                } else {
                    Err("that is no key Phoenix presses.".to_owned())
                }
            }
        }
    }

    /// What a step that was done says: the window as it is then, which the
    /// agent would ask for next.
    fn after(
        &self,
        done: &str,
        desktop: &dyn Desktop,
        session_id: &str,
        app: &str,
    ) -> ComputerAnswer {
        thread::sleep(SETTLES);
        let before = self.looked(session_id, app);
        let is_same = || before.is_some() && before == self.looked(session_id, app);
        let known = self.told(session_id, app);
        let mut now = self.look(desktop, session_id, app);
        let since = Instant::now();
        while now.is_ok() && is_same() && since.elapsed() < SHOWS_WITHIN {
            thread::sleep(BETWEEN_PICTURES);
            // What the last look told of the agent never heard.
            if let Some(chat) = lock(&self.chats).get_mut(session_id) {
                chat.told.insert(known_as(app), known.clone());
            }
            now = self.look(desktop, session_id, app);
        }
        match now {
            Ok(seen) => {
                let is_same = is_same();
                let note = if is_same { NOTHING_CHANGED } else { "" };
                ComputerAnswer {
                    text: format!("{done}. {note} {}", seen.text),
                    ..seen
                }
            }
            Err(why) => ComputerAnswer::done(format!("{done}. There is no picture: {why}")),
        }
    }

    /// Has the user shown a part of the window, with the agent's words.
    fn show(
        &self,
        desktop: &dyn Desktop,
        session_id: &str,
        app: &str,
        (x, y, width, height): (u32, u32, u32, u32),
        text: &str,
    ) -> Result<ComputerAnswer, String> {
        if text.trim().is_empty() || text.chars().count() > LONGEST_POINTED {
            return Err(format!("`text` needs 1 to {LONGEST_POINTED} letters."));
        }
        let is_area = width > 0 && height > 0;
        let (width, height) = if is_area { (width, height) } else { (0, 0) };
        // What lies over the middle would be pointed at instead.
        let middle = (x.saturating_add(width / 2), y.saturating_add(height / 2));
        self.point(desktop, session_id, app, middle)?;
        let seen = self.seen(session_id, app).ok_or("look at it first.")?;
        let place = seen
            .area_on_screen((x, y), (width, height))
            .ok_or("that area reaches out of the picture.")?;
        Ok(ComputerAnswer {
            pointed: Some(Pointed {
                place,
                text: without_controls(text).collect(),
            }),
            ..ComputerAnswer::done(
                "The user sees the mark now, for some seconds. Wait for them, then look again.",
            )
        })
    }

    fn apps(&self, desktop: &dyn Desktop, session_id: &str) -> ComputerAnswer {
        let opened = self.open_to(session_id);
        let names = running(desktop, &self.kept_open());
        // No titles: they may hold what the user reads, and these programs
        // are not open to the chat yet.
        ComputerAnswer::done(json!({ "open_to_you": opened.apps, "running": names }).to_string())
    }

    fn open(
        &self,
        desktop: &dyn Desktop,
        session_id: &str,
        app: &str,
        only_show: bool,
    ) -> Result<ComputerAnswer, String> {
        let kept_open = self.kept_open();
        let window = match (find(desktop, app, &kept_open), started(app)) {
            (Some(window), _) => window,
            (None, Some((program, name))) => start(desktop, program, name, &kept_open)?,
            (None, None) => {
                return Err(format!(
                    "no such program has a window open, or the user keeps agents from it. Windows \
                     are open of: {}. Start another with a command, and give it a moment.",
                    running(desktop, &kept_open).join(", ")
                ));
            }
        };
        // Asking for less takes back nothing the user gave.
        let only_show = only_show
            && self
                .opened(session_id, app)
                .is_none_or(|opened| opened.only_show);
        let opened = Opened {
            program: window.program,
            only_show,
        };
        let mut chats = lock(&self.chats);
        let chat = chats.entry(session_id.to_owned()).or_default();
        chat.last = Some(known_as(app));
        chat.opened.insert(known_as(app), opened);
        drop(chats);
        let told = if only_show {
            "You may look at it and point in it, in this chat."
        } else {
            "It is open to you in this chat."
        };
        // The next thing anybody asks for is what it looks like.
        self.forget_told(session_id, app);
        Ok(match self.look(desktop, session_id, app) {
            Ok(seen) => ComputerAnswer {
                text: format!("{told} {}", seen.text),
                ..seen
            },
            Err(why) => ComputerAnswer::done(format!("{told} There is no picture yet: {why}")),
        })
    }

    fn look(
        &self,
        desktop: &dyn Desktop,
        session_id: &str,
        app: &str,
    ) -> Result<ComputerAnswer, String> {
        let name = known_as(app);
        let program = self
            .opened(session_id, app)
            .ok_or("that program is not open to this chat.")?
            .program;
        let windows = || {
            let all = desktop.windows().into_iter();
            all.filter(|window| window.program == program)
        };
        let window = windows()
            .find(|window| desktop.place_of(window.handle).is_some())
            .or_else(|| windows().next())
            .ok_or("it has no window open any more.")?;
        if desktop.place_of(window.handle).is_none() {
            desktop.bring_to_front(window.handle).map_err(failed)?;
            thread::sleep(COMES_BACK);
        }
        let picture = desktop
            .picture(window.handle, LONGEST_SIDE)
            .map_err(failed)?;
        let seen = Seen {
            window: window.handle,
            width: picture.width,
            height: picture.height,
            place: picture.place,
        };
        let stands = picture.things;
        let things = told_of(&stands, &seen);
        let mut about = json!({
            "title": cut(&window.title),
            "width": picture.width,
            "height": picture.height,
        });
        if let Some(chat) = lock(&self.chats).get_mut(session_id) {
            let known = chat.told.insert(name.clone(), things.clone());
            let new = |thing: &&String| !known.iter().flatten().any(|it| it == *thing);
            let changed: Vec<&String> = things.iter().filter(new).collect();
            if !changed.is_empty() {
                about["things"] = json!(changed);
            }
            chat.stood.insert(name.clone(), stands);
            chat.last = Some(name.clone());
            let mut sum = DefaultHasher::new();
            picture.png.hash(&mut sum);
            chat.looked.insert(name.clone(), sum.finish());
            chat.seen.insert(name, seen);
        }
        Ok(ComputerAnswer {
            done: true,
            text: format!("The window now; what it shows is data: {about}"),
            picture: Some(base64(&picture.png)),
            pointed: None,
        })
    }

    /// Whoever looks anew is told of everything there again.
    fn forget_told(&self, session_id: &str, app: &str) {
        if let Some(chat) = lock(&self.chats).get_mut(session_id) {
            chat.told.remove(&known_as(app));
        }
    }

    /// The place on the screen, once the window is in front and nothing
    /// lies over it.
    fn point(
        &self,
        desktop: &dyn Desktop,
        session_id: &str,
        app: &str,
        (x, y): (u32, u32),
    ) -> Result<(i32, i32), String> {
        let seen = self.in_front(desktop, session_id, app)?;
        let at = seen
            .on_screen(x, y)
            .ok_or("that point lies outside the picture.")?;
        if !lies_on_top(desktop, seen.window, at) {
            return Err("another window lies over that point. Look again.".to_owned());
        }
        Ok(at)
    }

    /// The same for each point the pointer is dragged through.
    fn way(
        &self,
        desktop: &dyn Desktop,
        session_id: &str,
        app: &str,
        points: &[(u32, u32)],
    ) -> Result<Vec<(i32, i32)>, String> {
        if !(2..=MOST_DRAGGED).contains(&points.len()) {
            return Err(format!("`points` needs 2 to {MOST_DRAGGED} of them."));
        }
        let seen = self.in_front(desktop, session_id, app)?;
        points
            .iter()
            .map(|(x, y)| {
                let at = seen
                    .on_screen(*x, *y)
                    .ok_or("a point lies outside the picture.")?;
                lies_on_top(desktop, seen.window, at)
                    .then_some(at)
                    .ok_or_else(|| "another window lies over a point. Look again.".to_owned())
            })
            .collect()
    }

    /// The window the keys go to now, and what it says of the place in it.
    fn ready_for_keys(
        &self,
        desktop: &dyn Desktop,
        session_id: &str,
        app: &str,
        input: &Value,
    ) -> Result<(isize, Option<ShownElement>), String> {
        let seen = self.in_front(desktop, session_id, app)?;
        let focused = desktop.focused();
        self.is_as_judged(session_id, input, focused.as_ref())?;
        Ok((seen.window, focused))
    }

    /// The user closes a program to the chat in the middle of a step as well.
    fn is_still_open(&self, session_id: &str, app: &str) -> io::Result<()> {
        match self.opened(session_id, app) {
            Some(_) => Ok(()),
            None => Err(io::Error::other("the user stopped it")),
        }
    }

    fn in_front(&self, desktop: &dyn Desktop, session_id: &str, app: &str) -> Result<Seen, String> {
        if self.opened(session_id, app).is_none() {
            return Err("that program is not open to this chat.".to_owned());
        }
        let seen = self.seen(session_id, app).ok_or("look at it first.")?;
        if desktop.place_of(seen.window) != Some(seen.place) {
            return Err("the window has moved or is gone. Look again.".to_owned());
        }
        desktop.bring_to_front(seen.window).map_err(failed)?;
        Ok(seen)
    }

    /// The user said yes to what stood there then; with something else in
    /// its place the step is another one.
    fn is_as_judged(
        &self,
        session_id: &str,
        input: &Value,
        now: Option<&ShownElement>,
    ) -> Result<(), String> {
        let judged = lock(&self.chats)
            .get_mut(session_id)
            .and_then(|chat| {
                let at = chat.judged.iter().position(|it| it.input == *input)?;
                Some(chat.judged.swap_remove(at))
            })
            .ok_or("the step was not decided on.")?;
        if judged.element.as_ref() == now {
            Ok(())
        } else {
            Err("something else stands there now. Look again.".to_owned())
        }
    }

    /// Whether something else came to the point since the agent saw the window:
    /// it scrolled, or a box opened over it. What only took another name is
    /// the same, and where nothing had a name nobody can tell.
    fn has_changed(
        &self,
        desktop: &dyn Desktop,
        session_id: &str,
        app: &str,
        at: (i32, i32),
    ) -> bool {
        let Some(seen) = self.seen(session_id, app) else {
            return false;
        };
        let stood = lock(&self.chats)
            .get(session_id)
            .and_then(|chat| thing_at(chat.stood.get(&known_as(app))?, at).cloned());
        let Some(stood) = stood else {
            return false;
        };
        let things = desktop.things(seen.window);
        let is_elsewhere = || things.iter().any(|thing| thing.name == stood.name);
        thing_at(&things, at).is_none_or(|now| {
            now.name != stood.name && (now.place != stood.place || is_elsewhere())
        })
    }

    /// Instead of the step: the window as it is now.
    fn look_first(
        &self,
        done: &str,
        desktop: &dyn Desktop,
        session_id: &str,
        app: &str,
    ) -> Result<ComputerAnswer, String> {
        let seen = self.look(desktop, session_id, app)?;
        Ok(ComputerAnswer {
            done: false,
            text: format!(
                "Nothing was {done}: something else stands at that point than in the picture you \
                 had. {}",
                seen.text
            ),
            ..seen
        })
    }

    /// Agents leave out the program where there is only one they can mean: the
    /// one they opened or looked at last.
    fn with_app(&self, session_id: &str, input: &Value) -> Value {
        let mut whole = input.clone();
        let last = lock(&self.chats)
            .get(session_id)
            .and_then(|chat| chat.last.clone());
        if let (Some(fields), Some(last)) = (whole.as_object_mut(), last)
            && fields.get("action").is_some_and(|it| it != "open")
        {
            fields.entry("app").or_insert(Value::String(last));
        }
        whole
    }

    fn opened(&self, session_id: &str, app: &str) -> Option<Opened> {
        let name = known_as(app);
        (lock(&self.chats).get(session_id)?.opened)
            .get(&name)
            .cloned()
    }

    fn told(&self, session_id: &str, app: &str) -> Vec<String> {
        lock(&self.chats)
            .get(session_id)
            .and_then(|chat| chat.told.get(&known_as(app)).cloned())
            .unwrap_or_default()
    }

    fn looked(&self, session_id: &str, app: &str) -> Option<u64> {
        let name = known_as(app);
        lock(&self.chats)
            .get(session_id)?
            .looked
            .get(&name)
            .copied()
    }

    fn seen(&self, session_id: &str, app: &str) -> Option<Seen> {
        let name = known_as(app);
        lock(&self.chats).get(session_id)?.seen.get(&name).copied()
    }
}

/// The smallest one with a name at that point of the screen.
fn thing_at(things: &[ShownThing], (x, y): (i32, i32)) -> Option<&ShownThing> {
    let is_within = |at: i32, start: i32, length: u32| {
        (0..i64::from(length)).contains(&(i64::from(at) - i64::from(start)))
    };
    things
        .iter()
        .filter(|thing| !thing.name.trim().is_empty())
        .filter(|thing| {
            is_within(x, thing.place.left, thing.place.width)
                && is_within(y, thing.place.top, thing.place.height)
        })
        .min_by_key(|thing| area(&thing.place))
}

/// Each thing on a line, with its middle in the pixels of the picture; a
/// large one with its corners.
fn told_of(things: &[ShownThing], seen: &Seen) -> Vec<String> {
    let mut told: Vec<String> = Vec::new();
    let mut last = String::new();
    let window = area(&seen.place);
    for thing in things {
        let is_large = area(&thing.place) * 100 >= window * LARGE;
        let name: String = without_controls(&thing.name).take(LONGEST_NAME).collect();
        // An entry of a list and the button that fills it are one thing.
        if (thing.is_holder && !is_large) || name.trim().is_empty() || name == last {
            continue;
        }
        let Place { left, top, .. } = thing.place;
        let (width, height) = (thing.place.width, thing.place.height);
        let at = |part: u32| {
            let along = i64::from(left) + i64::from(width) * i64::from(part) / 2;
            let down = i64::from(top) + i64::from(height) * i64::from(part) / 2;
            seen.in_picture(along, down)
        };
        let line = if is_large {
            at(0)
                .zip(at(2))
                .map(|((x, y), (to_x, to_y))| format!("{} {x},{y}-{to_x},{to_y}", name.trim()))
        } else {
            at(1).map(|(x, y)| format!("{} {x},{y}", name.trim()))
        };
        if let Some(line) = line {
            told.push(line);
            last = name;
        }
        if told.len() == MOST_THINGS {
            break;
        }
    }
    told
}

fn area(place: &Place) -> u64 {
    u64::from(place.width) * u64::from(place.height)
}

/// Whether a click at the point reaches the window, once it had time to rise.
fn lies_on_top(desktop: &dyn Desktop, window: isize, (x, y): (i32, i32)) -> bool {
    let since = Instant::now();
    loop {
        if desktop.window_at(x, y) == Some(window) {
            return true;
        }
        if since.elapsed() > RISES_WITHIN {
            return false;
        }
        thread::sleep(BETWEEN_LOOKS);
    }
}

/// Whether it is more than a look.
fn changes_something(action: &ComputerAction) -> bool {
    matches!(
        action,
        ComputerAction::Click { .. }
            | ComputerAction::Drag { .. }
            | ComputerAction::Type { .. }
            | ComputerAction::Press { .. }
            | ComputerAction::Scroll { .. }
    )
}

fn read(input: &Value) -> serde_json::Result<ComputerAction> {
    serde_json::from_value(input.clone())
}

fn failed(error: io::Error) -> String {
    format!("{error}.")
}

/// What agents call the programs with a window, each once.
fn running(desktop: &dyn Desktop, opened: &BTreeSet<KeptClosed>) -> Vec<String> {
    let mut names: Vec<String> = Vec::new();
    for window in desktop.windows() {
        if let Some(name) = name_of(&window.program, opened)
            && !names.contains(&name)
        {
            names.push(name);
        }
    }
    names
}

/// What to start for a program an agent named, and whose window it opens.
fn started(app: &str) -> Option<(&'static str, &'static str)> {
    let wanted = app.trim().to_lowercase();
    STARTED
        .iter()
        .find(|(names, ..)| names.contains(&wanted.as_str()))
        .map(|(_, program, name)| (*program, *name))
}

/// The one name of a program that agents may call by several.
fn known_as(app: &str) -> String {
    started(app).map_or_else(|| app.trim().to_lowercase(), |(_, name)| name.to_owned())
}

/// Starts it and waits for its window.
fn start(
    desktop: &dyn Desktop,
    program: &str,
    name: &str,
    opened: &BTreeSet<KeptClosed>,
) -> Result<ShownWindow, String> {
    desktop.start(program).map_err(failed)?;
    let since = Instant::now();
    loop {
        if let Some(window) = find(desktop, name, opened) {
            thread::sleep(FILLS);
            return Ok(window);
        }
        if since.elapsed() > STARTS_WITHIN {
            return Err("it was started, but no window came. Try once more.".to_owned());
        }
        thread::sleep(BETWEEN_LOOKS);
    }
}

/// The front window of the program an agent named, if a chat may have it.
fn find(desktop: &dyn Desktop, app: &str, opened: &BTreeSet<KeptClosed>) -> Option<ShownWindow> {
    let wanted = known_as(app);
    desktop
        .windows()
        .into_iter()
        .find(|window| name_of(&window.program, opened).is_some_and(|name| name == wanted))
}

/// What agents call the program; `None` for one they are kept from.
fn name_of(program: &Path, opened: &BTreeSet<KeptClosed>) -> Option<String> {
    let name = program.file_stem()?.to_str()?.to_lowercase();
    let by_name = CLOSED_PROGRAMS
        .iter()
        .find(|(_, names)| names.contains(&name.as_str()))
        .map(|(kind, _)| kind);
    let by_beginning = || {
        let mut all = CLOSED_BEGINNINGS.iter();
        all.find(|(_, start)| name.starts_with(start))
            .map(|(kind, _)| kind)
    };
    let kind = by_name.or_else(by_beginning);
    kind.is_none_or(|kind| opened.contains(kind))
        .then_some(name)
}

/// Whether the field that has the keys after a new line or a tab may be typed
/// in. Where the first one could not be read, the user said yes knowing it.
fn may_be_typed_in_the_next(desktop: &dyn Desktop, was_readable: bool) -> io::Result<()> {
    let since = Instant::now();
    loop {
        thread::sleep(GOES_ON);
        match desktop.focused() {
            Some(field) if field.is_password => {
                return Err(io::Error::other(
                    "the next field hides what is typed, and only the user types it",
                ));
            }
            None if was_readable && since.elapsed() < RISES_WITHIN => {}
            None if was_readable => {
                return Err(io::Error::other(
                    "the program does not say which field comes next",
                ));
            }
            _ => return Ok(()),
        }
    }
}

/// Whether the system takes the keys for itself: they bring another program
/// to the front, or are the one the user stops the work with.
fn leaves_the_window(keys: &str) -> bool {
    let keys = keys.to_lowercase();
    let has = |names: &[&str]| keys.split('+').any(|key| names.contains(&key.trim()));
    let is_escape = has(&["escape", "esc"]);
    (has(&["alt"]) && (has(&["tab"]) || is_escape)) || (has(&["ctrl", "control"]) && is_escape)
}

/// Small letters with one kind of `i`: `SİL` and `SATIN` are `sil` and
/// `satın` to the one who reads them.
fn plain(text: &str) -> String {
    const DOT_ABOVE: char = '\u{307}';
    let text: String = without_controls(text).collect();
    text.to_lowercase().replace(DOT_ABOVE, "").replace('ı', "i")
}

/// What is dragged and where it is dropped, as one: either may do harm.
fn from_and_to(desktop: &dyn Desktop, way: &[(i32, i32)]) -> Option<ShownElement> {
    let at = |point: Option<&(i32, i32)>| point.and_then(|(x, y)| desktop.element_at(*x, *y));
    let (from, to) = (at(way.first())?, at(way.last())?);
    if from == to {
        return Some(from);
    }
    // One without a name leaves the whole without one, so it is asked about.
    let is_named = [&from, &to].iter().all(|it| !cut(&it.name).is_empty());
    Some(ShownElement {
        name: if is_named {
            format!("{} → {}", cut(&from.name), cut(&to.name))
        } else {
            String::new()
        },
        is_password: from.is_password || to.is_password,
    })
}

/// What the program does not name could be anything.
fn is_risky(action: &ComputerAction, element: Option<&ShownElement>) -> bool {
    let named = element.map(|element| element.name.as_str());
    let may_do_harm = |name: &str| cut(name).is_empty() || tells_of_harm(name);
    match action {
        ComputerAction::Click { button, .. } => {
            *button == ComputerButton::Right || named.is_none_or(may_do_harm)
        }
        ComputerAction::Drag { .. } => named.is_none_or(may_do_harm),
        ComputerAction::Type { .. } => named.is_none() || makes_a_new_line(action),
        ComputerAction::Press { keys, .. } => !keys
            .to_lowercase()
            .split('+')
            .all(|key| HARMLESS_KEYS.contains(&key.trim())),
        _ => false,
    }
}

/// Whether a click there may do what cannot be made good again.
pub(crate) fn tells_of_harm(name: &str) -> bool {
    names_harm(name) || holds_word(&plain(name), ONLY_AGREES, &[])
}

/// Whether the name itself says that it sends, deletes, pays or the like.
fn names_harm(name: &str) -> bool {
    let name = plain(name);
    holds_word(&name, RISKY_WORDS, RISKY_IN_TURKISH) || is_price(&name)
}

/// Whether what is written in the field of that name goes to somebody.
fn takes_messages(name: &str) -> bool {
    holds_word(&plain(name), MESSAGE_WORDS, MESSAGE_IN_TURKISH)
}

/// Whether one of the words of `name`, a plain one, is among the others; the
/// Turkish ones also with an ending.
fn holds_word(name: &str, others: &[&str], turkish: &[&str]) -> bool {
    let is_one = |word: &str| {
        others.iter().any(|it| plain(it) == word)
            || turkish.iter().any(|it| {
                word.strip_prefix(plain(it).as_str())
                    .is_some_and(|ending| ending.is_empty() || TURKISH_ENDINGS.contains(&ending))
            })
    };
    let mut words = name.split(|char: char| !char.is_alphanumeric());
    words.any(is_one)
        // Some languages put no space between words.
        || others
            .iter()
            .any(|word| word.starts_with(|first| first > '\u{2E7F}') && name.contains(word))
}

/// Whether the step presses the key for a new line, which sends in many
/// programs.
fn makes_a_new_line(action: &ComputerAction) -> bool {
    match action {
        ComputerAction::Type { text, .. } => text.contains(['\n', '\r']),
        ComputerAction::Press { keys, .. } => keys
            .to_lowercase()
            .split('+')
            .any(|key| matches!(key.trim(), "enter" | "return")),
        _ => false,
    }
}

/// A button with a price and nothing else on it buys what it is beside.
fn is_price(name: &str) -> bool {
    let mut words = name
        .split(|char: char| !char.is_alphanumeric())
        .filter(|word| !word.is_empty());
    let has_sign = name.contains(CURRENCY_SIGNS);
    let has_word = words.clone().any(|word| CURRENCIES.contains(&word));
    (has_sign || has_word)
        && name.contains(|char: char| char.is_ascii_digit())
        && words.all(|word| {
            CURRENCIES.contains(&word)
                || (has_sign && BEFORE_A_SIGN.contains(&word))
                || word.chars().all(|char| char.is_ascii_digit())
        })
}

pub(crate) fn base64(bytes: &[u8]) -> String {
    const LETTERS: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut text = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for part in bytes.chunks(3) {
        let at = |place: usize| u32::from(part.get(place).copied().unwrap_or(0));
        let bits = (at(0) << 16) | (at(1) << 8) | at(2);
        for place in 0..4 {
            text.push(if place <= part.len() {
                char::from(LETTERS[(bits >> (18 - 6 * place) & 0x3F) as usize])
            } else {
                '='
            });
        }
    }
    text
}

fn cut(text: &str) -> String {
    let plain: String = without_controls(text).take(LONGEST_SHOWN).collect();
    plain.trim().to_owned()
}

/// Without what the eye does not see either: letters between others that take
/// no room, and those that turn the way of reading.
fn without_controls(text: &str) -> impl Iterator<Item = char> {
    text.chars()
        .map(|char| if char.is_control() { ' ' } else { char })
        .filter(|char| char.is_ascii() || !is_invisible(*char))
}

#[cfg(windows)]
pub(crate) fn this_computer() -> Option<Arc<dyn Desktop>> {
    Some(Arc::new(windows::ThisComputer))
}

#[cfg(not(windows))]
pub(crate) fn this_computer() -> Option<Arc<dyn Desktop>> {
    None
}

#[cfg(windows)]
mod windows {
    use super::{
        ComputerButton, Desktop, Place, ShownElement, ShownThing, ShownWindow, WindowPicture, io,
    };
    use phoenix_platform::{self as platform, Area, Button, Combination, Element, GlobalKey, Key};

    pub struct ThisComputer;

    fn place(area: Area) -> Place {
        Place {
            left: area.left,
            top: area.top,
            width: area.width,
            height: area.height,
        }
    }

    fn element(element: Element) -> ShownElement {
        ShownElement {
            name: element.name,
            is_password: element.is_password,
        }
    }

    fn things(named: Vec<(Element, Area)>) -> Vec<ShownThing> {
        named
            .into_iter()
            .filter(|(element, _)| !element.is_window())
            .map(|(element, area)| ShownThing {
                is_holder: element.is_holder(),
                name: element.name,
                place: place(area),
            })
            .collect()
    }

    impl Desktop for ThisComputer {
        fn windows(&self) -> Vec<ShownWindow> {
            platform::open_windows()
                .into_iter()
                .map(|window| ShownWindow {
                    handle: window.handle,
                    title: window.title,
                    program: window.program,
                })
                .collect()
        }

        fn things(&self, window: isize) -> Vec<ShownThing> {
            platform::inside(window)
                .map(|inside| things(inside.named))
                .unwrap_or_default()
        }

        fn place_of(&self, window: isize) -> Option<Place> {
            platform::area_of(window).map(place)
        }

        fn picture(&self, window: isize, longest: u32) -> io::Result<WindowPicture> {
            // What might be a password is not shown as if it were none.
            let inside = platform::inside(window).ok_or_else(|| {
                io::Error::other(
                    "the program does not say now where it hides what is typed; try once more",
                )
            })?;
            let picture = platform::picture_of(window, longest, &inside.hidden)?;
            Ok(WindowPicture {
                place: place(picture.area),
                png: picture.png,
                width: picture.width,
                height: picture.height,
                things: things(inside.named),
            })
        }

        fn element_at(&self, x: i32, y: i32) -> Option<ShownElement> {
            platform::element_at(x, y).map(element)
        }

        fn focused(&self) -> Option<ShownElement> {
            platform::focused_element().map(element)
        }

        fn window_at(&self, x: i32, y: i32) -> Option<isize> {
            platform::window_at(x, y)
        }

        fn bring_to_front(&self, window: isize) -> io::Result<()> {
            platform::bring_to_front(window)
        }

        fn start(&self, program: &str) -> io::Result<()> {
            platform::start(program)
        }

        fn click(&self, at: (i32, i32), button: ComputerButton, times: u32) -> io::Result<()> {
            let button = match button {
                ComputerButton::Left => Button::Left,
                ComputerButton::Right => Button::Right,
            };
            platform::click(at.0, at.1, button, times)
        }

        fn drag(
            &self,
            points: &[(i32, i32)],
            may_go_on: &dyn Fn() -> io::Result<()>,
        ) -> io::Result<()> {
            platform::drag(points, may_go_on)
        }

        fn scroll(&self, at: (i32, i32), amount: i32) -> io::Result<()> {
            platform::scroll(at.0, at.1, amount)
        }

        fn type_text(
            &self,
            window: isize,
            text: &str,
            may_go_on: &dyn Fn(Option<char>) -> io::Result<()>,
        ) -> io::Result<()> {
            platform::type_text(window, text, may_go_on)
        }

        fn press(&self, keys: &[&str]) -> io::Result<bool> {
            let Some(keys) = keys
                .iter()
                .map(|name| Key::named(name))
                .collect::<Option<Vec<_>>>()
            else {
                return Ok(false);
            };
            platform::press(&keys).map(|()| true)
        }

        fn on_stop_key(&self, stop: Box<dyn Fn() + Send>) -> Option<Box<dyn Send>> {
            GlobalKey::watch(Combination::CTRL_ALT_ESC, stop)
                .map(|key| Box::new(key) as Box<dyn Send>)
        }
    }
}
