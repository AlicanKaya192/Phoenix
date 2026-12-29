//! The short code both screens show, for the user to compare.

use crate::{DeviceId, Secret};
use sha2::{Digest, Sha256};

const PURPOSE: &[u8] = b"phoenix pairing code 1";
const CODES: u64 = 1_000_000;

/// Six digits that are the same on both screens only if the two devices speak
/// with each other, and not with one that has read the same invitation.
pub fn comparison_code(computer: &DeviceId, phone: &DeviceId, secret: &Secret) -> String {
    let mut hash = Sha256::new();
    hash.update(PURPOSE);
    hash.update(computer.as_bytes());
    hash.update(phone.as_bytes());
    hash.update(secret.as_bytes());
    let digest = hash.finalize();
    let mut start = [0; 8];
    start.copy_from_slice(&digest[..8]);
    format!("{:06}", u64::from_be_bytes(start) % CODES)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::DeviceKey;

    #[test]
    fn code_is_six_digits_and_differs_for_another_phone_or_secret() {
        let computer = DeviceKey::from_bytes(&[1; 32]).public();
        let phone = DeviceKey::from_bytes(&[2; 32]).public();
        let other = DeviceKey::from_bytes(&[3; 32]).public();
        let secret = Secret::from_bytes([4; 16]);
        let code = comparison_code(&computer, &phone, &secret);

        assert_eq!(code.len(), 6);
        assert!(code.bytes().all(|byte| byte.is_ascii_digit()));
        assert_eq!(code, comparison_code(&computer, &phone, &secret));
        assert_ne!(code, comparison_code(&computer, &other, &secret));
        let another = Secret::from_bytes([5; 16]);
        assert_ne!(code, comparison_code(&computer, &phone, &another));
    }
}
