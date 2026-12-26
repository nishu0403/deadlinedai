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
  test('personal eSewa/Khalti wallet is STOP, company merchant is not (R21)', () => {
    expect(checkOffer('Mero eSewa ma Rs 50000 pathaunuhos, university program fee.').flags.some(f => f.id === 'R21' && f.severity === 'STOP')).toBe(true);
    expect(checkOffer('Send to this Khalti number 9812345678 for seat booking, institute program fee.').flags.some(f => f.id === 'R21')).toBe(true);
    const merchant = checkOffer('Pay to Example Education Pvt Ltd eSewa merchant account for the college program, fee Rs 5 lakh, official receipt provided.');
    expect(merchant.flags.some(f => f.id === 'R21')).toBe(false);
  });
  test('OTP ask is STOP, OTP warning is not (R22)', () => {
    expect(checkOffer('Share your OTP with us to confirm the scholarship seat, institute fee Rs 2 lakh.').flags.some(f => f.id === 'R22' && f.severity === 'STOP')).toBe(true);
    expect(checkOffer('OTP pathaunuhos, college program ko lagi, fee Rs 2 lakh.').flags.some(f => f.id === 'R22')).toBe(true);
    const warning = checkOffer('We will never ask for your OTP. Do not share it with anyone. BSc program at Example University, tuition Rs 9 lakh, written contract provided.');
    expect(warning.flags.some(f => f.id === 'R22')).toBe(false);
    expect(warning.verdict).toBe('UNKNOWN');
  });
  test('APK / remote-access install is STOP, Play Store app is not (R23)', () => {
    expect(checkOffer('Install this APK from the link to complete your application, college fee Rs 3 lakh.').flags.some(f => f.id === 'R23' && f.severity === 'STOP')).toBe(true);
    expect(checkOffer('Install AnyDesk and share the code so we can process your payment, university fee Rs 4 lakh.').flags.some(f => f.id === 'R23')).toBe(true);
    expect(checkOffer('Install our app from the Play Store to track your application at Example College, fee Rs 3 lakh.').flags.some(f => f.id === 'R23')).toBe(false);
  });
  test('MoEST approval claim is CAUTION and unverified, not proof (R06)', () => {
    const r = checkOffer('We are a MoEST approved consultancy, university program fee Rs 10 lakh.');
    const f = r.flags.find(x => x.id === 'R06');
    expect(f.severity).toBe('CAUTION');
    expect(f.message).toMatch(/cannot verify/i);
    expect(r.verdict).toBe('CAUTION');
  });
  test('guaranteed PR/job is STOP, guaranteed admission is CAUTION (R24/R25)', () => {
    expect(checkOffer('Guaranteed PR and guaranteed job after the course, college fee Rs 20 lakh.').flags.some(f => f.id === 'R24' && f.severity === 'STOP')).toBe(true);
    const adm = checkOffer('Guaranteed admission at partner university, fee Rs 8 lakh.');
    expect(adm.flags.some(f => f.id === 'R25' && f.severity === 'CAUTION')).toBe(true);
    expect(adm.verdict).toBe('CAUTION');
  });
  test('pay-today pressure in roman Nepali is CAUTION (R26)', () => {
    const r = checkOffer('Pay aaja nai, bholi price badhcha, college program fee Rs 6 lakh.');
    expect(r.flags.some(f => f.id === 'R26' && f.severity === 'CAUTION')).toBe(true);
  });
  test('advance before offer letter is CAUTION (R27)', () => {
    expect(checkOffer('Booking amount Rs 1 lakh before offer letter, university program.').flags.some(f => f.id === 'R27')).toBe(true);
    expect(checkOffer('Pahila paisa, pachi documents, college program fee Rs 5 lakh.').flags.some(f => f.id === 'R27')).toBe(true);
  });
  test('honest "cannot guarantee a visa" is not flagged as R01', () => {
    const r = checkOffer('We cannot guarantee a visa. BSc at Example University, tuition Rs 9 lakh, written contract and refund policy provided.');
    expect(r.flags.some(f => f.id === 'R01')).toBe(false);
    expect(r.verdict).toBe('UNKNOWN');
  });
  test('pakka visa is STOP (R01 roman Nepali)', () => {
    expect(checkOffer('Pakka visa, Australia college program, fee Rs 15 lakh.').flags.some(f => f.id === 'R01')).toBe(true);
  });
  test('Dec 26 live sample: personal-number wallet, do-not-tell, expires-in-hours flag (R21/R14/R12)', () => {
    const r = checkOffer('Pay NPR 50,000 processing fee today via eSewa to our personal number to confirm your scholarship seat. Offer expires in 2 hours, do not tell anyone, seats limited.');
    expect(r.verdict).toBe('STOP');
    expect(r.flags.map(f => f.id)).toEqual(expect.arrayContaining(['R21', 'R14', 'R12']));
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
