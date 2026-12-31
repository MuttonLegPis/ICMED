use chrono::{DateTime, FixedOffset, NaiveDate, NaiveTime, SecondsFormat, TimeDelta, Utc};

use crate::CoreError;

// India has no daylight saving, so a fixed offset is enough.
const IST: FixedOffset = FixedOffset::east_opt(5 * 3600 + 30 * 60).unwrap();

fn format(instant: DateTime<Utc>) -> String {
    instant.to_rfc3339_opts(SecondsFormat::Millis, true)
}

/// SQL for the stamp of an edit: `new`, or 1 ms after `stored` if that is later. Sync compares
/// these stamps, so an edit must never look older than the version it replaces.
// shortcut: once a row is stamped ahead of real time, its later stamps count saves, not time. Until
// real time passes it, the unit that saved fewer times loses even if its edit is newer, and of two
// single saves the second to reach the server is dropped. Fixing it needs a server-corrected time or
// a revision counter in the sync protocol (D-07), if a PC with a fast clock ever costs real text.
macro_rules! newer_stamp {
    ($new:literal, $stored:literal) => {
        concat!(
            "max(",
            $new,
            ", coalesce(strftime('%Y-%m-%dT%H:%M:%fZ', ",
            $stored,
            ", '+0.001 seconds'), ''))"
        )
    };
}
pub(crate) use newer_stamp;

/// UTC with milliseconds and a Z. Last-edit-wins compares these as strings.
pub fn now_utc() -> String {
    format(Utc::now())
}

/// Today's date in India as YYYY-MM-DD.
pub fn ist_today() -> String {
    Utc::now().with_timezone(&IST).date_naive().to_string()
}

fn parse_day(date: &str) -> Result<NaiveDate, CoreError> {
    // The length check keeps years to four digits, so the results stay comparable as strings.
    NaiveDate::parse_from_str(date, "%Y-%m-%d")
        .ok()
        .filter(|_| date.len() == 10)
        .ok_or(CoreError::InvalidDate)
}

/// `instant` moved to the India date `date`, keeping its India time of day.
pub fn on_ist_date(instant: &str, date: &str) -> Result<String, CoreError> {
    let time = DateTime::parse_from_rfc3339(instant)
        .map_err(|_| CoreError::InvalidDate)?
        .with_timezone(&IST)
        .time();
    let local = parse_day(date)?.and_time(time);
    Ok(format(local.and_local_timezone(IST).unwrap().to_utc()))
}

/// The UTC instants `[start, end)` that make up one India calendar day.
pub fn ist_day_range(date: &str) -> Result<(String, String), CoreError> {
    let day = parse_day(date)?;
    let start = day
        .and_time(NaiveTime::MIN)
        .and_local_timezone(IST)
        .unwrap()
        .to_utc();
    Ok((format(start), format(start + TimeDelta::days(1))))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn now_utc_has_three_decimals_and_ends_in_z() {
        let now = now_utc();
        let shape: String = now
            .chars()
            .map(|c| if c.is_ascii_digit() { '0' } else { c })
            .collect();
        assert_eq!(shape, "0000-00-00T00:00:00.000Z", "{now}");
    }

    #[test]
    fn an_edit_in_the_same_millisecond_is_stamped_one_later() {
        let c = rusqlite::Connection::open_in_memory().unwrap();
        let sql = concat!("SELECT ", newer_stamp!("?1", "?1"));
        let next: String = c
            .query_row(sql, ["2026-12-30T10:00:00.000Z"], |r| r.get(0))
            .unwrap();
        assert_eq!(next, "2026-12-30T10:00:00.001Z");
    }

    #[test]
    fn india_day_starts_at_18_30_utc_the_day_before() {
        let range = ist_day_range("2026-12-27").unwrap();
        assert_eq!(
            range,
            (
                "2026-12-26T18:30:00.000Z".into(),
                "2026-12-27T18:30:00.000Z".into()
            )
        );
    }

    #[test]
    fn now_falls_inside_today_in_india() {
        let (start, end) = ist_day_range(&ist_today()).unwrap();
        let now = now_utc();
        assert!(start <= now && now < end, "{start} {now} {end}");
    }

    #[test]
    fn moving_an_instant_keeps_its_time_of_day_in_india() {
        // 20:00 UTC is 01:30 the next day in India.
        let instant = "2026-12-26T20:00:00.000Z";
        for (date, moved) in [
            ("2026-03-05", "2026-03-04T20:00:00.000Z"),
            ("2026-12-27", instant),
        ] {
            assert_eq!(on_ist_date(instant, date).unwrap(), moved, "{date}");
        }
        for (from, date) in [
            (instant, "today"),
            (instant, "2026-1-05"),
            ("t", "2026-03-05"),
        ] {
            let code = on_ist_date(from, date).err().map(|e| e.code());
            assert_eq!(code, Some("invalid_date"), "{from} {date}");
        }
    }

    #[test]
    fn rejects_text_that_is_not_a_date() {
        for bad in ["", "today", "2026-13-01", "27-12-2026", "+262143-12-31"] {
            let code = ist_day_range(bad).err().map(|e| e.code());
            assert_eq!(code, Some("invalid_date"), "{bad}");
        }
    }
}
