'use strict';
const request = require('supertest');
const { checkOffer } = require('../src/checker');
const { openDb } = require('../src/db');
const { createApp } = require('../src/app');
const { seedDb } = require('../src/seed');

describe('checkOffer rules', () => {
  test('guaranteed visa is STOP (R01)', () => {
    const r = checkOffer('Study in Australia, guaranteed visa, tuition Rs 20 lakh at XYZ University, scholarship available.');
    expect(r.verdict).toBe('STOP');
    expect(r.flags.some(f => f.id === 'R01')).toBe(true);
  });
  test('guaranteed scholarship is STOP (R02)', () => {
    const r = checkOffer('Guaranteed scholarship for our college program, fee details on visit.');
    expect(r.flags.some(f => f.id === 'R02' && f.severity === 'STOP')).toBe(true);
  });
  test('named not-open scholarship prompts funder check (R03)', () => {
    const r = checkOffer('Commonwealth Scholarship seats open through us, university fee Rs 5 lakh.');
    expect(r.flags.some(f => f.id === 'R03')).toBe(true);
    expect(r.flags.find(f => f.id === 'R03').check).toMatch(/official/i);
  });
  test('cash / personal account is STOP (R05)', () => {
    const r = checkOffer('Pay in cash at our office for the university program, total fee 8 lakh.');
    expect(r.flags.some(f => f.id === 'R05')).toBe(true);
  });
  test('pressure + originals are CAUTION, overall CAUTION (R12/R13)', () => {
    const r = checkOffer('Only 2 seats left for this college program, fee Rs 6 lakh. Submit your original passport today.');
    expect(r.verdict).toBe('CAUTION');
    expect(r.flags.map(f => f.id)).toEqual(expect.arrayContaining(['R12', 'R13']));
  });
  test('secrecy is STOP (R14)', () => {
    const r = checkOffer('Special scholarship offer at our institute, fee waived. Don\'t tell anyone about this price.');
    expect(r.flags.some(f => f.id === 'R14' && f.severity === 'STOP')).toBe(true);
  });
  test('loan dressed as scholarship is STOP (R17)', () => {
    const r = checkOffer('Fully funded scholarship program at partner university. You repay in monthly installments after graduation, fee covered.');
    expect(r.flags.some(f => f.id === 'R17')).toBe(true);
  });
  test('vague pitch is UNKNOWN, never safe (R20)', () => {
    const r = checkOffer('DM for details');
    expect(r.verdict).toBe('UNKNOWN');
    expect(r.flags.some(f => f.id === 'R20')).toBe(true);
  });
  test('clean detailed text still returns UNKNOWN overall, not safe', () => {
    const r = checkOffer('BSc program at Example University, tuition Rs 9 lakh per year, written contract and refund policy provided, apply on the university website.');
    expect(r.verdict).toBe('UNKNOWN');
    expect(r.note).toMatch(/not a guarantee/i);
  });
  test('non-string input does not throw', () => {
    expect(checkOffer(null).verdict).toBe('UNKNOWN');
    expect(checkOffer(undefined).flags.some(f => f.id === 'R20')).toBe(true);
  });
});

describe('POST /api/check-offer', () => {
  let app;
  beforeEach(() => { const db = openDb(':memory:'); seedDb(db); app = createApp(db, { adminToken: 't' }); });
  test('returns flags and stores nothing', async () => {
    const res = await request(app).post('/api/check-offer')
      .send({ text: 'Guaranteed visa for Canada college, fee Rs 15 lakh, pay in cash.' });
    expect(res.status).toBe(200);
    expect(res.body.verdict).toBe('STOP');
    expect(res.body.flags.map(f => f.id)).toEqual(expect.arrayContaining(['R01', 'R05']));
  });
  test('rejects missing/oversized text', async () => {
    expect((await request(app).post('/api/check-offer').send({})).status).toBe(400);
    expect((await request(app).post('/api/check-offer').send({ text: 'x'.repeat(10001) })).status).toBe(400);
  });
});
