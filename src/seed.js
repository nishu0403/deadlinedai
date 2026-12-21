'use strict';
const path = require('path');
const { openDb } = require('./db');
const seed = require('../data/seed.json');

const FIELDS = ['title','organization','category','description','url','source_url','location_type','location','cost','opens_at','deadline_at','eligibility_notes','nepal_notes','payout_notes','verified_at','verdict','payout_route','proof'];

function seedDb(db, { reset = false } = {}) {
  if (reset) db.exec('DELETE FROM opportunities');
  const count = db.prepare('SELECT COUNT(*) AS c FROM opportunities').get().c;
  if (count > 0 && !reset) {
    // Backfill v2 verdict fields on DBs seeded before they existed,
    // matched by title so student reports (keyed by id) survive.
    const upd = db.prepare('UPDATE opportunities SET verdict = ?, payout_route = ?, proof = ? WHERE title = ?');
    let backfilled = 0;
    for (const item of seed) {
      backfilled += upd.run(item.verdict || 'not_confirmed', item.payout_route || '', item.proof || '', item.title).changes;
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
