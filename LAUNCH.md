# DeadlineDai — Launch Kit

Prepared 21 Dec 2026. Nothing published, deployed, or purchased yet — this file
makes launch a one-tap decision. Current state: 26 curated listings, 19/19 tests
passing, Docker + CI ready.

---

## 1. Deployment options (free tiers)

The app is a single Docker container: Express + SQLite, one runtime dependency.
It reads `PORT` (injected by every platform below), `DB_PATH`, `ADMIN_TOKEN`,
`NODE_ENV`. Health endpoint: **`GET /api/health`** (already wired into every
config). On boot it seeds SQLite from `data/seed.json` if empty, so a fresh
deploy is instantly useful.

| | Render | Fly.io | Railway |
|---|---|---|---|
| Config in repo | `render.yaml` | `fly.toml` | `railway.toml` |
| Free reality | Free web service; sleeps after ~15 min idle, cold start ~30–60s | Allowances changed over time; payment method may be required — verify before launch | Credit-based trial, not a permanent free tier |
| SQLite durability | ❌ Ephemeral — re-seeds each deploy; subscriber emails lost on restart | ✅ Volume (`avsar_data` → `/data`) | ✅ Volume (mount `/data`) |
| Region near Nepal | Singapore available | `sin` (Singapore) set in config | Singapore available |
| Launch steps | Dashboard → New → Blueprint → connect repo | `fly launch`, create volume, set secret, `fly deploy` | New Project → Deploy from GitHub repo, set variables, attach volume |

**Recommendation:** Render free for the public launch (zero cost, zero card,
one-click from the GitHub repo), accepting cold starts and non-durable
subscribers. Move to Fly.io with a volume once real users subscribe, or when
reminder-sending ships and subscriber durability matters.

### Environment variables

| Variable | Required | Value |
|---|---|---|
| `PORT` | injected | Set by platform (Render/Railway); `3000` on Fly per `fly.toml` |
| `NODE_ENV` | yes | `production` |
| `DB_PATH` | yes | Render: `/app/data/avsar.db` · Fly/Railway volume: `/data/avsar.db` |
| `ADMIN_TOKEN` | for admin writes | Long random string, set as platform secret only — never commit. Without it, admin writes return 503 (safe default) |

Generate a token: `openssl rand -hex 32`

### Post-deploy smoke test (2 minutes)

```bash
curl https://<your-app-url>/api/health
curl "https://<your-app-url>/api/opportunities?category=hackathon&open_only=true"
curl "https://<your-app-url>/api/opportunities/upcoming?days=14"
```

Then open the homepage, check a countdown, and confirm deadlines show in NPT.

---

## 2. GitHub repo setup checklist

- [ ] Create public repo **`nishu0403/avsar`** (name still provisional — see §4)
- [ ] Push `main`; confirm CI (tests + Docker smoke) is green
- [ ] **Description:** `Curated hackathons, internships, open-source programs & bug bounties for Nepali students — deadlines in Nepal time, with eligibility & payout notes that actually apply in Nepal.`
- [ ] **Website field:** the deployed URL once live
- [ ] **Topics:** `nepal` `students` `opportunities` `hackathons` `internships` `open-source` `bug-bounty` `nodejs` `express` `sqlite` `docker` `rest-api`
- [ ] **Social preview** (Settings → Social preview, 1280×640): dark navy background, crimson/gold accent (match the site), text:
  > **DeadlineDai**
  > Opportunities for Nepali students
  > Deadlines in Nepal time · Eligibility & payout notes · 26 curated listings
- [ ] Pin the repo on the @nishu0403 profile; add it to the profile README featured builds
- [ ] Add repo link to LinkedIn Projects (new entry: DeadlineDai) and headline stays as-is
- [ ] Enable Issues; add labels `listing-suggestion`, `correction`, `bug`, `enhancement`
- [ ] Add issue templates later: "Suggest a listing" (title, org, deadline, URL, Nepal eligibility) and "Report a wrong/stale listing"
- [ ] Confirm `.env`, `data/*.db`, `node_modules/` are gitignored (they are) and no token is in history
- [ ] Tag `v0.1.0` release: "MVP launch — 26 listings, NPT deadlines, Nepal notes"

---

## 3. Announcement drafts (truthful, no invented metrics)

Replace `<URL>` with the live link and `<REPO>` with the GitHub repo before posting.
Facts used: 26 listings verified 21 Dec 2026, 5 categories, NPT deadlines,
19 automated tests, built by a Year 2 ISMT College / University of Sunderland
student with AI assistance (disclosed in the README).

### LinkedIn post

> I kept missing opportunities for a silly reason: "11:59 PM EST."
>
> As a student in Nepal (UTC+5:45), every hackathon, internship and open-source program deadline needed converting. Then came the harder questions — can I even apply from Nepal? And if there's a stipend or bounty, can the money actually reach me? (PayPal can't receive money in Nepal. I learned that the slow way.)
>
> So I built **DeadlineDai** — a curated platform of hackathons, internships, open-source programs, bug-bounty programs and fellowships, filtered for Nepali students:
>
> 🇳🇵 Every deadline in Nepal time, with a live countdown
> ✅ Eligibility notes that apply to us (18+ rules, student status, schedule clashes)
> 💸 Payout notes — SWIFT vs PayPal vs crypto, KYC, and scam warnings (never pay a fee to apply)
> 🔗 A source link and "last verified" date on every listing; uncertain ones are flagged, not hidden
>
> It launches with 26 listings I verified this week — United Hacks V8, DeveloperWeek 2027, Google Summer of Code 2027, Season of KDE, Nepal-based internships, and more. Built with Node.js, Express, SQLite and Docker, with 19 automated tests and CI.
>
> 👉 Try it: <URL>
> 💻 Code (MIT): <REPO>
>
> I'm a Year 2 Computer Systems Engineering student at ISMT College, and this is my flagship project. If you spot a wrong deadline or know an opportunity Nepali students shouldn't miss, tell me — corrections and suggestions are the roadmap.
>
> #Nepal #Students #OpenSource #Hackathons #Internships #BuildInPublic

### ISMT student group message (short, casual)

> Hey everyone 👋 I built something for us — **DeadlineDai**, a free site listing hackathons, internships, GSoC/open-source programs and bug bounties that Nepali students can actually apply to.
>
> Every deadline is shown in Nepal time with a countdown (no more EST conversion maths 😅), plus notes on eligibility and whether stipends/bounties can actually be paid to Nepal.
>
> 26 verified listings right now, including a few Nepal internships with deadlines this week: <URL>
>
> It's an MVP, so if you find a wrong date or a missing opportunity, ping me and I'll fix/add it. Feedback very welcome 🙏

### X / Twitter thread

> 1/ "11:59 PM EST" has cost Nepali students real opportunities. I'm one of them.
>
> So I built DeadlineDai — hackathons, internships, open-source programs & bug bounties, curated for students in Nepal. 🇳🇵
>
> <URL>

> 2/ Generic sites list everything for everyone. Then you figure out alone:
> • When is that deadline in NPT (UTC+5:45)?
> • Can I apply from Nepal at all?
> • Can the money reach me? (PayPal cannot receive in Nepal.)
>
> DeadlineDai answers all three on every card.

> 3/ Launching with 26 listings verified this week: United Hacks V8, DeveloperWeek 2027, GSoC 2027, Season of KDE, Nepal internships, bug-bounty starters with payout notes.
>
> Source link + verified date on each. Uncertain = flagged ⚠️, never dressed up as fact.

> 4/ Stack: Node.js + Express + SQLite (built-in node:sqlite, one runtime dependency), Docker, GitHub Actions CI, 19 tests.
>
> Open source (MIT): <REPO>
>
> I'm a Year 2 CS Engineering student at ISMT College. Corrections & listing suggestions welcome — that's the roadmap. 🙏

---

## 4. Name / domain check (21 Dec 2026, web search only — nothing purchased)

⚠️ **"Avsar" is a crowded name.** Findings:

| Name | Status | Evidence |
|---|---|---|
| `getavsar.com` | ❌ **Taken & live** | An Indian student-internship platform ("Avsar — real internships, right near you", Delhi NCR), registered Nov 2026, actively listing internships |
| `avsar.dev` | ❌ **Appears registered** | Shows nameservers (Google Domains) in DNS indexes; `avsar.*` is registered across many TLDs (.com, .co, .me, .eu, .in, .de…) |
| `avsar.co` | ❌ Taken | Indian staffing/recruitment company AVSAR (Bengaluru/Gurgaon) |
| `avsar.com.np` | ⚠️ No live site found, **but eligibility is the blocker** | .np registration is free via Mercantile (register.com.np), but the name must match your documents: personal domains must be your own legal name; business domains must match a registered company/brand/trademark. As an individual student without a registered "Avsar" brand, approval is unlikely |
| `avsarnepal.com` | ⚠️ No live site found in search | Availability unconfirmed (needs registrar/RDAP check at purchase time). Note confusion risk: **Avasar Nepal** is an existing Kathmandu NGO (avasarnepal.com.np), and **Awasar** is a Nepali jobs portal — three near-identical names in the same space |
| `getavsar` (other TLDs) | ⚠️ Unchecked | The .com being a live, similar product makes this variant risky regardless |

**Recommendation:** keep "Avsar" as the working title (superseded: renamed DeadlineDai 21 Dec 2026) for the GitHub launch if
desired, but seriously consider a more distinctive name before investing in a
domain/brand — e.g. pairing the concept with Nepal (`AvsarNP`, `MeroAvsar`) or a
fresh coined name. Decide before the LinkedIn announcement, since renaming
after launch costs the little recognition the launch creates. Any domain
purchase needs Nishant's explicit approval and payment — none was made.

---

## 5. Launch sequence (when Nishant says go)

1. Create `nishu0403/avsar`, push, CI green, set description/topics (§2)
2. Deploy on Render free via Blueprint; set `ADMIN_TOKEN`; smoke test (§1)
3. Add live URL to repo website field + profile README; pin repo
4. Post ISMT group message first (small, friendly audience), fix anything reported
5. LinkedIn post + X thread next day with the same link
6. Watch: GitHub issues, subscriber count (admin endpoint), listing corrections
7. Week 1 after launch: re-verify listings, add suggestions, start reminder-sending
