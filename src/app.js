'use strict';
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { rowToOpportunity, CATEGORIES, VERDICTS, REPORT_OUTCOMES } = require('./db');
const { checkOffer } = require('./checker');

const FIELDS = ['title','organization','category','description','url','source_url','location_type','location','cost','opens_at','deadline_at','eligibility_notes','nepal_notes','payout_notes','verified_at','verdict','payout_route','proof'];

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
  for (const f of ['description','location','eligibility_notes','nepal_notes','payout_notes','payout_route','proof']) {
    if (body[f] !== undefined && typeof body[f] !== 'string') errors.push(`${f} must be a string`);
  }
  for (const f of ['opens_at','deadline_at']) {
    if (body[f] != null && (typeof body[f] !== 'string' || Number.isNaN(Date.parse(body[f])))) errors.push(`${f} must be an ISO 8601 date/time or null`);
  }
  if (body.source_url !== undefined && body.source_url !== '') {
    try { const u = new URL(body.source_url); if (!['http:','https:'].includes(u.protocol)) throw new Error(); }
    catch { errors.push('source_url must be a valid http(s) URL'); }
  }
  if (body.verified_at != null && body.verified_at !== '' && (typeof body.verified_at !== 'string' || Number.isNaN(Date.parse(body.verified_at)))) {
    errors.push('verified_at must be an ISO 8601 date/time or null');
  }
  if (body.opens_at && body.deadline_at && Date.parse(body.deadline_at) < Date.parse(body.opens_at)) {
    errors.push('deadline_at must not be before opens_at');
  }
  if (body.tags !== undefined && (!Array.isArray(body.tags) || body.tags.length > 20 ||
      body.tags.some(t => typeof t !== 'string' || !t.trim() || t.length > 40))) {
    errors.push('tags must be an array of up to 20 short strings');
  }
  if (body.verdict !== undefined && !VERDICTS.includes(body.verdict)) errors.push(`verdict must be one of: ${VERDICTS.join(', ')}`);
  return errors;
}

function createApp(db, opts = {}) {
  const adminToken = opts.adminToken || process.env.ADMIN_TOKEN || '';
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render proxy: without this req.ip is the proxy for everyone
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
  // API answers must never be cached (deadlines move); static assets get
  // an hour - filenames are not hashed, so longer would strand old CSS/JS.
  app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use(express.static(path.join(__dirname, '..', 'public'), {
    maxAge: '1h',
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
    },
  }));

  const requireAdmin = (req, res, next) => {
    if (!adminToken) return res.status(503).json({ error: 'Admin writes disabled: ADMIN_TOKEN is not configured' });
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : req.get('x-admin-token');
    const given = Buffer.from(String(token || ''));
    const expected = Buffer.from(adminToken);
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return res.status(401).json({ error: 'Unauthorized: valid admin token required' });
    next();
  };

  // Student report counts per listing, e.g. { applied: 3, paid: 1 }.
  // Reports are anonymous and self-reported; counts are shown as-is.
  const withReportCounts = (opps) => {
    if (!opps.length) return opps;
    const ids = opps.map(o => o.id);
    const rows = db.prepare(
      `SELECT opportunity_id, outcome, COUNT(*) AS c FROM reports WHERE opportunity_id IN (${ids.map(() => '?').join(',')}) GROUP BY opportunity_id, outcome`
    ).all(...ids);
    const paidVia = db.prepare(
      `SELECT opportunity_id, payout_method, COUNT(*) AS c FROM reports
       WHERE outcome = 'paid' AND payout_method != '' AND opportunity_id IN (${ids.map(() => '?').join(',')})
       GROUP BY opportunity_id, payout_method ORDER BY c DESC`
    ).all(...ids);
    const byId = new Map(opps.map(o => [o.id, { applied: 0, selected: 0, paid: 0, rejected: 0, paid_via: [] }]));
    for (const r of rows) if (byId.has(r.opportunity_id)) byId.get(r.opportunity_id)[r.outcome] = r.c;
    for (const r of paidVia) if (byId.has(r.opportunity_id)) byId.get(r.opportunity_id).paid_via.push({ method: r.payout_method, count: r.c });
    return opps.map(o => ({ ...o, report_counts: byId.get(o.id) }));
  };

  app.get('/api/health', (req, res) => {
    // Real DB probe + listing counts: a health check that cannot fail is
    // decoration. Chowkidar reads this overnight.
    try {
      const nowIso = new Date().toISOString();
      const row = db.prepare(`SELECT COUNT(*) AS total,
        SUM(CASE WHEN deadline_at IS NOT NULL AND deadline_at < ? THEN 1 ELSE 0 END) AS expired
        FROM opportunities`).get(nowIso);
      res.json({ status: 'ok', service: 'deadlinedai', timezone: 'Asia/Katmandu',
        listings: { total: row.total, expired: row.expired || 0, open: row.total - (row.expired || 0) } });
    } catch {
      res.status(503).json({ status: 'error', service: 'deadlinedai', error: 'database unavailable' });
    }
  });
  app.get('/api/categories', (req, res) => res.json({ categories: CATEGORIES }));

  // "Check before you pay" v0.1: deterministic red-flag rules over pasted
  // consultancy/scholarship offer text (docs/checker-rules-draft.md).
  // Nothing is stored — students paste private chats, so the text is
  // checked in memory and discarded. Verdict is never "safe".
  app.post('/api/check-offer', (req, res) => {
    const text = (req.body || {}).text;
    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'text is required: paste the offer you were sent' });
    }
    if (text.length > 10000) {
      return res.status(400).json({ error: 'text must be at most 10000 characters' });
    }
    res.json(checkOffer(text));
  });

  app.get('/api/opportunities', (req, res) => {
    const { category, q, cost, location_type, sort, verdict } = req.query;
    const where = [], params = [];
    if (category) {
      if (!CATEGORIES.includes(category)) return res.status(400).json({ error: `category must be one of: ${CATEGORIES.join(', ')}` });
      where.push('category = ?'); params.push(category);
    }
    if (verdict) {
      if (!VERDICTS.includes(verdict)) return res.status(400).json({ error: `verdict must be one of: ${VERDICTS.join(', ')}` });
      where.push('verdict = ?'); params.push(verdict);
    }
    if (cost) {
      if (!['free','paid','unknown'].includes(cost)) return res.status(400).json({ error: 'cost must be free, paid or unknown' });
      where.push('cost = ?'); params.push(cost);
    }
    if (location_type) {
      if (!['remote','onsite','hybrid'].includes(location_type)) return res.status(400).json({ error: 'location_type must be remote, onsite or hybrid' });
      where.push('location_type = ?'); params.push(location_type);
    }
    if (sort !== undefined && !['deadline','newest','title'].includes(sort)) {
      return res.status(400).json({ error: 'sort must be deadline, newest or title' });
    }
    if (req.query.open_only !== undefined && !['true','false'].includes(req.query.open_only)) {
      return res.status(400).json({ error: 'open_only must be true or false' });
    }
    if (q) {
      where.push("(title LIKE ? ESCAPE '\\' OR organization LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\' OR tags LIKE ? ESCAPE '\\')");
      const like = `%${String(q).replace(/[\\%_]/g, '\\$&')}%`; params.push(like, like, like, like);
    }
    if (req.query.open_only === 'true') {
      where.push('(deadline_at IS NULL OR deadline_at >= ?)');
      params.push(new Date().toISOString());
    }
    // Optional pagination for API consumers; default stays 'everything'
    // so the current frontend and Chowkidar checks are unaffected.
    const limit = req.query.limit === undefined ? null : Number(req.query.limit);
    const offset = req.query.offset === undefined ? 0 : Number(req.query.offset);
    if (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 200)) {
      return res.status(400).json({ error: 'limit must be an integer between 1 and 200' });
    }
    if (!Number.isInteger(offset) || offset < 0) {
      return res.status(400).json({ error: 'offset must be a non-negative integer' });
    }
    let order = 'CASE WHEN deadline_at IS NULL THEN 1 ELSE 0 END, deadline_at ASC, id ASC';
    if (sort === 'newest') order = 'created_at DESC, id DESC';
    if (sort === 'title') order = 'title COLLATE NOCASE ASC';
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const total = db.prepare(`SELECT COUNT(*) AS c FROM opportunities ${whereSql}`).get(...params).c;
    const pageSql = limit === null ? '' : ' LIMIT ? OFFSET ?';
    const rows = db.prepare(`SELECT * FROM opportunities ${whereSql} ORDER BY ${order}${pageSql}`)
      .all(...params, ...(limit === null ? [] : [limit, offset]));
    // NB: rows.map(rowToOpportunity) would pass the array index as
    // rowToOpportunity's `now`, so nothing ever looked expired in the
    // list. The Dec 25 sweep test caught Clock B rendering as open.
    res.json({ count: rows.length, total, limit, offset,
      opportunities: withReportCounts(rows.map(r => rowToOpportunity(r))) });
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
    res.json({ count: opportunities.length, days, timezone: 'Asia/Katmandu', opportunities: withReportCounts(opportunities) });
  });

  // Email subscribe for deadline reminders (storage only; no mail is sent yet).
  // Simple in-memory per-IP rate limit to blunt list-stuffing abuse.
  const subscribeHits = new Map();
  app.post('/api/subscribe', (req, res) => {
    const nowMs = Date.now();
    const hits = (subscribeHits.get(req.ip) || []).filter(t => nowMs - t < 3600000);
    if (hits.length >= 10) return res.status(429).json({ error: 'Too many subscribe attempts; try again later' });
    hits.push(nowMs); subscribeHits.set(req.ip, hits);
    if (subscribeHits.size > 10000) for (const [k, v] of subscribeHits) if (nowMs - v[v.length-1] >= 3600000) subscribeHits.delete(k);
    const email = String((req.body || {}).email || '').trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'A valid email address is required' });
    }
    let categories = (req.body || {}).categories;
    if (categories === undefined) categories = [];
    if (!Array.isArray(categories) || categories.some(c => !CATEGORIES.includes(c))) {
      return res.status(400).json({ error: `categories must be an array drawn from: ${CATEGORIES.join(', ')}` });
    }
    categories = [...new Set(categories)];
    const year = String((req.body || {}).year || '').trim().slice(0, 40);
    const existing = db.prepare('SELECT id FROM subscribers WHERE email = ?').get(email);
    if (existing) {
      db.prepare('UPDATE subscribers SET categories = ?, year = ? WHERE email = ?').run(JSON.stringify(categories), year, email);
      return res.status(200).json({ status: 'already_subscribed', email, categories, year });
    }
    db.prepare('INSERT INTO subscribers (email, categories, year) VALUES (?, ?, ?)').run(email, JSON.stringify(categories), year);
    res.status(201).json({ status: 'subscribed', email, categories, year });
  });

  app.get('/api/subscribers', requireAdmin, (req, res) => {
    const rows = db.prepare('SELECT id, email, categories, year, created_at FROM subscribers ORDER BY id ASC').all();
    res.json({ count: rows.length, subscribers: rows.map(r => ({ ...r, categories: JSON.parse(r.categories || '[]') })) });
  });

  // Anonymous student reports: "I applied / got selected / got paid this way".
  // This is the part a copied list cannot copy. Self-reported, so the UI
  // labels counts as student reports, not verified facts.
  const reportHits = new Map();
  app.post('/api/listings/:id/reports', (req, res) => {
    const nowMs = Date.now();
    const hits = (reportHits.get(req.ip) || []).filter(t => nowMs - t < 3600000);
    if (hits.length >= 20) return res.status(429).json({ error: 'Too many reports from this connection; try again later' });
    const opp = db.prepare('SELECT id FROM opportunities WHERE id = ?').get(req.params.id);
    if (!opp) return res.status(404).json({ error: 'Opportunity not found' });
    const b = req.body || {};
    if (!REPORT_OUTCOMES.includes(b.outcome)) {
      return res.status(400).json({ error: `outcome must be one of: ${REPORT_OUTCOMES.join(', ')}` });
    }
    // Payout method only means something on a paid report; storing it on
    // applied/rejected rows pollutes the paid_via evidence later.
    const payoutMethod = b.outcome === 'paid' ? String(b.payout_method || '').trim().slice(0, 60) : '';
    const note = String(b.note || '').trim().slice(0, 280);
    const year = String(b.year || '').trim().slice(0, 40);
    if (/https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|np|xyz|top|link)\b/i.test(note)) return res.status(400).json({ error: 'Links are not allowed in report notes' });
    hits.push(nowMs); reportHits.set(req.ip, hits);
    if (reportHits.size > 10000) for (const [k, v] of reportHits) if (nowMs - v[v.length-1] >= 3600000) reportHits.delete(k);
    const info = db.prepare('INSERT INTO reports (opportunity_id, outcome, payout_method, note, year) VALUES (?, ?, ?, ?, ?)')
      .run(opp.id, b.outcome, payoutMethod, note, year);
    const counts = withReportCounts([{ id: opp.id }])[0].report_counts;
    res.status(201).json({ status: 'reported', id: Number(info.lastInsertRowid), report_counts: counts });
  });

  app.get('/api/listings/:id/reports', (req, res) => {
    const opp = db.prepare('SELECT id FROM opportunities WHERE id = ?').get(req.params.id);
    if (!opp) return res.status(404).json({ error: 'Opportunity not found' });
    const counts = withReportCounts([{ id: opp.id }])[0].report_counts;
    res.json({ opportunity_id: opp.id, report_counts: counts });
  });

  app.get('/api/reports', requireAdmin, (req, res) => {
    const rows = db.prepare(
      `SELECT r.id, r.opportunity_id, o.title, r.outcome, r.payout_method, r.note, r.year, r.created_at
       FROM reports r JOIN opportunities o ON o.id = r.opportunity_id ORDER BY r.id DESC`
    ).all();
    res.json({ count: rows.length, reports: rows });
  });

  // Deadline digest preview (admin). No mail provider is wired up yet, so
  // nothing is sent; this shows exactly what each subscriber would get.
  app.get('/api/admin/digest', requireAdmin, (req, res) => {
    const days = req.query.days === undefined ? 7 : Number(req.query.days);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      return res.status(400).json({ error: 'days must be an integer between 1 and 365' });
    }
    const now = new Date();
    const until = new Date(now.getTime() + days * 86400000);
    const closing = db.prepare(
      'SELECT * FROM opportunities WHERE deadline_at IS NOT NULL AND deadline_at >= ? AND deadline_at <= ? ORDER BY deadline_at ASC'
    ).all(now.toISOString(), until.toISOString()).map(r => rowToOpportunity(r));
    const subs = db.prepare('SELECT email, categories, year FROM subscribers ORDER BY id ASC').all();
    const digests = subs.map(sub => {
      const cats = JSON.parse(sub.categories || '[]');
      const matched = closing.filter(o => !cats.length || cats.includes(o.category));
      return { email: sub.email, year: sub.year, categories: cats, listings: matched.map(o => ({ title: o.title, verdict: o.verdict, deadline_at: o.deadline_at })) };
    });
    res.json({ sending: false, note: 'Preview only. No mail provider connected yet, nothing was sent.', days, closing_count: closing.length, digests });
  });

  app.get('/api/opportunities/:id', (req, res) => {
    const row = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Opportunity not found' });
    res.json(withReportCounts([rowToOpportunity(row)])[0]);
  });

  app.post('/api/opportunities', requireAdmin, (req, res) => {
    const errors = validate(req.body || {}, false);
    if (errors.length) return res.status(400).json({ errors });
    const b = req.body;
    const norm = (f, v) => (f.endsWith('_at') && v) ? new Date(v).toISOString() : v;
    const values = FIELDS.map(f => norm(f, b[f]) ?? (f === 'source_url' ? b.url : f === 'location_type' ? 'remote' : f === 'cost' ? 'free' : f.endsWith('_at') ? null : f === 'verdict' ? 'not_confirmed' : ''));
    const info = db.prepare(`INSERT INTO opportunities (${FIELDS.join(',')}, tags, uncertain) VALUES (${FIELDS.map(() => '?').join(',')}, ?, ?)`)
      .run(...values, JSON.stringify(b.tags || []), b.uncertain ? 1 : 0);
    const row = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(Number(info.lastInsertRowid));
    res.status(201).json(rowToOpportunity(row));
  });

  app.put('/api/opportunities/:id', requireAdmin, (req, res) => {
    const existing = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Opportunity not found' });
    const merged = {}; for (const f of FIELDS) merged[f] = existing[f];
    const errors = validate({ ...merged, ...(req.body || {}) }, true);
    if (errors.length) return res.status(400).json({ errors });
    const sets = [], params = [];
    for (const f of FIELDS) if (req.body[f] !== undefined) { sets.push(`${f} = ?`); params.push(f.endsWith('_at') && req.body[f] ? new Date(req.body[f]).toISOString() : req.body[f]); }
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
