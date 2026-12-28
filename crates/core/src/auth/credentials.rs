use argon2::{Argon2, PasswordHasher, PasswordVerifier};
use rand::{TryRng, rngs::SysRng};

use crate::CoreError;

// Crockford base32: no I, L, O or U, so a hand-copied code is hard to misread.
const ALPHABET: &str = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/// Argon2id with a random salt, as a PHC string. For a recovery code, pass the normalized form.
pub fn hash_secret(secret: &str) -> Result<String, CoreError> {
    let hash = Argon2::default().hash_password(secret.as_bytes());
    Ok(hash.map_err(|_| CoreError::Hashing)?.to_string())
}

/// False for a wrong secret and for a stored hash that cannot be read.
pub fn verify_secret(secret: &str, phc: &str) -> bool {
    Argon2::default()
        .verify_password(secret.as_bytes(), phc)
        .is_ok()
}

/// 80 random bits as XXXX-XXXX-XXXX-XXXX (D-07).
pub fn generate_recovery_code() -> Result<String, CoreError> {
    let mut bytes = [0u8; 16];
    SysRng
        .try_fill_bytes(&mut bytes)
        .map_err(|_| CoreError::Random)?;
    let mut code = String::with_capacity(19);
    for (i, byte) in bytes.iter().enumerate() {
        if i > 0 && i % 4 == 0 {
            code.push('-');
        }
        // 32 divides 256, so the low 5 bits are unbiased.
        code.push(char::from(ALPHABET.as_bytes()[usize::from(byte & 31)]));
    }
    Ok(code)
}

/// The 16 characters that are hashed and verified, or None if the input cannot be a code.
/// The rule matches `normalize` in src/adapters/memory.ts.
pub fn normalize_recovery_code(input: &str) -> Option<String> {
    let code: String = input
        .chars()
        .filter(|c| !c.is_whitespace() && *c != '-')
        .map(|c| match c.to_ascii_uppercase() {
            'O' => '0',
            'I' | 'L' => '1',
            other => other,
        })
        .collect();
    (code.len() == 16 && code.chars().all(|c| ALPHABET.contains(c))).then_some(code)
}

#[cfg(test)]
mod tests {
    use std::collections::HashSet;

    use super::*;

    #[test]
    fn only_the_right_secret_verifies() {
        let first = hash_secret("correct horse").unwrap();
        let second = hash_secret("correct horse").unwrap();
        assert!(
            first.starts_with("$argon2id$v=19$m=19456,t=2,p=1$"),
            "{first}"
        );
        assert_ne!(first, second);
        assert!(verify_secret("correct horse", &first));
        assert!(!verify_secret("Correct horse", &first));
    }

    #[test]
    fn a_malformed_stored_hash_is_just_wrong() {
        for stored in [
            "",
            "correct horse",
            "$argon2id$",
            "$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ",
        ] {
            assert!(!verify_secret("correct horse", stored), "{stored}");
        }
    }

    #[test]
    fn recovery_codes_are_four_groups_of_four_and_never_repeat() {
        let codes: HashSet<String> = (0..1000)
            .map(|_| generate_recovery_code().unwrap())
            .collect();
        assert_eq!(codes.len(), 1000);
        for code in &codes {
            let groups: Vec<&str> = code.split('-').collect();
            assert!(
                groups.len() == 4 && groups.iter().all(|g| g.len() == 4),
                "{code}"
            );
            assert!(
                groups
                    .concat()
                    .chars()
                    .all(|c| "0123456789ABCDEFGHJKMNPQRSTVWXYZ".contains(c)),
                "{code}"
            );
        }
    }

    #[test]
    fn typing_variations_normalize_to_the_same_code() {
        for input in [
            "ABCD-EFGH-0000-1111",
            "abcd-efgh-0000-1111",
            "ABCDEFGH00001111",
            "  abcd efgh 0000 1111 ",
            "ABCD-EFGH-OOoo-IiLl",
        ] {
            assert_eq!(
                normalize_recovery_code(input).as_deref(),
                Some("ABCDEFGH00001111"),
                "{input}"
            );
        }
    }

    #[test]
    fn wrong_length_or_letter_u_is_not_a_code() {
        for input in [
            "",
            "ABCD-EFGH-0000-111",
            "ABCD-EFGH-0000-11111",
            "ABCD-EFGH-0000-111U",
            "ABCD-EFGH-0000-11é",
        ] {
            assert_eq!(normalize_recovery_code(input), None, "{input}");
        }
    }
}
