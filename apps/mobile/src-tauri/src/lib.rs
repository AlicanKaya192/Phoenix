//! The phone's app: it draws the page and passes its calls on to
//! `phoenix-phone`, which holds the line to the computer.

mod shell;

use phoenix_phone::{CallTrouble, LineState, PairingTrouble, Phone, Told};
use phoenix_protocol::{PhoneAnswer, PhoneCall, PhoneDenial, PhoneStep};
use serde::Serialize;
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager, State};

/// What happens on the line, for the page.
const TOLD: &str = "phone-told";
/// Where the app's own part says which phone it runs on, before this starts.
const THIS_PHONE: &str = "PHOENIX_THIS_PHONE";
/// What the computer's user sees of a phone that does not know its model.
const NAME: &str = if cfg!(target_os = "ios") {
    "iPhone"
} else {
    "Android"
};

#[derive(Serialize)]
struct PhoneNow {
    line: LineState,
    computer: Option<String>,
}

/// Why something was not done, by a name the page has words for.
#[derive(Serialize)]
#[serde(tag = "kind", content = "why", rename_all = "snake_case")]
enum Trouble {
    BadCode,
    OtherDigits,
    NoAnswer,
    NotKept,
    Refused(PhoneDenial),
}

impl From<PairingTrouble> for Trouble {
    fn from(trouble: PairingTrouble) -> Self {
        match trouble {
            PairingTrouble::Code(_) => Self::BadCode,
            PairingTrouble::OtherDigits => Self::OtherDigits,
            PairingTrouble::NoAnswer | PairingTrouble::NotBegun => Self::NoAnswer,
            PairingTrouble::NotKept(_) => Self::NotKept,
        }
    }
}

impl From<CallTrouble> for Trouble {
    fn from(trouble: CallTrouble) -> Self {
        match trouble {
            CallTrouble::NoLine => Self::NoAnswer,
            CallTrouble::Refused(why) => Self::Refused(why),
        }
    }
}

type Held<'a> = State<'a, Arc<Phone>>;

#[tauri::command]
fn phone_state(phone: Held<'_>) -> PhoneNow {
    PhoneNow {
        line: phone.state(),
        computer: phone.computer(),
    }
}

#[tauri::command]
async fn begin_pairing(
    phone: Held<'_>,
    code: String,
    name: Option<String>,
) -> Result<String, Trouble> {
    let name = name.as_deref().unwrap_or(NAME);
    Ok(phone.begin_pairing(&code, name).await?)
}

#[tauri::command]
async fn finish_pairing(phone: Held<'_>, same: bool) -> Result<bool, Trouble> {
    Ok(phone.finish_pairing(same).await?)
}

#[tauri::command]
async fn phone_call(phone: Held<'_>, call: PhoneCall) -> Result<PhoneAnswer, Trouble> {
    Ok(phone.call(call).await?)
}

#[tauri::command]
async fn wake_phone(phone: Held<'_>) -> Result<(), Trouble> {
    phone.wake().await;
    Ok(())
}

#[tauri::command]
fn forget_computer(phone: Held<'_>) -> Result<(), Trouble> {
    phone.forget().map_err(|_| Trouble::NotKept)
}

/// Does a step of an agent and tells the computer what became of it.
fn work(app: &AppHandle, id: u32, step: PhoneStep) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let outcome = shell::step(&app, step).await;
        if let Some(phone) = app.try_state::<Arc<Phone>>() {
            // Without a line the computer has given up already.
            let _ = phone.call(PhoneCall::Used { step: id, outcome }).await;
        }
    });
}

/// # Panics
///
/// If the app cannot be opened at all: there is no page to say so on.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(shell::init());
    // Asks who holds the phone before a command is let through.
    #[cfg(mobile)]
    let builder = builder.plugin(tauri_plugin_biometric::init());
    builder
        .setup(|app| {
            let folder = app.path().app_data_dir()?;
            let page = app.handle().clone();
            let tell = move |told| match told {
                Told::Use { id, step } => work(&page, id, step),
                told => {
                    shell::notice(&page, &told);
                    // Before the page is there it asks for the state itself.
                    let _ = page.emit(TOLD, told);
                }
            };
            let on = std::env::var(THIS_PHONE).ok();
            let phone = Phone::open(&folder, on.as_deref(), tell);
            let phone = tauri::async_runtime::block_on(phone)?;
            app.manage(phone);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            phone_state,
            begin_pairing,
            finish_pairing,
            phone_call,
            wake_phone,
            forget_computer,
        ])
        .run(tauri::generate_context!())
        .expect("the app opens");
}
