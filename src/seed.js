'use strict';
const path = require('path');
const { openDb } = require('./db');
const seed = require('../data/seed.json');

const FIELDS = ['title','organization','category','description','url','source_url','location_type','location','cost','opens_at','deadline_at','eligibility_notes','nepal_notes','payout_notes','verified_at','verdict','payout_route','proof'];

function seedDb(db, { reset = false } = {}) {
  if (reset) db.exec('DELETE FROM opportunities');
  const count = db.prepare('SELECT COUNT(*) AS c FROM opportunities').get().c;
  if (count > 0 && !reset) {
    // Refresh seed-managed fields on an existing DB, matched by title
    // so student reports (keyed by id) survive. Deadlines and verified
    // dates must be in here: a freshness sweep that only edits
    // seed.json would never reach a DB that already has rows, and a
    // closed listing would keep rendering as open.
    const upd = db.prepare('UPDATE opportunities SET verdict = ?, payout_route = ?, proof = ?, opens_at = ?, deadline_at = ?, verified_at = ?, uncertain = ? WHERE title = ?');
    let backfilled = 0;
    for (const item of seed) {
      backfilled += upd.run(item.verdict || 'not_confirmed', item.payout_route || '', item.proof || '',
        item.opens_at ?? null, item.deadline_at ?? null, item.verified_at ?? null,
        item.uncertain ? 1 : 0, item.title).changes;
    }
    return { inserted: 0, skipped: true, backfilled };
  }
  const stmt = db.prepare(`INSERT INTO opportunities (${FIELDS.join(',')}, tags, uncertain) VALUES (${FIELDS.map(() => '?').join(',')}, ?, ?)`);
  for (const item of seed) {
    stmt.run(...FIELDS.map(f => item[f] ?? (f === 'verdict' ? 'not_confirmed' : null)), JSON.stringify(item.tags || []), item.uncertain ? 1 : 0);
  }
  return { inserted: seed.length, skipped: false };
}

if (require.main === module) {
  const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'avsar.db');
  const db = openDb(dbPath);
  const result = seedDb(db, { reset: process.argv.includes('--reset') });
  console.log(`Seed complete: ${JSON.stringify(result)} -> ${dbPath}`);
}

module.exports = { seedDb };
