//! The database key and where it is kept.

use crate::error::StoreError;
use std::fmt;
use std::io::{self, Write};
use zeroize::Zeroizing;

pub const KEY_LEN: usize = 32;
/// Part of the file, so it is the same in every language.
const KEY_FILE_TITLE: &str = "Phoenix backup key 1";

const VAULT_SERVICE: &str = "Phoenix";
const VAULT_ACCOUNT: &str = "event-store-key";

/// The raw key of the encrypted event store. Wiped from memory on drop.
pub struct DatabaseKey(Zeroizing<[u8; KEY_LEN]>);

impl DatabaseKey {
    pub fn generate() -> Result<Self, StoreError> {
        let mut bytes = Zeroizing::new([0u8; KEY_LEN]);
        getrandom::fill(bytes.as_mut_slice())
            .map_err(|error| StoreError::Random(error.to_string()))?;
        Ok(Self(bytes))
    }

    pub fn from_bytes(bytes: &[u8]) -> Result<Self, StoreError> {
        let array: [u8; KEY_LEN] = bytes.try_into().map_err(|_| StoreError::KeyLength {
            found: bytes.len(),
            expected: KEY_LEN,
        })?;
        Ok(Self(Zeroizing::new(array)))
    }

    pub fn as_bytes(&self) -> &[u8] {
        self.0.as_slice()
    }

    /// Writes the key as a file the user keeps, below a line that says what
    /// it is. Nothing but the file ever gets it.
    pub fn write_file(&self, file: &mut impl Write) -> io::Result<()> {
        writeln!(file, "{KEY_FILE_TITLE}")?;
        file.write_all(self.to_hex().as_bytes())?;
        writeln!(file)
    }

    /// Reads such a file. What else it may hold is in no error.
    pub fn from_file(text: &str) -> Result<Self, StoreError> {
        let mut lines = text.trim_start_matches('\u{feff}').lines().map(str::trim);
        let (title, hex) = (lines.next(), lines.next().unwrap_or_default());
        if title != Some(KEY_FILE_TITLE) || hex.len() != KEY_LEN * 2 {
            return Err(StoreError::NoKey);
        }
        let mut bytes = Zeroizing::new([0u8; KEY_LEN]);
        for (byte, pair) in bytes.iter_mut().zip(hex.as_bytes().chunks(2)) {
            let digit = |at: usize| char::from(pair[at]).to_digit(16);
            let (high, low) = digit(0).zip(digit(1)).ok_or(StoreError::NoKey)?;
            *byte = u8::try_from(high * 16 + low).map_err(|_| StoreError::NoKey)?;
        }
        Ok(Self(bytes))
    }

    fn to_hex(&self) -> Zeroizing<String> {
        let mut hex = Zeroizing::new(String::with_capacity(KEY_LEN * 2));
        for byte in self.as_bytes() {
            hex.push_str(&format!("{byte:02x}"));
        }
        hex
    }

    /// The key as SQLCipher's raw-key literal, which skips key derivation.
    pub(crate) fn to_sqlcipher_literal(&self) -> Zeroizing<String> {
        let mut literal = Zeroizing::new(String::with_capacity(KEY_LEN * 2 + 3));
        literal.push_str("x'");
        literal.push_str(&self.to_hex());
        literal.push('\'');
        literal
    }
}

impl fmt::Debug for DatabaseKey {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("DatabaseKey(hidden)")
    }
}

/// A place that keeps one secret for this installation.
pub trait KeyVault {
    fn load(&self) -> Result<Option<Zeroizing<Vec<u8>>>, StoreError>;
    fn save(&self, key: &[u8]) -> Result<(), StoreError>;
}

/// Returns the key kept in `vault`, creating and saving one on first use.
///
/// A stored value of the wrong length is an error and is left untouched:
/// replacing it would make an existing database unreadable for good.
pub fn load_or_create_key(vault: &dyn KeyVault) -> Result<DatabaseKey, StoreError> {
    if let Some(stored) = vault.load()? {
        return DatabaseKey::from_bytes(&stored);
    }
    let key = DatabaseKey::generate()?;
    vault.save(key.as_bytes())?;
    Ok(key)
}

/// The operating system's credential store.
pub struct OsKeyVault {
    entry: keyring::Entry,
}

impl OsKeyVault {
    /// The vault entry the installed application uses.
    pub fn for_application() -> Result<Self, StoreError> {
        Self::named(VAULT_SERVICE, VAULT_ACCOUNT)
    }

    pub fn named(service: &str, account: &str) -> Result<Self, StoreError> {
        let entry = keyring::Entry::new(service, account).map_err(vault_error)?;
        Ok(Self { entry })
    }

    /// Removes the entry; a missing entry is not an error.
    pub fn remove(&self) -> Result<(), StoreError> {
        match self.entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(error) => Err(vault_error(error)),
        }
    }
}

impl KeyVault for OsKeyVault {
    fn load(&self) -> Result<Option<Zeroizing<Vec<u8>>>, StoreError> {
        match self.entry.get_secret() {
            Ok(secret) => Ok(Some(Zeroizing::new(secret))),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(error) => Err(vault_error(error)),
        }
    }

    fn save(&self, key: &[u8]) -> Result<(), StoreError> {
        self.entry.set_secret(key).map_err(vault_error)
    }
}

fn vault_error(error: keyring::Error) -> StoreError {
    StoreError::KeyVault(error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;

    #[derive(Default)]
    struct MemoryVault(RefCell<Option<Vec<u8>>>);

    impl KeyVault for MemoryVault {
        fn load(&self) -> Result<Option<Zeroizing<Vec<u8>>>, StoreError> {
            Ok(self.0.borrow().clone().map(Zeroizing::new))
        }

        fn save(&self, key: &[u8]) -> Result<(), StoreError> {
            *self.0.borrow_mut() = Some(key.to_vec());
            Ok(())
        }
    }

    #[test]
    fn first_use_creates_a_key_and_later_uses_return_the_same_one() {
        let vault = MemoryVault::default();

        let first = load_or_create_key(&vault).expect("key is created");
        let second = load_or_create_key(&vault).expect("key is loaded");

        assert_eq!(first.as_bytes().len(), KEY_LEN);
        assert_eq!(first.as_bytes(), second.as_bytes());
        assert_ne!(first.as_bytes(), [0u8; KEY_LEN]);
    }

    #[test]
    fn stored_value_of_the_wrong_length_is_rejected_and_kept() {
        let vault = MemoryVault(RefCell::new(Some(vec![7; 5])));

        let outcome = load_or_create_key(&vault);

        assert!(matches!(
            outcome,
            Err(StoreError::KeyLength {
                found: 5,
                expected: KEY_LEN
            })
        ));
        assert_eq!(*vault.0.borrow(), Some(vec![7; 5]));
    }

    #[test]
    fn debug_output_does_not_show_key_bytes() {
        let key = DatabaseKey::from_bytes(&[0xAB; KEY_LEN]).expect("valid length");
        assert_eq!(format!("{key:?}"), "DatabaseKey(hidden)");
    }

    #[test]
    fn key_comes_back_from_its_file_however_the_lines_end() {
        let bytes: Vec<u8> = (0..32).map(|number| number * 8 + 3).collect();
        let key = DatabaseKey::from_bytes(&bytes).expect("valid length");
        let mut file = Vec::new();
        key.write_file(&mut file).expect("it is written");
        let text = String::from_utf8(file).expect("the file is text");

        for text in [text.clone(), text.replace('\n', "\r\n")] {
            let read = DatabaseKey::from_file(&text).expect("it is read");
            assert_eq!(read.as_bytes(), bytes);
        }
    }

    #[test]
    fn any_other_file_holds_no_key_and_the_error_says_nothing_of_it() {
        let hex = "0f".repeat(KEY_LEN);
        for text in [
            String::new(),
            hex.clone(),
            format!("Phoenix backup key 2\n{hex}"),
            format!("{KEY_FILE_TITLE}\n{}", &hex[2..]),
            format!("{KEY_FILE_TITLE}\n{}zz", &hex[2..]),
            format!("{KEY_FILE_TITLE}\n{}ğ", &hex[2..]),
        ] {
            let error = DatabaseKey::from_file(&text).expect_err("it is refused");
            assert_eq!(
                error.to_string(),
                "the file holds no key of an event store",
                "{text}"
            );
        }
    }

    #[test]
    fn sqlcipher_literal_is_the_hex_form_of_the_key() {
        let key = DatabaseKey::from_bytes(&[0x0F; KEY_LEN]).expect("valid length");
        assert_eq!(
            *key.to_sqlcipher_literal(),
            format!("x'{}'", "0f".repeat(KEY_LEN))
        );
    }

    /// Writes to the real credential store, under a name used only by tests.
    #[cfg(windows)]
    #[test]
    fn operating_system_vault_keeps_the_key_between_loads() {
        let account = format!("phoenix-test-{}", std::process::id());
        let vault = OsKeyVault::named("phoenix-test", &account).expect("entry opens");
        vault.remove().expect("no leftover entry");

        let created = load_or_create_key(&vault).expect("key is created");
        let loaded = load_or_create_key(&vault).expect("key is loaded");
        vault.remove().expect("test entry is removed");

        assert_eq!(created.as_bytes(), loaded.as_bytes());
        assert!(vault.load().expect("vault is readable").is_none());
    }
}
