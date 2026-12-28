-- Local schema: the synced D1 columns plus sync_status, and the tables that stay on this PC.
--
-- No foreign key clauses: rows are pulled in seq order, so a visit can arrive before its parent.
-- No UNIQUE on patient_code: the server allows duplicates, and one would block every later pull.
-- trash_group_id marks rows that were trashed together, so they are restored together (R4).
-- Rich text columns (complain, treatment, footnote) hold sanitized HTML.
-- The file is plain SQLite, not encrypted (D-09).

CREATE TABLE patients (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL CHECK (clinic_id IN ('vasna', 'vadodara')),
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  trash_group_id TEXT,
  sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced')),
  patient_code TEXT,
  full_name TEXT NOT NULL,
  phone TEXT,
  age INTEGER,
  age_recorded_on TEXT,
  gender TEXT NOT NULL,
  address TEXT
);
CREATE INDEX patients_updated_at ON patients (updated_at);
CREATE INDEX patients_pending ON patients (sync_status) WHERE sync_status = 'pending';
CREATE INDEX patients_patient_code ON patients (patient_code);
CREATE INDEX patients_phone ON patients (phone);
CREATE INDEX patients_full_name ON patients (full_name);

CREATE TABLE case_files (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL CHECK (clinic_id IN ('vasna', 'vadodara')),
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  trash_group_id TEXT,
  sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced')),
  patient_id TEXT NOT NULL UNIQUE,
  opened_date TEXT
);
CREATE INDEX case_files_updated_at ON case_files (updated_at);
CREATE INDEX case_files_pending ON case_files (sync_status) WHERE sync_status = 'pending';

CREATE TABLE visits (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL CHECK (clinic_id IN ('vasna', 'vadodara')),
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  trash_group_id TEXT,
  sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced')),
  case_file_id TEXT NOT NULL,
  visit_date TEXT NOT NULL,
  complain TEXT,
  treatment TEXT,
  footnote TEXT
);
CREATE INDEX visits_updated_at ON visits (updated_at);
CREATE INDEX visits_pending ON visits (sync_status) WHERE sync_status = 'pending';
CREATE INDEX visits_case_file_id ON visits (case_file_id);
CREATE INDEX visits_visit_date ON visits (visit_date);

CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  clinic_id TEXT NOT NULL CHECK (clinic_id IN ('vasna', 'vadodara')),
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced'))
);

CREATE TABLE app_meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

-- Local only (R6): each PC keeps its own print header.
CREATE TABLE clinic_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
