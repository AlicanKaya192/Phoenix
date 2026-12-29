//! What the computer shows and the phone reads: who the computer is, where it
//! is, and a secret that lets one phone ask to be paired.

use crate::DeviceId;
use data_encoding::BASE32_NOPAD;
use qrcodegen::{QrCode, QrCodeEcc};
use std::fmt;
use std::net::{Ipv4Addr, SocketAddrV4};
use std::str::FromStr;
use subtle::ConstantTimeEq;
use thiserror::Error;

/// What every invitation starts with; the number changes with the format.
pub const INVITATION_MARK: &str = "PHOENIX1";
const ID_BYTES: usize = 32;
const SECRET_BYTES: usize = 16;
const ADDRESS_BYTES: usize = 6;
/// A computer with many networks still fits a code a phone can read.
const MOST_ADDRESSES: usize = 6;

/// Works once, and soon.
#[derive(Clone)]
pub struct Secret([u8; SECRET_BYTES]);

impl Secret {
    pub fn new() -> std::io::Result<Self> {
        let mut bytes = [0; SECRET_BYTES];
        getrandom::fill(&mut bytes).map_err(std::io::Error::other)?;
        Ok(Self(bytes))
    }

    pub const fn from_bytes(bytes: [u8; SECRET_BYTES]) -> Self {
        Self(bytes)
    }

    pub fn as_bytes(&self) -> &[u8; SECRET_BYTES] {
        &self.0
    }

    /// Takes as long for a near miss as for a wild guess.
    pub fn is(&self, other: &Self) -> bool {
        self.0.ct_eq(&other.0).into()
    }
}

impl fmt::Debug for Secret {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("Secret(..)")
    }
}

#[derive(Debug, Clone)]
pub struct Invitation {
    pub computer: DeviceId,
    pub secret: Secret,
    pub addresses: Vec<SocketAddrV4>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Error)]
pub enum BadInvitation {
    #[error("this is not a Phoenix code")]
    NotOurs,
    #[error("the code is damaged or not whole")]
    Damaged,
}

impl Invitation {
    /// The code as rows of squares, `1` for a dark one.
    pub fn picture(&self) -> Vec<String> {
        let Ok(code) = QrCode::encode_text(&self.to_string(), QrCodeEcc::Medium) else {
            // It is far shorter than the largest code holds.
            return Vec::new();
        };
        let square = |x, y| if code.get_module(x, y) { '1' } else { '0' };
        (0..code.size())
            .map(|y| (0..code.size()).map(|x| square(x, y)).collect())
            .collect()
    }
}

/// Capital letters, digits and a colon only: a QR code holds those in the
/// least room.
impl fmt::Display for Invitation {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let mut bytes = Vec::with_capacity(ID_BYTES + SECRET_BYTES + ADDRESS_BYTES);
        bytes.extend(self.computer.as_bytes());
        bytes.extend(self.secret.as_bytes());
        bytes.extend(write_addresses(&self.addresses));
        write!(
            formatter,
            "{INVITATION_MARK}:{}",
            BASE32_NOPAD.encode(&bytes)
        )
    }
}

impl FromStr for Invitation {
    type Err = BadInvitation;

    /// Also takes what a person has copied: with spaces and small letters.
    fn from_str(text: &str) -> Result<Self, BadInvitation> {
        let text: String = text
            .chars()
            .filter(|letter| !letter.is_whitespace() && *letter != '-')
            .map(|letter| letter.to_ascii_uppercase())
            .collect();
        let encoded = text
            .strip_prefix(INVITATION_MARK)
            .and_then(|rest| rest.strip_prefix(':'))
            .ok_or(BadInvitation::NotOurs)?;
        let bytes = BASE32_NOPAD
            .decode(encoded.as_bytes())
            .map_err(|_| BadInvitation::Damaged)?;
        read(&bytes).ok_or(BadInvitation::Damaged)
    }
}

fn read(bytes: &[u8]) -> Option<Invitation> {
    let (id, rest) = bytes.split_first_chunk::<ID_BYTES>()?;
    let (secret, places) = rest.split_first_chunk::<SECRET_BYTES>()?;
    Some(Invitation {
        computer: DeviceId::from_bytes(id).ok()?,
        secret: Secret(*secret),
        addresses: read_addresses(places)?,
    })
}

pub(crate) fn write_addresses(addresses: &[SocketAddrV4]) -> Vec<u8> {
    let mut bytes = Vec::with_capacity(ADDRESS_BYTES * MOST_ADDRESSES);
    for address in addresses.iter().take(MOST_ADDRESSES) {
        bytes.extend(address.ip().octets());
        bytes.extend(address.port().to_be_bytes());
    }
    bytes
}

/// `None` where not one is whole, or there are more than anybody writes.
pub(crate) fn read_addresses(bytes: &[u8]) -> Option<Vec<SocketAddrV4>> {
    let (places, over) = bytes.as_chunks::<ADDRESS_BYTES>();
    if !over.is_empty() || places.is_empty() || places.len() > MOST_ADDRESSES {
        return None;
    }
    let addresses = places.iter().map(|[a, b, c, d, high, low]| {
        SocketAddrV4::new(
            Ipv4Addr::new(*a, *b, *c, *d),
            u16::from_be_bytes([*high, *low]),
        )
    });
    Some(addresses.collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::DeviceKey;

    fn invitation() -> Invitation {
        Invitation {
            computer: DeviceKey::from_bytes(&[7; 32]).public(),
            secret: Secret::from_bytes([9; SECRET_BYTES]),
            addresses: vec!["192.168.1.20:47805".parse().expect("an address")],
        }
    }

    #[test]
    fn written_invitation_is_read_back_the_same() {
        let written = invitation().to_string();
        let read: Invitation = written.parse().expect("it is whole");
        assert_eq!(read.computer, invitation().computer);
        assert!(read.secret.is(&invitation().secret));
        assert_eq!(read.addresses, invitation().addresses);
    }

    #[test]
    fn copied_by_hand_it_still_works() {
        let written = invitation().to_string().to_lowercase();
        let (start, end) = written.split_at(30);
        assert!(format!(" {start}\n{end} ").parse::<Invitation>().is_ok());
    }

    #[test]
    fn what_is_not_whole_or_not_ours_is_refused() {
        let written = invitation().to_string();
        for (text, why) in [
            ("https://example.com", BadInvitation::NotOurs),
            ("", BadInvitation::NotOurs),
            ("PHOENIX2:AAAA", BadInvitation::NotOurs),
            ("PHOENIX1:", BadInvitation::Damaged),
            (&written[..written.len() - 4], BadInvitation::Damaged),
        ] {
            assert_eq!(text.parse::<Invitation>().err(), Some(why), "{text}");
        }
    }

    #[test]
    fn picture_is_a_square_a_phone_can_read() {
        let addresses = vec![SocketAddrV4::new(Ipv4Addr::LOCALHOST, 1); MOST_ADDRESSES];
        let picture = Invitation {
            addresses,
            ..invitation()
        }
        .picture();
        assert!((21..=57).contains(&picture.len()), "{}", picture.len());
        assert!(picture.iter().all(|row| row.len() == picture.len()));
        assert!(picture[0].starts_with("11111110"), "its corner");
    }

    #[test]
    fn secret_does_not_show_in_a_log() {
        assert_eq!(format!("{:?}", invitation().secret), "Secret(..)");
    }
}
