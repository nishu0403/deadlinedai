'use strict';
const path = require('path');
const { openDb } = require('./db');
const { createApp } = require('./app');
const { seedDb } = require('./seed');

const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`Invalid PORT: ${process.env.PORT}`);
  process.exit(1);
}
const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'avsar.db');
const db = openDb(dbPath);
seedDb(db);
const app = createApp(db);
const server = app.listen(port, () => console.log(`DeadlineDai running at http://localhost:${port} (deadlines shown in Asia/Katmandu)`));

// Render sends SIGTERM on deploy/sleep. Close cleanly so in-flight
// requests finish and the SQLite file is not left mid-write.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    console.log(`${signal} received, shutting down`);
    server.close(() => { db.close(); process.exit(0); });
    setTimeout(() => process.exit(1), 10000).unref();
  });
}
