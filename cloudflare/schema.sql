-- Career Axis 3D — Cloudflare D1 (SQLite) schema
-- Apply with:  wrangler d1 execute career-axis-3d --file=cloudflare/schema.sql --remote

CREATE TABLE IF NOT EXISTS subjects (
  id              TEXT PRIMARY KEY,
  canonical_name  TEXT NOT NULL,
  aliases         TEXT NOT NULL DEFAULT '[]',  -- JSON-encoded string[]
  tags            TEXT NOT NULL DEFAULT '[]',  -- JSON-encoded string[]
  created_at      INTEGER NOT NULL              -- unix ms
);

CREATE TABLE IF NOT EXISTS assessments (
  id                    TEXT PRIMARY KEY,
  created_at            INTEGER NOT NULL,
  source                TEXT NOT NULL CHECK (source IN ('self','observer')),
  subject_id            TEXT REFERENCES subjects(id) ON DELETE SET NULL,
  observer_note         TEXT,                  -- private (admin-only reads)
  locale                TEXT NOT NULL CHECK (locale IN ('en','zh')),
  questionnaire_version TEXT NOT NULL,
  answers               TEXT NOT NULL,         -- JSON blob
  coords                TEXT NOT NULL,         -- JSON blob {x,y,z}
  confidence            REAL NOT NULL
);

CREATE INDEX IF NOT EXISTS assessments_subject_idx ON assessments(subject_id);
CREATE INDEX IF NOT EXISTS assessments_source_idx  ON assessments(source);
CREATE INDEX IF NOT EXISTS assessments_created_idx ON assessments(created_at DESC);
