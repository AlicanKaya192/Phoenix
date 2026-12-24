//! A conversation with one local model, reported as normalised events.
//!
//! The model only writes text. No request names a tool, and a tool the model
//! asks for all the same is never run: the user is told instead.

use crate::chat::{ChatError, ChatMessage, ReplyStream, Said, Usage, ask, newest, size};
use crate::servers::{Endpoint, FoundModel, look_at};
use phoenix_protocol::{AgentKind, ContextUsage, EventKind, LocalNotice, ModelSpend, TurnTiming};
use std::path::Path;
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::Duration;
use tokio::sync::mpsc;
use tokio::task::JoinHandle;
use tokio::time::Instant;

/// How much of a conversation is sent again with each message, in bytes.
pub const HISTORY_LIMIT: usize = 256 * 1024;
/// The longest reply that is kept, in bytes.
const REPLY_LIMIT: usize = 1024 * 1024;
const OUTPUT_BUFFER: usize = 16;
/// A server at work on another reply answers later than an idle one.
const CHECK_WAIT: Duration = Duration::from_secs(5);
/// The shortest time between two looks at a reply that is being written.
const TYPING_PAUSE: Duration = Duration::from_millis(120);
/// A long reply is shown again only once it has grown by this share, so
/// what is sent for it stays in proportion to its length.
const TYPING_SHARE: usize = 64;
/// At least this often it is said that the model is still at work.
const ALIVE_PAUSE: Duration = Duration::from_secs(5);

/// The longest answer to a single question that is taken, in bytes, and how
/// long one may take in all.
const ANSWER_LIMIT: usize = 16 * 1024;
const ANSWER_WAIT: Duration = Duration::from_secs(120);

/// The whole answer to a single question; `None` when none came in time.
pub async fn answer(endpoint: Endpoint, model: &str, question: &str) -> Option<String> {
    let asking = async {
        let messages = [ChatMessage::user(question)];
        let mut reply = ask(endpoint.port, model, None, &messages).await.ok()?;
        let mut answer = String::new();
        while let Some(said) = reply.next().await.ok()? {
            if let Said::Text(text) = said {
                answer.push_str(&text);
            }
            if answer.len() > ANSWER_LIMIT {
                return None;
            }
        }
        Some(answer)
    };
    tokio::time::timeout(ANSWER_WAIT, asking).await.ok()?
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ChatConfig {
    pub endpoint: Endpoint,
    /// The model by the name [`FoundModel`] gives it.
    pub model: String,
    /// What was said before, oldest first.
    pub history: Vec<ChatMessage>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum ChatOutput {
    Event(EventKind),
    /// All of the reply so far; an event follows once it is complete.
    Typing(String),
}

pub struct ChatSession {
    messages: mpsc::UnboundedSender<String>,
    outputs: mpsc::Receiver<ChatOutput>,
    /// The reply being written, until it is reported.
    partial: Arc<Mutex<String>>,
    worker: JoinHandle<()>,
    paused: bool,
}

impl ChatSession {
    /// Opens the conversation; no server is asked before the first message.
    pub fn start(
        config: ChatConfig,
        session_id: &str,
        cwd: &Path,
        instructions: Option<String>,
    ) -> Self {
        let (messages, waiting) = mpsc::unbounded_channel();
        let (sender, outputs) = mpsc::channel(OUTPUT_BUFFER);
        let started = EventKind::SessionStarted {
            agent: AgentKind::Local,
            // A server keeps no session: the record under this id is all
            // there is to continue.
            agent_session_id: Some(session_id.to_owned()),
            model: Some(config.model.clone()),
            cli_version: None,
            cwd: cwd.display().to_string(),
        };
        // The channel is new and empty, so this cannot fail.
        let _ = sender.try_send(ChatOutput::Event(started));
        let partial = Arc::default();
        let conversation = Conversation {
            config,
            instructions,
            outputs: sender,
            partial: Arc::clone(&partial),
            budget: HISTORY_LIMIT,
        };
        Self {
            messages,
            outputs,
            partial,
            worker: tokio::spawn(conversation.run(waiting)),
            paused: false,
        }
    }

    /// Asks for a reply to `text`; while another is being written, after it.
    pub fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        self.messages
            .send(text.to_owned())
            .map_err(|_| "the conversation has ended".to_owned())
    }

    /// The next output. Safe to drop while it waits. A paused conversation
    /// reads nothing, which soon makes its server wait too.
    pub async fn next_output(&mut self) -> Option<ChatOutput> {
        if self.paused {
            std::future::pending::<()>().await;
        }
        self.outputs.recv().await
    }

    pub fn set_paused(&mut self, paused: bool) {
        self.paused = paused;
    }

    /// Hangs up, which makes the server stop writing.
    pub async fn stop(&mut self) {
        self.worker.abort();
        // Its only failure is the one just asked for.
        let _ = (&mut self.worker).await;
    }

    /// What was said before `stop` and nobody has heard, with the reply that
    /// was cut off.
    pub fn last_words(&mut self) -> Vec<EventKind> {
        let mut words = Vec::new();
        while let Ok(output) = self.outputs.try_recv() {
            if let ChatOutput::Event(event) = output
                && !matches!(
                    event,
                    EventKind::SessionStarted { .. } | EventKind::TurnFinished { .. }
                )
            {
                words.push(event);
            }
        }
        let text = std::mem::take(&mut *lock(&self.partial));
        if !text.is_empty() {
            words.push(EventKind::AssistantText { text });
        }
        words
    }
}

impl Drop for ChatSession {
    fn drop(&mut self) {
        self.worker.abort();
    }
}

/// How a turn ended.
struct Outcome {
    is_error: bool,
    context: Option<ContextUsage>,
}

/// Nobody listens to the conversation any more.
struct Gone;

struct Conversation {
    config: ChatConfig,
    instructions: Option<String>,
    outputs: mpsc::Sender<ChatOutput>,
    partial: Arc<Mutex<String>>,
    /// How many bytes of the conversation the model was seen to take.
    budget: usize,
}

/// What came of reading one reply.
#[derive(Default)]
struct Reply {
    text: String,
    timing: TurnTiming,
    usage: Option<Usage>,
    called_tool: bool,
    hit_limit: bool,
    failure: Option<ChatError>,
}

impl Conversation {
    async fn run(mut self, mut waiting: mpsc::UnboundedReceiver<String>) {
        while let Some(text) = waiting.recv().await {
            let mut next = Some(text);
            let mut outcome = None;
            // What was written meanwhile belongs to the same turn.
            while let Some(text) = next {
                self.config.history.push(ChatMessage::user(text));
                let Ok(ended) = self.turn().await else {
                    return;
                };
                outcome = Some(ended);
                next = waiting.try_recv().ok();
            }
            let Some(Outcome { is_error, context }) = outcome else {
                continue;
            };
            let finished = EventKind::TurnFinished { is_error, context };
            if self.tell(finished).await.is_err() {
                return;
            }
        }
    }

    async fn turn(&mut self) -> Result<Outcome, Gone> {
        const FAILED: Outcome = Outcome {
            is_error: true,
            context: None,
        };
        // Whatever holds the port now is given nothing before it is seen to
        // be the server that offers this model.
        let model = match self.model().await {
            Ok(model) => model,
            Err(notice) => {
                self.notice(notice).await?;
                return Ok(FAILED);
            }
        };
        let reply = match self.ask_until_it_fits(&model.wire_id).await? {
            Ok((stream, asked_at)) => self.read(stream, asked_at).await?,
            Err(failure) => Reply {
                failure: Some(failure),
                ..Reply::default()
            },
        };
        self.report(&model, reply).await
    }

    async fn model(&self) -> Result<FoundModel, LocalNotice> {
        look_at(self.config.endpoint, CHECK_WAIT)
            .await
            .ok_or(LocalNotice::ServerUnreachable)?
            .into_iter()
            .find(|model| model.name == self.config.model)
            .ok_or(LocalNotice::ModelMissing)
    }

    /// Sends the conversation, and less of it each time the server says it
    /// is too long, down to the last message alone.
    async fn ask_until_it_fits(
        &mut self,
        wire_id: &str,
    ) -> Result<Result<(ReplyStream, Instant), ChatError>, Gone> {
        let budget_before = self.budget;
        let port = self.config.endpoint.port;
        let outcome = loop {
            let (messages, shortened) = newest(&self.config.history, self.budget);
            let asked_at = Instant::now();
            let asked = ask(port, wire_id, self.instructions.as_deref(), messages)
                .await
                .map(|stream| (stream, asked_at));
            if matches!(asked, Err(ChatError::ContextFull)) && messages.len() > 1 {
                self.budget = size(messages) / 2;
                continue;
            }
            break (asked, shortened);
        };
        let (asked, shortened) = outcome;
        if asked.is_err() {
            // The last message alone was too long; a shorter one may still
            // go with what was said before.
            self.budget = budget_before;
        } else if shortened {
            self.notice(LocalNotice::HistoryShortened).await?;
        }
        Ok(asked)
    }

    async fn read(&mut self, mut stream: ReplyStream, asked_at: Instant) -> Result<Reply, Gone> {
        let mut reply = Reply::default();
        let mut typing = Typing::default();
        loop {
            match stream.next().await {
                Ok(None) => break,
                Err(failure) => {
                    reply.failure = Some(failure);
                    break;
                }
                Ok(Some(Said::Usage(usage))) => reply.usage = Some(usage),
                Ok(Some(Said::ToolCall)) => reply.called_tool = true,
                Ok(Some(Said::Finished { length_limit })) => reply.hit_limit = length_limit,
                Ok(Some(Said::Thinking)) => {}
                Ok(Some(Said::Text(text))) => {
                    reply
                        .timing
                        .first_token_ms
                        .get_or_insert_with(|| elapsed_ms(asked_at));
                    reply.text.push_str(&text);
                    lock(&self.partial).push_str(&text);
                }
            }
            if reply.text.len() > REPLY_LIMIT {
                reply.hit_limit = true;
                break;
            }
            if typing.is_due(reply.text.len()) {
                self.send(ChatOutput::Typing(reply.text.clone())).await?;
            }
        }
        reply.timing.model_ms = Some(elapsed_ms(asked_at));
        Ok(reply)
    }

    /// Reports the reply and what is to be known about it.
    async fn report(&mut self, model: &FoundModel, reply: Reply) -> Result<Outcome, Gone> {
        let is_empty = reply.text.trim().is_empty();
        if !is_empty {
            let text = reply.text;
            self.config
                .history
                .push(ChatMessage::assistant(text.clone()));
            self.tell(EventKind::AssistantText { text }).await?;
        }
        // Nothing waits between the report and this, so a reply is never
        // both reported and left over.
        lock(&self.partial).clear();
        if reply.called_tool {
            self.notice(LocalNotice::ToolCallIgnored).await?;
        }
        if reply.hit_limit {
            self.notice(LocalNotice::LengthLimit).await?;
        }
        let failure = match reply.failure {
            Some(ChatError::Unreachable) => Some(LocalNotice::ServerUnreachable),
            Some(ChatError::ContextFull) => Some(LocalNotice::ContextFull),
            Some(ChatError::Refused) => Some(LocalNotice::Refused),
            Some(ChatError::CutShort) => Some(LocalNotice::CutShort),
            Some(ChatError::Unreadable) => Some(LocalNotice::Unreadable),
            None if is_empty && !reply.called_tool => Some(LocalNotice::Empty),
            None => None,
        };
        if let Some(notice) = failure {
            self.notice(notice).await?;
        }
        if let Some(usage) = reply.usage {
            self.tell(spent(&model.name, usage, reply.timing)).await?;
        }
        Ok(Outcome {
            is_error: failure.is_some(),
            context: context(reply.usage, model.context_tokens),
        })
    }

    async fn notice(&self, notice: LocalNotice) -> Result<(), Gone> {
        self.tell(EventKind::LocalReplyNotice { notice }).await
    }

    async fn tell(&self, event: EventKind) -> Result<(), Gone> {
        self.send(ChatOutput::Event(event)).await
    }

    async fn send(&self, output: ChatOutput) -> Result<(), Gone> {
        self.outputs.send(output).await.map_err(|_| Gone)
    }
}

/// When the reply being written was last shown, and how much of it.
#[derive(Default)]
struct Typing {
    shown_at: Option<Instant>,
    shown: usize,
}

impl Typing {
    fn is_due(&mut self, length: usize) -> bool {
        let due = self.shown_at.is_none_or(|at| {
            let grown = length - self.shown;
            let since = at.elapsed();
            since >= ALIVE_PAUSE
                || (since >= TYPING_PAUSE && grown > 0 && grown >= length / TYPING_SHARE)
        });
        if due {
            self.shown_at = Some(Instant::now());
            self.shown = length;
        }
        due
    }
}

/// What the server counted. A local model has no price, so none is named.
fn spent(model: &str, usage: Usage, timing: TurnTiming) -> EventKind {
    EventKind::TokensSpent {
        models: vec![ModelSpend {
            model: model.to_owned(),
            input_tokens: usage.prompt - usage.cached,
            cache_read_tokens: usage.cached,
            cache_write_tokens: 0,
            output_tokens: usage.reply,
            cost_micro_usd: None,
        }],
        timing,
    }
}

/// Phoenix asks the server itself, so what it sees on its clock is the time taken.
fn elapsed_ms(since: Instant) -> u64 {
    u64::try_from(since.elapsed().as_millis()).unwrap_or(u64::MAX)
}

/// `None` unless the server told both how much was used and how much fits.
fn context(usage: Option<Usage>, window: Option<u64>) -> Option<ContextUsage> {
    let usage = usage?;
    Some(ContextUsage {
        used_tokens: usage.prompt + usage.reply,
        window_tokens: window?,
    })
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}
