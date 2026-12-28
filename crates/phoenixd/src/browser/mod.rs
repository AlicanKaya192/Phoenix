//! The browser agents work in: Edge or Chrome of this computer without a
//! window, with a profile of its own that is empty at its start and removed
//! at its end. `wire` speaks with it, `page.js` reads and touches the page.

mod page;
mod wire;

use crate::service::{CoreService, core_error};
use page::Page;
use phoenix_core::{AgentLauncher, BrowserFault, BrowserPage, Browsers, LoginFault, MayVisit};
use phoenix_protocol::{
    BrowserReply, BrowserRequest, BrowserView, LoginReply, LoginRequest, ResponseBody, RpcError,
};
use std::path::PathBuf;
use std::sync::Arc;
use std::thread;
use tokio::runtime::Handle;

/// Where the browsers that can be driven are, the one that comes with the
/// system first. Below one of the folders the system names.
#[cfg(windows)]
const PLACES: &[(&str, &str, &str)] = &[
    (
        "Microsoft Edge",
        "ProgramFiles(x86)",
        r"Microsoft\Edge\Application\msedge.exe",
    ),
    (
        "Microsoft Edge",
        "ProgramFiles",
        r"Microsoft\Edge\Application\msedge.exe",
    ),
    (
        "Google Chrome",
        "ProgramFiles",
        r"Google\Chrome\Application\chrome.exe",
    ),
    (
        "Google Chrome",
        "ProgramFiles(x86)",
        r"Google\Chrome\Application\chrome.exe",
    ),
    (
        "Google Chrome",
        "LOCALAPPDATA",
        r"Google\Chrome\Application\chrome.exe",
    ),
];
#[cfg(target_os = "macos")]
const PLACES: &[(&str, &str)] = &[
    (
        "Google Chrome",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ),
    (
        "Microsoft Edge",
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    ),
    (
        "Chromium",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ),
];
/// By their names on the path.
#[cfg(not(any(windows, target_os = "macos")))]
const NAMES: &[(&str, &str)] = &[
    ("Google Chrome", "google-chrome"),
    ("Chromium", "chromium"),
    ("Microsoft Edge", "microsoft-edge"),
];

/// The browser this computer has.
pub struct ThisBrowser {
    found: Option<(&'static str, PathBuf)>,
    runtime: Handle,
}

impl ThisBrowser {
    /// Looks for it once. Called where a runtime is running.
    pub fn find() -> Self {
        thread::spawn(page::remove_forgotten);
        Self {
            found: found(),
            runtime: Handle::current(),
        }
    }
}

#[cfg(windows)]
fn found() -> Option<(&'static str, PathBuf)> {
    PLACES
        .iter()
        .filter_map(|(name, folder, rest)| {
            Some((*name, PathBuf::from(std::env::var_os(folder)?).join(rest)))
        })
        .find(|(_, path)| path.is_file())
}

#[cfg(target_os = "macos")]
fn found() -> Option<(&'static str, PathBuf)> {
    PLACES
        .iter()
        .map(|(name, path)| (*name, PathBuf::from(path)))
        .find(|(_, path)| path.is_file())
}

#[cfg(not(any(windows, target_os = "macos")))]
fn found() -> Option<(&'static str, PathBuf)> {
    NAMES.iter().find_map(|(name, command)| {
        let found = phoenix_platform::program(command, &[]).ok()?;
        Some((*name, PathBuf::from(found.get_program())))
    })
}

impl Browsers for ThisBrowser {
    fn program(&self) -> Option<String> {
        self.found.as_ref().map(|(name, _)| (*name).to_owned())
    }

    fn start(&self, may_visit: MayVisit) -> Result<Box<dyn BrowserPage>, String> {
        let (_, program) = (self.found.as_ref()).ok_or("there is no browser on this computer.")?;
        let page = Page::start(program, may_visit, &self.runtime)?;
        Ok(Box::new(page))
    }
}

impl<L: AgentLauncher> CoreService<L> {
    pub(crate) async fn on_browser(
        &self,
        request: BrowserRequest,
    ) -> Result<ResponseBody, RpcError> {
        let browsers = self.core.browsers();
        let done = match request {
            BrowserRequest::Look => Ok(()),
            BrowserRequest::Switch { on } => browsers.switch(on),
            BrowserRequest::AddSite { site } => browsers.add_site(&site),
            BrowserRequest::RemoveSite { site } => browsers.remove_site(&site),
            BrowserRequest::SetMinutes { minutes } => browsers.set_minutes(minutes),
            BrowserRequest::VisitUnasked { on } => browsers.visit_unasked(on),
            BrowserRequest::WriteSecrets { on } => browsers.write_secrets(on),
            BrowserRequest::Close { session_id } => {
                browsers.close(&session_id);
                Ok(())
            }
            BrowserRequest::Watch { session_id } => {
                let core = Arc::clone(&self.core);
                // Drawing the page takes as long as it takes.
                let looked = move || core.browsers().watched(&session_id);
                let view = tokio::task::spawn_blocking(looked).await;
                return Ok(ResponseBody::Browser {
                    reply: BrowserReply::View {
                        view: view.unwrap_or(BrowserView::Busy),
                    },
                });
            }
        };
        let reply = match done {
            Ok(()) => BrowserReply::Listing {
                listing: browsers.listing(),
            },
            Err(BrowserFault::Refused(refusal)) => BrowserReply::Refused { refusal },
            Err(BrowserFault::Store(failure)) => return Err(core_error(failure.into())),
        };
        Ok(ResponseBody::Browser { reply })
    }

    pub(crate) fn on_logins(&self, request: LoginRequest) -> Result<ResponseBody, RpcError> {
        let browsers = self.core.browsers();
        let logins = browsers.logins();
        let done = match request {
            LoginRequest::Look => Ok(()),
            LoginRequest::Switch { on } => logins.switch(on),
            LoginRequest::Add { login } => logins.add(login),
            LoginRequest::Remove { id } => logins.remove(&id),
        };
        let reply = match done {
            Ok(()) => LoginReply::Listing {
                listing: browsers.login_listing(),
            },
            Err(LoginFault::Refused(refusal)) => LoginReply::Refused { refusal },
            Err(LoginFault::Store(failure)) => return Err(core_error(failure.into())),
        };
        Ok(ResponseBody::Logins { reply })
    }
}
