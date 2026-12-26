use std::io;
use std::path::PathBuf;

#[derive(Debug, thiserror::Error)]
pub enum StoreError {
    #[error("the event store cannot be opened with this key")]
    WrongKey,
    #[error(
        "the event store was written by a newer Phoenix (schema {found}, supported {supported})"
    )]
    SchemaTooNew { found: u32, supported: u32 },
    #[error(
        "upgrading the event store to schema {target} failed, the previous file was restored: {cause}"
    )]
    MigrationRolledBack {
        target: u32,
        #[source]
        cause: rusqlite::Error,
    },
    #[error("database error: {0}")]
    Database(#[from] rusqlite::Error),
    #[error("cannot access {path}: {source}")]
    File {
        path: PathBuf,
        #[source]
        source: io::Error,
    },
    #[error("event cannot be encoded: {0}")]
    Encoding(#[from] serde_json::Error),
    #[error("an event of unknown type cannot be written")]
    UnknownEvent,
    #[error("the file is no event store, or an unfinished one")]
    NoStore,
    /// Saving over it would lose what is there.
    #[error("the setting {0} could not be read when Phoenix began")]
    UnreadSetting(String),
    #[error("the file holds no key of an event store")]
    NoKey,
    #[error("the stored key has {found} bytes, expected {expected}")]
    KeyLength { found: usize, expected: usize },
    #[error("no random bytes available for a new key: {0}")]
    Random(String),
    #[error("key vault error: {0}")]
    KeyVault(String),
}

impl StoreError {
    pub(crate) fn file(path: &std::path::Path, source: io::Error) -> Self {
        Self::File {
            path: path.to_owned(),
            source,
        }
    }
}
