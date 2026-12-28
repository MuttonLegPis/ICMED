use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Notice {
    PasswordChanged,
    RecoverySession,
}

/// Mirrors `SessionState` in `src/types/session.ts`.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(
    tag = "kind",
    rename_all = "snake_case",
    rename_all_fields = "camelCase"
)]
pub enum SessionState {
    SetupRequired,
    Locked {
        clinic_id: String,
    },
    Unlocked {
        clinic_id: String,
        notice: Option<Notice>,
    },
    StartupError {
        path: String,
        code: String,
    },
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serializes_with_a_kind_tag() {
        let json = |state| serde_json::to_string(&state).unwrap();
        assert_eq!(
            json(SessionState::SetupRequired),
            r#"{"kind":"setup_required"}"#
        );
        assert_eq!(
            json(SessionState::Locked {
                clinic_id: "vasna".into()
            }),
            r#"{"kind":"locked","clinicId":"vasna"}"#
        );
        for (notice, text) in [
            (None, "null"),
            (Some(Notice::PasswordChanged), r#""password_changed""#),
            (Some(Notice::RecoverySession), r#""recovery_session""#),
        ] {
            assert_eq!(
                json(SessionState::Unlocked {
                    clinic_id: "vasna".into(),
                    notice
                }),
                format!(r#"{{"kind":"unlocked","clinicId":"vasna","notice":{text}}}"#)
            );
        }
        assert_eq!(
            json(SessionState::StartupError {
                path: "p".into(),
                code: "database".into()
            }),
            r#"{"kind":"startup_error","path":"p","code":"database"}"#
        );
    }
}
