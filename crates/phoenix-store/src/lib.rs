//! The append-only event log, its encryption key and the diagnostic journal.
//!
//! Everything written through this crate passes the secret mask first.

mod cards;
mod error;
mod journal;
mod key;
mod mask;
mod memory;
mod room;
mod schema;
mod search;
mod secret_vault;
mod store;
#[cfg(test)]
mod test_support;
mod whole;

pub use cards::StoredCard;
pub use error::StoreError;
pub use journal::Journal;
pub use key::{DatabaseKey, KEY_LEN, KeyVault, OsKeyVault, load_or_create_key};
pub use mask::{MASK, first_secret, holds_secret, json_holds_secret, mask_json, mask_secrets};
pub use memory::{StoredMemory, StoredMemoryLine};
pub use room::{StoredRoomMessage, StoredRoomNote};
pub use search::SearchWords;
pub use secret_vault::{OsSecretVault, SecretVault, VALUE_LIMIT};
pub use store::{Store, StoredMessage};
pub use whole::{AboutCopy, Moment, StoreReader, StoreWriter, StoredEvent};
