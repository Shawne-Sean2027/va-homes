from slpa_jobs import get_slpa_info, get_parents_drive, get_va_info, get_base_info, get_school_info, get_kid_info
import urllib.parse
import csv, io, json, os, re, sys, time, urllib.parse, urllib.request, webbrowser

MAX_PRICE = 321550
MIN_BEDS = 3
MIN_BATHS = 2
VU_RATE_620 = 6.875

REGIONS = [
    # --- ENTIRE STATE OF ARIZONA (AZ) ---
    ("Arizona Statewide", "AZ", "5"),
    ("Phoenix", "AZ", "14240"),
    ("Tucson", "AZ", "19459"),
    ("Sierra Vista", "AZ", "16535"),
    ("Prescott", "AZ", "15058"),
    ("Flagstaff", "AZ", "6476"),
    ("Yuma", "AZ", "20780"),
    ("Lake Havasu City", "AZ", "10178"),
    # --- ENTIRE STATE OF TEXAS (TX) ---
    ("Texas Statewide", "TX", "43"),
    ("San Antonio", "TX", "16657"),
    ("Austin", "TX", "30818"),
    ("Fort Worth", "TX", "30827"),
    ("Dallas", "TX", "30794"),
    ("Wolfforth", "TX", "20534"),
    ("Lubbock", "TX", "11056"),
    ("El Paso", "TX", "5894"),
    ("Waco", "TX", "19147"),
    ("Tyler", "TX", "18781"),
    ("Corpus Christi", "TX", "4453"),
    # --- ENTIRE STATE OF MISSOURI (MO) ---
    ("Missouri Statewide", "MO", "34"),
    ("Springfield", "MO", "16976"),
    ("Branson", "MO", "2258"),
    ("Lee's Summit", "MO", "10539"),
    ("Warrensburg", "MO", "19292"),
    ("Joplin", "MO", "9483"),
    ("Cape Girardeau", "MO", "3121"),
    ("Columbia", "MO", "4165"),
    ("Jefferson City", "MO", "9351"),
    ("St. Joseph", "MO", "17118"),
    ("Rolla", "MO", "15817"),
    ("Poplar Bluff", "MO", "14783"),
    # --- TENNESSEE (TN) STATEWIDE EXCEPT MEMPHIS & CORDOVA ---
    ("Tennessee Statewide", "TN", "42"),
    ("Nashville", "TN", "13415"),
    ("Murfreesboro", "TN", "13245"),
    ("Clarksville", "TN", "3784"),
    ("Gallatin", "TN", "7033"),
    ("Knoxville", "TN", "10020"),
    ("Maryville", "TN", "11859"),
    ("Madisonville", "TN", "11448"),
    ("Oak Ridge", "TN", "13987"),
    ("Chattanooga", "TN", "3641"),
    ("Cleveland", "TN", "3868"),
]

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATE_FILE = os.path.join(BASE_DIR, "seen_homes.json")
REPORT_FILE = os.path.join(BASE_DIR, "AZ_VA_Homes_Today.html")
HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0", "Accept": "text/csv,*/*"}

def load_state():
    return json.load(open(STATE_FILE, "r", encoding="utf-8-sig")) if os.path.exists(STATE_FILE) else {}

def save_state(state):
    json.dump(state, open(STATE_FILE, "w", encoding="utf-8"), indent=2)

def resolve_region_id(city_name, st_code, fallback_id):
    if st_code != "MO":
        return fallback_id
    s = chr(47)
    host = "https:" + s + s + ("w" * 3) + ".redfin.com"
    q = urllib.parse.quote(f"{city_name}, {st_code}")
    ac_url = f"{host}{s}stingray{s}do{s}location-autocomplete?location={q}&v=2"
    try:
        req = urllib.request.Request(ac_url, headers={"User-Agent": "Mozilla/5.0", "Accept": "*/*"})
        raw = urllib.request.urlopen(req, timeout=10).read().decode("utf-8", errors="ignore")
        m = re.search(r'"id"\s*:\s*"6_(\d+)"', raw)
        if m:
            return m.group(1)
    except Exception:
        pass
    return fallback_id

def fetch_region_csv(region_id, city_name="", st_code=""):
    real_id = resolve_region_id(city_name, st_code, region_id)
    s = chr(47)
    host = "https:" + s + s + ("w" * 3) + ".redfin.com"
    url = f"{host}{s}stingray{s}api{s}gis-csv?al=1&status=9&num_beds={MIN_BEDS}&num_baths={MIN_BATHS}&max_price={MAX_PRICE}&uipt=1&hoa=0&gar=true&min_num_park=2&min_year_built=1990&min_sqft=1650&status=1&v=8&region_id={real_id}&region_type={4 if "Statewide" in city_name else 6}"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=20) as resp:
            return resp.read().decode("utf-8", errors="ignore")
    except Exception:
        return ""

from hh_engine import run_hh_scan
def make_realtor_url(title):
    s = chr(47)
    return "https:" + s + s + ("w" * 3) + ".realtor.com" + s
def make_zillow_url(title):
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", title).strip("-")
    s = chr(47)
    return "https:" + s + s + ("w" * 3) + ".zillow.com" + s + "homes" + s + slug + "_rb" + s
def scan_all():
    return run_hh_scan(globals().get('MIN_PRICE', 100000), MAX_PRICE, 0)

def build_html(new_homes, still_active):
    s = chr(47)
    fcc_url = f"https:{s}{s}broadbandmap.fcc.gov{s}home"
    html = [
        "<html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width, initial-scale=1'>",
        "<title>Veterans VA House Hunter — Base Tier (Up to $321,550)</title>",
        "<style>body{font-family:'Segoe UI',sans-serif;max-width:1100px;margin:25px auto;padding:20px;background:#0f172a;color:#e2e8f0;}",
        "h2,h3{color:#93c5fd;margin-bottom:5px;} .sub{color:#94a3b8;margin-bottom:15px;}",
        ".tabs{display:flex;gap:8px;margin-bottom:20px;flex-wrap:wrap;}",
        ".tab{padding:8px 14px;border-radius:6px;border:1px solid #334155;background:#1e293b;cursor:pointer;font-weight:600;color:#93c5fd;font-size:13px;}",
        ".tab.active{background:#2563eb;color:#fff;border-color:#2563eb;}",
        ".card{background:#1e293b;padding:14px 16px;margin:10px 0;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.35);border-left:4px solid #3b82f6;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;} .badge-row{width:100%;display:flex;flex-wrap:wrap;gap:7px;padding-top:9px;border-top:1px solid #334155;font-size:13px;align-items:center;} .badge-row strong, .badge-row span, .badge-row a{font-size:13px !important;line-height:1.35;padding:3px 9px !important;}",
        ".card.old{border-left-color:#475569;} .card.gen{border-left:5px solid #10b981;background:#132a24;box-shadow:0 0 12px rgba(16,185,129,0.22);} .info{flex:1;}",
        "a.title{text-decoration:none;color:#93c5fd;font-weight:600;font-size:17px;} a.title:hover{text-decoration:underline;color:#bfdbfe;}",
        ".meta{color:#cbd5e1;font-size:13px;line-height:1.5;margin-top:4px;} .actions{display:flex;gap:8px;flex-wrap:wrap;}",
        ".btn-star{background:#d97706;color:#fff;padding:8px 12px;border-radius:6px;border:none;cursor:pointer;font-size:13px;font-weight:700;}",
        ".btn-star.saved{background:#b45309;box-shadow:inset 0 0 0 2px #fde68a;}",
        ".btn-hide{background:#334155;color:#cbd5e1;padding:8px 10px;border-radius:6px;border:none;cursor:pointer;font-size:13px;font-weight:600;} .btn-hide:hover{background:#475569;color:#fff;}",
        ".btn-va{background:#1d4ed8;color:#fff;padding:8px 13px;border-radius:6px;border:none;cursor:pointer;font-size:13px;font-weight:600;}",
        ".btn-zillow{background:#0284c7;color:#fff;padding:8px 13px;border-radius:6px;text-decoration:none;font-size:13px;font-weight:600;} .btn-realtor{background:#b91c1c;color:#fff;padding:8px 13px;border-radius:6px;border:none;cursor:pointer;font-size:13px;font-weight:600;}",
        ".btn-fcc{background:#15803d;color:#fff;padding:8px 13px;border-radius:6px;border:none;cursor:pointer;font-size:13px;font-weight:600;}",
        "#vaModal{display:none;position:fixed;inset:0;background:rgba(0,0,0,0.75);z-index:999;align-items:center;justify-content:center;}",
        ".modal-box{background:#1e293b;color:#e2e8f0;max-width:520px;width:92%;padding:24px;border-radius:12px;box-shadow:0 10px 25px rgba(0,0,0,0.5);border:1px solid #334155;}",
        ".modal-box h3{margin-top:0;color:#93c5fd;font-size:18px;}",
        ".row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #334155;font-size:14px;}",
        ".row.total{font-weight:700;font-size:16px;color:#93c5fd;border-top:2px solid #3b82f6;border-bottom:none;margin-top:6px;padding-top:10px;}",
        ".badge{background:#0f172a;color:#bfdbfe;padding:10px;border-radius:6px;font-size:13px;margin-top:14px;line-height:1.45;border:1px solid #334155;}",
        ".close-btn{margin-top:16px;width:100%;padding:10px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-weight:600;cursor:pointer;}</style></head><body>",
        f"<div style='display:flex;align-items:center;gap:14px;margin-bottom:8px;'><img src='base_to_home_va_logo.png' alt='Base to Home VA' style='height:62px;width:auto;background:#ffffff;padding:4px 8px;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.4);'><h2>Veterans VA House Hunter: AZ, TN, TX &amp; MO (Veterans United 620) — {time.strftime('%B %d, %Y')}</h2></div>",
        f"<div class='sub'>Max Price: ${MAX_PRICE:,} ($0 Down / $0 100% Vet Tax / $0 HOA / 1990+) • 3+ Bed, 2+ Bath, 1,650+ SqFt, 2+ Garage • 1G+ Markets</div>",
        "<div class='tabs'>",
        "<button class='tab active' onclick=\"filterSt('ALL', this)\">All States</button>",
        "<button class='tab' onclick=\"filterSt('AZ', this)\">Arizona (AZ)</button>",
        "<button class='tab' onclick=\"filterSt('TN', this)\">Tennessee (TN)</button>",
        "<button class='tab' onclick=\"filterSt('TX', this)\">Texas (TX)</button>",
        "<button class='tab' onclick=\"filterSt('MO', this)\">Missouri (MO)</button>",
        "<button class='tab' onclick=\"filterSt('FENCE', this)\">&#128021; Fenced Yard</button><button class='tab' style='background:#064e3b;color:#6ee7b7;border-color:#10b981;' onclick=\"filterSt('GEN', this)\">&#9889; Generator</button>",
        "<button class='tab' id='wlTab' onclick=\"filterSt('WATCH', this)\">&#9733; Watchlist (0)</button>",
        "<button class='tab' style='background:#451a03;color:#fde68a;border-color:#d97706;' onclick=\"shareWatchlist()\">Share Watchlist Link</button><a class='tab' style='background:#064e3b;color:#6ee7b7;border-color:#10b981;text-decoration:none;' href='compare.html'>Compare Watchlist Costs</a><button class='tab' style='background:#1e293b;color:#cbd5e1;border-color:#475569;' onclick=\"unhideAll()\">Unhide All</button>",
        "</div>",
        f"<h3>New Matches Today ({len(new_homes)})</h3>"
    ]
    for label, group in [("new", new_homes), ("old", still_active)]:
        if label == "old":
            html.append(f"<h3>Previously Shown &amp; Still Active ({len(still_active)})</h3>")
        if not group:
            html.append("<p>None in this section today.</p>")
        for url, info in sorted(group.items(), key=lambda x: not bool(x[1].get("gen"))):
            if any(b in info["title"].lower() for b in ["chase st", "cordova", "pueblo del sol", "country club", "villa"]): continue
            st = info.get("state") or ("TN" if ", TN " in info["title"] else ("TX" if ", TX " in info["title"] else ("MO" if ", MO " in info["title"] else "AZ")))
            p_num = info.get("price_num") or int(re.sub(r'[^0-9]', '', info['price']) or 0)
            safe_t = info['title'].replace("'", "\\'")
            card_cls = "card" if label == "new" else "card old"
            if any(x in str(info.get("status","")).lower() for x in ["pending","contract","contingent","sold"]): continue
            sub_txt = f"{info['status']} • $0 HOA" if label == "new" else f"First found: {info.get('date_added','')}"
            z_link = make_zillow_url(info['title'])
            r_link = make_realtor_url(info['title'])
            f_flag = "1" if info.get("fenced") else "0"
            s1_flag = "1" if info.get("story1") else "0"
            ada_flag = "1" if info.get("ada") else "0"
            rv_flag = "1" if info.get("rv") else "0"
            sol_flag = "1" if info.get("solar") else "0"
            pol_flag = "1" if info.get("pool") else "0"
            crd_flag = "1" if info.get("credit") else "0"
            ext_badges = ("".join([
                " &bull; <strong style='color:#bae6fd;background:#0c4a6e;padding:3px 9px;border-radius:5px;border:1px solid #0284c7;font-size:13px;'>&#127969; Single-Story</strong>" if s1_flag=="1" else "",
                " &bull; <strong style='color:#ddd6fe;background:#4c1d95;padding:3px 9px;border-radius:5px;border:1px solid #8b5cf6;font-size:13px;'>&#9855; Handicap / ADA</strong>" if ada_flag=="1" else "",
                " &bull; <strong style='color:#fef08a;background:#713f12;padding:3px 9px;border-radius:5px;border:1px solid #ca8a04;font-size:13px;'>&#128656; RV / Boat Parking</strong>" if rv_flag=="1" else "",
                " &bull; <strong style='color:#bbf7d0;background:#14532d;padding:3px 9px;border-radius:5px;border:1px solid #16a34a;font-size:13px;'>&#9728; Paid-Off Solar</strong>" if sol_flag=="1" else "",
                " &bull; <strong style='color:#a5f3fc;background:#155e75;padding:3px 9px;border-radius:5px;border:1px solid #0891b2;font-size:13px;'>&#127946; Private Pool</strong>" if pol_flag=="1" else "",
                " &bull; <strong style='color:#fecdd3;background:#881337;padding:3px 9px;border-radius:5px;border:1px solid #e11d48;font-size:13px;'>&#128176; Seller Credits</strong>" if crd_flag=="1" else ""
            ]))
            txt_all = (info.get("title","")+" "+info.get("specs","")).lower()
            c_flag = "1" if (info.get("casita") or any(k in txt_all for k in ["nextgen","next gen","casita","in-law","guest house","guest suite"])) else "0"
            sh_flag = "1" if (info.get("shop") or any(k in txt_all for k in ["workshop","detached","pole barn","outbuilding","rv garage","barn"])) else "0"
            bm_flag = "1" if (info.get("bsmt") or any(k in txt_all for k in ["basement","walkout","walk-out"])) else "0"
            c_badge = " &bull; <strong style='color:#fed7aa;background:#7c2d12;padding:3px 9px;border-radius:5px;border:1px solid #f97316;font-size:13px;'>&#127968; Battle Buddy / Guest Suite</strong>" if c_flag == "1" else ""
            sh_badge = " &bull; <strong style='color:#e2e8f0;background:#334155;padding:3px 9px;border-radius:5px;border:1px solid #94a3b8;font-size:13px;'>&#128296; Separate Shop</strong>" if sh_flag == "1" else ""
            bm_badge = " &bull; <strong style='color:#c7d2fe;background:#312e81;padding:3px 9px;border-radius:5px;border:1px solid #818cf8;font-size:13px;'>&#129692; Basement</strong>" if bm_flag == "1" else ""
            c_flag = "1" if (info.get("casita") or any(k in (info.get("title","")+" "+info.get("specs","")).lower() for k in ["nextgen","next gen","casita","in-law","guest house","guest suite"])) else "0"
            c_badge = " &bull; <strong style='color:#fed7aa;background:#7c2d12;padding:3px 9px;border-radius:5px;border:1px solid #f97316;font-size:13px;'>&#127968; Battle Buddy / Guest Suite</strong>" if c_flag == "1" else ""
            slpa_lvl, slpa_lbl = get_slpa_info(info['title'], st)
            p_mins, p_str, p_url = get_parents_drive(info['title'], st)
            va_name, va_dist = get_va_info(info['title'], st)
            base_name, base_dist = get_base_info(info['title'], st)
            base_badge = f"<strong style='color:#fde047;background:#422006;padding:3px 9px;border-radius:5px;border:1px solid #eab308;display:inline-block;margin-top:0;'>&#127894; {base_name} ({base_dist})</strong>"
            va_badge = f"<strong style='color:#67e8f9;background:#164e63;padding:3px 9px;border-radius:5px;border:1px solid #06b6d4;display:inline-block;margin-top:0;'>&#127973; {va_name} ({va_dist})</strong>"
            sch_lbl, sch_lvl = get_school_info(info['title'], st)
            kid_lbl, kid_lvl = get_kid_info(info['title'], st)
            kid_badge = f"<strong style='color:#fbcfe8;background:#500724;padding:3px 9px;border-radius:5px;border:1px solid #ec4899;display:inline-block;margin-top:0;font-size:13px;'>&#127905; Kid Activities: {kid_lbl}</strong>"
            sch_badge = f"<strong style='color:#e9d5ff;background:#3b0764;padding:3px 9px;border-radius:5px;border:1px solid #a855f7;display:inline-block;margin-top:0;'>&#127979; Schools: {sch_lbl}</strong>"
            p_color = '#4ade80' if p_mins <= 90 else ('#fbbf24' if p_mins <= 270 else '#cbd5e1')
            p_badge = f"<a class='hb-trip-badge' data-basetime='{p_str}' href='{p_url}' target='_blank' style='color:#86efac;background:#14532d;padding:3px 9px;border-radius:5px;border:1px solid #22c55e;text-decoration:none;font-weight:700;display:inline-block;margin-top:0;' title='Open HomeBase Trip route'>&#128663; HomeBase Trip: {p_str}</a>"
            slpa_flag = '1' if slpa_lvl == 'strong' else '0'
            slpa_badge = f"<strong style='color:#93c5fd;background:#1e3a8a;padding:3px 9px;border-radius:5px;border:1px solid #3b82f6;display:inline-block;margin-top:0;'>&#127891; {slpa_lbl}</strong>" if slpa_lvl == 'strong' else (f" &bull; <strong style='color:#fcd34d;background:#451a03;padding:3px 9px;border-radius:5px;border:1px solid #d97706;display:inline-block;margin-top:0;'>&#127891; {slpa_lbl}</strong>" if slpa_lvl == 'mod' else f" &bull; <span style='color:#cbd5e1;background:#334155;padding:3px 9px;border-radius:5px;display:inline-block;margin-top:0;'>&#127891; {slpa_lbl}</span>")
            a_flag = '1' if info.get('lot_sqft', 0) >= 43560 or '1acre' in STATE_FILE else '0'
            a_badge = " &bull; <strong style='color:#86efac;background:#14532d;padding:3px 9px;border-radius:4px;border:1px solid #22c55e;'>&#127794; 1+ Acre</strong>" if a_flag == '1' else ''
            g_flag = '1' if info.get('gen') else '0'
            g_badge = " &bull; <strong style='color:#34d399;background:#064e3b;padding:3px 9px;border-radius:4px;border:1px solid #10b981;'>&#9889; Whole-Home Generator</strong>" if info.get('gen') else ''
            f_badge = " • <strong style='color:#4ade80'>&#128021; Fenced Yard</strong>" if info.get("fenced") else ""
            html.append(
                f"<div class='{card_cls}' data-state='{st}' data-fenced='{f_flag}' data-acre='{a_flag}' data-gen='{g_flag}' data-story1='{s1_flag}' data-ada='{ada_flag}' data-rv='{rv_flag}' data-solar='{sol_flag}' data-pool='{pol_flag}' data-credit='{crd_flag}' data-casita='{c_flag}' data-shop='{sh_flag}' data-bsmt='{bm_flag}' data-casita='{c_flag}' data-slpa='{slpa_flag}' data-url='{url}' data-title='{safe_t}' data-price='{info['price']}'>"
                f"<div class='info'><a class='title' href='{url}' target='_blank'>{info['title']}</a>"
                f"<div class='meta'><strong>{info['price']}</strong> • {info['specs']} • {sub_txt}{f_badge}{g_badge}{a_badge}{ext_badges}{c_badge}{sh_badge}{bm_badge}{c_badge}</div></div>"
                f"<div class='actions'><button type='button' class='btn-star' onclick='toggleStar(this)'>&#9734; Save</button><button type='button' class='btn-hide' onclick='hideCard(this)'>&#10005; Hide</button>"
                f"<button type='button' class='btn-va' onclick=\"showVU('{safe_t}', {p_num}, '{st}')\">VU Payment (620)</button>"
                f"<a class='btn-zillow' href='{z_link}' target='_blank'>Open on Zillow</a>"
                f"<button type='button' class='btn-fcc' onclick=\"checkSpeed('{safe_t}', '{fcc_url}')\">Verify 1G+ Speed</button></div><div class='badge-row'>{slpa_badge}{p_badge}{base_badge}{va_badge}{sch_badge}{kid_badge}</div></div>"
            )
    html.append(f"""
    <div id='copyToast' style='display:none;position:fixed;bottom:20px;right:20px;background:#1b7f46;color:#fff;padding:12px 18px;border-radius:8px;font-weight:600;box-shadow:0 4px 12px rgba(0,0,0,0.25);z-index:1000;'></div>
    <div id='vaModal' onclick="if(event.target===this)this.style.display='none'">
      <div class='modal-box'>
        <h3 id='mTitle'>Veterans United Zero-Down Estimate</h3>
        <div class='row'><span>Purchase Price ($0 Down):</span><strong id='mPrice'></strong></div>
        <div class='row'><span>VA Funding Fee (100% P&amp;T Exempt):</span><strong>$0</strong></div>
        <div class='row'><span>VU 1% Origination + Closing (~3.25%):</span><strong id='mClose'></strong></div>
        <div class='row'><span>Max Seller Concessions (4% Extra):</span><strong id='mConc'></strong></div>
        <div class='row'><span>Cash Needed to Close (w/ Seller Concessions):</span><strong>$0</strong></div>
        <div class='row'><span>Principal &amp; Interest (30-Yr @ {VU_RATE_620}% VU 620):</span><strong id='mPI'></strong></div>
        <div class='row'><span>100% Disabled Vet Property Tax / HOA:</span><strong>$0 / mo</strong></div>
        <div class='row'><span>Est. State Homeowners Insurance:</span><strong id='mIns'></strong></div>
        <div class='row total'><span>Est. Total Monthly Payment:</span><strong id='mTotal'></strong></div>
        <div class='badge' id='mNote'></div>
        <button class='close-btn' onclick="document.getElementById('vaModal').style.display='none'">Close</button>
      </div>
    </div>
    """)
    js_block = """
        <script>
const WL_KEY = 'va_watchlist'; window.addEventListener('DOMContentLoaded',()=>{let w=JSON.parse(localStorage.getItem(WL_KEY)||'[]');const live=new Set([...document.querySelectorAll('[data-id]')].map(e=>e.dataset.id));if(live.size){w=w.filter(id=>live.has(String(id)));localStorage.setItem(WL_KEY,JSON.stringify(w));}});
const VU_RATE = 6.875;
const DTI_CAP = 2217;
const DTI_OK = 'under your $2,217/mo (50% stretch) cap with your $475 car payment.';
const DTI_TIP = '(or pay down your car loan at closing)';
</script>
<script src="va_sync.js?v=30"></script></body></html>
    """
    html.append(js_block)
    open(REPORT_FILE, "w", encoding="utf-8").write("\n".join(html))

def passes_va_screen(url):
    va_red_flags = [
        "leased solar", "solar lease", "solar is leased", "power purchase agreement", "solar ppa",
        "cash only", "cash-only", "investor special", "handyman", "needs tlc", "tlc", "fixer upper", "fixer-upper", "sold as is", "sold as-is", "being sold as is", "being sold as-is", "as-is condition", "as is condition",
        "shared well", "hauled water", "cistern", "unpermitted", "no fha", "no va", "short sale", "foreclosure",
        "flood zone", "floodplain", "fema flood", "flood insurance required", "private road", "dirt road",
        "easement", "foundation issue", "foundation repair", "active leak", "roof leak", "mold", "fire damage",
        "breed restriction", "breed restrictions", "pet restriction", "pet restrictions", "no dogs",
        "no large dogs", "weight limit", "no aggressive breeds", "no pit bull", "no pitbull",
        "hoa fee", "hoa fees", "hoa dues", "monthly hoa", "annual hoa", "mandatory hoa",
        "poa fee", "poa dues", "property owners association", "homeowners association",
        "resort fee", "resort fees", "amenity fee", "club dues", "cdd fee", "metro district", "pueblo del sol", "country club", "land lease", "ground lease", "leased lot", "do not own land", "land not included", "55+", "age restricted", "active adult", "resort community", "sky ranch", "rancho del sol", "association fee", "association dues", "subdivision fee", "community fee", "per quarter", "paid quarterly", "semi-annual"
    ]
    browser_hdrs = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Referer": "https://redfin.com",
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "same-origin"
    }
    try:
        req = urllib.request.Request(url, headers=browser_hdrs)
        with urllib.request.urlopen(req, timeout=15) as resp:
            page_txt = resp.read().decode("utf-8", errors="ignore").lower()
            meta_txt = " ".join(re.findall(r'content="([^"]+)"', page_txt)).lower()
            combined = page_txt + " " + meta_txt
            if any(flag in combined for flag in va_red_flags):
                return (False, False)
            fence_terms = ["fenced", "fence", "privacy wall", "block wall", "slump block", "walled yard", "enclosed yard", "chain link", "wood fence", "vinyl fence", "wrought iron"]
            has_fence = any(f in combined for f in fence_terms)
            gen_terms = ["whole home generator", "whole-home generator", "whole house generator", "whole-house generator", "standby generator", "backup generator", "generac", "kohler generator", "transfer switch"]
            has_gen = any(g in combined for g in gen_terms)
            return (True, has_fence, has_gen)
    except Exception:
        return (True, False, False)


def main():
    import shutil, subprocess
    old_state = load_state()
    if "--cleanva" in sys.argv:
        print(f"Screening {len(old_state)} saved homes for leased solar & VA dealbreakers...")
        cleaned = {}
        for idx, (u, info) in enumerate(old_state.items(), 1):
            if idx % 50 == 0:
                print(f"  Checked {idx} / {len(old_state)} homes...")
            ok, fenced = passes_va_screen(u)
            if ok:
                info["fenced"] = fenced; info["gen"] = has_gen
                cleaned[u] = info
            time.sleep(0.2)
        removed = len(old_state) - len(cleaned)
        save_state(cleaned)
        build_html({}, cleaned)
        print(f"Done! Removed {removed} homes with leased solar or VA red flags. {len(cleaned)} clean homes left!")
    elif "--rebuild" in sys.argv:
        build_html({}, old_state)
        print("Rebuilt HTML report cleanly!")
    else:
        print("Scanning Arizona, Tennessee, Texas & Missouri 1G+ MLS feeds...")
        live = scan_all()
        new_h, active_h = {}, {}
        for url, info in live.items():
            if url in old_state:
                info["date_added"] = old_state[url].get("date_added", time.strftime("%Y-%m-%d"))
                active_h[url] = info
            else:
                info["date_added"] = time.strftime("%Y-%m-%d")
                new_h[url] = info
        save_state({**active_h, **new_h})
        build_html(new_h, active_h)
        print(f"Done! {len(new_h)} new, {len(active_h)} active across AZ, TN & TX.")
    shutil.copyfile(REPORT_FILE, os.path.join(BASE_DIR, "index.html"))
    try:
        subprocess.run(["git", "add", "index.html"], cwd=BASE_DIR, check=False)
        subprocess.run(["git", "commit", "-m", "Clean Watchlist JS"], cwd=BASE_DIR, check=False)
        subprocess.run(["git", "push", "origin", "main"], cwd=BASE_DIR, check=False)
        print("Published live update to GitHub Pages!")
    except Exception as e:
        print("Git push skipped:", e)
    s = chr(47)
    webbrowser.open(f"file:{s}{s}{s}" + REPORT_FILE.replace("\\", s))

if __name__ == "__main__":
    main()


































































































