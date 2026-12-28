use super::*;
use crate::model::ModelApi;
use std::io::{BufRead, Read, Write};
use std::net::TcpListener;
use std::thread::{self, JoinHandle};
use tokio::io::duplex;
use tokio::sync::mpsc::unbounded_channel;

const ROOM: usize = 1024 * 1024;

/// What the gate answers to `said`, and the places it says it refused.
async fn asked(said: &str, rules: &Rules) -> (String, Vec<String>) {
    let (mut here, there) = duplex(ROOM);
    let (tell, mut refused) = unbounded_channel();
    here.write_all(said.as_bytes())
        .await
        .expect("there is room");
    let mut answer = String::new();
    let (_, read) = tokio::join!(serve(there, rules, &tell), here.read_to_string(&mut answer));
    read.expect("the answer ends");
    drop(tell);
    let mut places = Vec::new();
    while let Some(place) = refused.recv().await {
        places.push(place);
    }
    (answer, places)
}

fn status(answer: &str) -> &str {
    answer.split(' ').nth(1).unwrap_or_default()
}

/// Takes one request, answers it and gives back what came.
fn provider(answer: &'static str) -> (u16, JoinHandle<String>) {
    let listener = TcpListener::bind(("127.0.0.1", 0)).expect("a port is free");
    let port = listener.local_addr().expect("an address").port();
    let heard = thread::spawn(move || {
        let (stream, _) = listener.accept().expect("somebody comes");
        let mut stream = std::io::BufReader::new(stream);
        let mut came = String::new();
        let mut length = 0;
        loop {
            let mut line = String::new();
            stream.read_line(&mut line).expect("a line");
            if let Some(value) = line.to_ascii_lowercase().strip_prefix("content-length:") {
                length = value.trim().parse().expect("a number");
            }
            came.push_str(&line);
            if line.trim().is_empty() {
                break;
            }
        }
        let mut body = vec![0; length];
        stream.read_exact(&mut body).expect("the body");
        came.push_str(&String::from_utf8(body).expect("text"));
        let stream = stream.get_mut();
        stream.write_all(answer.as_bytes()).expect("answered");
        came
    });
    (port, heard)
}

fn with_a_key(port: u16) -> Rules {
    let key = ModelKey::new(ModelApi::Anthropic, "gercek-anahtar".to_owned());
    Rules {
        model: Some(key.on_this_computer(port)),
        ..Rules::default()
    }
}

fn message(headers: &str, body: &str) -> String {
    format!(
        "POST /v1/messages?beta=true HTTP/1.1\r\nHost: 127.0.0.1:8790\r\n{headers}\
         Content-Length: {}\r\n\r\n{body}",
        body.len()
    )
}

#[tokio::test]
async fn place_that_is_not_on_the_list_is_not_reached_and_is_told() {
    let rules = Rules {
        allowed: vec!["pypi.org".to_owned()],
        provider: vec!["api.ornek.test".to_owned()],
        ..Rules::default()
    };
    for place in [
        "example.com:443",
        "sub.pypi.org:443",
        "pypi.org.example.com:443",
        "pypi.org:80",
        "pypi.org:22",
        "1.1.1.1:443",
        "[2606:4700::1111]:443",
        "localhost:443",
        "pypi.org",
    ] {
        let request = format!("CONNECT {place} HTTP/1.1\r\nHost: {place}\r\n\r\n");
        let (answer, refused) = asked(&request, &rules).await;
        assert_eq!(status(&answer), "403", "{place}");
        assert_eq!(refused, [place]);
    }
}

#[test]
fn both_lists_let_out_and_nothing_else_does() {
    let rules = Rules {
        allowed: vec!["pypi.org".to_owned()],
        provider: vec!["api.ornek.test".to_owned()],
        ..Rules::default()
    };
    assert!(rules.lets_out_to("pypi.org") && rules.lets_out_to("api.ornek.test"));
    assert!(!rules.lets_out_to("org") && !Rules::default().lets_out_to("pypi.org"));
}

#[tokio::test]
async fn request_without_encryption_goes_nowhere() {
    let request = "GET http://example.com/ HTTP/1.1\r\nHost: example.com\r\n\r\n";
    for rules in [Rules::default(), with_a_key(1)] {
        assert_eq!(status(&asked(request, &rules).await.0), "403");
    }
}

#[tokio::test]
async fn key_is_put_in_outside_and_the_providers_own_tools_are_taken_out() {
    let answer = "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nRequest-Id: r1\r\n\
                  Content-Length: 12\r\n\r\ndata: tamam\n";
    let (port, heard) = provider(answer);
    let body = r#"{"model":"m","tools":[{"name":"Bash"},{"type":"web_search_1","name":"w"}]}"#;
    let request = message(
        "X-Api-Key: kapida\r\nAuthorization: Bearer kapida\r\nAnthropic-Version: 2023-06-01\r\n\
         X-Baska: evet\r\n",
        body,
    );

    let (answer, _) = asked(&request, &with_a_key(port)).await;

    assert!(answer.starts_with("HTTP/1.1 200 OK\r\n"), "{answer}");
    assert!(answer.contains("request-id: r1\r\n"), "{answer}");
    assert!(answer.ends_with("\r\n\r\ndata: tamam\n"), "{answer}");
    let came = heard.join().expect("the provider was asked");
    let lower = came.to_ascii_lowercase();
    assert!(came.starts_with("POST /v1/messages?beta=true "), "{came}");
    assert!(lower.contains("x-api-key: gercek-anahtar\r\n"), "{came}");
    assert!(
        lower.contains("anthropic-version: 2023-06-01\r\n"),
        "{came}"
    );
    for gone in ["kapida", "x-baska", "web_search"] {
        assert!(!lower.contains(gone), "{gone}: {came}");
    }
    assert!(came.contains(r#"[{"name":"Bash"}]"#), "{came}");
}

#[tokio::test]
async fn refusal_of_the_provider_comes_back_as_it_is() {
    let (port, _heard) = provider("HTTP/1.1 529 Overloaded\r\nRetry-After: 7\r\n\r\n{}");
    let (answer, _) = asked(&message("", "{}"), &with_a_key(port)).await;
    assert_eq!(status(&answer), "529");
    assert!(answer.contains("retry-after: 7\r\n"), "{answer}");
}

#[tokio::test]
async fn what_cannot_be_looked_into_is_not_sent_on() {
    let far = r#"{"messages":[{"content":[{"source":{"type":"url","url":"https://a.test"}}]}]}"#;
    let no_length = "POST /v1/messages HTTP/1.1\r\n\r\n".to_owned();
    let too_long = format!(
        "POST /v1/messages HTTP/1.1\r\nContent-Length: {}\r\n\r\n",
        LONGEST_BODY + 1
    );
    // Nobody listens there: whatever were sent on would be a 502.
    let rules = with_a_key(1);
    for (request, code) in [
        (message("Content-Encoding: gzip\r\n", "{}"), "415"),
        (message("Transfer-Encoding: chunked\r\n", "{}"), "415"),
        (no_length, "411"),
        (too_long, "413"),
        (message("", "{"), "400"),
        (message("", far), "403"),
        ("GET /v1/files HTTP/1.1\r\n\r\n".to_owned(), "403"),
        ("GET /v1/models?a=%0a HTTP/1.1\r\n\r\n".to_owned(), "403"),
    ] {
        assert_eq!(status(&asked(&request, &rules).await.0), code, "{request}");
    }
}

#[tokio::test]
async fn provider_that_is_not_there_is_an_error_to_the_cli() {
    let (answer, _) = asked(&message("", "{}"), &with_a_key(1)).await;
    assert_eq!(status(&answer), "502");
}

#[tokio::test]
async fn helper_stands_for_nothing_but_its_two_tasks() {
    let rules = Rules {
        helper: Helper {
            // Were it started, the test would run in itself and speak.
            program: std::env::current_exe().expect("the test has a path"),
            environment: Vec::new(),
        },
        ..Rules::default()
    };
    for task in ["server db", "headers db", "account db", "", "hook "] {
        let (answer, _) = asked(&format!("PHOENIX {task}\n"), &rules).await;
        assert_eq!(answer, "", "{task}");
    }
}

#[tokio::test]
async fn hook_whose_helper_is_missing_gets_no_answer() {
    let (answer, _) = asked("PHOENIX hook\n{}", &Rules::default()).await;
    assert_eq!(answer, "");
}

#[tokio::test]
async fn head_without_an_end_is_given_up() {
    let endless = "a".repeat(ROOM / 2);
    let (answer, _) = asked(&format!("GET /{endless}"), &with_a_key(1)).await;
    assert_eq!(answer, "");
}
