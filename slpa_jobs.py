import re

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
