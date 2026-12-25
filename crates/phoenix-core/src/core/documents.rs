//! The documents of the sessions: how their agents and the user change them.

use super::{Core, CoreError, Shared};
use crate::agent::AgentLauncher;
use crate::documents::{Document, DocumentAnswer, Draft, latest};
use crate::session::lock;
use phoenix_protocol::{DocumentAuthor, DocumentTool, LONGEST_DOCUMENT};
use serde_json::Value;

impl Shared {
    pub(crate) fn use_document(
        &self,
        session_id: &str,
        tool: DocumentTool,
        input: &Value,
    ) -> DocumentAnswer {
        // One change at a time: each is made from the version before it.
        let _one = lock(&self.documents);
        let Ok(record) = self.recorder.events_after(session_id, 0) else {
            return DocumentAnswer::refused("Phoenix could not read the documents.");
        };
        let documents = latest(&record);
        let asked = input["document"].as_str().map(str::trim);
        let asked = asked.filter(|id| !id.is_empty());
        let known = asked.and_then(|id| documents.iter().find(|it| it.id == id));
        if asked.is_some() && known.is_none() {
            return DocumentAnswer::refused("Refused: this chat has no document with this id.");
        }
        match (tool, known) {
            (DocumentTool::Read, Some(document)) => DocumentAnswer::done(document.shown()),
            (DocumentTool::Read, None) if documents.is_empty() => {
                DocumentAnswer::done("This chat has no documents.")
            }
            (DocumentTool::Read, None) => {
                let named: Vec<String> = documents.iter().map(Document::named).collect();
                DocumentAnswer::done(named.join("\n"))
            }
            (DocumentTool::Write, known) => self.write_document(session_id, known, input),
        }
    }

    fn write_document(
        &self,
        session_id: &str,
        known: Option<&Document>,
        input: &Value,
    ) -> DocumentAnswer {
        let draft = match Draft::from_input(input) {
            Ok(draft) => draft,
            Err(reason) => return DocumentAnswer::refused(reason),
        };
        if let Some(before) = known.filter(|it| !it.is_seen_at(input["version"].as_u64())) {
            return DocumentAnswer::refused(format!(
                "Refused: the document has changed since the version you know. Make your change \
                 in this one and keep what the user changed. {}",
                before.shown()
            ));
        }
        let document = Document::drafted(draft, known);
        let named = document.named();
        match self.recorder.record(session_id, &document.written()) {
            Ok(_) => DocumentAnswer::done(format!("The user sees it now: {named}.")),
            Err(_) => DocumentAnswer::refused("Phoenix could not keep the document."),
        }
    }
}

impl<L: AgentLauncher> Core<L> {
    /// Serves one of the document tools for the session `key` stands for.
    pub fn use_document(&self, key: &str, tool: DocumentTool, input: &Value) -> DocumentAnswer {
        match self.shared.plans.session_of(key) {
            Some(session_id) => self.shared.use_document(&session_id, tool, input),
            None => DocumentAnswer::refused("Refused: no such running session."),
        }
    }

    /// Keeps what the user made of a document by hand.
    pub fn edit_document(
        &self,
        session_id: &str,
        document_id: &str,
        version: u32,
        text: String,
    ) -> Result<(), CoreError> {
        let _one = lock(&self.shared.documents);
        let record = self.recorder.events_after(session_id, 0)?;
        let before = latest(&record)
            .into_iter()
            .find(|it| it.id == document_id)
            .ok_or(CoreError::InvalidDocument)?;
        if before.version != version {
            return Err(CoreError::ConversationChanged);
        }
        if text.trim().is_empty() || text.chars().count() > LONGEST_DOCUMENT {
            return Err(CoreError::InvalidDocument);
        }
        if text == before.text {
            return Ok(());
        }
        let edited = Document {
            version: version + 1,
            text,
            by: DocumentAuthor::User,
            ..before
        };
        self.recorder.record(session_id, &edited.written())?;
        Ok(())
    }
}
