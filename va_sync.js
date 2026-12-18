const fbEnc = u => btoa(unescape(encodeURIComponent(u))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const fbDec = k => { try { return decodeURIComponent(escape(atob(k.replace(/-/g,'+').replace(/_/g,'/')))); } catch(e){ return k; } };
const mapKeys = (obj, fn) => { const out={}; Object.keys(obj||{}).forEach(k=>{ out[fn(k)]=obj[k]; }); return out; };
(function(){
  if(location.hash.startsWith('#sync=')){
    try{
      const d = JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(6)))));
      localStorage.setItem('va_watchlist', JSON.stringify(Object.assign({}, getWL(), d.wl||{})));
      localStorage.setItem('va_hidden', JSON.stringify(Object.assign({}, getHidden(), d.hid||{})));
      history.replaceState(null,'',location.pathname+location.search); window.addEventListener('DOMContentLoaded', () => { refreshWLUI(); });
    }catch(e){}
  }
})();
const SYNC_BIN = '';
const SYNC_KEY = '$2a$10$1PGjX5QqpkGaoenRtcW5huzMz8ovFXSJuGbn60NNlK4FV52BzhL/e';
const SYNC_API = 'https://base-to-home-sync-default-rtdb.firebaseio.com/va_sync.json';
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
    } catch(e) { window._syncTag = ' !' + (e.message||'err'); refreshWLUI(); }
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
  saveWL(wl); pushCloudSync();
  pushCloudSync();
}

function unstarByUrl(url){
  const wl = getWL();
  delete wl[url];
  lastAction = 'unstar:' + url;
  saveWL(wl); pushCloudSync();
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
    else if (currentFilter === 'ACRE') c.style.display = c.dataset.acre === '1' ? 'flex' : 'none';
    else if (currentFilter === 'SLPA') c.style.display = c.dataset.slpa === '1' ? 'flex' : 'none';
    else if (currentFilter === 'STORY1') c.style.display = c.dataset.story1 === '1' ? 'flex' : 'none';
    else if (currentFilter === 'ADA') c.style.display = c.dataset.ada === '1' ? 'flex' : 'none';
    else if (currentFilter === 'RV') c.style.display = c.dataset.rv === '1' ? 'flex' : 'none';
    else if (currentFilter === 'SOLAR') c.style.display = c.dataset.solar === '1' ? 'flex' : 'none';
    else if (currentFilter === 'POOL') c.style.display = c.dataset.pool === '1' ? 'flex' : 'none';
    else if (currentFilter === 'CREDIT') c.style.display = c.dataset.credit === '1' ? 'flex' : 'none';
    else if (currentFilter === 'CASITA') c.style.display = c.dataset.casita === '1' ? 'flex' : 'none';
    else if (currentFilter === 'SHOP') c.style.display = c.dataset.shop === '1' ? 'flex' : 'none';
    else if (currentFilter === 'BSMT') c.style.display = c.dataset.bsmt === '1' ? 'flex' : 'none';
    else if (currentFilter === 'CASITA') c.style.display = c.dataset.casita === '1' ? 'flex' : 'none';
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
        card.dataset.title = t; card.dataset.price = p; card.dataset.price = p;
        card.style.display = 'flex';
        card.innerHTML =
          '<div class="info"><a class="title" href="' + u + '" target="_blank">' + t + '</a>' +
          '<div class="meta"><strong>' + p + '</strong> &bull; <span style="color:#fbbf24;font-weight:600;">From: ' + tier + '</span> &bull; Saved ' + (item.saved || '') + '</div></div>' +
          '<div class="actions">' +
          '<button type="button" class="btn-star saved" onclick="unstarByUrl(\'' + u.replace(/'/g, "\\'") + '\')">&#9733; Saved</button>' +
          '<a class="btn-zillow" href="' + zUrl + '" target="_blank">Open on Zillow</a>' +
          '<button type="button" class="btn-va" onclick="calcVU(this)">VU Payment</button>' +
          '</div>';
        if (tabsDiv && tabsDiv.parentNode) tabsDiv.parentNode.insertBefore(card, tabsDiv.nextSibling);
      }
    });
  }
}

async function pullCloudSync(){
  try {
    const res = await fetch(SYNC_API);
    if (!res.ok) { window._syncTag = ' (' + res.status + ')'; refreshWLUI(); return; }
    const data = (await res.json()) || {};
    const rWL = mapKeys(data.wl, fbDec);
    const rHid = mapKeys(data.hid, fbDec);
    const lWL = getWL();
    if (lastAction.startsWith('unstar:')) { delete rWL[lastAction.slice(7)]; lastAction = ''; }
    const mergedWL = Object.assign({}, rWL, lWL);
    const mergedHid = Object.assign({}, rHid, getHidden());
    window._syncTag = ' ✓[' + Object.keys(mergedWL).length + ']'; localStorage.setItem('va_watchlist', JSON.stringify(mergedWL));
    localStorage.setItem('va_hidden', JSON.stringify(mergedHid));
    refreshWLUI();
    if (Object.keys(mergedWL).length > Object.keys(rWL).length || Object.keys(mergedHid).length > Object.keys(rHid).length) {
      pushCloudSync();
    }
  } catch(e) { window._syncTag = ' !' + (e.message||'err'); refreshWLUI(); }
}

async function pushCloudSync(){
  try {
    const res = await fetch(SYNC_API);
    const cur = (res.ok ? await res.json() : null) || { wl: {}, hid: {}, wait: {} };
    const rWL = mapKeys(cur.wl, fbDec);
    if (lastAction.startsWith('unstar:')) { delete rWL[lastAction.slice(7)]; lastAction = ''; }
    const mergedWL = Object.assign({}, rWL, getWL());
    const mergedHid = Object.assign({}, mapKeys(cur.hid, fbDec), getHidden());
    await fetch(SYNC_API, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wl: mapKeys(mergedWL, fbEnc), hid: mapKeys(mergedHid, fbEnc), wait: cur.wait || {} })
    });
  } catch(e) { window._syncTag = ' !' + (e.message||'err'); refreshWLUI(); }
}

refreshWLUI(); pullCloudSync(); setInterval(pullCloudSync, 15000);
function calcVU(btn){
  const c = btn ? btn.closest('.card') : document.querySelector('.card');
  if (!c) return;
  const addr = c.dataset.title || 'Selected Property';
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
  const fmtDiff = (cap) => {
    const diff = cap - total;
    return diff >= 0
      ? '<span style="color:#4ade80;font-weight:700;">+' + fmt(diff) + '/mo Clear (Under 50% Cap)</span>'
      : '<span style="color:#f87171;font-weight:700;">-' + fmt(Math.abs(diff)) + '/mo Short (Over 50% Cap)</span>';
  };

  let statusTxt = '❌ OVER 50% VU DTI CAP ($4,035/mo) — Does Not Qualify';
  let statusBg = '#7f1d1d';
  if (total <= 2217) { statusTxt = '✅ CLEARS 50% VU DTI NOW (+' + fmt(2217 - total) + '/mo Cushion w/ Car Loan)'; statusBg = '#065f46'; }
  else if (total <= 2692) { statusTxt = '🟡 CLEARS 50% VU DTI W/O CAR (+' + fmt(2692 - total) + '/mo Cushion)'; statusBg = '#78350f'; }
  else if (total <= 4035) { statusTxt = '🔵 CLEARS 50% VU DTI W/O CAR + SSDI (+' + fmt(4035 - total) + '/mo Cushion)'; statusBg = '#1e3a8a'; }

  let box = document.getElementById('vaCleanVuModal');
  if (!box) {
    box = document.createElement('div');
    box.id = 'vaCleanVuModal';
    box.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;';
    document.body.appendChild(box);
  }
  box.style.display = 'flex';
  box.innerHTML =
    '<div style="background:#1e293b;border:1px solid #475569;border-radius:12px;max-width:500px;width:100%;padding:20px;color:#f8fafc;font-family:system-ui,sans-serif;box-shadow:0 20px 40px rgba(0,0,0,0.6);">' +
    '<h3 style="margin:0 0 4px 0;font-size:18px;color:#fff;">Veterans United 50% DTI &amp; Zero-Down Check</h3>' +
    '<div style="font-size:13px;color:#93c5fd;margin-bottom:10px;">' + addr + '</div>' +
    '<div style="background:' + statusBg + ';padding:10px;border-radius:8px;font-weight:700;font-size:13px;text-align:center;margin-bottom:10px;">' + statusTxt + '</div>' +
    '<div style="background:#0f172a;border:1px solid #334155;border-radius:8px;padding:10px 12px;margin-bottom:10px;font-size:13px;line-height:1.65;">' +
    '<div style="font-weight:700;color:#93c5fd;margin-bottom:4px;font-size:12px;text-transform:uppercase;">50% VU Back-End DTI Clearance Breakdown</div>' +
    '<div>1. Now w/ $475 Car ($2,217 Cap): <span style="float:right;">' + fmtDiff(2217) + '</span></div>' +
    '<div>2. Car Paid Off ($2,692 Cap): <span style="float:right;">' + fmtDiff(2692) + '</span></div>' +
    '<div>3. No Car + SSDI ($4,035 Cap): <span style="float:right;">' + fmtDiff(4035) + '</span></div>' +
    '</div>' +
    '<div style="font-size:13.5px;line-height:1.65;border-top:1px solid #334155;padding-top:8px;">' +
    '<div>Purchase Price ($0 Down): <strong style="float:right;">' + fmt(price) + '</strong></div>' +
    '<div>VA Funding Fee / 100% Vet Tax / HOA: <strong style="float:right;color:#4ade80;">$0 / mo</strong></div>' +
    '<div>P&amp;I (6.875%) + ' + st + ' Ins (' + fmt(ins) + '): <strong style="float:right;color:#38bdf8;">' + fmt(total) + ' / mo</strong></div>' +
    '</div>' +
    '<div style="background:#0f172a;border:1px solid #334155;border-radius:8px;padding:10px 12px;margin-top:10px;font-size:13px;line-height:1.55;">' +
    '<div><strong>Upfront Escrow (1% Earnest):</strong> <span style="color:#fbbf24;font-weight:700;float:right;">' + fmt(escrowStart) + '</span></div>' +
    '<div><strong>At Closing (w/ Concessions):</strong> <span style="color:#4ade80;font-weight:700;float:right;">$0 Due (+' + fmt(escrowStart) + ' Refund)</span></div>' +
    '<div style="font-size:11.5px;color:#94a3b8;margin-top:5px;">Est. Closing (' + fmt(closeCost) + ') + 4% Concessions (' + fmt(maxConc) + ') = <strong>' + fmt(cushion) + '</strong> prepaid/buydown cushion.</div>' +
    '</div>' +
    '<button type="button" onclick="document.getElementById(\'vaCleanVuModal\').style.display=\'none\'" style="margin-top:12px;width:100%;padding:10px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-weight:700;font-size:14px;cursor:pointer;">Close</button>' +
    '</div>';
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
    } catch(e) { window._syncTag = ' !' + (e.message||'err'); refreshWLUI(); }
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
    const res = await fetch(SYNC_API);
    const cur = (res.ok ? await res.json() : null) || { wl: {}, wait: {} };
    await fetch(SYNC_API, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wl: cur.wl || {}, hid: {}, wait: cur.wait || {} })
    });
  } catch(e) { window._syncTag = ' !' + (e.message||'err'); refreshWLUI(); }
}

document.addEventListener('click', function(e){
  const el = e.target.closest('button, a');
  if (!el) return;
  const txt = (el.innerText || '').trim();
  const c = el.closest('.card');
  if (txt.includes('VU Payment')) { e.preventDefault(); calcVU(el); }
  else if (txt.includes('Verify 1G') && c) { e.preventDefault(); verifyISP(el); }
  else if ((txt.includes('Hide') && !txt.includes('Unhide')) && c) { e.preventDefault(); hideHome(el); }
  else if (txt.includes('Unhide All')) { e.preventDefault(); unhideAll(); }
}, true);

const HB_KEY = 'bth_homebase_dest';
const HB_DEFAULT = '19118 Midland Dr, Shawnee, KS 66218';
function getHomeBaseDest(){ return localStorage.getItem(HB_KEY) || HB_DEFAULT; }
function setHomeBaseDest(val){
  const v = (val || '').trim() || HB_DEFAULT;
  localStorage.setItem(HB_KEY, v);
  updateHomeBaseLinks();
}
function updateHomeBaseLinks(){
  const dest = getHomeBaseDest();
  const inp = document.getElementById('hbDestInput');
  if (inp && inp.value !== dest) inp.value = dest;
  const isDefault = dest.toLowerCase().includes('19118 midland');
  document.querySelectorAll('.hb-trip-badge').forEach(a => {
    const c = a.closest('.card');
    const orig = c ? (c.dataset.title || '') : '';
    const baseTime = a.dataset.basetime || '';
    a.href = 'https://google.com' + encodeURIComponent(orig) + '&destination=' + encodeURIComponent(dest);
    a.title = 'Open HomeBase Trip route to ' + dest;
    a.innerHTML = isDefault ? ('&#128663; HomeBase Trip: ' + baseTime) : ('&#128663; HomeBase Trip &rarr; ' + dest.split(',')[0]);
  });
}
function initHomeBaseBar(){
  const tabs = document.querySelector('.tabs');
  if (!tabs || document.getElementById('hbTripBar')) return;
  const bar = document.createElement('div');
  bar.id = 'hbTripBar';
  bar.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:#1e293b;border:1px solid #22c55e;border-radius:8px;padding:8px 12px;margin-bottom:12px;';
  bar.innerHTML = '<strong style="color:#86efac;font-size:13px;">&#128663; HomeBase Trip Destination:</strong>' +
    '<input id="hbDestInput" type="text" style="flex:1;min-width:230px;padding:6px 10px;border-radius:6px;border:1px solid #475569;background:#0f172a;color:#f8fafc;font-size:13px;" value="' + getHomeBaseDest().replace(/"/g,'&quot;') + '">' +
    '<button type="button" onclick="setHomeBaseDest(document.getElementById(\'hbDestInput\').value)" style="background:#15803d;color:#fff;border:none;padding:6px 12px;border-radius:6px;font-weight:700;font-size:12.5px;cursor:pointer;">Update Trip</button>' +
    '<button type="button" onclick="setHomeBaseDest(HB_DEFAULT)" style="background:#334155;color:#cbd5e1;border:none;padding:6px 10px;border-radius:6px;font-weight:600;font-size:12.5px;cursor:pointer;">Reset (Shawnee, KS)</button>';
  tabs.parentNode.insertBefore(bar, tabs);
  updateHomeBaseLinks();
}
window.addEventListener('DOMContentLoaded', initHomeBaseBar);
async function forceSyncAllDevices(btn){
  if (btn) btn.innerText = 'Syncing...';
  await pullCloudSync();
  await pushCloudSync();
  await pullCloudSync();
  try{const enc=btoa(unescape(encodeURIComponent(JSON.stringify({wl:getWL(),hid:getHidden()}))));navigator.clipboard.writeText(location.origin+location.pathname+'#sync='+enc);}catch(e){} if (btn) { btn.innerText = 'Synced + Link Copied ✓'; setTimeout(() => { btn.innerText = '🔄 Sync Devices'; }, 2500); }
}
window.addEventListener('DOMContentLoaded', () => {
  const wlTab = document.getElementById('wlTab');
  if (wlTab && !document.getElementById('btnForceSync')) {
    const b = document.createElement('button');
    b.id = 'btnForceSync'; b.type = 'button'; b.className = 'tab';
    b.style.cssText = 'background:#1e3a8a;color:#93c5fd;border-color:#3b82f6;';
    b.innerText = '🔄 Sync Devices';
    b.onclick = () => forceSyncAllDevices(b);
    wlTab.parentNode.insertBefore(b, wlTab.nextSibling);
  }
});
setInterval(() => {
  const t = document.getElementById('wlTab');
  if (t && window._syncTag && !t.innerHTML.includes(window._syncTag)) {
    t.innerHTML = t.innerHTML.replace(/\)\s*$/, ')' + window._syncTag);
  }
}, 500);