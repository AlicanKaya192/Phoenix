//! Requests as the window writes them.

use phoenix_protocol::{AgentKind, Request, RequestEnvelope};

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
            definition_id: None,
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
                   "params": {"cwd": "C:/kod", "prompt": "merhaba", "agent": "gemini"}}"#;

    assert!(serde_json::from_str::<RequestEnvelope>(line).is_err());
}
