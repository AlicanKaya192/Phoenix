//! Values the user gives Phoenix to keep, each under a name of its own in
//! the operating system's credential store.

use crate::error::StoreError;
use crate::key::{KeyVault, OsKeyVault};
use phoenix_protocol::SecretText;

/// The most bytes one value may have. Windows takes no more in one entry.
pub const VALUE_LIMIT: usize = 2560;

/// A place that keeps values by name.
pub trait SecretVault: Send + Sync + 'static {
    fn load(&self, name: &str) -> Result<Option<SecretText>, StoreError>;
    fn save(&self, name: &str, value: &SecretText) -> Result<(), StoreError>;
    /// A name that holds nothing is not an error.
    fn remove(&self, name: &str) -> Result<(), StoreError>;
}

/// The operating system's credential store.
pub struct OsSecretVault {
    service: String,
}

impl OsSecretVault {
    /// Keeps its entries under `service`, apart from any other's.
    pub fn new(service: impl Into<String>) -> Self {
        Self {
            service: service.into(),
        }
    }

    fn entry(&self, name: &str) -> Result<OsKeyVault, StoreError> {
        OsKeyVault::named(&self.service, name)
    }
}

impl SecretVault for OsSecretVault {
    fn load(&self, name: &str) -> Result<Option<SecretText>, StoreError> {
        let Some(stored) = self.entry(name)?.load()? else {
            return Ok(None);
        };
        String::from_utf8(stored.to_vec())
            .map(|value| Some(SecretText(value)))
            .map_err(|_| StoreError::KeyVault("a stored value is not text".to_owned()))
    }

    fn save(&self, name: &str, value: &SecretText) -> Result<(), StoreError> {
        self.entry(name)?.save(value.0.as_bytes())
    }

    fn remove(&self, name: &str) -> Result<(), StoreError> {
        self.entry(name)?.remove()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Writes to the real credential store, under a name used only by tests.
    #[cfg(windows)]
    #[test]
    fn longest_value_is_kept_under_its_own_name_until_it_is_removed() {
        let vault = OsSecretVault::new(format!("phoenix-test-values-{}", std::process::id()));
        let long = SecretText("ğ".repeat(VALUE_LIMIT / 2));

        vault.save("bir", &long).expect("the value is taken");
        let kept = vault.load("bir").expect("the vault is readable");
        let other = vault.load("iki").expect("the vault is readable");
        vault.remove("bir").expect("the entry is removed");
        vault.remove("bir").expect("nothing is left to remove");

        assert_eq!(kept, Some(long));
        assert_eq!(other, None);
        assert_eq!(vault.load("bir").expect("the vault is readable"), None);
    }
}
