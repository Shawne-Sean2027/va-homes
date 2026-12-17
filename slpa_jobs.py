import re, math, urllib.parse

PARENTS_ADDR = "19118 Midland Dr, Shawnee, KS 66218"
PARENTS_LAT, PARENTS_LON = 39.0136, -94.8080

STRONG_HUBS = {
    "AZ": ["tucson","marana","oro valley","vail","sahuarita","green valley","phoenix","mesa","chandler","gilbert","glendale","peoria","scottsdale","tempe","surprise","goodyear","avondale","queen creek","san tan valley","maricopa","casa grande","apache junction","buckeye"],
    "TX": ["san antonio","new braunfels","schertz","cibolo","boerne","austin","round rock","cedar park","pflugerville","georgetown","kyle","buda","dallas","fort worth","arlington","plano","frisco","mckinney","denton","garland","irving","grand prairie","mesquite","carrollton","richardson","lewisville","mansfield","burleson","weatherford","waxahachie","lubbock","wolfforth","el paso","houston","katy","sugar land","woodlands","pearland","spring","cypress"],
    "TN": ["nashville","murfreesboro","smyrna","la vergne","franklin","brentwood","hendersonville","gallatin","mt juliet","mount juliet","lebanon","clarksville","spring hill","columbia","knoxville","maryville","oak ridge","farragut","chattanooga","cleveland","ooltewah","johnson city","kingsport","bristol"],
    "MO": ["st louis","saint louis","st charles","saint charles","o'fallon","ofallon","st peters","saint peters","wentzville","chesterfield","ballwin","florissant","arnold","kansas city","independence","lee's summit","lees summit","blue springs","liberty","belton","springfield","nixa","ozark","republic"]
}

MOD_HUBS = {
    "AZ": ["sierra vista","benson","prescott","prescott valley","chino valley","flagstaff","yuma","lake havasu city","kingman","bullhead city","show low","payson","nogales","rio rico"],
    "TX": ["waco","temple","killeen","belton","tyler","longview","corpus christi","amarillo","midland","odessa","abilene","wichita falls","college station","bryan","beaumont","mcallen","brownsville","harlingen","laredo","victoria","san angelo","sherman","denison"],
    "TN": ["jackson","cookeville","crossville","morristown","sevierville","pigeon forge","tullahoma","manchester","shelbyville","dickson","dyersburg","union city","martin","paris","greeneville","athens"],
    "MO": ["columbia","jefferson city","joplin","st joseph","saint joseph","cape girardeau","sedalia","rolla","warrensburg","branson","poplar bluff"]
}

CITY_COORDS = {
    "kansas city":(39.0997,-94.5786),"independence":(39.0911,-94.4155),"lee's summit":(38.9108,-94.3822),"lees summit":(38.9108,-94.3822),
    "blue springs":(39.0169,-94.2816),"liberty":(39.2461,-94.4191),"belton":(38.8120,-94.5319),"warrensburg":(38.7628,-93.7360),
    "sedalia":(38.7045,-93.2283),"st joseph":(39.7675,-94.8467),"saint joseph":(39.7675,-94.8467),"columbia":(38.9517,-92.3341),
    "jefferson city":(38.5767,-92.1735),"springfield":(37.2090,-93.2923),"nixa":(37.0434,-93.2944),"ozark":(37.0209,-93.2060),
    "republic":(37.1201,-93.4802),"branson":(36.6437,-93.2185),"joplin":(37.0842,-94.5133),"rolla":(37.9514,-91.7713),
    "st louis":(38.6270,-90.1994),"saint louis":(38.6270,-90.1994),"st charles":(38.7881,-90.4974),"o'fallon":(38.8106,-90.6998),
    "wentzville":(38.8114,-90.8529),"cape girardeau":(37.3059,-89.5181),"poplar bluff":(36.7570,-90.3929),
    "tiptonville":(36.3784,-89.4717),"union city":(36.4242,-89.0570),"martin":(36.3434,-88.8503),"dyersburg":(36.0345,-89.3856),
    "jackson":(35.6145,-88.8139),"clarksville":(36.5298,-87.3595),"nashville":(36.1627,-86.7816),"murfreesboro":(35.8456,-86.3903),
    "cookeville":(36.1628,-85.5016),"chattanooga":(35.0456,-85.3097),"knoxville":(35.9606,-83.9207),"johnson city":(36.3134,-82.3535),
    "dallas":(32.7767,-96.7970),"fort worth":(32.7555,-97.3308),"waco":(31.5493,-97.1467),"austin":(30.2672,-97.7431),
    "san antonio":(29.4241,-98.4936),"houston":(29.7604,-95.3698),"lubbock":(33.5779,-101.8552),"wolfforth":(33.5065,-102.0110),
    "amarillo":(35.2220,-101.8313),"el paso":(31.7619,-106.4850),"corpus christi":(27.8006,-97.3964),"tyler":(32.3513,-95.3011),
    "phoenix":(33.4484,-112.0740),"tucson":(32.2226,-110.9747),"marana":(32.4367,-111.2254),"vail":(32.0479,-110.7120),
    "sahuarita":(31.9576,-110.9557),"casa grande":(32.8795,-111.7574),"sierra vista":(31.5455,-110.2773),
    "prescott":(34.5400,-112.4685),"flagstaff":(35.1983,-111.6513),"yuma":(32.6927,-114.6277),"lake havasu city":(34.4839,-114.3225)
}

STATE_CENTER = {"MO": (38.3, -92.5), "TN": (35.8, -86.4), "TX": (31.5, -98.5), "AZ": (33.2, -111.5)}

def get_slpa_info(title, state=""):
    t = (title or "").lower()
    st = (state or "").upper()
    if not st:
        m = re.search(r",\s*([A-Z]{2})\b", title or "")
        st = m.group(1) if m else "AZ"
    for city in STRONG_HUBS.get(st, []):
        if city in t:
            return ("strong", "Strong SLPA (≤30m)")
    for city in MOD_HUBS.get(st, []):
        if city in t:
            return ("mod", "Moderate SLPA (≤30m)")
    return ("low", "SLPA: Rural (>30m)")

def get_parents_drive(title, state=""):
    t = (title or "").lower()
    st = (state or "").upper()
    lat, lon = STATE_CENTER.get(st, (33.2, -111.5))
    for city, coords in CITY_COORDS.items():
        if city in t:
            lat, lon = coords
            break
    r = 3958.8
    p1, p2 = math.radians(PARENTS_LAT), math.radians(lat)
    dp, dl = math.radians(lat - PARENTS_LAT), math.radians(lon - PARENTS_LON)
    a = math.sin(dp/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    road_mi = 2 * r * math.asin(math.sqrt(a)) * 1.18
    mins = int(round((road_mi / 62.0) * 60))
    if mins < 60:
        d_str = f"{mins} min"
    else:
        hrs, rem = divmod(mins, 60)
        d_str = f"{hrs} hr {rem} min" if rem >= 5 else f"{hrs} hr"
    maps_url = "https://google.com" + urllib.parse.quote(title or "") + "&destination=" + urllib.parse.quote(PARENTS_ADDR)
    return (mins, d_str, maps_url)

def get_va_info(title, st=""):
    t = (title or "").lower()
    st = (st or "").upper()
    if st == "AZ":
        if any(x in t for x in ["sierra vista","huachuca","benson","bisbee"]): return ("Sierra Vista VA Clinic", "~5-15 min")
        if any(x in t for x in ["tucson","vail","sahuarita","green valley","marana","oro valley"]): return ("Tucson VAMC / Green Valley VA", "~15-35 min")
        if any(x in t for x in ["prescott","chino valley","cottonwood"]): return ("Bob Stump VAMC (Prescott)", "~10-30 min")
        if any(x in t for x in ["flagstaff","sedona"]): return ("Flagstaff VA Clinic", "~10-40 min")
        if any(x in t for x in ["lake havasu","bullhead"]): return ("Lake Havasu / Kingman VA", "~10-35 min")
        if any(x in t for x in ["casa grande","maricopa"]): return ("Casa Grande / Gilbert VA", "~15-35 min")
        if any(x in t for x in ["mesa","gilbert","chandler","queen creek","apache junction"]): return ("Gilbert VA / Phoenix VAMC", "~15-35 min")
        return ("Carl T. Hayden VAMC (Phoenix)", "~20-45 min")
    if st == "TN":
        if any(x in t for x in ["knoxville","maryville","oak ridge"]): return ("Knoxville VA Clinic", "~15-30 min")
        if any(x in t for x in ["chattanooga","cleveland","hixson","ooltewah"]): return ("Chattanooga VA Clinic", "~15-30 min")
        if "clarksville" in t: return ("Clarksville VA Clinic", "~10-20 min")
        if any(x in t for x in ["murfreesboro","smyrna","lavergne"]): return ("Alvin C. York VAMC (Murfreesboro)", "~10-25 min")
        return ("Nashville VAMC (TVHS)", "~20-40 min")
    if st == "TX":
        if any(x in t for x in ["san antonio","new braunfels","seguin","boerne"]): return ("Audie L. Murphy VAMC (San Antonio)", "~20-40 min")
        if any(x in t for x in ["austin","round rock","georgetown","kyle","buda"]): return ("Austin VA Clinic", "~15-35 min")
        if any(x in t for x in ["killeen","temple","waco"]): return ("Olin E. Teague VAMC (Temple)", "~15-35 min")
        if any(x in t for x in ["fort worth","dallas","denton","mckinney","arlington"]): return ("Dallas VAMC / Fort Worth VA", "~20-45 min")
        return ("Nearest TX VA Medical Center", "~20-45 min")
    if any(x in t for x in ["branson","springfield","ozark","nixa","republic"]): return ("Springfield / Branson VA Clinic", "~10-30 min")
    if any(x in t for x in ["warrensburg","sedalia","lee"]): return ("Warrensburg / Kansas City VAMC", "~10-45 min")
    return ("Nearest VA Medical Center", "~15-40 min")

def get_base_info(title, st=""):
    t = (title or "").lower()
    st = (st or "").upper()
    if st == "AZ":
        if any(x in t for x in ["sierra vista","huachuca","benson","bisbee"]): return ("Fort Huachuca", "~5-15 min")
        if any(x in t for x in ["tucson","vail","sahuarita","green valley","marana","oro valley"]): return ("Davis-Monthan AFB", "~15-30 min")
        if any(x in t for x in ["glendale","peoria","surprise","goodyear","avondale","buckeye","phoenix"]): return ("Luke AFB", "~15-35 min")
        if "yuma" in t: return ("MCAS Yuma", "~10-20 min")
        return ("Nearest AZ Military Base", "~25-55 min")
    if st == "TN":
        if any(x in t for x in ["clarksville","springfield","ashland city"]): return ("Fort Campbell", "~10-25 min")
        if any(x in t for x in ["tullahoma","manchester","murfreesboro","shelbyville"]): return ("Arnold AFB", "~15-35 min")
        if any(x in t for x in ["millington","dyersburg","tiptonville","union city"]): return ("NSA Mid-South", "~20-55 min")
        return ("Nearest TN Guard / Reserve Hub", "~20-40 min")
    if st == "TX":
        if any(x in t for x in ["san antonio","new braunfels","schertz","cibolo","seguin","boerne"]): return ("JBSA Randolph / Fort Sam", "~15-30 min")
        if any(x in t for x in ["killeen","temple","belton","waco"]): return ("Fort Cavazos", "~10-35 min")
        if any(x in t for x in ["fort worth","arlington","weatherford","burleson","dallas"]): return ("NAS JRB Fort Worth", "~15-35 min")
        if "el paso" in t: return ("Fort Bliss", "~10-25 min")
        if "corpus christi" in t: return ("NAS Corpus Christi", "~15-25 min")
        if "abilene" in t: return ("Dyess AFB", "~10-20 min")
        return ("Nearest TX Military Installation", "~20-45 min")
    if any(x in t for x in ["warrensburg","sedalia","lee","blue springs","independence"]): return ("Whiteman AFB", "~15-40 min")
    if any(x in t for x in ["rolla","waynesville","st robert","lebanon"]): return ("Fort Leonard Wood", "~10-30 min")
    return ("Nearest MO Military Base", "~25-50 min")

def get_school_info(title, st=""):
    t = (title or "").lower()
    st = (st or "").upper()
    if any(x in t for x in ["oro valley","vail","sahuarita","gilbert","chandler","scottsdale","peoria","queen creek","boerne","new braunfels","schertz","round rock","cedar park","frisco","plano","mckinney","katy","sugar land","brentwood","franklin","mt juliet","mount juliet","maryville","farragut","ooltewah","chesterfield","ballwin","o'fallon","ofallon","wentzville","lee's summit","lees summit","blue springs","nixa","ozark","shawnee"]):
        return ("A / Top-Rated (8-9/10)", "high")
    if any(x in t for x in ["tucson","marana","green valley","mesa","glendale","tempe","surprise","goodyear","prescott","flagstaff","san antonio","austin","georgetown","kyle","buda","dallas","fort worth","arlington","denton","mansfield","burleson","lubbock","wolfforth","el paso","nashville","murfreesboro","smyrna","hendersonville","gallatin","lebanon","clarksville","spring hill","knoxville","chattanooga","johnson city","st charles","st peters","kansas city","liberty","belton","springfield","columbia","warrensburg","tiptonville","union city","martin"]):
        return ("B+ / Solid Schools (6-7/10)", "med")
    return ("C+ / Rural District (5-6/10)", "avg")

def get_kid_info(title, st=""):
    t = (title or "").lower()
    if any(x in t for x in ["tucson","marana","oro valley","vail","sahuarita","gilbert","chandler","scottsdale","peoria","mesa","glendale","tempe","queen creek","san antonio","new braunfels","schertz","boerne","austin","round rock","cedar park","frisco","plano","mckinney","arlington","fort worth","dallas","denton","mansfield","katy","sugar land","nashville","franklin","brentwood","murfreesboro","smyrna","hendersonville","mt juliet","mount juliet","knoxville","maryville","farragut","chattanooga","ooltewah","st charles","o'fallon","ofallon","wentzville","chesterfield","ballwin","kansas city","lee's summit","lees summit","blue springs","liberty","springfield","nixa","ozark","branson"]):
        return ("High (Parks, Rec & Youth Sports)", "high")
    if any(x in t for x in ["sierra vista","prescott","flagstaff","yuma","lake havasu","casa grande","maricopa","san tan valley","waco","temple","killeen","tyler","corpus christi","lubbock","wolfforth","el paso","amarillo","clarksville","spring hill","gallatin","lebanon","cookeville","jackson","johnson city","kingsport","st peters","belton","columbia","jefferson city","joplin","st joseph","warrensburg","sedalia","union city","martin","dyersburg"]):
        return ("Solid (City Pools, Parks & Leagues)", "med")
    return ("Outdoor / Rural (Lakes & State Parks)", "rural")
