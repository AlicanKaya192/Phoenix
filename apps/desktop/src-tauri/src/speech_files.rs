//! The models that hear and speak. One of Phoenix's installers brings them;
//! else it fetches them once the user wants them: from one place, each file by
//! the hash it has to have. `tools/voices.mjs` reads the lists below.

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fs::{self, File};
use std::io;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Mutex, MutexGuard, OnceLock, PoisonError};
use std::thread;
use std::time::Duration;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager};

const HEARING: &str = "https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/";
/// The same model as `LARGE`, whole, in the form the graphics card takes.
const HEARING_ON_CARD: &str = "https://huggingface.co/onnx-community/whisper-large-v3-turbo/resolve/360ebcde2559d60bb474678be3c1de9ef347d01a/";
const SPEAKING: &str = "https://huggingface.co/Supertone/supertonic-3/resolve/3cadd1ee6394adea1bd021217a0e650ede09a323/";
/// The woman's voice where she speaks Turkish.
const SPEAKING_TURKISH: &str = "https://huggingface.co/ozcancelik/ema-lightning-onnx/resolve/13c431db0356b2f7fafb1247cd823ec0d777c820/";
/// Chinese has a voice of its own, which is fetched only where it is spoken.
const SPEAKING_CHINESE: &str = "https://huggingface.co/csukuangfj/vits-melo-tts-zh_en/resolve/a0d5c6a264c0ef92d70d8661d8cc502d79627cd6/";
const FOLDER: &str = "speech";
const LOOK_EVERY: Duration = Duration::from_millis(250);
/// Given up when less than this comes in a second, for so many seconds.
const SLOWEST: [&str; 4] = ["--speed-limit", "1000", "--speed-time", "30"];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Part {
    Hearing,
    /// Hearing on the graphics card. It works without.
    OnCard,
    Speaking,
    Chinese,
}

struct Model {
    /// Where it is, but for its name.
    address: &'static str,
    /// Below that address, and below the folder of its part.
    name: &'static str,
    bytes: u64,
    sha256: &'static str,
}

const fn model(
    address: &'static str,
    name: &'static str,
    bytes: u64,
    sha256: &'static str,
) -> Model {
    Model {
        address,
        name,
        bytes,
        sha256,
    }
}

/// Hears the name, all the time.
const SMALL: Model = model(
    HEARING,
    "ggml-base-q5_1.bin",
    59_707_625,
    "422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898",
);
/// Writes down what is said after it.
const LARGE: Model = model(
    HEARING,
    "ggml-large-v3-turbo-q5_0.bin",
    574_041_195,
    "394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2",
);
/// Does the work of both on the graphics card, in less time and with fewer
/// mistakes. They stay for when the card is taken.
const ON_CARD: &[Model] = &[
    model(
        HEARING_ON_CARD,
        "vocab.json",
        1_036_558,
        "e2aa043ef015641d363d8288e7c241c85e36a5c761fb303598e0710233344387",
    ),
    model(
        HEARING_ON_CARD,
        "onnx/encoder_model_fp16.onnx",
        1_274_342_603,
        "fdadc70836e6b028fd5e580417c312208dad073d2d01e509e2d127c1373399d8",
    ),
    model(
        HEARING_ON_CARD,
        "onnx/decoder_model_fp16.onnx",
        344_003_183,
        "56026785e9d0ae5c93e76c5d5ac9560e0568051ff664fb56c3a9eb32745bd6c5",
    ),
    model(
        HEARING_ON_CARD,
        "onnx/decoder_with_past_model_fp16.onnx",
        317_771_757,
        "e971827af2f12c152491e21594e9eecf5415ad568d6dc0d6fe794713dfbae815",
    ),
];
const SPOKEN: &[Model] = &[
    model(
        SPEAKING,
        "onnx/unicode_indexer.json",
        277_676,
        "9bf7346e43883a81f8645c81224f786d43c5b57f3641f6e7671a7d6c493cb24f",
    ),
    model(
        SPEAKING,
        "onnx/duration_predictor.onnx",
        3_700_147,
        "c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db",
    ),
    model(
        SPEAKING,
        "onnx/text_encoder.onnx",
        36_416_150,
        "c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff",
    ),
    model(
        SPEAKING,
        "onnx/vocoder.onnx",
        101_424_195,
        "085de76dd8e8d5836d6ca66826601f615939218f90e519f70ee8a36ed2a4c4ba",
    ),
    model(
        SPEAKING,
        "onnx/vector_estimator.onnx",
        256_534_781,
        "883ac868ea0275ef0e991524dc64f16b3c0376efd7c320af6b53f5b780d7c61c",
    ),
    model(
        SPEAKING,
        "voice_styles/F1.json",
        292_046,
        "bbdec6ee00231c2c742ad05483df5334cab3b52fda3ba38e6a07059c4563dbc2",
    ),
    model(
        SPEAKING,
        "voice_styles/M4.json",
        291_522,
        "ca8eefad4fcd989c9379032ff3e50738adc547eeb5e221b82593a6d7b3bac303",
    ),
];

const SPOKEN_IN_TURKISH: &[Model] = &[
    model(
        SPEAKING_TURKISH,
        "text.onnx",
        4_806_400,
        "ad5d4885b5d218f63d976a6e562334ea0194aec54847a6c6482d328e784089f0",
    ),
    model(
        SPEAKING_TURKISH,
        "sound.onnx",
        18_120_655,
        "958364217360cecaa92dc5ff2170d19f3c9f6995fd5e61241ea4068971a46a59",
    ),
    model(
        SPEAKING_TURKISH,
        "decoder.onnx",
        12_031_945,
        "396c06a8e5711fd40bfd2c3f4f33851feb2ad07a86485833844e0ae8ff637b17",
    ),
];

const SPOKEN_IN_CHINESE: &[Model] = &[
    model(
        SPEAKING_CHINESE,
        "tokens.txt",
        655,
        "d18664a7e12bd7ea1022ddaf951e534e136815016c5a809d6b64156bffb4369d",
    ),
    model(
        SPEAKING_CHINESE,
        "lexicon.txt",
        6_837_671,
        "7236884b02435ac5d10cf69b4be40a61b45aa676b5300f0e412f185748fee528",
    ),
    model(
        SPEAKING_CHINESE,
        "model.onnx",
        170_429_550,
        "bf30582eb1b012250a35b1a4a80e7dfbcf8485e7bb9de0d95efbbeef0e4ad86d",
    ),
];

/// Whether there is a graphics card worth fetching models for.
pub fn has_card() -> bool {
    #[cfg(windows)]
    {
        static HAS_CARD: OnceLock<bool> = OnceLock::new();
        *HAS_CARD.get_or_init(|| phoenix_onnx::Card::good().is_some())
    }
    #[cfg(not(windows))]
    false
}

impl Part {
    fn folder(self) -> &'static str {
        match self {
            Self::Hearing | Self::OnCard => "hearing",
            Self::Speaking => "speaking",
            // `Voices` looks for it beside the folder of the other models.
            Self::Chinese => "speaking/chinese",
        }
    }

    fn models(self) -> impl Iterator<Item = &'static Model> {
        const HEARD: &[Model] = &[SMALL, LARGE];
        let (models, more) = match self {
            Self::Hearing => (HEARD, [].as_slice()),
            Self::OnCard => (ON_CARD, [].as_slice()),
            Self::Speaking => (SPOKEN, SPOKEN_IN_TURKISH),
            Self::Chinese => (SPOKEN_IN_CHINESE, [].as_slice()),
        };
        models.iter().chain(more)
    }

    fn bytes(self) -> u64 {
        self.models().map(|it| it.bytes).sum()
    }

    /// Whether every file is there. Its hash was looked at when it came.
    fn is_there(self, data_dir: &Path) -> bool {
        let folder = self.place(data_dir);
        self.models()
            .all(|it| length(&folder.join(it.name)) == Some(it.bytes))
    }

    fn place(self, data_dir: &Path) -> PathBuf {
        data_dir.join(FOLDER).join(self.folder())
    }
}

/// What the ear is started with.
#[derive(Debug, PartialEq, Eq)]
pub struct EarModels {
    pub small: PathBuf,
    pub large: PathBuf,
    /// The folder of those for the graphics card.
    pub card: Option<PathBuf>,
}

/// `None` until all are there. Those for the card are named once they are.
pub fn ear_models(data_dir: &Path, has_card: bool) -> Option<EarModels> {
    let folder = Part::Hearing.place(data_dir);
    Part::Hearing.is_there(data_dir).then(|| EarModels {
        small: folder.join(SMALL.name),
        large: folder.join(LARGE.name),
        card: (has_card && Part::OnCard.is_there(data_dir)).then_some(folder),
    })
}

/// The folder of the models that speak, the file of one voice, and for the
/// woman's the folder of those that speak Turkish.
pub fn voice_models(data_dir: &Path, style: &str) -> Option<Vec<PathBuf>> {
    let folder = Part::Speaking.place(data_dir);
    let is_woman = style.starts_with('F');
    let style = format!("voice_styles/{style}.json");
    let is_known = SPOKEN.iter().any(|it| it.name == style);
    (is_known && Part::Speaking.is_there(data_dir)).then(|| {
        let mut models = vec![folder.join("onnx"), folder.join(style)];
        models.extend(is_woman.then_some(folder));
        models
    })
}

fn length(file: &Path) -> Option<u64> {
    fs::metadata(file)
        .ok()
        .filter(fs::Metadata::is_file)
        .map(|it| it.len())
}

/// What the page shows of one part.
#[derive(Debug, Serialize)]
pub struct PartState {
    is_there: bool,
    bytes: u64,
}

#[derive(Debug, Serialize)]
pub struct States {
    hearing: PartState,
    speaking: PartState,
    chinese: PartState,
    /// `None` without a card worth it.
    on_card: Option<PartState>,
}

#[tauri::command]
pub async fn speech_files(app: AppHandle) -> Result<States, String> {
    let data_dir = crate::data_dir(&app)?;
    let state = |part: Part| PartState {
        is_there: part.is_there(&data_dir),
        bytes: part.bytes(),
    };
    Ok(States {
        hearing: state(Part::Hearing),
        speaking: state(Part::Speaking),
        chinese: state(Part::Chinese),
        on_card: has_card().then(|| state(Part::OnCard)),
    })
}

/// How fetching ended.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Fetched {
    Done,
    /// The user did not want it any more.
    Stopped,
    /// Nothing came, or not all of it.
    Unreachable,
    /// What came is not what it should be, and was thrown away.
    Wrong,
    /// It could not be kept: the disk may be full.
    NotKept,
}

/// What is being fetched, so that it can be stopped.
#[derive(Default)]
pub struct Fetching(Mutex<State>);

#[derive(Default)]
struct State {
    is_busy: bool,
    is_stopped: bool,
    program: Option<Child>,
}

impl Fetching {
    fn lock(&self) -> MutexGuard<'_, State> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn stop(&self) {
        let mut state = self.lock();
        state.is_stopped = true;
        if let Some(program) = &mut state.program {
            // It may have ended just now, and then there is nothing to stop.
            let _ = program.kill();
        }
    }
}

/// Fetches what is missing of a part; `tell` hears how many bytes are there.
#[tauri::command]
pub async fn fetch_speech_files(
    app: AppHandle,
    part: Part,
    tell: Channel<u64>,
) -> Result<Fetched, String> {
    let data_dir = crate::data_dir(&app)?;
    {
        let fetching = app.state::<Fetching>();
        let mut state = fetching.lock();
        if state.is_busy {
            return Err("Phoenix is fetching already".to_owned());
        }
        *state = State {
            is_busy: true,
            ..State::default()
        };
    }
    let handle = app.clone();
    let fetched = tauri::async_runtime::spawn_blocking(move || {
        let fetching = handle.state::<Fetching>();
        fetch(part, &data_dir, &fetching, |bytes| {
            let _ = tell.send(bytes);
        })
    })
    .await;
    app.state::<Fetching>().lock().is_busy = false;
    fetched.map_err(|error| error.to_string())
}

#[tauri::command]
pub fn stop_fetching_speech_files(fetching: tauri::State<'_, Fetching>) {
    fetching.stop();
}

fn fetch(part: Part, data_dir: &Path, fetching: &Fetching, tell: impl Fn(u64)) -> Fetched {
    let folder = part.place(data_dir);
    let mut there = 0;
    for model in part.models() {
        let file = folder.join(model.name);
        if length(&file) != Some(model.bytes) {
            let came = fetch_one(model, &file, fetching, |bytes| {
                tell(there + bytes);
            });
            if came != Fetched::Done {
                return came;
            }
        }
        there += model.bytes;
        tell(there);
    }
    Fetched::Done
}

/// Takes its name only once all of it is there and is what it should be.
fn fetch_one(model: &Model, file: &Path, fetching: &Fetching, tell: impl Fn(u64)) -> Fetched {
    let part = file.with_extension("part");
    let kept = file.parent().map_or(Ok(()), fs::create_dir_all);
    if kept.is_err() {
        return Fetched::NotKept;
    }
    // Goes on where it was stopped before.
    let Some(mut curl) = curl() else {
        return Fetched::Unreachable;
    };
    curl.args(["--location", "--proto-redir", "=https", "--fail"])
        .args(SLOWEST)
        .args(["--connect-timeout", "15", "--continue-at", "-"])
        .args(["--max-filesize", &model.bytes.to_string()])
        .arg("--output")
        .arg(&part)
        .args(["--", &format!("{}{}", model.address, model.name)]);
    let is_whole = length(&part) == Some(model.bytes);
    if !is_whole {
        match wait_for(&mut curl, fetching, || tell(length(&part).unwrap_or(0))) {
            Ok(true) => {}
            Ok(false) if fetching.lock().is_stopped => return Fetched::Stopped,
            // Else it would be asked for what lies beyond its end for ever.
            Ok(false) if length(&part) > Some(model.bytes) => {
                let _ = fs::remove_file(&part);
                return Fetched::Wrong;
            }
            Ok(false) | Err(_) => return Fetched::Unreachable,
        }
    }
    match hash(&part) {
        Ok(hash) if hash == model.sha256 => match take_in(&part, file) {
            Ok(()) => Fetched::Done,
            Err(_) => Fetched::NotKept,
        },
        Ok(_) => {
            let _ = fs::remove_file(&part);
            Fetched::Wrong
        }
        Err(_) => Fetched::NotKept,
    }
}

/// Those of the graphics card say they are of the tenth edition of their
/// form, and Windows takes the ninth at most. Nothing in them is newer than
/// that, so they are made to say so; it is the second byte.
fn take_in(part: &Path, file: &Path) -> io::Result<()> {
    const TENTH: [u8; 2] = [8, 10];
    let mut open = File::options().read(true).write(true).open(part)?;
    let mut start = [0; TENTH.len()];
    if io::Read::read_exact(&mut open, &mut start).is_ok() && start == TENTH {
        io::Seek::seek(&mut open, io::SeekFrom::Start(1))?;
        io::Write::write_all(&mut open, &[9])?;
    }
    // Else a computer that loses its power now has the name without the words.
    open.sync_all()?;
    drop(open);
    fs::rename(part, file)
}

/// Throws out what of a part is not what came, so that it is fetched again.
/// Reading all of it takes a while, so this is asked for only once a program
/// could not use it, and once while Phoenix runs: other things keep one from
/// speaking as well, such as a missing loudspeaker.
pub fn throw_out_broken(part: Part, data_dir: &Path) {
    static LOOKED: Mutex<Vec<Part>> = Mutex::new(Vec::new());
    let mut looked = LOOKED.lock().unwrap_or_else(PoisonError::into_inner);
    if !looked.contains(&part) {
        looked.push(part);
        drop(looked);
        let folder = part.place(data_dir);
        for model in part.models() {
            throw_out_if_broken(model, &folder.join(model.name));
        }
    }
}

fn throw_out_if_broken(model: &Model, file: &Path) {
    // One that cannot be read now may be read the next time.
    if hash_as_it_came(model, file).is_ok_and(|hash| hash != model.sha256) {
        // It stays where a program still has it open, and Phoenix as it was.
        let _ = fs::remove_file(file);
    }
}

/// Whether the program ended well.
fn wait_for(program: &mut Command, fetching: &Fetching, look: impl Fn()) -> io::Result<bool> {
    {
        let mut state = fetching.lock();
        if state.is_stopped {
            return Ok(false);
        }
        state.program = Some(program.spawn()?);
    }
    loop {
        thread::sleep(LOOK_EVERY);
        look();
        let mut state = fetching.lock();
        let Some(child) = &mut state.program else {
            return Ok(false);
        };
        if let Some(status) = child.try_wait()? {
            state.program = None;
            return Ok(status.success());
        }
    }
}

fn hash(file: &Path) -> io::Result<String> {
    hash_of(file, |_| ())
}

/// The hash of the file before `take_in` changed its edition.
fn hash_as_it_came(model: &Model, file: &Path) -> io::Result<String> {
    hash_of(file, |start| {
        if model.address == HEARING_ON_CARD && start.starts_with(&[8, 9]) {
            start[1] = 10;
        }
    })
}

/// `undo` is given the first piece of the file before it is counted.
fn hash_of(file: &Path, undo: impl FnOnce(&mut [u8])) -> io::Result<String> {
    let mut hasher = Sha256::new();
    let mut file = File::open(file)?;
    let mut block = vec![0; 1024 * 1024];
    let mut undo = Some(undo);
    loop {
        let read = io::Read::read(&mut file, &mut block)?;
        if read == 0 {
            break;
        }
        if let Some(undo) = undo.take() {
            undo(&mut block[..read]);
        }
        hasher.update(&block[..read]);
    }
    let bytes = hasher.finalize();
    Ok(bytes.iter().map(|byte| format!("{byte:02x}")).collect())
}

/// The system's own, which reads no settings and speaks HTTPS alone.
fn curl() -> Option<Command> {
    let mut command = phoenix_platform::curl()?;
    command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    Some(command)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A folder of its own, below the build's.
    fn folder(name: &str) -> PathBuf {
        let folder = std::env::temp_dir()
            .join("phoenix-speech-files")
            .join(format!("{name}-{}", std::process::id()));
        fs::create_dir_all(&folder).expect("a folder");
        folder
    }

    const NOWHERE: &str = "https://127.0.0.1:1/";
    const WORD: Model = model(
        NOWHERE,
        "word",
        5,
        "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
    );

    #[test]
    fn whole_file_takes_its_name_only_when_it_is_the_right_one() {
        let folder = folder("whole");
        let file = folder.join("word");
        let fetching = Fetching::default();
        let come = || fetch_one(&WORD, &file, &fetching, |_| ());

        fs::write(folder.join("word.part"), "hallo").expect("written");
        assert_eq!(come(), Fetched::Wrong);
        assert!(!file.exists() && !folder.join("word.part").exists());

        fs::write(folder.join("word.part"), "hello").expect("written");
        assert_eq!(come(), Fetched::Done);
        assert_eq!(fs::read(&file).expect("it is there"), b"hello");
    }

    #[test]
    fn model_of_a_newer_edition_is_made_one_windows_takes() {
        let folder = folder("edition");
        let (part, file) = (folder.join("model.part"), folder.join("model"));
        for (came, kept) in [
            (
                b"\x08\x0a\x12rest".as_slice(),
                b"\x08\x09\x12rest".as_slice(),
            ),
            (b"\x08\x08\x12rest", b"\x08\x08\x12rest"),
            (b"{\"a\":1}", b"{\"a\":1}"),
            (b"x", b"x"),
        ] {
            fs::write(&part, came).expect("written");
            take_in(&part, &file).expect("it can be moved");
            assert_eq!(fs::read(&file).expect("it is there"), kept);
        }
    }

    #[test]
    fn file_that_broke_later_is_thrown_out_and_a_whole_one_stays() {
        let folder = folder("broken");
        let file = folder.join("word");
        for (there, stays) in [("hello", true), ("hallo", false)] {
            fs::write(&file, there).expect("written");
            throw_out_if_broken(&WORD, &file);
            assert_eq!(file.exists(), stays, "{there}");
        }
        // Phoenix itself has changed the edition of one for the card.
        let came = model(HEARING_ON_CARD, "model", 6, "");
        fs::write(&file, b"\x08\x0arest").expect("written");
        let hash_before = hash(&file).expect("it is read");
        take_in(&file, &folder.join("model")).expect("it can be moved");
        let after = hash_as_it_came(&came, &folder.join("model"));
        assert_eq!(after.expect("it is read"), hash_before);
    }

    #[test]
    fn nobody_there_leaves_what_came_and_stopping_asks_nobody() {
        let folder = folder("nobody");
        let file = folder.join("word");
        fs::write(folder.join("word.part"), "he").expect("written");
        let fetching = Fetching::default();
        let come = || fetch_one(&WORD, &file, &fetching, |_| ());

        assert_eq!(come(), Fetched::Unreachable);
        assert_eq!(length(&folder.join("word.part")), Some(2));
        fetching.stop();
        assert_eq!(come(), Fetched::Stopped);
        assert!(!file.exists());
    }

    fn pretend(part: Part, data_dir: &Path) {
        for model in part.models() {
            let file = part.place(data_dir).join(model.name);
            fs::create_dir_all(file.parent().expect("a folder")).expect("made");
            File::create(file)
                .and_then(|file| file.set_len(model.bytes))
                .expect("as long as it should be");
        }
    }

    #[test]
    fn models_are_named_once_all_are_there_and_no_other_file_is() {
        let folder = folder("models");
        assert_eq!(ear_models(&folder, false), None);
        for part in [Part::Hearing, Part::Speaking] {
            // Those of the card would take two gigabytes to pretend.
            pretend(part, &folder);
        }

        let models = ear_models(&folder, false).expect("they are there");
        assert!(models.large.ends_with(LARGE.name) && models.card.is_none());
        // It listens without the card until those have come too.
        assert_eq!(ear_models(&folder, true), Some(models));
        let speaking = Part::Speaking.place(&folder);
        let woman = voice_models(&folder, "F1").expect("it is there");
        assert!(woman[1].ends_with("voice_styles/F1.json"));
        assert_eq!(woman.get(2), Some(&speaking), "hers for Turkish");
        let man = voice_models(&folder, "M4").expect("it is there");
        assert_eq!(man.len(), 2, "he has one for every language");
        assert_eq!(voice_models(&folder, "../F1"), None);

        let large = Part::Hearing.place(&folder).join(LARGE.name);
        File::create(large).expect("cut short");
        assert_eq!(ear_models(&folder, false), None);
        fs::remove_dir_all(folder).expect("made by this test");
    }
}
