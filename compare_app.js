function copyAndOpenRealtor(btn){
  const row = btn ? btn.closest('tr') : null;
  const titleEl = row ? row.querySelector('a.addr') : null;
  const addr = titleEl ? titleEl.innerText.trim() : '';
  if (addr) {
    try {
      const ta = document.createElement('textarea');
      ta.value = addr; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, 99999);
      document.execCommand('copy'); document.body.removeChild(ta);
    } catch(e) {}
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(addr).catch(() => {});
  }
  if (btn) { const orig = btn.innerText; btn.innerText = 'Copied!'; setTimeout(() => { btn.innerText = orig; }, 2000); }
  window.open('https://www.realtor.com/', '_blank');
}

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
    let badge = '<span class="pill p4">Over $4,035/mo Cap</span>';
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
    return '<tr><td><strong>#' + (idx + 1) + '</strong></td><td><a class="addr" href="' + r.url + '" target="_blank">' + r.title + '</a>' + genBadge + vaLine + '</td><td><strong>' + fmt(r.price) + '</strong><br><span style="font-size:12px;color:#4ade80;font-weight:600;">' + sqftLine + '</span></td><td><strong>' + fmt(r.total) + '/mo</strong><br><span style="font-size:12px;color:#94a3b8;">P&amp;I ' + fmt(r.pi) + ' + Ins ' + fmt(r.ins) + ' (' + r.st + ')</span></td><td><strong>Start Escrow (1%): ' + fmt(r.price * 0.01) + '</strong><br><span style="font-size:12px;color:#4ade80;font-weight:600;">At Closing: $0 Due (+' + fmt(r.price * 0.01) + ' Refund)</span><br><span style="font-size:11px;color:#94a3b8;">Seller Credit: ' + fmt(r.price * 0.0325) + ' (4% max: ' + fmt(r.price * 0.04) + ')</span></td><td>' + badge + '</td><td class="links">' + btns + '</td></tr>';
  }).join('');
}

function copyBox(id, btn){
  const el = document.getElementById(id); if (!el) return; el.select();
  try { document.execCommand('copy'); } catch(e) {}
  const orig = btn.innerText; btn.innerText = 'Copied!';
  setTimeout(() => { btn.innerText = orig; }, 2000);
}
function openUtilities(url){
  const r = cachedRows.find(x => x.url === url); if (!r) return;
  const t = r.title.toLowerCase();
  let u = { elec: 'Local Electric Co-op / Utility', gas: 'Local Natural Gas / Propane', water: 'Municipal Water / Sewer / Trash', isp: 'Local 1G+ Fiber / Cable' };
  if (r.st === 'AZ') {
    if (t.includes('sierra vista') || t.includes('huachuca') || t.includes('benson')) u = { elec: 'SSVEC Electric Co-op (520-515-3462)', gas: 'Southwest Gas (877-860-6020)', water: 'City of Sierra Vista / Liberty Water (520-458-5775)', isp: 'Cox Gigablast (1G+) or T-Mobile 5G' };
    else if (t.includes('tucson') || t.includes('vail') || t.includes('sahuarita') || t.includes('green valley') || t.includes('marana') || t.includes('oro valley')) u = { elec: 'Tucson Electric Power (520-623-7711)', gas: 'Southwest Gas (877-860-6020)', water: 'Tucson Water (520-791-3242) / Town Water', isp: 'Cox Gigablast (1G-2G), Quantum Fiber, or Xfinity' };
    else if (t.includes('prescott') || t.includes('chino valley') || t.includes('flagstaff') || t.includes('sedona')) u = { elec: 'APS Electric (800-253-9405)', gas: 'UniSource Energy (877-837-4968)', water: 'City of Prescott (928-777-1291) / Flagstaff Water', isp: 'Sparklight (1G+), Optimum, or Quantum Fiber' };
    else u = { elec: 'SRP (602-236-8888) or APS (800-253-9405)', gas: 'Southwest Gas (877-860-6020) or All-Electric', water: 'Municipal City Water/Sewer/Trash', isp: 'Cox Gigablast (1G-2G), Quantum Fiber, or Google Fiber' };
  } else if (r.st === 'TN') {
    if (t.includes('knoxville') || t.includes('maryville') || t.includes('oak ridge')) u = { elec: 'KUB Electric (865-524-2911) or LCUB', gas: 'KUB Natural Gas (865-524-2911)', water: 'KUB Water or West Knox Utility', isp: 'KUB Fiber (1G-10G), AT&T Fiber, or Xfinity' };
    else if (t.includes('chattanooga') || t.includes('cleveland') || t.includes('hixson') || t.includes('ooltewah')) u = { elec: 'EPB Energy (423-648-1372) or Cleveland Utilities', gas: 'Chattanooga Gas (866-643-4168)', water: 'TN American Water (866-736-6420)', isp: 'EPB Fiber (1G-25G) or AT&T Fiber' };
    else if (t.includes('clarksville')) u = { elec: 'CDE Lightband (931-648-8151) or CEMC', gas: 'Clarksville Gas & Water (931-645-7400)', water: 'Clarksville Gas & Water (931-645-7400)', isp: 'CDE Lightband Fiber (1G+) or AT&T Fiber' };
    else u = { elec: 'Nashville Electric (615-736-6900) or MTEMC', gas: 'Piedmont Natural Gas (800-752-7504)', water: 'Metro Water (615-862-4600) or City Water', isp: 'AT&T Fiber (1G-5G), Google Fiber, or Xfinity' };
  } else if (r.st === 'TX') { u = { elec: 'Deregulated Electric - PowerToChoose.org', gas: 'Atmos Energy (888-286-6700) or CenterPoint', water: 'Municipal City Water/Sewer/Trash', isp: 'AT&T Fiber, Frontier Fiber, Google Fiber, or Spectrum' }; }
  else { u = { elec: 'City Utilities of Springfield (417-863-9000) or Evergy', gas: 'Spire Missouri (800-582-1234)', water: 'Municipal City Water/Sewer/Trash', isp: 'Quantum/Brightspeed Fiber (1G+) or Mediacom Xtream' }; }
  const qSearch = 'https://google.com' + encodeURIComponent(r.title + ' electric water utility providers');
  const fccUrl = 'https://fcc.gov' + encodeURIComponent(r.title);
  document.getElementById('utTitle').innerText = 'Utilities & 1G+ Internet: ' + r.title;
  document.getElementById('utSub').innerText = 'Schedule service start dates 5-7 business days before closing.';
  document.getElementById('utGrid').innerHTML = '<div class="util-card"><strong>&#9889; Electric</strong>' + u.elec + '</div><div class="util-card"><strong>&#128293; Gas / Propane</strong>' + u.gas + '</div><div class="util-card"><strong>&#128167; Water / Trash</strong>' + u.water + '</div><div class="util-card"><strong>&#127760; 1G+ Internet</strong>' + u.isp + '</div>';
  document.getElementById('utilDraft').value = ['Hi [Agent Name],', '', 'Could you ask the listing agent for the seller\'s current utility provider names (Electric, Gas/Propane, Water/Sewer, Trash, and Fiber/Cable ISP) for ' + r.title + ' so we can schedule service transfers for closing day?', '', 'Thanks,', 'Sean'].join('\n');
  document.getElementById('utLinks').innerHTML = '<a href="' + fccUrl + '" target="_blank" style="background:#15803d;color:#fff;border-color:#16a34a;">Verify Exact 1G+ Speed on FCC Map</a><a href="' + qSearch + '" target="_blank">Search Local City Utilities</a>' + (r.st === 'TX' ? '<a href="https://powertochoose.org" target="_blank">Compare TX Electric Rates</a>' : '');
  document.getElementById('utilModal').style.display = 'flex';
}
function openFlightCheck(url){
  const r = cachedRows.find(x => x.url === url); if (!r) return;
  const t = r.title.toLowerCase();
  let ap = { p: 'PHX', pN: 'Phoenix Sky Harbor (PHX)', d: '~25-55 min drive from PHX', b: 'TUS', bN: 'Tucson (TUS)' };
  if (t.includes('sierra vista') || t.includes('huachuca') || t.includes('benson')) ap = { p: 'TUS', pN: 'Tucson International (TUS)', d: '~1 hr 15 min drive from TUS', b: 'PHX', bN: 'Phoenix (PHX)' };
  else if (t.includes('tucson') || t.includes('vail') || t.includes('sahuarita') || t.includes('green valley') || t.includes('marana') || t.includes('oro valley')) ap = { p: 'TUS', pN: 'Tucson International (TUS)', d: '~15-40 min drive from TUS', b: 'PHX', bN: 'Phoenix (PHX)' };
  else if (t.includes('flagstaff') || t.includes('sedona')) ap = { p: 'FLG', pN: 'Flagstaff Pulliam (FLG)', d: '~15-45 min drive from FLG', b: 'PHX', bN: 'Phoenix (PHX)' };
  else if (t.includes('lake havasu') || t.includes('bullhead')) ap = { p: 'LAS', pN: 'Las Vegas Harry Reid (LAS)', d: '~2 hr drive from LAS', b: 'PHX', bN: 'Phoenix (PHX)' };
  const gf1 = 'https://google.com' + encodeURIComponent('Flights from MEM to ' + ap.p + ' for 2 adults');
  const gf2 = 'https://google.com' + encodeURIComponent('Flights from MEM to ' + ap.b + ' for 2 adults');
  document.getElementById('flTitle').innerText = 'Fly MEM to ' + ap.p + ' - ' + r.title;
  document.getElementById('flSub').innerText = 'Departure: Memphis International (MEM) (~2 hr drive from Tiptonville, TN)';
  document.getElementById('flDetails').innerHTML = '<strong>Best Airport:</strong> ' + ap.pN + '<br><strong>Drive to Property:</strong> ' + ap.d + '<br><strong>Alternate Hub:</strong> ' + ap.bN;
  document.getElementById('flLinks').innerHTML = '<a href="' + gf1 + '" target="_blank" style="background:#1d4ed8;color:#fff;border-color:#2563eb;">Google Flights: MEM -> ' + ap.p + '</a><a href="' + gf2 + '" target="_blank">Alternate: MEM -> ' + ap.b + '</a><a href="https://kayak.com' + ap.p + '" target="_blank">Rental Cars at ' + ap.p + '</a>';
  document.getElementById('flightModal').style.display = 'flex';
}
function openMoveQuote(url){
  const r = cachedRows.find(x => x.url === url); if (!r) return;
  const est = r.st === 'TN' ? '$4,500 - $7,500' : (r.st === 'AZ' ? '$8,500 - $13,500' : '$6,000 - $9,800');
  document.getElementById('mvTitle').innerText = 'Full-Service Moving Quote: ' + r.title;
  document.getElementById('mvSub').innerText = 'From 212 Cherry St, Tiptonville, TN 38079 | Dedicated Truck | Est. Range: ' + est;
  document.getElementById('moveDraft').value = [
    'Subject: Binding Not-to-Exceed Dedicated Truck Moving Quote (38079 to ' + r.st + ')',
    '',
    'Hello,',
    '',
    'We are requesting a Binding Not-to-Exceed quote (with virtual video walkthrough) for a full-service white-glove move on a dedicated truck:',
    '',
    'Origin: 212 Cherry St, Tiptonville, TN 38079',
    'Destination: ' + r.title,
    'Home Size: 1,650 - 2,400 sq ft (3+ Bed, 2+ Bath, 2-Car Garage)',
    'Target Schedule: Pack/Load Fri-Sat in Tiptonville -> Guaranteed Afternoon Delivery the Day After Early-Week Closing (No Consolidated Warehouse Storage).',
    '',
    'Required Services:',
    '1. Full-home white-glove packing (all boxes, wrap, dish packs, mattress bags).',
    '2. Furniture disassembly & full loading at 212 Cherry St, Tiptonville, TN.',
    '3. Dedicated straight-through transport & room-by-room placement/reassembly into labeled rooms.',
    '4. Medical Lifting Restriction: Strict 10-lb lifting limit — full white-glove pack, reassembly & room placement required.',
    '',
    'Please include your USDOT/MC license number, dedicated delivery guarantee, and virtual survey availability.',
    '',
    'Thank you,',
    'Sean'
  ].join('\\n');
  document.getElementById('moveModal').style.display = 'flex';
}

function openOfferDraft(url){
  const r = cachedRows.find(x => x.url === url); if (!r) return;
  const closeEst = fmt(r.price * 0.0325), concMax = fmt(r.price * 0.04);
  document.getElementById('offTitle').innerText = 'Draft Offer: ' + r.title;
  document.getElementById('offSub').innerText = 'List Price: ' + fmt(r.price) + ' | Est. Payment: ' + fmt(r.total) + '/mo';
  document.getElementById('agentDraft').value = ['Hi [Agent Name],', '', 'Ready to submit a VA Zero-Down offer on ' + r.title + ' at ' + fmt(r.price) + ' ($0 Down).', 'Include: VA Amendatory/Escape Clause, seller-paid closing (' + closeEst + ') + up to ' + concMax + ' (4% max) concessions, seller-paid Termite (WDI) inspection/repairs, county road & water/sewer confirmation.', '', 'Thanks,', 'Sean'].join('\n');
  document.getElementById('vuDraft').value = ['Hi [Veterans United Loan Officer],', '', 'Please issue updated Pre-Approval & Loan Estimate for ' + r.title + ' at ' + fmt(r.price) + ' (VA 30-Yr Fixed, $0 Down, 100% P&T Exempt: $0 Funding Fee & $0 ' + r.st + ' Property Tax, up to ' + concMax + ' seller concessions).', '', 'Thank you,', 'Sean'].join('\n');
  document.getElementById('offerModal').style.display = 'flex';
}
function openRoadTrip(url){
  const r = cachedRows.find(x => x.url === url); if (!r) return;
  const t = r.title.toLowerCase();
  let plan = { dist: '~250-450 mi', days: '1-2 Short Driving Days (~3.5-4.5 hrs/day)', stops: ['Jackson, TN or Nashville, TN'] };
  if (r.st === 'MO') {
    plan = { dist: '~150-420 mi', days: '1-2 Short Driving Days (~3-4 hrs/day)', stops: ['Sikeston / Cape Girardeau, MO', 'Springfield / Branson, MO'] };
  } else if (r.st === 'TX') {
    if (t.includes('lubbock') || t.includes('wolfforth') || t.includes('amarillo') || t.includes('midland') || t.includes('odessa')) {
      plan = { dist: '~820-950 mi', days: '3 Short Driving Days (~4-4.5 hrs/day max)', stops: ['Little Rock, AR (Night 1)', 'Oklahoma City / Lawton, OK (Night 2)'] };
    } else if (t.includes('el paso')) {
      plan = { dist: '~1,280 mi', days: '4 Short Driving Days (~4.5 hrs/day max)', stops: ['Little Rock, AR (Night 1)', 'Abilene, TX (Night 2)', 'Fort Stockton, TX (Night 3)'] };
    } else if (t.includes('san antonio') || t.includes('austin') || t.includes('new braunfels') || t.includes('boerne') || t.includes('corpus')) {
      plan = { dist: '~740-880 mi', days: '3 Short Driving Days (~4-4.5 hrs/day max)', stops: ['Little Rock, AR (Night 1)', 'Tyler or Waco/Temple, TX (Night 2)'] };
    } else {
      plan = { dist: '~530-620 mi', days: '2 Short Driving Days (~4-4.5 hrs/day max)', stops: ['Little Rock, AR (Night 1 — ~4 hrs from Tiptonville)'] };
    }
  } else if (r.st === 'AZ') {
    if (t.includes('tucson') || t.includes('sierra vista') || t.includes('vail') || t.includes('sahuarita') || t.includes('green valley') || t.includes('benson')) {
      plan = { dist: '~1,580-1,640 mi', days: '5 Short Driving Days (~4.5 hrs/day max)', stops: ['Little Rock, AR (Night 1)', 'Abilene, TX (Night 2)', 'Fort Stockton, TX (Night 3)', 'Las Cruces, NM (Night 4)'] };
    } else {
      plan = { dist: '~1,520-1,680 mi', days: '5 Short Driving Days (~4.5 hrs/day max)', stops: ['Little Rock, AR (Night 1)', 'Oklahoma City, OK (Night 2)', 'Amarillo, TX (Night 3)', 'Gallup or Holbrook, AZ (Night 4)'] };
    }
  }
  const mapUrl = 'https://google.com' + encodeURIComponent('212 Cherry St, Tiptonville, TN 38079') + '&destination=' + encodeURIComponent(r.title);
  const stopLinks = plan.stops.map(s => {
    const cityOnly = s.split('(')[0].trim();
    const bf = 'https://bringfido.com' + cityOnly.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '/';
    const gh = 'https://google.com' + encodeURIComponent('Pet friendly ground floor hotels in ' + cityOnly);
    return '<div style="margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid #1e293b;"><strong>' + s + '</strong><br><a href="' + bf + '" target="_blank" style="color:#38bdf8;font-size:12px;margin-right:10px;">&#128021; BringFido Pet Hotels</a><a href="' + gh + '" target="_blank" style="color:#4ade80;font-size:12px;">&#127976; Ground-Floor Pet Hotels</a></div>';
  }).join('');
  document.getElementById('trTitle').innerText = 'Veteran & Service-Animal Road Trip: ' + r.title;
  document.getElementById('trSub').innerText = 'From 212 Cherry St, Tiptonville, TN | ' + plan.dist + ' | ' + plan.days;
  document.getElementById('trLegs').innerHTML = stopLinks + '<div style="font-size:11.5px;color:#94a3b8;"><strong>ADA &amp; Comfort Tip:</strong> Service animals stay with $0 pet fees nationwide; request a 1st-floor room near an exterior pet-relief exit (La Quinta, Home2 Suites &amp; Drury Inn are top-rated for ground-floor pet access).</div>';
  document.getElementById('trLinks').innerHTML = '<a href="' + mapUrl + '" target="_blank" style="background:#1d4ed8;color:#fff;border-color:#2563eb;">&#128506; Open Full Route in Google Maps</a>';
  document.getElementById('tripModal').style.display = 'flex';
}

window.addEventListener('DOMContentLoaded', loadComparison);





