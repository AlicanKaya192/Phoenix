//! The append-only event log, its encryption key and the diagnostic journal.
//!
//! Everything written through this crate passes the secret mask first.

mod error;
mod journal;
mod key;
mod mask;
mod schema;
mod search;
mod store;
#[cfg(test)]
mod test_support;

pub use error::StoreError;
pub use journal::Journal;
pub use key::{DatabaseKey, KEY_LEN, KeyVault, OsKeyVault, load_or_create_key};
pub use mask::{MASK, first_secret, mask_json, mask_secrets};
pub use search::SearchWords;
pub use store::Store;
