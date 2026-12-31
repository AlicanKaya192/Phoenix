//! Requests as the window writes them.

use phoenix_protocol::{
    AgentDefinition, AgentKind, AgentPermissions, CodexAccess, CodexApproval, CodexWriteScope,
    PermissionConfig, Request, RequestEnvelope, SessionChoices, WorkspaceSettings,
};

fn start_request(params: &str) -> Request {
    let line = format!(r#"{{"id": 1, "method": "start_session", "params": {params}}}"#);
    serde_json::from_str::<RequestEnvelope>(&line)
        .expect("the request is read")
        .request
}

#[test]
fn session_request_that_names_no_agent_starts_claude() {
    let request = start_request(r#"{"cwd": "C:/kod", "prompt": "merhaba"}"#);

    assert_eq!(
        request,
        Request::StartSession {
            cwd: "C:/kod".to_owned(),
            prompt: "merhaba".to_owned(),
            agent: AgentKind::Claude,
            model: None,
            effort: None,
            definition_id: None,
            routing: None,
            choices: SessionChoices::default(),
        }
    );
}

#[test]
fn session_request_starts_the_agent_it_names() {
    let request = start_request(r#"{"cwd": "C:/kod", "prompt": "merhaba", "agent": "codex"}"#);

    assert!(matches!(
        request,
        Request::StartSession {
            agent: AgentKind::Codex,
            ..
        }
    ));
}

#[test]
fn session_request_naming_an_unknown_agent_is_refused() {
    let line = r#"{"id": 1, "method": "start_session",
                   "params": {"cwd": "C:/kod", "prompt": "merhaba", "agent": "baska"}}"#;

    assert!(serde_json::from_str::<RequestEnvelope>(line).is_err());
}

#[test]
fn permission_settings_saved_before_codex_had_its_own_read_as_the_strictest() {
    let saved = r#"{"shell_mode": "never_ask", "file_mode": "ask_always", "rules": []}"#;

    let config: PermissionConfig = serde_json::from_str(saved).expect("the settings are read");

    assert_eq!(
        config.codex,
        CodexAccess {
            approval: CodexApproval::EveryAction,
            write_scope: CodexWriteScope::ProjectFolder,
        }
    );
    assert!(!config.codex_warning_hidden);
    assert!(!config.saved_rules_on);
}

#[test]
fn workspace_settings_saved_before_chats_could_be_moved_read_as_off() {
    let saved = r#"{"worktree_per_session": true}"#;

    let settings: WorkspaceSettings = serde_json::from_str(saved).expect("the settings are read");

    assert!(settings.worktree_per_session);
    assert!(!settings.moving_chats_on);
    assert!(!WorkspaceSettings::default().moving_chats_on);
}

#[test]
fn codex_access_exceeds_another_when_it_asks_less_or_writes_further() {
    let default = CodexAccess::default();
    let asks_less = CodexAccess {
        approval: CodexApproval::WhenNeeded,
        write_scope: CodexWriteScope::ReadOnly,
    };
    let writes_further = CodexAccess {
        write_scope: CodexWriteScope::Everywhere,
        ..default
    };

    assert!(asks_less.exceeds(default));
    assert!(writes_further.exceeds(default));
    assert!(!default.exceeds(default));
    assert!(!default.exceeds(writes_further));
}

#[test]
fn agent_saved_before_there_were_characters_reads_as_one_without_and_is_written_as_it_was() {
    let saved = r#"{"id":"a","name":"Belgeci","role":"","permissions":{"read_files":true,"write_files":false,"run_commands":false,"use_web":false},"role_id":null}"#;

    let agent: AgentDefinition = serde_json::from_str(saved).expect("the agent is read");

    assert_eq!(agent.character, None);
    assert_eq!(serde_json::to_string(&agent).expect("it is written"), saved);
}

#[test]
fn agent_keeps_a_character_nobody_here_knows() {
    let agent = AgentDefinition {
        id: "a".to_owned(),
        name: "Belgeci".to_owned(),
        role: String::new(),
        permissions: AgentPermissions::NONE,
        role_id: None,
        runs_on: None,
        effort: None,
        character: Some("ejderha".to_owned()),
    };

    let written = serde_json::to_string(&agent).expect("it is written");

    assert_eq!(
        serde_json::from_str::<AgentDefinition>(&written).expect("the agent is read"),
        agent
    );
}
