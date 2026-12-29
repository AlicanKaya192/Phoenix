//! The number a person types where no camera can read the picture.
//!
//! Eight digits would soon be guessed, and whoever answers for the computer
//! may be somebody else. So they are never sent: both ends prove to each
//! other that they know them (SPAKE2), bound to the keys they hold the line
//! with. Whoever is wrong has learned nothing and has used up one guess.

use crate::{DeviceId, Secret};
use sha2::{Digest, Sha256};
use spake2::{Ed25519Group, Identity, Password, Spake2};
use std::fmt;
use std::str::FromStr;
use subtle::ConstantTimeEq;

/// How many digits the computer shows.
pub const DIGITS: usize = 8;
const NUMBERS: u64 = 100_000_000;
const SECRET_BYTES: usize = 16;

#[derive(Clone, PartialEq, Eq)]
pub struct Digits(String);

impl Digits {
    pub fn new() -> std::io::Result<Self> {
        // The last numbers before the end would make some digits likelier.
        const WHOLE: u64 = u64::MAX - u64::MAX % NUMBERS;
        loop {
            let mut bytes = [0; 8];
            getrandom::fill(&mut bytes).map_err(std::io::Error::other)?;
            let number = u64::from_be_bytes(bytes);
            if number < WHOLE {
                return Ok(Self(format!("{:0DIGITS$}", number % NUMBERS)));
            }
        }
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl fmt::Debug for Digits {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("Digits(..)")
    }
}

/// It is not a number the computer could have shown.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct NotDigits;

impl FromStr for Digits {
    type Err = NotDigits;

    /// Also takes them in groups, the way they are shown.
    fn from_str(text: &str) -> Result<Self, NotDigits> {
        let digits: String = text.chars().filter(|it| !it.is_whitespace()).collect();
        let is_whole = digits.len() == DIGITS && digits.bytes().all(|it| it.is_ascii_digit());
        is_whole.then_some(Self(digits)).ok_or(NotDigits)
    }
}

/// One end of the proof, before it has heard the other's part.
pub struct Half {
    state: Spake2<Ed25519Group>,
    /// For the other end.
    pub part: Vec<u8>,
}

impl Half {
    pub fn of_phone(digits: &Digits, computer: &DeviceId, phone: &DeviceId) -> Self {
        let (state, part) = Spake2::<Ed25519Group>::start_a(
            &Password::new(digits.0.as_bytes()),
            &Identity::new(phone.as_bytes()),
            &Identity::new(computer.as_bytes()),
        );
        Self { state, part }
    }

    pub fn of_computer(digits: &Digits, computer: &DeviceId, phone: &DeviceId) -> Self {
        let (state, part) = Spake2::<Ed25519Group>::start_b(
            &Password::new(digits.0.as_bytes()),
            &Identity::new(phone.as_bytes()),
            &Identity::new(computer.as_bytes()),
        );
        Self { state, part }
    }

    /// `None` when what was heard is no part at all.
    pub fn with(self, other: &[u8]) -> Option<Whole> {
        self.state.finish(other).ok().map(Whole)
    }
}

/// The same on both ends only if both had the same digits.
pub struct Whole(Vec<u8>);

pub type Proof = [u8; 32];

impl Whole {
    pub fn proof_of_phone(&self) -> Proof {
        self.derive(b"phoenix digits 1: phone")
    }

    pub fn proof_of_computer(&self) -> Proof {
        self.derive(b"phoenix digits 1: computer")
    }

    /// Takes the place of the one in the picture.
    pub fn secret(&self) -> Secret {
        let mut secret = [0; SECRET_BYTES];
        secret.copy_from_slice(&self.derive(b"phoenix digits 1: secret")[..SECRET_BYTES]);
        Secret::from_bytes(secret)
    }

    fn derive(&self, purpose: &[u8]) -> Proof {
        let mut hash = Sha256::new();
        hash.update(purpose);
        hash.update(&self.0);
        hash.finalize().into()
    }
}

/// Takes as long for a near miss as for a wild guess.
pub fn is_same_proof(one: &Proof, other: &Proof) -> bool {
    one.ct_eq(other).into()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::DeviceKey;

    fn id(byte: u8) -> DeviceId {
        DeviceKey::from_bytes(&[byte; 32]).public()
    }

    fn digits(text: &str) -> Digits {
        text.parse().expect("eight digits")
    }

    fn agree(typed: &str, shown: &str, called: DeviceId, answers: DeviceId) -> bool {
        let phone = Half::of_phone(&digits(typed), &called, &id(2));
        let computer = Half::of_computer(&digits(shown), &answers, &id(2));
        let (to_phone, to_computer) = (computer.part.clone(), phone.part.clone());
        let phone = phone.with(&to_phone).expect("a part");
        let computer = computer.with(&to_computer).expect("a part");
        let same = is_same_proof(&phone.proof_of_phone(), &computer.proof_of_phone());
        assert_eq!(same, phone.secret().is(&computer.secret()));
        same
    }

    #[test]
    fn both_ends_agree_only_on_the_same_digits_and_the_same_computer() {
        assert!(agree("0482 9137", "04829137", id(1), id(1)));
        assert!(!agree("04829138", "04829137", id(1), id(1)));
        // One in between has to call with a key of its own.
        assert!(!agree("04829137", "04829137", id(3), id(1)));
    }

    #[test]
    fn proof_of_one_end_does_not_serve_the_other() {
        let half = Half::of_phone(&digits("12345678"), &id(1), &id(2));
        let other = Half::of_computer(&digits("12345678"), &id(1), &id(2));
        let whole = half.with(&other.part).expect("a part");
        assert!(!is_same_proof(
            &whole.proof_of_phone(),
            &whole.proof_of_computer()
        ));
    }

    #[test]
    fn what_is_no_part_is_refused() {
        for part in [&b""[..], b"x", &[0xff; 33]] {
            let half = Half::of_phone(&digits("12345678"), &id(1), &id(2));
            assert!(half.with(part).is_none());
        }
    }

    #[test]
    fn digits_are_eight_and_stay_out_of_a_log() {
        let made = Digits::new().expect("random");
        assert_eq!(made.as_str().parse(), Ok(made.clone()));
        assert_eq!(format!("{made:?}"), "Digits(..)");
        for text in ["", "1234567", "123456789", "1234567a", "١٢٣٤٥٦٧٨"] {
            assert_eq!(text.parse::<Digits>(), Err(NotDigits), "{text}");
        }
    }
}
