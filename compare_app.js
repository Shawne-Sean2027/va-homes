function getNearestVA(title, st){
  const t = String(title || '').toLowerCase();
  if (st === 'AZ') {
    if (t.includes('sierra vista') || t.includes('huachuca') || t.includes('benson') || t.includes('bisbee')) {
      return { name: 'Sierra Vista VA Clinic (SAVAHCS)', dist: '~5–15 min drive (~1 hr 15 min to Tucson VAMC)' };
    }
    if (t.includes('tucson') || t.includes('vail') || t.includes('sahuarita') || t.includes('green valley') || t.includes('marana') || t.includes('oro valley')) {
      return { name: 'Tucson VA Medical Center (SAVAHCS) / Green Valley VA Clinic', dist: '~15–35 min drive' };
    }
    if (t.includes('prescott') || t.includes('chino valley') || t.includes('cottonwood')) {
      return { name: 'Bob Stump VA Medical Center (Prescott)', dist: '~10–30 min drive' };
    }
    if (t.includes('flagstaff') || t.includes('sedona')) {
      return { name: 'Flagstaff VA Clinic (Northern AZ VAHCS)', dist: '~10–40 min drive' };
    }
    if (t.includes('lake havasu') || t.includes('bullhead')) {
      return { name: 'Lake Havasu City / Kingman VA Clinic', dist: '~10–35 min drive' };
    }
    if (t.includes('casa grande') || t.includes('maricopa')) {
      return { name: 'Casa Grande VA Clinic / Gilbert VA Clinic', dist: '~15–35 min drive' };
    }
    if (t.includes('mesa') || t.includes('gilbert') || t.includes('chandler') || t.includes('queen creek') || t.includes('apache junction')) {
      return { name: 'Southeast (Gilbert) VA Clinic / Phoenix VAMC', dist: '~15–35 min drive' };
    }
    return { name: 'Carl T. Hayden VA Medical Center (Phoenix)', dist: '~20–45 min drive' };
  }
  if (st === 'TN') {
    if (t.includes('knoxville') || t.includes('maryville') || t.includes('oak ridge')) {
      return { name: 'Knoxville VA Outpatient Clinic (Mountain Home VAHCS)', dist: '~15–30 min drive' };
    }
    if (t.includes('chattanooga') || t.includes('cleveland') || t.includes('hixson') || t.includes('ooltewah')) {
      return { name: 'Chattanooga VA Clinic (TVHS)', dist: '~15–30 min drive' };
    }
    if (t.includes('clarksville')) {
      return { name: 'Clarksville VA Outpatient Clinic (TVHS)', dist: '~10–20 min drive' };
    }
    if (t.includes('murfreesboro') || t.includes('smyrna') || t.includes('lavergne')) {
      return { name: 'Alvin C. York VA Medical Center (Murfreesboro)', dist: '~10–25 min drive' };
    }
    return { name: 'Nashville VA Medical Center (TVHS)', dist: '~20–40 min drive' };
  }
  if (st === 'TX') {
    if (t.includes('san antonio') || t.includes('new braunfels') || t.includes('seguin') || t.includes('boerne')) {
      return { name: 'Audie L. Murphy VA Medical Center (San Antonio)', dist: '~20–40 min drive' };
    }
    if (t.includes('austin') || t.includes('round rock') || t.includes('georgetown') || t.includes('kyle') || t.includes('buda')) {
      return { name: 'Austin VA Outpatient Clinic (Central TX VAHCS)', dist: '~15–35 min drive' };
    }
    if (t.includes('killeen') || t.includes('temple') || t.includes('waco')) {
      return { name: 'Olin E. Teague VA Medical Center (Temple)', dist: '~15–35 min drive' };
    }
    if (t.includes('fort worth') || t.includes('dallas') || t.includes('denton') || t.includes('mckinney') || t.includes('arlington')) {
      return { name: 'Dallas VA Medical Center / Fort Worth VA Clinic', dist: '~20–45 min drive' };
    }
    return { name: 'Nearest VA Medical Center / Outpatient Clinic (TX)', dist: '~20–45 min drive' };
  }
  if (t.includes('branson') || t.includes('springfield') || t.includes('ozark') || t.includes('nixa') || t.includes('republic')) {
    return { name: 'Gene Taylor VA Outpatient Clinic (Springfield) / Branson VA Clinic', dist: '~10–30 min drive' };
  }
  if (t.includes('warrensburg') || t.includes('sedalia') || t.includes('lee')) {
    return { name: 'Warrensburg VA Clinic / Kansas City VA Medical Center', dist: '~10–45 min drive' };
  }
  return { name: 'Nearest VA Medical Center / Outpatient Clinic', dist: '~15–40 min drive' };
}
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

const SYNC_BIN = '6b1e2c8d9ae09061bbaaee85';
const SYNC_KEY = '$2a$10$1PGjX5QqpkGaoenRtcW5huzMz8ovFXSJuGbn60NNlK4FV52BzhL/e';
const SYNC_API = 'https://api.jsonbin.io/v3/b/';
const RATE = 6.875;
let waitOnly = false;
let cachedRows = [];
let waitMap = {};
let genMap = {};
function getLocalGen(){ try { return JSON.parse(localStorage.getItem('va_has_gen') || '{}'); } catch(e){ return {}; } }
function saveLocalGen(m){ localStorage.setItem('va_has_gen', JSON.stringify(m)); }
function toggleGen(url){
  if (genMap[url]) delete genMap[url]; else genMap[url] = 1;
  saveLocalGen(genMap);
  cachedRows.forEach(r => {
    r.hasGen = !!genMap[r.url] || r.autoGen;
    r.effPpsf = r.hasGen ? (r.ppsf * 0.85) : r.ppsf;
  });
  sortRows();
  renderTable();
}

function fmt(n){ return '$' + Math.round(n).toLocaleString(); }
function getLocalWait(){ try { return JSON.parse(localStorage.getItem('va_worth_wait') || '{}'); } catch(e){ return {}; } }
function saveLocalWait(m){ localStorage.setItem('va_worth_wait', JSON.stringify(m)); }

function toggleWaitFilter(){
  waitOnly = !waitOnly;
  const btn = document.getElementById('waitTabBtn');
  if (btn) btn.classList.toggle('active', waitOnly);
  renderTable();
}

async function toggleWorthWait(url){
  if (waitMap[url]) delete waitMap[url]; else waitMap[url] = 1;
  saveLocalWait(waitMap); renderTable();
  try {
    const res = await fetch(SYNC_API + SYNC_BIN + '/latest', { headers: { 'X-Master-Key': SYNC_KEY, 'X-Bin-Meta': 'false' } });
    const cur = res.ok ? await res.json() : { wl: {}, hid: {}, wait: {} };
    await fetch(SYNC_API + SYNC_BIN, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Master-Key': SYNC_KEY },
      body: JSON.stringify({ wl: cur.wl || {}, hid: cur.hid || {}, wait: waitMap })
    });
  } catch(e) {}
}

function detectState(title, url){
  const m = (url || '').match(/redfin\.com\/([A-Z]{2})\//);
  if (m) return m[1];
  if (title.includes(', TX ')) return 'TX';
  if (title.includes(', MO ')) return 'MO';
  if (title.includes(', TN ')) return 'TN';
  return 'AZ';
}

function calcMonthly(price, st){
  const r = RATE / 100 / 12;
  const pi = price * (r * Math.pow(1 + r, 360)) / (Math.pow(1 + r, 360) - 1);
  const ins = st === 'TX' ? 285 : (st === 'MO' ? 235 : (st === 'TN' ? 210 : 185));
  return { pi: pi, ins: ins, total: pi + ins };
}

let sortByValue = true;
function toggleSortMode(){
  sortByValue = !sortByValue;
  const b = document.getElementById('sortModeBtn');
  if (b) b.innerText = sortByValue ? 'Sort: Best Value ($/SqFt)' : 'Sort: Lowest Monthly Cost';
  sortRows();
  renderTable();
}
function sortRows(){
  if (sortByValue) {
    cachedRows.sort((a, b) => a.effPpsf - b.effPpsf || a.total - b.total);
  } else {
    cachedRows.sort((a, b) => a.total - b.total);
  }
}
async function loadComparison(){
  let wl = {}, remoteWait = {}, specsMap = {};
  try {
    const res = await fetch(SYNC_API + SYNC_BIN + '/latest', { headers: { 'X-Master-Key': SYNC_KEY, 'X-Bin-Meta': 'false' } });
    if (res.ok) { const d = await res.json(); wl = d.wl || {}; remoteWait = d.wait || {}; }
  } catch(e) {}
  try {
    const sRes = await fetch('specs_lookup.json?t=' + Date.now());
    if (sRes.ok) specsMap = await sRes.json();
  } catch(e) {}
  ['va_watchlist', 'va_watchlist_1acre', 'va_watchlist_nocar', 'va_watchlist_ssdi'].forEach(k => {
    try { Object.assign(wl, JSON.parse(localStorage.getItem(k) || '{}')); } catch(e) {}
  });
  waitMap = Object.assign({}, getLocalWait(), remoteWait);
  saveLocalWait(waitMap);
  genMap = getLocalGen();
  cachedRows = Object.entries(wl).map(([url, info]) => {
    const price = parseInt(String(info.price || '0').replace(/[^0-9]/g, ''), 10) || 0;
    const st = detectState(info.title || '', url);
    const entry = specsMap[url];
    const sp = typeof entry === 'string' ? entry : ((entry && entry.specs) || '');
    const autoGen = !!(entry && entry.gen) || /generac|generator|standby/i.test(sp + ' ' + (info.title || ''));
    const hasGen = autoGen || !!genMap[url];
    const mSq = sp.match(/\|\s*([0-9,]+)\s*sqft/i);
    const sqft = mSq ? parseInt(mSq[1].replace(/,/g, ''), 10) : 0;
    const ppsf = sqft > 0 ? (price / sqft) : 9999;
    const effPpsf = hasGen ? (ppsf * 0.85) : ppsf;
    return { url, title: info.title || url, price, st, sqft, ppsf, effPpsf, autoGen, hasGen, specs: sp, ...calcMonthly(price, st) };
  }).filter(x => x.price > 0 && x.total <= 4035);
  sortRows();
  renderTable();
}

function renderTable(){
  const rows = waitOnly ? cachedRows.filter(r => r.total > 2217 || !!waitMap[r.url]) : cachedRows;
  const waitCount = cachedRows.filter(r => r.total > 2217 || !!waitMap[r.url]).length;
  const wBtn = document.getElementById('waitTabBtn');
  if (wBtn) wBtn.innerHTML = '&#9203; Worth the Wait Only (' + waitCount + ')';
  const tbody = document.getElementById('cmpBody');
  const sumDiv = document.getElementById('summaryCards');
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:#94a3b8;">No matching starred houses found!</td></tr>';
    sumDiv.innerHTML = ''; return;
  }
  const best = rows[0];
  const avgMo = rows.reduce((acc, r) => acc + r.total, 0) / rows.length;
  const s1Count = rows.filter(r => r.total <= 2217).length;
  const s2Count = rows.filter(r => r.total <= 2692).length;
  sumDiv.innerHTML =
    '<div class="stat"><div class="stat-lbl">Starred Homes Shown</div><div class="stat-val">' + rows.length + ' Homes</div></div>' +
    '<div class="stat"><div class="stat-lbl">Lowest Monthly Payment</div><div class="stat-val">' + fmt(best.total) + '/mo</div></div>' +
    '<div class="stat"><div class="stat-lbl">Average Monthly Payment</div><div class="stat-val">' + fmt(avgMo) + '/mo</div></div>' +
    '<div class="stat"><div class="stat-lbl">Ready Now ( Car)</div><div class="stat-val">' + s1Count + ' of ' + rows.length + ' (' + s2Count + ' w/o Car)</div></div>';
  tbody.innerHTML = rows.map((r, idx) => {
    let badge = '<span class="pill p4">Needs Rate Buydown</span>';
    if (r.total <= 2217) badge = '<span class="pill p1">Ready Now (w/ Car Loan)</span>';
    else if (r.total <= 2692) badge = '<span class="pill p2">Ready w/o Car Loan</span>';
    else if (r.total <= 4035) badge = '<span class="pill p3">Ready w/o Car + SSDI</span>';
    const slug = r.title.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '');
    const zUrl = 'https://www.zillow.com/homes/' + slug + '_rb/';
    const isWait = !!waitMap[r.url];
    const safeUrl = r.url.replace(/'/g, "\\'");
    const va = getNearestVA(r.title, r.st);
    const vaMapUrl = 'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent(r.title) + '&destination=' + encodeURIComponent(va.name);
    const genBadge = r.hasGen ? '<br><span style="display:inline-block;margin-top:4px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:#064e3b;color:#6ee7b7;border:1px solid #10b981;">&#9889; Whole-Home Generator (+15% Value Boost)</span>' : '';
    const vaLine = '<br><span style="display:inline-block;margin-top:4px;font-size:12px;color:#93c5fd;">&#127973; <strong>Nearest VA:</strong> ' + va.name + ' &bull; <span style="color:#cbd5e1;">' + va.dist + '</span></span>';
    const sqftLine = r.sqft > 0 ? '$' + Math.round(r.ppsf) + '/sqft (' + r.sqft.toLocaleString() + ' sqft)' : 'SqFt n/a';
    const btns =
      '<button type="button" class="w-btn' + (isWait ? ' saved' : '') + '" onclick="toggleWorthWait(\'' + safeUrl + '\')">' + (isWait ? '&#9203; Worth Wait' : '+ Worth Wait') + '</button>' +
      '<button type="button" class="u-btn" style="' + (r.hasGen ? 'background:#065f46;color:#6ee7b7;border-color:#10b981;' : '') + '" onclick="toggleGen(\'' + safeUrl + '\')">' + (r.hasGen ? '&#9889; Has Generator' : '+ Generator') + '</button>' +
      '<button type="button" class="o-btn" onclick="openOfferDraft(\'' + safeUrl + '\')">&#128221; Draft Offer</button>' +
      '<button type="button" class="m-btn" onclick="openMoveQuote(\'' + safeUrl + '\')">&#128666; Moving Quote</button>' +
      '<button type="button" class="u-btn" onclick="openUtilities(\'' + safeUrl + '\')">&#9889; Utilities</button>' +
      (r.st === 'AZ' ? '<button type="button" class="f-btn" onclick="openFlightCheck(\'' + safeUrl + '\')">&#9992;&#65039; Flights (MEM)</button>' : '') +
      '<a style="background:#1d4ed8;" href="' + vaMapUrl + '" target="_blank">&#127973; VA Route</a>' +
      '<a class="lz" href="' + zUrl + '" target="_blank">Zillow</a>' +
      '<button type="button" class="lr" style="border:none;cursor:pointer;padding:5px 9px;border-radius:5px;font-size:12px;font-weight:600;color:#fff;" onclick="copyAndOpenRealtor(this)">Realtor</button>';
    return '<tr><td><strong>#' + (idx + 1) + '</strong></td><td><a class="addr" href="' + r.url + '" target="_blank">' + r.title + '</a>' + genBadge + vaLine + '</td><td><strong>' + fmt(r.price) + '</strong><br><span style="font-size:12px;color:#4ade80;font-weight:600;">' + sqftLine + '</span></td><td><strong>' + fmt(r.total) + '/mo</strong><br><span style="font-size:12px;color:#94a3b8;">P&amp;I ' + fmt(r.pi) + ' + Ins ' + fmt(r.ins) + ' (' + r.st + ')</span></td><td><strong>Start Escrow (1%): ' + fmt(r.price * 0.01) + '</strong><br><span style="font-size:12px;color:#4ade80;font-weight:600;">At Closing:  Due (+' + fmt(r.price * 0.01) + ' Refund)</span><br><span style="font-size:11px;color:#94a3b8;">Seller Credit: ' + fmt(r.price * 0.0325) + ' (4% max: ' + fmt(r.price * 0.04) + ')</span></td><td>' + badge + '</td><td class="links">' + btns + '</td></tr>';
  }).join('');
}
document.getElementById('vuDraft').value = 'Hi [Veterans United Loan Officer],\n\nPlease issue an updated Pre-Approval Letter and Loan Estimate for:\nProperty: ' + r.title + '\nPrice: ' + fmt(r.price) + ' | VA 30-Yr Fixed ($0 Down)\nStatus: 100% P&T Disabled Veteran ($0 VA Funding Fee & $0 ' + r.st + ' Property Tax)\nConcessions: Seller-paid closing costs (est. ' + closeEst + ') + up to ' + concMax + ' (4% VA max).\n\nThank you,\nSean';
  document.getElementById('offerModal').style.display = 'flex';
}
window.addEventListener('DOMContentLoaded', loadComparison);
