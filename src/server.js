'use strict';
const path = require('path');
const { openDb } = require('./db');
const { createApp } = require('./app');
const { seedDb } = require('./seed');

const port = Number(process.env.PORT || 3000);
const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'avsar.db');
const db = openDb(dbPath);
seedDb(db);
const app = createApp(db);
app.listen(port, () => console.log(`DeadlineDai running at http://localhost:${port} (deadlines shown in Asia/Katmandu)`));
