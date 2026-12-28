use crate::CoreError;

/// UTC with milliseconds and a Z. Last-edit-wins compares these as strings.
pub fn now_utc() -> String {
    String::new()
}

/// Today's date in India as YYYY-MM-DD.
pub fn ist_today() -> String {
    String::new()
}

/// The UTC instants `[start, end)` that make up one India calendar day.
pub fn ist_day_range(_date: &str) -> Result<(String, String), CoreError> {
    Ok(Default::default())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn now_utc_has_three_decimals_and_ends_in_z() {
        let now = now_utc();
        let shape: String = now.chars().map(|c| if c.is_ascii_digit() { '0' } else { c }).collect();
        assert_eq!(shape, "0000-00-00T00:00:00.000Z", "{now}");
    }

    #[test]
    fn india_day_starts_at_18_30_utc_the_day_before() {
        let range = ist_day_range("2026-12-27").unwrap();
        assert_eq!(range, ("2026-12-26T18:30:00.000Z".into(), "2026-12-27T18:30:00.000Z".into()));
    }

    #[test]
    fn now_falls_inside_today_in_india() {
        let (start, end) = ist_day_range(&ist_today()).unwrap();
        let now = now_utc();
        assert!(start <= now && now < end, "{start} {now} {end}");
    }

    #[test]
    fn rejects_text_that_is_not_a_date() {
        for bad in ["", "today", "2026-13-01", "27-12-2026", "+262143-12-31"] {
            let code = ist_day_range(bad).err().map(|e| e.code());
            assert_eq!(code, Some("invalid_date"), "{bad}");
        }
    }
}
