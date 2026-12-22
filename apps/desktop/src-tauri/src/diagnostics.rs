//! Writes the diagnostic package where the user put it, and nowhere else.

use std::fs;
use std::path::PathBuf;

/// Offered in the save dialog; the user may change it.
pub const FILE_NAME: &str = "phoenix-diagnostics.json";
pub const EXTENSION: &str = "json";

/// Writes the package to the place the user picked. Answers whether it was
/// written: without a place the user cancelled.
pub fn save(place: Option<PathBuf>, text: &str) -> Result<bool, String> {
    let Some(place) = place else {
        return Ok(false);
    };
    fs::write(&place, text).map_err(|error| format!("Dosya yazılamadı: {error}"))?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;

    /// A fresh place under the build output.
    fn folder(name: &str) -> PathBuf {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("target/test-data/diagnostics")
            .join(format!("{name}-{}", std::process::id()));
        fs::create_dir_all(&folder).expect("the folder is created");
        folder
    }

    #[test]
    fn package_is_written_where_the_user_put_it() {
        let place = folder("written").join("paket ığüşöç.json");

        assert_eq!(save(Some(place.clone()), "{\"a\": \"ş\"}"), Ok(true));

        assert_eq!(fs::read_to_string(place).unwrap(), "{\"a\": \"ş\"}");
    }

    #[test]
    fn cancelled_dialog_writes_nothing_and_is_no_error() {
        assert_eq!(save(None, "{}"), Ok(false));
    }

    #[test]
    fn place_that_cannot_be_written_is_an_error_with_the_reason() {
        let missing = folder("failed").join("yok").join("paket.json");

        let refusal = save(Some(missing), "{}").expect_err("the folder does not exist");

        assert!(refusal.starts_with("Dosya yazılamadı: "), "{refusal}");
        assert!(refusal.len() > "Dosya yazılamadı: ".len());
    }
}
