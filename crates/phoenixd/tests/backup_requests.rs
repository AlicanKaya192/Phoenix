//! The window's requests about backups, on real files in folders made for
//! each test. The key is one of the test's own; no key store is touched.

use phoenix_adapter_claude::ClaudeHistory;
use phoenix_core::{
    AgentLauncher, AgentOutput, AgentSession, Core, KeepAwake, LaunchRequest, ModelsError,
    Recorder, finish_restore,
};
use phoenix_protocol::{
    AgentKind, AgentLimits, AgentModel, AgentReport, AgentState, AuditCheck, AuditState,
    BackupCare, BackupClosed, BackupKeyExport, BackupListing, BackupOpening, BackupPart,
    BackupPlaceProblem, BackupPreview, BackupProblem, BackupRemote, BackupRemoteProblem,
    BackupRestore, BackupSecret, BackupSendProblem, BackupSending, BackupState, BackupWrite,
    BoardCard, BoardLane, BoardReply, BoardRequest, CardDraft, ChatExport, CommandRuleConfig,
    ErrorCode, EventKind, NoteStyle, PermissionConfig, Request, ResponseBody, RoomReply,
    RoomRequest, RoomView, RuleDecision, SessionChoices, ShellMode, VaultSettings,
    WorkspaceSettings,
};
use phoenix_store::{
    AboutCopy, DatabaseKey, KEY_LEN, MASK, Store, StoreReader, StoreWriter, StoredCard, StoredEvent,
};
use phoenixd::{CoreService, Role, Service, Workspace};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

const KEY_BYTES: [u8; KEY_LEN] = [0xC7; KEY_LEN];
/// Shaped like a secret; nobody's.
const SECRET: &str = "hunter2hunter2";
const SESSION: &str = "s-1";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

/// An agent that never finishes its turn.
struct WorkingAgent;

impl AgentSession for WorkingAgent {
    async fn send_user_message(&mut self, _text: &str) -> Result<(), String> {
        Ok(())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        std::future::pending().await
    }

    async fn stop(&mut self) {}

    fn process_id(&self) -> Option<u32> {
        None
    }

    fn suspend(&mut self) -> Result<(), String> {
        Ok(())
    }

    fn resume(&mut self) -> Result<(), String> {
        Ok(())
    }

    fn suspension_limit(&self) -> Option<Duration> {
        None
    }
}

struct WorkingAgents;

impl AgentLauncher for WorkingAgents {
    type Session = WorkingAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, _: &LaunchRequest) -> Result<WorkingAgent, AgentState> {
        Ok(WorkingAgent)
    }
}

fn key(bytes: [u8; KEY_LEN]) -> DatabaseKey {
    DatabaseKey::from_bytes(&bytes).expect("valid length")
}

struct Bench {
    dir: PathBuf,
    service: CoreService<WorkingAgents>,
}

/// A folder with room for a data folder, and for backups on a "stick".
fn place(name: &str) -> PathBuf {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("yedek-{name}"));
    for folder in ["veri", "usb/yedek", "kasa", "proje/.git"] {
        fs::create_dir_all(dir.join(folder)).expect("the folder is made");
    }
    dir
}

/// Phoenix started on what is in `dir`, as the core process starts it.
fn start(dir: &Path, bytes: [u8; KEY_LEN]) -> Bench {
    let data = dir.join("veri");
    let database = data.join("phoenix.db");
    drop(Store::open(&database, &key(bytes)).expect("store opens"));
    finish_restore(&database, &key(bytes)).expect("nothing is in the way");
    let store = Store::open(&database, &key(bytes)).expect("store opens");
    let core = Core::new(WorkingAgents, Recorder::new(store), NoSleepControl);
    let core = Arc::new(core.protecting(vec![data.clone()]));
    let backups = core.backups(database, key(bytes));
    let service = CoreService::new(
        core,
        ClaudeHistory::new(dir.join("projects")),
        Arc::new(Workspace::new(data.join("checkpoints"))),
    )
    .with_backups(backups);
    Bench {
        dir: dir.to_owned(),
        service,
    }
}

fn bench(name: &str) -> Bench {
    let dir = place(name);
    say(&dir, SESSION, "Merhaba, ilk sohbet");
    start(&dir, KEY_BYTES)
}

/// Writes a message to the record, beside whatever has it open.
fn say(dir: &Path, session: &str, text: &str) {
    let message = EventKind::UserMessage {
        text: text.to_owned(),
    };
    Store::open(&dir.join("veri/phoenix.db"), &key(KEY_BYTES))
        .expect("store opens")
        .append(session, 5, &message)
        .expect("event is written");
}

impl Bench {
    fn backups_folder(&self) -> PathBuf {
        self.dir.join("usb").join("yedek")
    }

    fn database(&self) -> PathBuf {
        self.dir.join("veri/phoenix.db")
    }

    async fn ask(&self, request: Request) -> ResponseBody {
        let answer = self.service.call(Role::Client, request).await;
        answer.expect("the window is answered")
    }

    async fn list(&self) -> BackupListing {
        match self.ask(Request::ListBackups).await {
            ResponseBody::Backups { listing } => listing,
            other => panic!("expected a listing, got {other:?}"),
        }
    }

    async fn choose(&self, folder: &Path) -> Option<BackupPlaceProblem> {
        let folder = folder.display().to_string();
        match self.ask(Request::SetBackupFolder { folder }).await {
            ResponseBody::BackupFolder { problem } => problem,
            other => panic!("expected an answer about the folder, got {other:?}"),
        }
    }

    async fn make(&self, hide_secrets: bool) -> BackupWrite {
        match self.ask(Request::MakeBackup { hide_secrets }).await {
            ResponseBody::BackupWrite { write } => write,
            other => panic!("expected a backup, got {other:?}"),
        }
    }

    /// The first backup in the folder that is picked for it.
    async fn first_backup(&self) -> String {
        assert_eq!(self.choose(&self.backups_folder()).await, None);
        self.another_backup().await
    }

    async fn another_backup(&self) -> String {
        match self.make(false).await {
            BackupWrite::Written { file } => file,
            other => panic!("expected a file, got {other:?}"),
        }
    }

    async fn open(&self, file: &str, key_file: Option<&Path>) -> BackupOpening {
        let request = Request::PreviewBackup {
            file: file.to_owned(),
            key_file: key_file.map(|file| file.display().to_string()),
        };
        match self.ask(request).await {
            ResponseBody::BackupPreview { opening } => opening,
            other => panic!("expected a preview, got {other:?}"),
        }
    }

    async fn preview(&self, file: &str, key_file: Option<&Path>) -> BackupPreview {
        match self.open(file, key_file).await {
            BackupOpening::Ready { preview } => preview,
            other => panic!("it opens: {other:?}"),
        }
    }

    async fn restore_as(
        &self,
        file: &str,
        key_file: Option<&Path>,
        fingerprint: &str,
        hide_secrets: bool,
    ) -> BackupRestore {
        let request = Request::RestoreBackup {
            file: file.to_owned(),
            key_file: key_file.map(|file| file.display().to_string()),
            fingerprint: fingerprint.to_owned(),
            hide_secrets,
        };
        match self.ask(request).await {
            ResponseBody::BackupRestore { restore } => restore,
            other => panic!("expected a restore, got {other:?}"),
        }
    }

    async fn restore(&self, file: &str, key_file: Option<&Path>) -> BackupRestore {
        let preview = self.preview(file, key_file).await;
        self.restore_as(file, key_file, &preview.fingerprint, false)
            .await
    }

    async fn export_key(&self, folder: &Path) -> BackupKeyExport {
        let folder = folder.display().to_string();
        match self.ask(Request::ExportBackupKey { folder }).await {
            ResponseBody::BackupKeyExport { export } => export,
            other => panic!("expected an export, got {other:?}"),
        }
    }

    async fn titles(&self) -> Vec<String> {
        match self.ask(Request::ListSessions).await {
            ResponseBody::Sessions { sessions } => {
                let mut titles: Vec<String> =
                    sessions.into_iter().map(|session| session.title).collect();
                titles.sort();
                titles
            }
            other => panic!("expected sessions, got {other:?}"),
        }
    }

    async fn permissions(&self) -> PermissionConfig {
        match self.ask(Request::GetPermissionSettings).await {
            ResponseBody::PermissionSettings { settings } => settings,
            other => panic!("expected settings, got {other:?}"),
        }
    }
}

fn names_in(folder: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(folder)
        .expect("the folder is read")
        .map(|entry| {
            let entry = entry.expect("the entry is read");
            entry.file_name().to_string_lossy().into_owned()
        })
        .collect();
    names.sort();
    names
}

fn holds(bytes: &[u8], part: &[u8]) -> bool {
    bytes.windows(part.len()).any(|window| window == part)
}

fn refused(problem: BackupPlaceProblem) -> BackupWrite {
    BackupWrite::Refused {
        problem: Some(problem),
    }
}

fn about_backups() -> [Request; 10] {
    let file = || "x.phoenix-backup".to_owned();
    [
        Request::ListBackups,
        Request::SetBackupFolder {
            folder: "C:/".to_owned(),
        },
        Request::SetBackupCare {
            care: BackupCare::default(),
        },
        Request::MakeBackup { hide_secrets: true },
        Request::PreviewBackup {
            file: file(),
            key_file: None,
        },
        Request::RestoreBackup {
            file: file(),
            key_file: None,
            fingerprint: String::new(),
            hide_secrets: true,
        },
        Request::ExportBackupKey {
            folder: "C:/".to_owned(),
        },
        Request::SetBackupRemote {
            address: Some("https://example.org/ben/yedek.git".to_owned()),
            on: true,
        },
        Request::SendBackup { file: file() },
        Request::ExportChats {
            folder: "C:/".to_owned(),
            style: note_style(),
        },
    ]
}

fn note_style() -> NoteStyle {
    NoteStyle {
        folder: "Phoenix Sohbetleri".to_owned(),
        user: "Sen".to_owned(),
        files: "Değişen dosyalar".to_owned(),
        utc_offset_minutes: 180,
    }
}

async fn export(bench: &Bench, folder: &Path) -> ChatExport {
    let request = Request::ExportChats {
        folder: folder.display().to_string(),
        style: note_style(),
    };
    match bench.ask(request).await {
        ResponseBody::ChatsExported { export } => export,
        other => panic!("unexpected answer: {other:?}"),
    }
}

#[tokio::test]
async fn chats_are_written_out_as_notes_in_a_folder_of_their_own() {
    let dir = place("disa-aktar");
    say(&dir, SESSION, "Merhaba: ilk/sohbet");
    say(&dir, "s-2", "Merhaba: ilk/sohbet");
    say(&dir, "s-3", "Listeden kaldırılan");
    let bench = start(&dir, KEY_BYTES);
    bench
        .ask(Request::RemoveSession {
            session_id: "s-3".to_owned(),
        })
        .await;
    let folder = dir.join("usb");

    let ChatExport::Written {
        folder: made,
        chats,
    } = export(&bench, &folder).await
    else {
        panic!("the chats are written");
    };

    assert_eq!(chats, 2);
    let made = PathBuf::from(made);
    assert_eq!(made.parent(), Some(folder.as_path()));
    let names = names_in(&made);
    assert_eq!(names.len(), 2, "{names:?}");
    assert!(
        names.iter().all(|name| name.contains("Merhaba ilk sohbet")),
        "{names:?}"
    );
    let text = fs::read_to_string(made.join(&names[0])).expect("the note is read");
    assert!(text.starts_with("---\ndate: "), "{text}");
    assert!(text.contains(" · Sen\n\nMerhaba: ilk/sohbet\n"), "{text}");

    // A second time goes beside the first.
    let again = export(&bench, &folder).await;
    assert!(matches!(&again, ChatExport::Written { folder, .. } if Path::new(folder) != made));
}

#[tokio::test]
async fn chats_are_not_written_where_they_must_not_be() {
    let bench = bench("disa-aktar-olmaz");
    for (folder, problem) in [
        (bench.dir.join("yok"), BackupPlaceProblem::Missing),
        (bench.dir.join("veri"), BackupPlaceProblem::PhoenixData),
        (PathBuf::from("usb"), BackupPlaceProblem::Missing),
    ] {
        assert_eq!(
            export(&bench, &folder).await,
            ChatExport::Refused { problem },
            "{folder:?}"
        );
    }
}

#[tokio::test]
async fn backup_goes_to_a_repository_only_encrypted_and_switched_on() {
    let bench = bench("uzak");
    let set_remote = async |address: &str, on: bool| {
        let request = Request::SetBackupRemote {
            address: Some(address.to_owned()),
            on,
        };
        match bench.ask(request).await {
            ResponseBody::BackupRemote { problem } => problem,
            other => panic!("unexpected answer: {other:?}"),
        }
    };
    let send = async |file: &str| {
        let file = file.to_owned();
        match bench.ask(Request::SendBackup { file }).await {
            ResponseBody::BackupSent {
                sending: BackupSending::Refused { problem },
            } => problem,
            other => panic!("unexpected answer: {other:?}"),
        }
    };
    let file = bench.first_backup().await;
    assert_eq!(send(&file).await, BackupSendProblem::Off);
    assert_eq!(
        set_remote("C:/yedek", true).await,
        Some(BackupRemoteProblem::NotAnAddress)
    );
    assert_eq!(bench.list().await.remote, BackupRemote::default());

    // Nobody listens there.
    let nowhere = "https://127.0.0.1:9/ben/yedek.git";
    assert_eq!(set_remote(nowhere, true).await, None);
    assert_eq!(
        bench.list().await.remote,
        BackupRemote {
            address: Some(nowhere.to_owned()),
            on: true,
            sent_at_ms: None
        }
    );
    assert_eq!(send(&file).await, BackupSendProblem::NotTaken);
    assert_eq!(bench.list().await.remote.sent_at_ms, None);
    assert_eq!(
        send("../veri/phoenix.db").await,
        BackupSendProblem::Gone,
        "only what is on the list"
    );
    let left = names_in(&bench.dir.join("veri"));
    assert!(
        !left.iter().any(|name| name.contains("sending")),
        "{left:?}"
    );

    let care = BackupCare {
        unencrypted: true,
        ..BackupCare::default()
    };
    bench.ask(Request::SetBackupCare { care }).await;
    let plain = bench.another_backup().await;
    assert_eq!(send(&plain).await, BackupSendProblem::Unencrypted);
}

/// The helper's token is readable by the agent's own tools.
#[tokio::test]
async fn an_agents_connection_gets_neither_a_backup_nor_the_key() {
    let bench = bench("rol");
    for request in about_backups() {
        let text = format!("{request:?}");
        let refusal = bench.service.call(Role::Broker, request).await;
        let refusal = refusal.expect_err("the helper is refused");
        assert_eq!(refusal.code, ErrorCode::Forbidden, "{text}");
    }
}

#[tokio::test]
async fn nothing_is_written_until_the_user_picks_a_folder() {
    let bench = bench("kapali");
    let before = names_in(&bench.dir.join("veri"));

    assert_eq!(bench.list().await, BackupListing::default());
    assert_eq!(
        bench.make(false).await,
        BackupWrite::Refused { problem: None }
    );

    assert_eq!(names_in(&bench.dir.join("veri")), before);
    assert_eq!(names_in(&bench.backups_folder()), Vec::<String>::new());
}

#[tokio::test]
async fn folders_with_a_use_of_their_own_are_refused_and_nothing_changes() {
    let bench = bench("yerler");
    let notes = bench.dir.join("notlar");
    let settings = VaultSettings {
        on: true,
        folder: Some(notes.display().to_string()),
        ..VaultSettings::default()
    };
    bench.ask(Request::SetVaultSettings { settings }).await;
    for folder in ["veri/alt", "notlar/alt", "proje/.git/alt"] {
        fs::create_dir_all(bench.dir.join(folder)).expect("the folder is made");
    }

    for (folder, problem) in [
        ("veri", BackupPlaceProblem::PhoenixData),
        ("veri/alt", BackupPlaceProblem::PhoenixData),
        ("usb/../veri", BackupPlaceProblem::PhoenixData),
        ("notlar", BackupPlaceProblem::Vault),
        ("notlar/alt", BackupPlaceProblem::Vault),
        ("proje/.git", BackupPlaceProblem::GitFolder),
        ("proje/.git/alt", BackupPlaceProblem::GitFolder),
        ("yok", BackupPlaceProblem::Missing),
        ("veri/phoenix.db", BackupPlaceProblem::Missing),
    ] {
        let folder = bench.dir.join(folder);
        assert_eq!(bench.choose(&folder).await, Some(problem), "{folder:?}");
        assert_eq!(bench.list().await.folder, None, "{folder:?}");
        let export = bench.export_key(&folder).await;
        assert_eq!(export, BackupKeyExport::Refused { problem });
    }
    assert_eq!(bench.list().await.key_exported_at_ms, None);
    // Where the core happens to run says nothing to the user.
    assert_eq!(
        bench.choose(Path::new(".")).await,
        Some(BackupPlaceProblem::Missing)
    );
    // Beside a repository's own folder is as good a place as any.
    assert_eq!(bench.choose(&bench.dir.join("proje")).await, None);
}

#[cfg(windows)]
#[tokio::test]
async fn a_folder_is_known_however_windows_lets_it_be_written() {
    let bench = bench("yazim");
    let data = bench.dir.join("veri").display().to_string();
    for spelling in [
        bench.dir.join("VERI").display().to_string(),
        data.replace('\\', "/"),
        format!(r"\\?\{data}"),
        format!("{data}."),
    ] {
        assert_eq!(
            bench.choose(Path::new(&spelling)).await,
            Some(BackupPlaceProblem::PhoenixData),
            "{spelling}"
        );
    }
}

#[tokio::test]
async fn a_stick_that_was_taken_out_is_named_and_no_folder_is_made_for_it() {
    let bench = bench("usb");
    let file = bench.first_backup().await;
    let (stick, away) = (bench.dir.join("usb"), bench.dir.join("cepte"));
    fs::rename(&stick, &away).expect("the stick is taken out");

    let listing = bench.list().await;
    assert_eq!(listing.problem, Some(BackupPlaceProblem::Missing));
    assert_eq!(listing.backups, []);
    assert_eq!(
        bench.make(false).await,
        refused(BackupPlaceProblem::Missing)
    );
    assert_eq!(
        bench.open(&file, None).await,
        BackupOpening::Refused {
            problem: BackupProblem::Gone
        }
    );
    assert!(!stick.exists());

    fs::rename(&away, &stick).expect("the stick is back");
    let listing = bench.list().await;
    assert_eq!((listing.problem, listing.backups.len()), (None, 1));
}

#[tokio::test]
async fn a_backup_is_encrypted_whole_and_says_when_and_by_what_it_was_made() {
    let bench = bench("sifreli");

    let file = bench.first_backup().await;

    assert_eq!(names_in(&bench.backups_folder()), [file.as_str()]);
    let path = bench.backups_folder().join(&file);
    let bytes = fs::read(&path).expect("the backup is read");
    assert!(!holds(&bytes, b"Merhaba"));
    assert!(!holds(&bytes, b"SQLite format 3"));
    let reader = StoreReader::open(&path, &key(KEY_BYTES)).expect("the key opens it");
    assert!(reader.is_whole());
    let listing = bench.list().await;
    let [entry] = &listing.backups[..] else {
        panic!("one backup: {listing:?}");
    };
    assert_eq!(entry.state, BackupState::Ready);
    assert_eq!(entry.sessions, Some(1));
    assert_eq!(entry.size_bytes, bytes.len() as u64);
    assert!(!entry.before_restore);
}

/// It would tell whoever has the backup where the key was taken to and when.
#[tokio::test]
async fn where_the_backups_go_and_when_the_key_was_written_is_in_no_backup() {
    let bench = bench("kendi-ayari");
    assert_eq!(bench.choose(&bench.backups_folder()).await, None);
    let limits = AgentLimits::default();
    bench.ask(Request::SetAgentLimits { limits }).await;

    let file = bench.another_backup().await;

    let names = |path: &Path| -> Vec<String> {
        let reader = StoreReader::open(path, &key(KEY_BYTES)).expect("it opens");
        let settings = reader.moment().expect("the settings are read").settings;
        settings.into_iter().map(|(name, _)| name).collect()
    };
    assert_eq!(
        names(&bench.database()),
        ["agent_limits", "backup_settings"]
    );
    assert_eq!(names(&bench.backups_folder().join(file)), ["agent_limits"]);
}

#[tokio::test]
async fn earlier_backups_stay_beside_a_new_one() {
    let bench = bench("yanyana");
    let first = bench.first_backup().await;
    let path = bench.backups_folder().join(&first);
    let bytes = fs::read(&path).expect("the backup is read");

    let second = bench.another_backup().await;
    let third = bench.another_backup().await;

    let listed: Vec<String> = bench
        .list()
        .await
        .backups
        .into_iter()
        .map(|backup| backup.file)
        .collect();
    assert_eq!(listed.len(), 3);
    assert!(listed.contains(&second) && listed.contains(&third));
    assert_eq!(fs::read(&path).expect("it is still there"), bytes);
}

/// Neither what a power cut leaves nor another program's file is a backup.
#[tokio::test]
async fn a_half_written_file_is_no_backup_and_the_next_one_goes_beside_it() {
    let bench = bench("yarim");
    let half = bench.backups_folder().join(".phoenix-0.tmp");
    fs::write(&half, b"yarim").expect("the file is written");

    let file = bench.first_backup().await;

    let listing = bench.list().await;
    assert_eq!(listing.backups.len(), 1);
    assert_eq!(listing.backups[0].file, file);
    assert_eq!(fs::read(&half).expect("it is left alone"), b"yarim");
}

#[tokio::test]
async fn a_backup_that_is_stopped_leaves_the_earlier_ones_and_nothing_else() {
    let bench = with_a_secret("durdu");
    bench.choose(&bench.backups_folder()).await;
    let BackupWrite::Written { file } = bench.make(true).await else {
        panic!("the first is written");
    };
    let path = bench.backups_folder().join(&file);
    let bytes = fs::read(&path).expect("the backup is read");

    let stopped = bench.make(false).await;

    assert!(matches!(stopped, BackupWrite::HoldsSecret { .. }));
    assert_eq!(names_in(&bench.backups_folder()), [file.as_str()]);
    assert_eq!(fs::read(&path).expect("it is still there"), bytes);
}

/// Windows refuses to make a file where a folder of that name is.
#[cfg(windows)]
#[tokio::test]
async fn a_folder_nothing_can_be_written_to_is_named() {
    let bench = bench("yazilmaz");
    let file = bench.first_backup().await;
    fs::create_dir(bench.backups_folder().join(".phoenix-0.tmp")).expect("it is in the way");

    assert_eq!(
        bench.make(false).await,
        refused(BackupPlaceProblem::Unwritable)
    );
    let preview = bench.preview(&file, None).await;
    assert_eq!(
        bench
            .restore_as(&file, None, &preview.fingerprint, false)
            .await,
        BackupRestore::NotKept {
            problem: Some(BackupPlaceProblem::Unwritable)
        }
    );

    let listing = bench.list().await;
    assert!(!listing.restore_waits);
    assert_eq!(listing.backups.len(), 1);
}

/// A store as an older version may have left it: rows no mask went over.
fn old_store(database: &Path, payloads: &[&str], settings: &[(&str, &str)]) {
    fs::write(database, []).expect("the file is made");
    let writer = StoreWriter::begin(database, &key(KEY_BYTES)).expect("it begins");
    for (at, payload) in payloads.iter().enumerate() {
        let event = StoredEvent {
            seq: i64::try_from(at).expect("fits") + 1,
            session_id: SESSION.to_owned(),
            at_ms: 40,
            payload: (*payload).to_owned(),
        };
        writer.add_event(&event).expect("event is written");
    }
    for (name, value) in settings {
        writer.add_setting(name, value).expect("setting is written");
    }
    writer.finish(None).expect("it is finished");
}

fn with_a_secret(name: &str) -> Bench {
    let dir = place(name);
    let title = format!(r#"{{"type":"user_message","text":"parola: {SECRET}"}}"#);
    let masked = format!(r#"{{"type":"user_message","text":"{{\"secret\": {MASK}}}"}}"#);
    let output = format!(
        r#"{{"type":"tool_finished","tool_use_id":"t","is_error":false,"output":"API_KEY={SECRET}"}}"#
    );
    let guidelines = format!(r#"[{{"id":"1","text":"token={SECRET}"}}]"#);
    old_store(
        &dir.join("veri/phoenix.db"),
        &[&title, &masked, &output],
        &[("guidelines", &guidelines)],
    );
    start(&dir, KEY_BYTES)
}

#[tokio::test]
async fn a_secret_in_the_record_stops_the_backup_and_only_its_place_is_told() {
    let bench = with_a_secret("sir");
    bench.choose(&bench.backups_folder()).await;

    let write = bench.make(false).await;

    let BackupWrite::HoldsSecret { secrets } = &write else {
        panic!("it is stopped: {write:?}");
    };
    let event = |event| BackupSecret::Event {
        session_id: SESSION.to_owned(),
        title: format!("parola: {MASK}"),
        event,
        at_ms: 40,
    };
    assert_eq!(
        secrets.places,
        [
            BackupSecret::Setting {
                part: BackupPart::Guidelines
            },
            event(1),
            event(3)
        ],
        "a row that was masked is no finding"
    );
    assert_eq!(secrets.total, 3);
    assert!(!serde_json::to_string(&write).unwrap().contains(SECRET));
    assert_eq!(names_in(&bench.backups_folder()), Vec::<String>::new());
}

#[tokio::test]
async fn the_user_can_have_the_secrets_hidden_in_the_backup_and_the_record_stays() {
    let bench = with_a_secret("gizle");
    bench.choose(&bench.backups_folder()).await;
    let before = fs::read(bench.database()).expect("the store is read");

    let write = bench.make(true).await;

    let BackupWrite::Written { file } = write else {
        panic!("it is written: {write:?}");
    };
    let reader = StoreReader::open(&bench.backups_folder().join(file), &key(KEY_BYTES))
        .expect("the key opens it");
    let moment = reader.moment().expect("it is read");
    let events = reader.events(0, moment.last_seq, 9).expect("they are read");
    let all = format!("{moment:?} {events:?}");
    assert_eq!(events.len(), 3);
    assert!(!all.contains(SECRET), "{all}");
    assert!(all.contains(MASK));
    let ours = StoreReader::open(&bench.database(), &key(KEY_BYTES)).expect("it opens");
    assert!(
        ours.events(0, 1, 1).expect("read")[0]
            .payload
            .contains(SECRET)
    );
    // Only where the backup goes was written since.
    assert_eq!(before.len(), fs::read(bench.database()).unwrap().len());
}

#[tokio::test]
async fn a_restore_shows_what_changes_and_takes_effect_at_the_next_start() {
    let bench = bench("don");
    bench
        .ask(Request::SetPermissionSettings {
            settings: PermissionConfig {
                shell_mode: ShellMode::NeverAsk,
                rules: vec![CommandRuleConfig {
                    pattern: "git push *".to_owned(),
                    decision: RuleDecision::Deny,
                }],
                saved_rules_on: true,
                ..PermissionConfig::default()
            },
        })
        .await;
    let moving = WorkspaceSettings {
        moving_chats_on: true,
        worktree_per_session: true,
        skill_suggestions_on: false,
    };
    bench
        .ask(Request::SetWorkspaceSettings { settings: moving })
        .await;
    let file = bench.first_backup().await;
    // What happens after the backup was made.
    say(&bench.dir, "s-2", "Sonraki sohbet");
    let limits = AgentLimits {
        max_running_turns: 2,
        ..AgentLimits::default()
    };
    bench.ask(Request::SetAgentLimits { limits }).await;

    let preview = bench.preview(&file, None).await;
    assert_eq!(preview.version, env!("CARGO_PKG_VERSION"));
    assert_eq!(
        (
            preview.sessions,
            preview.added_sessions,
            preview.missing_sessions
        ),
        (1, 0, 1)
    );
    let parts: Vec<BackupPart> = preview.changes.iter().map(|change| change.part).collect();
    assert_eq!(
        parts,
        [
            BackupPart::Permissions,
            BackupPart::Workspace,
            BackupPart::AgentLimits
        ]
    );
    assert_eq!(
        (preview.changes[2].before, preview.changes[2].after),
        (Some(2), Some(4))
    );
    assert_eq!(
        preview.closed,
        [
            BackupClosed::ShellCommands,
            BackupClosed::KeepingAnswers,
            BackupClosed::MovingChats
        ]
    );

    let restore = bench.restore(&file, None).await;

    let BackupRestore::Prepared { kept_as } = restore else {
        panic!("it is prepared: {restore:?}");
    };
    // Until then nothing is another way.
    assert_eq!(bench.titles().await.len(), 2);
    assert_eq!(bench.permissions().await.shell_mode, ShellMode::NeverAsk);
    let listing = bench.list().await;
    assert!(listing.restore_waits);
    let before = listing
        .backups
        .iter()
        .find(|backup| backup.before_restore)
        .expect("what was there is backed up first");
    assert_eq!((&before.file, before.sessions), (&kept_as, Some(2)));

    let dir = bench.dir.clone();
    drop(bench);
    let bench = start(&dir, KEY_BYTES);

    assert_eq!(bench.titles().await, ["Merhaba, ilk sohbet"]);
    let permissions = bench.permissions().await;
    assert_eq!(permissions.shell_mode, ShellMode::AskAlways);
    assert!(!permissions.saved_rules_on);
    assert_eq!(permissions.rules.len(), 1);
    let ResponseBody::WorkspaceSettings { settings } =
        bench.ask(Request::GetWorkspaceSettings).await
    else {
        panic!("the settings are read");
    };
    assert!(settings.worktree_per_session && !settings.moving_chats_on);
    let listing = bench.list().await;
    assert!(!listing.restore_waits);
    assert_eq!(listing.backups.len(), 2);
    assert!(
        names_in(&dir.join("veri"))
            .iter()
            .any(|name| name.starts_with("phoenix.db.before-restore-")),
        "the old store itself is still there"
    );
    // And back again, from the backup made before.
    let restore = bench.restore(&kept_as, None).await;
    assert!(matches!(restore, BackupRestore::Prepared { .. }));
    drop(bench);
    assert_eq!(start(&dir, KEY_BYTES).titles().await.len(), 2);
}

/// As the window asks for it.
async fn on_board(bench: &Bench, request: BoardRequest) -> Vec<BoardCard> {
    match bench.ask(Request::Board { request }).await {
        ResponseBody::Board {
            reply: BoardReply::Cards { cards },
        } => cards,
        other => panic!("expected cards, got {other:?}"),
    }
}

#[tokio::test]
async fn the_task_boards_come_back_with_a_backup_and_start_nothing() {
    let bench = bench("pano");
    let folder = bench.dir.join("proje").display().to_string();
    let add = |title: &str| BoardRequest::Add {
        folder: folder.clone(),
        lane: BoardLane::Todo,
        draft: CardDraft {
            title: title.to_owned(),
            details: "ayrıntı".to_owned(),
            label: "belge".to_owned(),
        },
    };
    let id = on_board(&bench, add("Arama kutusu")).await[0].id.clone();
    // As if an agent had been started from it.
    Store::open(&bench.database(), &key(KEY_BYTES))
        .expect("store opens")
        .start_card(&id, SESSION, "phoenix/arama")
        .expect("the card is written");
    let look = || BoardRequest::Cards {
        folder: folder.clone(),
    };
    let kept = on_board(&bench, look()).await;
    let file = bench.first_backup().await;
    on_board(&bench, BoardRequest::Remove { id }).await;
    on_board(&bench, add("Sonraki")).await;
    on_board(&bench, add("Daha sonraki")).await;

    let preview = bench.preview(&file, None).await;
    let change = preview.changes.first().expect("the board changes");
    assert_eq!(
        (change.part, change.before, change.after),
        (BackupPart::TaskBoards, Some(2), Some(1))
    );
    // What the user saw is no longer so once a card is moved.
    let other = on_board(&bench, look()).await[0].id.clone();
    let restore = bench.restore(&file, None).await;
    assert!(matches!(restore, BackupRestore::Prepared { .. }));
    assert_eq!(on_board(&bench, look()).await[0].id, other);

    let dir = bench.dir.clone();
    drop(bench);
    let bench = start(&dir, KEY_BYTES);
    assert_eq!(on_board(&bench, look()).await, kept);
    assert_eq!(kept[0].session_id.as_deref(), Some(SESSION));
    let ResponseBody::Sessions { sessions } = bench.ask(Request::ListSessions).await else {
        panic!("the sessions are read");
    };
    assert!(sessions.iter().all(|session| !session.running));
}

async fn in_room(bench: &Bench, request: RoomRequest) -> RoomView {
    match bench.ask(Request::Room { request }).await {
        ResponseBody::Room {
            reply: RoomReply::Room { room },
        } => room,
        other => panic!("expected the room, got {other:?}"),
    }
}

#[tokio::test]
async fn what_was_written_in_a_room_comes_back_with_a_backup_and_the_room_is_closed() {
    let bench = bench("oda");
    let folder = bench.dir.join("proje").display().to_string();
    let open = RoomRequest::SetOpen {
        folder: folder.clone(),
        open: true,
    };
    in_room(&bench, open).await;
    let post = |text: &str| RoomRequest::Post {
        folder: folder.clone(),
        to: None,
        text: text.to_owned(),
        no_reply: false,
    };
    in_room(&bench, post("Testleri bitirin.")).await;
    let note = RoomRequest::AddNote {
        folder: folder.clone(),
        text: "Test komutu: pytest -q".to_owned(),
    };
    let kept = in_room(&bench, note).await;
    let file = bench.first_backup().await;
    in_room(&bench, post("Bir de belgeyi.")).await;

    let preview = bench.preview(&file, None).await;
    let change = preview.changes.first().expect("the room changes");
    assert_eq!(
        (change.part, change.before, change.after),
        (BackupPart::Rooms, Some(3), Some(2))
    );
    assert!(preview.closed.contains(&BackupClosed::Rooms { count: 1 }));
    let restore = bench.restore(&file, None).await;
    assert!(matches!(restore, BackupRestore::Prepared { .. }));

    let dir = bench.dir.clone();
    drop(bench);
    let bench = start(&dir, KEY_BYTES);
    let room = in_room(&bench, RoomRequest::View { folder }).await;
    assert_eq!((room.messages, room.notes), (kept.messages, kept.notes));
    assert!(!room.open);
}

#[tokio::test]
async fn a_secret_an_older_version_left_on_a_card_stops_the_backup_or_is_hidden() {
    let dir = place("pano-sir");
    let database = dir.join("veri/phoenix.db");
    fs::write(&database, []).expect("the file is made");
    let writer = StoreWriter::begin(&database, &key(KEY_BYTES)).expect("it begins");
    let card = StoredCard {
        project: "C:/kod/odyssey".to_owned(),
        place: 1,
        card: BoardCard {
            id: "k".to_owned(),
            lane: BoardLane::Todo,
            title: "Bağlantı".to_owned(),
            details: format!("parola: {SECRET}"),
            label: String::new(),
            session_id: None,
            worker: None,
            branch: None,
        },
    };
    writer.add_card(&card).expect("the card is written");
    writer.finish(None).expect("it is finished");
    let bench = start(&dir, KEY_BYTES);
    bench.choose(&bench.backups_folder()).await;

    let BackupWrite::HoldsSecret { secrets } = bench.make(false).await else {
        panic!("it is stopped");
    };
    assert_eq!(
        secrets.places,
        [BackupSecret::Setting {
            part: BackupPart::TaskBoards
        }]
    );
    let BackupWrite::Written { file } = bench.make(true).await else {
        panic!("it is written");
    };
    let reader = StoreReader::open(&bench.backups_folder().join(file), &key(KEY_BYTES));
    let cards = reader
        .and_then(|reader| reader.moment())
        .expect("read")
        .cards;
    assert_eq!(cards[0].card.details, format!("parola: {MASK}"));
}

#[tokio::test]
async fn only_what_the_user_saw_is_restored() {
    let bench = bench("gorulen");
    let file = bench.first_backup().await;
    let preview = bench.preview(&file, None).await;
    let limits = AgentLimits {
        max_running_turns: 2,
        ..AgentLimits::default()
    };
    bench.ask(Request::SetAgentLimits { limits }).await;

    let restore = bench
        .restore_as(&file, None, &preview.fingerprint, false)
        .await;

    assert_eq!(restore, BackupRestore::Changed);
    let listing = bench.list().await;
    assert!(!listing.restore_waits);
    assert_eq!(listing.backups.len(), 1);
}

#[tokio::test]
async fn nothing_is_restored_while_an_agent_works() {
    let bench = bench("mesgul");
    let file = bench.first_backup().await;
    bench
        .ask(Request::StartSession {
            cwd: bench.dir.join("proje").display().to_string(),
            prompt: "çalış".to_owned(),
            agent: AgentKind::Claude,
            model: None,
            effort: None,
            definition_id: None,
            routing: None,
            choices: SessionChoices::default(),
        })
        .await;
    let works = async {
        while bench.restore_as(&file, None, "", false).await != BackupRestore::Busy {
            tokio::time::sleep(Duration::from_millis(20)).await;
        }
    };

    tokio::time::timeout(Duration::from_secs(10), works)
        .await
        .expect("the turn holds the restore off");

    assert!(!bench.list().await.restore_waits);
}

/// A restore that cannot keep what is there does nothing at all.
#[tokio::test]
async fn nothing_is_restored_when_the_present_cannot_be_kept() {
    let bench = with_a_secret("tutulamaz");
    bench.choose(&bench.backups_folder()).await;
    let BackupWrite::Written { file } = bench.make(true).await else {
        panic!("it is written");
    };

    let restore = bench.restore(&file, None).await;

    assert!(
        matches!(&restore, BackupRestore::HoldsSecret { secrets } if secrets.total == 3),
        "{restore:?}"
    );
    assert!(!bench.list().await.restore_waits);
    let preview = bench.preview(&file, None).await;
    let hidden = bench
        .restore_as(&file, None, &preview.fingerprint, true)
        .await;
    assert!(matches!(hidden, BackupRestore::Prepared { .. }));
}

#[tokio::test]
async fn a_backup_of_another_make_or_a_broken_one_is_refused_and_says_why() {
    let bench = bench("bozuk");
    let file = bench.first_backup().await;
    for _ in 0..200 {
        say(&bench.dir, SESSION, &"uzun ".repeat(40));
    }
    let long = bench.another_backup().await;
    let folder = bench.backups_folder();
    let bytes = fs::read(folder.join(&long)).expect("the backup is read");

    let mut changed = bytes.clone();
    changed[bytes.len() / 2] ^= 1;
    fs::write(folder.join("degisik.phoenix-backup"), changed).expect("written");
    fs::write(
        folder.join("kesik.phoenix-backup"),
        &bytes[..bytes.len() / 2],
    )
    .expect("written");
    // The store itself, given a backup's name.
    fs::copy(bench.database(), folder.join("depo.phoenix-backup")).expect("copied");
    let make = |name: &str, bytes, version: &str| {
        let path = folder.join(name);
        fs::write(&path, []).expect("the file is made");
        let about = AboutCopy {
            made_at_ms: 1,
            version: version.to_owned(),
            events: 0,
            sessions: 0,
            scanned: true,
        };
        StoreWriter::begin(&path, &key(bytes))
            .and_then(|writer| writer.finish(Some(&about)))
            .expect("it is written");
    };
    make("yeni.phoenix-backup", KEY_BYTES, "99.0.0");
    make("eski.phoenix-backup", KEY_BYTES, "0.0.1");
    make("baska.phoenix-backup", [9; KEY_LEN], "0.1.0");

    for (name, problem) in [
        ("degisik", BackupProblem::Damaged),
        ("kesik", BackupProblem::Damaged),
        ("depo", BackupProblem::Damaged),
        ("yeni", BackupProblem::Newer),
        ("baska", BackupProblem::OtherKey),
        ("yok", BackupProblem::Gone),
        ("../yedek/eski", BackupProblem::Gone),
    ] {
        let name = format!("{name}.phoenix-backup");
        assert_eq!(
            bench.open(&name, None).await,
            BackupOpening::Refused { problem },
            "{name}"
        );
        assert_eq!(
            bench.restore_as(&name, None, "", false).await,
            BackupRestore::Refused { problem },
            "{name}"
        );
    }
    let outside = bench.database().display().to_string();
    assert_eq!(
        bench.open(&outside, None).await,
        BackupOpening::Refused {
            problem: BackupProblem::Gone
        }
    );
    // An older one is only that.
    bench.preview("eski.phoenix-backup", None).await;
    bench.preview(&file, None).await;
    assert!(!bench.list().await.restore_waits);
}

/// Another computer: its own key, its own store, the same stick.
#[tokio::test]
async fn an_exported_key_restores_on_another_computer_under_that_ones_key() {
    let old = bench("eski-pc");
    let file = old.first_backup().await;
    let safe = old.dir.join("kasa");
    let BackupKeyExport::Written { file: key_file } = old.export_key(&safe).await else {
        panic!("the key is written");
    };
    let key_file = safe.join(key_file);
    let new = start(&place("yeni-pc"), [0x11; KEY_LEN]);
    new.choose(&old.backups_folder()).await;

    let entry = &new.list().await.backups[0];
    assert_eq!((entry.state, entry.sessions), (BackupState::OtherKey, None));
    assert!(entry.at_ms > 1_700_000_000_000, "the file has a time");
    let not_a_key = old.dir.join("usb/yedek").join(&file);
    assert_eq!(
        new.open(&file, Some(&not_a_key)).await,
        BackupOpening::Refused {
            problem: BackupProblem::NotAKeyFile
        }
    );
    let restore = new.restore(&file, Some(&key_file)).await;

    assert!(
        matches!(restore, BackupRestore::Prepared { .. }),
        "{restore:?}"
    );
    let dir = new.dir.clone();
    drop(new);
    let new = start(&dir, [0x11; KEY_LEN]);
    assert_eq!(new.titles().await, ["Merhaba, ilk sohbet"]);
}

#[tokio::test]
async fn the_key_is_written_only_when_asked_for_and_never_beside_the_backups() {
    let bench = bench("anahtar");
    let file = bench.first_backup().await;
    fs::create_dir(bench.backups_folder().join("alt")).expect("the folder is made");
    fs::create_dir(bench.dir.join("tasinan")).expect("the folder is made");
    fs::copy(
        bench.backups_folder().join(&file),
        bench.dir.join("tasinan").join(&file),
    )
    .expect("the backup is copied");

    for folder in ["usb/yedek", "usb/yedek/alt", "usb/../usb/yedek", "tasinan"] {
        let export = bench.export_key(&bench.dir.join(folder)).await;
        assert_eq!(
            export,
            BackupKeyExport::Refused {
                problem: BackupPlaceProblem::HoldsBackups
            },
            "{folder}"
        );
    }
    assert_eq!(names_in(&bench.backups_folder()), ["alt", file.as_str()]);
    assert_eq!(bench.list().await.key_exported_at_ms, None);

    let safe = bench.dir.join("kasa");
    let export = bench.export_key(&safe).await;

    let BackupKeyExport::Written { file: written } = export else {
        panic!("it is written: {export:?}");
    };
    assert_eq!(names_in(&safe), [written.as_str()]);
    let text = fs::read_to_string(safe.join(&written)).expect("the file is text");
    let read = DatabaseKey::from_file(&text).expect("it is the key");
    assert_eq!(read.as_bytes(), KEY_BYTES);
    assert!(bench.list().await.key_exported_at_ms.is_some());
    // From here on the two would be together.
    assert_eq!(
        bench.choose(&safe).await,
        Some(BackupPlaceProblem::HoldsKey)
    );
    // A second one replaces nothing.
    assert!(matches!(
        bench.export_key(&safe).await,
        BackupKeyExport::Written { .. }
    ));
    assert_eq!(names_in(&safe).len(), 2);
}

#[tokio::test]
async fn the_key_is_not_written_where_an_agent_works() {
    let bench = bench("ajan");
    let project = bench.dir.join("proje");
    let started = EventKind::SessionStarted {
        agent: AgentKind::Claude,
        agent_session_id: None,
        model: None,
        cli_version: None,
        cwd: project.display().to_string(),
    };
    Store::open(&bench.database(), &key(KEY_BYTES))
        .expect("store opens")
        .append(SESSION, 6, &started)
        .expect("event is written");

    let export = bench.export_key(&project).await;

    assert_eq!(
        export,
        BackupKeyExport::Refused {
            problem: BackupPlaceProblem::Project
        }
    );
    assert_eq!(names_in(&project), [".git"]);
}

/// The key as text, in any form it could be told in.
#[tokio::test]
async fn the_key_is_in_no_answer_no_backup_and_no_package() {
    let bench = bench("sizmaz");
    let file = bench.first_backup().await;
    let safe = bench.dir.join("kasa");
    let hex = "c7".repeat(KEY_LEN);
    let preview = bench.preview(&file, None).await;
    let mut answers = Vec::new();
    for request in [
        Request::ExportBackupKey {
            folder: safe.display().to_string(),
        },
        Request::ExportBackupKey {
            folder: bench.dir.join("yok").display().to_string(),
        },
        Request::ListBackups,
        Request::MakeBackup {
            hide_secrets: false,
        },
        Request::PreviewBackup {
            file: file.clone(),
            key_file: Some(safe.display().to_string()),
        },
        Request::RestoreBackup {
            file,
            key_file: None,
            fingerprint: preview.fingerprint,
            hide_secrets: false,
        },
        Request::AuditSecurity,
        Request::DiagnosticPackage,
        Request::ListSessions,
    ] {
        let answer = bench.service.call(Role::Client, request).await;
        answers.push(match answer {
            Ok(body) => serde_json::to_string(&body).expect("it serialises"),
            Err(refusal) => serde_json::to_string(&refusal).expect("it serialises"),
        });
    }

    for answer in &answers {
        let answer = answer.to_lowercase();
        assert!(!answer.contains(&hex), "{answer}");
        assert!(!answer.contains("199,199"), "{answer}");
    }
    assert_eq!(names_in(&safe).len(), 1, "the key was written meanwhile");
    for name in names_in(&bench.backups_folder()) {
        let backup = fs::read(bench.backups_folder().join(name)).expect("it is read");
        assert!(!holds(&backup, &KEY_BYTES) && !holds(&backup, hex.as_bytes()));
    }
    // What is on record is when, not what or where.
    let saved = Store::open(&bench.database(), &key(KEY_BYTES))
        .and_then(|store| store.setting("backup_settings"))
        .expect("the setting is read")
        .expect("it is there");
    assert!(!saved.contains(&hex) && !saved.contains("kasa"), "{saved}");
}

#[tokio::test]
async fn the_audit_tells_when_the_key_was_written_and_not_where() {
    let bench = bench("denetim");
    let finding = async || match bench.ask(Request::AuditSecurity).await {
        ResponseBody::SecurityAudit { audit } => audit
            .findings
            .into_iter()
            .find(|finding| matches!(finding.check, AuditCheck::BackupKey { .. }))
            .expect("the key is looked at"),
        other => panic!("expected an audit, got {other:?}"),
    };
    let before = finding().await;
    assert_eq!(before.state, AuditState::Passed);
    assert_eq!(
        before.check,
        AuditCheck::BackupKey {
            exported_at_ms: None
        }
    );

    bench.export_key(&bench.dir.join("kasa")).await;

    let after = finding().await;
    assert_eq!(after.state, AuditState::Loosened);
    assert_eq!(
        after.check,
        AuditCheck::BackupKey {
            exported_at_ms: bench.list().await.key_exported_at_ms
        }
    );
    let told = serde_json::to_string(&after).expect("it serialises");
    assert!(!told.contains("kasa"), "{told}");
}

impl Bench {
    async fn set_care(&self, care: BackupCare) {
        let done = self.ask(Request::SetBackupCare { care }).await;
        assert_eq!(done, ResponseBody::Accepted);
    }
}

#[tokio::test]
async fn backup_is_written_with_its_secrets_where_the_user_wants_it() {
    let bench = with_a_secret("sirli");
    bench.choose(&bench.backups_folder()).await;
    assert_eq!(bench.list().await.care, BackupCare::default());
    let care = BackupCare {
        keeps_secrets: true,
        unencrypted: false,
    };
    bench.set_care(care).await;

    let BackupWrite::Written { file } = bench.make(false).await else {
        panic!("nobody looks for one");
    };

    let listing = bench.list().await;
    assert_eq!(listing.care, care);
    assert!(!listing.backups[0].scanned && listing.backups[0].encrypted);
    let bytes = fs::read(bench.backups_folder().join(&file)).expect("it is read");
    assert!(!holds(&bytes, SECRET.as_bytes()), "it is still locked");
    let reader = StoreReader::open(&bench.backups_folder().join(&file), &key(KEY_BYTES));
    let events = reader.expect("it opens").events(0, 9, 9).expect("read");
    assert!(events.iter().any(|event| event.payload.contains(SECRET)));
}

#[tokio::test]
async fn backup_without_encryption_opens_and_is_restored_without_a_key() {
    let bench = bench("sifresiz");
    let care = BackupCare {
        keeps_secrets: false,
        unencrypted: true,
    };
    let told = async || match bench.ask(Request::AuditSecurity).await {
        ResponseBody::SecurityAudit { audit } => audit
            .findings
            .into_iter()
            .find(|finding| matches!(finding.check, AuditCheck::BackupsEncrypted { .. }))
            .map(|finding| finding.state),
        other => panic!("expected the audit, got {other:?}"),
    };
    assert_eq!(told().await, Some(AuditState::Passed));
    bench.set_care(care).await;
    assert_eq!(told().await, Some(AuditState::Loosened));
    let file = bench.first_backup().await;
    let bytes = fs::read(bench.backups_folder().join(&file)).expect("it is read");
    assert!(holds(&bytes, b"Merhaba, ilk sohbet"), "anyone can read it");
    let [listed] = &bench.list().await.backups[..] else {
        panic!("there is one");
    };
    assert_eq!(listed.state, BackupState::Ready);
    assert!(listed.scanned && !listed.encrypted);

    say(&bench.dir, "s-2", "Sonraki sohbet");
    assert_eq!(bench.titles().await.len(), 2);
    assert!(matches!(
        bench.restore(&file, None).await,
        BackupRestore::Prepared { .. }
    ));
    let dir = bench.dir.clone();
    drop(bench);
    let again = start(&dir, KEY_BYTES);

    assert_eq!(again.titles().await, ["Merhaba, ilk sohbet"]);
    let store = fs::read(again.database()).expect("it is read");
    assert!(!holds(&store, b"Merhaba"), "the record is locked as before");
}
