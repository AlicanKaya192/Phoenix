//! What the app has the phone itself do: the agents' steps on it, and the
//! notices while the app is not seen. The page can call none of it.

use phoenix_phone::Told;
use phoenix_protocol::{EventKind, PhoneMessage, PhoneStep, PhoneStepOutcome, PhoneStepRefusal};
use tauri::plugin::TauriPlugin;
use tauri::{AppHandle, Manager, Wry};

#[cfg(target_os = "android")]
struct Shell(tauri::plugin::PluginHandle<Wry>);

pub fn init() -> TauriPlugin<Wry> {
    tauri::plugin::Builder::new("phone-shell")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _app.manage(Shell(
                _api.register_android_plugin("app.phoenix.mobile", "ShellPlugin")?,
            ));
            Ok(())
        })
        .build()
}

/// Has the phone do a step of an agent.
#[cfg_attr(not(target_os = "android"), allow(unused_variables))]
pub async fn step(app: &AppHandle, step: PhoneStep) -> PhoneStepOutcome {
    #[cfg(target_os = "android")]
    if let Some(shell) = app.try_state::<Shell>() {
        return match shell.0.run_mobile_plugin_async("step", step).await {
            Ok(outcome) => outcome,
            Err(_) => PhoneStepOutcome::Refused {
                why: PhoneStepRefusal::Failed,
            },
        };
    }
    PhoneStepOutcome::Refused {
        why: PhoneStepRefusal::Off,
    }
}

/// What a notice says of it, never what was written, and the chat it is of.
fn news(told: &Told) -> Option<(&'static str, &str)> {
    let Told::Message { message } = told else {
        return None;
    };
    let PhoneMessage::Happened { event } = &**message else {
        return None;
    };
    let what = match event.kind {
        EventKind::TurnFinished { .. } => "done",
        EventKind::PermissionRequested { .. }
        | EventKind::QuestionAsked { .. }
        | EventKind::PlanProposed { .. } => "asks",
        _ => return None,
    };
    Some((what, &event.session_id))
}

/// Tells the user of it, if they want that and do not look at the app.
#[cfg_attr(not(target_os = "android"), allow(unused_variables))]
pub fn notice(app: &AppHandle, told: &Told) {
    let Some((what, chat)) = news(told) else {
        return;
    };
    #[cfg(target_os = "android")]
    if let Some(shell) = app.try_state::<Shell>() {
        let shell = shell.0.clone();
        let payload = serde_json::json!({ "what": what, "chat": chat });
        tauri::async_runtime::spawn(async move {
            // A notice that is not shown is not missed by the app.
            let _ = shell
                .run_mobile_plugin_async::<()>("happened", payload)
                .await;
        });
    }
}
