//! The text of the file a user may attach to a bug report.
//!
//! Nothing in it is copied from what a user, an agent or a tool wrote:
//! every value is a number, one of Phoenix's own names, or a name from a
//! list in this file. A new event type therefore shows by its name alone
//! until someone adds what else is safe to tell about it.

use crate::session::new_id;
use phoenix_permission::{CODEX_COMMAND_TOOL, CODEX_FILE_CHANGE_TOOL};
use phoenix_protocol::{AgentReport, Event, EventKind, PermissionConfig};
use serde_json::{Map, Value, json};
use std::collections::HashMap;
use std::env::consts;

/// How far back the package looks.
pub(crate) const PERIOD_MS: u64 = 60 * 60 * 1000;
const DAY_MS: u64 = 24 * 60 * 60 * 1000;
/// Enough to tell the sessions of one hour apart.
const ALIAS_LENGTH: usize = 12;
/// Tools of the agents and of Phoenix; the name of any other may be the
/// user's own, such as that of an MCP server.
const KNOWN_TOOLS: &[&str] = &[
    CODEX_COMMAND_TOOL,
    CODEX_FILE_CHANGE_TOOL,
    "Agent",
    "AskUserQuestion",
    "Bash",
    "BashOutput",
    "Edit",
    "EnterPlanMode",
    "ExitPlanMode",
    "Glob",
    "Grep",
    "KillShell",
    "LS",
    "MultiEdit",
    "NotebookEdit",
    "NotebookRead",
    "PowerShell",
    "Read",
    "Skill",
    "Task",
    "TaskCreate",
    "TaskGet",
    "TaskList",
    "TaskUpdate",
    "TodoWrite",
    "ToolSearch",
    "mcp__phoenix__finish_plan_step",
    "mcp__phoenix__propose_memory",
    "mcp__phoenix__propose_plan",
    "mcp__phoenix__propose_settings",
    "WebFetch",
    "WebSearch",
    "Write",
    "mcp__phoenix__run_with_secret",
    "mcp__phoenix__search_memory",
    "mcp__phoenix__show_app",
    "mcp__phoenix__suggest_agent",
    "mcp__phoenix__suggest_skill",
    "mcp__phoenix__suggest_skills_from",
    "mcp__phoenix__use_phone",
    "mcp__phoenix__use_skill",
    "mcp__phoenix__vault_read",
    "mcp__phoenix__vault_search",
    "mcp__phoenix__vault_write",
    "mcp__phoenix__weather",
];
const MCP_PREFIX: &str = "mcp__";
const SOME_MCP_TOOL: &str = "another MCP tool";
const SOME_TOOL: &str = "another tool";

/// What the package is made from.
pub(crate) struct Facts<'a> {
    pub created_at_ms: u64,
    pub agents: &'a [AgentReport],
    pub settings: &'a PermissionConfig,
    pub saved_rules: usize,
    pub max_running_turns: u32,
    pub events: &'a [Event],
}

pub(crate) fn package(facts: &Facts<'_>) -> String {
    let mut aliases = HashMap::new();
    let events: Vec<Value> = facts
        .events
        .iter()
        .map(|event| told(event, &mut aliases))
        .collect();
    let agents: Vec<Value> = facts
        .agents
        .iter()
        .map(|report| {
            json!({
                "agent": report.agent,
                "version": report.version.as_deref().and_then(version_number),
                "state": tag(json!(report.state), "status"),
            })
        })
        .collect();
    let settings = facts.settings;
    let package = json!({
        "phoenix": env!("CARGO_PKG_VERSION"),
        "system": consts::OS,
        "architecture": consts::ARCH,
        "created_at_ms": facts.created_at_ms,
        "agents": agents,
        "settings": {
            "shell_mode": settings.shell_mode,
            "file_mode": settings.file_mode,
            "codex": settings.codex,
            "command_rules": settings.rules.len(),
            "saved_rules_on": settings.saved_rules_on,
            "secret_files_unasked": settings.secret_files_unasked,
            "spoken_harm_unasked": settings.spoken_harm_unasked,
            "spoken_search_unasked": settings.spoken_search_unasked,
            "opened": settings.opened,
            "saved_rules": facts.saved_rules,
            "max_running_turns": facts.max_running_turns,
        },
        "events": events,
    });
    serde_json::to_string_pretty(&package).expect("the package serialises")
}

/// What may be told about one event.
fn told(event: &Event, aliases: &mut HashMap<String, String>) -> Value {
    let alias = aliases
        .entry(event.session_id.clone())
        .or_insert_with(|| new_id()[..ALIAS_LENGTH].to_owned());
    let mut told = Map::new();
    let mut tell = |name: &str, value: Value| {
        told.insert(name.to_owned(), value);
    };
    tell("time_utc", json!(time_of_day(event.at_ms)));
    tell("session", json!(alias));
    tell("event", tag(json!(event.kind), "type"));
    match &event.kind {
        EventKind::SessionStarted { agent, .. } | EventKind::AgentChanged { agent } => {
            tell("agent", json!(agent));
        }
        EventKind::TurnWaiting { reason, .. } => tell("reason", json!(reason)),
        EventKind::ToolStarted { tool, .. } => tell("tool", json!(known_tool(tool))),
        EventKind::ToolFinished { is_error, .. } | EventKind::TurnFinished { is_error, .. } => {
            tell("is_error", json!(is_error));
        }
        EventKind::PermissionRequested { tool, risk, .. } => {
            tell("tool", json!(known_tool(tool)));
            tell("risk", json!(risk));
        }
        EventKind::PermissionResolved {
            decision, source, ..
        } => {
            tell("decision", json!(decision));
            tell("source", json!(source));
        }
        EventKind::SecretResolved { given, source, .. } => {
            tell("given", json!(given));
            tell("source", json!(source));
        }
        EventKind::QuestionAnswered {
            answers, source, ..
        } => {
            tell("given", json!(answers.is_some()));
            tell("source", json!(source));
        }
        EventKind::PlanGateChanged { on, .. } => tell("on", json!(on)),
        EventKind::NoteAnswered { answer } => tell("answer", tag(json!(answer), "answer")),
        EventKind::PlanResolved {
            approved, source, ..
        } => {
            tell("given", json!(approved));
            tell("source", json!(source));
        }
        EventKind::ModelRouted {
            outcome, standing, ..
        } => {
            tell("outcome", json!(outcome));
            tell("agent", json!(standing.agent));
            tell("tier", json!(standing.tier));
        }
        EventKind::AgentStateChanged { agent, state } => {
            tell("agent", json!(agent));
            tell("state", tag(json!(state), "status"));
        }
        EventKind::RepeatedToolCall { tool, count, .. } => {
            tell("tool", json!(known_tool(tool)));
            tell("count", json!(count));
        }
        EventKind::LocalReplyNotice { notice } => tell("notice", json!(notice)),
        EventKind::AgentQuiet { quiet_secs, .. } => tell("quiet_secs", json!(quiet_secs)),
        EventKind::SessionEnded { reason } => tell("reason", json!(reason)),
        _ => {}
    }
    Value::Object(told)
}

/// The name Phoenix gives the variant, without what it holds.
fn tag(mut value: Value, field: &str) -> Value {
    value[field].take()
}

fn known_tool(tool: &str) -> &'static str {
    let unknown = if tool.starts_with(MCP_PREFIX) {
        SOME_MCP_TOOL
    } else {
        SOME_TOOL
    };
    KNOWN_TOOLS
        .iter()
        .find(|known| **known == tool)
        .copied()
        .unwrap_or(unknown)
}

/// The leading `2.1.332` of what a CLI calls its version; whatever follows
/// is text of its own.
fn version_number(version: &str) -> Option<&str> {
    let end = version
        .find(|c: char| !c.is_ascii_digit() && c != '.')
        .unwrap_or(version.len());
    let number = version[..end].trim_end_matches('.');
    (!number.is_empty()).then_some(number)
}

fn time_of_day(at_ms: u64) -> String {
    let seconds = at_ms % DAY_MS / 1000;
    format!(
        "{:02}:{:02}:{:02}.{:03}",
        seconds / 3600,
        seconds / 60 % 60,
        seconds % 60,
        at_ms % 1000
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_protocol::{
        AgentKind, AgentState, CodexAccess, CommandRuleConfig, RuleDecision, ShellMode,
    };
    use std::collections::BTreeSet;

    /// Stands wherever a user, an agent or a tool could have written text.
    const MARK: &str = "GIZLI-ISARET";
    /// The window's own list of the event types, written from the protocol.
    const EVENT_TYPES: &str =
        include_str!("../../../apps/desktop/src/protokol/uretilen/EventKind.ts");

    /// One event of every type. A new type needs its line here.
    fn one_of_each() -> Vec<Event> {
        // In parts: the macro reads only so many in one.
        let first = json!([
            {"type": "chat_taken_over", "source": "codex", "chat_id": MARK, "title": MARK},
            {"type": "session_started", "agent": "claude", "agent_session_id": MARK, "model": MARK, "cli_version": MARK, "cwd": MARK},
            {"type": "note_answered", "answer": {"answer": "yes", "style": {"folder": MARK, "user": MARK, "files": MARK, "utc_offset_minutes": 0}}},
            {"type": "note_saved", "folder": MARK, "path": MARK},
            {"type": "watcher_warned", "model": {"agent": "local", "model": MARK}, "text": MARK, "tool_use_id": MARK},
            {"type": "watcher_missed", "reason": "no_answer"},
            {"type": "opened_under", "parent_session_id": MARK},
            {"type": "in_container"},
            {"type": "run_by_routine", "routine_id": MARK, "run_id": MARK, "name": MARK, "spending_limit_micro_usd": 1},
            {"type": "spoken_to", "goes_ahead": true, "asks_nothing": true, "beside": MARK, "beside_session": MARK},
            {"type": "written_by_bridge", "writer_id": MARK, "name": MARK, "is_held": true, "by_phone": true},
            {"type": "answered_beside", "question": MARK, "text": MARK},
            {"type": "computer_apps", "apps": [MARK], "stop_key": true, "only_shown": [MARK]},
            {"type": "computer_pointed", "left": 1, "top": 1, "width": 1, "height": 1, "text": MARK},
            {"type": "model_chosen", "model": MARK},
            {"type": "definition_chosen", "definition_id": MARK, "name": MARK},
            {"type": "user_message", "text": MARK},
            {"type": "turn_waiting", "text": MARK, "reason": "capacity", "handoff_id": MARK},
            {"type": "message_queued", "message_id": MARK, "text": MARK, "handoff_id": MARK},
            {"type": "message_dequeued", "message_id": MARK},
            {"type": "assistant_text", "text": MARK},
            {"type": "assistant_typing", "text": MARK},
            {"type": "session_deleted"},
            {"type": "session_marked"},
            {"type": "local_reply_notice", "notice": "cut_short"},
            {"type": "mcp_servers_failed", "names": [MARK]},
            {"type": "tool_started", "tool_use_id": MARK, "tool": MARK, "input": {"command": MARK, MARK: [MARK]}},
            {"type": "tool_finished", "tool_use_id": MARK, "is_error": true, "output": MARK},
            {"type": "progress_updated", "steps": [{"text": MARK, "state": "running"}], "done": 0, "total": 1},
            {"type": "app_shown", "title": MARK, "page": {"style": MARK, "parts": [{"kind": "open", "tag": MARK, "attributes": {MARK: MARK}}, {"kind": "text", "text": MARK}, {"kind": "close", "tag": MARK}]}, "height": 240, "link_removed": false},
            {"type": "permission_requested", "request_id": MARK, "fingerprint": MARK, "tool_use_id": MARK, "tool": format!("mcp__{MARK}__oku"), "input": {"file_path": MARK}, "risk": "destructive", "session_scope": MARK, "project_scope": MARK},
            {"type": "permission_resolved", "request_id": MARK, "decision": "deny", "source": "desktop"},
            {"type": "secret_requested", "request_id": MARK, "fingerprint": MARK, "command": MARK, "names": [MARK]},
            {"type": "secret_resolved", "request_id": MARK, "given": true, "source": "desktop"},
            {"type": "question_asked", "request_id": MARK, "fingerprint": MARK, "tool_use_id": MARK, "questions": [{"question": MARK, "header": MARK, "options": [{"label": MARK, "description": MARK}], "multi_select": false}], "escalated": [{"name": MARK, "agent": "claude", "at_ms": 1}]},
            {"type": "question_answered", "request_id": MARK, "answers": {MARK: MARK}, "source": "desktop"},
        ]);
        let threads_and_setup = json!([
            {"type": "agent_changed", "agent": "codex"},
            {"type": "quota_reached", "resets_at_ms": 1},
            {"type": "thread_of", "handoff_id": MARK, "parent_session_id": MARK, "title": MARK, "task": MARK},
            {"type": "thread_started", "thread_session_id": MARK, "title": MARK},
            {"type": "document_written", "document_id": MARK, "version": 1, "title": MARK, "text": MARK, "choices": [{"column": MARK, "options": [MARK]}], "by": "user"},
            {"type": "thread_answered", "handoff_id": MARK, "thread_session_id": MARK, "title": MARK, "outcome": "finished", "text": MARK},
            {"type": "agent_suggested", "suggestion_id": MARK, "fingerprint": MARK, "name": MARK, "role": MARK},
            {"type": "agent_suggestion_settled", "suggestion_id": MARK, "outcome": "added"},
            {"type": "skill_source_suggested", "suggestion_id": MARK, "fingerprint": MARK, "address": MARK, "asks_first": true},
            {"type": "skill_source_read", "suggestion_id": MARK, "fingerprint": MARK, "finds": {"outcome": "found", "skills": [{"id": MARK, "name": MARK, "description": MARK, "repository": MARK, "stars": 1, "license": MARK, "page": MARK, "files": 1, "scripts": 0, "hidden_text": false, "taken": false, "text": MARK}], "left_out": 1}},
            {"type": "skill_source_settled", "suggestion_id": MARK, "added": [MARK], "refused": [{"name": MARK, "problem": "taken"}]},
        ]);
        let second = json!([
            {"type": "plan_gate_changed", "on": true, "follows": MARK},
            {"type": "model_changed", "model": MARK, "effort": MARK},
            {"type": "context_measured", "context": {"usage": {"used_tokens": 1, "window_tokens": 2}, "compacts_at_tokens": 1, "parts": [{"id": MARK, "name": MARK, "tokens": 1, "kind": "used"}], "lists": {"mcp_tools": [], "memory_files": [{"name": MARK, "from": MARK, "tokens": 1}], "agents": [], "skills": []}}},
            {"type": "context_compacted", "before_tokens": 2, "after_tokens": 1},
            {"type": "plan_proposed", "request_id": MARK, "fingerprint": MARK, "note": MARK, "lines": [{"text": MARK, "paths": [MARK], "mark": "added"}]},
            {"type": "plan_resolved", "request_id": MARK, "approved": true, "source": "desktop", "digest": MARK},
            {"type": "plan_step_finished", "request_id": MARK, "step": 1},
            {"type": "memory_proposed", "memory_id": MARK},
            {"type": "past_sessions_read", "query": MARK, "passages": [{"session_id": MARK, "session_title": MARK, "agent": "codex", "seq": 1, "at_ms": 1, "by_user": true, "text": MARK, "masked": 1}]},
            {"type": "skill_suggested", "suggestion_id": MARK, "fingerprint": MARK, "name": MARK, "description": MARK, "text": MARK},
            {"type": "skill_suggestion_settled", "suggestion_id": MARK, "outcome": "added"},
            {"type": "settings_drafted", "draft_id": MARK, "fingerprint": MARK, "rows": [{"kind": "locked", "area": null, "name": MARK, "value": MARK}, {"kind": "unfit", "setting": "theme", "value": MARK}]},
            {"type": "settings_draft_settled", "draft_id": MARK, "outcome": {"kind": "saved", "before": [{"setting": "text_size", "value": 100}]}},
            {"type": "quota_updated", "windows": [{"name": MARK, "utilization": 73.0, "resets_at_ms": 1, "duration_mins": 300}]},
            {"type": "tokens_spent", "models": [{"model": MARK, "input_tokens": 1, "cache_read_tokens": 1, "cache_write_tokens": 1, "output_tokens": 1, "cost_micro_usd": 1}]},
            {"type": "turn_finished", "is_error": false, "context": {"used_tokens": 1, "window_tokens": 2}},
            {"type": "agent_state_changed", "agent": "codex", "state": {"status": "version_untested", "installed": MARK, "newest_known": MARK}},
            {"type": "repeated_tool_call", "tool": MARK, "count": 3, "stop_suggested": false},
            {"type": "agent_quiet", "quiet_secs": 90, "open_tool": MARK},
            {"type": "agent_lost", "interrupted": [MARK]},
            {"type": "agent_reconnected", "recorded": 12},
            {"type": "agent_not_reconnected"},
            {"type": "interrupted_settled", "again": true},
            {"type": "pictures_sent", "pictures": [{"program": MARK, "width": 1, "height": 2}]},
            {"type": "turn_continued"},
            {"type": "agent_suspended"},
            {"type": "agent_resumed"},
            {"type": "handoff_sent", "handoff_id": MARK, "to_session_id": MARK, "to_agent": "codex"},
            {"type": "handoff_received", "handoff_id": MARK, "from_session_id": MARK, "from_agent": "claude", "note": MARK, "shared": MARK},
            {"type": "conversation_received", "handoff_id": MARK, "from_session_id": MARK, "from_agent": "claude", "title": MARK, "messages": [{"from": {"kind": "user"}, "text": MARK}], "left_out": 0},
            {"type": "card_received", "handoff_id": MARK, "card_id": MARK, "title": MARK, "details": MARK},
            {"type": "room_received", "handoff_id": MARK, "from": {"kind": "agent", "member": {"session_id": MARK, "agent": "codex", "name": MARK}}, "text": MARK, "limit": null},
            {"type": "session_forked", "from_session_id": MARK, "from_seq": 1, "from_at_ms": 1, "agent": "claude", "cwd": MARK, "title": MARK, "messages": [{"from": {"kind": "user"}, "text": MARK}], "left_out": 0, "copied": true},
            {"type": "fork_copied"},
            {"type": "model_left_to_agent"},
            {"type": "effort_chosen", "effort": MARK},
            {"type": "model_routed", "rule": {"id": MARK, "number": 1, "name": MARK}, "outcome": "picked", "standing": {"agent": "claude", "model": MARK, "tier": "light"}},
            {"type": "agent_turn", "agent_turn_id": MARK},
            {"type": "handoff_delivered", "handoff_id": MARK},
            {"type": "handoff_failed", "handoff_id": MARK},
            {"type": "session_ended", "reason": "stopped"},
        ]);
        [first, threads_and_setup, second]
            .into_iter()
            .flat_map(|part| {
                serde_json::from_value::<Vec<EventKind>>(part).expect("every sample is read")
            })
            .map(|kind| event(MARK, 0, kind))
            .collect()
    }

    fn event(session: &str, at_ms: u64, kind: EventKind) -> Event {
        Event {
            seq: 1,
            session_id: session.to_owned(),
            at_ms,
            kind,
        }
    }

    fn tool_started(tool: &str) -> EventKind {
        EventKind::ToolStarted {
            tool_use_id: String::new(),
            tool: tool.to_owned(),
            input: Value::Null,
        }
    }

    fn packed(events: &[Event], settings: &PermissionConfig, agents: &[AgentReport]) -> Value {
        let text = package(&Facts {
            created_at_ms: 1,
            agents,
            settings,
            saved_rules: 2,
            max_running_turns: 4,
            events,
        });
        serde_json::from_str(&text).expect("the package is JSON")
    }

    #[test]
    fn nothing_anyone_wrote_is_in_the_package_whatever_the_event() {
        let samples = one_of_each();
        let listed: BTreeSet<&str> = EVENT_TYPES
            .split("\"type\": \"")
            .skip(1)
            .filter_map(|rest| rest.split('"').next())
            .collect();
        let settings = PermissionConfig {
            rules: vec![CommandRuleConfig {
                pattern: format!("{MARK} *"),
                decision: RuleDecision::Deny,
            }],
            ..PermissionConfig::default()
        };
        let agents = [AgentReport {
            agent: AgentKind::Claude,
            state: AgentState::VersionUnsupported {
                installed: MARK.to_owned(),
                minimum: MARK.to_owned(),
            },
            version: Some(format!("2.1.332 ({MARK})")),
            pays_by_use: None,
        }];

        let package = packed(&samples, &settings, &agents);

        let told: Vec<&Value> = package["events"]
            .as_array()
            .expect("events")
            .iter()
            .collect();
        let types: BTreeSet<&str> = told
            .iter()
            .filter_map(|event| event["event"].as_str())
            .collect();
        assert_eq!(types, listed, "every event type has a sample");
        assert!(!package.to_string().contains(MARK), "{package:#}");
        assert_eq!(package["agents"][0]["version"], "2.1.332");
        assert_eq!(package["agents"][0]["state"], "version_unsupported");
        assert_eq!(package["settings"]["command_rules"], 1);
    }

    #[test]
    fn event_tells_its_time_tool_decision_and_whether_it_failed() {
        let at_ms = 20_000 * DAY_MS + 14 * 3_600_000 + 5 * 60_000 + 9_042;
        let events = [
            event("s-1", at_ms, tool_started("Bash")),
            event("s-1", at_ms, tool_started("mcp__notlar__oku")),
            event(
                "s-1",
                at_ms,
                EventKind::ToolFinished {
                    tool_use_id: String::new(),
                    is_error: true,
                    output: String::new(),
                },
            ),
        ];

        let package = packed(&events, &PermissionConfig::default(), &[]);

        let told = &package["events"];
        assert_eq!(told[0]["time_utc"], "14:05:09.042");
        assert_eq!(told[0]["tool"], "Bash");
        assert_eq!(told[1]["tool"], "another MCP tool");
        assert_eq!(told[2]["is_error"], true);
    }

    #[test]
    fn session_has_one_new_name_within_a_package_and_another_in_the_next() {
        let kind = || EventKind::AgentSuspended;
        let events = [
            event("s-1", 0, kind()),
            event("s-2", 0, kind()),
            event("s-1", 0, kind()),
        ];
        let names = |package: &Value| -> Vec<String> {
            let told = package["events"].as_array().expect("events");
            told.iter()
                .map(|event| event["session"].to_string())
                .collect()
        };

        let first = names(&packed(&events, &PermissionConfig::default(), &[]));
        let second = names(&packed(&events, &PermissionConfig::default(), &[]));

        assert_eq!(first[0], first[2]);
        assert_ne!(first[0], first[1]);
        assert_ne!(first[0], second[0]);
    }

    #[test]
    fn settings_are_told_as_modes_and_numbers() {
        let settings = PermissionConfig {
            shell_mode: ShellMode::NeverAsk,
            codex: CodexAccess::default(),
            saved_rules_on: true,
            ..PermissionConfig::default()
        };

        let package = packed(&[], &settings, &[]);

        assert_eq!(
            package["settings"],
            json!({
                "shell_mode": "never_ask",
                "file_mode": "free_in_project",
                "codex": { "approval": "every_action", "write_scope": "project_folder" },
                "command_rules": 0,
                "saved_rules_on": true,
                "secret_files_unasked": false,
                "spoken_harm_unasked": false,
                "spoken_search_unasked": false,
                "opened": [],
                "saved_rules": 2,
                "max_running_turns": 4,
            })
        );
        assert_eq!(package["phoenix"], env!("CARGO_PKG_VERSION"));
        assert_eq!(package["system"], consts::OS);
    }
}
