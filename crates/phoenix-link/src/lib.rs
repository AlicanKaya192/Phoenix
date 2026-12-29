//! The line between a phone and the computer it was paired with.
//!
//! Both ends have a key of their own and prove it to each other when they
//! connect, so nobody in between can read or change anything, and neither end
//! can be taken for another. The two find each other in the local network
//! only: no server of anybody's is asked where they are, and none passes
//! anything on.
//!
//! What a phone may do is not decided here; this crate knows neither chats
//! nor permissions.

mod code;
mod digits;
mod finding;
mod frame;
mod invitation;
mod line;
mod pairing;

pub use code::comparison_code;
pub use digits::{DIGITS, Digits, NotDigits};
pub use finding::{Doorplate, Found, LINE_PORTS, door_beside, look_for_computers};
pub use frame::{FrameError, LONGEST_FRAME, read_frame, write_frame};
pub use invitation::{BadInvitation, INVITATION_MARK, Invitation, Secret};
pub use line::{Line, LineError, PAIR, TALK, send_away, was_sent_away};
pub use pairing::{
    Hello, Paired, Pairing, PairingError, Verdict, begin_pairing, begin_pairing_with_digits,
    first_words, plain_name,
};

pub use iroh::endpoint::{Connection, RecvStream, SendStream};
pub use iroh::{EndpointId as DeviceId, SecretKey as DeviceKey};
