# DeadlineDai

**Deadline Dai le samjhaunchha.**

**Live:** https://deadlinedai.onrender.com (free tier, so it sleeps. First load after a quiet spell can take about a minute. I know. It's annoying.)

I built this because I kept hitting the same wall. A hackathon closes "11:59 PM EST". Fine, but what is that in Kathmandu? An internship looks perfect until the fine print says final-year students only. That happened to me on 21 Dec 2026, twice in one day, with listings I had already marked urgent for myself. A bug bounty pays through PayPal, except PayPal cannot receive money in Nepal. Crypto is banned here too. So the prize was never really reachable, and nobody said that upfront.

DeadlineDai is my attempt to check those traps before a student spends weeks on an application. Every listing here answers, in plain words: when does it close in Nepal time, can a student like me actually apply, and if there is money, how would it reach Nepal? If I couldn't verify something, the card says ⚠️. I'd rather show doubt than dress a guess up as fact.

Right now it's 26 listings (22 open, 4 expired), checked by hand on 21 Dec 2026, with freshness sweeps on 25, 29 and 30 Dec. The China/Bangladesh scholarship closed 30 Dec at 4:00 PM NPT — winter office hours, not 5 PM — and its card stays up marked expired, because a closed call is exactly what students get sold. Not 2,600. Hand-checked is the point, and also the limit. I am one Year 2 student at ISMT, not a data team.

![status](https://img.shields.io/badge/status-MVP-orange) ![node](https://img.shields.io/badge/node-%3E%3D22-green) ![tests](https://img.shields.io/badge/tests-67%20passing-brightgreen) ![license](https://img.shields.io/badge/license-MIT-blue)

## What it does

Hackathons, internships, open-source programs, bug bounties and fellowships, filtered for Nepal. Deadlines in NPT with a countdown, because UTC+5:45 is easy to get wrong at midnight. Search and category filters, nothing fancy.

Every card now starts with a verdict. **You can apply from Nepal**, **skip this one**, or **not confirmed yet**, written for a typical undergrad who is not in final year. Under it: how the money would reach Nepal, and a proof line saying what I actually checked. Of the 26 listings, 12 are a yes, 5 are a no, and 9 are not confirmed. That last number is the honest one. I would rather show nine question marks than nine fake yeses.

Students can also report back on a card: applied, selected, rejected, got paid and how. Anonymous, one tap. "1 student got paid via SWIFT" is worth more than anything I can check by hand, and it is the one thing a copied list cannot copy. Counts are self-reported and labelled that way. Nobody has reported yet, so the cards say that too.

On 24 Dec 2026 I added the part I actually wanted from day one: **check before you pay**. A consultancy sends you an offer on WhatsApp, you paste it into the box on the homepage, and it flags the phrases that should stop you. "Guaranteed visa." "Pay in cash only." "Only 2 seats left, don't tell anyone." On 25 Dec it learned the rest of the WhatsApp pitch: "mero eSewa ma pathaunuhos", OTP asks, APK installs, "MoEST approved" claims it still cannot verify, guaranteed PR, pay-aaja-nai pressure. It also learned manners: "we cannot guarantee a visa" and "never share your OTP" are warnings, not red flags, so they don't flag anymore. The verdict copies cleanly to share with family, without your pasted text in it. The verdict is STOP, CAUTION, or UNKNOWN. Never "safe", because a sales pitch with no red-flag phrases proves nothing about the offer behind it. It only reads the text you paste, nothing is stored, and it cannot check whether a consultancy is registered with MoEST or an institute is really accredited. Those checks stay UNKNOWN until I can point at an official source. I'd rather it say "I don't know, check this yourself" than give a green light it hasn't earned.

My brother read the first version and told me the truth: a hand-made list is easy to copy and easy to abandon, Nepal time is a feature not a product, and I am the whole system. He is right on all three. Verdicts with proof and student reports are my answer to the first two. The third one, what happens during my exams, I have not solved. Two helpers from other colleges checking listings is the plan, and it needs actual humans to say yes.

Seed data (26 listings) includes United Hacks V8 and DeveloperWeek 2027, which I'm registered for, Google Summer of Code 2027, CNCF LFX, Season of KDE, Nepal internships, and the big bug-bounty platforms with notes on which payout rails actually work from here. Some of these I can't apply to myself yet. They stay in, labelled, because a final-year student reading this is not me.

## Decisions I made, and what they cost

Plain HTML/CSS/JS, no React yet. I am still learning React properly and I didn't want a framework I half-understand sitting between me and shipping. The trade-off is real: no detail pages, no shareable listing links. That's phase 2, when I can do it without copying patterns blindly.

SQLite through Node's built-in `node:sqlite`. One runtime dependency, Express. Installs stay fast, the Docker image stays small, and I can explain every part of it in an interview. The cost: on Render's free tier the database is ephemeral, so it re-seeds on restart and signups and student reports don't survive a restart. That one hurts more now that reports matter. A persistent volume or a hosted Postgres is the fix, and it moves up the list.

The name. This started as "Avsar" on 21 Dec 2026, a working name I dropped the same day. It means opportunity, and it is crowded: an Indian internship platform uses it, Awasar is a Nepali jobs portal, and searching it would never find me. My brother's critique pushed the same way. A list is copyable, a dai who checks eligibility and reminds you before the deadline is harder to copy. So: DeadlineDai. The repo and the live URL carry the new name now. The old avsar service still runs as a backup, because deleting things that work is how you lose the only copy.

## What's honestly not done

- Reminder emails. The signup form is on the page now, with year and interests, and the copy says plainly that alerts are not sending yet. There is a digest preview endpoint that matches closing listings to subscribers, but no mail provider connected. Joining today gets you first in line, not an email tomorrow.
- Accounts, saved listings, application tracking. Planned, not built.
- Real registry checks in the offer checker. It reads pasted text only. MoEST registration, institute accreditation and current scholarship eligibility are not verified by it, and the verdict says so instead of pretending.
- Automatic re-checking. Listings go stale and I re-verify by hand. Dates on every card so you can judge for yourself.
- A custom domain. Free subdomain until this earns one.

Never pay a fee to apply for an internship or hackathon. If a listing asks, it's a scam, whatever logo it uses.

## Architecture

```
public/          Static frontend (HTML/CSS/JS, no build step — React is phase 2)
src/server.js    Entry point: opens DB, seeds if empty, starts Express
src/app.js       Express app factory: REST API + static hosting + admin auth
src/checker.js   "Check before you pay" red-flag rules over pasted offer text
docs/            Checker rules draft the rules were built from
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
| GET | `/api/opportunities` | – | List; filters: `category`, `verdict=can_apply\|cant_apply\|not_confirmed`, `q` (search), `cost`, `location_type`, `open_only=true`, `sort=deadline\|newest\|title`. Each listing carries `verdict`, `payout_route`, `proof`, `report_counts` |
| POST | `/api/listings/:id/reports` | – | Anonymous student report: `outcome=applied\|selected\|paid\|rejected`, optional `payout_method`, `note`, `year` |
| GET | `/api/listings/:id/reports` | – | Report counts for one listing |
| GET | `/api/reports` | Bearer `ADMIN_TOKEN` | All student reports with notes |
| GET | `/api/admin/digest?days=7` | Bearer `ADMIN_TOKEN` | Deadline digest preview per subscriber. Preview only, nothing sends |
| GET | `/api/opportunities/upcoming?days=30` | – | Deadlines within N days (1–365), soonest first, with `days_left` |
| GET | `/api/opportunities/:id` | – | One opportunity |
| POST | `/api/check-offer` | – | Check pasted consultancy/scholarship offer text (`text`, max 10,000 chars) for red-flag phrases. Nothing stored. Verdict STOP, CAUTION or UNKNOWN, never "safe" |
| POST | `/api/subscribe` | – | Join the deadline-alert list (optional `categories`, `year`) — stored only, no mail sent yet |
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

## Not the only ones doing this

Nepvents already covers hackathons and tech events in Nepal. Afterclass launched this year for internships. If all DeadlineDai was is another list, those two would win and should. The difference I am betting on: a verdict per listing with proof behind it, how the money reaches Nepal, and reports from students who actually applied. A list can be copied in a weekend. "Three students applied, one got paid via SWIFT, here is the rule that says you are eligible" cannot.

Whether that bet is right is not a code question. The test is 30 students outside my close friends, watch them use it, count who comes back in week two. If fewer than about 5 return, I change the idea before adding features. No mobile app, no AI matching, no paid plans until then. Those feel like progress while you avoid talking to users.

## The slow first load

Render's free tier sleeps when unused, so a cold visit can take about a minute. Repeat visitors now see their last visit's listings instantly from cache while the server wakes. For first visits, the honest fixes are a paid instance or a free uptime ping: UptimeRobot's free plan can hit `/api/health` every 5 minutes and keep the service awake. That needs an account in my name, so it is on my list, not automated here. Pinging to dodge a free tier's sleep is a workaround, and if the site gets real users the right answer is paying for hosting like an adult.

## Roadmap, with doubts attached

Deadline reminders first, probably Telegram before email because students here actually open Telegram. Then saved listings. React after that, if the plain version starts hurting. Community submissions sound good and scare me a bit. Moderation is a job, and a bad listing with my name on it helps nobody. I'll add it when I can review submissions properly, not before.

## Honest status

Built with AI assistance, and I'm not hiding that. The curation, the Nepal eligibility checks, and the decisions above are mine to answer for. Listings were verified 21 Dec 2026, uncertain ones flagged ⚠️ in the data itself. Always confirm on the official listing before applying.

## License

MIT
