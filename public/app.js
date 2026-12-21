'use strict';
const CATS = ['all', 'hackathon', 'internship', 'open-source', 'bug-bounty', 'fellowship'];
const VERDICTS = [
  ['all', 'all verdicts'],
  ['can_apply', '✓ you can apply'],
  ['cant_apply', '✕ skip this one'],
  ['not_confirmed', '? not confirmed'],
];
let activeCat = 'all';
let activeVerdict = 'all';
const grid = document.getElementById('grid');
const statusEl = document.getElementById('status');
const filtersEl = document.getElementById('filters');
const verdictEl = document.getElementById('verdictFilters');
const CACHE_KEY = 'avsar-listings-v2';

// Wake the free-tier server as early as possible.
fetch('/api/health').catch(() => {});

for (const c of CATS) {
  const b = document.createElement('button');
  b.className = 'chip' + (c === 'all' ? ' active' : '');
  b.textContent = c.replace('-', ' ');
  b.onclick = () => { activeCat = c; filtersEl.querySelectorAll('.chip').forEach(x => x.classList.toggle('active', x === b)); load(); };
  filtersEl.appendChild(b);
}
for (const [value, label] of VERDICTS) {
  const b = document.createElement('button');
  b.className = 'chip vchip' + (value === 'all' ? ' active' : '');
  b.dataset.verdict = value;
  b.textContent = label;
  b.onclick = () => { activeVerdict = value; verdictEl.querySelectorAll('.chip').forEach(x => x.classList.toggle('active', x === b)); load(); };
  verdictEl.appendChild(b);
}
let timer;
document.getElementById('search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 250); });
document.getElementById('openOnly').addEventListener('change', load);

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
    ? (() => { const c = countdown(o.deadline_at); return `<div class="deadline${c.urgent ? ' urgent' : ''}">Closes <strong>${esc(npt(o.deadline_at))}</strong><br><span class="cd">${esc(c.text)}</span>${c.urgent ? ' <span class="stamp">closing soon</span>' : ''}</div>`; })()
    : '<div class="deadline none">No fixed deadline posted. That usually means it closes quietly when they have enough people. Apply early.</div>';
  const verdict = VERDICT_LABEL[o.verdict] ? o.verdict : 'not_confirmed';
  const badges = [
    `<span class="badge cat">${esc(o.category.replace('-', ' '))}</span>`,
    `<span class="badge ${o.cost === 'free' ? 'free' : ''}">${esc(o.cost)}</span>`,
    `<span class="badge">${esc(o.location_type)}${o.location ? ' · ' + esc(o.location) : ''}</span>`,
    o.uncertain ? '<span class="badge warn">⚠️ I could not fully verify this</span>' : '',
    ...(o.tags || []).slice(0, 3).map(t => `<span class="badge">#${esc(t)}</span>`)
  ].join('');
  const detail = (label, text) => text ? `<p><strong>${label}:</strong> ${esc(text)}</p>` : '';
  return `<article class="card">
    <div class="verdict ${verdict}">${VERDICT_LABEL[verdict]}</div>
    <div class="badges">${badges}</div>
    <h3>${esc(o.title)}</h3><div class="org">${esc(o.organization)}</div>
    <p class="desc">${esc(o.description)}</p>${dl}
    <div class="payout"><strong>How money reaches Nepal:</strong> ${esc(o.payout_route || o.payout_notes || 'Not confirmed.')}</div>
    ${reportLine(o)}
    <details><summary>Why this verdict: proof, eligibility &amp; payout</summary>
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
    <a class="apply" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">Check the official listing →</a>
    <div class="meta">Last verified: ${esc(o.verified_at || 'not recorded')} · <a href="${esc(o.source_url || o.url)}" target="_blank" rel="noopener noreferrer">source</a></div>
  </article>`;
}

function tickClock() {
  const el = document.getElementById('nptClock'); if (!el) return;
  const now = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Katmandu', hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true }).format(new Date());
  el.textContent = 'Right now in Nepal: ' + now + ' NPT. Every deadline on this page uses this clock.';
}
tickClock(); setInterval(tickClock, 1000);

function renderClosingSoon(list) {
  const el = document.getElementById('closingSoon'); if (!el) return;
  const soon = list.filter(o => o.deadline_at && new Date(o.deadline_at) > Date.now() && new Date(o.deadline_at) - Date.now() < 14 * 864e5)
    .sort((x, y) => new Date(x.deadline_at) - new Date(y.deadline_at)).slice(0, 4);
  el.innerHTML = soon.length ? '<strong>Closing soon, Nepal time:</strong> ' + soon.map(o => `<a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(o.title)}</a> <span>(${esc(countdown(o.deadline_at).text)})</span>`).join(' · ') : '';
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
    if (isDefault) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch { /* ignore */ } }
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
