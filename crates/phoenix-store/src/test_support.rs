use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU32, Ordering};

static NEXT_DIR: AtomicU32 = AtomicU32::new(0);

/// A fresh directory under the build output. The name carries a space and
/// non-ASCII letters on purpose: paths like this must work.
pub(crate) fn test_dir(name: &str) -> PathBuf {
    let unique = NEXT_DIR.fetch_add(1, Ordering::Relaxed);
    let dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../target/test-data/phoenix-store")
        .join(format!("{name}-{}-{unique} ığüşöç", std::process::id()));
    fs::create_dir_all(&dir).expect("test directory is created");
    dir
}
