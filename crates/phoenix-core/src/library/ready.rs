//! The skills that come with Phoenix. They are only texts in the program
//! until the user adds one, or until a program that one is about is found on
//! the computer.

use super::own::SkillFiles;
use super::scan::SKILL_FILE;

pub(super) struct Ready {
    pub(super) name: &'static str,
    /// By name; the skill itself comes first.
    texts: &'static [(&'static str, &'static str)],
}

impl Ready {
    pub(super) fn files(&self) -> SkillFiles {
        self.texts
            .iter()
            .map(|(name, text)| (name.into(), text.replace("\r\n", "\n").into_bytes()))
            .collect()
    }
}

const LIVE: (&str, &str) = ("live.py", include_str!("ready/live.py"));

/// In the order they are shown.
pub(super) const READY: &[Ready] = &[
    Ready {
        name: "clean-code",
        texts: &[(SKILL_FILE, include_str!("ready/clean-code.md"))],
    },
    Ready {
        name: "tests-first",
        texts: &[(SKILL_FILE, include_str!("ready/tests-first.md"))],
    },
    Ready {
        name: "find-the-cause",
        texts: &[(SKILL_FILE, include_str!("ready/find-the-cause.md"))],
    },
    Ready {
        name: "review-a-change",
        texts: &[(SKILL_FILE, include_str!("ready/review-a-change.md"))],
    },
    Ready {
        name: "plan-first",
        texts: &[(SKILL_FILE, include_str!("ready/plan-first.md"))],
    },
    Ready {
        name: "release-notes",
        texts: &[(SKILL_FILE, include_str!("ready/release-notes.md"))],
    },
    Ready {
        name: "blender",
        texts: &[(SKILL_FILE, include_str!("ready/blender.md")), LIVE],
    },
    Ready {
        name: "unity",
        texts: &[
            (SKILL_FILE, include_str!("ready/unity.md")),
            ("PhoenixLive.cs", include_str!("ready/PhoenixLive.cs")),
        ],
    },
    Ready {
        name: "unreal",
        texts: &[(SKILL_FILE, include_str!("ready/unreal.md")), LIVE],
    },
];
