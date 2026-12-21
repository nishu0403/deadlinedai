'use strict';
const request = require('supertest');
const { openDb } = require('../src/db');
const { createApp } = require('../src/app');
const { seedDb } = require('../src/seed');

let app;
beforeEach(() => {
  const db = openDb(':memory:');
  seedDb(db);
  app = createApp(db, { adminToken: 'test-token' });
});

const valid = { title: 'Test Hackathon', organization: 'Test Org', category: 'hackathon', url: 'https://example.com/apply', deadline_at: '2027-06-01T18:15:00.000Z' };

describe('health & categories', () => {
  test('GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.timezone).toBe('Asia/Katmandu');
  });
  test('GET /api/categories lists all five', async () => {
    const res = await request(app).get('/api/categories');
    expect(res.body.categories).toEqual(['hackathon', 'internship', 'open-source', 'bug-bounty', 'fellowship']);
  });
});

describe('listing, filtering, search, sorting', () => {
  test('seed data loads (26 researched opportunities)', async () => {
    const res = await request(app).get('/api/opportunities');
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(26);
  });
  test('filter by category', async () => {
    const res = await request(app).get('/api/opportunities?category=bug-bounty');
    expect(res.body.count).toBe(4);
    expect(res.body.opportunities.every(o => o.category === 'bug-bounty')).toBe(true);
  });
  test('invalid category is rejected', async () => {
    expect((await request(app).get('/api/opportunities?category=nope')).status).toBe(400);
  });
  test('search matches title/description/tags', async () => {
    const res = await request(app).get('/api/opportunities?q=gsoc');
    expect(res.body.opportunities.some(o => o.title.includes('Google Summer of Code'))).toBe(true);
  });
  test('default sort: earliest deadline first, no-deadline last', async () => {
    const res = await request(app).get('/api/opportunities');
    const deadlines = res.body.opportunities.map(o => o.deadline_at);
    const dated = deadlines.filter(Boolean);
    expect(dated).toEqual([...dated].sort());
    expect(deadlines[deadlines.length - 1]).toBeNull();
  });
  test('every seeded item has source URL and verified date', async () => {
    const res = await request(app).get('/api/opportunities');
    for (const o of res.body.opportunities) {
      expect(o.source_url).toMatch(/^https:\/\//);
      expect(o.verified_at).toBe('2026-12-21');
    }
  });
  test('uncertain listings are flagged, not hidden', async () => {
    const res = await request(app).get('/api/opportunities?q=Techflow');
    expect(res.body.opportunities[0].uncertain).toBe(true);
    expect(res.body.opportunities[0].nepal_notes).toMatch(/Never pay/);
  });
  test('GET one by id and 404 for missing', async () => {
    const list = await request(app).get('/api/opportunities');
    const id = list.body.opportunities[0].id;
    expect((await request(app).get(`/api/opportunities/${id}`)).status).toBe(200);
    expect((await request(app).get('/api/opportunities/99999')).status).toBe(404);
  });
});

describe('admin CRUD', () => {
  test('create without token is unauthorized', async () => {
    expect((await request(app).post('/api/opportunities').send(valid)).status).toBe(401);
  });
  test('create with token, then read back', async () => {
    const res = await request(app).post('/api/opportunities').set('Authorization', 'Bearer test-token').send(valid);
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Test Hackathon');
    const got = await request(app).get(`/api/opportunities/${res.body.id}`);
    expect(got.body.organization).toBe('Test Org');
  });
  test('validation rejects bad category and bad URL', async () => {
    const res = await request(app).post('/api/opportunities').set('Authorization', 'Bearer test-token')
      .send({ title: 'X', organization: 'Y', category: 'party', url: 'not-a-url' });
    expect(res.status).toBe(400);
    expect(res.body.errors.length).toBeGreaterThanOrEqual(2);
  });
  test('update and delete with token', async () => {
    const created = await request(app).post('/api/opportunities').set('Authorization', 'Bearer test-token').send(valid);
    const id = created.body.id;
    const updated = await request(app).put(`/api/opportunities/${id}`).set('Authorization', 'Bearer test-token').send({ cost: 'paid' });
    expect(updated.body.cost).toBe('paid');
    expect((await request(app).delete(`/api/opportunities/${id}`).set('Authorization', 'Bearer test-token')).status).toBe(204);
    expect((await request(app).get(`/api/opportunities/${id}`)).status).toBe(404);
  });
  test('writes disabled when no admin token configured', async () => {
    const noAdmin = createApp(openDb(':memory:'), { adminToken: '' });
    const prev = process.env.ADMIN_TOKEN; delete process.env.ADMIN_TOKEN;
    const app2 = createApp(openDb(':memory:'));
    expect((await request(app2).post('/api/opportunities').send(valid)).status).toBe(503);
    if (prev) process.env.ADMIN_TOKEN = prev;
    expect(noAdmin).toBeDefined();
  });
});

describe('deadline reminders: upcoming + subscribe', () => {
  test('GET /api/opportunities/upcoming returns soonest-first with days_left', async () => {
    const res = await request(app).get('/api/opportunities/upcoming?days=365');
    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThan(0);
    const deadlines = res.body.opportunities.map(o => o.deadline_at);
    expect(deadlines).toEqual([...deadlines].sort());
    for (const o of res.body.opportunities) {
      expect(o.deadline_at).toBeTruthy();
      expect(o.days_left).toBeGreaterThanOrEqual(0);
      expect(o.days_left).toBeLessThanOrEqual(365);
    }
  });
  test('upcoming rejects invalid days', async () => {
    expect((await request(app).get('/api/opportunities/upcoming?days=0')).status).toBe(400);
    expect((await request(app).get('/api/opportunities/upcoming?days=abc')).status).toBe(400);
  });
  test('subscribe stores email, duplicate is idempotent, invalid rejected', async () => {
    const first = await request(app).post('/api/subscribe').send({ email: 'Student@Example.com', categories: ['hackathon'] });
    expect(first.status).toBe(201);
    expect(first.body.email).toBe('student@example.com');
    const dup = await request(app).post('/api/subscribe').send({ email: 'student@example.com' });
    expect(dup.status).toBe(200);
    expect(dup.body.status).toBe('already_subscribed');
    expect((await request(app).post('/api/subscribe').send({ email: 'not-an-email' })).status).toBe(400);
    expect((await request(app).post('/api/subscribe').send({ email: 'a@b.co', categories: ['party'] })).status).toBe(400);
  });
  test('subscribers list is admin-only', async () => {
    await request(app).post('/api/subscribe').send({ email: 'x@y.co' });
    expect((await request(app).get('/api/subscribers')).status).toBe(401);
    const res = await request(app).get('/api/subscribers').set('Authorization', 'Bearer test-token');
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(1);
  });
});

describe('security hardening', () => {
  test('security headers present, x-powered-by absent', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
  test('search treats % and _ as literals, not wildcards', async () => {
    const res = await request(app).get('/api/opportunities?q=%25');
    expect(res.status).toBe(200);
    // Only listings literally containing '%' match (3 seeded), not all 26.
    expect(res.body.count).toBeGreaterThan(0);
    expect(res.body.count).toBeLessThan(26);
    for (const o of res.body.opportunities) {
      expect(`${o.title} ${o.organization} ${o.description} ${(o.tags||[]).join(' ')}`).toContain('%');
    }
  });
  test('malformed JSON returns JSON 400, not an HTML stack page', async () => {
    const res = await request(app).post('/api/subscribe')
      .set('Content-Type', 'application/json').send('{not json');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid JSON body');
  });
  test('subscribe is rate limited per IP', async () => {
    const { createApp } = require('../src/app');
    const { openDb } = require('../src/db');
    const fresh = createApp(openDb(':memory:'), { adminToken: 'test-token' });
    let last;
    for (let i = 0; i < 11; i++) {
      last = await request(fresh).post('/api/subscribe').send({ email: `u${i}@example.com` });
    }
    expect(last.status).toBe(429);
  });
});
