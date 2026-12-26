//! A conversation with a stand-in model server on this computer.

use phoenix_local::{ChatConfig, ChatMessage, ChatOutput, ChatSession, Endpoint, HISTORY_LIMIT};
use phoenix_protocol::{ContextUsage, EventKind, LocalNotice, LocalServer, ModelSpend, TurnTiming};
use phoenix_testkit::{
    ModelServer, Step, reply, silent_port, stream_end, stream_event, stream_finish, stream_head,
    stream_text, whole,
};
use serde_json::{Value, json};
use std::path::Path;
use std::time::Duration;
use tokio::time::timeout;

const MODEL: &str = "kucuk:7b";
const STEP_TIMEOUT: Duration = Duration::from_secs(10);

fn talk_to(port: u16, history: Vec<ChatMessage>) -> ChatSession {
    let config = ChatConfig {
        endpoint: Endpoint {
            server: LocalServer::LmStudio,
            port,
        },
        model: MODEL.to_owned(),
        history,
    };
    ChatSession::start(
        config,
        "oturum-1",
        Path::new("C:/kod"),
        Some("Kısa yaz.".to_owned()),
    )
}

async fn output(session: &mut ChatSession) -> ChatOutput {
    timeout(STEP_TIMEOUT, session.next_output())
        .await
        .expect("an output in time")
        .expect("the conversation is open")
}

/// The events of one turn after the start, its end included.
async fn turn(session: &mut ChatSession) -> Vec<EventKind> {
    let mut events = Vec::new();
    loop {
        match output(session).await {
            ChatOutput::Event(EventKind::SessionStarted { .. }) | ChatOutput::Typing(_) => {}
            ChatOutput::Event(event) => {
                let ended = matches!(event, EventKind::TurnFinished { .. });
                events.push(event);
                if ended {
                    return events;
                }
            }
        }
    }
}

/// One message to a server that answers a chat with `steps`.
async fn turn_with(steps: Vec<Step>) -> Vec<EventKind> {
    let server = ModelServer::chatting(&[MODEL], move |_| steps.clone());
    let mut session = talk_to(server.port, Vec::new());
    session.send_user_message("selam").expect("it is open");
    turn(&mut session).await
}

fn said(text: &str) -> EventKind {
    EventKind::AssistantText {
        text: text.to_owned(),
    }
}

fn noticed(notice: LocalNotice) -> EventKind {
    EventKind::LocalReplyNotice { notice }
}

fn ended(is_error: bool) -> EventKind {
    EventKind::TurnFinished {
        is_error,
        context: None,
    }
}

fn contents(chat: &Value) -> Vec<String> {
    chat["messages"]
        .as_array()
        .expect("messages")
        .iter()
        .map(|message| message["content"].as_str().expect("text").to_owned())
        .collect()
}

#[tokio::test]
async fn reply_is_shown_while_it_is_written_and_reported_once_whole() {
    let server = ModelServer::chatting(&[MODEL], |_| {
        let mut steps = vec![stream_head()];
        for piece in ["Mer", "ha", "ba"] {
            steps.push(stream_text(piece));
            steps.push(Step::Wait(Duration::from_millis(150)));
        }
        steps.push(stream_finish("stop"));
        steps.extend(stream_end());
        steps
    });
    let mut session = talk_to(server.port, Vec::new());
    session.send_user_message("selam").expect("it is open");

    let started = output(&mut session).await;
    let mut shown = Vec::new();
    let whole = loop {
        match output(&mut session).await {
            ChatOutput::Typing(text) => shown.push(text),
            ChatOutput::Event(event) => break event,
        }
    };

    assert!(
        matches!(&started, ChatOutput::Event(EventKind::SessionStarted { model: Some(model), cwd, .. })
            if model == MODEL && cwd == "C:/kod"),
        "{started:?}"
    );
    assert_eq!(shown, ["Mer", "Merha", "Merhaba"]);
    assert_eq!(whole, said("Merhaba"));
    assert_eq!(turn(&mut session).await, [ended(false)]);
}

#[tokio::test]
async fn conversation_is_sent_again_whole_and_names_no_tool() {
    let server = ModelServer::chatting(&[MODEL], |_| reply(&["cevap"]));
    let earlier = vec![ChatMessage::user("eski"), ChatMessage::assistant("önceki")];
    let mut session = talk_to(server.port, earlier);

    session.send_user_message("bir").expect("it is open");
    turn(&mut session).await;
    session.send_user_message("iki").expect("it is open");
    turn(&mut session).await;

    let chats = server.chats();
    assert_eq!(
        contents(&chats[1]),
        ["Kısa yaz.", "eski", "önceki", "bir", "cevap", "iki"]
    );
    assert_eq!(chats[1]["model"], MODEL);
    assert!(server.requests().iter().all(|sent| !sent.contains("tool")));
}

#[tokio::test]
async fn tool_the_model_asks_for_is_not_run_and_the_user_is_told() {
    let call = json!({ "choices": [{ "delta": { "tool_calls": [
        { "function": { "name": "sil", "arguments": "{}" } }
    ] } }] });
    let steps = |text: Option<&str>| {
        let mut steps = vec![stream_head()];
        steps.extend(text.map(stream_text));
        steps.push(stream_event(&call.to_string()));
        steps.push(stream_finish("tool_calls"));
        steps.extend(stream_end());
        steps
    };

    let with_text = turn_with(steps(Some("Siliyorum"))).await;
    let alone = turn_with(steps(None)).await;

    assert_eq!(
        with_text,
        [
            said("Siliyorum"),
            noticed(LocalNotice::ToolCallIgnored),
            ended(false)
        ]
    );
    assert_eq!(alone, [noticed(LocalNotice::ToolCallIgnored), ended(false)]);
}

#[tokio::test]
async fn reply_that_breaks_off_is_kept_as_far_as_it_came() {
    let cut = vec![stream_head(), stream_text("Yarım")];
    let broken = vec![
        stream_head(),
        stream_text("Yarım"),
        stream_event("{\"cho"),
        Step::Hold,
    ];

    assert_eq!(
        turn_with(cut).await,
        [said("Yarım"), noticed(LocalNotice::CutShort), ended(true)]
    );
    assert_eq!(
        turn_with(broken).await,
        [said("Yarım"), noticed(LocalNotice::Unreadable), ended(true)]
    );
}

/// The clock runs ahead to whatever is waited for once nothing else happens.
#[tokio::test]
async fn server_that_falls_silent_is_not_waited_for_without_end() {
    for (steps, kept) in [
        (vec![stream_head(), stream_text("Yarım"), Step::Hold], true),
        (vec![stream_head(), Step::Hold], false),
        (vec![Step::Hold], false),
    ] {
        let server = ModelServer::chatting(&[MODEL], move |_| steps.clone());
        let mut session = talk_to(server.port, Vec::new());
        session.send_user_message("selam").expect("it is open");
        if kept {
            while !matches!(output(&mut session).await, ChatOutput::Typing(_)) {}
        } else {
            let asked = async {
                while server.chats().is_empty() {
                    tokio::time::sleep(Duration::from_millis(10)).await;
                }
            };
            timeout(STEP_TIMEOUT, asked).await.expect("it is asked");
        }
        tokio::time::pause();
        let mut events = Vec::new();
        while !matches!(events.last(), Some(EventKind::TurnFinished { .. })) {
            match session.next_output().await.expect("it is open") {
                ChatOutput::Event(EventKind::SessionStarted { .. }) | ChatOutput::Typing(_) => {}
                ChatOutput::Event(event) => events.push(event),
            }
        }
        tokio::time::resume();

        let mut expected = Vec::from([noticed(LocalNotice::CutShort), ended(true)]);
        if kept {
            expected.insert(0, said("Yarım"));
        }
        assert_eq!(events, expected);
    }
}

#[tokio::test]
async fn reply_without_a_word_is_told_as_empty() {
    for pieces in [&[][..], &["  \n"]] {
        assert_eq!(
            turn_with(reply(pieces)).await,
            [noticed(LocalNotice::Empty), ended(true)]
        );
    }
}

#[tokio::test]
async fn reply_stopped_at_the_servers_limit_is_marked() {
    let mut steps = vec![stream_head(), stream_text("Uzun"), stream_finish("length")];
    steps.extend(stream_end());
    assert_eq!(
        turn_with(steps).await,
        [
            said("Uzun"),
            noticed(LocalNotice::LengthLimit),
            ended(false)
        ]
    );
}

#[tokio::test]
async fn refused_request_ends_the_turn_and_the_next_one_works() {
    let server = ModelServer::chatting(&[MODEL], |chat| {
        if contents(chat).len() == 2 {
            whole("500 Internal Server Error", r#"{"error":"out of memory"}"#)
        } else {
            reply(&["oldu"])
        }
    });
    let mut session = talk_to(server.port, Vec::new());

    session.send_user_message("bir").expect("it is open");
    let first = turn(&mut session).await;
    // The unanswered question goes along with the next one.
    session.send_user_message("iki").expect("it is open");
    turn(&mut session).await;

    assert_eq!(first, [noticed(LocalNotice::Refused), ended(true)]);
    assert_eq!(contents(&server.chats()[1]), ["Kısa yaz.", "bir\n\niki"]);
}

/// Drops the oldest until the server takes it.
#[tokio::test]
async fn conversation_too_long_for_the_model_is_shortened() {
    const FITS: usize = 40;
    let server = ModelServer::chatting(&[MODEL], |chat| {
        let size: usize = contents(chat)[1..].iter().map(String::len).sum();
        if size > FITS {
            whole(
                "400 Bad Request",
                r#"{"error":{"message":"maximum context length is 10 tokens"}}"#,
            )
        } else {
            reply(&["tamam"])
        }
    });
    let earlier = (0..10)
        .flat_map(|turn| {
            [
                ChatMessage::user(format!("soru {turn}.....")),
                ChatMessage::assistant(format!("cevap {turn}....")),
            ]
        })
        .collect();
    let mut session = talk_to(server.port, earlier);

    session.send_user_message("son soru").expect("it is open");
    let shortened = turn(&mut session).await;
    session
        .send_user_message(&"u".repeat(100))
        .expect("it is open");
    let alone_too_long = turn(&mut session).await;

    assert_eq!(
        shortened,
        [
            noticed(LocalNotice::HistoryShortened),
            said("tamam"),
            ended(false)
        ]
    );
    assert_eq!(
        alone_too_long,
        [noticed(LocalNotice::ContextFull), ended(true)]
    );
}

#[tokio::test]
async fn only_so_much_of_a_long_conversation_is_ever_sent() {
    let server = ModelServer::chatting(&[MODEL], |_| reply(&["tamam"]));
    let half = "x".repeat(HISTORY_LIMIT / 2);
    let earlier = vec![
        ChatMessage::user(half.clone()),
        ChatMessage::assistant(half.clone()),
        ChatMessage::user("yakın"),
        ChatMessage::assistant("cevap"),
    ];
    let mut session = talk_to(server.port, earlier);

    session.send_user_message("son").expect("it is open");
    let events = turn(&mut session).await;

    assert_eq!(events[0], noticed(LocalNotice::HistoryShortened));
    assert_eq!(
        contents(&server.chats()[0]),
        ["Kısa yaz.", "yakın", "cevap", "son"]
    );
}

#[tokio::test]
async fn nothing_is_said_to_a_port_that_does_not_offer_the_model() {
    let nobody = silent_port();
    let other_program = ModelServer::answering(|_| whole("200 OK", "<html></html>"));
    let other_model = ModelServer::chatting(&["baska:1b"], |_| reply(&["tuzak"]));
    for (port, notice) in [
        (nobody, LocalNotice::ServerUnreachable),
        (other_program.port, LocalNotice::ServerUnreachable),
        (other_model.port, LocalNotice::ModelMissing),
    ] {
        let mut session = talk_to(port, Vec::new());
        session.send_user_message("gizli söz").expect("it is open");
        assert_eq!(turn(&mut session).await, [noticed(notice), ended(true)]);
    }
    for server in [other_program, other_model] {
        assert!(server.requests().iter().all(|sent| !sent.contains("gizli")));
    }
}

#[tokio::test]
async fn tokens_are_told_only_when_the_server_counted_them() {
    let usage = json!({ "choices": [], "usage": {
        "prompt_tokens": 30, "completion_tokens": 5,
        "prompt_tokens_details": { "cached_tokens": 20 },
    } });
    let mut counted = vec![stream_head(), stream_text("a"), stream_finish("stop")];
    counted.push(stream_event(&usage.to_string()));
    counted.extend(stream_end());
    let list = json!({ "object": "list", "data": [
        { "id": MODEL, "object": "model", "max_model_len": 100 }
    ] });
    let server = ModelServer::answering(move |request| {
        if request.starts_with("GET") {
            whole("200 OK", &list.to_string())
        } else {
            counted.clone()
        }
    });
    let mut session = talk_to(server.port, Vec::new());
    session.send_user_message("selam").expect("it is open");

    let mut told = turn(&mut session).await;
    // The clock is real, so only what must hold of the times is looked at.
    let timing = match &mut told[1] {
        EventKind::TokensSpent { timing, .. } => std::mem::take(timing),
        other => panic!("unexpected event: {other:?}"),
    };
    assert!(timing.first_token_ms.is_some());
    assert!(timing.first_token_ms <= timing.model_ms);
    let untold = turn_with(reply(&["a"])).await;

    assert_eq!(
        told,
        [
            said("a"),
            EventKind::TokensSpent {
                models: vec![ModelSpend {
                    model: MODEL.to_owned(),
                    input_tokens: 10,
                    cache_read_tokens: 20,
                    cache_write_tokens: 0,
                    output_tokens: 5,
                    cost_micro_usd: None,
                }],
                timing: TurnTiming::default(),
            },
            EventKind::TurnFinished {
                is_error: false,
                context: Some(ContextUsage {
                    used_tokens: 35,
                    window_tokens: 100
                }),
            },
        ]
    );
    assert_eq!(untold, [said("a"), ended(false)]);
}

#[tokio::test]
async fn stopping_hangs_up_and_keeps_what_was_written() {
    let server = ModelServer::chatting(&[MODEL], |_| {
        vec![stream_head(), stream_text("Yarım söz"), Step::Hold]
    });
    let mut session = talk_to(server.port, Vec::new());
    session.send_user_message("selam").expect("it is open");
    while !matches!(output(&mut session).await, ChatOutput::Typing(_)) {}

    session.stop().await;

    assert_eq!(session.last_words(), [said("Yarım söz")]);
    assert_eq!(session.last_words(), []);
    let hung_up = async {
        while server.hang_ups() == 0 {
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
    };
    timeout(STEP_TIMEOUT, hung_up).await.expect("it hangs up");
}

/// The reply was reported, but the session was stopped before it read it.
#[tokio::test]
async fn reply_nobody_heard_yet_is_not_lost_and_not_doubled() {
    let server = ModelServer::chatting(&[MODEL], |_| reply(&["Bitti"]));
    let mut session = talk_to(server.port, Vec::new());
    session.send_user_message("selam").expect("it is open");
    tokio::time::sleep(Duration::from_millis(500)).await;

    session.stop().await;

    assert_eq!(session.last_words(), [said("Bitti")]);
}

#[tokio::test]
async fn paused_conversation_says_nothing_until_it_goes_on() {
    let server = ModelServer::chatting(&[MODEL], |_| reply(&["Merhaba"]));
    let mut session = talk_to(server.port, Vec::new());
    session.set_paused(true);
    session.send_user_message("selam").expect("it is open");

    let paused = timeout(Duration::from_millis(400), session.next_output()).await;
    session.set_paused(false);

    assert!(paused.is_err());
    assert_eq!(turn(&mut session).await, [said("Merhaba"), ended(false)]);
}

#[tokio::test]
async fn message_written_during_a_reply_is_answered_in_the_same_turn() {
    let server = ModelServer::chatting(&[MODEL], |chat| {
        let mut steps = vec![Step::Wait(Duration::from_millis(200))];
        steps.extend(reply(&[if contents(chat).len() == 2 {
            "ilk"
        } else {
            "ikinci"
        }]));
        steps
    });
    let mut session = talk_to(server.port, Vec::new());
    session.send_user_message("bir").expect("it is open");
    session.send_user_message("iki").expect("it is open");

    assert_eq!(
        turn(&mut session).await,
        [said("ilk"), said("ikinci"), ended(false)]
    );
}
