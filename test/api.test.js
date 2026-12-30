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
    expect(res.body.listings.total).toBe(26);
    expect(res.body.listings.open + res.body.listings.expired).toBe(26);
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
      expect(['2026-12-21', '2026-12-25', '2026-12-29', '2026-12-30']).toContain(o.verified_at);
    }
  });
  test('Dec 25 sweep: closed listings are expired, re-checked ones carry the new date', async () => {
    const res = await request(app).get('/api/opportunities');
    const byTitle = Object.fromEntries(res.body.opportunities.map(o => [o.title, o]));
    // Deadlines 23 and 24 Dec 2026, sources re-checked 25 Dec: closed.
    expect(byTitle['Full Stack Developer Internship (Clock B)'].is_expired).toBe(true);
    expect(byTitle['Full Stack Developer Internship (Clock B)'].verified_at).toBe('2026-12-25');
    expect(byTitle['UNESCO Chair Student Fellowship 2027 (UBC)'].is_expired).toBe(true);
    expect(byTitle['UNESCO Chair Student Fellowship 2027 (UBC)'].proof).toMatch(/Sweep 25 Dec 2026/);
    // Closed 30 Dec 2026 within office hours. The notice gives no clock
    // time; winter government office hours end 4 PM, so the close was
    // 16:00 NPT, not the previously encoded 17:00. Card stays visible,
    // marked expired.
    const china = byTitle['China & Bangladesh Government Scholarships 2027/28 (Nepal Ministry call)'];
    expect(china.verified_at).toBe('2026-12-30');
    expect(china.deadline_at).toBe('2026-12-30T16:00:00+05:45');
    expect(china.is_expired).toBe(true);
    expect(china.proof).toMatch(/closed 30 Dec 2026 at 4:00 PM NPT/);
    expect(china.nepal_notes).toMatch(/Closed 30 Dec 2026 at 4:00 PM NPT/);
  });
  test('re-seeding refreshes deadlines on an existing DB, reports survive by id', () => {
    const db = openDb(':memory:'); seedDb(db);
    const row = db.prepare("SELECT id FROM opportunities WHERE title = 'Full Stack Developer Internship (Clock B)'").get();
    db.prepare("UPDATE opportunities SET deadline_at = '2027-01-01T00:00:00Z', verified_at = '2026-12-21' WHERE id = ?").run(row.id);
    db.prepare("INSERT INTO reports (opportunity_id, outcome) VALUES (?, 'applied')").run(row.id);
    seedDb(db);
    const after = db.prepare('SELECT deadline_at, verified_at FROM opportunities WHERE id = ?').get(row.id);
    expect(after.deadline_at).toBe('2026-12-23T23:59:59+05:45');
    expect(after.verified_at).toBe('2026-12-25');
    expect(db.prepare('SELECT COUNT(*) AS c FROM reports WHERE opportunity_id = ?').get(row.id).c).toBe(1);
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

describe('v2 verdicts', () => {
  test('every seeded listing has a verdict, payout route and proof', async () => {
    const res = await request(app).get('/api/opportunities');
    for (const o of res.body.opportunities) {
      expect(['can_apply', 'cant_apply', 'not_confirmed']).toContain(o.verdict);
      expect(o.payout_route.length).toBeGreaterThan(3);
      expect(o.proof.length).toBeGreaterThan(20);
    }
  });
  test('final-year traps are cant_apply, uncertain ones are not dressed as yes', async () => {
    const res = await request(app).get('/api/opportunities?verdict=cant_apply');
    expect(res.body.count).toBe(5);
    expect(res.body.opportunities.some(o => o.title.includes('Clock B'))).toBe(true);
    const nc = await request(app).get('/api/opportunities?verdict=not_confirmed');
    expect(nc.body.opportunities.some(o => o.title.includes('YesWeHack'))).toBe(true);
    expect((await request(app).get('/api/opportunities?verdict=maybe')).status).toBe(400);
  });
});

describe('v2 student reports', () => {
  test('report, counts on listing and card payload, paid via method', async () => {
    const list = await request(app).get('/api/opportunities?category=bug-bounty');
    const id = list.body.opportunities[0].id;
    expect(list.body.opportunities[0].report_counts).toEqual({ applied: 0, selected: 0, paid: 0, rejected: 0, paid_via: [] });
    const r1 = await request(app).post(`/api/listings/${id}/reports`).send({ outcome: 'applied', year: 'Year 2' });
    expect(r1.status).toBe(201);
    const r2 = await request(app).post(`/api/listings/${id}/reports`).send({ outcome: 'paid', payout_method: 'SWIFT', note: 'Took 9 days' });
    expect(r2.body.report_counts).toMatchObject({ applied: 1, paid: 1 });
    expect(r2.body.report_counts.paid_via).toEqual([{ method: 'SWIFT', count: 1 }]);
    const after = await request(app).get(`/api/opportunities/${id}`);
    expect(after.body.report_counts.applied).toBe(1);
    const counts = await request(app).get(`/api/listings/${id}/reports`);
    expect(counts.body.report_counts.paid).toBe(1);
  });
  test('report validation: bad outcome, missing listing, links in note', async () => {
    const list = await request(app).get('/api/opportunities');
    const id = list.body.opportunities[0].id;
    expect((await request(app).post(`/api/listings/${id}/reports`).send({ outcome: 'won' })).status).toBe(400);
    expect((await request(app).post('/api/listings/99999/reports').send({ outcome: 'applied' })).status).toBe(404);
    expect((await request(app).post(`/api/listings/${id}/reports`).send({ outcome: 'applied', note: 'see https://spam.example' })).status).toBe(400);
  });
  test('admin reports list requires token and shows notes', async () => {
    const list = await request(app).get('/api/opportunities');
    const id = list.body.opportunities[0].id;
    await request(app).post(`/api/listings/${id}/reports`).send({ outcome: 'selected', note: 'Interview next week' });
    expect((await request(app).get('/api/reports')).status).toBe(401);
    const res = await request(app).get('/api/reports').set('Authorization', 'Bearer test-token');
    expect(res.body.count).toBe(1);
    expect(res.body.reports[0].note).toBe('Interview next week');
  });
});

describe('v2 alerts', () => {
  test('subscribe stores year and categories, re-subscribe updates prefs', async () => {
    const r = await request(app).post('/api/subscribe').send({ email: 'a@example.com', categories: ['hackathon'], year: 'Year 2' });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ year: 'Year 2', categories: ['hackathon'] });
    const again = await request(app).post('/api/subscribe').send({ email: 'a@example.com', categories: ['internship'], year: 'Year 3' });
    expect(again.body.status).toBe('already_subscribed');
    const subs = await request(app).get('/api/subscribers').set('Authorization', 'Bearer test-token');
    expect(subs.body.subscribers[0]).toMatchObject({ year: 'Year 3', categories: ['internship'] });
  });
  test('digest preview is admin-only and honest that nothing sends', async () => {
    await request(app).post('/api/subscribe').send({ email: 'b@example.com', categories: [] });
    expect((await request(app).get('/api/admin/digest?days=365')).status).toBe(401);
    const res = await request(app).get('/api/admin/digest?days=365').set('Authorization', 'Bearer test-token');
    expect(res.body.sending).toBe(false);
    expect(res.body.digests[0].email).toBe('b@example.com');
    expect(res.body.digests[0].listings.length).toBeGreaterThan(0);
    expect((await request(app).get('/api/admin/digest?days=0').set('Authorization', 'Bearer test-token')).status).toBe(400);
  });
});

describe('db integrity', () => {
  test('deleting an opportunity cascades to its student reports', async () => {
    const db = openDb(':memory:'); seedDb(db);
    const a = createApp(db, { adminToken: 'test-token' });
    const list = await request(a).get('/api/opportunities');
    const id = list.body.opportunities[0].id;
    await request(a).post(`/api/listings/${id}/reports`).send({ outcome: 'applied' });
    expect(db.prepare('SELECT COUNT(*) AS c FROM reports').get().c).toBe(1);
    await request(a).delete(`/api/opportunities/${id}`).set('Authorization', 'Bearer test-token');
    expect(db.prepare('SELECT COUNT(*) AS c FROM reports').get().c).toBe(0);
  });
});

describe('expired listings', () => {
  test('past deadline is flagged is_expired with negative days_left', async () => {
    const created = await request(app).post('/api/opportunities').set('Authorization', 'Bearer test-token')
      .send({ ...valid, title: 'Already Closed', deadline_at: '2020-01-01T00:00:00.000Z' });
    expect(created.body.is_expired).toBe(true);
    expect(created.body.days_left).toBeLessThan(0);
    const open = await request(app).get('/api/opportunities?open_only=true');
    expect(open.body.opportunities.some(o => o.title === 'Already Closed')).toBe(false);
  });
  test('no-deadline listing is not expired and days_left is null', async () => {
    const res = await request(app).get('/api/opportunities?q=Bugcrowd');
    expect(res.body.opportunities[0].is_expired).toBe(false);
    expect(res.body.opportunities[0].days_left).toBeNull();
  });
});

describe('query validation', () => {
  test('invalid cost/location_type/sort/open_only are 400, not silent empty lists', async () => {
    for (const qs of ['cost=cheap','location_type=moon','sort=random','open_only=yes']) {
      expect((await request(app).get(`/api/opportunities?${qs}`)).status).toBe(400);
    }
    expect((await request(app).get('/api/opportunities?cost=free&sort=title&open_only=false')).status).toBe(200);
  });
});

describe('admin write validation hardening', () => {
  const post = body => request(app).post('/api/opportunities').set('Authorization', 'Bearer test-token').send(body);
  test('rejects bad source_url, verified_at, inverted dates, junk tags', async () => {
    expect((await post({ ...valid, source_url: 'javascript:alert(1)' })).status).toBe(400);
    expect((await post({ ...valid, verified_at: 'yesterday-ish' })).status).toBe(400);
    expect((await post({ ...valid, opens_at: '2027-06-02T00:00:00Z' })).status).toBe(400);
    expect((await post({ ...valid, tags: ['ok', 42] })).status).toBe(400);
    expect((await post({ ...valid, tags: Array(21).fill('x') })).status).toBe(400);
    expect((await post({ ...valid, tags: ['hackathon', 'nepal'] })).status).toBe(201);
  });
});

describe('report note hygiene', () => {
  test('bare-domain and www links in notes are rejected too', async () => {
    const list = await request(app).get('/api/opportunities');
    const id = list.body.opportunities[0].id;
    for (const note of ['visit www.spam.example', 'go to spam-site.com now', 'see https://x.example']) {
      expect((await request(app).post(`/api/listings/${id}/reports`).send({ outcome: 'applied', note })).status).toBe(400);
    }
    expect((await request(app).post(`/api/listings/${id}/reports`).send({ outcome: 'applied', note: 'Applied from Pokhara, took 10 min' })).status).toBe(201);
  });
  test('payout_method is dropped unless outcome is paid', async () => {
    const list = await request(app).get('/api/opportunities');
    const id = list.body.opportunities[0].id;
    await request(app).post(`/api/listings/${id}/reports`).send({ outcome: 'applied', payout_method: 'SWIFT' });
    const res = await request(app).get('/api/reports').set('Authorization', 'Bearer test-token');
    expect(res.body.reports[0].payout_method).toBe('');
  });
});

describe('subscribe hygiene', () => {
  test('over-long email rejected, duplicate categories deduped', async () => {
    expect((await request(app).post('/api/subscribe').send({ email: 'a'.repeat(250) + '@example.com' })).status).toBe(400);
    const res = await request(app).post('/api/subscribe').send({ email: 'dup@example.com', categories: ['hackathon', 'hackathon', 'internship'] });
    expect(res.status).toBe(201);
    expect(res.body.categories).toEqual(['hackathon', 'internship']);
  });
});

describe('pagination', () => {
  test('limit/offset page through results, total stays honest', async () => {
    const page1 = await request(app).get('/api/opportunities?limit=5&offset=0');
    expect(page1.body).toMatchObject({ count: 5, total: 26, limit: 5, offset: 0 });
    const page2 = await request(app).get('/api/opportunities?limit=5&offset=5');
    expect(page2.body.opportunities[0].id).not.toBe(page1.body.opportunities[0].id);
    const all = await request(app).get('/api/opportunities');
    expect(all.body).toMatchObject({ count: 26, total: 26, limit: null, offset: 0 });
    expect((await request(app).get('/api/opportunities?limit=0')).status).toBe(400);
    expect((await request(app).get('/api/opportunities?limit=999')).status).toBe(400);
    expect((await request(app).get('/api/opportunities?offset=-1')).status).toBe(400);
  });
});

describe('cache headers', () => {
  test('API is no-store, HTML revalidates, assets cache briefly', async () => {
    expect((await request(app).get('/api/health')).headers['cache-control']).toBe('no-store');
    expect((await request(app).get('/')).headers['cache-control']).toBe('no-cache');
    expect((await request(app).get('/styles.css')).headers['cache-control']).toContain('max-age=3600');
  });
});

describe('deepseek review fixes', () => {
  test('PUT cannot move deadline before existing opens_at', async () => {
    const created = await request(app).post('/api/opportunities').set('Authorization', 'Bearer test-token')
      .send({ title: 'T', organization: 'O', category: 'hackathon', url: 'https://example.com', opens_at: '2027-06-01', deadline_at: '2027-07-01' });
    const res = await request(app).put(`/api/opportunities/${created.body.id}`).set('Authorization', 'Bearer test-token').send({ deadline_at: '2027-05-01' });
    expect(res.status).toBe(400);
  });
  test('PUT null text field is 400 not 500; array date rejected', async () => {
    const list = await request(app).get('/api/opportunities');
    const id = list.body.opportunities[0].id;
    expect((await request(app).put(`/api/opportunities/${id}`).set('Authorization', 'Bearer test-token').send({ description: null })).status).toBe(400);
    expect((await request(app).put(`/api/opportunities/${id}`).set('Authorization', 'Bearer test-token').send({ deadline_at: ['2027-01-01'] })).status).toBe(400);
  });
  test('date-only deadline stored normalized ISO', async () => {
    const created = await request(app).post('/api/opportunities').set('Authorization', 'Bearer test-token')
      .send({ title: 'T2', organization: 'O', category: 'hackathon', url: 'https://example.com', deadline_at: '2027-06-01' });
    expect(created.body.deadline_at).toBe('2027-06-01T00:00:00.000Z');
  });
});
