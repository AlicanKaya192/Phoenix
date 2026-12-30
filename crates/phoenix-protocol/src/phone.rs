//! Phoenix on the user's phone. First what the window asks about the phones,
//! then the few things a paired phone may ask the computer for: they have a
//! list of their own, so that nothing new is open to a phone by accident.

use crate::event::{AgentKind, Event};
use crate::phone_use::{PhoneStep, PhoneStepOutcome};
use crate::rpc::{AgentModel, AgentQuota, MovePreview, SessionSummary, TurnSpend, UserDecision};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use ts_rs::TS;

/// Told by a phone first: the two are updated apart from each other.
pub const PHONE_PROTOCOL_VERSION: u32 = 3;
/// The oldest one the computer still speaks.
pub const OLDEST_PHONE_PROTOCOL_VERSION: u32 = 1;
pub const MOST_PHONES: usize = 10;

/// Only the user says which phone gets in; no agent's token takes any of
/// these.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "do", rename_all = "snake_case")]
#[ts(export)]
pub enum PhoneRequest {
    Look,
    Switch {
        on: bool,
    },
    /// A code that lets one phone ask to be paired, once and soon.
    Invite,
    /// Takes the code back, or turns the phone away that has read it.
    CancelInvitation,
    /// The user has compared the codes on both screens, and they are the same.
    CodesMatch,
    SetRights {
        id: String,
        rights: PhoneRights,
    },
    Remove {
        id: String,
    },
    /// Whether the phones see every chat, or only those the user picks.
    ShowAll {
        on: bool,
    },
    Show {
        session_id: String,
        on: bool,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum PhoneReply {
    State {
        state: PhoneState,
    },
    /// Nothing has changed.
    Refused {
        refusal: PhoneRefusal,
    },
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PhoneState {
    pub on: bool,
    /// Whether the line is open; it is not where every port it may take is
    /// another program's.
    pub listens: bool,
    pub shows_all: bool,
    /// The chats the user has picked.
    pub shown: Vec<String>,
    pub phones: Vec<PairedPhone>,
    pub invitation: Option<PhoneInvitation>,
}

/// What a phone may do beside reading.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PhoneRights {
    /// Write in the chats it sees, begin one, and stop an agent.
    pub writes: bool,
    /// Answer the cards of those chats.
    pub answers: bool,
    /// The agents may work on the phone itself, once it is switched on there
    /// too.
    #[serde(default)]
    pub used: bool,
    /// Read the notes of the user's vault.
    #[serde(default)]
    pub reads_vault: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PairedPhone {
    pub id: String,
    pub name: String,
    pub rights: PhoneRights,
    pub connected: bool,
    pub last_seen_at_ms: u64,
    /// The agents could work on it, once the user lets them.
    pub has_hands: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "stage", rename_all = "snake_case")]
#[ts(export)]
pub enum PhoneInvitation {
    /// Nobody has read it yet.
    Shown {
        /// To be typed at a phone that cannot read the picture.
        digits: String,
        /// What the picture says.
        text: String,
        /// The picture: a row of squares each, `1` for a dark one.
        qr: Vec<String>,
        until_ms: u64,
    },
    /// A phone has, and waits until the user has compared the codes.
    Asked {
        name: String,
        code: String,
        until_ms: u64,
        /// The user has said yes at the phone, too.
        confirmed_there: bool,
    },
}

/// Why nothing has changed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum PhoneRefusal {
    LockedByPolicy,
    /// The system's place for keys did not keep the computer's key.
    VaultFailed,
    /// It is off, or has no port.
    NotOpen,
    /// The computer is in no network a phone could reach it in.
    NoNetwork,
    TooManyPhones,
    /// No phone waits any more: it went away, or the code is too old.
    NobodyWaits,
}

/// What a paired phone asks for.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "do", rename_all = "snake_case")]
#[ts(export)]
pub enum PhoneCall {
    /// Has to come first.
    Hello {
        version: u32,
        /// What the phone is called now; the computer's user knows it by that.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        name: Option<String>,
        /// Whether the app it has lets agents work on the phone; most do not.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        hands: Option<bool>,
    },
    Chats,
    /// What was said in a chat after the event the phone has last.
    Record {
        session_id: String,
        after_seq: u64,
    },
    Write {
        session_id: String,
        text: String,
    },
    /// A new chat with `agent`: in the folder of a chat the phone sees, or
    /// without a project.
    Begin {
        agent: AgentKind,
        text: String,
        beside: Option<String>,
        /// One of the ids `Models` gave; the agent's own default without one.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        model: Option<String>,
    },
    Stop {
        session_id: String,
    },
    /// Stops the chat's agent and deletes what was said in it, on the
    /// computer too.
    Delete {
        session_id: String,
    },
    /// Gives a chat another name, or a place above the others.
    Mark {
        session_id: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        title: Option<String>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        pinned: Option<bool>,
    },
    /// The models `agent` offers now.
    Models {
        agent: AgentKind,
    },
    /// Another model for a chat that is there already; its agent stays.
    ChangeModel {
        session_id: String,
        model: Option<String>,
        effort: Option<String>,
    },
    /// What would go to `agent`, another provider's; sends nothing. Refused
    /// while the user has not allowed moving chats at the computer.
    PreviewMove {
        session_id: String,
        agent: AgentKind,
    },
    /// Goes on with `agent` in a new chat that begins with the text the user
    /// saw.
    Move {
        session_id: String,
        agent: AgentKind,
        /// The preview's.
        fingerprint: String,
    },
    AnswerPermission {
        session_id: String,
        request_id: String,
        fingerprint: String,
        /// For this one time; more is allowed at the computer only.
        allow: bool,
    },
    AnswerQuestion {
        session_id: String,
        request_id: String,
        fingerprint: String,
        answers: Option<BTreeMap<String, String>>,
    },
    AnswerPlan {
        session_id: String,
        request_id: String,
        fingerprint: String,
        approve: bool,
    },
    Statistics {
        from_ms: u64,
    },
    /// How much of each account is used, as its CLI has last said.
    Quotas,
    /// The same, once the CLIs were asked again.
    AskQuotas {
        utc_offset_mins: i32,
    },
    /// Which notes the user's vault has.
    VaultNotes,
    VaultNote {
        path: String,
    },
    /// What became of the step with that number.
    Used {
        step: u32,
        outcome: PhoneStepOutcome,
    },
}

/// One call on the line.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PhoneEnvelope {
    pub id: u32,
    pub call: PhoneCall,
}

/// What the computer says on the line.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum PhoneMessage {
    Answer {
        id: u32,
        answer: PhoneAnswer,
    },
    Refused {
        id: u32,
        why: PhoneDenial,
    },
    /// Something happened in a chat the phone sees.
    Happened {
        event: Event,
    },
    /// The user has changed what the phone may do, or which chats it sees.
    Changed {
        rights: PhoneRights,
    },
    /// A step an agent wants done on the phone. Only one that speaks a
    /// protocol with it is told.
    Use {
        id: u32,
        step: PhoneStep,
    },
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum PhoneAnswer {
    Welcome {
        computer: String,
        rights: PhoneRights,
        /// Where the computer listens now, for the next call.
        addresses: Vec<String>,
    },
    Chats {
        sessions: Vec<SessionSummary>,
    },
    Record {
        events: Vec<Event>,
    },
    Begun {
        session_id: String,
    },
    Models {
        models: Vec<AgentModel>,
    },
    MovePreview {
        preview: MovePreview,
    },
    Statistics {
        turns: Vec<TurnSpend>,
        decisions: Vec<UserDecision>,
    },
    Quotas {
        quotas: Vec<AgentQuota>,
    },
    VaultNotes {
        notes: Vec<PhoneNote>,
    },
    VaultNote {
        /// What is shaped like a key is hidden in it.
        text: String,
    },
    Done,
}

/// A note of the vault, by its place below the vault.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PhoneNote {
    pub path: String,
    pub modified_at_ms: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum PhoneDenial {
    /// The phone speaks an older protocol than the computer still does.
    PhoneTooOld,
    ComputerTooOld,
    /// The user has not given it the right.
    NotAllowed,
    /// There is no such chat, or the phone does not see it.
    NoSuchChat,
    /// The card is answered already, or was withdrawn.
    NotWaiting,
    /// The user has not allowed moving chats to another provider.
    MovingIsOff,
    /// The chat went on after the user saw what would go.
    ChatChanged,
    /// The user has no vault, or the note is not there any more.
    NoVault,
    Failed,
}
