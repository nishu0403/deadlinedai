'use strict';
const CATS = ['all', 'hackathon', 'internship', 'open-source', 'bug-bounty', 'fellowship'];
const VERDICTS = [
  ['all', 'All'],
  ['can_apply', '✓ Can apply'],
  ['cant_apply', '✕ Skip'],
  ['not_confirmed', '? Not confirmed'],
];
let activeSort = 'deadline';
let activeCat = 'all';
let activeVerdict = 'all';
const grid = document.getElementById('grid');
const statusEl = document.getElementById('status');
const filtersEl = document.getElementById('filters');
const verdictEl = document.getElementById('verdictFilters');
const CACHE_KEY = 'deadlinedai-listings-v3';

// Wake the free-tier server as early as possible.
fetch('/api/health').catch(() => {});

for (const c of CATS) {
  const b = document.createElement('button');
  b.className = 'cat-tab' + (c === 'all' ? ' active' : ''); b.setAttribute('aria-pressed', c === 'all' ? 'true' : 'false');
  b.textContent = c.replace('-', ' ');
  b.onclick = () => { activeCat = c; filtersEl.querySelectorAll('.cat-tab').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); load(); };
  filtersEl.appendChild(b);
}
for (const [value, label] of VERDICTS) {
  const b = document.createElement('button');
  b.className = 'seg-btn' + (value === 'all' ? ' active' : '');
  b.dataset.verdict = value; b.setAttribute('aria-pressed', value === 'all' ? 'true' : 'false');
  b.textContent = label;
  b.onclick = () => { activeVerdict = value; verdictEl.querySelectorAll('.seg-btn').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); load(); };
  verdictEl.appendChild(b);
}
let timer;
document.getElementById('search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 250); });
document.getElementById('openOnly').addEventListener('change', load);
document.getElementById('sortSelect').addEventListener('change', (e) => { activeSort = e.target.value; load(); });
document.getElementById('searchBtn').addEventListener('click', () => {
  load();
  document.getElementById('opportunities').scrollIntoView({ behavior: 'smooth' });
});
document.getElementById('search').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('searchBtn').click();
});

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const npt = iso => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Katmandu', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso)) + ' NPT';

function countdown(iso) {
  const ms = new Date(iso) - Date.now();
  if (ms <= 0) return { text: 'closed', urgent: true };
  const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5);
  return { text: d > 0 ? `${d} day${d === 1 ? '' : 's'} ${h}h left` : `${h}h left`, urgent: d < 7 };
}

const VERDICT_LABEL = {
  can_apply: '✓ You can apply from Nepal',
  cant_apply: '✕ Skip this one',
  not_confirmed: '? Not confirmed yet',
};

function reportLine(o) {
  const r = o.report_counts || { applied: 0, selected: 0, paid: 0, rejected: 0, paid_via: [] };
  const parts = [];
  if (r.applied) parts.push(`${r.applied} applied`);
  if (r.selected) parts.push(`${r.selected} got selected`);
  if (r.rejected) parts.push(`${r.rejected} rejected`);
  if (r.paid) {
    const via = (r.paid_via || []).map(p => p.method).join(', ');
    parts.push(`${r.paid} got paid${via ? ' via ' + via : ''}`);
  }
  if (!parts.length) return '<div class="reports none">No student reports yet. Applied here? Be the first, it helps the next person more than my notes do.</div>';
  return `<div class="reports">Student reports: ${esc(parts.join(' · '))}</div>`;
}

function card(o) {
  const dl = o.deadline_at
    ? (() => { const c = countdown(o.deadline_at); return `<div class="row${c.urgent ? ' urgent' : ''}"><span class="k">Deadline</span><span class="v">${esc(npt(o.deadline_at))} · <span class="cd">${esc(c.text)}</span></span></div>`; })()
    : '<div class="row"><span class="k">Deadline</span><span class="v">None posted. Those usually close quietly when they have enough people. Apply early.</span></div>';
  const verdict = VERDICT_LABEL[o.verdict] ? o.verdict : 'not_confirmed';
  const meta = [o.organization, o.category.replace('-', ' '), o.cost, o.location_type + (o.location ? ' · ' + o.location : '')]
    .map(x => esc(x)).join(' &nbsp;·&nbsp; ')
    + (o.uncertain ? ' &nbsp;·&nbsp; <span class="warn">not fully verified</span>' : '');
  const detail = (label, text) => text ? `<p><strong>${label}:</strong> ${esc(text)}</p>` : '';
  return `<article class="card${o.is_expired ? ' expired' : ''}">
    <div class="card-top"><span class="verdict ${verdict}">${o.is_expired ? 'Closed — deadline passed' : VERDICT_LABEL[verdict]}</span><span class="cat-chip">${esc(o.category.replace('-', ' '))}</span></div>
    <h3>${esc(o.title)}</h3>
    <div class="meta-line">${meta}</div>
    <p class="desc">${esc(o.description)}</p>
    <div class="rows">${dl}
      <div class="row"><span class="k">Paid via</span><span class="v">${esc(o.payout_route || o.payout_notes || 'Not confirmed.')}</span></div>
    </div>
    ${reportLine(o)}
    <details><summary>Why this verdict</summary>
      ${detail('What I checked', o.proof)}
      ${detail('Eligibility', o.eligibility_notes)}${detail('For Nepal', o.nepal_notes)}${detail('Payout', o.payout_notes)}
    </details>
    <details class="reportbox"><summary>I applied / got a result</summary>
      <form class="reportform" data-id="${o.id}">
        <select name="outcome" aria-label="Outcome">
          <option value="applied">I applied</option>
          <option value="selected">I got selected</option>
          <option value="paid">I got paid</option>
          <option value="rejected">I got rejected</option>
        </select>
        <input name="payout_method" placeholder="Paid how? e.g. SWIFT, eSewa" maxlength="60" aria-label="Payout method">
        <select name="year" aria-label="Your year">
          <option value="">Year?</option><option>Year 1</option><option>Year 2</option><option>Year 3</option><option>Year 4 / final year</option><option>Recent graduate</option>
        </select>
        <input name="note" placeholder="One line, optional. No links." maxlength="280" aria-label="Note">
        <button type="submit">Report anonymously</button>
        <span class="reportmsg" role="status"></span>
      </form>
    </details>
    <div class="cardfoot">
      <a class="apply" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${o.is_expired ? 'Official listing (closed) →' : 'Official listing →'}</a>
      <span class="meta">Verified ${esc(o.verified_at || 'not recorded')} · <a href="${esc(o.source_url || o.url)}" target="_blank" rel="noopener noreferrer">source</a></span>
    </div>
  </article>`;
}

function tickClock() {
  const el = document.getElementById('nptClock'); if (!el) return;
  const now = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Katmandu', hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true }).format(new Date());
  el.textContent = now + ' NPT · Nepal';
}
tickClock(); setInterval(tickClock, 1000);

function renderClosingSoon(list) {
  const el = document.getElementById('closingSoon'); if (!el) return;
  const section = document.getElementById('closingSection');
  const soon = list.filter(o => o.deadline_at && new Date(o.deadline_at) > Date.now() && new Date(o.deadline_at) - Date.now() < 14 * 864e5)
    .sort((x, y) => new Date(x.deadline_at) - new Date(y.deadline_at)).slice(0, 4);
  if (section) section.hidden = !soon.length;
  el.innerHTML = soon.map(o => {
    const c = countdown(o.deadline_at);
    const days = Math.floor((new Date(o.deadline_at) - Date.now()) / 864e5);
    const verdict = VERDICT_LABEL[o.verdict] ? o.verdict : 'not_confirmed';
    return `<a class="deal-card" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">
      <span class="deal-badge${days <= 3 ? ' urgent' : ''}">${esc(c.text)}</span>
      <h3>${esc(o.title)}</h3>
      <p class="deal-org">${esc(o.organization || '')}</p>
      <p class="deal-deadline">Deadline<strong>${esc(npt(o.deadline_at))}</strong></p>
      <span class="deal-verdict ${verdict}">${VERDICT_LABEL[verdict]}</span>
    </a>`;
  }).join('');
}

function render(data, note) {
  statusEl.textContent = data.count
    ? `${data.count} listing${data.count === 1 ? '' : 's'} I could verify · nearest deadline first · every time below is Nepal time${note || ''}`
    : 'Nothing verified matches that. I would rather show you an empty page than a listing I have not checked.';
  grid.innerHTML = data.opportunities.length ? data.opportunities.map(card).join('') : '<div class="empty"><strong>Khali chha.</strong> Nothing here matches. Clear the search, or try “hackathon”. If you know a real one I missed, that is exactly the kind of listing this page needs.</div>';
  renderClosingSoon(data.opportunities);
  bindReportForms();
}

function bindReportForms() {
  grid.querySelectorAll('.reportform').forEach(form => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = form.querySelector('.reportmsg');
      const body = Object.fromEntries(new FormData(form).entries());
      msg.textContent = 'Sending…';
      try {
        const res = await fetch(`/api/listings/${form.dataset.id}/reports`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'failed');
        msg.textContent = 'Dhanyabad. Reported. Refreshing counts…';
        load();
      } catch (err) {
        msg.textContent = 'Could not send: ' + err.message;
      }
    });
  });
}

async function load() {
  const params = new URLSearchParams();
  if (activeCat !== 'all') params.set('category', activeCat);
  if (activeVerdict !== 'all') params.set('verdict', activeVerdict);
  const q = document.getElementById('search').value.trim();
  if (q) params.set('q', q);
  if (document.getElementById('openOnly').checked) params.set('open_only', 'true');
  if (activeSort !== 'deadline') params.set('sort', activeSort);
  const isDefault = ![...params.keys()].length;
  // Stale-while-revalidate: repeat visitors see last visit's listings
  // instantly while the free server wakes up, then fresh data replaces them.
  if (isDefault) {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (cached && cached.opportunities) render(cached, ' · showing your last visit while the server wakes up');
    } catch { /* cache is a bonus, never a blocker */ }
  }
  try {
    const res = await fetch('/api/opportunities?' + params);
    const data = await res.json();
    if (isDefault) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch { /* ignore */ } const hc = document.getElementById('heroCount'); if (hc && data.count) hc.textContent = data.count; }
    render(data);
  } catch {
    if (!grid.querySelector('.card:not(.skeleton)')) {
      statusEl.textContent = 'Listings did not load. Free hosting sleeps, so give it a minute and refresh. If it stays broken, it is my bug, not your internet.';
    }
  }
}
load();

document.getElementById('alertForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = document.getElementById('alertMsg');
  const email = document.getElementById('alertEmail').value.trim();
  const year = document.getElementById('alertYear').value;
  const cat = document.getElementById('alertCat').value;
  msg.textContent = 'Joining…';
  try {
    const res = await fetch('/api/subscribe', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, year, categories: cat ? [cat] : [] }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'failed');
    msg.textContent = data.status === 'already_subscribed'
      ? 'You were already on the list. I updated your year and interests.'
      : 'You are on the list. No email yet, alerts start once the mail side is connected. I will not spam you in the meantime, there is literally no sender.';
  } catch (err) {
    msg.textContent = 'Could not join: ' + err.message;
  }
});

// "Check before you pay": paste an offer, get red flags back.
// The server checks the text in memory and stores nothing.
const CHECKER_VERDICT = {
  STOP: '✕ STOP — do not pay yet',
  CAUTION: '⚠ CAUTION — ask before paying',
  UNKNOWN: '? UNKNOWN — not enough in this text to judge',
};
document.getElementById('checkerExample').addEventListener('click', () => {
  document.getElementById('checkerText').value =
    'Guaranteed visa for Australia, scholarship confirmed. Pay in cash only to our office, only 2 seats left, offer expires today. Don’t tell anyone, keep this offer private.';
  document.getElementById('checkerText').focus();
});
document.getElementById('checkerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const out = document.getElementById('checkerResult');
  const text = document.getElementById('checkerText').value.trim();
  out.innerHTML = '<p class="checker-note">Dai is reading it…</p>';
  try {
    const res = await fetch('/api/check-offer', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'check failed');
    const flags = (data.flags || []).map(f => `
      <article class="flag flag-${esc(f.severity.toLowerCase())}">
        <p class="flag-head"><span class="flag-sev">${esc(f.severity)}</span>${f.matched ? ` <span class="flag-match">“${esc(f.matched)}”</span>` : ''}</p>
        <p>${esc(f.message)}</p>
        <p class="flag-check"><strong>Ask / check:</strong> ${esc(f.check)}</p>
      </article>`).join('');
    out.innerHTML = `
      <p class="checker-verdict verdict-${esc(data.verdict.toLowerCase())}">${esc(CHECKER_VERDICT[data.verdict] || data.verdict)}</p>
      ${flags || '<p class="checker-note">No red-flag phrases in this text. That is not a green light — Dai still cannot verify their registration, the institute, or the scholarship from a pitch alone.</p>'}
      <p class="checker-note">${esc(data.note)}</p>
      <div class="checker-share">
        <button class="btn btn-outline" id="checkerCopy" type="button">Copy verdict to share</button>
        <span class="checker-note" id="checkerCopyMsg" role="status">Copies the verdict and flags only. Your pasted text is not included.</span>
      </div>`;
    document.getElementById('checkerCopy').addEventListener('click', async () => {
      const msg = document.getElementById('checkerCopyMsg');
      // Shareable result without the pasted pitch: verdict, flag ids,
      // the matched phrases and what to ask. Nothing was stored
      // server-side, and the original text stays out of the copy too,
      // so a student can forward this to family without forwarding
      // their private chat.
      const lines = [
        `DeadlineDai check-before-you-pay: ${CHECKER_VERDICT[data.verdict] || data.verdict}`,
        ...(data.flags || []).map(f => `- ${f.severity} (${f.id})${f.matched ? ` "${f.matched}"` : ''}: ${f.message} Ask/check: ${f.check}`),
        ...(data.flags && data.flags.length ? [] : ['- No red-flag phrases in the text. That is not a green light.']),
        data.note,
        'Check your own offer: https://deadlinedai.onrender.com/#checker',
      ];
      try {
        await navigator.clipboard.writeText(lines.join('\n'));
        msg.textContent = 'Copied. Paste it anywhere — your original text is not in it.';
      } catch {
        msg.textContent = 'Copy failed in this browser. Screenshot the verdict instead.';
      }
    });
  } catch (err) {
    out.innerHTML = `<p class="checker-note">Could not check it: ${esc(err.message)}. If the free server was asleep, give it a minute and try again.</p>`;
  }
});
