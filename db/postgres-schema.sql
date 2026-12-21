-- DeadlineDai on Postgres (Neon free tier is the plan, see LAUNCH-PLAN.md).
-- Same tables as src/db.js, translated. Run once in the Neon SQL editor
-- after creating the project, before pointing DATABASE_URL at it.
-- The app still runs on SQLite until the async adapter lands; this file
-- exists so the migration is a known quantity, not a research project.

CREATE TABLE IF NOT EXISTS opportunities (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  organization TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('hackathon','internship','open-source','bug-bounty','fellowship')),
  description TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  source_url TEXT NOT NULL DEFAULT '',
  location_type TEXT NOT NULL DEFAULT 'remote' CHECK (location_type IN ('remote','onsite','hybrid')),
  location TEXT NOT NULL DEFAULT '',
  cost TEXT NOT NULL DEFAULT 'free' CHECK (cost IN ('free','paid','unknown')),
  opens_at TIMESTAMPTZ,
  deadline_at TIMESTAMPTZ,
  eligibility_notes TEXT NOT NULL DEFAULT '',
  nepal_notes TEXT NOT NULL DEFAULT '',
  payout_notes TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  verified_at DATE,
  uncertain BOOLEAN NOT NULL DEFAULT FALSE,
  verdict TEXT NOT NULL DEFAULT 'not_confirmed' CHECK (verdict IN ('can_apply','cant_apply','not_confirmed')),
  payout_route TEXT NOT NULL DEFAULT '',
  proof TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_opp_category ON opportunities(category);
CREATE INDEX IF NOT EXISTS idx_opp_deadline ON opportunities(deadline_at);

CREATE TABLE IF NOT EXISTS subscribers (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  year TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reports (
  id SERIAL PRIMARY KEY,
  opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  outcome TEXT NOT NULL CHECK (outcome IN ('applied','selected','paid','rejected')),
  payout_method TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_reports_opp ON reports(opportunity_id);
