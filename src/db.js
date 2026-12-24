'use strict';
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const CATEGORIES = ['hackathon', 'internship', 'open-source', 'bug-bounty', 'fellowship'];
const VERDICTS = ['can_apply', 'cant_apply', 'not_confirmed'];
const REPORT_OUTCOMES = ['applied', 'selected', 'paid', 'rejected'];

function openDb(dbPath) {
  if (dbPath && dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath || ':memory:');
  // SQLite ships with FK enforcement off; without this the reports
  // ON DELETE CASCADE silently does nothing and orphans accumulate.
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      organization TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('hackathon','internship','open-source','bug-bounty','fellowship')),
      description TEXT NOT NULL DEFAULT '',
      url TEXT NOT NULL,
      source_url TEXT NOT NULL DEFAULT '',
      location_type TEXT NOT NULL DEFAULT 'remote' CHECK (location_type IN ('remote','onsite','hybrid')),
      location TEXT NOT NULL DEFAULT '',
      cost TEXT NOT NULL DEFAULT 'free' CHECK (cost IN ('free','paid','unknown')),
      opens_at TEXT,
      deadline_at TEXT,
      eligibility_notes TEXT NOT NULL DEFAULT '',
      nepal_notes TEXT NOT NULL DEFAULT '',
      payout_notes TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '[]',
      verified_at TEXT,
      uncertain INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_opp_category ON opportunities(category);
    CREATE INDEX IF NOT EXISTS idx_opp_deadline ON opportunities(deadline_at);
    CREATE TABLE IF NOT EXISTS subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      categories TEXT NOT NULL DEFAULT '[]',
      year TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      outcome TEXT NOT NULL CHECK (outcome IN ('applied','selected','paid','rejected')),
      payout_method TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      year TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_reports_opp ON reports(opportunity_id);
  `);
  const cols = db.prepare('PRAGMA table_info(opportunities)').all().map(c => c.name);
  for (const [name, ddl] of [
    ['verdict', "TEXT NOT NULL DEFAULT 'not_confirmed'"],
    ['payout_route', "TEXT NOT NULL DEFAULT ''"],
    ['proof', "TEXT NOT NULL DEFAULT ''"],
  ]) {
    if (!cols.includes(name)) db.exec(`ALTER TABLE opportunities ADD COLUMN ${name} ${ddl}`);
  }
  const subCols = db.prepare('PRAGMA table_info(subscribers)').all().map(c => c.name);
  if (!subCols.includes('year')) db.exec("ALTER TABLE subscribers ADD COLUMN year TEXT NOT NULL DEFAULT ''");
  return db;
}

function rowToOpportunity(row, now = Date.now()) {
  if (!row) return null;
  let tags = [];
  try { tags = JSON.parse(row.tags || '[]'); } catch { tags = []; }
  // Expired state computed server-side so every client agrees. Clock B
  // closed 23 Dec 2026 and still rendered like a live listing; a student
  // should never have to do date math to learn a deadline already passed.
  const deadlineMs = row.deadline_at ? Date.parse(row.deadline_at) : NaN;
  const is_expired = Number.isFinite(deadlineMs) && deadlineMs < now;
  const days_left = Number.isFinite(deadlineMs)
    ? Math.ceil((deadlineMs - now) / 86400000) : null;
  return { ...row, tags, uncertain: Boolean(row.uncertain), is_expired, days_left };
}

module.exports = { openDb, rowToOpportunity, CATEGORIES, VERDICTS, REPORT_OUTCOMES };
