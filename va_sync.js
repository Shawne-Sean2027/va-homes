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
  const c = btn ? btn.closest('.card') : null;
  if (!c) return;
  const url = c.dataset.url;
  const hid = getHidden();
  hid[url] = 1;
  c.style.display = 'none';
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
  const escrowStart = price * 0.01;
  const cushion = maxConc - closeCost;
  const fmt = n => '$' + Math.round(n).toLocaleString();

  let statusTxt = '⚠️ OVER MAX CAP ($4,035/mo) — Needs Seller Rate Buydown';
  let statusBg = '#7f1d1d';
  if (total <= 2217) {
    statusTxt = '✅ CLEARS VU 620 LOAN NOW (Fits $2,217/mo Cap WITH $475 Car Loan)';
    statusBg = '#065f46';
  } else if (total <= 2692) {
    statusTxt = '🟡 CLEARS VU 620 LOAN ONCE CAR PAID OFF (Fits $2,692/mo Cap)';
    statusBg = '#78350f';
  } else if (total <= 4035) {
    statusTxt = '🔵 CLEARS VU 620 LOAN W/ NO CAR + SSDI (Fits $4,035/mo Cap)';
    statusBg = '#1e3a8a';
  }

  const m = document.getElementById('vuModal');
  if (m) {
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
    setTxt('mPrice', fmt(price));
    setTxt('mClose', fmt(closeCost) + ' (Covered by Seller)');
    setTxt('mConc', fmt(maxConc) + ' (+' + fmt(cushion) + ' Prepaid/Buydown Cushion)');
    setTxt('mPI', fmt(pi) + ' / mo');
    setTxt('mIns', fmt(ins) + ' / mo');
    setTxt('mTotal', fmt(total) + ' / mo');

    let escrowBox = document.getElementById('vuEscrowBreakdown');
    if (!escrowBox) {
      escrowBox = document.createElement('div');
      escrowBox.id = 'vuEscrowBreakdown';
      escrowBox.style.cssText = 'margin:10px 0;padding:10px 12px;border-radius:8px;background:#0f172a;border:1px solid #334155;font-size:13px;line-height:1.5;color:#e2e8f0;';
      const box = m.querySelector('.modal-box') || m.firstElementChild;
      if (box) box.insertBefore(escrowBox, box.lastElementChild);
    }
    escrowBox.innerHTML =
      '<div><strong>Upfront Escrow to Open Contract (1% Earnest):</strong> <span style="color:#fbbf24;font-weight:700;">' + fmt(escrowStart) + '</span></div>' +
      '<div><strong>At Closing Table (w/ Seller Concessions):</strong> <span style="color:#4ade80;font-weight:700;">$0 Due (+' + fmt(escrowStart) + ' Escrow Refund to You)</span></div>' +
      '<div style="font-size:11.5px;color:#94a3b8;margin-top:3px;">Seller-paid closing (' + fmt(closeCost) + ') + up to 4% concessions (' + fmt(maxConc) + ') leaves a ' + fmt(cushion) + ' buffer for prepaids/rate buydown so you owe $0 at closing.</div>';

    let banner = document.getElementById('vuClearanceBanner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'vuClearanceBanner';
      banner.style.cssText = 'margin:10px 0;padding:10px 12px;border-radius:8px;font-weight:700;font-size:13px;color:#fff;text-align:center;';
      const box = m.querySelector('.modal-box') || m.firstElementChild;
      if (box) box.insertBefore(banner, box.lastElementChild);
    }
    banner.style.background = statusBg;
    banner.innerText = statusTxt;
    m.style.display = 'flex';
  }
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
  if (btn) { const orig = btn.innerText; btn.innerText = 'Checking FCC...'; setTimeout(() => { btn.innerText = orig; }, 2200); }
  window.open('https://broadbandmap.fcc.gov/location-summary/fixed?address=' + encodeURIComponent(addr), '_blank');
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

document.addEventListener('click', function(e){
  const el = e.target.closest('button, a');
  if (!el) return;
  const txt = (el.innerText || '').trim();
  const c = el.closest('.card');
  if (txt.includes('VU Payment') && c) { e.preventDefault(); calcVU(el); }
  else if (txt.includes('Verify 1G') && c) { e.preventDefault(); verifyISP(el); }
  else if ((txt.includes('Hide') && !txt.includes('Unhide')) && c) { e.preventDefault(); hideHome(el); }
  else if (txt.includes('Unhide All')) { e.preventDefault(); unhideAll(); }
});


