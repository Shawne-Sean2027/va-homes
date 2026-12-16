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
      navigator.clipboard.writeText(addr).catch(()=>{});
    }
  }
  if (btn) {
    const orig = btn.innerText;
    btn.innerText = 'Copied! Opening...';
    setTimeout(() => { btn.innerText = orig; }, 2200);
  }
  window.open('https://www.realtor.com/', '_blank');
}
function buildRealtorDetail(title){ return 'https://www.realtor.com/'; }
function syncCopyText(txt){
  if (!txt) return;
  try {
    const ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  } catch(e) {}
}

let currentFilter = 'ALL';
const SYNC_BIN = '6b1e2c8d9ae09061bbaaee85';
const SYNC_KEY = '$2a$10$1PGjX5QqpkGaoenRtcW5huzMz8ovFXSJuGbn60NNlK4FV52BzhL/e';
const SYNC_API = 'https://api.jsonbin.io/v3/b/';
let isSyncing = false;
let lastAction = '';

function getHidden(){ try { return JSON.parse(localStorage.getItem('va_hidden_homes') || '{}'); } catch(e){ return {}; } }
function saveHidden(h){ localStorage.setItem('va_hidden_homes', JSON.stringify(h)); refreshWLUI(); }
function hideCard(btn){
  const c = btn.closest('.card');
  if (!c) return;
  const h = getHidden();
  h[c.dataset.url] = 1;
  saveHidden(h);
  pushCloudSync();
}
async function unhideAll(){
  if (!confirm('Restore all hidden homes across all devices?')) return;
  localStorage.removeItem('va_hidden_homes');
  refreshWLUI();
  if (SYNC_BIN) {
    isSyncing = true;
    try {
      const res = await fetch(SYNC_API + SYNC_BIN + '/latest', { headers: { 'X-Master-Key': SYNC_KEY, 'X-Bin-Meta': 'false' } });
      const cur = res.ok ? await res.json() : { wl: {} };
      await fetch(SYNC_API + SYNC_BIN, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Master-Key': SYNC_KEY },
        body: JSON.stringify({ wl: cur.wl || {}, hid: {} })
      });
    } catch(e) {}
    isSyncing = false;
  }
}

function getWL(){ try { return JSON.parse(localStorage.getItem(WL_KEY) || '{}'); } catch(e){ return {}; } }
function saveWL(wl){ localStorage.setItem(WL_KEY, JSON.stringify(wl)); refreshWLUI(); }
function getTierTag(){
  const p = window.location.pathname.toLowerCase();
  if (p.includes('acreage')) return '1+ Acre';
  if (p.includes('nocar')) return 'No-Car ($321k-$396k)';
  if (p.includes('ssdi')) return 'No-Car + SSDI ($396k-$617k)';
  return 'Base (Up to $321.5k)';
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

async function pullCloudSync(){
  if (!SYNC_BIN || isSyncing) return;
  try {
    const res = await fetch(SYNC_API + SYNC_BIN + '/latest', {
      headers: { 'X-Master-Key': SYNC_KEY, 'X-Bin-Meta': 'false' }
    });
    if (!res.ok) return;
    const data = await res.json();
    const remoteWL = data.wl || {};
    const remoteHid = data.hid || {};
    const localWL = getWL();
    const localHid = getHidden();
    let changed = false;
    for (const k in remoteWL) { if (!localWL[k]) { localWL[k] = remoteWL[k]; changed = true; } }
    for (const k in remoteHid) { if (!localHid[k]) { localHid[k] = remoteHid[k]; changed = true; } }
    if (changed) {
      localStorage.setItem(WL_KEY, JSON.stringify(localWL));
      localStorage.setItem('va_hidden_homes', JSON.stringify(localHid));
      refreshWLUI();
    }
  } catch(e) {}
}

async function pushCloudSync(){
  if (!SYNC_BIN) return;
  isSyncing = true;
  try {
    const res = await fetch(SYNC_API + SYNC_BIN + '/latest', {
      headers: { 'X-Master-Key': SYNC_KEY, 'X-Bin-Meta': 'false' }
    });
    const cur = res.ok ? await res.json() : { wl: {}, hid: {} };
    const mergedWL = Object.assign({}, cur.wl || {}, getWL());
    const mergedHid = Object.assign({}, cur.hid || {}, getHidden());
    const localWL = getWL();
    const localHid = getHidden();
    for (const k in mergedWL) { if (!localWL[k] && lastAction === 'unstar:' + k) delete mergedWL[k]; }
    for (const k in mergedHid) { if (!localHid[k] && lastAction === 'unhideAll') delete mergedHid[k]; }
    lastAction = '';
    await fetch(SYNC_API + SYNC_BIN, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Master-Key': SYNC_KEY },
      body: JSON.stringify({ wl: mergedWL, hid: mergedHid })
    });
  } catch(e) {}
  isSyncing = false;
}
setInterval(pullCloudSync, 30000);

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
        const zUrl = 'https://zillow.com' + slug + '_rb/';
        const rUrl = 'https://realtor.com' + slug;
        const card = document.createElement('div');
        card.className = 'card remote-wl-card';
        card.style.display = 'flex';
        card.innerHTML =
          '<div class="info"><a class="title" href="' + u + '" target="_blank">' + t + '</a>' +
          '<div class="meta"><strong>' + p + '</strong> &bull; <span style="color:#fbbf24;font-weight:600;">From: ' + tier + '</span> &bull; Saved ' + (item.saved || '') + '</div></div>' +
          '<div class="actions">' +
          '<button type="button" class="btn-star saved" onclick="unstarByUrl(\'' + u.replace(/'/g, "\\'") + '\')">&#9733; Saved</button>' +
          '<a class="btn-zillow" href="' + zUrl + '" target="_blank">Open on Zillow</a>' +
          '<a class="btn-realtor" href="' + rUrl + '" target="_blank">Open on Realtor.com</a>' +
          '</div>';
        if (tabsDiv && tabsDiv.parentNode) tabsDiv.parentNode.insertBefore(card, tabsDiv.nextSibling);
      }
    });
  }
}

function importWLFromUrl(){
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('wl');
    if (!raw) return;
    const ids = raw.split(',').filter(Boolean);
    if (!ids.length) return;
    const wl = getWL();
    let added = 0;
    document.querySelectorAll('.card').forEach(c => {
      const u = c.dataset.url || '';
      const m = u.match(/home\/(\d+)/);
      const key = m ? m[1] : u;
      if (ids.includes(key) && !wl[u]) {
        wl[u] = { title: c.dataset.title || u, price: c.dataset.price || '', saved: new Date().toLocaleDateString() };
        added++;
      }
    });
    if (added > 0) { saveWL(wl); pushCloudSync(); }
    window.history.replaceState({}, document.title, window.location.pathname);
  } catch(e) {}
}

function shareWatchlist(){
  const wl = getWL();
  const urls = Object.keys(wl);
  const items = Object.values(wl);
  if (!items.length) { alert('Tap "Save" on a few houses first to build your Watchlist!'); return; }
  const ids = urls.map(u => { const m = u.match(/home\/(\d+)/); return m ? m[1] : u; });
  const syncUrl = window.location.origin + window.location.pathname + '?wl=' + encodeURIComponent(ids.join(','));
  const text = 'Our Top VA Home Picks (' + items.length + '):\n' + items.map((x, i) => (i+1) + '. ' + x.title + ' (' + x.price + ')').join('\n') + '\n\nSync Link:\n' + syncUrl;
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); } catch(e) {}
  document.body.removeChild(ta);
  alert('Copied ' + items.length + ' Watchlist homes + Sync Link to your clipboard!');
}

function filterSt(st, btn){
  currentFilter = st;
  document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  refreshWLUI();
}

function checkSpeed(addr, url){
  const ta = document.createElement('textarea');
  ta.value = addr; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.focus(); ta.select();
  try { document.execCommand('copy'); } catch(e) {}
  document.body.removeChild(ta);
  const t = document.getElementById('copyToast');
  if (t) {
    t.innerText = 'Copied: ' + addr + ' — Click FCC search box & press Ctrl+V!';
    t.style.display = 'block';
    setTimeout(() => { t.style.display = 'none'; }, 7000);
  }
  window.open(url, '_blank');
}

function fmt(n){ return '$' + Math.round(n).toLocaleString(); }
function showVU(title, price, st){
  const r = VU_RATE / 100 / 12;
  const pi = price * (r * Math.pow(1 + r, 360)) / (Math.pow(1 + r, 360) - 1);
  const ins = st === 'TX' ? 285 : (st === 'MO' ? 235 : (st === 'TN' ? 210 : 185));
  const total = pi + ins;
  document.getElementById('mTitle').innerText = title;
  document.getElementById('mPrice').innerText = fmt(price);
  document.getElementById('mClose').innerText = fmt(price * 0.0325) + ' (Covered by Seller)';
  document.getElementById('mConc').innerText = 'Up to ' + fmt(price * 0.04) + ' extra room';
  document.getElementById('mPI').innerText = fmt(pi) + ' / mo';
  document.getElementById('mIns').innerText = fmt(ins) + ' / mo (' + st + ' avg)';
  document.getElementById('mTotal').innerText = fmt(total) + ' / mo';
  const diff = DTI_CAP - total;
  document.getElementById('mNote').innerHTML = diff >= 0
    ? '<b>Veterans United DTI Fit:</b> Leaves <b>' + fmt(diff) + '/mo</b> cushion ' + DTI_OK
    : '<b>Veterans United DTI Tip:</b> Exceeds $' + DTI_CAP + '/mo by <b>' + fmt(Math.abs(diff)) + '/mo</b> at ' + VU_RATE + '%. Use ~' + fmt(price*0.015) + ' of seller concessions for a rate buydown ' + DTI_TIP + '!';
  document.getElementById('vaModal').style.display = 'flex';
}

window.addEventListener('DOMContentLoaded', () => { importWLFromUrl(); refreshWLUI(); pullCloudSync(); });










  }
});

document.addEventListener('click', function(e){
  const a = e.target.closest('a.btn-realtor, a.lr');
  if (!a) return;
  const row = a.closest('.card, tr');
  const titleEl = row ? row.querySelector('a.title, a.addr') : null;
  const addr = (row && row.dataset && row.dataset.title) ? row.dataset.title : (titleEl ? titleEl.innerText.trim() : '');
  syncCopyText(addr);
});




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
      navigator.clipboard.writeText(addr).catch(()=>{});
    }
  }
  if (btn) {
    const orig = btn.innerText;
    btn.innerText = 'Copied! Opening...';
    setTimeout(() => { btn.innerText = orig; }, 2200);
  }
  window.open('https://www.realtor.com/', '_blank');
}
