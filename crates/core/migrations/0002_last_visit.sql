-- The last visit of a patient is looked up for every search match and every row of the case file
-- list. Without this index each look reads all visits: over 1 s at 100,000 patients.
CREATE INDEX visits_case_file_date ON visits (case_file_id, visit_date) WHERE deleted_at IS NULL;
