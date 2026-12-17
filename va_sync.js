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
    else if (currentFilter === 'ACRE') c.style.display = c.dataset.acre === '1' ? 'flex' : 'none';
    else if (currentFilter === 'SLPA') c.style.display = c.dataset.slpa === '1' ? 'flex' : 'none';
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
  if (txt.includes('VU Payment')) { e.preventDefault(); calcVU(el); }
  else if (txt.includes('Verify 1G') && c) { e.preventDefault(); verifyISP(el); }
  else if ((txt.includes('Hide') && !txt.includes('Unhide')) && c) { e.preventDefault(); hideHome(el); }
  else if (txt.includes('Unhide All')) { e.preventDefault(); unhideAll(); }
}, true);



function getNearestVA(title, st){
  const t = String(title || '').toLowerCase();
  if (st === 'AZ') {
    if (t.includes('sierra vista') || t.includes('huachuca') || t.includes('benson') || t.includes('bisbee')) return { name: 'Sierra Vista VA Clinic (SAVAHCS)', dist: '~5-15 min drive (~1 hr 15 min to Tucson VAMC)' };
    if (t.includes('tucson') || t.includes('vail') || t.includes('sahuarita') || t.includes('green valley') || t.includes('marana') || t.includes('oro valley')) return { name: 'Tucson VA Medical Center (SAVAHCS) / Green Valley VA Clinic', dist: '~15-35 min drive' };
    if (t.includes('prescott') || t.includes('chino valley') || t.includes('cottonwood')) return { name: 'Bob Stump VA Medical Center (Prescott)', dist: '~10-30 min drive' };
    if (t.includes('flagstaff') || t.includes('sedona')) return { name: 'Flagstaff VA Clinic (Northern AZ VAHCS)', dist: '~10-40 min drive' };
    if (t.includes('lake havasu') || t.includes('bullhead')) return { name: 'Lake Havasu City / Kingman VA Clinic', dist: '~10-35 min drive' };
    if (t.includes('casa grande') || t.includes('maricopa')) return { name: 'Casa Grande VA Clinic / Gilbert VA Clinic', dist: '~15-35 min drive' };
    if (t.includes('mesa') || t.includes('gilbert') || t.includes('chandler') || t.includes('queen creek') || t.includes('apache junction')) return { name: 'Southeast (Gilbert) VA Clinic / Phoenix VAMC', dist: '~15-35 min drive' };
    return { name: 'Carl T. Hayden VA Medical Center (Phoenix)', dist: '~20-45 min drive' };
  }
  if (st === 'TN') {
    if (t.includes('knoxville') || t.includes('maryville') || t.includes('oak ridge')) return { name: 'Knoxville VA Outpatient Clinic (Mountain Home VAHCS)', dist: '~15-30 min drive' };
    if (t.includes('chattanooga') || t.includes('cleveland') || t.includes('hixson') || t.includes('ooltewah')) return { name: 'Chattanooga VA Clinic (TVHS)', dist: '~15-30 min drive' };
    if (t.includes('clarksville')) return { name: 'Clarksville VA Outpatient Clinic (TVHS)', dist: '~10-20 min drive' };
    if (t.includes('murfreesboro') || t.includes('smyrna') || t.includes('lavergne')) return { name: 'Alvin C. York VA Medical Center (Murfreesboro)', dist: '~10-25 min drive' };
    return { name: 'Nashville VA Medical Center (TVHS)', dist: '~20-40 min drive' };
  }
  if (st === 'TX') {
    if (t.includes('san antonio') || t.includes('new braunfels') || t.includes('seguin') || t.includes('boerne')) return { name: 'Audie L. Murphy VA Medical Center (San Antonio)', dist: '~20-40 min drive' };
    if (t.includes('austin') || t.includes('round rock') || t.includes('georgetown') || t.includes('kyle') || t.includes('buda')) return { name: 'Austin VA Outpatient Clinic (Central TX VAHCS)', dist: '~15-35 min drive' };
    if (t.includes('killeen') || t.includes('temple') || t.includes('waco')) return { name: 'Olin E. Teague VA Medical Center (Temple)', dist: '~15-35 min drive' };
    if (t.includes('fort worth') || t.includes('dallas') || t.includes('denton') || t.includes('mckinney') || t.includes('arlington')) return { name: 'Dallas VA Medical Center / Fort Worth VA Clinic', dist: '~20-45 min drive' };
    return { name: 'Nearest VA Medical Center / Outpatient Clinic (TX)', dist: '~20-45 min drive' };
  }
  if (t.includes('branson') || t.includes('springfield') || t.includes('ozark') || t.includes('nixa') || t.includes('republic')) return { name: 'Gene Taylor VA Outpatient Clinic (Springfield) / Branson VA Clinic', dist: '~10-30 min drive' };
  if (t.includes('warrensburg') || t.includes('sedalia') || t.includes('lee')) return { name: 'Warrensburg VA Clinic / Kansas City VA Medical Center', dist: '~10-45 min drive' };
  return { name: 'Nearest VA Medical Center / Outpatient Clinic', dist: '~15-40 min drive' };
}

function injectVABadges(){
  document.querySelectorAll('.card').forEach(c => {
    if (c.querySelector('.va-dist-badge')) return;
    const meta = c.querySelector('.meta');
    if (!meta) return;
    const va = getNearestVA(c.dataset.title || '', c.dataset.state || '');
    const sp = document.createElement('span');
    sp.className = 'va-dist-badge';
    sp.innerHTML = ' &bull; <strong style="color:#67e8f9;">🏥 ' + va.name + ' (' + va.dist + ')</strong>';
    meta.appendChild(sp);
  });
}
window.addEventListener('DOMContentLoaded', injectVABadges);

function injectBrandLogo(){
  if (document.getElementById('bthVaBrand')) return;
  const target = document.querySelector('h2, h1, .header');
  if (!target) return;
  const wrap = document.createElement('div');
  wrap.id = 'bthVaBrand';
  wrap.style.cssText = 'display:flex;align-items:center;gap:14px;margin-bottom:8px;';
  const img = document.createElement('img');
  img.src = 'base_to_home_va_logo.png';
  img.alt = 'Base to Home VA';
  img.style.cssText = 'height:58px;width:auto;background:#ffffff;padding:4px 8px;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.35);';
  target.parentNode.insertBefore(wrap, target);
  wrap.appendChild(img);
  wrap.appendChild(target);
}
window.addEventListener('DOMContentLoaded', injectBrandLogo);
