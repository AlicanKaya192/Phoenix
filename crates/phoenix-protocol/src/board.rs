//! The task board of a project. Only the user changes it: an agent has no
//! tool for it, and Phoenix never says that a card is done.

use crate::event::AgentKind;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Longer than any title that still fits a card.
pub const LONGEST_CARD_TITLE: usize = 200;
pub const LONGEST_CARD_DETAILS: usize = 20_000;
pub const LONGEST_CARD_LABEL: usize = 30;
/// More cards than anyone looks through on one board.
pub const MOST_CARDS: usize = 1_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum BoardLane {
    Todo,
    /// A card gets here when its agent starts, or when the user moves it.
    Running,
    /// Only the user moves a card to this one and the next.
    Review,
    Done,
}

/// What the user writes on a card.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct CardDraft {
    /// One line.
    pub title: String,
    /// What is to be done; may be empty.
    pub details: String,
    /// A word for the user's own overview, such as "docs"; may be empty.
    pub label: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct BoardCard {
    pub id: String,
    pub lane: BoardLane,
    pub title: String,
    pub details: String,
    pub label: String,
    /// The last session that was started from the card, until it is taken
    /// off the list. What it does now, its own events say.
    pub session_id: Option<String>,
    /// The name of the user's agent that session runs as.
    pub worker: Option<String>,
    /// The branch the session was given; stays when the session is gone.
    pub branch: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum BoardRequest {
    /// The cards of the project `folder` is in, or is a worktree of.
    Cards {
        folder: String,
    },
    /// Puts a new card at the end of a lane.
    Add {
        folder: String,
        lane: BoardLane,
        draft: CardDraft,
    },
    Edit {
        id: String,
        draft: CardDraft,
    },
    /// Puts a card before another one of `lane`, or at its end.
    Move {
        id: String,
        lane: BoardLane,
        before: Option<String>,
    },
    /// Takes the card off the board and touches nothing else: its session,
    /// worktree and branch stay.
    Remove {
        id: String,
    },
    /// What starting an agent from the card would mean. Changes nothing.
    PrepareStart {
        id: String,
        agent: AgentKind,
        definition_id: Option<String>,
        /// `None` has Phoenix name the branch after the card.
        branch: Option<String>,
    },
    /// Starts an agent with the card, in a worktree of its own on a new
    /// branch.
    Start {
        id: String,
        agent: AgentKind,
        /// One of the ids `ListModels` gave; the agent's own default without.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        model: Option<String>,
        definition_id: Option<String>,
        branch: String,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum BoardReply {
    /// All of the board as it is now, each lane in its order.
    Cards {
        cards: Vec<BoardCard>,
    },
    StartPlan {
        plan: CardStartPlan,
    },
    Started {
        session_id: String,
        cards: Vec<BoardCard>,
    },
    Refused {
        refusal: BoardRefusal,
    },
}

/// Why nothing was changed or started.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum BoardRefusal {
    /// The card is not on the board any more.
    NoSuchCard,
    NoTitle,
    TooLong,
    TooManyCards,
    /// Its session runs, or is about to.
    AlreadyRunning,
    /// Without a git repository there is no worktree to work in.
    NoRepository,
    /// The repository has no commit a branch could start from.
    NoCommit,
    InvalidBranch,
    /// There is such a branch already, or its name is in the way.
    BranchTaken,
}

/// Where the agent would work and what it could do there.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct CardStartPlan {
    pub branch: String,
    /// What the branch would start from; `None` on a loose commit.
    pub base: Option<String>,
    /// The folder of the new worktree; empty while the branch cannot be.
    pub folder: String,
    /// What is wrong with the branch.
    pub problem: Option<BoardRefusal>,
    pub access: StartAccess,
}

/// What an agent started now may do by itself, worked out from the settings
/// that hold for it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct StartAccess {
    pub commands: CommandAccess,
    pub files: FileAccess,
    /// The user wrote rules that let some commands through.
    pub allow_rules: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum CommandAccess {
    /// It may run none.
    None,
    /// Each one gets a card.
    Asked,
    /// Those on the list of safe ones run without a card.
    SafeUnasked,
    /// Codex itself decides which ones it asks about.
    AgentDecides,
    Unasked,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum FileAccess {
    /// It may change none.
    None,
    Asked,
    /// Free in its worktree; elsewhere each change gets a card.
    WorktreeUnasked,
    /// Codex may write anywhere without a card.
    EverywhereUnasked,
}
