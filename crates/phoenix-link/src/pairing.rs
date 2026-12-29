//! How a phone that has read an invitation asks to be paired. The computer
//! says yes only after the user has compared the codes on both screens.

use crate::digits::{Half, Proof, is_same_proof};
use crate::frame::{FrameError, read_frame, write_frame};
use crate::line::{Line, LineError, PAIR};
use crate::{DeviceId, Digits, Invitation, Secret, comparison_code};
use iroh::endpoint::{Connection, RecvStream, SendStream};
use serde::{Deserialize, Serialize};
use std::net::SocketAddrV4;
use std::time::Duration;
use thiserror::Error;
use tokio::time::timeout;

/// Whoever is not paired yet has nothing longer to say.
const LONGEST_WORD: usize = 1024;
const LONGEST_NAME: usize = 60;
const SPEAKS_WITHIN: Duration = Duration::from_secs(10);

/// The first thing a phone says.
#[derive(Serialize, Deserialize)]
struct FirstWords {
    knows: Knows,
    name: String,
}

/// By what a phone may ask to be paired.
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Knows {
    /// Its camera has read the picture.
    Secret([u8; 16]),
    /// Its user has typed the digits: its half of the proof.
    Digits(Vec<u8>),
}

/// The computer's half of the proof; `None` where no digits are shown.
type OtherHalf = Option<Vec<u8>>;

/// Said by the user at the phone, about the code they see.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Verdict {
    Same,
    Different,
}

/// The computer's last word.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Paired {
    Yes {
        computer: String,
    },
    /// The user said no, somebody else used the invitation, or it is too late.
    No,
}

/// What the computer has heard from a phone it does not know yet.
#[derive(Debug)]
pub struct Hello {
    pub secret: Secret,
    /// The secret comes of the digits it was given to guess, and is right.
    /// Otherwise it is what the phone claims to have read.
    pub has_proved_digits: bool,
    /// The phone's own word, cut to what fits a line.
    pub name: String,
}

#[derive(Debug, Error)]
pub enum PairingError {
    #[error(transparent)]
    Line(#[from] LineError),
    #[error(transparent)]
    Frame(#[from] FrameError),
    #[error("the computer shows other digits")]
    OtherDigits,
}

/// For the computer: hears who calls. What the phone says next is its user's
/// [`Verdict`], and what it waits for is [`Paired`]. `take_guess` gives the
/// digits that are shown, for one guess at them.
pub async fn first_words(
    connection: &Connection,
    computer: &DeviceId,
    take_guess: impl FnOnce() -> Option<Digits>,
) -> Result<(Hello, SendStream, RecvStream), PairingError> {
    let heard = async {
        let (mut send, mut receive) = connection
            .accept_bi()
            .await
            .map_err(|why| FrameError::Gone(why.to_string()))?;
        let words: FirstWords = read_frame(&mut receive, LONGEST_WORD).await?;
        let has_proved_digits = matches!(words.knows, Knows::Digits(_));
        let secret = match words.knows {
            Knows::Secret(secret) => Secret::from_bytes(secret),
            Knows::Digits(half) => {
                let (send, receive) = (&mut send, &mut receive);
                let own = take_guess()
                    .map(|digits| Half::of_computer(&digits, computer, &connection.remote_id()));
                hear_proof(send, receive, own, &half).await?
            }
        };
        let hello = Hello {
            secret,
            has_proved_digits,
            name: plain_name(&words.name),
        };
        Ok((hello, send, receive))
    };
    timeout(SPEAKS_WITHIN, heard)
        .await
        .map_err(|_| FrameError::Gone("it says nothing".to_owned()))?
}

/// The phone proves first: a stranger who is wrong does not even learn that
/// from the computer's own proof.
async fn hear_proof(
    send: &mut SendStream,
    receive: &mut RecvStream,
    own: Option<Half>,
    half: &[u8],
) -> Result<Secret, PairingError> {
    let part: OtherHalf = own.as_ref().map(|own| own.part.clone());
    write_frame(send, &part).await?;
    let whole = own
        .and_then(|own| own.with(half))
        .ok_or(PairingError::OtherDigits)?;
    let proof: Proof = read_frame(receive, LONGEST_WORD).await?;
    let is_right = is_same_proof(&proof, &whole.proof_of_phone());
    write_frame(send, &is_right.then(|| whole.proof_of_computer())).await?;
    is_right
        .then(|| whole.secret())
        .ok_or(PairingError::OtherDigits)
}

/// The name is a stranger's: it may not break a line or hide what follows.
pub fn plain_name(name: &str) -> String {
    name.chars()
        .filter(|letter| letter.is_alphanumeric() || " .-_()'".contains(*letter))
        .take(LONGEST_NAME)
        .collect::<String>()
        .trim()
        .to_owned()
}

/// For the phone: a pairing that waits for the user's word.
pub struct Pairing {
    /// To be compared with the one on the computer's screen.
    pub code: String,
    connection: Connection,
    send: SendStream,
    receive: RecvStream,
}

pub async fn begin_pairing(
    line: &Line,
    invitation: &Invitation,
    name: &str,
) -> Result<Pairing, PairingError> {
    let (connection, mut send, receive) =
        call_unknown(line, invitation.computer, &invitation.addresses).await?;
    let words = FirstWords {
        knows: Knows::Secret(*invitation.secret.as_bytes()),
        name: name.to_owned(),
    };
    write_frame(&mut send, &words).await?;
    Ok(Pairing {
        code: comparison_code(&invitation.computer, &line.id(), &invitation.secret),
        connection,
        send,
        receive,
    })
}

/// As [`begin_pairing`], for a user who has typed the digits `computer` shows.
pub async fn begin_pairing_with_digits(
    line: &Line,
    digits: &Digits,
    computer: DeviceId,
    addresses: &[SocketAddrV4],
    name: &str,
) -> Result<Pairing, PairingError> {
    let (connection, mut send, mut receive) = call_unknown(line, computer, addresses).await?;
    let own = Half::of_phone(digits, &computer, &line.id());
    let words = FirstWords {
        knows: Knows::Digits(own.part.clone()),
        name: name.to_owned(),
    };
    write_frame(&mut send, &words).await?;
    let other: OtherHalf = read_frame(&mut receive, LONGEST_WORD).await?;
    let whole = other
        .and_then(|other| own.with(&other))
        .ok_or(PairingError::OtherDigits)?;
    write_frame(&mut send, &whole.proof_of_phone()).await?;
    let proof: Option<Proof> = read_frame(&mut receive, LONGEST_WORD).await?;
    if !proof.is_some_and(|proof| is_same_proof(&proof, &whole.proof_of_computer())) {
        return Err(PairingError::OtherDigits);
    }
    Ok(Pairing {
        code: comparison_code(&computer, &line.id(), &whole.secret()),
        connection,
        send,
        receive,
    })
}

async fn call_unknown(
    line: &Line,
    computer: DeviceId,
    addresses: &[SocketAddrV4],
) -> Result<(Connection, SendStream, RecvStream), PairingError> {
    let connection = line.call(computer, addresses, PAIR).await?;
    let (send, receive) = connection
        .open_bi()
        .await
        .map_err(|why| FrameError::Gone(why.to_string()))?;
    Ok((connection, send, receive))
}

impl Pairing {
    /// Tells the computer what the user said, and waits for its own answer:
    /// that comes once the user has said the same there.
    pub async fn finish(mut self, verdict: Verdict) -> Result<Paired, PairingError> {
        write_frame(&mut self.send, &verdict).await?;
        let answer = read_frame(&mut self.receive, LONGEST_WORD).await?;
        self.connection.close(0_u32.into(), b"done");
        Ok(answer)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn name_of_a_stranger_stays_on_one_short_line() {
        assert_eq!(
            plain_name("Alican'ın telefonu (2)"),
            "Alican'ın telefonu (2)"
        );
        assert_eq!(plain_name(" a\n\u{202e}b<i> "), "abi");
        assert_eq!(plain_name(&"x".repeat(500)).len(), LONGEST_NAME);
    }
}
