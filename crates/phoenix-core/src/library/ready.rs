//! The skills that come with Phoenix. They are only texts in the program
//! until the user adds one.

/// By name, in the order they are shown.
pub(super) const READY: &[(&str, &str)] = &[
    ("clean-code", include_str!("ready/clean-code.md")),
    ("tests-first", include_str!("ready/tests-first.md")),
    ("find-the-cause", include_str!("ready/find-the-cause.md")),
    ("review-a-change", include_str!("ready/review-a-change.md")),
    ("plan-first", include_str!("ready/plan-first.md")),
    ("release-notes", include_str!("ready/release-notes.md")),
];
