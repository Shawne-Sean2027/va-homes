const SYNC_BIN = '6b1e2c8d9ae09061bbaaee85';
const SYNC_KEY = '$2a$10$1PGjX5QqpkGaoenRtcW5huzMz8ovFXSJuGbn60NNlK4FV52BzhL/e';
const SYNC_API = 'https://api.jsonbin.io/v3/b/';
let currentFilter = 'ALL';
let lastAction = '';

function copyAndOpenRealtor(btn){
  const row = btn ? btn.closest('.card, tr') : null;
  const titleEl = row ? row.querySelector('a.title, a.addr') : null;
  const addr = (row && row.dataset && row.dataset.title) ? row.dataset.title : (titleEl ? titleEl.innerText.trim() : '');
  if (addr) {
    try {
      const ta = document.createElement('textarea');
      ta.value = addr;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, 99999);
      document.execCommand('copy');
      document.body.removeChild(ta);
    } catch(e) {}
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(addr).catch(() => {});
    }
  }
  if (btn) {
    const orig = btn.innerText;
    btn.innerText = 'Copied! Opening...';
    setTimeout(() => { btn.innerText = orig; }, 2200);
  }
  window.open('https://www.realtor.com/', '_blank');
}

function getWL(){ try { return JSON.parse(localStorage.getItem('va_watchlist') || '{}'); } catch(e){ return {}; } }
function saveWL(w){ localStorage.setItem('va_watchlist', JSON.stringify(w)); refreshWLUI(); }
function getHidden(){ try { return JSON.parse(localStorage.getItem('va_hidden') || '{}'); } catch(e){ return {}; } }
function saveHidden(h){ localStorage.setItem('va_hidden', JSON.stringify(h)); refreshWLUI(); }

function getTierTag(){
  const p = window.location.pathname.toLowerCase();
  if (p.includes('acreage')) return '1+ Acre';
  if (p.includes('nocar')) return 'No-Car (-)';
  if (p.includes('ssdi')) return 'No-Car + SSDI (-)';
  return 'Base (Up to .5k)';
}

function toggleStar(btn){
  const c = btn.closest('.card');
  if (!c) return;
  const url = c.dataset.url;
  const title = c.dataset.title || (c.querySelector('a.title') ? c.querySelector('a.title').innerText : url);
  const price = c.dataset.price || (c.querySelector('strong') ? c.querySelector('strong').innerText : '');
  const wl = getWL();
  if (wl[url]) { delete wl[url]; lastAction = 'unstar:' + url; }
  else { wl[url] = { title: title, price: price, tier: getTierTag(), saved: new Date().toLocaleDateString() }; }
  saveWL(wl);
  pushCloudSync();
}

function unstarByUrl(url){
  const wl = getWL();
  delete wl[url];
  lastAction = 'unstar:' + url;
  saveWL(wl);
  pushCloudSync();
}

function hideHome(btn){
  const c = btn.closest('.card');
  if (!c) return;
  const url = c.dataset.url;
  const hid = getHidden();
  hid[url] = 1;
  saveHidden(hid);
  pushCloudSync();
}

function resetHidden(){
  localStorage.removeItem('va_hidden');
  refreshWLUI();
}

function filterSt(st, btn){
  currentFilter = st;
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  if (btn) btn.classList.add('active');
  refreshWLUI();
}

function refreshWLUI(){
  const wl = getWL();
  const hid = getHidden();
  document.querySelectorAll('.remote-wl-card').forEach(el => el.remove());

  const pageUrls = new Set();
  document.querySelectorAll('.card').forEach(c => {
    const u = c.dataset.url;
    pageUrls.add(u);
    const isSaved = !!wl[u];
    const isHid = !!hid[u];
    const btn = c.querySelector('.btn-star');
    if (btn) {
      if (isSaved) { btn.classList.add('saved'); btn.innerHTML = '&#9733; Saved'; }
      else { btn.classList.remove('saved'); btn.innerHTML = '&#9734; Save'; }
    }
    if (currentFilter === 'WATCH') {
      c.style.display = isSaved ? 'flex' : 'none';
      return;
    }
    if (isHid) { c.style.display = 'none'; return; }
    if (currentFilter === 'ALL') c.style.display = 'flex';
    else if (currentFilter === 'FENCE') c.style.display = c.dataset.fenced === '1' ? 'flex' : 'none';
    else if (currentFilter === 'GEN') c.style.display = c.dataset.gen === '1' ? 'flex' : 'none';
    else c.style.display = (c.dataset.state === currentFilter) ? 'flex' : 'none';
  });

  const allSavedUrls = Object.keys(wl);
  const tab = document.getElementById('wlTab');
  if (tab) tab.innerHTML = '&#9733; Watchlist (' + allSavedUrls.length + ')';

  if (currentFilter === 'WATCH') {
    const tabsDiv = document.querySelector('.tabs');
    allSavedUrls.forEach(u => {
      if (!pageUrls.has(u)) {
        const item = wl[u];
        const t = item.title || u;
        const p = item.price || '';
        const tier = item.tier || 'Other List';
        const slug = t.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '');
        const zUrl = 'https://www.zillow.com/homes/' + slug + '_rb/';
        const card = document.createElement('div');
        card.className = 'card remote-wl-card';
        card.dataset.title = t;
        card.style.display = 'flex';
        card.innerHTML =
          '<div class="info"><a class="title" href="' + u + '" target="_blank">' + t + '</a>' +
          '<div class="meta"><strong>' + p + '</strong> &bull; <span style="color:#fbbf24;font-weight:600;">From: ' + tier + '</span> &bull; Saved ' + (item.saved || '') + '</div></div>' +
          '<div class="actions">' +
          '<button type="button" class="btn-star saved" onclick="unstarByUrl(\'' + u.replace(/'/g, "\\'") + '\')">&#9733; Saved</button>' +
          '<a class="btn-zillow" href="' + zUrl + '" target="_blank">Open on Zillow</a>' +
          '<button type="button" class="btn-realtor" onclick="copyAndOpenRealtor(this)">Open on Realtor.com</button>' +
          '</div>';
        if (tabsDiv && tabsDiv.parentNode) tabsDiv.parentNode.insertBefore(card, tabsDiv.nextSibling);
      }
    });
  }
}

async function pullCloudSync(){
  try {
    const res = await fetch(SYNC_API + SYNC_BIN + '/latest', { headers: { 'X-Master-Key': SYNC_KEY, 'X-Bin-Meta': 'false' } });
    if (!res.ok) return;
    const data = await res.json();
    const rWL = data.wl || {};
    const rHid = data.hid || {};
    const lWL = getWL();
    if (lastAction.startsWith('unstar:')) { delete rWL[lastAction.slice(7)]; lastAction = ''; }
    const mergedWL = Object.assign({}, rWL, lWL);
    const mergedHid = Object.assign({}, rHid, getHidden());
    localStorage.setItem('va_watchlist', JSON.stringify(mergedWL));
    localStorage.setItem('va_hidden', JSON.stringify(mergedHid));
    refreshWLUI();
  } catch(e) {}
}

async function pushCloudSync(){
  try {
    const res = await fetch(SYNC_API + SYNC_BIN + '/latest', { headers: { 'X-Master-Key': SYNC_KEY, 'X-Bin-Meta': 'false' } });
    const cur = res.ok ? await res.json() : { wl: {}, hid: {}, wait: {} };
    const rWL = cur.wl || {};
    if (lastAction.startsWith('unstar:')) { delete rWL[lastAction.slice(7)]; lastAction = ''; }
    const mergedWL = Object.assign({}, rWL, getWL());
    const mergedHid = Object.assign({}, cur.hid || {}, getHidden());
    await fetch(SYNC_API + SYNC_BIN, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Master-Key': SYNC_KEY },
      body: JSON.stringify({ wl: mergedWL, hid: mergedHid, wait: cur.wait || {} })
    });
  } catch(e) {}
}

window.addEventListener('DOMContentLoaded', () => { refreshWLUI(); pullCloudSync(); setInterval(pullCloudSync, 30000); });

function calcVU(btn){
  const c = btn ? btn.closest('.card') : null;
  if (!c) return;
  const price = parseInt(String(c.dataset.price || '0').replace(/[^0-9]/g, ''), 10) || 0;
  const st = c.dataset.state || 'AZ';
  const r = 6.875 / 100 / 12;
  const pi = price * (r * Math.pow(1 + r, 360)) / (Math.pow(1 + r, 360) - 1);
  const ins = st === 'TX' ? 285 : (st === 'MO' ? 235 : (st === 'TN' ? 210 : 185));
  const total = pi + ins;
  const closeCost = price * 0.0325;
  const maxConc = price * 0.04;
  const fmt = n => '$' + Math.round(n).toLocaleString();
  const m = document.getElementById('vuModal');
  if (!m) {
    alert(
      'Veterans United Zero-Down Estimate:\n' +
      'Purchase Price ($0 Down): ' + fmt(price) + '\n' +
      'VA Funding Fee (100% P&T Exempt): \n' +
      'Est. Closing (~3.25%): ' + fmt(closeCost) + ' (4% Seller Conc: ' + fmt(maxConc) + ')\n' +
      'Principal & Interest (6.875%): ' + fmt(pi) + '/mo\n' +
      '100% Disabled Vet Tax / HOA: $0/mo\n' +
      'Est. ' + st + ' Insurance: ' + fmt(ins) + '/mo\n' +
      'Est. Total Monthly Payment: ' + fmt(total) + '/mo'
    );
    return;
  }
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
  setTxt('mPrice', fmt(price));
  setTxt('mClose', fmt(closeCost));
  setTxt('mConc', fmt(maxConc));
  setTxt('mPI', fmt(pi) + ' / mo');
  setTxt('mIns', fmt(ins) + ' / mo');
  setTxt('mTotal', fmt(total) + ' / mo');
  m.style.display = 'flex';
}

function verifyISP(btn){
  const c = btn ? btn.closest('.card') : null;
  const addr = c ? (c.dataset.title || '') : '';
  if (addr) {
    try {
      const ta = document.createElement('textarea');
      ta.value = addr; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, 99999);
      document.execCommand('copy'); document.body.removeChild(ta);
    } catch(e) {}
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(addr).catch(() => {});
  }
  if (btn) { const orig = btn.innerText; btn.innerText = 'Copied! Opening FCC...'; setTimeout(() => { btn.innerText = orig; }, 2200); }
  window.open('https://broadbandmap.fcc.gov/home', '_blank');
}

async function unhideAll(){
  if (!confirm('Restore all hidden homes across all devices?')) return;
  localStorage.removeItem('va_hidden');
  refreshWLUI();
  try {
    const res = await fetch(SYNC_API + SYNC_BIN + '/latest', { headers: { 'X-Master-Key': SYNC_KEY, 'X-Bin-Meta': 'false' } });
    const cur = res.ok ? await res.json() : { wl: {}, wait: {} };
    await fetch(SYNC_API + SYNC_BIN, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Master-Key': SYNC_KEY },
      body: JSON.stringify({ wl: cur.wl || {}, hid: {}, wait: cur.wait || {} })
    });
  } catch(e) {}
}

function shareWatchlist(){
  const url = window.location.origin + window.location.pathname;
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).catch(() => {});
  alert('Watchlist sync link copied to clipboard:\n' + url);
}

// Auto-aliases for HTML button onclick names
window.unhideAll = hideHome;
window.showVU = calcVU;
window.checkSpeed = verifyISP;

// Auto-aliases for single & double quoted onclick names
window.toggleStar = calcVU;
window.hideCard = hideHome;
window.showVU = calcVU;
window.checkSpeed = verifyISP;

// Explicit VU Payment & Verify 1G+ Speed aliases
window.toggleStar = calcVU;
window.toggleStar = verifyISP;

// Universal click handler for VU Payment & Verify 1G+ Speed buttons
document.addEventListener('click', function(e){
  const el = e.target.closest('button, a');
  if (!el) return;
  const txt = (el.innerText || '').trim();
  const c = el.closest('.card');
  if (txt.includes('VU Payment') && c) {
    e.preventDefault();
    calcVU(el);
  } else if (txt.includes('Verify 1G') && c) {
    e.preventDefault();
    verifyISP(el);
  }
});
