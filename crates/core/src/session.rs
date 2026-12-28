use serde::Serialize;

/// Mirrors `SessionState` in `src/types/session.ts`.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum SessionState {
    SetupRequired,
    StartupError { path: String, code: String },
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serializes_with_a_kind_tag() {
        let json = |state| serde_json::to_string(&state).unwrap();
        assert_eq!(json(SessionState::SetupRequired), r#"{"kind":"setup_required"}"#);
        assert_eq!(
            json(SessionState::StartupError { path: "p".into(), code: "database".into() }),
            r#"{"kind":"startup_error","path":"p","code":"database"}"#
        );
    }
}
