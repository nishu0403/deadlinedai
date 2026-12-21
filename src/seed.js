'use strict';
const path = require('path');
const { openDb } = require('./db');
const seed = require('../data/seed.json');

const FIELDS = ['title','organization','category','description','url','source_url','location_type','location','cost','opens_at','deadline_at','eligibility_notes','nepal_notes','payout_notes','verified_at'];

function seedDb(db, { reset = false } = {}) {
  if (reset) db.exec('DELETE FROM opportunities');
  const count = db.prepare('SELECT COUNT(*) AS c FROM opportunities').get().c;
  if (count > 0 && !reset) return { inserted: 0, skipped: true };
  const stmt = db.prepare(`INSERT INTO opportunities (${FIELDS.join(',')}, tags, uncertain) VALUES (${FIELDS.map(() => '?').join(',')}, ?, ?)`);
  for (const item of seed) {
    stmt.run(...FIELDS.map(f => item[f] ?? null), JSON.stringify(item.tags || []), item.uncertain ? 1 : 0);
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
