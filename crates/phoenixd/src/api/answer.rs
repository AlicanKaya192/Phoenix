//! What a request gets: who may ask, what there is to ask, and the answer.

use super::head::Head;
use crate::gate::tokens_match;
use phoenix_core::{AgentLauncher, Core, CoreError};
use phoenix_protocol::{
    ApiEvent, ApiEventKind, ApiKey, ApiSessionState, Event, EventKind, SecretText,
};
use serde_json::{Value, json};

/// Every way a question can go wrong. A script is told which; whoever has no
/// key learns only that it has none.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Refusal {
    BadRequest,
    /// A page, or a name that was made to point at this computer.
    Foreign,
    NoKey,
    /// The key is good, but for something else.
    OtherKey,
    NotFound,
    OnlyGet,
    Internal,
}

impl Refusal {
    pub fn status(self) -> &'static str {
        match self {
            Self::BadRequest => "400 Bad Request",
            Self::NoKey => "401 Unauthorized",
            Self::Foreign | Self::OtherKey => "403 Forbidden",
            Self::NotFound => "404 Not Found",
            Self::OnlyGet => "405 Method Not Allowed",
            Self::Internal => "500 Internal Server Error",
        }
    }

    pub fn body(self) -> Value {
        let error = match self {
            Self::BadRequest => "bad_request",
            Self::Foreign => "forbidden",
            Self::NoKey => "no_key",
            Self::OtherKey => "other_key",
            Self::NotFound => "not_found",
            Self::OnlyGet => "only_get",
            Self::Internal => "internal",
        };
        json!({ "error": error })
    }
}

/// What there is to ask.
#[derive(Debug, PartialEq, Eq)]
pub(super) enum Question {
    Status,
    Sessions,
    Messages { session: String, after: u64 },
    Events,
}

impl Question {
    /// The one key that opens it.
    fn key(&self) -> ApiKey {
        match self {
            Self::Status | Self::Sessions | Self::Messages { .. } => ApiKey::Read,
            Self::Events => ApiKey::Notify,
        }
    }
}

/// Where it came from first, then the key, and only then what it is about:
/// nobody without a key learns what there is.
pub(super) fn admit(
    head: &Head,
    host: &str,
    keys: &[(ApiKey, SecretText)],
) -> Result<Question, Refusal> {
    if head.host.as_deref() != Some(host) || head.from_a_page {
        return Err(Refusal::Foreign);
    }
    let offered = head.key.as_deref().ok_or(Refusal::NoKey)?;
    // Every key is compared, so timing does not tell them apart.
    let mut holds = None;
    for (key, text) in keys {
        if tokens_match(offered, &text.0) {
            holds = Some(*key);
        }
    }
    let holds = holds.ok_or(Refusal::NoKey)?;
    if head.method != "GET" {
        return Err(Refusal::OnlyGet);
    }
    let question = question(&head.path, head.query.as_deref())?;
    if question.key() == holds {
        Ok(question)
    } else {
        Err(Refusal::OtherKey)
    }
}

fn question(path: &str, query: Option<&str>) -> Result<Question, Refusal> {
    let parts: Vec<&str> = path.split('/').skip(1).collect();
    let question = match parts.as_slice() {
        ["v1", "status"] => Question::Status,
        ["v1", "sessions"] => Question::Sessions,
        ["v1", "events"] => Question::Events,
        ["v1", "sessions", session, "messages"] => {
            return Ok(Question::Messages {
                session: (*session).to_owned(),
                after: after(query)?,
            });
        }
        _ => return Err(Refusal::NotFound),
    };
    match query {
        None => Ok(question),
        Some(_) => Err(Refusal::BadRequest),
    }
}

fn after(query: Option<&str>) -> Result<u64, Refusal> {
    let Some(query) = query else {
        return Ok(0);
    };
    let number = query.strip_prefix("after=").ok_or(Refusal::BadRequest)?;
    if !number.bytes().all(|byte| byte.is_ascii_digit()) {
        return Err(Refusal::BadRequest);
    }
    number.parse().map_err(|_| Refusal::BadRequest)
}

/// Looks into the record, so it runs beside the server.
pub(super) fn answer<L: AgentLauncher>(
    core: &Core<L>,
    question: &Question,
) -> Result<Value, Refusal> {
    let failed = |_: CoreError| Refusal::Internal;
    match question {
        Question::Status => {
            let sessions = core.api_sessions().map_err(failed)?;
            let count = |state| sessions.iter().filter(|it| it.state == state).count();
            Ok(json!({
                "working": count(ApiSessionState::Working),
                "waiting_for_you": count(ApiSessionState::WaitingForYou),
                "idle": count(ApiSessionState::Idle),
                "paused": core.paused(),
            }))
        }
        Question::Sessions => {
            let sessions = core.api_sessions().map_err(failed)?;
            Ok(json!({ "sessions": sessions }))
        }
        Question::Messages { session, after } => {
            let said = core
                .api_messages(session, *after)
                .map_err(failed)?
                .ok_or(Refusal::NotFound)?;
            Ok(json!({ "messages": said.messages, "more": said.more }))
        }
        // Answered as it happens.
        Question::Events => Err(Refusal::Internal),
    }
}

/// What a listener is told of an event, if anything. The event itself, with
/// its text, stays here.
pub(super) fn told(event: &Event) -> Option<ApiEvent> {
    let kind = match &event.kind {
        EventKind::SessionStarted { .. } => ApiEventKind::SessionStarted,
        EventKind::UserMessage { .. }
        | EventKind::HandoffDelivered { .. }
        | EventKind::TurnContinued => ApiEventKind::TurnStarted,
        EventKind::PermissionRequested { .. }
        | EventKind::SecretRequested { .. }
        | EventKind::QuestionAsked { .. }
        | EventKind::PlanProposed { .. } => ApiEventKind::WaitingForYou,
        EventKind::TurnFinished {
            is_error: false, ..
        } => ApiEventKind::TurnFinished,
        EventKind::TurnFinished { is_error: true, .. } | EventKind::AgentLost { .. } => {
            ApiEventKind::TurnFailed
        }
        EventKind::SessionEnded { .. } => ApiEventKind::SessionEnded,
        _ => return None,
    };
    Some(ApiEvent {
        kind,
        session: event.session_id.clone(),
        at_ms: event.at_ms,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const HOST: &str = "127.0.0.1:47800";

    fn keys() -> Vec<(ApiKey, SecretText)> {
        vec![
            (ApiKey::Read, SecretText("phx_read_1".to_owned())),
            (ApiKey::Notify, SecretText("phx_notify_1".to_owned())),
        ]
    }

    fn head(path: &str, key: &str) -> Head {
        let (path, query) = match path.split_once('?') {
            Some((path, query)) => (path, Some(query.to_owned())),
            None => (path, None),
        };
        Head {
            method: "GET".to_owned(),
            path: path.to_owned(),
            query,
            host: Some(HOST.to_owned()),
            key: Some(key.to_owned()),
            from_a_page: false,
            ..Head::default()
        }
    }

    #[test]
    fn each_key_opens_its_own_part_only() {
        let ask = |path, key| admit(&head(path, key), HOST, &keys());
        assert_eq!(ask("/v1/status", "phx_read_1"), Ok(Question::Status));
        assert_eq!(ask("/v1/sessions", "phx_read_1"), Ok(Question::Sessions));
        assert_eq!(ask("/v1/events", "phx_notify_1"), Ok(Question::Events));
        for (path, key) in [
            ("/v1/events", "phx_read_1"),
            ("/v1/status", "phx_notify_1"),
            ("/v1/sessions", "phx_notify_1"),
            ("/v1/sessions/a/messages", "phx_notify_1"),
        ] {
            assert_eq!(ask(path, key), Err(Refusal::OtherKey), "{path}");
        }
    }

    #[test]
    fn whoever_has_no_key_does_not_learn_what_there_is() {
        for path in ["/v1/status", "/v1/yok", "/"] {
            for key in ["phx_read_2", "", "phx_read_"] {
                let refused = admit(&head(path, key), HOST, &keys());
                assert_eq!(refused, Err(Refusal::NoKey), "{path} {key}");
            }
            let mut without = head(path, "");
            without.key = None;
            assert_eq!(admit(&without, HOST, &keys()), Err(Refusal::NoKey));
            assert_eq!(admit(&head(path, ""), HOST, &[]), Err(Refusal::NoKey));
        }
    }

    #[test]
    fn page_or_other_name_is_refused_with_a_good_key_too() {
        let mut page = head("/v1/status", "phx_read_1");
        page.from_a_page = true;
        assert_eq!(admit(&page, HOST, &keys()), Err(Refusal::Foreign));
        for host in [
            None,
            Some("localhost:47800"),
            Some("evil.example:47800"),
            Some("127.0.0.1"),
            Some("0.0.0.0:47800"),
        ] {
            let mut other = head("/v1/status", "phx_read_1");
            other.host = host.map(str::to_owned);
            assert_eq!(
                admit(&other, HOST, &keys()),
                Err(Refusal::Foreign),
                "{host:?}"
            );
        }
    }

    #[test]
    fn nothing_can_be_changed_through_it() {
        for method in ["POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD", "get"] {
            let mut change = head("/v1/sessions", "phx_read_1");
            change.method = method.to_owned();
            assert_eq!(
                admit(&change, HOST, &keys()),
                Err(Refusal::OnlyGet),
                "{method}"
            );
        }
    }

    #[test]
    fn messages_are_asked_for_from_a_place_on() {
        let ask = |path| admit(&head(path, "phx_read_1"), HOST, &keys());
        let messages = |after| {
            Ok(Question::Messages {
                session: "a1".to_owned(),
                after,
            })
        };
        assert_eq!(ask("/v1/sessions/a1/messages"), messages(0));
        assert_eq!(ask("/v1/sessions/a1/messages?after=12"), messages(12));
        for path in [
            "/v1/sessions/a1/messages?after=",
            "/v1/sessions/a1/messages?after=-1",
            "/v1/sessions/a1/messages?after=+1",
            "/v1/sessions/a1/messages?after=1&key=2",
            "/v1/sessions/a1/messages?after=99999999999999999999999",
            "/v1/sessions?after=1",
            "/v1/status?",
        ] {
            assert_eq!(ask(path), Err(Refusal::BadRequest), "{path}");
        }
        for path in [
            "/v1/sessions/a1",
            "/v1/sessions/",
            "/v2/status",
            "//v1/status",
        ] {
            assert_eq!(ask(path), Err(Refusal::NotFound), "{path}");
        }
    }

    #[test]
    fn listener_is_told_that_something_was_said_and_not_what() {
        let event = |kind| Event {
            seq: 4,
            session_id: "a1".to_owned(),
            at_ms: 9,
            kind,
        };
        let spoken = event(EventKind::UserMessage {
            text: "gizli cümle".to_owned(),
        });
        let told_of = serde_json::to_value(told(&spoken)).expect("it serialises");
        assert_eq!(
            told_of,
            json!({ "type": "turn_started", "session": "a1", "at_ms": 9 })
        );
        let reply = event(EventKind::AssistantText {
            text: "gizli cevap".to_owned(),
        });
        assert_eq!(told(&reply), None);
        let failed = event(EventKind::TurnFinished {
            is_error: true,
            context: None,
        });
        assert_eq!(
            told(&failed).map(|it| it.kind),
            Some(ApiEventKind::TurnFailed)
        );
    }
}
