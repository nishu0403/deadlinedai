# DeadlineDai — Launch Plan

Flagship product for Nishant Pandey (Year 2, BSc (Hons) Computer Systems Engineering, ISMT College / University of Sunderland). Chosen 21 Dec 2026. Named **DeadlineDai** on 21 Dec 2026 (started as Avsar, renamed same day because the name is crowded). Tagline: Deadline Dai le samjhaunchha.

**Positioning:** the opportunities platform that answers the questions Nepali students actually have — *When does it close in NPT? Can I apply? How do I get paid in Nepal? Is it legit?* That curation layer is the moat; listings alone are a commodity.

**Competitors (named by Nishant's brother, 21 Dec 2026):** Nepvents covers hackathons/tech events in Nepal; Afterclass launched 2026 for internships. DeadlineDai does not out-list them. The difference: per-listing verdict (can apply / can't / not confirmed) with proof, payout route to Nepal, and student reports (applied/selected/paid-how). Reports are the part a copied list cannot copy, and they need users first.

**Brother's 30-day test:** show it to 30 students outside close friends, watch them use it, one alert signup (done, honest copy), find 2 helpers from other colleges to check listings, count week-two returns. Fewer than ~5 of 30 returning means change the idea before adding features. Do not build yet: mobile app, AI matching, paid plans. Money: never charge students early; later, clearly marked featured listings for organisers/colleges only if an audience exists.

**v2 shipped 21 Dec 2026:** verdict + payout_route + proof on all 26 listings (12 yes / 5 no / 9 not confirmed), verdict filter, anonymous student reports with counts on cards, alerts signup with year/category prefs + admin digest preview (no mail provider, copy says so), skeleton + localStorage stale-while-revalidate for Render cold starts, UptimeRobot free ping documented (needs Nishant's account).

## Phase 0 — MVP (done, 21 Dec 2026)

- Express + SQLite API, 5 categories, search/filter/sort, admin CRUD
- 11 real researched listings with source URLs, verified dates, Nepal/payout notes, uncertainty flags
- Static frontend: cards, category chips, NPT countdowns, eligibility badges
- 15 passing tests, Dockerfile + Compose, GitHub Actions CI
- Not yet: published to GitHub, deployed, or shown to users

## Phase 1 — Publish & deploy (week 1)

1. Publish repo to GitHub (`nishu0403/avsar` or final name), pin it on the profile, add screenshots + live-demo link to README.
2. Deploy on a free tier (candidates: Render, Railway, Fly.io, a small VPS later). SQLite file on a persistent volume; `ADMIN_TOKEN` as a platform secret.
3. Add basic analytics (privacy-friendly, e.g. Plausible/Umami self-hosted or simple request logs) — know which categories get clicks.
4. Seed expansion to ~30 listings: add scholarships, more Nepal internships (MeroJob/Remote Nepal boards), MLH/Devpost hackathons open to Nepal, Outreachy, Season of Docs, etc. Every listing: source URL + verified date + Nepal notes, or it doesn't ship.

**Exit criteria:** public URL loads in <2s on mobile data; README demo link works; CI green on `main`.

## Phase 2 — First users (weeks 2–3)

1. Share with ISMT College classmates first (class groups, Discord/WhatsApp), then Nepali student/dev communities (Facebook groups, r/NepalTech-style communities, college clubs).
2. Launch post on LinkedIn + GitHub profile: the "PayPal can't receive in Nepal" story is the hook — it's a real pain every Nepali freelancer/student recognises.
3. Feedback loop: a one-question form ("What opportunity are you looking for that isn't here?") + GitHub Issues for listing requests/corrections.
4. Weekly curation ritual: re-verify deadlines, expire closed listings, add new ones. Freshness *is* the product — a stale board dies.

**Exit criteria:** 50+ real visitors, 5+ pieces of feedback, first community-submitted listing.

## Phase 3 — Retention features (month 2)

1. **Deadline reminders** (highest value): email first (simplest), Telegram bot second (huge with Nepali students). 7d / 48h / 3h alerts for saved listings. Needs accounts or at minimum email capture per listing.
2. **User accounts + saved list + application tracker** (interested → applied → interview → result). Auth via email magic link or GitHub OAuth (audience already has GitHub).
3. **Community submission form** with moderation queue — turns curation from a solo chore into a community asset, with the Nepal-notes fields mandatory.
4. **React frontend** rebuild once features justify it; detail pages with shareable URLs/OG cards for WhatsApp/Facebook sharing.

**Exit criteria:** returning users week-over-week; reminders actually firing before real deadlines (GSoC Mar 30, 2027 is the perfect test case).

## Phase 4 — Growth & proof (months 3–6)

- **Content engine:** "This week in opportunities" posts; GSoC/LFX application guides for Nepali students; bug-bounty payout-in-Nepal guide (SWIFT, KYC, W-8BEN) — SEO + trust.
- **Partnerships:** college clubs, coding bootcamps, student unions listing DeadlineDai as a resource; companies posting Nepal-remote internships directly.
- **Hackathon entry:** DeadlineDai itself is a strong United Hacks / DeveloperWeek submission story — real users, real problem, shipped product.
- **Career proof:** merged PRs from contributors, user numbers, and a live product become the centrepiece for internship applications (DevOps + full-stack in one artifact: Docker, CI/CD, deployment, monitoring).

## Decisions Nishant must make

1. **Domain** — check deadlinedai.com availability at a registrar (unverified), buy only with Nishant's explicit yes. Repo/Render rename steps documented, not done yet to avoid breaking URLs.
2. **Domain & hosting** — free subdomain first (zero cost) vs buying a domain (~$10/yr) once traction is real. No spending until users exist.
3. **Launch audience** — ISMT-only soft launch vs public launch to all Nepali students from day one.
4. **Curation time budget** — who re-verifies listings weekly, and how many hours? (AI-assisted research can draft; a human must spot-check before publish.)
5. **Monetisation stance** — keep free forever for students; later options: featured (clearly labelled) company listings, sponsorships. Never charge students, never sell data.

## Risks & guardrails

- **Stale/wrong data** → verified-date on every card, ⚠️ flags, weekly re-verification, "confirm on official listing" disclaimer.
- **Scam listings** → never-pay-a-fee rule stated on site; unverified companies flagged; takedown on report.
- **Payout/legal advice drift** → notes are general information, not financial/legal advice; link official sources.
- **Solo-maintainer burnout** → community submissions + moderation queue early; automate deadline expiry.
