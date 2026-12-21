# Avsar अवसर — Opportunities for Nepali Students

> **Avsar** (अवसर, "opportunity" — provisional name) is a curated platform of hackathons, internships, open-source programs, bug-bounty programs and fellowships **filtered for students in Nepal** — with deadlines in Nepal time, eligibility notes that actually apply to you, and payout guidance that reflects how money can (and cannot) reach Nepal.

![status](https://img.shields.io/badge/status-MVP-orange) ![node](https://img.shields.io/badge/node-%3E%3D22-green) ![tests](https://img.shields.io/badge/tests-19%20passing-brightgreen) ![license](https://img.shields.io/badge/license-MIT-blue)

## The problem

Generic opportunity sites list everything for everyone. A Nepali student then has to figure out alone:

- **"11:59 PM EST"** — when is that in Nepal? (UTC+5:45, one of the world's only quarter-hour timezones.) Miss the conversion, miss the submission.
- **Can I even apply?** 18+ rules, student-status rules, full-time terms that clash with classes, country restrictions buried in PDFs.
- **Can I get paid?** PayPal **cannot receive money in Nepal**. Crypto is banned in Nepal. Many platforms default to rails that simply don't work here — you find out *after* weeks of work.
- **Is this listing real?** "Remote internship, pay a training fee first" scams target exactly the students least able to lose money.

Avsar's curation layer answers those four questions on every card: **deadline in NPT with a live countdown, eligibility notes, Nepal-specific notes, and payout notes** — plus a source link and a "last verified" date on every listing. Uncertain listings are flagged ⚠️, never presented as verified.

## Features (MVP)

- 📋 Curated opportunities across 5 categories: `hackathon`, `internship`, `open-source`, `bug-bounty`, `fellowship`
- 🇳🇵 Deadlines rendered in **Asia/Katmandu (NPT)** with countdowns; urgent deadlines (< 7 days) highlighted
- 🔎 Search + category filters + "open only" toggle; sorted by nearest deadline
- 🛡️ Nepal notes per listing: eligibility, KYC, payout rail (SWIFT vs PayPal vs crypto), scam warnings
- 🔐 Admin-token-protected CRUD API for curating listings
- 🧪 19 automated tests (Jest + Supertest)
- 🐳 Docker + Docker Compose, GitHub Actions CI (tests + container smoke test)

Seed data (**26 listings**, verified **21 Dec 2026**) includes United Hacks V8, DeveloperWeek 2027, Twilio Voice AI Hackathon, SunnyHacks, HackSaigon, Google Summer of Code 2027, CNCF LFX Mentorship, Season of KDE 2027, Outreachy (watchlist), Nepal internships (Clock B, Trustkie, Vectrah, Himalogic), remote internships (ASLO, B-Empire), scholarships/fellowships (China & Bangladesh government seats via Nepal's Ministry, ICAN-ICAEW bursary, SPAR, UNESCO Chair), HackerOne/Bugcrowd/Intigriti/YesWeHack starter programs with Nepal payout notes, and a beginner-friendly open-source issue.

## Architecture

```
public/          Static frontend (HTML/CSS/JS, no build step — React is phase 2)
src/server.js    Entry point: opens DB, seeds if empty, starts Express
src/app.js       Express app factory: REST API + static hosting + admin auth
src/db.js        SQLite schema (Node's built-in node:sqlite — zero native deps)
src/seed.js      Idempotent seeding from data/seed.json
data/seed.json   Curated listings with source URLs + verified dates
test/            Jest + Supertest API tests (in-memory DB)
```

Single dependency at runtime: **Express**. SQLite via Node 22+'s built-in `node:sqlite` keeps installs fast and Docker images small.

## Run it

```bash
npm install
npm start          # http://localhost:3000
```

Enable admin writes (optional):

```bash
cp .env.example .env   # set a long random ADMIN_TOKEN
ADMIN_TOKEN=your-token npm start
```

With Docker:

```bash
docker compose up --build   # http://localhost:3000, data persisted in a volume
```

Tests:

```bash
npm test
```

## API

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | – | Health check |
| GET | `/api/categories` | – | List categories |
| GET | `/api/opportunities` | – | List; filters: `category`, `q` (search), `cost`, `location_type`, `open_only=true`, `sort=deadline\|newest\|title` |
| GET | `/api/opportunities/upcoming?days=30` | – | Deadlines within N days (1–365), soonest first, with `days_left` |
| GET | `/api/opportunities/:id` | – | One opportunity |
| POST | `/api/subscribe` | – | Subscribe an email (optional `categories`) for deadline reminders — storage only, no mail sent yet |
| GET | `/api/subscribers` | Bearer `ADMIN_TOKEN` | List reminder subscribers |
| POST | `/api/opportunities` | Bearer `ADMIN_TOKEN` | Create |
| PUT | `/api/opportunities/:id` | Bearer `ADMIN_TOKEN` | Update (partial) |
| DELETE | `/api/opportunities/:id` | Bearer `ADMIN_TOKEN` | Delete |

Example:

```bash
curl "http://localhost:3000/api/opportunities?category=hackathon&open_only=true"
curl -X POST http://localhost:3000/api/opportunities \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"Example Hackathon","organization":"Example Org","category":"hackathon","url":"https://example.com","deadline_at":"2027-06-01T18:15:00Z"}'
```

Deadlines are stored as ISO 8601 UTC and displayed in NPT — `2027-06-01T18:15:00Z` is exactly midnight NPT.

## Roadmap

- [~] **Deadline reminders** — foundation shipped: `/api/opportunities/upcoming` + email subscribe storage; sending (email/Telegram alerts 7 days / 48 hours / 3 hours before close) is next
- [ ] **User accounts** — save opportunities, track application status (interested → applied → result)
- [ ] **Community submissions** — submit-a-listing form with moderation queue
- [ ] **React frontend** — componentised UI, detail pages, shareable links
- [ ] **Data freshness pipeline** — scheduled re-verification, stale-listing badges, deadline-change alerts
- [ ] **Deployment** — free-tier hosting + custom domain + HTTPS
- [ ] **More categories** — scholarships, conferences, design/essay competitions, research internships

## Honest status

This is an MVP built with AI assistance, curated and dated by hand. Listings were researched and verified on 21 Dec 2026; anything uncertain (unverified company, planning-stage dates, unconfirmed payout route) is flagged ⚠️ in the data itself. Always confirm details on the official listing before applying — and **never pay a fee to apply** for an internship or hackathon.

## License

MIT
