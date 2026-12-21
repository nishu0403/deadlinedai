# Avsar अवसर

**Live:** https://avsar-a92g.onrender.com (free tier, so it sleeps. First load after a quiet spell can take about a minute. I know. It's annoying.)

I built this because I kept hitting the same wall. A hackathon closes "11:59 PM EST". Fine, but what is that in Kathmandu? An internship looks perfect until the fine print says final-year students only. That happened to me on 21 Dec 2026, twice in one day, with listings I had already marked urgent for myself. A bug bounty pays through PayPal, except PayPal cannot receive money in Nepal. Crypto is banned here too. So the prize was never really reachable, and nobody said that upfront.

Avsar is my attempt to check those traps before a student spends weeks on an application. Every listing here answers, in plain words: when does it close in Nepal time, can a student like me actually apply, and if there is money, how would it reach Nepal? If I couldn't verify something, the card says ⚠️. I'd rather show doubt than dress a guess up as fact.

Right now it's 26 listings, checked by hand on 21 Dec 2026. Not 2,600. Hand-checked is the point, and also the limit. I am one Year 2 student at ISMT, not a data team.

![status](https://img.shields.io/badge/status-MVP-orange) ![node](https://img.shields.io/badge/node-%3E%3D22-green) ![tests](https://img.shields.io/badge/tests-23%20passing-brightgreen) ![license](https://img.shields.io/badge/license-MIT-blue)

## What it does

Hackathons, internships, open-source programs, bug bounties and fellowships, filtered for Nepal. Deadlines in NPT with a countdown, because UTC+5:45 is easy to get wrong at midnight. Eligibility and payout notes on every card. A source link and the date I last checked it. Search and category filters, nothing fancy.

Seed data (26 listings) includes United Hacks V8 and DeveloperWeek 2027, which I'm registered for, Google Summer of Code 2027, CNCF LFX, Season of KDE, Nepal internships, and the big bug-bounty platforms with notes on which payout rails actually work from here. Some of these I can't apply to myself yet. They stay in, labelled, because a final-year student reading this is not me.

## Decisions I made, and what they cost

Plain HTML/CSS/JS, no React yet. I am still learning React properly and I didn't want a framework I half-understand sitting between me and shipping. The trade-off is real: no detail pages, no shareable listing links. That's phase 2, when I can do it without copying patterns blindly.

SQLite through Node's built-in `node:sqlite`. One runtime dependency, Express. Installs stay fast, the Docker image stays small, and I can explain every part of it in an interview. The cost: on Render's free tier the database is ephemeral, so it re-seeds on restart and reminder signups don't survive. Fine for now. Not fine forever.

The name. "Avsar" means opportunity, and it's crowded. There's already an Indian internship platform with a similar name, and Awasar is a Nepali jobs portal. I may rename this before pushing it widely. I haven't decided, and pretending otherwise would be fake confidence.

## What's honestly not done

- Reminder emails. The subscribe endpoint stores addresses, nothing sends yet. A form that collects emails and does nothing is worse than no form, so the UI doesn't push it.
- Accounts, saved listings, application tracking. Planned, not built.
- Automatic re-checking. Listings go stale and I re-verify by hand. Dates on every card so you can judge for yourself.
- A custom domain. Free subdomain until this earns one.

Never pay a fee to apply for an internship or hackathon. If a listing asks, it's a scam, whatever logo it uses.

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

## Roadmap, with doubts attached

Deadline reminders first, probably Telegram before email because students here actually open Telegram. Then saved listings. React after that, if the plain version starts hurting. Community submissions sound good and scare me a bit. Moderation is a job, and a bad listing with my name on it helps nobody. I'll add it when I can review submissions properly, not before.

## Honest status

Built with AI assistance, and I'm not hiding that. The curation, the Nepal eligibility checks, and the decisions above are mine to answer for. Listings were verified 21 Dec 2026, uncertain ones flagged ⚠️ in the data itself. Always confirm on the official listing before applying.

## License

MIT
