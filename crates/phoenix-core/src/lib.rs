//! The session manager behind the Phoenix core process.

mod agent;
mod agent_suggestion;
mod asking;
mod awake;
mod backup;
mod board;
mod bridge;
mod browser;
mod changed;
mod chat_export;
mod chat_note;
mod computer;
mod container;
mod core;
mod cut_off;
mod diagnostics;
mod documents;
mod draft;
mod endings;
mod folder_trust;
mod fork;
mod guidelines;
mod handoff;
mod later;
mod library;
mod limits;
mod local;
mod local_api;
mod login;
mod loop_guard;
mod marks;
mod mcp;
mod memory;
mod merge;
mod notice;
mod obsidian;
mod page;
mod phone_hands;
mod phones;
mod picture;
mod plan;
mod plugin;
mod progress;
mod question;
mod recipe;
mod recorder;
mod roles;
mod room;
mod routine;
mod routing;
mod saved_rules;
mod secret;
mod session;
mod slots;
mod spoken;
mod suggest;
mod text;
mod threads;
mod transfer;
mod tree;
mod trigger;
mod turn_counts;
mod unheard;
mod vault;
mod waits;
mod watcher;
mod weather;
mod web_page;
mod written;

pub use agent::{
    AgentApproval, AgentFork, AgentLauncher, AgentOutput, AgentSession, ClaudeLauncher,
    CodexLauncher, EitherSession, GeminiLauncher, LaunchRequest, Launchers, ModelsError,
    OwnToolCall, Unwatched,
};
pub use awake::KeepAwake;
pub use backup::{Backups, finish_restore};
pub use board::{Board, BoardFault, CardStart};
pub use bridge::{Bridge, BridgeNet, Incoming};
pub use browser::{
    AgentBrowsers, BrowserAnswer, BrowserFault, BrowserPage, Browsers, LoginForm, MayVisit,
    PageThing, SeenPage, Visit,
};
pub use computer::{
    ComputerAnswer, Desktop, Place, ShownElement, ShownThing, ShownWindow, WindowPicture,
};
pub use container::{Contained, ContainerFault, Containers};
pub use core::{
    ApiMessages, BrokerAnswer, Core, CoreError, NewSession, PastChat, PermissionSettings, Picked,
    SecretRun, Start, ThisComputer, Writing, guideline_candidates,
};
pub use draft::{DraftError, DraftReply};
pub use folder_trust::{FolderTrust, TrustFault};
pub use library::{InstalledProgram, Library, OwnSkills, SkillAnswer, SkillHub, SuggestionError};
pub use limits::{Limits, Surface};
pub use local_api::{LocalApi, LocalApiFault};
pub use login::{LoginFault, Logins};
pub use loop_guard::{SUGGEST_STOP_AT, WARN_AT};
pub use marks::MarkChange;
pub use mcp::{CliFile, McpServers, cli_files_in};
pub use memory::MemoryAnswer;
pub use merge::{MergeError, MergeQueues};
pub use notice::{Address, FinishNotices, NoticeNet};
pub use obsidian::{obsidian_list, obsidian_vaults};
pub use page::{AppAnswer, AppDraft};
pub use phoenix_adapter_claude::Answer;
pub use phoenix_adapter_gemini::GeminiCli;
pub use phoenix_permission::may_change_files;
pub use phone_hands::PhoneStepAnswer;
pub use phones::{PhoneFault, Phones};
pub use plan::PlanReply;
pub use plugin::{PluginRun, Plugins};
pub use progress::WHAT_THE_USER_SEES;
pub use recipe::{RecipeFault, Recipes};
pub use recorder::{Recorder, now_ms};
pub use routine::{BatchChore, BatchPlace, ChoreKind, NotSetOff, RoutineFault, Routines, RunStart};
pub use slots::HeldTurns;
pub use trigger::{
    BadSignature, Opened, SIGNED_FOR_SECS, Signed, TriggerFault, Triggers, opened_on_github,
    signature,
};
pub use vault::{DoorError, VaultAnswer, VaultDoor, VaultKey};
pub use watcher::{MOST_LOOKS_A_DAY, Said, Watched, WatchedCall};
pub use weather::WeatherAnswer;
pub use web_page::WebPage;
