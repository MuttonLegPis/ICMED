#[cfg(test)]
mod tests {
    // SQLite before 3.51.3 has a WAL-reset corruption bug.
    #[test]
    fn bundled_sqlite_is_3_53_or_later() {
        assert!(rusqlite::version_number() >= 3_053_000, "{}", rusqlite::version());
    }
}
