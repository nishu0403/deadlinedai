'use strict';
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { rowToOpportunity, CATEGORIES } = require('./db');

const FIELDS = ['title','organization','category','description','url','source_url','location_type','location','cost','opens_at','deadline_at','eligibility_notes','nepal_notes','payout_notes','verified_at'];

function validate(body, partial) {
  const errors = [];
  if (!partial || body.title !== undefined) {
    if (!body.title || typeof body.title !== 'string' || !body.title.trim()) errors.push('title is required');
  }
  if (!partial || body.organization !== undefined) {
    if (!body.organization || !String(body.organization).trim()) errors.push('organization is required');
  }
  if (!partial || body.category !== undefined) {
    if (!CATEGORIES.includes(body.category)) errors.push(`category must be one of: ${CATEGORIES.join(', ')}`);
  }
  if (!partial || body.url !== undefined) {
    try { const u = new URL(body.url); if (!['http:','https:'].includes(u.protocol)) throw new Error(); }
    catch { errors.push('url must be a valid http(s) URL'); }
  }
  if (body.location_type !== undefined && !['remote','onsite','hybrid'].includes(body.location_type)) errors.push('location_type must be remote, onsite or hybrid');
  if (body.cost !== undefined && !['free','paid','unknown'].includes(body.cost)) errors.push('cost must be free, paid or unknown');
  for (const f of ['opens_at','deadline_at']) {
    if (body[f] != null && Number.isNaN(Date.parse(body[f]))) errors.push(`${f} must be an ISO 8601 date/time or null`);
  }
  if (body.tags !== undefined && !Array.isArray(body.tags)) errors.push('tags must be an array of strings');
  return errors;
}

function createApp(db, opts = {}) {
  const adminToken = opts.adminToken || process.env.ADMIN_TOKEN || '';
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'",
    });
    next();
  });
  app.use(express.json({ limit: '100kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  const requireAdmin = (req, res, next) => {
    if (!adminToken) return res.status(503).json({ error: 'Admin writes disabled: ADMIN_TOKEN is not configured' });
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : req.get('x-admin-token');
    const given = Buffer.from(String(token || ''));
    const expected = Buffer.from(adminToken);
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return res.status(401).json({ error: 'Unauthorized: valid admin token required' });
    next();
  };

  app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'avsar', timezone: 'Asia/Katmandu' }));
  app.get('/api/categories', (req, res) => res.json({ categories: CATEGORIES }));

  app.get('/api/opportunities', (req, res) => {
    const { category, q, cost, location_type, sort } = req.query;
    const where = [], params = [];
    if (category) {
      if (!CATEGORIES.includes(category)) return res.status(400).json({ error: `category must be one of: ${CATEGORIES.join(', ')}` });
      where.push('category = ?'); params.push(category);
    }
    if (cost) { where.push('cost = ?'); params.push(cost); }
    if (location_type) { where.push('location_type = ?'); params.push(location_type); }
    if (q) {
      where.push("(title LIKE ? ESCAPE '\\' OR organization LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\' OR tags LIKE ? ESCAPE '\\')");
      const like = `%${String(q).replace(/[\\%_]/g, '\\$&')}%`; params.push(like, like, like, like);
    }
    if (req.query.open_only === 'true') {
      where.push('(deadline_at IS NULL OR deadline_at >= ?)');
      params.push(new Date().toISOString());
    }
    let order = 'CASE WHEN deadline_at IS NULL THEN 1 ELSE 0 END, deadline_at ASC, id ASC';
    if (sort === 'newest') order = 'created_at DESC, id DESC';
    if (sort === 'title') order = 'title COLLATE NOCASE ASC';
    const sql = `SELECT * FROM opportunities ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${order}`;
    const rows = db.prepare(sql).all(...params);
    res.json({ count: rows.length, opportunities: rows.map(rowToOpportunity) });
  });

  // Deadline-reminder foundation: opportunities closing within N days (default 30),
  // soonest first, with days_left computed server-side. A future mailer/Telegram
  // job reads this + the subscribers table; no sending happens in the MVP.
  app.get('/api/opportunities/upcoming', (req, res) => {
    const days = req.query.days === undefined ? 30 : Number(req.query.days);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      return res.status(400).json({ error: 'days must be an integer between 1 and 365' });
    }
    const now = new Date();
    const until = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    const rows = db.prepare(
      'SELECT * FROM opportunities WHERE deadline_at IS NOT NULL AND deadline_at >= ? AND deadline_at <= ? ORDER BY deadline_at ASC, id ASC'
    ).all(now.toISOString(), until.toISOString());
    const opportunities = rows.map(row => {
      const o = rowToOpportunity(row);
      o.days_left = Math.ceil((Date.parse(o.deadline_at) - now.getTime()) / 86400000);
      return o;
    });
    res.json({ count: opportunities.length, days, timezone: 'Asia/Katmandu', opportunities });
  });

  // Email subscribe for deadline reminders (storage only; no mail is sent yet).
  // Simple in-memory per-IP rate limit to blunt list-stuffing abuse.
  const subscribeHits = new Map();
  app.post('/api/subscribe', (req, res) => {
    const nowMs = Date.now();
    const hits = (subscribeHits.get(req.ip) || []).filter(t => nowMs - t < 3600000);
    if (hits.length >= 10) return res.status(429).json({ error: 'Too many subscribe attempts; try again later' });
    hits.push(nowMs); subscribeHits.set(req.ip, hits);
    const email = String((req.body || {}).email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'A valid email address is required' });
    }
    let categories = (req.body || {}).categories;
    if (categories === undefined) categories = [];
    if (!Array.isArray(categories) || categories.some(c => !CATEGORIES.includes(c))) {
      return res.status(400).json({ error: `categories must be an array drawn from: ${CATEGORIES.join(', ')}` });
    }
    const existing = db.prepare('SELECT id FROM subscribers WHERE email = ?').get(email);
    if (existing) return res.status(200).json({ status: 'already_subscribed', email });
    db.prepare('INSERT INTO subscribers (email, categories) VALUES (?, ?)').run(email, JSON.stringify(categories));
    res.status(201).json({ status: 'subscribed', email, categories });
  });

  app.get('/api/subscribers', requireAdmin, (req, res) => {
    const rows = db.prepare('SELECT id, email, categories, created_at FROM subscribers ORDER BY id ASC').all();
    res.json({ count: rows.length, subscribers: rows.map(r => ({ ...r, categories: JSON.parse(r.categories || '[]') })) });
  });

  app.get('/api/opportunities/:id', (req, res) => {
    const row = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Opportunity not found' });
    res.json(rowToOpportunity(row));
  });

  app.post('/api/opportunities', requireAdmin, (req, res) => {
    const errors = validate(req.body || {}, false);
    if (errors.length) return res.status(400).json({ errors });
    const b = req.body;
    const values = FIELDS.map(f => b[f] ?? (f === 'source_url' ? b.url : f === 'location_type' ? 'remote' : f === 'cost' ? 'free' : f.endsWith('_at') ? null : ''));
    const info = db.prepare(`INSERT INTO opportunities (${FIELDS.join(',')}, tags, uncertain) VALUES (${FIELDS.map(() => '?').join(',')}, ?, ?)`)
      .run(...values, JSON.stringify(b.tags || []), b.uncertain ? 1 : 0);
    const row = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(Number(info.lastInsertRowid));
    res.status(201).json(rowToOpportunity(row));
  });

  app.put('/api/opportunities/:id', requireAdmin, (req, res) => {
    const existing = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Opportunity not found' });
    const errors = validate(req.body || {}, true);
    if (errors.length) return res.status(400).json({ errors });
    const sets = [], params = [];
    for (const f of FIELDS) if (req.body[f] !== undefined) { sets.push(`${f} = ?`); params.push(req.body[f]); }
    if (req.body.tags !== undefined) { sets.push('tags = ?'); params.push(JSON.stringify(req.body.tags)); }
    if (req.body.uncertain !== undefined) { sets.push('uncertain = ?'); params.push(req.body.uncertain ? 1 : 0); }
    if (!sets.length) return res.status(400).json({ error: 'No updatable fields provided' });
    sets.push("updated_at = datetime('now')");
    db.prepare(`UPDATE opportunities SET ${sets.join(', ')} WHERE id = ?`).run(...params, req.params.id);
    res.json(rowToOpportunity(db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id)));
  });

  app.delete('/api/opportunities/:id', requireAdmin, (req, res) => {
    const info = db.prepare('DELETE FROM opportunities WHERE id = ?').run(req.params.id);
    if (!info.changes) return res.status(404).json({ error: 'Opportunity not found' });
    res.status(204).send();
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
    if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large' });
    return res.status(500).json({ error: 'Internal server error' });
  });
  return app;
}

module.exports = { createApp, validate };
