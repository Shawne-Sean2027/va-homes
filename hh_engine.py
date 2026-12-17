import os, re, json, datetime
from homeharvest import scrape_property

TARGETS = [
    # ARIZONA (AZ)
    ("Phoenix, AZ", "AZ"), ("Mesa, AZ", "AZ"), ("Gilbert, AZ", "AZ"), ("Chandler, AZ", "AZ"),
    ("Queen Creek, AZ", "AZ"), ("Maricopa, AZ", "AZ"), ("Casa Grande, AZ", "AZ"), ("San Tan Valley, AZ", "AZ"),
    ("Tucson, AZ", "AZ"), ("Vail, AZ", "AZ"), ("Sahuarita, AZ", "AZ"), ("Green Valley, AZ", "AZ"),
    ("Marana, AZ", "AZ"), ("Oro Valley, AZ", "AZ"), ("Sierra Vista, AZ", "AZ"), ("Benson, AZ", "AZ"),
    ("Prescott, AZ", "AZ"), ("Chino Valley, AZ", "AZ"), ("Flagstaff, AZ", "AZ"), ("Sedona, AZ", "AZ"),
    ("Yuma, AZ", "AZ"), ("Lake Havasu City, AZ", "AZ"), ("Kingman, AZ", "AZ"), ("Bullhead City, AZ", "AZ"),
    # TEXAS (TX) - Including Arlington, Grand Prairie, Lubbock, Wolfforth & All Major Metros
    ("San Antonio, TX", "TX"), ("Converse, TX", "TX"), ("New Braunfels, TX", "TX"), ("Boerne, TX", "TX"),
    ("Austin, TX", "TX"), ("Round Rock, TX", "TX"), ("Pflugerville, TX", "TX"), ("Georgetown, TX", "TX"),
    ("Fort Worth, TX", "TX"), ("Arlington, TX", "TX"), ("Grand Prairie, TX", "TX"), ("Burleson, TX", "TX"),
    ("Dallas, TX", "TX"), ("Irving, TX", "TX"), ("Garland, TX", "TX"), ("Mesquite, TX", "TX"), ("Denton, TX", "TX"),
    ("Killeen, TX", "TX"), ("Temple, TX", "TX"), ("Waco, TX", "TX"),
    ("Lubbock, TX", "TX"), ("Wolfforth, TX", "TX"), ("Amarillo, TX", "TX"),
    ("Abilene, TX", "TX"), ("Midland, TX", "TX"), ("Odessa, TX", "TX"), ("Wichita Falls, TX", "TX"),
    ("El Paso, TX", "TX"), ("Tyler, TX", "TX"), ("Corpus Christi, TX", "TX"),
    # MISSOURI (MO) - Statewide + All Regional Cities
    ("Missouri", "MO"), ("Springfield, MO", "MO"), ("Branson, MO", "MO"), ("Nixa, MO", "MO"),
    ("Ozark, MO", "MO"), ("Republic, MO", "MO"), ("Kansas City, MO", "MO"), ("Independence, MO", "MO"),
    ("Lee's Summit, MO", "MO"), ("Blue Springs, MO", "MO"), ("Warrensburg, MO", "MO"), ("Sedalia, MO", "MO"),
    ("Joplin, MO", "MO"), ("Cape Girardeau, MO", "MO"), ("Jackson, MO", "MO"), ("Poplar Bluff, MO", "MO"),
    ("Sikeston, MO", "MO"), ("Columbia, MO", "MO"), ("Jefferson City, MO", "MO"), ("Rolla, MO", "MO"),
    ("St. Louis, MO", "MO"), ("St. Charles, MO", "MO"), ("O'Fallon, MO", "MO"), ("St. Joseph, MO", "MO"),
    # TENNESSEE (TN) - Statewide Target Hubs Excluding Memphis & Cordova
    ("Nashville, TN", "TN"), ("Murfreesboro, TN", "TN"), ("Clarksville, TN", "TN"), ("Gallatin, TN", "TN"),
    ("Knoxville, TN", "TN"), ("Maryville, TN", "TN"), ("Madisonville, TN", "TN"), ("Oak Ridge, TN", "TN"),
    ("Chattanooga, TN", "TN"), ("Cleveland, TN", "TN"), ("Ooltewah, TN", "TN"), ("Jackson, TN", "TN"),
]

import pandas as pd

def _s(v, d=""):
    return d if v is None or pd.isna(v) else str(v).strip()

def _f(v, d=0.0):
    try:
        return d if v is None or pd.isna(v) else float(v)
    except Exception:
        return d

def run_hh_scan(min_price, max_price, min_lot_sqft=0):
    results = {}
    for idx, (loc, st_code) in enumerate(TARGETS, 1):
        print(f"  [{idx}/{len(TARGETS)}] {loc}...", flush=True)
        try:
            df = scrape_property(
                location=loc, listing_type="for_sale",
                price_min=max(100000, min_price), price_max=max_price,
                beds_min=3, baths_min=2, sqft_min=1650, year_built_min=1990,
                lot_sqft_min=min_lot_sqft if min_lot_sqft > 0 else None,
                limit=500
            )
        except Exception:
            continue
        if df is None or df.empty:
            continue
        for _, row in df.iterrows():
            style = _s(row.get("style")).upper()
            if style and "SINGLE" not in style and "HOUSE" not in style:
                continue
            if _f(row.get("hoa_fee")) > 0:
                continue
            g_num = _f(row.get("parking_garage"), -1)
            desc_chk = _s(row.get("text")).lower()
            if g_num >= 0 and g_num < 2:
                continue
            if g_num < 0 and not re.search(r"2[- ]car|two[- ]car|3[- ]car|three[- ]car|attached garage|garage", desc_chk):
                continue
                continue
            price = int(_f(row.get("list_price")))
            if price < min_price or price > max_price:
                continue
            city = _s(row.get("city"))
            actual_st = _s(row.get("state"), st_code).upper()
            zip_c = _s(row.get("zip_code"))[:5]
            if actual_st != st_code:
                continue
            if actual_st == "TN":
                c_low = city.lower()
                if "memphis" in c_low or "cordova" in c_low or zip_c in ("37501", "38016", "38018", "38088") or zip_c.startswith("381"):
                    continue
            est_ins = 285 if actual_st == "TX" else (235 if actual_st == "MO" else (210 if actual_st == "TN" else 185))
            r_mo = 0.06875 / 12.0
            est_pi = price * (r_mo * ((1 + r_mo) ** 360)) / (((1 + r_mo) ** 360) - 1)
            if (est_pi + est_ins) > 4035:
                continue
            street = _s(row.get("street"))
            unit = _s(row.get("unit"))
            addr = f"{street} {unit}".strip() if unit and unit.lower() != "nan" else street
            url = _s(row.get("property_url"))
            if not addr or not city or not url:
                continue
            beds = int(_f(row.get("beds"), 3))
            baths = _f(row.get("full_baths"), 2) + (0.5 * _f(row.get("half_baths"), 0))
            sqft = int(_f(row.get("sqft"), 1650))
            lot_sqft = int(_f(row.get("lot_sqft"), 0))
            yr = int(_f(row.get("year_built"), 1990))
            desc = _s(row.get("text")).lower()
            has_gen = bool(re.search(r"generac|whole[- ]home generator|standby generator|backup generator", desc))
            has_fence = bool(re.search(r"fenced|privacy fence|block wall|chain link|enclosed yard", desc))
            has_1story = bool(re.search(r"single[- ]?story|single[- ]?level|one[- ]?story|ranch style|no stairs|zero[- ]?step", desc))
            has_ada = bool(re.search(r"handicap|wheelchair|ada accessible|roll[- ]?in shower|wide doorways|grab bars|ramp|accessible", desc))
            has_rv = bool(re.search(r"rv parking|rv gate|rv pad|boat parking|camper parking|30[- ]?amp|50[- ]?amp", desc))
            has_solar = bool(re.search(r"owned solar|solar owned|paid[- ]?off solar|solar paid", desc))
            has_pool = bool(re.search(r"private pool|in[- ]?ground pool|inground pool|heated pool|saltwater pool|swimming pool", desc))
            has_credit = bool(re.search(r"seller credit|closing cost|rate buydown|buy[- ]?down|concessions|motivated seller", desc))
            has_casita = bool(re.search(r"next[- ]?gen|casita|in[- ]?law|mother[- ]?in[- ]?law|guest house|guest quarters|guest suite|separate living quarters|\badu\b", desc))
            has_shop = bool(re.search(r"detached garage|detached shop|workshop|pole barn|outbuilding|metal building|rv garage|boat storage|\bbarn\b", desc))
            has_bsmt = bool(re.search(r"basement|walk[- ]?out|lower level|storm shelter", desc))
            has_casita = bool(re.search(r"next[- ]?gen|casita|in[- ]?law|mother[- ]?in[- ]?law|guest house|guest quarters|guest suite|separate living quarters|\badu\b", desc))
            title = f"{addr}, {city}, {actual_st} {zip_c}".strip()
            lot_str = f" | {lot_sqft:,} sqft lot" if lot_sqft > 0 else ""
            specs = f"{beds} bd | {baths:.1f} ba | {sqft:,} sqft{lot_str} | Built {yr} | {int(g_num if g_num >= 2 else 2)} Garage"
            results[url] = {"title": title, "price": f"${price:,}", "state": actual_st, "status": "Active", "specs": specs, "url": url, "fenced": has_fence, "story1": has_1story, "ada": has_ada, "rv": has_rv, "solar": has_solar, "pool": has_pool, "credit": has_credit, "casita": has_casita, "shop": has_shop, "bsmt": has_bsmt, "casita": has_casita, "gen": has_gen, "lot_sqft": lot_sqft}
    return results




