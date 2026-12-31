//! Patients and their case files. The unit and the code are decided here, never by the page.

use std::{cmp::Reverse, collections::HashMap};

use rusqlite::{Connection, OptionalExtension, Params, Row, params};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::{
    ClinicCore, CoreError,
    time::{ist_today, newer_stamp, now_utc},
};

/// What the form sends. No Debug, because it holds patient details.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PatientInput {
    pub full_name: String,
    pub gender: String,
    pub age: Option<i64>,
    /// Empty means none.
    pub phone: String,
    /// Empty means none.
    pub address: String,
}

/// The fields an edit form did not touch: the stored value stays, whatever the input holds.
#[derive(Default, Deserialize)]
#[serde(default)]
pub struct Untouched {
    pub name: bool,
    pub gender: bool,
    pub phone: bool,
    pub address: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PatientRecord {
    pub id: String,
    pub clinic_id: String,
    pub patient_code: Option<String>,
    pub full_name: String,
    pub gender: String,
    pub age: Option<i64>,
    pub age_recorded_on: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub opened_date: Option<String>,
    /// Another patient that is not trashed has the same code.
    pub duplicate_code: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PatientMatches {
    pub same_mobile: Vec<PatientRecord>,
    /// The closest five.
    pub similar_name: Vec<PatientRecord>,
    /// Similar names beyond those.
    pub more_similar: usize,
}

/// A patient with their newest visit at either unit.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CaseFileRow {
    #[serde(flatten)]
    pub patient: PatientRecord,
    /// UTC instant.
    pub last_visit: Option<String>,
}

#[derive(Serialize)]
pub struct SearchResults {
    /// The best six.
    pub patients: Vec<CaseFileRow>,
    /// Matches beyond those.
    pub more: usize,
}

#[derive(Deserialize, Clone, Copy)]
#[serde(rename_all = "camelCase")]
pub enum CaseFileSort {
    Name,
    Code,
    LastVisit,
    Unit,
}

/// Which page of the case files, in what order.
#[derive(Deserialize)]
pub struct CaseFileQuery {
    /// The registering unit. None means both.
    pub unit: Option<String>,
    pub sort: CaseFileSort,
    pub descending: bool,
    pub offset: u32,
    pub limit: u32,
}

/// The newest visit, of either unit, in the case file `c` of the query around it.
const LAST_VISIT: &str = "(SELECT max(v.visit_date) FROM visits v \
     WHERE v.case_file_id = c.id AND v.deleted_at IS NULL)";

// A pulled patient can arrive before its case file, hence the LEFT JOIN.
const SELECT_PATIENT: &str = "\
    SELECT p.id, p.clinic_id, p.patient_code, p.full_name, p.gender, p.age, p.age_recorded_on, \
           p.phone, p.address, c.opened_date, \
           EXISTS (SELECT 1 FROM patients o WHERE o.patient_code = p.patient_code \
                   AND o.id <> p.id AND o.deleted_at IS NULL) AS duplicate_code \
    FROM patients p LEFT JOIN case_files c ON c.patient_id = p.id \
    WHERE p.deleted_at IS NULL";

fn record(row: &Row) -> rusqlite::Result<PatientRecord> {
    Ok(PatientRecord {
        id: row.get("id")?,
        clinic_id: row.get("clinic_id")?,
        patient_code: row.get("patient_code")?,
        full_name: row.get("full_name")?,
        gender: row.get("gender")?,
        age: row.get("age")?,
        age_recorded_on: row.get("age_recorded_on")?,
        phone: row.get("phone")?,
        address: row.get("address")?,
        opened_date: row.get("opened_date")?,
        duplicate_code: row.get("duplicate_code")?,
    })
}

fn optional(text: &str) -> Option<&str> {
    Some(text.trim()).filter(|t| !t.is_empty())
}

/// A 10-digit number becomes its digits. Anything else stays as typed, trimmed.
fn normalize_mobile(text: &str) -> Option<String> {
    let digits: String = text.chars().filter(char::is_ascii_digit).collect();
    let number = match digits.len() {
        12 => digits.strip_prefix("91"),
        11 => digits.strip_prefix('0'),
        _ => Some(digits.as_str()),
    };
    match number.filter(|n| n.len() == 10) {
        Some(number) => Some(number.into()),
        None => optional(text).map(Into::into),
    }
}

/// What a unit's codes start with.
fn unit_prefix(clinic_id: &str) -> Result<&'static str, CoreError> {
    match clinic_id {
        "vasna" => Ok("VAS"),
        "vadodara" => Ok("VAD"),
        _ => Err(CoreError::Internal),
    }
}

/// The code a typed lookup means, or None. Case, spaces, hyphens and leading zeros do not
/// matter, and digits alone are this unit's. A mobile number is too large for a u32.
fn parse_code(text: &str, unit_prefix: &str) -> Option<String> {
    let typed: String = text
        .chars()
        .filter(|c| !c.is_whitespace() && *c != '-')
        .collect::<String>()
        .to_ascii_uppercase();
    let (prefix, digits) = ["VAS", "VAD"]
        .iter()
        .find_map(|p| typed.strip_prefix(p).map(|digits| (*p, digits)))
        .unwrap_or((unit_prefix, &typed));
    // parse alone would also take a plus sign.
    if !digits.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    Some(format!("{prefix}-{:04}", digits.parse::<u32>().ok()?))
}

fn patients(
    db: &Connection,
    sql: &str,
    params: impl Params,
) -> Result<Vec<PatientRecord>, CoreError> {
    let mut query = db.prepare(sql)?;
    let rows = query.query_map(params, record)?;
    Ok(rows.collect::<Result<_, _>>()?)
}

/// None when the patient is trashed or has not arrived.
pub(crate) fn patient_by_id(db: &Connection, id: &str) -> Result<Option<PatientRecord>, CoreError> {
    let mut query = db.prepare_cached(&format!("{SELECT_PATIENT} AND p.id = ?1"))?;
    Ok(query.query_row([id], record).optional()?)
}

/// A name's words in lowercase. Only ASCII punctuation splits, so Gujarati vowel signs stay.
fn words(name: &str) -> Vec<String> {
    name.to_lowercase()
        .split(|c: char| c.is_whitespace() || c.is_ascii_punctuation())
        .filter(|word| !word.is_empty())
        .map(Into::into)
        .collect()
}

/// One key for the usual spellings of a lowercase word of a name: shah and sha, bhavana and
/// bhavna.
fn word_key(word: &str) -> String {
    // rameshbhai is ramesh, but a stem under three letters is part of the name, as in ruben.
    let stem = ["bhai", "ben"]
        .iter()
        .find_map(|suffix| word.strip_suffix(suffix))
        .filter(|stem| stem.chars().count() >= 3)
        .unwrap_or(word);
    let spelled = stem
        .replace('w', "v")
        .replace("ee", "i")
        .replace("oo", "u")
        .replace("ou", "au");
    let mut letters: Vec<char> = spelled
        .chars()
        .enumerate()
        .filter(|&(i, c)| i == 0 || c != 'h')
        .map(|(i, c)| if i > 0 && c == 'y' { 'i' } else { c })
        .collect();
    letters.dedup();
    let last = letters.len().saturating_sub(1);
    letters
        .into_iter()
        .enumerate()
        .filter(|&(i, c)| c != 'a' || i == 0 || i == last)
        .map(|(_, c)| c)
        .collect()
}

/// The same words, or one name of two words or more inside the other, counting repeats.
/// Both are sorted.
fn same_or_part(a: &[String], b: &[String]) -> bool {
    let (short, long) = if a.len() <= b.len() { (a, b) } else { (b, a) };
    let mut rest = long.iter();
    a == b || (short.len() >= 2 && short.iter().all(|word| rest.any(|other| other == word)))
}

/// How close a stored name is to the typed one, both as sorted words: 0 the same words,
/// 1 a part-name, 2 a similar spelling.
fn tier(typed: &[String], stored: &[String]) -> Option<u8> {
    if typed == stored {
        return Some(0);
    }
    // A single word warns only on a whole one-word name.
    if typed.len() < 2 {
        return None;
    }
    if same_or_part(typed, stored) {
        return Some(1);
    }
    let keys = |words: &[String]| {
        let mut keys: Vec<String> = words.iter().map(|word| word_key(word)).collect();
        keys.sort();
        keys
    };
    same_or_part(&keys(typed), &keys(stored)).then_some(2)
}

/// A patient's id with the UTC instant of their last visit.
type Found = (String, Option<String>);

/// Every patient that is not trashed, as `ranked` reads them.
const CANDIDATES: &str = "\
    SELECT p.id, p.patient_code, p.full_name FROM patients p WHERE p.deleted_at IS NULL";

/// The patients of `sql`, which starts with `CANDIDATES`, that `rank` accepts: the lowest rank
/// first, then the newest last visit by India date (the registration date when there is none),
/// then VAD before VAS and the code's number as a number, then the name.
fn ranked(
    db: &Connection,
    sql: &str,
    params: impl Params,
    mut rank: impl FnMut(&Row) -> rusqlite::Result<Option<u8>>,
) -> Result<Vec<Found>, CoreError> {
    let mut query = db.prepare(sql)?;
    let mut rows = query.query(params)?;
    let mut matches = Vec::new();
    while let Some(row) = rows.next()? {
        let Some(rank) = rank(row)? else { continue };
        let code: Option<String> = row.get(1)?;
        let code = code.as_deref().and_then(|code| code.split_once('-'));
        let code = code.map(|(unit, number)| (unit.to_string(), number.parse::<u64>().ok()));
        let name = row.get::<_, String>(2)?.to_lowercase();
        matches.push((rank, code, name, row.get::<_, String>(0)?));
    }
    let ids: Vec<&str> = matches.iter().map(|(.., id)| id.as_str()).collect();
    let visits = last_visits(db, &ids)?;
    let mut matches: Vec<_> = matches
        .into_iter()
        .zip(visits)
        .map(|((rank, code, name, id), (instant, day))| {
            (rank, Reverse(day), code, name, id, instant)
        })
        .collect();
    matches.sort();
    Ok(matches
        .into_iter()
        .map(|(.., id, instant)| (id, instant))
        .collect())
}

/// Above this many patients their last visits are read in one pass over all case files.
const ONE_BY_ONE: usize = 5_000;

/// A patient's last visit as a UTC instant, and the day they are ordered by: that visit's date in
/// India (330 minutes on), or the registration date when there is none.
type LastVisit = (Option<String>, Option<String>);

/// The last visit of each of these patients, in the same order.
fn last_visits(db: &Connection, ids: &[&str]) -> Result<Vec<LastVisit>, CoreError> {
    let mut visits = vec![LastVisit::default(); ids.len()];
    // Each look for one patient jumps about the file, so for a letter that matches half of them
    // one pass is many times faster, and for a few it is many times slower.
    if ids.len() <= ONE_BY_ONE {
        let mut query = db.prepare(
            "SELECT max(v.visit_date), \
                    coalesce(date(max(v.visit_date), '+330 minutes'), c.opened_date) \
             FROM case_files c LEFT JOIN visits v \
                  ON v.case_file_id = c.id AND v.deleted_at IS NULL \
             WHERE c.patient_id = ?1 GROUP BY c.id",
        )?;
        for (id, visit) in ids.iter().zip(&mut visits) {
            // A patient whose case file has not arrived gives no row.
            if let Some(row) = query.query([id])?.next()? {
                *visit = (row.get(0)?, row.get(1)?);
            }
        }
    } else {
        let mut query = db.prepare(
            "SELECT case_file_id, max(visit_date), date(max(visit_date), '+330 minutes') \
             FROM visits WHERE deleted_at IS NULL GROUP BY case_file_id",
        )?;
        let mut rows = query.query([])?;
        let mut newest: HashMap<String, LastVisit> = HashMap::new();
        while let Some(row) = rows.next()? {
            newest.insert(row.get(0)?, (row.get(1)?, row.get(2)?));
        }
        let wanted: HashMap<&str, usize> = ids.iter().copied().zip(0..).collect();
        let mut query = db.prepare("SELECT patient_id, id, opened_date FROM case_files")?;
        let mut rows = query.query([])?;
        while let Some(row) = rows.next()? {
            let patient = row.get_ref(0)?.as_str().map_err(rusqlite::Error::from)?;
            let Some(&at) = wanted.get(patient) else {
                continue;
            };
            let case_file = row.get_ref(1)?.as_str().map_err(rusqlite::Error::from)?;
            let (instant, day) = newest.remove(case_file).unwrap_or_default();
            visits[at] = (instant, day.or(row.get(2)?));
        }
    }
    Ok(visits)
}

/// The full rows of these patients, in this order.
fn case_file_rows(
    db: &Connection,
    found: impl IntoIterator<Item = Found>,
) -> Result<Vec<CaseFileRow>, CoreError> {
    let mut query = db.prepare(&format!("{SELECT_PATIENT} AND p.id = ?1"))?;
    found
        .into_iter()
        .map(|(id, last_visit)| {
            Ok(CaseFileRow {
                patient: query.query_row([id], record)?,
                last_visit,
            })
        })
        .collect()
}

/// A typed word of a search, with its spelling key when it has 3 characters or more.
type TypedWord = (String, Option<String>);

/// True when each of `typed` words can take a different one of `stored` words that `fits` it.
/// Taking the first that fits is wrong: typed "sh shah" against "Shah Shilpa", "sh" must leave
/// "Shah". Trying every choice takes factorial time on a name of repeated words, with the database
/// locked, so an earlier word is moved on instead (augmenting paths).
fn all_take(typed: usize, stored: usize, fits: &dyn Fn(usize, usize) -> bool) -> bool {
    fn take(
        word: usize,
        fits: &dyn Fn(usize, usize) -> bool,
        held: &mut [Option<usize>],
        seen: &mut [bool],
    ) -> bool {
        (0..held.len()).any(|other| {
            if seen[other] || !fits(word, other) {
                return false;
            }
            seen[other] = true;
            let free = held[other].is_none_or(|holder| take(holder, fits, held, seen));
            if free {
                held[other] = Some(word);
            }
            free
        })
    }
    let mut held = vec![None; stored];
    typed <= stored && (0..typed).all(|word| take(word, fits, &mut held, &mut vec![false; stored]))
}

/// How well a stored name fits a search: 0 every typed word is a whole word of it, 1 a word's
/// start, 2 some only spelled alike. `keys` keeps each word's key for the length of one search.
fn name_rank(typed: &[TypedWord], name: &str, keys: &mut HashMap<String, String>) -> Option<u8> {
    let stored = words(name);
    (0..3).find(|&rank| {
        // Only the last rank needs keys, and most names are settled before it.
        if rank == 2 {
            for word in &stored {
                if !keys.contains_key(word) {
                    keys.insert(word.clone(), word_key(word));
                }
            }
        }
        all_take(typed.len(), stored.len(), &|i, j| {
            let (word, key) = &typed[i];
            match rank {
                0 => stored[j] == *word,
                1 => stored[j].starts_with(word),
                _ => {
                    stored[j].starts_with(word)
                        || key
                            .as_ref()
                            .is_some_and(|key| keys.get(&stored[j]) == Some(key))
                }
            }
        })
    })
}

/// The form's values as they are stored.
struct Cleaned<'a> {
    name: String,
    gender: &'a str,
    age: Option<i64>,
    phone: Option<String>,
    address: Option<&'a str>,
}

/// Every rule for typed patient details. The limits are the Worker's (worker/src/schema.ts),
/// in UTF-16 units: a longer value could never sync. `age` is apart, as an edit may ignore it.
fn clean(input: &PatientInput, age: Option<i64>) -> Result<Cleaned<'_>, CoreError> {
    let cleaned = Cleaned {
        name: input
            .full_name
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" "),
        gender: &input.gender,
        age,
        phone: normalize_mobile(&input.phone),
        address: optional(&input.address),
    };
    let fits = |text: Option<&str>, limit| text.is_none_or(|t| t.encode_utf16().count() <= limit);
    let valid = !cleaned.name.is_empty()
        && matches!(cleaned.gender, "male" | "female" | "other")
        && cleaned.age.is_none_or(|age| (0..=120).contains(&age))
        && fits(Some(&cleaned.name), 200)
        && fits(cleaned.phone.as_deref(), 64)
        && fits(cleaned.address, 1000);
    valid.then_some(cleaned).ok_or(CoreError::Internal)
}

impl ClinicCore {
    /// Adds a patient and their one case file, and returns the patient's id.
    pub fn register_patient(&self, input: &PatientInput) -> Result<String, CoreError> {
        let meta = self.new_row_meta()?;
        let prefix = unit_prefix(&meta.clinic_id)?;
        let patient = clean(input, input.age)?;
        let today = ist_today();

        let mut db = self.db();
        let tx = db.transaction()?;
        // Trashed patients count too, so a number is never given out again (D-16). A number this
        // long was not written by this app, and SQLite's largest would leave no next one.
        let last: i64 = tx.query_row(
            "SELECT coalesce(max(CAST(substr(patient_code, 5) AS INTEGER)), 0) \
             FROM patients WHERE patient_code GLOB ?1 \
             AND CAST(substr(patient_code, 5) AS INTEGER) < 1000000000",
            [format!("{prefix}-[0-9]*")],
            |r| r.get(0),
        )?;
        // 4 is a minimum width, so 9999 is followed by 10000.
        let code = format!("{prefix}-{:04}", last + 1);
        tx.execute(
            "INSERT INTO patients (id, clinic_id, updated_at, patient_code, full_name, phone, age, \
             age_recorded_on, gender, address) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![
                meta.id,
                meta.clinic_id,
                meta.updated_at,
                code,
                patient.name,
                patient.phone,
                patient.age,
                patient.age.map(|_| &today),
                patient.gender,
                patient.address,
            ],
        )?;
        tx.execute(
            "INSERT INTO case_files (id, clinic_id, updated_at, patient_id, opened_date) \
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![
                Uuid::new_v4().to_string(),
                meta.clinic_id,
                meta.updated_at,
                meta.id,
                today,
            ],
        )?;
        tx.commit()?;
        Ok(meta.id)
    }

    /// Writes the whole form: `edit_patient` with every field touched.
    pub fn update_patient(
        &self,
        id: &str,
        input: &PatientInput,
        keep_age: bool,
    ) -> Result<(), CoreError> {
        self.edit_patient(id, input, keep_age, &Untouched::default())
    }

    /// Changes a patient's details, never the code or the unit. With `keep_age` the stored age
    /// and its date stay, and `input.age` is not read; the `untouched` fields stay as stored too,
    /// so the other unit's correction survives a form opened before it. A save that changes no value writes
    /// nothing, so it can never beat the other unit's edit. A trashed patient takes the change
    /// too and stays trashed, so a form open when the delete arrived saves.
    pub fn edit_patient(
        &self,
        id: &str,
        input: &PatientInput,
        keep_age: bool,
        untouched: &Untouched,
    ) -> Result<(), CoreError> {
        // Only for the session check: a locked app changes nothing.
        self.new_row_meta()?;
        let patient = clean(input, input.age.filter(|_| !keep_age))?;
        let db = self.db();
        // IS NOT, because these values can be null.
        let changed = db.execute(
            concat!(
                "UPDATE patients SET full_name = CASE WHEN ?10 THEN full_name ELSE ?2 END, \
                 phone = CASE WHEN ?12 THEN phone ELSE ?3 END, \
                 gender = CASE WHEN ?11 THEN gender ELSE ?4 END, \
                 address = CASE WHEN ?13 THEN address ELSE ?5 END, \
                 age = CASE WHEN ?6 THEN age ELSE ?7 END, \
                 age_recorded_on = CASE WHEN ?6 THEN age_recorded_on ELSE ?8 END, \
                 updated_at = ",
                newer_stamp!("?9", "updated_at"),
                ", sync_status = 'pending' \
                 WHERE id = ?1 \
                 AND ((NOT ?10 AND full_name IS NOT ?2) OR (NOT ?12 AND phone IS NOT ?3) \
                      OR (NOT ?11 AND gender IS NOT ?4) OR (NOT ?13 AND address IS NOT ?5) \
                      OR (NOT ?6 AND (age IS NOT ?7 OR age_recorded_on IS NOT ?8)))"
            ),
            params![
                id,
                patient.name,
                patient.phone,
                patient.gender,
                patient.address,
                keep_age,
                patient.age,
                patient.age.map(|_| ist_today()),
                now_utc(),
                untouched.name,
                untouched.gender,
                untouched.phone,
                untouched.address,
            ],
        )?;
        // No row changed: nothing differs, or there is no such patient to edit.
        if changed == 0
            && !db.query_row(
                "SELECT EXISTS (SELECT 1 FROM patients WHERE id = ?1)",
                [id],
                |r| r.get::<_, bool>(0),
            )?
        {
            return Err(CoreError::Internal);
        }
        Ok(())
    }

    /// One patient that is not trashed. A trashed one fails with `InTrash`.
    pub fn get_patient(&self, id: &str) -> Result<PatientRecord, CoreError> {
        // Only for the session check: a locked app answers nothing.
        self.new_row_meta()?;
        let db = self.db();
        if let Some(patient) = patient_by_id(&db, id)? {
            return Ok(patient);
        }
        let trashed = db.query_row(
            "SELECT EXISTS (SELECT 1 FROM patients WHERE id = ?1 AND deleted_at IS NOT NULL)",
            [id],
            |r| r.get::<_, bool>(0),
        )?;
        Err(if trashed {
            CoreError::InTrash
        } else {
            CoreError::Internal
        })
    }

    /// Patients of both units who match the typed text. Spaces, hyphens and plus signs do not
    /// matter in a number. Digits are a code at both units, the logged-in unit's first, and from
    /// 4 on also a part of a mobile number. A code with its prefix is that code only, and
    /// anything else is words of a name.
    pub fn search_patients(&self, text: &str) -> Result<SearchResults, CoreError> {
        let unit = unit_prefix(&self.new_row_meta()?.clinic_id)?;
        let compact: String = text
            .chars()
            .filter(|c| !c.is_whitespace() && *c != '-' && *c != '+')
            .collect();
        let digits = compact.bytes().all(|b| b.is_ascii_digit());
        let mut codes: Vec<String> = parse_code(&compact, unit).into_iter().collect();
        if digits {
            let other = if unit == "VAS" { "VAD" } else { "VAS" };
            codes.extend(parse_code(&compact, other));
        }

        let db = self.db();
        let mut found: Vec<Found> = Vec::new();
        let sql = format!(
            "SELECT p.id, {LAST_VISIT} FROM patients p \
             LEFT JOIN case_files c ON c.patient_id = p.id \
             WHERE p.patient_code = ?1 AND p.deleted_at IS NULL \
             ORDER BY p.full_name COLLATE NOCASE, p.id"
        );
        let mut by_code = db.prepare(&sql)?;
        for code in &codes {
            for row in by_code.query_map([code], |r| Ok((r.get(0)?, r.get(1)?)))? {
                found.push(row?);
            }
        }
        if digits {
            if compact.len() >= 4
                && let Some(number) = normalize_mobile(&compact)
            {
                let sql = format!(
                    "{CANDIDATES} AND instr(replace(replace(replace(p.phone, ' ', ''), '-', ''), \
                     '+', ''), ?1) > 0"
                );
                let mut mobiles = ranked(&db, &sql, [number], |_| Ok(Some(0)))?;
                mobiles.retain(|(id, _)| found.iter().all(|(other, _)| other != id));
                found.append(&mut mobiles);
            }
        } else if codes.is_empty() {
            let typed: Vec<TypedWord> = words(text)
                .into_iter()
                .map(|word| {
                    let key = (word.chars().count() >= 3).then(|| word_key(&word));
                    (word, key)
                })
                .collect();
            if !typed.is_empty() {
                let mut keys = HashMap::new();
                found = ranked(&db, CANDIDATES, [], |row| {
                    Ok(name_rank(&typed, &row.get::<_, String>(2)?, &mut keys))
                })?;
            }
        }

        let more = found.len().saturating_sub(6);
        found.truncate(6);
        Ok(SearchResults {
            patients: case_file_rows(&db, found)?,
            more,
        })
    }

    /// One page of all case files, sorted over all of them. Descending turns the sorted column
    /// round; equal values keep the same order either way.
    pub fn list_case_files(&self, query: &CaseFileQuery) -> Result<Vec<CaseFileRow>, CoreError> {
        // Only for the session check: a locked app answers nothing.
        self.new_row_meta()?;
        // All fixed text: the page chooses among these and adds nothing to them.
        const PREFIX: &str = "substr(p.patient_code, 1, 3)";
        const NUMBER: &str = "CAST(substr(p.patient_code, 5) AS INTEGER)";
        // visit_date is UTC and opened_date is India's date, so a visit moves 330 minutes on.
        const DAY: &str = "coalesce(date(last_visit, '+330 minutes'), c.opened_date)";
        const NAME: &str = "p.full_name COLLATE NOCASE";
        let way = if query.descending { "DESC" } else { "ASC" };
        let code = format!("{PREFIX}, {NUMBER}, {NAME}, p.id");
        let order = match query.sort {
            CaseFileSort::Name => format!("{NAME} {way}, {code}"),
            CaseFileSort::Code => format!("{PREFIX} {way}, {NUMBER} {way}, {NAME}, p.id"),
            CaseFileSort::LastVisit => format!("{DAY} {way}, {code}"),
            CaseFileSort::Unit => format!("p.clinic_id {way}, {DAY} DESC, {code}"),
        };
        let sql = format!(
            "SELECT p.id, {LAST_VISIT} AS last_visit \
             FROM patients p LEFT JOIN case_files c ON c.patient_id = p.id \
             WHERE p.deleted_at IS NULL AND (?1 IS NULL OR p.clinic_id = ?1) \
             ORDER BY {order} LIMIT ?2 OFFSET ?3"
        );
        let db = self.db();
        let mut statement = db.prepare(&sql)?;
        let found = statement
            .query_map(params![query.unit, query.limit, query.offset], |r| {
                Ok((r.get(0)?, r.get(1)?))
            })?
            .collect::<Result<Vec<Found>, _>>()?;
        case_file_rows(&db, found)
    }

    /// Patients of either unit who may be the one being registered. It only reads.
    pub fn find_patient_matches(
        &self,
        name: &str,
        phone: &str,
    ) -> Result<PatientMatches, CoreError> {
        // Only for the session check: a locked app answers nothing.
        self.new_row_meta()?;
        let mobile = normalize_mobile(phone)
            .filter(|m| m.len() == 10 && m.bytes().all(|b| b.is_ascii_digit()));
        let db = self.db();
        let same_mobile = match mobile {
            Some(mobile) => {
                let sql = format!(
                    "{SELECT_PATIENT} AND p.phone = ?1 \
                     ORDER BY CAST(substr(p.patient_code, 5) AS INTEGER) DESC, p.id"
                );
                patients(&db, &sql, [mobile])?
            }
            None => Vec::new(),
        };

        let mut typed = words(name);
        typed.sort();
        let mut ranked = Vec::new();
        if !typed.is_empty() {
            // shortcut: scans every name per check, add a stored key column if it is slow past ~50k patients
            let mut query = db.prepare(
                "SELECT id, full_name, CAST(substr(patient_code, 5) AS INTEGER) \
                 FROM patients WHERE deleted_at IS NULL",
            )?;
            let mut rows = query.query([])?;
            while let Some(row) = rows.next()? {
                let id: String = row.get(0)?;
                let mut stored = words(&row.get::<_, String>(1)?);
                stored.sort();
                if let Some(tier) = tier(&typed, &stored)
                    && !same_mobile.iter().any(|p| p.id == id)
                {
                    let number: Option<i64> = row.get(2)?;
                    ranked.push((tier, Reverse(number), id));
                }
            }
        }
        ranked.sort();

        let more_similar = ranked.len().saturating_sub(5);
        let sql = format!("{SELECT_PATIENT} AND p.id = ?1");
        let mut similar_name = Vec::new();
        for (_, _, id) in ranked.into_iter().take(5) {
            similar_name.extend(patients(&db, &sql, [id])?);
        }
        Ok(PatientMatches {
            same_mobile,
            similar_name,
            more_similar,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::auth::service::tests::{Fake, Folder, PASSWORD, code, start};

    /// A PC set up for one unit, with none of the fake server's records.
    fn pc(unit: &'static str) -> (Folder, ClinicCore) {
        let (folder, server) = (Folder::new(), Fake::new());
        *server.clinic_id.lock().unwrap() = unit;
        let core = start(&folder, &server);
        core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
        core.finish_setup().unwrap();
        sql(
            &core,
            "DELETE FROM patients; DELETE FROM case_files; DELETE FROM visits",
        );
        (folder, core)
    }

    fn sql(core: &ClinicCore, batch: &str) {
        core.db().execute_batch(batch).unwrap();
    }

    fn text(core: &ClinicCore, query: &str) -> String {
        core.db().query_row(query, [], |r| r.get(0)).unwrap()
    }

    fn row_counts(core: &ClinicCore) -> String {
        text(
            core,
            "SELECT (SELECT count(*) FROM patients) || ' ' || (SELECT count(*) FROM case_files)",
        )
    }

    /// A row as another PC, or an earlier day, would have left it.
    fn insert(core: &ClinicCore, id: &str, patient_code: Option<&str>, trashed: bool) {
        core.db()
            .execute(
                "INSERT INTO patients (id, clinic_id, updated_at, deleted_at, patient_code, \
                 full_name, gender) VALUES (?1, 'vasna', 't', ?2, ?3, 'Old Row', 'male')",
                params![id, trashed.then_some("t"), patient_code],
            )
            .unwrap();
    }

    fn input(name: &str) -> PatientInput {
        PatientInput {
            full_name: name.into(),
            gender: "female".into(),
            age: None,
            phone: String::new(),
            address: String::new(),
        }
    }

    fn register(core: &ClinicCore, input: &PatientInput) -> PatientRecord {
        let id = core.register_patient(input).unwrap();
        core.get_patient(&id).unwrap()
    }

    fn next_code(core: &ClinicCore) -> String {
        register(core, &input("Test Patient")).patient_code.unwrap()
    }

    fn refused(core: &ClinicCore, input: &PatientInput, label: &str) {
        let before = row_counts(core);
        assert_eq!(code(core.register_patient(input)), "internal", "{label}");
        assert_eq!(row_counts(core), before, "{label}");
    }

    #[test]
    fn a_name_and_a_gender_make_one_pending_patient_and_one_case_file() {
        let (_folder, core) = pc("vasna");
        let patient = register(&core, &input("Test Patient"));
        assert_eq!(row_counts(&core), "1 1");
        assert_eq!(patient.clinic_id, "vasna");
        assert_eq!(patient.age, None);
        assert_eq!(patient.age_recorded_on, None);
        assert_eq!(patient.phone, None);
        assert_eq!(patient.address, None);
        assert_eq!(patient.opened_date, Some(ist_today()));
        assert!(!patient.duplicate_code);
        assert_eq!(
            text(
                &core,
                "SELECT p.clinic_id || ' ' || p.sync_status || ' ' || c.clinic_id || ' ' \
                 || c.sync_status || ' ' || (p.updated_at = c.updated_at) || ' ' || (p.id <> c.id) \
                 FROM patients p JOIN case_files c ON c.patient_id = p.id"
            ),
            "vasna pending vasna pending 1 1"
        );
    }

    #[test]
    fn each_unit_counts_its_own_codes() {
        let (_folder, core) = pc("vasna");
        assert_eq!(next_code(&core), "VAS-0001");
        assert_eq!(next_code(&core), "VAS-0002");
        let (_folder, core) = pc("vadodara");
        insert(&core, "pulled", Some("VAS-0007"), false);
        let patient = register(&core, &input("Test Patient"));
        assert_eq!(patient.patient_code.as_deref(), Some("VAD-0001"));
        assert_eq!(patient.clinic_id, "vadodara");
    }

    #[test]
    fn codes_grow_past_9999() {
        let (_folder, core) = pc("vasna");
        insert(&core, "old", Some("VAS-9999"), false);
        assert_eq!(next_code(&core), "VAS-10000");
        assert_eq!(next_code(&core), "VAS-10001");
    }

    #[test]
    fn a_trashed_patients_number_is_not_given_out_again() {
        let (_folder, core) = pc("vasna");
        insert(&core, "kept", Some("VAS-0001"), false);
        insert(&core, "trashed", Some("VAS-0005"), true);
        assert_eq!(next_code(&core), "VAS-0006");
    }

    #[test]
    fn rows_without_a_code_of_this_form_do_not_affect_numbering() {
        let (_folder, core) = pc("vasna");
        insert(&core, "none", None, false);
        insert(&core, "short", Some("VS-001"), false);
        assert_eq!(next_code(&core), "VAS-0001");
    }

    #[test]
    fn the_name_loses_extra_spaces_and_keeps_its_capitals() {
        let (_folder, core) = pc("vasna");
        let patient = register(&core, &input("  asha   PATEL "));
        assert_eq!(patient.full_name, "asha PATEL");
        for blank in ["", "   "] {
            refused(&core, &input(blank), blank);
        }
    }

    #[test]
    fn length_limits_count_utf16_units_as_the_server_does() {
        let (_folder, core) = pc("vasna");
        type Field = fn(&mut PatientInput, String);
        let fields: [(&str, Field, usize); 3] = [
            ("name", |i, v| i.full_name = v, 200),
            ("mobile", |i, v| i.phone = v, 64),
            ("address", |i, v| i.address = v, 1000),
        ];
        for (label, set, limit) in fields {
            // One emoji is two units.
            for longest in ["x".repeat(limit), "😀".repeat(limit / 2)] {
                let mut fits = input("Test Patient");
                set(&mut fits, longest.clone());
                core.register_patient(&fits).expect(label);
                let mut too_long = input("Test Patient");
                set(&mut too_long, longest + "x");
                refused(&core, &too_long, label);
            }
        }
    }

    #[test]
    fn an_age_from_0_to_120_is_dated_today_and_others_are_refused() {
        let (_folder, core) = pc("vasna");
        for age in [0, 120] {
            let patient = register(
                &core,
                &PatientInput {
                    age: Some(age),
                    ..input("Test Patient")
                },
            );
            assert_eq!(patient.age, Some(age));
            assert_eq!(patient.age_recorded_on, Some(ist_today()));
        }
        for age in [-1, 121] {
            let mut bad = input("Test Patient");
            bad.age = Some(age);
            refused(&core, &bad, "age");
        }
    }

    #[test]
    fn a_gender_outside_the_three_values_is_refused() {
        let (_folder, core) = pc("vasna");
        for gender in ["male", "female", "other"] {
            let mut good = input("Test Patient");
            good.gender = gender.into();
            assert_eq!(register(&core, &good).gender, gender);
        }
        for gender in ["", "Female", "f"] {
            let mut bad = input("Test Patient");
            bad.gender = gender.into();
            refused(&core, &bad, gender);
        }
    }

    #[test]
    fn a_ten_digit_mobile_is_stored_as_digits_and_anything_else_as_typed() {
        let (_folder, core) = pc("vasna");
        for (typed, stored) in [
            ("98765 43210", Some("9876543210")),
            ("+91 98765-43210", Some("9876543210")),
            ("09876543210", Some("9876543210")),
            ("079-2658 1234", Some("7926581234")),
            (" 12345 ", Some("12345")),
            ("0091 98765 43210", Some("0091 98765 43210")),
            ("same as Asha", Some("same as Asha")),
            ("   ", None),
        ] {
            let mut with_mobile = input("Test Patient");
            with_mobile.phone = typed.into();
            assert_eq!(
                register(&core, &with_mobile).phone.as_deref(),
                stored,
                "{typed}"
            );
        }
    }

    #[test]
    fn the_address_keeps_its_line_breaks_and_loses_outer_spaces() {
        let (_folder, core) = pc("vasna");
        let mut with_address = input("Test Patient");
        with_address.address = "  1 Test Road\nSecond  line \n ".into();
        assert_eq!(
            register(&core, &with_address).address.as_deref(),
            Some("1 Test Road\nSecond  line")
        );
    }

    #[test]
    fn a_failed_case_file_leaves_no_patient() {
        let (_folder, core) = pc("vasna");
        sql(
            &core,
            "CREATE TRIGGER broken BEFORE INSERT ON case_files BEGIN SELECT RAISE(ABORT, 'broken'); END",
        );
        assert_eq!(
            code(core.register_patient(&input("Test Patient"))),
            "database"
        );
        assert_eq!(row_counts(&core), "0 0");
    }

    #[test]
    fn the_same_name_and_mobile_twice_are_two_patients() {
        let (_folder, core) = pc("vasna");
        let mut twin = input("Test Patient");
        twin.phone = "9876543210".into();
        let (first, second) = (register(&core, &twin), register(&core, &twin));
        assert_ne!(first.id, second.id);
        assert_ne!(first.patient_code, second.patient_code);
        assert_eq!(row_counts(&core), "2 2");
    }

    #[test]
    fn an_unknown_or_trashed_patient_cannot_be_read() {
        let (_folder, core) = pc("vasna");
        insert(&core, "trashed", Some("VAS-0001"), true);
        assert_eq!(code(core.get_patient("nobody")), "internal");
        assert_eq!(code(core.get_patient("trashed")), "in_trash");
    }

    #[test]
    fn a_patient_whose_case_file_has_not_arrived_has_no_opened_date() {
        let (_folder, core) = pc("vasna");
        insert(&core, "pulled", Some("VAS-0001"), false);
        assert_eq!(core.get_patient("pulled").unwrap().opened_date, None);
    }

    #[test]
    fn a_shared_code_is_flagged_while_both_patients_are_kept() {
        let (_folder, core) = pc("vasna");
        insert(&core, "one", Some("VAS-0001"), false);
        insert(&core, "two", Some("VAS-0001"), false);
        assert!(core.get_patient("one").unwrap().duplicate_code);
        sql(
            &core,
            "UPDATE patients SET deleted_at = 't' WHERE id = 'two'",
        );
        assert!(!core.get_patient("one").unwrap().duplicate_code);
    }

    #[test]
    fn a_typed_code_is_read_in_any_case_with_or_without_prefix_spaces_and_zeros() {
        let read = |typed: &str| parse_code(typed, "VAS");
        for (typed, code) in [
            ("VAS-12", "VAS-0012"),
            ("vas 12", "VAS-0012"),
            ("vas12", "VAS-0012"),
            ("VAS-0012", "VAS-0012"),
            ("12", "VAS-0012"),
            (" 0012 ", "VAS-0012"),
            ("VAD-3", "VAD-0003"),
            ("10000", "VAS-10000"),
        ] {
            assert_eq!(read(typed).as_deref(), Some(code), "{typed}");
        }
        for typed in ["", "   ", "VAS", "Ramesh", "12a", "9876543210"] {
            assert_eq!(read(typed), None, "{typed}");
        }
        assert_eq!(parse_code("12", "VAD").as_deref(), Some("VAD-0012"));
    }

    #[test]
    fn a_locked_app_reads_and_writes_no_patient() {
        let (folder, core) = pc("vasna");
        let id = core.register_patient(&input("Test Patient")).unwrap();
        drop(core);
        let core = start(&folder, &Fake::new());
        assert_eq!(code(core.get_patient(&id)), "internal");
        assert_eq!(code(core.search_patients("1")), "internal");
        let list = CaseFileQuery {
            unit: None,
            sort: CaseFileSort::Name,
            descending: false,
            offset: 0,
            limit: 50,
        };
        assert_eq!(code(core.list_case_files(&list)), "internal");
        assert_eq!(
            code(core.find_patient_matches("Test Patient", "")),
            "internal"
        );
        refused(&core, &input("Test Patient"), "locked");
        assert_eq!(
            code(core.update_patient(&id, &input("Other Name"), false)),
            "internal"
        );
        assert_eq!(
            text(&core, "SELECT full_name FROM patients"),
            "Test Patient"
        );
    }

    /// The ids a search shows, in order.
    fn searched(core: &ClinicCore, text: &str) -> Vec<String> {
        let found = core.search_patients(text).unwrap();
        found.patients.into_iter().map(|p| p.patient.id).collect()
    }

    #[test]
    fn digits_find_that_number_at_both_units_and_a_prefix_only_that_code() {
        let (_folder, core) = pc("vasna");
        insert(&core, "vad", Some("VAD-0012"), false);
        insert(&core, "vas", Some("VAS-0012"), false);
        insert(&core, "three", Some("VAD-0003"), false);
        insert(&core, "other-three", Some("VAS-0003"), false);
        for typed in ["12", " 0012 ", "1-2", "+12"] {
            assert_eq!(searched(&core, typed), ["vas", "vad"], "{typed}");
        }
        for typed in ["VAS-12", "vas 12", "VAS12"] {
            assert_eq!(searched(&core, typed), ["vas"], "{typed}");
        }
        assert_eq!(searched(&core, "vad 3"), ["three"]);
        for typed in ["", " - ", "VAS", "12a", "9876543210", "99"] {
            assert!(searched(&core, typed).is_empty(), "{typed}");
        }
        let (_folder, core) = pc("vadodara");
        insert(&core, "vas", Some("VAS-0012"), false);
        insert(&core, "vad", Some("VAD-0012"), false);
        assert_eq!(searched(&core, "12"), ["vad", "vas"]);
    }

    #[test]
    fn a_shared_code_shows_both_tagged_and_six_show_with_the_rest_counted() {
        let (_folder, core) = pc("vasna");
        insert(&core, "b", Some("VAS-0001"), false);
        insert(&core, "a", Some("VAS-0001"), false);
        insert(&core, "trashed", Some("VAS-0001"), true);
        let found = core.search_patients("VAS-1").unwrap();
        let tagged: Vec<(&str, bool)> = found
            .patients
            .iter()
            .map(|p| (p.patient.id.as_str(), p.patient.duplicate_code))
            .collect();
        assert_eq!((tagged, found.more), (vec![("a", true), ("b", true)], 0));
        for n in 0..6 {
            insert(&core, &format!("c{n}"), Some("VAS-0001"), false);
        }
        let found = core.search_patients("VAS-1").unwrap();
        assert_eq!((found.patients.len(), found.more), (6, 2));
    }

    #[test]
    fn a_result_has_the_newest_visit_that_is_not_trashed_from_either_unit() {
        let (_folder, core) = pc("vasna");
        let patient = register(&core, &input("Test Patient"));
        let last = || {
            let mut found = core.search_patients("1").unwrap();
            found.patients.remove(0).last_visit
        };
        assert_eq!(last(), None);
        sql(
            &core,
            "INSERT INTO visits (id, clinic_id, updated_at, deleted_at, case_file_id, visit_date) \
             SELECT v.column1, v.column2, 't', v.column3, c.id, v.column4 FROM case_files c, \
             (VALUES ('old', 'vasna', NULL, '2026-12-01T05:00:00.000Z'), \
                     ('new', 'vadodara', NULL, '2026-12-20T05:00:00.000Z'), \
                     ('gone', 'vasna', 't', '2026-12-25T05:00:00.000Z')) v",
        );
        assert_eq!(last().as_deref(), Some("2026-12-20T05:00:00.000Z"));
        let found = serde_json::to_value(core.search_patients("1").unwrap()).unwrap();
        assert_eq!(found["more"], 0);
        assert_eq!(found["patients"][0]["id"], patient.id.as_str());
        assert_eq!(found["patients"][0]["patientCode"], "VAS-0001");
        assert_eq!(
            found["patients"][0]["lastVisit"],
            "2026-12-20T05:00:00.000Z"
        );
        // A pulled patient whose case file has not arrived has none.
        insert(&core, "pulled", Some("VAS-0007"), false);
        let found = core.search_patients("7").unwrap();
        assert_eq!(found.patients[0].last_visit, None);
    }

    /// Every column of every patient and case file, to tell that nothing changed.
    fn stored(core: &ClinicCore) -> String {
        text(
            core,
            "SELECT (SELECT coalesce(group_concat(quote(id) || quote(clinic_id) || quote(updated_at) \
                    || quote(patient_code) || quote(full_name) || quote(phone) || quote(age) \
                    || quote(age_recorded_on) || quote(gender) || quote(address) \
                    || quote(deleted_at) || quote(sync_status)), '') FROM patients) \
             || (SELECT coalesce(group_concat(quote(id) || quote(clinic_id) || quote(updated_at) \
                    || quote(patient_id) || quote(opened_date) || quote(sync_status)), '') \
                 FROM case_files)",
        )
    }

    /// A patient aged 40, typed long ago and since uploaded.
    fn synced(core: &ClinicCore) -> String {
        let id = core.register_patient(&input("Test Patient")).unwrap();
        sql(
            core,
            "UPDATE patients SET age = 40, age_recorded_on = '2020-01-05', \
             updated_at = '2020-01-05T00:00:00.000Z', sync_status = 'synced'; \
             UPDATE case_files SET sync_status = 'synced'",
        );
        id
    }

    #[test]
    fn an_edit_changes_the_details_and_marks_the_patient_to_be_sent() {
        let (_folder, core) = pc("vasna");
        let id = synced(&core);
        let case_file = text(
            &core,
            "SELECT quote(id) || updated_at || sync_status FROM case_files",
        );
        let edited = PatientInput {
            full_name: "  New   Name ".into(),
            gender: "other".into(),
            age: Some(7),
            phone: "+91 98765-43210".into(),
            address: " 2 New Road \n".into(),
        };
        core.update_patient(&id, &edited, true).unwrap();
        let patient = core.get_patient(&id).unwrap();
        assert_eq!(patient.full_name, "New Name");
        assert_eq!(patient.gender, "other");
        assert_eq!(patient.phone.as_deref(), Some("9876543210"));
        assert_eq!(patient.address.as_deref(), Some("2 New Road"));
        assert_eq!(patient.patient_code.as_deref(), Some("VAS-0001"));
        assert_eq!(patient.clinic_id, "vasna");
        assert_eq!(
            text(
                &core,
                "SELECT sync_status || ' ' || (updated_at > '2020-01-05T00:00:00.000Z') FROM patients"
            ),
            "pending 1"
        );
        assert_eq!(
            text(
                &core,
                "SELECT quote(id) || updated_at || sync_status FROM case_files"
            ),
            case_file
        );
    }

    #[test]
    fn an_edit_at_one_unit_keeps_the_other_units_code_and_unit() {
        let (_folder, core) = pc("vasna");
        insert(&core, "other", Some("VAD-0007"), false);
        sql(&core, "UPDATE patients SET clinic_id = 'vadodara'");
        core.update_patient("other", &input("New Name"), false)
            .unwrap();
        let patient = core.get_patient("other").unwrap();
        assert_eq!(patient.full_name, "New Name");
        assert_eq!(patient.patient_code.as_deref(), Some("VAD-0007"));
        assert_eq!(patient.clinic_id, "vadodara");
    }

    #[test]
    fn a_kept_age_keeps_its_date_whatever_the_input_holds() {
        let (_folder, core) = pc("vasna");
        let id = synced(&core);
        for age in [None, Some(7), Some(200)] {
            let mut edited = input("Test Patient");
            (edited.age, edited.address) = (age, "2 New Road".into());
            core.update_patient(&id, &edited, true).unwrap();
            let patient = core.get_patient(&id).unwrap();
            assert_eq!(patient.address.as_deref(), Some("2 New Road"));
            assert_eq!(patient.age, Some(40), "{age:?}");
            assert_eq!(patient.age_recorded_on.as_deref(), Some("2020-01-05"));
        }
    }

    #[test]
    fn a_changed_age_is_dated_today_and_a_cleared_one_clears_both() {
        let (_folder, core) = pc("vasna");
        let id = synced(&core);
        for (age, date) in [(Some(45), Some(ist_today())), (None, None)] {
            let mut edited = input("Test Patient");
            edited.age = age;
            core.update_patient(&id, &edited, false).unwrap();
            let patient = core.get_patient(&id).unwrap();
            assert_eq!((patient.age, patient.age_recorded_on), (age, date));
        }
    }

    #[test]
    fn a_refused_edit_leaves_the_patient_as_it_was() {
        let (_folder, core) = pc("vasna");
        let id = synced(&core);
        let before = stored(&core);
        type Change = fn(&mut PatientInput);
        let bad: [(&str, Change); 6] = [
            ("name", |i| i.full_name = "  ".into()),
            ("long name", |i| i.full_name = "x".repeat(201)),
            ("gender", |i| i.gender = "f".into()),
            ("age", |i| i.age = Some(121)),
            ("mobile", |i| i.phone = "x".repeat(65)),
            ("address", |i| i.address = "x".repeat(1001)),
        ];
        for (label, change) in bad {
            let mut edited = input("New Name");
            change(&mut edited);
            assert_eq!(
                code(core.update_patient(&id, &edited, false)),
                "internal",
                "{label}"
            );
            assert_eq!(stored(&core), before, "{label}");
        }
    }

    /// The stored values of `synced` with a mobile and an address, as the form sends them back.
    fn unchanged() -> PatientInput {
        PatientInput {
            age: Some(40),
            phone: "9876543210".into(),
            address: "12 Station Road".into(),
            ..input("Test Patient")
        }
    }

    const CONTACTS: &str = "UPDATE patients SET phone = '9876543210', address = '12 Station Road'";

    #[test]
    fn an_edit_without_a_change_leaves_the_row_and_keeps_it_synced() {
        let (_folder, core) = pc("vasna");
        let id = synced(&core);
        sql(&core, CONTACTS);
        let before = stored(&core);
        let spaced = PatientInput {
            full_name: "  Test   Patient ".into(),
            ..unchanged()
        };
        let written = PatientInput {
            phone: "+91 98765-43210".into(),
            ..unchanged()
        };
        for (label, edited) in [("same", unchanged()), ("name", spaced), ("mobile", written)] {
            core.update_patient(&id, &edited, true).unwrap();
            assert_eq!(stored(&core), before, "{label}");
        }
    }

    #[test]
    fn an_age_that_keeps_its_value_and_date_is_no_change() {
        let (_folder, core) = pc("vasna");
        let id = synced(&core);
        sql(&core, CONTACTS);
        let ages = [
            (
                Some(40),
                format!("UPDATE patients SET age_recorded_on = '{}'", ist_today()),
            ),
            (
                None,
                "UPDATE patients SET age = NULL, age_recorded_on = NULL".into(),
            ),
        ];
        for (age, state) in ages {
            sql(&core, &state);
            let before = stored(&core);
            let edited = PatientInput { age, ..unchanged() };
            core.update_patient(&id, &edited, false).unwrap();
            assert_eq!(stored(&core), before, "{age:?}");
        }
    }

    #[test]
    fn one_changed_or_cleared_value_marks_the_patient_to_be_sent() {
        type Change = fn(&mut PatientInput) -> bool;
        let changes: [(&str, Change); 8] = [
            ("name", |i| {
                i.full_name = "New Name".into();
                true
            }),
            ("gender", |i| {
                i.gender = "male".into();
                true
            }),
            ("mobile", |i| {
                i.phone = "9000000000".into();
                true
            }),
            ("no mobile", |i| {
                i.phone = String::new();
                true
            }),
            ("no address", |i| {
                i.address = String::new();
                true
            }),
            ("age", |i| {
                i.age = Some(41);
                false
            }),
            ("no age", |i| {
                i.age = None;
                false
            }),
            // Typed again, the same age is dated today.
            ("same age again", |_| false),
        ];
        for (label, change) in changes {
            let (_folder, core) = pc("vasna");
            let id = synced(&core);
            sql(&core, CONTACTS);
            let mut edited = unchanged();
            let keep_age = change(&mut edited);
            core.update_patient(&id, &edited, keep_age).unwrap();
            assert_eq!(
                text(
                    &core,
                    "SELECT sync_status || ' ' || (updated_at > '2020-01-05T00:00:00.000Z') FROM patients"
                ),
                "pending 1",
                "{label}"
            );
        }
    }

    #[test]
    fn an_unknown_patient_cannot_be_edited() {
        let (_folder, core) = pc("vasna");
        insert(&core, "other", Some("VAS-0001"), false);
        let before = stored(&core);
        assert_eq!(
            code(core.update_patient("nobody", &input("New Name"), false)),
            "internal"
        );
        assert_eq!(stored(&core), before);
    }

    // Only a row written outside this app can hold such a code; it must not stop registration.
    #[test]
    fn a_code_too_long_to_be_a_number_is_not_counted() {
        let (_folder, core) = pc("vasna");
        insert(&core, "bad", Some("VAS-99999999999999999999"), false);
        insert(&core, "last", Some("VAS-0007"), false);
        assert_eq!(next_code(&core), "VAS-0008");
    }

    #[test]
    fn search_ties_on_day_and_code_go_by_name() {
        let (_folder, core) = pc("vasna");
        // The ids run against the names, so an order by id cannot pass.
        for (id, code, name) in [
            ("a", None, "Zed Shah"),
            ("b", None, "amit Shah"),
            ("c", Some("VAS-0005"), "Zed Rao"),
            ("d", Some("VAS-0005"), "amit Rao"),
        ] {
            insert(&core, id, code, false);
            sql(
                &core,
                &format!("UPDATE patients SET full_name = '{name}' WHERE id = '{id}'"),
            );
        }
        let names = |text: &str| -> Vec<String> {
            let found = core.search_patients(text).unwrap().patients;
            found.into_iter().map(|row| row.patient.full_name).collect()
        };
        assert_eq!(names("shah"), ["amit Shah", "Zed Shah"]);
        assert_eq!(names("5"), ["amit Rao", "Zed Rao"]);
    }

    #[test]
    fn a_field_the_form_did_not_touch_keeps_what_is_stored_also_in_trash() {
        let (_folder, core) = pc("vasna");
        let id = register(&core, &input("Test Patient")).id;
        // The other unit's corrections and its delete arrive while the form is open.
        sql(
            &core,
            "UPDATE patients SET full_name = 'Right Name', gender = 'male', phone = '9000000000'",
        );
        core.delete_case_file(&id).unwrap();
        let form = PatientInput {
            address: "2 New Road".into(),
            ..input("Test Patient")
        };
        let untouched = Untouched {
            name: true,
            gender: true,
            phone: true,
            address: false,
        };
        core.edit_patient(&id, &form, true, &untouched).unwrap();
        assert_eq!(
            text(
                &core,
                "SELECT full_name || '|' || gender || '|' || phone || '|' || address FROM patients"
            ),
            "Right Name|male|9000000000|2 New Road"
        );
    }

    #[test]
    fn an_edit_goes_into_a_trashed_patient() {
        let (_folder, core) = pc("vasna");
        let id = register(&core, &input("Test Patient")).id;
        core.delete_case_file(&id).unwrap();
        sql(&core, "UPDATE patients SET sync_status = 'synced'");
        const DELETION: &str = "SELECT deleted_at || trash_group_id FROM patients";
        let deletion = text(&core, DELETION);
        // The second time nothing differs, which is no error either.
        for _ in 0..2 {
            core.update_patient(&id, &input("New Name"), false).unwrap();
        }
        assert_eq!(
            text(
                &core,
                "SELECT full_name || ' ' || sync_status FROM patients"
            ),
            "New Name pending"
        );
        assert_eq!(text(&core, DELETION), deletion);
        assert_eq!(code(core.get_patient(&id)), "in_trash");
    }

    #[test]
    fn the_record_has_exactly_the_keys_the_page_reads() {
        let (_folder, core) = pc("vasna");
        let patient = register(&core, &input("Test Patient"));
        let json = serde_json::to_value(patient).unwrap();
        let mut keys: Vec<&str> = json
            .as_object()
            .unwrap()
            .keys()
            .map(String::as_str)
            .collect();
        keys.sort_unstable();
        assert_eq!(
            keys,
            [
                "address",
                "age",
                "ageRecordedOn",
                "clinicId",
                "duplicateCode",
                "fullName",
                "gender",
                "id",
                "openedDate",
                "patientCode",
                "phone",
            ]
        );
    }

    #[test]
    fn spellings_of_one_name_get_one_key_and_other_names_do_not() {
        let key = |word: &str| word_key(&word.to_lowercase());
        for (a, b) in [
            ("Shah", "Sha"),
            ("Bhavna", "Bhavana"),
            ("Rameshbhai", "Ramesh"),
            ("Meena", "Mina"),
            ("Joshi", "Joshy"),
            ("Trivedi", "Trivedy"),
            ("Aswin", "Ashvin"),
            ("Kailashben", "Kailash"),
            ("Gourav", "Gaurav"),
        ] {
            assert_eq!(key(a), key(b), "{a} {b}");
        }
        for (a, b) in [
            ("Ramesh", "Rajesh"),
            ("Ramesh", "Rakesh"),
            ("Shah", "Soni"),
            ("Patel", "Parmar"),
            ("Mehta", "Mehra"),
            ("Amit", "Mit"),
            ("Jay", "Jaya"),
            ("Nita", "Nitin"),
        ] {
            assert_ne!(key(a), key(b), "{a} {b}");
        }
    }

    /// A patient of this unit with a name and the number in their code.
    fn named(core: &ClinicCore, id: &str, number: u32, name: &str) {
        insert(core, id, Some(&format!("VAS-{number:04}")), false);
        core.db()
            .execute(
                "UPDATE patients SET full_name = ?1 WHERE id = ?2",
                [name, id],
            )
            .unwrap();
    }

    fn ids(patients: &[PatientRecord]) -> Vec<&str> {
        patients.iter().map(|p| p.id.as_str()).collect()
    }

    /// The ids found by name alone, and the count of the rest.
    fn similar(core: &ClinicCore, name: &str) -> (Vec<String>, usize) {
        let found = core.find_patient_matches(name, "").unwrap();
        assert!(found.same_mobile.is_empty());
        let ids = found.similar_name.into_iter().map(|p| p.id).collect();
        (ids, found.more_similar)
    }

    #[test]
    fn a_name_matches_in_any_order_and_as_a_part_of_a_longer_one() {
        let (_folder, core) = pc("vasna");
        named(&core, "two", 1, "Ramesh Patel");
        for typed in [
            "Ramesh Patel",
            "Patel Ramesh",
            "RAMESH  PATEL",
            "patel, ramesh.",
            "Ramesh Bhai Patel",
            "Rameshbhai Patel",
        ] {
            assert_eq!(similar(&core, typed).0, ["two"], "{typed}");
        }
        assert!(similar(&core, "Ramesh Shah").0.is_empty());
        sql(&core, "UPDATE patients SET full_name = 'Ramesh Bhai Patel'");
        assert_eq!(similar(&core, "Ramesh Patel").0, ["two"]);
        assert!(similar(&core, "Ramesh Shah").0.is_empty());
        // A repeated word has to be there as often.
        assert!(similar(&core, "Patel Patel").0.is_empty());
    }

    #[test]
    fn same_words_come_first_then_part_names_then_spellings_newest_code_first() {
        let (_folder, core) = pc("vasna");
        named(&core, "spelling-new", 9, "Ramesh Sha");
        named(&core, "part-old", 2, "Ramesh Kumar Shah");
        named(&core, "same-old", 1, "Shah Ramesh");
        named(&core, "part-new", 8, "Ramesh Bhai Shah");
        named(&core, "same-new", 3, "Ramesh Shah");
        named(&core, "other", 10, "Rajesh Shah");
        assert_eq!(
            similar(&core, "Ramesh Shah").0,
            [
                "same-new",
                "same-old",
                "part-new",
                "part-old",
                "spelling-new"
            ]
        );
    }

    #[test]
    fn a_single_word_matches_only_a_whole_one_word_name() {
        let (_folder, core) = pc("vasna");
        named(&core, "one", 1, "ramesh");
        named(&core, "full", 2, "Ramesh Patel");
        named(&core, "joined", 3, "Rameshbhai");
        assert_eq!(similar(&core, "Ramesh").0, ["one"]);
        assert_eq!(similar(&core, " RAMESH ").0, ["one"]);
        assert_eq!(similar(&core, "Ramesh Patel").0, ["full"]);
    }

    #[test]
    fn five_similar_names_show_and_the_rest_are_counted() {
        let (_folder, core) = pc("vasna");
        for n in 1..=5 {
            named(&core, &format!("id-{n}"), n, "Asha Patel");
        }
        let (shown, more) = similar(&core, "Asha Patel");
        assert_eq!((shown.len(), more), (5, 0));
        named(&core, "id-6", 6, "Asha Patel");
        named(&core, "id-7", 7, "Asha Patel");
        let (shown, more) = similar(&core, "Asha Patel");
        assert_eq!(shown, ["id-7", "id-6", "id-5", "id-4", "id-3"]);
        assert_eq!(more, 2);
    }

    #[test]
    fn a_mobile_finds_every_patient_with_that_number_at_both_units() {
        let (_folder, core) = pc("vasna");
        for n in 1..=7 {
            named(&core, &format!("id-{n}"), n, "Asha Patel");
        }
        sql(
            &core,
            "UPDATE patients SET phone = '9876543210'; \
             UPDATE patients SET clinic_id = 'vadodara' WHERE id = 'id-7'",
        );
        for typed in ["98765 43210", "+91 9876543210", "09876543210"] {
            let found = core.find_patient_matches("", typed).unwrap();
            assert_eq!(
                ids(&found.same_mobile),
                ["id-7", "id-6", "id-5", "id-4", "id-3", "id-2", "id-1"],
                "{typed}"
            );
            assert!(found.similar_name.is_empty());
        }
        // Stored as typed, so only the 10-digit rule keeps these from matching.
        for typed in ["987654321", "98765-4321"] {
            sql(&core, &format!("UPDATE patients SET phone = '{typed}'"));
            let found = core.find_patient_matches("", typed).unwrap();
            assert!(found.same_mobile.is_empty(), "{typed}");
        }
    }

    #[test]
    fn a_patient_found_by_mobile_is_not_listed_or_counted_again() {
        let (_folder, core) = pc("vasna");
        for n in 1..=8 {
            named(&core, &format!("id-{n}"), n, "Asha Patel");
        }
        sql(
            &core,
            "UPDATE patients SET phone = '9876543210' WHERE id IN ('id-8', 'id-1')",
        );
        let found = core
            .find_patient_matches("Asha Patel", "9876543210")
            .unwrap();
        assert_eq!(ids(&found.same_mobile), ["id-8", "id-1"]);
        assert_eq!(
            ids(&found.similar_name),
            ["id-7", "id-6", "id-5", "id-4", "id-3"]
        );
        assert_eq!(found.more_similar, 1);
    }

    #[test]
    fn trashed_patients_and_empty_input_match_nothing() {
        let (_folder, core) = pc("vasna");
        named(&core, "gone", 1, "Asha Patel");
        sql(
            &core,
            "UPDATE patients SET deleted_at = 't', phone = '9876543210'",
        );
        let found = core
            .find_patient_matches("Asha Patel", "9876543210")
            .unwrap();
        assert!(found.same_mobile.is_empty() && found.similar_name.is_empty());
        named(&core, "kept", 2, "- .");
        for blank in ["", "   ", " . "] {
            let found = core.find_patient_matches(blank, "").unwrap();
            assert!(found.same_mobile.is_empty() && found.similar_name.is_empty());
            assert_eq!(found.more_similar, 0);
        }
    }

    #[test]
    fn gujarati_words_stay_whole_and_match_in_any_order() {
        let (_folder, core) = pc("vasna");
        named(&core, "gu", 1, "રમેશ પટેલ");
        assert_eq!(similar(&core, "પટેલ રમેશ").0, ["gu"]);
        assert_eq!(words("રમેશ પટેલ"), ["રમેશ", "પટેલ"]);
    }

    #[test]
    fn the_matches_have_exactly_the_keys_the_page_reads() {
        let (_folder, core) = pc("vasna");
        let found = core.find_patient_matches("", "").unwrap();
        assert_eq!(
            serde_json::to_value(found).unwrap(),
            serde_json::json!({ "sameMobile": [], "similarName": [], "moreSimilar": 0 })
        );
    }

    /// A case file opened on `opened` (none when empty) for a patient from `insert`.
    fn case_file(core: &ClinicCore, patient: &str, opened: &str) {
        core.db()
            .execute(
                "INSERT OR IGNORE INTO case_files (id, clinic_id, updated_at, patient_id, \
                 opened_date) VALUES ('c-' || ?1, 'vasna', 't', ?1, nullif(?2, ''))",
                [patient, opened],
            )
            .unwrap();
    }

    /// A visit at this UTC instant, with its case file if there is none yet.
    fn visit(core: &ClinicCore, patient: &str, instant: &str) {
        case_file(core, patient, "");
        core.db()
            .execute(
                "INSERT INTO visits (id, clinic_id, updated_at, case_file_id, visit_date) \
                 VALUES (?1 || ?2, 'vasna', 't', 'c-' || ?1, ?2)",
                [patient, instant],
            )
            .unwrap();
    }

    fn mobile(core: &ClinicCore, id: &str, phone: &str) {
        core.db()
            .execute("UPDATE patients SET phone = ?1 WHERE id = ?2", [phone, id])
            .unwrap();
    }

    #[test]
    fn typed_words_find_names_by_start_in_any_order_and_by_similar_spelling() {
        let (_folder, core) = pc("vasna");
        for (n, (id, name)) in [
            ("ramesh", "Ramesh Patel"),
            ("shilpa", "Shah Shilpa"),
            ("bhavna", "Bhavna"),
            ("bhavana", "Bhavana"),
            ("gujarati", "રમેશ પટેલ"),
            ("vasant", "Vasant"),
        ]
        .into_iter()
        .enumerate()
        {
            named(&core, id, n as u32 + 1, name);
        }
        for (typed, expected) in [
            ("pat ram", vec!["ramesh"]),
            ("RAMESH pat", vec!["ramesh"]),
            ("patel, ramesh", vec!["ramesh"]),
            ("sh shah", vec!["shilpa"]),
            ("sha", vec!["shilpa"]),
            ("bhavana", vec!["bhavana", "bhavna"]),
            ("bhavna", vec!["bhavna", "bhavana"]),
            ("પટે", vec!["gujarati"]),
            ("vas", vec!["vasant"]),
            ("ram ram", vec![]),
            ("esh", vec![]),
            ("12a", vec![]),
        ] {
            assert_eq!(searched(&core, typed), expected, "{typed}");
        }
    }

    #[test]
    fn a_word_of_two_letters_never_matches_by_spelling_only() {
        let (_folder, core) = pc("vasna");
        named(&core, "shah", 1, "Shah");
        // All three are spellings of the same key, and none but the first is a start.
        assert_eq!(searched(&core, "sh"), ["shah"]);
        assert!(searched(&core, "sa").is_empty());
        assert_eq!(searched(&core, "saa"), ["shah"]);
    }

    #[test]
    fn whole_words_come_first_then_starts_then_spellings() {
        let (_folder, core) = pc("vasna");
        named(&core, "spelling", 1, "Sha");
        named(&core, "start", 2, "Shahid");
        named(&core, "whole", 3, "Shah");
        visit(&core, "spelling", "2026-12-20T05:00:00.000Z");
        assert_eq!(searched(&core, "shah"), ["whole", "start", "spelling"]);
    }

    #[test]
    fn equal_names_are_ordered_by_india_date_of_the_last_visit_then_by_code() {
        let (_folder, core) = pc("vasna");
        for (id, code) in [
            ("vas-10000", "VAS-10000"),
            ("vas-9999", "VAS-9999"),
            ("vad", "VAD-20000"),
            ("registered", "VAS-0001"),
            ("late", "VAS-0004"),
            ("early", "VAS-0002"),
            ("next-day", "VAS-0003"),
        ] {
            insert(&core, id, Some(code), false);
        }
        // 18:29 and 18:31 UTC are two days in India.
        visit(&core, "late", "2026-12-10T18:29:00.000Z");
        visit(&core, "early", "2026-12-10T01:00:00.000Z");
        visit(&core, "next-day", "2026-12-10T18:31:00.000Z");
        // The registration date counts only when there is no visit.
        case_file(&core, "registered", "2026-12-12");
        let found = searched(&core, "old");
        assert_eq!(
            found,
            ["registered", "next-day", "early", "late", "vad", "vas-9999"]
        );
        let found = core.search_patients("old").unwrap();
        assert_eq!(found.more, 1);
        assert_eq!(
            found.patients[1].last_visit.as_deref(),
            Some("2026-12-10T18:31:00.000Z")
        );
        assert_eq!(found.patients[0].last_visit, None);
    }

    #[test]
    fn four_or_more_digits_also_find_mobiles_that_contain_them() {
        let (_folder, core) = pc("vasna");
        insert(&core, "code", Some("VAS-1234"), false);
        insert(&core, "older", Some("VAS-0001"), false);
        insert(&core, "newer", Some("VAD-0002"), false);
        mobile(&core, "older", "9912340000");
        mobile(&core, "newer", "9800012345");
        visit(&core, "older", "2026-12-01T05:00:00.000Z");
        visit(&core, "newer", "2026-12-02T05:00:00.000Z");
        assert!(searched(&core, "123").is_empty());
        assert_eq!(searched(&core, "1234"), ["code", "newer", "older"]);
        let typed = ["98765 43210", "+91 98765-43210", "09876543210", "43210"];
        for stored in ["9876543210", "+91 98765-43210", "098765 43210"] {
            mobile(&core, "older", stored);
            for typed in typed {
                assert_eq!(searched(&core, typed), ["older"], "{stored} {typed}");
            }
        }
    }

    #[test]
    fn a_patient_found_by_code_and_mobile_is_there_once() {
        let (_folder, core) = pc("vasna");
        insert(&core, "both", Some("VAS-1234"), false);
        mobile(&core, "both", "9812340000");
        let found = core.search_patients("1234").unwrap();
        assert_eq!((found.patients.len(), found.more), (1, 0));
        // Too long for a code: only mobiles are searched.
        mobile(&core, "both", "4294967296");
        assert_eq!(searched(&core, "4294967296"), ["both"]);
    }

    #[test]
    fn six_matches_leave_no_rest_and_seven_a_rest_of_one() {
        let (_folder, core) = pc("vasna");
        for n in 1..=6 {
            named(&core, &format!("id-{n}"), n, "Asha Patel");
        }
        mobile(&core, "id-1", "9876543210");
        let counts = |typed: &str| {
            let found = core.search_patients(typed).unwrap();
            (found.patients.len(), found.more)
        };
        assert_eq!(counts("asha"), (6, 0));
        named(&core, "id-7", 7, "Asha Patel");
        assert_eq!(counts("asha"), (6, 1));
        for blank in ["", "   ", "-", " + - "] {
            assert_eq!(counts(blank), (0, 0), "{blank}");
        }
        for hostile in ["' OR 1=1 --", "%", "_", "%_", "\"", ".,!"] {
            assert_eq!(counts(hostile), (0, 0), "{hostile}");
        }
    }

    #[test]
    fn a_name_of_repeated_words_is_answered_at_once() {
        let (_folder, core) = pc("vasna");
        named(&core, "long", 1, ["a"; 100].join(" ").as_str());
        let started = std::time::Instant::now();
        assert_eq!(searched(&core, &["a"; 100].join(" ")), ["long"]);
        // Trying every choice for these would not end.
        assert!(searched(&core, &format!("{}b", "a ".repeat(99))).is_empty());
        assert!(started.elapsed().as_secs() < 1, "{:?}", started.elapsed());
    }

    #[test]
    fn a_patient_without_a_case_file_or_code_is_found_and_a_trashed_one_is_not() {
        let (_folder, core) = pc("vasna");
        insert(&core, "pulled", Some("VAS-0001"), false);
        insert(&core, "no-code", None, false);
        insert(&core, "trashed", Some("VAS-0002"), true);
        mobile(&core, "trashed", "9876543210");
        assert_eq!(searched(&core, "old row"), ["no-code", "pulled"]);
        assert!(searched(&core, "9876543210").is_empty());
    }

    #[test]
    fn the_search_results_have_exactly_the_keys_the_page_reads() {
        let (_folder, core) = pc("vasna");
        let id = register(&core, &input("Test Patient")).id;
        let json = serde_json::to_value(core.search_patients("test").unwrap()).unwrap();
        let keys = |value: &serde_json::Value| {
            let mut keys: Vec<String> = value.as_object().unwrap().keys().cloned().collect();
            keys.sort_unstable();
            keys
        };
        assert_eq!(keys(&json), ["more", "patients"]);
        let mut patient = keys(&serde_json::to_value(core.get_patient(&id).unwrap()).unwrap());
        patient.push("lastVisit".into());
        patient.sort_unstable();
        assert_eq!(keys(&json["patients"][0]), patient);
    }

    #[test]
    fn many_matches_are_ordered_as_a_few_are() {
        let (_folder, core) = pc("vasna");
        sql(
            &core,
            &format!(
                "WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < {ONE_BY_ONE}) \
                 INSERT INTO patients (id, clinic_id, updated_at, patient_code, full_name, gender) \
                 SELECT 'id-' || i, 'vasna', 't', printf('VAS-%04d', i), 'Asha', 'female' FROM n"
            ),
        );
        visit(&core, "id-40", "2026-12-02T05:00:00.000Z");
        visit(&core, "id-50", "2026-12-01T05:00:00.000Z");
        visit(&core, "id-60", "2026-12-09T05:00:00.000Z");
        sql(
            &core,
            "UPDATE visits SET deleted_at = 't' WHERE case_file_id = 'c-id-60'",
        );
        case_file(&core, "id-70", "2026-12-05");
        let top = || {
            let found = core.search_patients("asha").unwrap();
            let rows: Vec<_> = found
                .patients
                .into_iter()
                .map(|p| (p.patient.id, p.last_visit))
                .collect();
            (rows, found.more)
        };
        let (few, more) = top();
        let ids: Vec<&str> = few.iter().map(|(id, _)| id.as_str()).collect();
        assert_eq!(ids, ["id-70", "id-40", "id-50", "id-1", "id-2", "id-3"]);
        assert_eq!(few[1].1.as_deref(), Some("2026-12-02T05:00:00.000Z"));
        assert_eq!(more, ONE_BY_ONE - 6);
        // One more, last in the order, has all of them read in one pass.
        insert(&core, "zz", None, false);
        sql(
            &core,
            "UPDATE patients SET full_name = 'Asha Z', patient_code = 'VAS-99999' WHERE id = 'zz'",
        );
        assert_eq!(top(), (few, more + 1));
    }

    /// The ids of one page of the case file list.
    fn files(core: &ClinicCore, sort: CaseFileSort, descending: bool) -> Vec<String> {
        page(core, None, sort, descending, 0, 50)
            .into_iter()
            .map(|row| row.patient.id)
            .collect()
    }

    fn page(
        core: &ClinicCore,
        unit: Option<&str>,
        sort: CaseFileSort,
        descending: bool,
        offset: u32,
        limit: u32,
    ) -> Vec<CaseFileRow> {
        core.list_case_files(&CaseFileQuery {
            unit: unit.map(Into::into),
            sort,
            descending,
            offset,
            limit,
        })
        .unwrap()
    }

    const SORTS: [CaseFileSort; 4] = [
        CaseFileSort::Name,
        CaseFileSort::Code,
        CaseFileSort::LastVisit,
        CaseFileSort::Unit,
    ];

    #[test]
    fn case_files_sort_by_the_india_date_of_the_last_visit_or_registration() {
        let (_folder, core) = pc("vasna");
        for (id, code) in [
            ("late", "VAS-0001"),
            ("next-day", "VAS-0002"),
            ("early", "VAS-0003"),
            ("registered", "VAS-0004"),
            ("neither", "VAS-0005"),
            ("trashed-visit", "VAS-0006"),
        ] {
            insert(&core, id, Some(code), false);
        }
        // 18:29 and 18:31 UTC are two days in India.
        visit(&core, "late", "2026-12-10T18:29:00.000Z");
        visit(&core, "next-day", "2026-12-10T18:31:00.000Z");
        visit(&core, "early", "2026-12-10T01:00:00.000Z");
        case_file(&core, "registered", "2026-12-12");
        visit(&core, "trashed-visit", "2026-12-01T05:00:00.000Z");
        visit(&core, "trashed-visit", "2026-12-20T05:00:00.000Z");
        sql(
            &core,
            "UPDATE visits SET deleted_at = 't', clinic_id = 'vadodara' \
             WHERE visit_date = '2026-12-20T05:00:00.000Z'",
        );
        // late and early are one day, so the code decides, not the time.
        assert_eq!(
            files(&core, CaseFileSort::LastVisit, true),
            [
                "registered",
                "next-day",
                "late",
                "early",
                "trashed-visit",
                "neither"
            ]
        );
        assert_eq!(
            files(&core, CaseFileSort::LastVisit, false),
            [
                "neither",
                "trashed-visit",
                "late",
                "early",
                "next-day",
                "registered"
            ]
        );
        let rows = page(&core, None, CaseFileSort::LastVisit, true, 1, 1);
        assert_eq!(
            rows[0].last_visit.as_deref(),
            Some("2026-12-10T18:31:00.000Z")
        );
    }

    #[test]
    fn case_files_sort_by_name_code_and_unit_both_ways() {
        let (_folder, core) = pc("vasna");
        for (id, code, name) in [
            ("asha-2", "VAS-10000", "asha"),
            ("asha-1", "VAS-9999", "Asha"),
            ("bina", "VAS-0003", "bina"),
            ("chetan", "VAD-0005", "Chetan"),
            ("gujarati-ka", "VAD-0006", "કમલ"),
            ("gujarati-ra", "VAD-0001", "રમેશ"),
        ] {
            insert(&core, id, Some(code), false);
            sql(
                &core,
                &format!("UPDATE patients SET full_name = '{name}' WHERE id = '{id}'"),
            );
        }
        sql(
            &core,
            "UPDATE patients SET clinic_id = 'vadodara' WHERE patient_code LIKE 'VAD%'",
        );
        visit(&core, "bina", "2026-12-02T05:00:00.000Z");
        visit(&core, "asha-2", "2026-12-03T05:00:00.000Z");
        visit(&core, "gujarati-ka", "2026-12-04T05:00:00.000Z");
        let names = [
            "asha-1",
            "asha-2",
            "bina",
            "chetan",
            "gujarati-ka",
            "gujarati-ra",
        ];
        assert_eq!(files(&core, CaseFileSort::Name, false), names);
        // The two of one name keep their code order.
        assert_eq!(
            files(&core, CaseFileSort::Name, true),
            [
                "gujarati-ra",
                "gujarati-ka",
                "chetan",
                "bina",
                "asha-1",
                "asha-2"
            ]
        );
        assert_eq!(
            files(&core, CaseFileSort::Code, false),
            [
                "gujarati-ra",
                "chetan",
                "gujarati-ka",
                "bina",
                "asha-1",
                "asha-2"
            ]
        );
        assert_eq!(
            files(&core, CaseFileSort::Code, true),
            [
                "asha-2",
                "asha-1",
                "bina",
                "gujarati-ka",
                "chetan",
                "gujarati-ra"
            ]
        );
        // Within a unit the newest last visit stays first.
        assert_eq!(
            files(&core, CaseFileSort::Unit, false),
            [
                "gujarati-ka",
                "gujarati-ra",
                "chetan",
                "asha-2",
                "bina",
                "asha-1"
            ]
        );
        assert_eq!(
            files(&core, CaseFileSort::Unit, true),
            [
                "asha-2",
                "bina",
                "asha-1",
                "gujarati-ka",
                "gujarati-ra",
                "chetan"
            ]
        );
    }

    #[test]
    fn the_unit_filter_is_the_registering_unit() {
        let (_folder, core) = pc("vasna");
        insert(&core, "vasna", Some("VAS-0001"), false);
        insert(&core, "vadodara", Some("VAD-0001"), false);
        sql(
            &core,
            "UPDATE patients SET clinic_id = 'vadodara' WHERE id = 'vadodara'",
        );
        visit(&core, "vasna", "2026-12-02T05:00:00.000Z");
        sql(&core, "UPDATE visits SET clinic_id = 'vadodara'");
        let of = |unit| -> Vec<(String, Option<String>)> {
            page(&core, unit, CaseFileSort::Code, false, 0, 50)
                .into_iter()
                .map(|row| (row.patient.id, row.last_visit))
                .collect()
        };
        let vasna = ("vasna".into(), Some("2026-12-02T05:00:00.000Z".into()));
        let vadodara = ("vadodara".into(), None);
        assert_eq!(of(Some("vasna")), std::slice::from_ref(&vasna));
        assert_eq!(of(Some("vadodara")), std::slice::from_ref(&vadodara));
        assert_eq!(of(None), [vadodara, vasna]);
        assert!(of(Some("x' OR 1=1")).is_empty());
    }

    #[test]
    fn trashed_patients_are_not_listed_and_one_without_case_file_or_code_is() {
        let (_folder, core) = pc("vasna");
        insert(&core, "pulled", Some("VAS-0001"), false);
        insert(&core, "no-code", None, false);
        insert(&core, "trashed", Some("VAS-0002"), true);
        for sort in SORTS {
            let mut ids = files(&core, sort, false);
            ids.sort();
            assert_eq!(ids, ["no-code", "pulled"]);
        }
    }

    #[test]
    fn two_pages_of_case_files_miss_and_repeat_none_in_any_order() {
        let (_folder, core) = pc("vasna");
        for n in 0..60 {
            // Names, codes, days and units are all shared, across the page boundary.
            let id = format!("id-{n:02}");
            let code = format!("VAS-{:04}", n / 4);
            insert(&core, &id, Some(&code), false);
            if n % 3 == 0 {
                visit(&core, &id, "2026-12-02T05:00:00.000Z");
            }
        }
        for sort in SORTS {
            for descending in [false, true] {
                let pages = [0, 50].map(|offset| page(&core, None, sort, descending, offset, 50));
                assert_eq!((pages[0].len(), pages[1].len()), (50, 10));
                let ids: std::collections::HashSet<_> = pages
                    .into_iter()
                    .flatten()
                    .map(|row| row.patient.id)
                    .collect();
                assert_eq!(ids.len(), 60);
            }
        }
    }

    #[test]
    fn the_page_names_a_sort_and_no_other_is_accepted() {
        let query = |sort: &str| {
            serde_json::from_value::<CaseFileQuery>(serde_json::json!({
                "unit": null, "sort": sort, "descending": true, "offset": 0, "limit": 50
            }))
        };
        for sort in ["name", "code", "lastVisit", "unit"] {
            assert!(query(sort).is_ok(), "{sort}");
        }
        for sort in ["", "last_visit", "Name", "p.id"] {
            assert!(query(sort).is_err(), "{sort}");
        }
    }

    /// Small and fixed, so every run times the same invented records.
    struct Invented(u64);

    impl Invented {
        fn next(&mut self) -> u64 {
            self.0 = self
                .0
                .wrapping_mul(6_364_136_223_846_793_005)
                .wrapping_add(1);
            self.0
        }

        fn below(&mut self, limit: u64) -> u64 {
            (self.next() >> 33) % limit
        }

        fn of<'a>(&mut self, words: &[&'a str]) -> &'a str {
            words[self.below(words.len() as u64) as usize]
        }
    }

    /// 100,000 patients with 300,000 visits, half of them of each unit.
    fn full_size(core: &ClinicCore) {
        const FIRST: [&str; 12] = [
            "Ramesh", "Suresh", "Bhavna", "Shilpa", "Kailash", "Meena", "Asha", "Jignesh", "Priya",
            "Vasant", "Hetal", "Nitin",
        ];
        const MIDDLE: [&str; 8] = [
            "Kumar", "Bhai", "Ben", "Lal", "Chandra", "Kant", "Prasad", "Devi",
        ];
        const LAST: [&str; 10] = [
            "Patel",
            "Parmar",
            "Pandya",
            "Prajapati",
            "Shah",
            "Soni",
            "Mehta",
            "Joshi",
            "Trivedi",
            "Desai",
        ];
        let mut invented = Invented(1);
        let mut db = core.db();
        let tx = db.transaction().unwrap();
        {
            let mut patient = tx
                .prepare(
                    "INSERT INTO patients (id, clinic_id, updated_at, patient_code, full_name, \
                     phone, gender) VALUES (?1, ?2, 't', ?3, ?4, ?5, 'male')",
                )
                .unwrap();
            let mut case_file = tx
                .prepare(
                    "INSERT INTO case_files (id, clinic_id, updated_at, patient_id, opened_date) \
                     VALUES ('c-' || ?1, ?2, 't', ?1, '2025-01-01')",
                )
                .unwrap();
            let mut visit = tx
                .prepare(
                    "INSERT INTO visits (id, clinic_id, updated_at, case_file_id, visit_date, \
                     treatment) VALUES (?1, ?2, 't', 'c-' || ?3, ?4, '<div>Rest</div>')",
                )
                .unwrap();
            // Ids as long and as scattered as real ones: they decide the size of the indexes.
            let mut ids = Vec::new();
            for n in 0..100_000u32 {
                let id = Uuid::from_u64_pair(invented.next(), invented.next()).to_string();
                let (unit, prefix) = [("vasna", "VAS"), ("vadodara", "VAD")][n as usize % 2];
                let name = format!(
                    "{} {} {}",
                    invented.of(&FIRST),
                    invented.of(&MIDDLE),
                    invented.of(&LAST)
                );
                let phone = format!("9{:09}", invented.below(1_000_000_000));
                let code = format!("{prefix}-{:04}", n / 2 + 1);
                patient
                    .execute(params![id, unit, code, name, phone])
                    .unwrap();
                case_file.execute([&id, unit]).unwrap();
                ids.push(id);
            }
            for n in 0..300_000u32 {
                let owner = &ids[invented.below(100_000) as usize];
                let at = format!(
                    "202{}-{:02}-{:02}T{:02}:00:00.000Z",
                    3 + invented.below(4),
                    1 + invented.below(12),
                    1 + invented.below(28),
                    invented.below(24)
                );
                let unit = invented.of(&["vasna", "vadodara"]);
                visit
                    .execute(params![format!("v-{n:06}"), unit, owner, at])
                    .unwrap();
            }
        }
        tx.commit().unwrap();
    }

    /// Prints the median of five runs, which has to be under the 200 ms of criterion 4.
    fn timed(label: &str, mut run: impl FnMut()) {
        let mut times: Vec<std::time::Duration> = (0..5)
            .map(|_| {
                let started = std::time::Instant::now();
                run();
                started.elapsed()
            })
            .collect();
        times.sort_unstable();
        println!("{label}: {} ms", times[2].as_millis());
        assert!(times[2].as_millis() < 200, "{label}: {:?}", times[2]);
    }

    #[test]
    #[ignore = "seeds 100,000 patients; run with --release"]
    fn speed_at_full_size() {
        let (_folder, core) = pc("vasna");
        full_size(&core);
        for (label, typed) in [
            ("one letter", "p"),
            ("name", "ramesh patel"),
            ("spelling", "bhavana sha"),
            ("code", "123"),
            ("code and mobile", "1234"),
            ("mobile", "98765"),
        ] {
            timed(label, || {
                core.search_patients(typed).unwrap();
            });
        }
        for (label, sort) in ["name", "code", "last visit", "unit"]
            .into_iter()
            .zip(SORTS)
        {
            for (way, descending) in [("up", false), ("down", true)] {
                for unit in [None, Some("vasna")] {
                    let of = unit.unwrap_or("both units");
                    timed(&format!("list by {label}, {way}, {of}"), || {
                        assert_eq!(page(&core, unit, sort, descending, 0, 50).len(), 50);
                    });
                }
            }
        }
    }
}
