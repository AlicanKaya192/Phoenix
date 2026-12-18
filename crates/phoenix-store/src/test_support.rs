use std::path::PathBuf;

const ROOT: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../../target/test-data/phoenix-store"
);

/// A fresh directory under the build output.
pub(crate) fn test_dir(name: &str) -> PathBuf {
    phoenix_testkit::fresh_dir(ROOT, name)
}
