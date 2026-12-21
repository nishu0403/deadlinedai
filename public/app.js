'use strict';
const CATS = ['all', 'hackathon', 'internship', 'open-source', 'bug-bounty', 'fellowship'];
let activeCat = 'all';
const grid = document.getElementById('grid');
const statusEl = document.getElementById('status');
const filtersEl = document.getElementById('filters');

for (const c of CATS) {
  const b = document.createElement('button');
  b.className = 'chip' + (c === 'all' ? ' active' : '');
  b.textContent = c.replace('-', ' ');
  b.onclick = () => { activeCat = c; document.querySelectorAll('.chip').forEach(x => x.classList.toggle('active', x === b)); load(); };
  filtersEl.appendChild(b);
}
let timer;
document.getElementById('search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 250); });
document.getElementById('openOnly').addEventListener('change', load);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const npt = iso => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Katmandu', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso)) + ' NPT';

function countdown(iso) {
  const ms = new Date(iso) - Date.now();
  if (ms <= 0) return { text: 'closed', urgent: true };
  const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5);
  return { text: d > 0 ? `${d} day${d === 1 ? '' : 's'} ${h}h left` : `${h}h left`, urgent: d < 7 };
}

function card(o) {
  const dl = o.deadline_at
    ? (() => { const c = countdown(o.deadline_at); return `<div class="deadline${c.urgent ? ' urgent' : ''}">Closes <strong>${esc(npt(o.deadline_at))}</strong><br><span class="cd">${esc(c.text)}</span>${c.urgent?' <span class="stamp">closing soon</span>':''}</div>`; })()
    : '<div class="deadline none">No fixed deadline posted. That usually means it closes quietly when they have enough people. Apply early.</div>';
  const badges = [
    `<span class="badge cat">${esc(o.category.replace('-', ' '))}</span>`,
    `<span class="badge ${o.cost === 'free' ? 'free' : ''}">${esc(o.cost)}</span>`,
    `<span class="badge">${esc(o.location_type)}${o.location ? ' · ' + esc(o.location) : ''}</span>`,
    o.uncertain ? '<span class="badge warn">⚠️ I could not fully verify this</span>' : '',
    /final[- ]year|recent graduate/i.test(o.eligibility_notes||'') ? '<span class="badge trap">final-year trap: Year 2, skip this one</span>' : '',
    ...(o.tags || []).slice(0, 3).map(t => `<span class="badge">#${esc(t)}</span>`)
  ].join('');
  const detail = (label, text) => text ? `<p><strong>${label}:</strong> ${esc(text)}</p>` : '';
  return `<article class="card">
    <div class="badges">${badges}</div>
    <h3>${esc(o.title)}</h3><div class="org">${esc(o.organization)}</div>
    <p class="desc">${esc(o.description)}</p>${dl}
    <details><summary>The Nepal part: eligibility &amp; getting paid</summary>
      ${detail('Eligibility', o.eligibility_notes)}${detail('For Nepal', o.nepal_notes)}${detail('Payout', o.payout_notes)}
    </details>
    <a class="apply" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">Check the official listing →</a>
    <div class="meta">Last verified: ${esc(o.verified_at || 'not recorded')} · Source: ${esc(o.source_url || o.url)}</div>
  </article>`;
}

function tickClock(){
  const el=document.getElementById('nptClock'); if(!el) return;
  const now=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Katmandu',hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true}).format(new Date());
  el.textContent='Right now in Nepal: '+now+' NPT. Every deadline on this page uses this clock.';
}
tickClock(); setInterval(tickClock,1000);
function renderClosingSoon(list){
  const el=document.getElementById('closingSoon'); if(!el) return;
  const soon=list.filter(o=>o.deadline_at && new Date(o.deadline_at)>Date.now() && new Date(o.deadline_at)-Date.now()<14*864e5)
    .sort((x,y)=>new Date(x.deadline_at)-new Date(y.deadline_at)).slice(0,4);
  el.innerHTML=soon.length?'<strong>Closing soon, Nepal time:</strong> '+soon.map(o=>`<a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(o.title)}</a> <span>(${esc(countdown(o.deadline_at).text)})</span>`).join(' · '):'';
}
async function load() {
  const params = new URLSearchParams();
  if (activeCat !== 'all') params.set('category', activeCat);
  const q = document.getElementById('search').value.trim();
  if (q) params.set('q', q);
  if (document.getElementById('openOnly').checked) params.set('open_only', 'true');
  statusEl.textContent = 'Loading…';
  try {
    const res = await fetch('/api/opportunities?' + params);
    const data = await res.json();
    statusEl.textContent = data.count ? `${data.count} listing${data.count===1?'':'s'} I could verify · nearest deadline first · every time below is Nepal time` : 'Nothing verified matches that. I would rather show you an empty page than a listing I have not checked.';
    grid.innerHTML = data.opportunities.length ? data.opportunities.map(card).join('') : '<div class="empty"><strong>Khali chha.</strong> Nothing here matches. Clear the search, or try “hackathon”. If you know a real one I missed, that is exactly the kind of listing this page needs.</div>';
    renderClosingSoon(data.opportunities);
  } catch {
    statusEl.textContent = 'Listings did not load. Free hosting sleeps, so give it a minute and refresh. If it stays broken, it is my bug, not your internet.';
  }
}
load();
