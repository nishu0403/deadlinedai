# DeadlineDai launch plan

Written 21 Dec 2026, the night my brother reviewed the site and told me the
truth: the verdict idea is real, the hand-made list is copyable, demand is
unproven, and the free hosting sleeps. This plan follows his order. Users
first, ads later, and only if the numbers say so.

Live: https://avsar-a92g.onrender.com · Repo: github.com/nishu0403/avsar-nepal

## The rule before any spending

No ad money until three things are true:

1. **30-student test done.** Shown to 30 students outside my close friends,
   watched them use it, and at least about 5 came back in week two. Below
   that, the idea changes before the budget does.
2. **Persistent database.** Right now student reports and alert signups live
   in SQLite on Render's free tier and vanish on restart. Paying to send
   people to a site that forgets their report is burning money. Fix in the
   last section, free.
3. **Alerts actually sending.** The signup form is honest that nothing sends
   yet. An ad that promises deadline alerts before a single alert has gone
   out is a lie with a budget.

Organic launch below costs nothing and answers the demand question. Ads
amplify what already works. They cannot create the return reason.

## Organic launch, in order

### Week 1: people I can watch use it

- **ISMT class and college groups first.** Not a link drop. A short message
  with one concrete card: "This internship looks open to us. It is
  final-year only, I marked it red so nobody wastes an evening. Site has 26
  checked like this." Then ask two questions: which card would you actually
  apply to, and what is missing? Count who opens it twice.
- **30-student test.** Friends of friends, other colleges if I can reach
  them. Watch, do not pitch. Note where they hesitate, whether the verdict
  makes sense in five seconds, whether anyone taps "I applied". Write it
  down the same day.
- **Two helpers.** Ask in the same groups: one student from another college
  to check 5 listings a week against official pages. Exams will come. If I
  am the whole system, freshness dies exactly when deadlines pile up. Helper
  credit goes on the site footer, that is the pay for now.

### Week 2: public posts, once real reports exist

Post only after at least a few genuine student reports are on cards. "No
reports yet" is honest on the site. It is a weak launch post.

**LinkedIn draft (my voice, edit before posting):**

> I nearly applied to two internships that were final-year only. The fine
> print was there, I just read it after getting excited.
>
> So I built DeadlineDai. Every hackathon, internship, open-source program and
> bug bounty on it starts with a verdict: you can apply from Nepal, skip
> this one, or not confirmed yet. Under that, how the money would actually
> reach Nepal, because PayPal cannot receive here and nobody tells you that
> before you win. Deadlines in Nepal time. I got tired of converting EST at
> midnight.
>
> 26 listings, checked by hand, 12 yes, 5 no, 9 I could not confirm and
> marked as such. Students can report "I applied", "I got selected", "I got
> paid via SWIFT" on each card. That part matters more than my checking.
>
> It is early and the hosting is free, so first load can be slow. If a card
> is wrong, tell me and I will fix it. Link in comments.

**X thread draft:**

1. A hackathon closes "11:59 PM EST". Fine. What is that in Kathmandu, and
   can a Nepali student even enter? I kept answering this by hand, so I
   built a page that answers it first.
2. Every card: you can apply / skip this one / not confirmed yet. Then how
   the money reaches Nepal. PayPal cannot receive here. Crypto is banned.
   SWIFT works. Nobody puts that on the listing page.
3. 26 listings checked by hand. 5 are red, including two internships I
   nearly applied to before reading "final-year only" in the fine print.
4. Students report outcomes on the card. "1 got paid via SWIFT" beats any
   note I can write. That is the part a copied list cannot copy.
5. Early, free hosting, slow first load. avsar-a92g.onrender.com. Tell me
   which card is wrong.

**Reddit, carefully.** r/Nepal and developer subreddits remove drive-by
self-promo, and they should. Rules that keep a post alive: read each sub's
self-promotion rule first, participate before posting, lead with the problem
and what I learned, disclose it is mine, no link in the title, answer every
comment, never ask for upvotes. A post that reads as an ad gets removed and
the account gets flagged. One honest post after the 30-student test, not
before. r/developersIndia is mostly Indian students, so DeadlineDai's Nepal
verdicts do not apply to them. Skip it unless the angle is the build itself.

**Product Hunt readiness, not yet.** PH rewards a polished landing page, a
maker who replies all day, and an audience arriving in the first hours.
DeadlineDai has none of those yet, and PH traffic is mostly not Nepali students.
Checklist for later: custom domain, persistent DB, alerts sending, 10+
student reports, screenshots of verdict cards, first comment telling the
final-year story, launch on a weekday with the whole day free to reply.
Revisit after the week-two return numbers exist.

**College ambassadors.** Same ask as helpers, lighter: one student per
college who shares closing-soon cards in their group when a deadline is
under 7 days, and reports back what people asked. No title inflation, no
certificate promises I cannot keep. If it grows, they get named on the site.

## Ads, compared honestly

Benchmarks below are Nepal practitioner ranges for 2026, not platform
guarantees. Meta traffic clicks roughly NPR 5–18, education clicks at the
higher end, Google Search NPR 15–50. Nepali copy tends to click cheaper
than English-only. Verify in Ads Manager before trusting any of it.

| Channel | Fit for DeadlineDai | Realistic test | Verdict |
|---|---|---|---|
| Meta / Instagram | Students live here. Target Nepal, 18–24, interests like programming, hackathons, specific colleges where available. Reels and stories, evening 7–10 PM | NPR 500/day × 7 days = NPR 3,500. At NPR 10–20 a click, roughly 175–350 visits | First paid test, after the three gates |
| Google Search | People searching "hackathon Nepal" or "internship Nepal students" have intent. Small volume, higher click cost | NPR 500/day × 7 days, exact-match keywords only | Second test. Intent beats reach for signups |
| TikTok | Huge student reach in Nepal, weak click-through to a website, creative has to be native video of me talking | Organic first: 3 short videos, NPR 0. Paid only if one video already travels | Organic only for now |

Budget tiers, in NPR, and what each is allowed to prove:

- **NPR 0 (now):** organic launch above. Proves demand or kills the idea
  cheaply. This is the current tier.
- **NPR 3,500 test:** one Meta campaign, one creative angle, 7 days, landing
  on the verdict cards, goal is alert signups and reports, not clicks. Kill
  it if cost per signup passes roughly NPR 150, because a free student list
  cannot pay that back.
- **NPR 10,000–15,000 month:** only if the test produced signups who return
  in week two. Split Meta and Google Search, retarget site visitors with
  closing-soon cards.
- **Never:** boosting a post with no targeting, paying an influencer before
  retention exists, ads during Dashain/Tihar price spikes, any spend while
  reports still vanish on restart.

Payment reality check: Meta and Google billing from Nepal can hit card and
dollar-limit friction. Confirm a working payment method with a tiny charge
before planning a campaign around it. Never pay anyone who offers a
"cheaper ad account". That is how accounts get banned.

### Creative angles

1. **The final-year trap.** "This internship is not for you. It says so in
   the fine print, after you get excited. DeadlineDai marks it red before you
   waste the evening."
2. **EST at midnight.** "11:59 PM EST. You did the conversion wrong, didn't
   you? Every deadline on DeadlineDai is already in Nepal time."
3. **Get paid in Nepal.** "You won the bounty. Now how does the money reach
   Nepal? PayPal cannot receive here. DeadlineDai tells you before you start."

### Three ad copy variants

**A, final-year trap (Meta, image of a red verdict card):**
Headline: "Final-year only. Marked red."
Body: "Two internships nearly took my evening before I read the fine print.
DeadlineDai checks hackathons and internships for Nepali students and marks the
ones you cannot apply to. Deadlines in Nepal time. Free, no fee to apply,
ever."

**B, EST midnight (Meta/Reels, me at a laptop, clock visible):**
Headline: "11:59 PM EST is 10:44 AM here."
Body: "I got tired of converting deadlines at midnight, so every card on
DeadlineDai shows Nepal time and days left. Plus a verdict: can you apply from
Nepal, and how would the money reach you?"

**C, get paid (Google Search, exact intent):**
Headline: "Hackathons Nepali students can actually enter"
Body: "Verdict, payout route and proof on every card. SWIFT, eSewa, or
'not confirmed yet' said plainly. Checked by hand, deadlines in NPT."

### Visual brief

Real screenshots of verdict cards on the new paper-white design, phone
frame, one card per creative, verdict line readable at thumbnail size.
Crimson accent only. No stock photos of smiling students, no gradient
blobs, no "AI-powered" anything. For video: me, laptop, the actual site,
30 seconds, Nepali with English captions. The honesty is the creative.

## Metrics that decide

- **Week-two return:** of the 30 test students, how many come back unprompted
  in week two. Under about 5, change the idea before adding features.
- **Reports submitted:** applied / selected / paid counts per week. This is
  the moat and the launch content.
- **Alert signups:** total, and signup rate from visits. Under 2% of visits,
  the offer or the placement is wrong.
- **Verdict trust:** corrections sent by students, and how fast I fix them.
  One wrong green card costs more than ten missing listings.
- **Cost per signup** once ads run, against the NPR 150 kill line.

## Persistent database: Neon, free

Reports and signups must survive restarts before any launch push. Options
checked Dec 2026:

- **Neon free:** 1 GB Postgres per project, 100 CU-hours compute a month,
  scales to zero after 5 idle minutes and wakes on the next query. No
  project pause, no card. DeadlineDai's data is kilobytes. This is the pick.
- **Supabase free:** 500 MB, but free projects pause after a week of
  inactivity and need a manual resume. A paused database during a launch
  week is exactly the failure I cannot afford.
- **Render Postgres free:** expires after 30 days. No.

Migration effort, honestly: the app uses synchronous `node:sqlite` calls in
about 30 places. Postgres means an async adapter (`pg` package), converting
those call sites, and updating tests. Half a day of careful work, not a
rewrite. Schema is ready in `db/postgres-schema.sql`. Seed data stays the
source for listings; reports and subscribers are what must persist.

Exact steps for me (Nishant), about 10 minutes, no card:

1. Go to neon.tech, sign up with GitHub.
2. Create project `avsar`, region Singapore if offered (closest to Nepal).
3. Copy the connection string. It looks like
   `postgresql://user:password@host/avsar?sslmode=require`. Treat it like a
   password. Never commit it, never paste it in chat.
4. In Render dashboard, avsar service, Environment: add `DATABASE_URL` with
   that string.
5. Tell POOKIE it is set. The adapter code lands, schema runs, seed loads,
   and a report submitted before a redeploy still exists after it. That last
   check is the acceptance test.

Until then the site keeps its honest warning: reports and signups can
vanish on restart. Organic testing can start anyway, since the 30-student
test measures return visits, not stored data. Ads wait.

## Order of operations

1. 30-student test + two helpers (this week, NPR 0)
2. Neon database + alerts sending (free, unblocks trust)
3. LinkedIn and X posts once real reports exist
4. NPR 3,500 Meta test, kill line NPR 150 per signup
5. Product Hunt and bigger spend only if week-two returns say so

## Search visibility: Search Console and Bing (Nishant, 15 minutes)

SEO groundwork is in the site: title and description targeting "DeadlineDai
Nepal student opportunities", canonical URL, robots.txt, sitemap.xml,
Open Graph/Twitter cards with the logo, JSON-LD WebSite/Organization.
"DeadlineDai" alone is a crowded name (an Indian internship platform uses it),
so the winnable queries are "DeadlineDai", "student opportunities Nepal",
"hackathons Nepal students". Indexing takes days to weeks. Nobody can
promise a ranking or a date.

Google Search Console:
1. Go to search.google.com/search-console, sign in with the Google account
   that owns the Gmail.
2. Add property, choose URL prefix, enter https://avsar-a92g.onrender.com/
3. Verify by HTML tag: Google shows a meta tag. Send POOKIE the tag content
   value only, it goes in index.html head, redeploy, then click Verify.
   (HTML file upload also works if the file is added to public/.)
4. Sitemaps in the left menu: submit sitemap.xml.
5. URL Inspection: paste the homepage URL, Request indexing.
6. Check back in a week: Pages report shows indexed or why not. Coverage
   errors get fixed, not argued with.

Bing Webmaster Tools:
1. Go to bing.com/webmasters, sign in, choose Import from Google Search
   Console if offered. That carries verification across.
2. Otherwise add https://avsar-a92g.onrender.com/ and verify with the meta
   tag the same way, then submit the sitemap.

Reality checks: a free Render subdomain ranks harder than a custom domain,
and the cold start can hurt crawl quality. A domain is a later purchase
decision, only after the 30-student test says the idea lives. Until then,
links from GitHub, LinkedIn and college groups do more for discovery than
any meta tag.
