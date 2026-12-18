//! Spike S0.2: drive `codex app-server` over stdio JSON-RPC and answer its
//! approval requests. Throwaway code; nothing here ships in the product.

use serde_json::{Value, json};

/// How the spike answers every approval request of one run.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Decision {
    Accept,
    Decline,
}

impl Decision {
    /// Anything other than an explicit "accept" declines.
    pub fn from_setting(setting: &str) -> Self {
        match setting {
            "accept" => Decision::Accept,
            _ => Decision::Decline,
        }
    }

    fn wire_name(self) -> &'static str {
        match self {
            Decision::Accept => "accept",
            Decision::Decline => "decline",
        }
    }
}

pub const APPROVAL_METHODS: [&str; 2] = [
    "item/commandExecution/requestApproval",
    "item/fileChange/requestApproval",
];
const METHOD_NOT_FOUND: i64 = -32601;

/// Reply to one message from the app server. Approval requests get the
/// decision, other server requests an error so the server never waits, and
/// notifications or responses get nothing.
pub fn reply_to_server(message: &Value, decision: Decision) -> Option<Value> {
    let id = message.get("id")?;
    let method = message.get("method")?.as_str()?;
    Some(if APPROVAL_METHODS.contains(&method) {
        json!({ "id": id, "result": { "decision": decision.wire_name() } })
    } else {
        json!({ "id": id, "error": { "code": METHOD_NOT_FOUND, "message": "not handled by the spike" } })
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn only_explicit_accept_accepts() {
        assert_eq!(Decision::from_setting("accept"), Decision::Accept);
        assert_eq!(Decision::from_setting("decline"), Decision::Decline);
        assert_eq!(Decision::from_setting(""), Decision::Decline);
    }

    #[test]
    fn command_and_file_approvals_get_the_decision() {
        for method in [
            "item/commandExecution/requestApproval",
            "item/fileChange/requestApproval",
        ] {
            let request = json!({ "id": 4, "method": method, "params": { "itemId": "i1" } });
            assert_eq!(
                reply_to_server(&request, Decision::Accept),
                Some(json!({ "id": 4, "result": { "decision": "accept" } }))
            );
            assert_eq!(
                reply_to_server(&request, Decision::Decline),
                Some(json!({ "id": 4, "result": { "decision": "decline" } }))
            );
        }
    }

    #[test]
    fn other_server_request_gets_an_error_reply() {
        let request = json!({ "id": "r9", "method": "item/tool/requestUserInput", "params": {} });
        let reply = reply_to_server(&request, Decision::Accept).expect("reply");
        assert_eq!(reply["id"], "r9");
        assert_eq!(reply["error"]["code"], -32601);
    }

    #[test]
    fn notifications_and_responses_get_no_reply() {
        let notification = json!({ "method": "turn/started", "params": {} });
        let response = json!({ "id": 1, "result": {} });
        assert_eq!(reply_to_server(&notification, Decision::Accept), None);
        assert_eq!(reply_to_server(&response, Decision::Accept), None);
    }
}
