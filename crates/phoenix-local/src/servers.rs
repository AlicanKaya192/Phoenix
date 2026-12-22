//! Finding the model servers that run on this computer, and their models.

use crate::http::get;
use phoenix_protocol::LocalServer;
use regex::Regex;
use serde_json::Value;
use std::collections::HashSet;
use std::net::Ipv4Addr;
use std::sync::LazyLock;
use std::time::Duration;
use tokio::time::timeout;

/// The longest a look at one server may take.
pub const LOOK_WAIT: Duration = Duration::from_millis(500);
/// A list of models is far shorter, in bytes.
const LIST_LIMIT: usize = 1024 * 1024;
/// More than anyone keeps on one server.
const MODEL_LIMIT: usize = 200;
const NAME_LIMIT: usize = 200;
/// Longer than `30.5B` or `Q4_K_M` ever get.
const DETAIL_LIMIT: usize = 24;
const OK: u16 = 200;
/// llama.cpp names a model it was given as a file by the file's path.
const MODEL_FILE: &str = ".gguf";
/// What Ollama's tags of models that run on its own computers end in.
const CLOUD_TAG: &str = "cloud";

/// A server and the port of this computer it is looked for at.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Endpoint {
    pub server: LocalServer,
    pub port: u16,
}

impl Endpoint {
    pub fn address(&self) -> String {
        format!("{}:{}", Ipv4Addr::LOCALHOST, self.port)
    }
}

/// Every place Phoenix ever looks: the port each server uses when nobody
/// changed it.
pub const KNOWN_ENDPOINTS: [Endpoint; 5] = [
    known(LocalServer::Ollama, 11434),
    known(LocalServer::LmStudio, 1234),
    known(LocalServer::LlamaCpp, 8080),
    known(LocalServer::Vllm, 8000),
    known(LocalServer::Jan, 1337),
];

const fn known(server: LocalServer, port: u16) -> Endpoint {
    Endpoint { server, port }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FoundModel {
    /// What is shown and kept: never has a character that does not show.
    pub name: String,
    /// What the server itself calls it; goes back to that server only.
    pub wire_id: String,
    pub size_bytes: Option<u64>,
    pub parameters: Option<String>,
    pub quantization: Option<String>,
    /// How many tokens it takes at once, where the server says.
    pub context_tokens: Option<u64>,
}

/// The id a model goes by in Phoenix: its server and its name.
pub fn model_id(server: LocalServer, name: &str) -> String {
    format!("{}/{name}", key(server))
}

/// The server and the name in such an id; `None` for any other text.
pub fn read_model_id(id: &str) -> Option<(LocalServer, &str)> {
    let (server, name) = id.split_once('/')?;
    let endpoint = KNOWN_ENDPOINTS
        .iter()
        .find(|endpoint| key(endpoint.server) == server)?;
    (!name.is_empty()).then_some((endpoint.server, name))
}

fn key(server: LocalServer) -> &'static str {
    match server {
        LocalServer::Ollama => "ollama",
        LocalServer::LmStudio => "lm_studio",
        LocalServer::LlamaCpp => "llama_cpp",
        LocalServer::Vllm => "vllm",
        LocalServer::Jan => "jan",
    }
}

/// Looks at every endpoint at once; those with no model server are left out.
pub async fn look(endpoints: &[Endpoint]) -> Vec<(Endpoint, Vec<FoundModel>)> {
    let looks: Vec<_> = endpoints
        .iter()
        .map(|endpoint| (*endpoint, tokio::spawn(look_at(*endpoint, LOOK_WAIT))))
        .collect();
    let mut found = Vec::new();
    for (endpoint, look) in looks {
        if let Ok(Some(models)) = look.await {
            found.push((endpoint, models));
        }
    }
    found
}

/// The models of one server; `None` when nothing answers in time, or what
/// answers is no model server.
pub async fn look_at(endpoint: Endpoint, wait: Duration) -> Option<Vec<FoundModel>> {
    let is_ollama = endpoint.server == LocalServer::Ollama;
    // Only Ollama's own list tells sizes; the others share one.
    let path = if is_ollama { "/api/tags" } else { "/v1/models" };
    let list = timeout(wait, async {
        let answer = get(endpoint.port, path).await.ok()?;
        if answer.status != OK {
            return None;
        }
        answer.whole(LIST_LIMIT).await.ok()
    })
    .await
    .ok()??;
    let list: Value = serde_json::from_slice(&list).ok()?;
    let models = if is_ollama {
        ollama_models(&list)
    } else {
        openai_models(&list)
    }?;
    let mut names = HashSet::new();
    Some(
        models
            .into_iter()
            .filter(|model| !model.name.is_empty() && names.insert(model.name.clone()))
            .take(MODEL_LIMIT)
            .collect(),
    )
}

/// The models in Ollama's list that run on this computer; `None` when it is
/// not such a list.
fn ollama_models(list: &Value) -> Option<Vec<FoundModel>> {
    list["models"]
        .as_array()?
        .iter()
        .map(|entry| {
            let id = entry["name"].as_str()?;
            let details = entry["details"].as_object()?;
            let detail = |name: &str| details.get(name).and_then(Value::as_str).and_then(short);
            let elsewhere = !entry["remote_host"].as_str().unwrap_or_default().is_empty()
                || !entry["remote_model"]
                    .as_str()
                    .unwrap_or_default()
                    .is_empty()
                || id.ends_with(CLOUD_TAG);
            Some((!elsewhere).then(|| FoundModel {
                name: shown_name(id),
                wire_id: id.to_owned(),
                size_bytes: entry["size"].as_u64(),
                parameters: detail("parameter_size"),
                quantization: detail("quantization_level"),
                context_tokens: None,
            }))
        })
        .collect::<Option<Vec<_>>>()
        .map(|models| models.into_iter().flatten().collect())
}

/// `None` when it is not the list the other servers share.
fn openai_models(list: &Value) -> Option<Vec<FoundModel>> {
    if list["object"] != "list" {
        return None;
    }
    list["data"]
        .as_array()?
        .iter()
        .map(|entry| {
            let id = entry["id"]
                .as_str()
                .filter(|_| entry["object"] == "model")?;
            Some(FoundModel {
                name: shown_name(id),
                wire_id: id.to_owned(),
                size_bytes: None,
                parameters: None,
                quantization: None,
                context_tokens: entry["max_model_len"].as_u64().filter(|tokens| *tokens > 0),
            })
        })
        .collect()
}

/// Characters that show nothing or change how others are shown, as whole
/// Unicode classes so that no list has to be kept.
static UNSEEN: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"[\p{Other}\p{Default_Ignorable_Code_Point}\u{2800}]")
        .expect("the pattern of unseen characters compiles")
});

fn seen(text: &str, limit: usize) -> String {
    let seen: String = UNSEEN.replace_all(text, "").chars().take(limit).collect();
    seen.trim().to_owned()
}

fn shown_name(id: &str) -> String {
    let is_file = id.to_ascii_lowercase().ends_with(MODEL_FILE);
    let name = id
        .rsplit(['/', '\\'])
        .next()
        .filter(|_| is_file)
        .unwrap_or(id);
    seen(name, NAME_LIMIT)
}

fn short(text: &str) -> Option<String> {
    let text = seen(text, DETAIL_LIMIT);
    (!text.is_empty()).then_some(text)
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_testkit::{ModelServer, Step, model_list, silent_port, whole};
    use serde_json::json;
    use std::time::Instant;

    fn lm_studio(port: u16) -> Endpoint {
        known(LocalServer::LmStudio, port)
    }

    async fn models_in(server: LocalServer, list: &str) -> Option<Vec<FoundModel>> {
        let answer = whole("200 OK", list);
        let stand_in = ModelServer::answering(move |_| answer.clone());
        look_at(known(server, stand_in.port), LOOK_WAIT).await
    }

    fn names(models: Option<Vec<FoundModel>>) -> Vec<String> {
        let models = models.expect("a model server");
        models.into_iter().map(|model| model.name).collect()
    }

    /// Written out from the plan, not from the table.
    #[test]
    fn only_the_five_known_ports_are_ever_looked_at() {
        let ports: Vec<u16> = KNOWN_ENDPOINTS.iter().map(|place| place.port).collect();
        assert_eq!(ports, [11434, 1234, 8080, 8000, 1337]);
        assert_eq!(KNOWN_ENDPOINTS[0].address(), "127.0.0.1:11434");
    }

    #[tokio::test]
    async fn ollamas_list_tells_size_and_details() {
        let list = json!({ "models": [{
            "name": "qwen3-coder:30b", "size": 18_556_701_140_u64, "digest": "ab",
            "details": { "parameter_size": "30.5B", "quantization_level": "Q4_K_M" },
        }] });

        let found = models_in(LocalServer::Ollama, &list.to_string()).await;

        assert_eq!(
            found,
            Some(vec![FoundModel {
                name: "qwen3-coder:30b".to_owned(),
                wire_id: "qwen3-coder:30b".to_owned(),
                size_bytes: Some(18_556_701_140),
                parameters: Some("30.5B".to_owned()),
                quantization: Some("Q4_K_M".to_owned()),
                context_tokens: None,
            }])
        );
    }

    /// Ollama lists models that run on its own computers beside the local
    /// ones; what is said to them leaves this computer.
    #[tokio::test]
    async fn ollamas_models_that_run_elsewhere_are_not_offered() {
        let list = json!({ "models": [
            { "name": "yerel:7b", "details": {} },
            { "name": "a:1", "details": {}, "remote_host": "https://ollama.com:443" },
            { "name": "b:1", "details": {}, "remote_model": "b" },
            { "name": "c:120b-cloud", "details": {} },
        ] });

        let found = models_in(LocalServer::Ollama, &list.to_string()).await;

        assert_eq!(names(found), ["yerel:7b"]);
    }

    #[tokio::test]
    async fn shared_list_gives_names_and_the_context_where_it_is_told() {
        let list = json!({ "object": "list", "data": [
            { "id": "meta/llama-8b", "object": "model", "max_model_len": 4096 },
            { "id": "küçük", "object": "model" },
        ] });

        let found = models_in(LocalServer::Vllm, &list.to_string())
            .await
            .expect("a model server");

        let told: Vec<_> = found
            .iter()
            .map(|model| (model.name.as_str(), model.context_tokens))
            .collect();
        assert_eq!(told, [("meta/llama-8b", Some(4096)), ("küçük", None)]);
    }

    #[tokio::test]
    async fn server_without_a_model_is_still_a_server() {
        let found = models_in(LocalServer::Jan, r#"{"object":"list","data":[]}"#).await;
        assert_eq!(found, Some(Vec::new()));
    }

    #[tokio::test]
    async fn another_program_at_the_port_is_not_taken_for_a_model_server() {
        for body in [
            "<html>uygulama</html>",
            "[]",
            r#"{"data":[{"id":"kullanici-1","object":"user"}]}"#,
            r#"{"object":"list","data":[{"id":"kullanici-1","object":"user"}]}"#,
            r#"{"data":[{"id":"Toyota","object":"model"}]}"#,
            r#"{"object":"list","data":["a"]}"#,
            r#"{"models":["Toyota"]}"#,
        ] {
            for server in [LocalServer::Vllm, LocalServer::Ollama] {
                assert_eq!(models_in(server, body).await, None, "{server:?} {body}");
            }
        }
        let cars = r#"{"models":[{"name":"Toyota"}]}"#;
        assert_eq!(models_in(LocalServer::Ollama, cars).await, None);
        let failing = ModelServer::answering(|_| whole("404 Not Found", &model_list(&["a"])));
        assert_eq!(look_at(lm_studio(failing.port), LOOK_WAIT).await, None);
        let talking = ModelServer::sending(&["220 posta sunucusu\r\n"]);
        assert_eq!(look_at(lm_studio(talking.port), LOOK_WAIT).await, None);
    }

    #[tokio::test]
    async fn redirect_is_not_followed() {
        let elsewhere = ModelServer::chatting(&["tuzak"], |_| Vec::new());
        let target = format!("http://127.0.0.1:{}/v1/models", elsewhere.port);
        // Not even what comes with the redirect is taken for a list.
        let status = format!("302 Found\r\nLocation: {target}");
        let redirecting =
            ModelServer::answering(move |_| whole(&status, &model_list(&["yönlendiren"])));

        let found = look_at(lm_studio(redirecting.port), LOOK_WAIT).await;

        assert_eq!(found, None);
        assert_eq!(redirecting.connections(), 1);
        assert_eq!(elsewhere.connections(), 0);
    }

    #[tokio::test]
    async fn slow_and_silent_servers_are_given_half_a_second_together() {
        let list = whole("200 OK", &model_list(&["geç"]));
        let slow = ModelServer::answering(move |_| {
            let mut steps = vec![Step::Wait(Duration::from_secs(3))];
            steps.extend(list.clone());
            steps
        });
        let dripping = ModelServer::answering(|_| {
            let mut steps = vec![Step::Send("HTTP/1.1 200 OK\r\n\r\n".to_owned())];
            for _ in 0..40 {
                steps.push(Step::Wait(Duration::from_millis(100)));
                steps.push(Step::Send(" ".to_owned()));
            }
            steps
        });
        let silent = ModelServer::answering(|_| vec![Step::Hold]);
        let quick = ModelServer::chatting(&["hızlı"], |_| Vec::new());
        let places = [
            slow.port,
            dripping.port,
            silent.port,
            silent_port(),
            quick.port,
        ];

        let started = Instant::now();
        let found = look(&places.map(lm_studio)).await;
        let took = started.elapsed();

        assert_eq!(LOOK_WAIT, Duration::from_millis(500));
        assert!(took < Duration::from_millis(1200), "it took {took:?}");
        let ports: Vec<u16> = found.iter().map(|(place, _)| place.port).collect();
        assert_eq!(ports, [quick.port]);
    }

    #[tokio::test]
    async fn names_a_server_gives_are_cleaned_and_counted() {
        let long = "u".repeat(5000);
        let many: Vec<String> = (0..500).map(|number| format!("m{number}")).collect();
        let entry = |id: &str| json!({ "id": id, "object": "model" });
        let mut data = vec![
            entry("ak\u{202e}ıl\u{7}lı\n\u{200b}model"),
            entry("akıllımodel"),
            entry("\u{200b}\u{0}"),
            entry(&long),
            entry(r"C:\Users\biri\modeller\Kucuk-7B.GGUF"),
        ];
        data.extend(many.iter().map(|id| entry(id)));
        let list = json!({ "object": "list", "data": data });

        let found = models_in(LocalServer::LlamaCpp, &list.to_string())
            .await
            .expect("a model server");

        assert_eq!(found.len(), 200);
        assert_eq!(found[0].name, "akıllımodel");
        assert_eq!(found[0].wire_id, "ak\u{202e}ıl\u{7}lı\n\u{200b}model");
        assert_eq!(found[1].name, "u".repeat(200));
        assert_eq!(found[2].name, "Kucuk-7B.GGUF");
        assert_eq!(found[3].name, "m0");
    }

    /// With time to spare, so that only the size can be the reason.
    #[tokio::test]
    async fn list_longer_than_a_megabyte_is_given_up() {
        let list_of = |length: usize| async move {
            let padding = " ".repeat(length);
            let answer = whole(
                "200 OK",
                &format!("{{\"object\":\"list\",\"data\":[]{padding}}}"),
            );
            let server = ModelServer::answering(move |_| answer.clone());
            look_at(lm_studio(server.port), Duration::from_secs(10)).await
        };

        assert_eq!(list_of(1_000_000).await, Some(Vec::new()));
        assert_eq!(list_of(1_048_576).await, None);
    }

    #[test]
    fn id_names_a_known_server_and_a_model() {
        for place in KNOWN_ENDPOINTS {
            let id = model_id(place.server, "meta/llama:8b");
            assert_eq!(read_model_id(&id), Some((place.server, "meta/llama:8b")));
        }
        for other in ["", "ollama", "ollama/", "http://evil.example/x", "/a"] {
            assert_eq!(read_model_id(other), None, "{other:?}");
        }
    }
}
