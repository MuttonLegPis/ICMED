-- Cloud schema.
--
-- No foreign key clauses: rows are pulled in seq order, so a visit can arrive before its parent.
-- No UNIQUE on patient_code: one duplicate would block a PC's pushes for good.
-- trash_group_id marks rows that were trashed together, so they are restored together (R4).
-- Rich text columns (complain, treatment, footnote) hold sanitized HTML.
-- seq comes from sync_counter and is the pull cursor (R3).

CREATE TABLE patients (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL CHECK (clinic_id IN ('vasna', 'vadodara')),
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  trash_group_id TEXT,
  seq INTEGER NOT NULL,
  patient_code TEXT,
  full_name TEXT NOT NULL,
  phone TEXT,
  age INTEGER,
  age_recorded_on TEXT,
  gender TEXT NOT NULL,
  address TEXT
);
CREATE INDEX patients_seq ON patients (seq);
CREATE INDEX patients_updated_at ON patients (updated_at);

CREATE TABLE case_files (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL CHECK (clinic_id IN ('vasna', 'vadodara')),
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  trash_group_id TEXT,
  seq INTEGER NOT NULL,
  patient_id TEXT NOT NULL UNIQUE,
  opened_date TEXT
);
CREATE INDEX case_files_seq ON case_files (seq);
CREATE INDEX case_files_updated_at ON case_files (updated_at);

CREATE TABLE visits (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL CHECK (clinic_id IN ('vasna', 'vadodara')),
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  trash_group_id TEXT,
  seq INTEGER NOT NULL,
  case_file_id TEXT NOT NULL,
  visit_date TEXT NOT NULL,
  complain TEXT,
  treatment TEXT,
  footnote TEXT
);
CREATE INDEX visits_seq ON visits (seq);
CREATE INDEX visits_updated_at ON visits (updated_at);

-- Never synced, so no seq.
CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  token_version INTEGER NOT NULL DEFAULT 1,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  clinic_id TEXT NOT NULL CHECK (clinic_id IN ('vasna', 'vadodara')),
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE sync_counter (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  value INTEGER NOT NULL
);
INSERT INTO sync_counter (id, value) VALUES (1, 0);
