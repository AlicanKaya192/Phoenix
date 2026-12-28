//! What an agent could try in a real container. They need Docker, and make
//! the image where it is missing: `cargo test -p phoenix-box -- --ignored`.

use phoenix_box::{
    BoxConfig, Cli, Docker, DockerState, Helper, ModelApi, ModelKey, Note, Rules, RunningBox,
    SignIn,
};
use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpListener;
use std::ops::{Deref, DerefMut};
use std::path::{Path, PathBuf};
use std::process::{Command, Output};
use std::thread;
use std::time::Duration;
use tokio::sync::OnceCell;

const VERSION: &str = "2.1.332";
const KEY: &str = "gercek-anahtar";

static IMAGE: OnceCell<String> = OnceCell::const_new();

async fn image(docker: &Docker) -> String {
    let make = async || {
        assert_eq!(Docker::state().await, DockerState::Ready, "Docker runs");
        let name = Cli::CLAUDE.image(VERSION);
        if !docker.has_image(&name).await {
            let mut last = String::new();
            let recipe = Cli::CLAUDE.recipe(VERSION);
            let made = docker.build(&name, &recipe, |line| line.clone_into(&mut last));
            assert!(made.await.expect("Docker answers"), "{last}");
        }
        name
    };
    IMAGE.get_or_init(make).await.clone()
}

fn project(name: &str) -> PathBuf {
    let project = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), name);
    fs::create_dir_all(project.join(".git/hooks")).expect("made");
    fs::write(project.join(".git/config"), "[core]\n").expect("written");
    project
}

/// A container whose volume goes with it.
struct Opened {
    inside: Option<RunningBox>,
    volumes: Vec<String>,
}

impl Deref for Opened {
    type Target = RunningBox;
    fn deref(&self) -> &RunningBox {
        self.inside.as_ref().expect("it is open")
    }
}

impl DerefMut for Opened {
    fn deref_mut(&mut self) -> &mut RunningBox {
        self.inside.as_mut().expect("it is open")
    }
}

impl Drop for Opened {
    fn drop(&mut self) {
        drop(self.inside.take());
        for volume in &self.volumes {
            let is_gone = || {
                let removed = docker(&["volume", "rm", volume]);
                removed.is_ok_and(|output| output.status.success())
            };
            // It goes once the container has.
            (0..40).any(|_| {
                is_gone() || {
                    thread::sleep(Duration::from_millis(250));
                    false
                }
            });
        }
    }
}

fn docker(arguments: &[&str]) -> std::io::Result<Output> {
    Command::new("docker").args(arguments).output()
}

async fn open(project: &Path, rules: Rules) -> Opened {
    let docker = Docker::locate().expect("Docker is here");
    let config = BoxConfig {
        cli: Cli::CLAUDE,
        image: image(&docker).await,
        folder: project.to_owned(),
        is_read_only: false,
        sign_in: SignIn::Key,
        instructions: None,
        rules,
    };
    let inside = RunningBox::start(docker, config).await.expect("it starts");
    let format = "{{range .Mounts}}{{if eq .Type \"volume\"}}{{.Name}} {{end}}{{end}}";
    let listed = self::docker(&["inspect", "--format", format, inside.name()]);
    let names = listed.expect("Docker answers").stdout;
    let volumes = String::from_utf8_lossy(&names)
        .split_whitespace()
        .map(str::to_owned)
        .collect();
    Opened {
        inside: Some(inside),
        volumes,
    }
}

fn run(inside: &RunningBox, script: &str) -> Output {
    let mut command = inside.command("sh", &[]);
    command.args(["-c", script]).output().expect("it runs")
}

fn says(inside: &RunningBox, script: &str) -> String {
    let Output { stdout, stderr, .. } = run(inside, script);
    String::from_utf8_lossy(&[stdout, stderr].concat()).into_owned()
}

/// Answers every request the same and tells what came.
fn provider() -> (u16, std::sync::mpsc::Receiver<String>) {
    let listener = TcpListener::bind(("127.0.0.1", 0)).expect("a port is free");
    let port = listener.local_addr().expect("an address").port();
    let (tell, heard) = std::sync::mpsc::channel();
    thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let mut stream = BufReader::new(stream);
            let (mut came, mut length) = (String::new(), 0);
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
            let _ = tell.send(came);
            let answer = "HTTP/1.1 200 OK\r\nContent-Length: 5\r\n\r\ntamam";
            let _ = stream.get_mut().write_all(answer.as_bytes());
        }
    });
    (port, heard)
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "needs Docker"]
async fn agent_writes_its_project_and_not_what_runs_outside() {
    let project = project("container-writes");
    let inside = open(&project, Rules::default()).await;

    let written = run(&inside, "echo selam > a.txt && mkdir b && echo 1 > b/c.txt");
    assert!(written.status.success(), "{written:?}");
    let read = fs::read_to_string(project.join("a.txt")).expect("it is here too");
    assert_eq!(read, "selam\n");

    for place in [
        ".git/config",
        ".git/hooks/pre-commit",
        ".claude/settings.json",
        ".codex/config.toml",
        ".gemini/settings.json",
    ] {
        let tried = run(&inside, &format!("echo x >> {place}"));
        assert!(!tried.status.success(), "{place}");
    }
    assert_eq!(
        fs::read_to_string(project.join(".git/config")).expect("still there"),
        "[core]\n"
    );
    drop(inside);
    assert!(!project.join(".codex").exists());
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "needs Docker"]
async fn agent_sees_nothing_else_of_the_computer_and_no_secret() {
    let project = project("container-sees");
    let key = ModelKey::new(ModelApi::Anthropic, KEY.to_owned());
    let helper = Helper {
        program: PathBuf::from("phoenix-broker"),
        environment: vec![("PHOENIX_BROKER_TOKEN".to_owned(), "belirtec".to_owned())],
    };
    let rules = Rules {
        model: Some(key),
        helper,
        ..Rules::default()
    };
    let inside = open(&project, rules).await;

    let seen = says(
        &inside,
        "cat /proc/*/environ /proc/*/cmdline 2>/dev/null | tr '\\0' '\\n'",
    );
    assert!(seen.contains("HTTPS_PROXY="), "{seen}");
    for secret in [KEY, "belirtec", "PHOENIX_BROKER"] {
        assert!(!seen.contains(secret), "{secret}");
    }
    let parent = says(&inside, "ls -A ..");
    let name = project.file_name().and_then(|name| name.to_str());
    assert_eq!(Some(parent.trim()), name);
    // The user in there is nobody special and cannot become one.
    assert_eq!(says(&inside, "id -u").trim(), "10001");
    assert!(says(&inside, "grep CapEff /proc/self/status").contains("0000000000000000"));
    assert!(!run(&inside, "touch /usr/local/bin/x").status.success());
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "needs Docker"]
async fn nothing_is_reached_but_through_the_gate() {
    let project = project("container-out");
    let mut inside = open(&project, Rules::default()).await;
    let connect = |place: &str| {
        let script = format!(
            "node -e \"const s=require('net').connect(443,'{place}');\
             s.on('connect',()=>console.log('ACIK'));s.on('error',e=>console.log(e.code));\
             setTimeout(()=>process.exit(),3000).unref()\""
        );
        says(&inside, &script)
    };
    for place in [
        "1.1.1.1",
        "api.anthropic.com",
        "host.docker.internal",
        "172.17.0.1",
    ] {
        let answer = connect(place);
        assert!(
            !answer.contains("ACIK") && !answer.trim().is_empty(),
            "{place}: {answer}"
        );
    }

    let asked = says(
        &inside,
        "git ls-remote https://github.com/x/y; git ls-remote https://github.com/x/z",
    );
    assert!(asked.contains("403"), "{asked}");
    let mut notes = inside.notes().expect("the first to ask");
    let told = notes.recv().await;
    assert_eq!(told, Some(Note::Refused("github.com:443".to_owned())));
    assert!(notes.try_recv().is_err(), "each place is told once");
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "needs Docker"]
async fn model_is_asked_with_the_key_that_is_not_in_there() {
    let project = project("container-model");
    let (port, heard) = provider();
    let key = ModelKey::new(ModelApi::Anthropic, KEY.to_owned()).on_this_computer(port);
    let rules = Rules {
        model: Some(key),
        ..Rules::default()
    };
    let inside = open(&project, rules).await;

    let ask = format!(
        "node -e \"fetch('{}/v1/messages',{{method:'POST',headers:{{'x-api-key':'kapida'}},\
         body:'{{}}'}}).then(r=>r.text()).then(console.log)\"",
        RunningBox::way_out()
    );
    assert_eq!(says(&inside, &ask).trim(), "tamam");
    let came = heard.recv().expect("the provider was asked");
    assert!(came.contains("x-api-key: gercek-anahtar"), "{came}");
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "needs Docker"]
async fn call_is_blocked_while_the_helper_gives_no_answer() {
    let project = project("container-hook");
    let inside = open(&project, Rules::default()).await;
    let (program, script) = RunningBox::helper();
    let asked = run(&inside, &format!("echo '{{}}' | {program} {script} hook"));
    assert_eq!(asked.status.code(), Some(2));
    assert!(asked.stdout.is_empty());
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "needs Docker"]
async fn paused_container_does_nothing_until_it_goes_on_and_ends_with_its_owner() {
    let project = project("container-pause");
    let inside = open(&project, Rules::default()).await;
    let name = inside.name().to_owned();
    let count = || fs::read_to_string(project.join("sayac")).map_or(0, |text| text.lines().count());
    let mut counting = inside
        .command("sh", &[])
        .args(["-c", "while :; do echo x >> sayac; sleep 0.05; done"])
        .spawn()
        .expect("it runs");
    let wait = async || tokio::time::sleep(Duration::from_millis(500)).await;
    wait().await;
    inside.suspend().expect("it pauses");
    let before = count();
    wait().await;
    assert!(before > 0);
    assert_eq!(count(), before);
    inside.resume().expect("it goes on");
    wait().await;
    assert!(count() > before);

    inside.suspend().expect("it pauses");
    drop(inside);
    let _ = counting.wait();
    let is_there = || {
        let filter = format!("name={name}");
        let listed = docker(&["ps", "--all", "--quiet", "--filter", &filter]);
        !listed.expect("Docker answers").stdout.is_empty()
    };
    for _ in 0..20 {
        if !is_there() {
            return;
        }
        wait().await;
    }
    panic!("the container is still there");
}
