//! The permission broker's rules: what is refused, what is allowed and
//! what a person must be asked, and how an answer is bound to its request.
//!
//! Nothing here talks to an agent or a screen; the core wires it up.

mod approvals;
mod ceiling;
mod command;
mod grants;
mod paths;
mod policy;
mod rule;
mod saved;
mod site;
mod unwatched;

pub use approvals::{
    ANSWER_TIMEOUT, AnswerError, Approvals, Resolution, Ticket, UNWATCHED_ANSWER_TIMEOUT,
    Unanswered,
};
pub use ceiling::Ceiling;
pub use command::{is_destructive, is_on_safe_list};
pub use grants::{Access, SessionGrant};
pub use paths::{is_inside, names_the_whole_project};
pub use phoenix_protocol::{FileMode, RoutineRule, RuleDecision, ShellMode};
pub use policy::{
    BROWSER_TOOL, BrowserGate, CODEX_COMMAND_TOOL, CODEX_FILE_CHANGE_TOOL, COMPUTER_TOOL,
    ComputerGate, DenyReason, PHONE_TOOL, PhoneGate, PlanGate, Policy, QUESTION_TOOL, RoomGate,
    SECRET_TOOL, ToolCall, VaultAccess, Verdict, WEB_SEARCH_TOOL, can_confine, can_enforce,
    may_change_files, memory_tool, memory_tool_name, named_for_writing, plan_tool, room_tool,
    room_tool_name, vault_tool, vault_tool_name,
};
pub use rule::{CommandRule, RuleError};
pub use saved::SavedGrant;
pub use unwatched::UnwatchedRules;
