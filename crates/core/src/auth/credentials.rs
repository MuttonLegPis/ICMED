use crate::CoreError;

pub fn hash_secret(_secret: &str) -> Result<String, CoreError> {
    Ok(String::new())
}

pub fn verify_secret(_secret: &str, _phc: &str) -> bool {
    false
}

pub fn generate_recovery_code() -> Result<String, CoreError> {
    Ok(String::new())
}

pub fn normalize_recovery_code(_input: &str) -> Option<String> {
    None
}

#[cfg(test)]
mod tests {
    use std::collections::HashSet;

    use super::*;

    #[test]
    fn only_the_right_secret_verifies() {
        let first = hash_secret("correct horse").unwrap();
        let second = hash_secret("correct horse").unwrap();
        assert!(first.starts_with("$argon2id$v=19$m=19456,t=2,p=1$"), "{first}");
        assert_ne!(first, second);
        assert!(verify_secret("correct horse", &first));
        assert!(!verify_secret("Correct horse", &first));
    }

    #[test]
    fn a_malformed_stored_hash_is_just_wrong() {
        for stored in ["", "correct horse", "$argon2id$", "$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ"] {
            assert!(!verify_secret("correct horse", stored), "{stored}");
        }
    }

    #[test]
    fn recovery_codes_are_four_groups_of_four_and_never_repeat() {
        let codes: HashSet<String> = (0..1000).map(|_| generate_recovery_code().unwrap()).collect();
        assert_eq!(codes.len(), 1000);
        for code in &codes {
            let groups: Vec<&str> = code.split('-').collect();
            assert!(groups.len() == 4 && groups.iter().all(|g| g.len() == 4), "{code}");
            assert!(groups.concat().chars().all(|c| "0123456789ABCDEFGHJKMNPQRSTVWXYZ".contains(c)), "{code}");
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
            assert_eq!(normalize_recovery_code(input).as_deref(), Some("ABCDEFGH00001111"), "{input}");
        }
    }

    #[test]
    fn wrong_length_or_letter_u_is_not_a_code() {
        for input in ["", "ABCD-EFGH-0000-111", "ABCD-EFGH-0000-11111", "ABCD-EFGH-0000-111U", "ABCD-EFGH-0000-11é"] {
            assert_eq!(normalize_recovery_code(input), None, "{input}");
        }
    }
}
