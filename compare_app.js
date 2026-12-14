const SYNC_BIN = '6b1e2c8d9ae09061bbaaee85';
const SYNC_KEY = '$2a$10$1PGjX5QqpkGaoenRtcW5huzMz8ovFXSJuGbn60NNlK4FV52BzhL/e';
const SYNC_API = 'https://api.jsonbin.io/v3/b/';
const RATE = 6.875;
let waitOnly = false;
let cachedRows = [];
let waitMap = {};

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

async function loadComparison(){
  let wl = {}, remoteWait = {};
  try {
    const res = await fetch(SYNC_API + SYNC_BIN + '/latest', { headers: { 'X-Master-Key': SYNC_KEY, 'X-Bin-Meta': 'false' } });
    if (res.ok) { const d = await res.json(); wl = d.wl || {}; remoteWait = d.wait || {}; }
  } catch(e) {}
  ['va_watchlist', 'va_watchlist_1acre', 'va_watchlist_nocar', 'va_watchlist_ssdi'].forEach(k => {
    try { Object.assign(wl, JSON.parse(localStorage.getItem(k) || '{}')); } catch(e) {}
  });
  waitMap = Object.assign({}, getLocalWait(), remoteWait);
  saveLocalWait(waitMap);
  cachedRows = Object.entries(wl).map(([url, info]) => {
    const price = parseInt(String(info.price || '0').replace(/[^0-9]/g, ''), 10) || 0;
    const st = detectState(info.title || '', url);
    return { url, title: info.title || url, price, st, ...calcMonthly(price, st) };
  }).filter(x => x.price > 0).sort((a, b) => a.total - b.total);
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
    const zUrl = 'https://zillow.com' + slug + '_rb/';
    const rUrl = 'https://realtor.com' + slug;
    const isWait = !!waitMap[r.url];
    const safeUrl = r.url.replace(/'/g, "\\'");
    const btns =
      '<button type="button" class="w-btn' + (isWait ? ' saved' : '') + '" onclick="toggleWorthWait(\'' + safeUrl + '\')">' + (isWait ? '&#9203; Worth Wait' : '+ Worth Wait') + '</button>' +
      '<button type="button" class="o-btn" onclick="openOfferDraft(\'' + safeUrl + '\')">&#128221; Draft Offer</button>' +
      '<button type="button" class="m-btn" onclick="openMoveQuote(\'' + safeUrl + '\')">&#128666; Moving Quote</button>' +
      '<button type="button" class="u-btn" onclick="openUtilities(\'' + safeUrl + '\')">&#9889; Utilities</button>' +
      (r.st === 'AZ' ? '<button type="button" class="f-btn" onclick="openFlightCheck(\'' + safeUrl + '\')">&#9992;&#65039; Flights (MEM)</button>' : '') +
      '<a class="lz" href="' + zUrl + '" target="_blank">Zillow</a><a class="lr" href="' + rUrl + '" target="_blank">Realtor</a>';
    return '<tr><td><strong>#' + (idx + 1) + '</strong></td><td><a class="addr" href="' + r.url + '" target="_blank">' + r.title + '</a></td><td><strong>' + fmt(r.price) + '</strong></td><td><strong>' + fmt(r.total) + '/mo</strong><br><span style="font-size:12px;color:#94a3b8;">P&amp;I ' + fmt(r.pi) + ' + Ins ' + fmt(r.ins) + ' (' + r.st + ')</span></td><td>' + fmt(r.price * 0.0325) + '<br><span style="font-size:12px;color:#94a3b8;">4% max: ' + fmt(r.price * 0.04) + '</span></td><td>' + badge + '</td><td class="links">' + btns + '</td></tr>';
  }).join('');
}

function openOfferDraft(url){
  const r = cachedRows.find(x => x.url === url); if (!r) return;
  const closeEst = fmt(r.price * 0.0325), concMax = fmt(r.price * 0.04);
  document.getElementById('offTitle').innerText = 'Draft Offer: ' + r.title;
  document.getElementById('offSub').innerText = 'List Price: ' + fmt(r.price) + ' | Est. Payment: ' + fmt(r.total) + '/mo';
  document.getElementById('agentDraft').value = 'Hi [Agent Name],\n\nWe are ready to submit a VA Zero-Down offer on:\nProperty: ' + r.title + '\nOffer Price: ' + fmt(r.price) + ' (100% VA Financing, $0 Down)\nListing: ' + r.url + '\n\nPlease include:\n1. VA Amendatory / Escape Clause & VA Financing Contingency.\n2. Seller-paid closing costs (est. ' + closeEst + ') + up to ' + concMax + ' (4% VA max) in seller concessions.\n3. Seller-paid Termite (WDI) inspection & repairs.\n4. Confirmation of county road maintenance, water/sewer, and MLS floor plan.\n\nThanks,\nSean';
  document.getElementById('vuDraft').value = 'Hi [Veterans United Loan Officer],\n\nPlease issue an updated Pre-Approval Letter and Loan Estimate for:\nProperty: ' + r.title + '\nPrice: ' + fmt(r.price) + ' | VA 30-Yr Fixed ($0 Down)\nStatus: 100% P&T Disabled Veteran ($0 VA Funding Fee & $0 ' + r.st + ' Property Tax)\nConcessions: Seller-paid closing costs (est. ' + closeEst + ') + up to ' + concMax + ' (4% VA max).\n\nThank you,\nSean';
  document.getElementById('offerModal').style.display = 'flex';
}
window.addEventListener('DOMContentLoaded', loadComparison);
