"""
District profiles for all of India.

Reads the open tables in scripts/globe/raw/districts/ (see docs/globe/DATA_SOURCES.md) and writes
  public/assets/globe/districts.json          values, look-alikes and a bounding box per district
  public/assets/globe/districts/<state>.json  outlines, loaded one state at a time
keyed by the official LGD district code.

Names join on a normalised spelling (case, spaces and punctuation ignored), then through ALIAS. A name
that matches neither stops the build: nothing is matched by similarity.
"""

import csv
import json
import math
import re
import statistics
import struct
from collections import defaultdict
from pathlib import Path

import openpyxl
import pyarrow.parquet as pq

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "scripts/globe/raw/districts"
OUT = ROOT / "public/assets/globe/districts.json"
OUTLINES = ROOT / "public/assets/globe/districts"


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower().replace("&", "and"))


# Source spelling of a state -> today's outline spelling
STATE_ALIAS = {norm(a): norm(b) for a, b in {
    "Dadra and Nagar Haveli and Daman and Diu": "Dadra,Nagar Haveli,Daman & Diu",
    "The Dadra And Nagar Haveli And Daman And Diu": "Dadra,Nagar Haveli,Daman & Diu",
    "Andaman & Nicobar Islands": "Andaman & Nicobar", "NCT Delhi": "Delhi", "NCT of Delhi": "Delhi",
    "Keralam": "Kerala"}.items()}
STATE_DISPLAY = {"Dadra,Nagar Haveli,Daman & Diu": "Dadra and Nagar Haveli and Daman and Diu", "Jammu & Kashmir": "Jammu and Kashmir",
                 "Andaman & Nicobar": "Andaman and Nicobar Islands"}

# Checked by hand: every spelling a source uses -> LGD code. Grouped by state so a repeated name cannot cross over.
ALIAS_BY_STATE = {
    "Andaman & Nicobar": {"Nicobar": 603, "South Andaman": 602, "N & M Andaman": 632},
    "Andhra Pradesh": {"Anantapur": 502, "Y.S.R.": 504, "Konaseema": 747, "Y.S.R. (Cuddapah)": 504, "Tirupathi": 752, "Sri Satya Sai": 754},
    "Assam": {"Kamrup Metropolitan": 618, "Kamrup (M)": 618, "Karimganj": 293, "Morigaon": 296, "Sibsagar": 300, "South Salmara Mankachar": 707},
    "Bihar": {"Purba Champaran": 213, "East Champaran": 213, "West Champaran": 211, "Kaimur": 200, "Purnea": 214},
    "Chhattisgarh": {"Baloda Bazar": 644, "Balrampur": 649, "Dantewada": 376, "Kodagaon": 643, "Koriya": 384, "Gariaband": 645,
                     "Gourela-Pendra-Marwahi": 734, "Kabirdham": 382, "Kanker": 381, "Manendragarh-Chirmiri-Bharatpur": 760,
                     "Mohla-Manpur-Ambagarhchowki": 761, "Sarangarh-Bilairagh": 763, "Manendragarh-Chirmiri-Bharat": 760, "Gaurella-Pendra-Marwahi": 734,
                     "Khairagarh-Chhuikhad": 759, "Mohla-Manpur-Ambagar": 761},
    "Delhi": {"North West Delhi": 82, "North Delhi": 80, "North East Delhi": 81, "East Delhi": 78, "Central Delhi": 77, "West Delhi": 85,
              "South West Delhi": 84, "South Delhi": 83, "South East Delhi": 670},
    "Goa": {"Goa North": 551},
    "Gujarat": {"Aravali": 672, "Chhota Udaipur": 668, "Panchmahal": 454, "The Dangs": 444, "Dang": 444, "Dohad": 445, "Mehsana": 451},
    "Haryana": {"Gurgaon": 62, "Mewat": 604, "Nuh (Mewat)": 604},
    "Himachal Pradesh": {"Lahul & Spiti": 21, "Sirmour": 24},
    "Jammu & Kashmir": {"Badgam": 2, "Bandipore": 623, "Baramula": 3, "Punch": 10, "Shupiyan": 625},
    "Jharkhand": {"Kodarma": 334, "Pashchimi Singhbhum": 343, "Purbi Singhbhum": 327, "Sahibganj": 340, "East Singhbhum": 327, "Palamau": 338, "Seraikela Kharsawan": 341},
    "Karnataka": {"Bagalkot": 524, "Bangalore": 525, "Bangalore Rural": 526, "Belgaum": 527, "Bellary": 528, "Bijapur": 530,
                  "Chikmagalur": 532, "Gulbarga": 538, "Kalburgi": 538, "Mysore": 545, "Ramanagara": 631, "Shimoga": 547, "Tumkur": 548,
                  "Chamarajanagara": 531, "Kolara": 542},
    "Kerala": {"Kasargod": 558, "Kozhikkode": 561},
    "Ladakh": {"Leh": 9},
    "Lakshadweep": {"Lakshadweep": 553},
    "Madhya Pradesh": {"Hoshangabad": 409, "Narsinghpur": 418, "Khandwa": 405, "Khargone": 414},
    "Maharashtra": {"Ahmednagar": 466, "Aurangabad": 469, "Bid": 470, "Buldana": 472, "Gondiya": 476, "Osmanabad": 488, "Raigarh": 491,
                    "Mumbai Sub": 483, "Yawatmal": 500, "Sindhudurgr": 495},
    "Manipur": {"Churachanpur": 254},
    "Mizoram": {"Saiha": 267},
    "Nagaland": {"Chumukedima": 758},
    "Odisha": {"Anugul": 344, "Baleshwar": 346, "Baudh": 349, "Debagarh": 351, "Jajapur": 356, "Kendujhar": 361, "Nabarangapur": 366,
               "Subarnapur": 372, "Bolangir": 345, "Jagatsinghpur": 355, "Khurda": 362},
    "Punjab": {"Firozpur": 31, "Gurudaspur": 32, "Muktsar": 39, "Sahibzada Ajit Singh Nagar": 608, "SBS Nagar": 40},
    "Rajasthan": {"Chittaurgarh": 95, "Dhaulpur": 98, "Jalor": 104, "Jhunjhunun": 106, "Sri Ganganagar": 100, "Salumber": 777},
    "Sikkim": {"East District": 225, "North District": 226, "South District": 227, "West District": 228, "Gyalsingh": 228},
    "Tamil Nadu": {"Kallakurichchi": 729, "Sivagangai": 585, "Thoothukudi": 594, "Tiruvallur": 589, "Villupuram": 596, "Tirupattur": 732},
    "Telangana": {"Komaram Bheem Asifabad": 699, "Komarambheem Asifabad": 699, "Warangal Rural": 522, "Warangal Urban": 686, "Jagtial": 681,
                  "Jangaon": 689, "Mulug": 720, "Peddapalle": 682, "Rajanna Siricilla": 683, "Hanamkonda": 686, "Narayanpett": 721, "Jayashankar Bhupalpally": 687},
    "Uttarakhand": {"Udam Singh Nagar": 56},
    "Uttar Pradesh": {"Faizabad": 140, "Jyotiba Phule Nagar": 154, "Kanshiram Nagar": 633, "Mahamaya Nagar": 163, "Maharajganj": 164,
                      "Sant Kabeer Nagar": 178, "Sant Ravidas Nagar (Bhadohi)": 179, "Sant Ravidas Nagar": 179, "Shravasti": 181, "Bagpat": 124,
                      "Bulandshahar": 134, "G.B.Nagar": 144, "Lakhimpur Kheri": 159, "Maunath Bhanjan": 168, "Raibareli": 175},
    "West Bengal": {"Haora": 313, "Hugli": 312, "Koch Bihar": 308, "Maldah": 316, "North Twenty Four Parganas": 303, "Paschim Barddhaman": 704,
                    "Purba Barddhaman": 306, "Puruliya": 321, "South Twenty Four Parganas": 304, "Darjiling": 309, "Kolkatta": 315},
}
# Rows that are not a district of their own in the outline file
SKIP = {("puducherry", "mahe"), ("puducherry", "yanam"), ("delhi", "nazulland"), ("delhi", "shahdara")}

# LGD's spelling where a student would know the district by another
DISPLAY = {608: "SAS Nagar (Mohali)", 361: "Kendujhar (Keonjhar)", 355: "Jagatsinghpur", 372: "Subarnapur (Sonepur)", 766: "Mauganj", 749: "NTR",
           760: "Manendragarh-Chirmiri-Bharatpur", 553: "Lakshadweep", 9: "Leh", 293: "Sribhumi (Karimganj)", 502: "Anantapur", 504: "YSR Kadapa",
           515: "Nellore", 594: "Thoothukudi", 681: "Jagtial", 689: "Jangaon", 418: "Narsinghpur", 382: "Kabirdham", 376: "Dantewada",
           381: "Kanker", 21: "Lahaul and Spiti", 296: "Morigaon", 327: "East Singhbhum", 340: "Sahibganj", 164: "Maharajganj", 181: "Shravasti",
           441: "Banaskantha", 454: "Panchmahal", 458: "Sabarkantha", 603: "Nicobar", 602: "South Andaman", 747: "Konaseema",
           707: "South Salmara-Mankachar", 699: "Komaram Bheem Asifabad", 100: "Sri Ganganagar", 668: "Chhota Udepur", 672: "Aravalli",
           631: "Bengaluru South (Ramanagara)", 488: "Dharashiv (Osmanabad)", 466: "Ahilyanagar (Ahmednagar)", 409: "Narmadapuram (Hoshangabad)",
           469: "Chhatrapati Sambhajinagar (Aurangabad)", 140: "Ayodhya (Faizabad)", 44: "Chandigarh", 465: "Dadra and Nagar Haveli"}

# Newer district -> {district it was cut from: share of its land from there}. Compared outline by outline with
# the 2011 census and 2023 maps. Used only where a source has no row for the newer district.
CUT_FROM = {
    752: {503: .55, 515: .45}, 753: {504: .58, 503: .42}, 754: {502: 1}, 755: {511: 1}, 750: {517: .56, 506: .43}, 751: {506: 1}, 749: {510: 1},
    748: {523: .65, 510: .25}, 747: {505: 1}, 746: {505: 1}, 744: {520: 1}, 745: {520: .98}, 743: {521: .7, 519: .25}, 790: {517: 1}, 791: {505: 1},
    720: {687: 1}, 721: {512: 1}, 733: {592: 1}, 735: {579: 1}, 730: {574: 1}, 731: {595: 1}, 732: {595: 1}, 729: {596: 1}, 738: {528: .74},
    734: {375: 1}, 760: {384: 1}, 759: {388: 1}, 761: {388: 1}, 762: {379: 1}, 763: {386: .67, 644: .32}, 722: {434: 1}, 784: {426: 1},
    766: {424: 1}, 785: {399: 1}, 775: {90: 1}, 772: {107: 1}, 768: {110: 1}, 774: {111: .56, 86: .35, 93: .09}, 767: {91: 1}, 770: {87: 1},
    782: {87: .54, 102: .45}, 777: {117: 1}, 789: {441: 1}, 792: {63: 1}, 793: {552: 1}, 737: {43: 1}, 740: {279: 1}, 739: {280: .91}, 756: {616: .95},
    741: {225: 1}, 742: {228: 1}, 703: {318: 1}, 664: {314: 1}, 702: {309: 1}, 714: {258: 1}, 715: {254: 1}, 713: {255: 1}, 716: {253: 1}, 711: {259: 1},
    712: {257: 1}, 717: {260: 1}, 727: {262: .54, 261: .46}, 726: {265: 1}, 728: {262: 1}, 736: {249: 1}, 765: {249: 1}, 757: {245: 1}, 758: {244: 1},
    764: {244: 1}, 788: {248: 1}, 718: {236: .93}, 719: {243: .7, 232: .29}, 724: {243: 1}, 725: {243: 1}, 723: {231: 1}, 787: {231: .64, 241: .36},
    786: {236: .69, 237: .2}, 706: {290: .91}, 705: {301: 1}, 708: {300: 1}, 709: {297: 1}, 710: {292: 1}, 707: {285: 1}, 678: {234: 1}, 666: {239: 1},
    677: {233: 1}, 679: {243: .53, 232: .46},
}
# Rajasthan undid nine new districts in December 2024. Their land went back to Ajmer, Bhilwara, Bikaner, Jaipur, Jalore,
# Jhunjhunu, Jodhpur, Karauli, Sawai Madhopur, Sikar, Sri Ganganagar and Tonk
RAJ_2024 = {86, 92, 93, 100, 102, 104, 106, 107, 108, 113, 114, 116}
# Those nine, as the surveys name them
GONE = {("rajasthan", norm(n)) for n in ("Anupgarh", "Dudu", "Gangapur City", "Jaipur(Rural)", "Jaipur Rural", "Jodhpur(Rural)", "Jodhpur Rural", "Kekri", "Neem ka thana",
                                         "Sanchore", "Shahpura")}
# Borders redrawn so far that an older figure no longer describes today's district
REDRAWN = {"health": {522, 686} | set(range(77, 86)) | {670, 794, 795, 796}, "water": set(range(77, 86)) | {670, 794, 795, 796}, "work": set(), "crops": set(),
           # Rajasthan undid nine of its new districts in December 2024, after both surveys had drawn their samples
           "jobs": set(range(77, 86)) | {670, 794, 795, 796} | RAJ_2024, "firms": set(range(77, 86)) | {670, 794, 795, 796} | RAJ_2024}
# The outline follows the official map of India; surveys covered only the part under Indian administration
WIDER_THAN_SURVEY = {9, 8, 3, 623, 10, 12, 5}
# Wrong in the 2026 outline file (Bemetara overlaps Janjgir-Champa): taken from the 2023 edition
OLDER_OUTLINE = {650, 379}

HEALTH = ["women_literate", "improved_sanitation", "institutional_births", "stunted", "wasted", "underweight", "women_anaemic"]
SOURCES = ["health", "water", "work", "crops", "jobs", "firms"]
# A survey estimate whose standard error is above this share of it is left out
MAX_RSE = 30
LIGHT_YEARS = ("2018", "2025")
# Below this mean brightness a ratio is mostly noise
MIN_GLOW = 0.2


def rows(name):
    with open(RAW / name, encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def rings_from_wkb(b):
    """Outer and inner rings of a WKB Polygon / MultiPolygon as [[(x, y), ...], ...] per polygon."""
    pos = 0

    def u32(e):
        nonlocal pos
        v = struct.unpack_from(e + "I", b, pos)[0]
        pos += 4
        return v

    def geom():
        nonlocal pos
        e = "<" if b[pos] else ">"
        pos += 1
        t = u32(e)
        dim = 2 + (1 if (t & 0x80000000) or 1000 <= t % 0x20000000 < 3000 else 0)
        t = (t & 0xFFFF) % 1000
        if t == 6:
            return [p for _ in range(u32(e)) for p in geom()]
        assert t == 3, t
        poly = []
        for _ in range(u32(e)):
            n = u32(e)
            v = struct.unpack_from(f"{e}{n * dim}d", b, pos)
            pos += 8 * n * dim
            poly.append([(v[i * dim], v[i * dim + 1]) for i in range(n)])
        return [poly]

    return geom()


def area(r):
    return sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r))) / 2


def dp(pts, tol):
    if len(pts) < 3:
        return pts
    keep = {0, len(pts) - 1}
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = pts[a], pts[b]
        dx, dy = bx - ax, by - ay
        L = math.hypot(dx, dy)
        best, k = 0, None
        for i in range(a + 1, b):
            px, py = pts[i]
            d = abs(dx * (ay - py) - dy * (ax - px)) / L if L > 1e-12 else math.hypot(px - ax, py - ay)
            if d > best:
                best, k = d, i
        if k is not None and best > tol:
            keep.add(k)
            stack += [(a, k), (k, b)]
    return [pts[i] for i in sorted(keep)]


def simplify(dists, tol):
    """Simplify shared borders once, so neighbours never gap or overlap."""
    owners = defaultdict(set)
    nbrs = defaultdict(set)
    for code, rs in dists.items():
        for r in rs:
            for i, p in enumerate(r):
                owners[p].add(code)
                nbrs[p] |= {r[i - 1], r[(i + 1) % len(r)]}
    junction = {p for p in owners if len(nbrs[p]) > 2}
    out = {}
    for code, rs in dists.items():
        out[code] = []
        for r in rs:
            js = [i for i, p in enumerate(r) if p in junction]
            if not js:
                i = r.index(min(r))
                r = r[i:] + r[:i]
                far = max(range(len(r)), key=lambda k: math.dist(r[0], r[k]))
                cuts, ring = [0, far], r
            else:
                ring = r[js[0]:] + r[:js[0]]
                cuts = [i for i, p in enumerate(ring) if p in junction]
            new = []
            for a, b in zip(cuts, cuts[1:] + [len(ring)]):
                arc = ring[a:b + 1] if b < len(ring) else ring[a:] + [ring[0]]
                flip = arc[0] > arc[-1] or (arc[0] == arc[-1] and arc[1] > arc[-2])
                s = dp(arc[::-1] if flip else arc, tol)
                new += (s[::-1] if flip else s)[:-1]
            if len(new) >= 3:
                out[code].append(new)
    return out


def middle_point(big):
    """A point well inside a ring: its centroid, or the middle of the widest stretch at that latitude."""
    a = area(big)
    ox, oy = big[0]
    q = [(x - ox, y - oy) for x, y in big]
    cx = sum((q[i][0] + q[i - 1][0]) * (q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1]) for i in range(len(q))) / (6 * a)
    cy = sum((q[i][1] + q[i - 1][1]) * (q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1]) for i in range(len(q))) / (6 * a)
    y = oy + cy + 1e-7
    cross = sorted(p[0] + (y - p[1]) * (n[0] - p[0]) / (n[1] - p[1]) for p, n in zip(big, big[1:] + big[:1]) if (p[1] > y) != (n[1] > y))
    spans = list(zip(cross[::2], cross[1::2]))
    x = ox + cx
    if not any(a < x < b for a, b in spans):
        x = sum(max(spans, key=lambda s: s[1] - s[0])) / 2
    return [round(y, 3), round(x, 3)]


def split_names(label):
    """The districts in a survey row that covers several of them."""
    return [n.strip() for n in label.split(",")]


def median(v):
    v = [x for x in v if x is not None]
    # Under five districts a middle says little
    return round(statistics.median(v), 1) if len(v) >= 5 else None


def main():
    name, state, geo = {}, {}, {}
    older = {int(r["dist_lgd"]): r["geometry"] for r in pq.read_table(RAW / "LGD_Districts.parquet", columns=["dist_lgd", "geometry"]).to_pylist() if r["dist_lgd"]}
    for r in pq.read_table(RAW / "LGD_Districts_2026.parquet", columns=["dist_lgd", "dtname", "stname", "geometry"]).to_pylist():
        code = int(r["dist_lgd"] or 0)
        if not code or not r["geometry"]:
            continue
        name[code], state[code] = r["dtname"].strip(), r["stname"].strip()
        geo.setdefault(code, []).extend(rings_from_wkb(older[code] if code in OLDER_OUTLINE else r["geometry"]))
    # Puducherry's outline also carries Mahe (Kerala coast) and Yanam (Godavari delta), which have their own rows
    geo[600] = [p for p in geo[600] if p[0][0][0] > 79 and p[0][0][1] < 13]
    big = {c: max((p[0] for p in ps), key=lambda r: abs(area(r))) for c, ps in geo.items()}
    size = {c: sum(abs(area(p[0])) for p in ps) for c, ps in geo.items()}
    centre = {c: middle_point(r) for c, r in big.items()}
    x0 = min(p[0] for r in big.values() for p in r)
    assert 60 < x0 < 100, f"outlines are not in degrees: {x0}"

    by_name = {(norm(state[c]), norm(n)): c for c, n in name.items()}
    alias = {(norm(s), norm(n)): c for s, m in ALIAS_BY_STATE.items() for n, c in m.items()}

    def code_for(s, n):
        s = STATE_ALIAS.get(norm(s), norm(s))
        key = (s, norm(n))
        if key in SKIP or key in GONE:
            return None
        c = by_name.get(key) or alias.get(key)
        assert c, f"No district for {s} / {n}: add a checked alias"
        return c

    have = {k: {} for k in SOURCES}
    period = {}

    def put(kind, c, v):
        assert c not in have[kind], f"{kind}: two rows for {name[c]}"
        have[kind][c] = v

    surveyed = rows("nfhs5-districts.csv")
    for r in surveyed:
        c = code_for(r["state"], r["district"])
        if c:
            put("health", c, {k: float(r[k + "_pct"]) if r[k + "_pct"] and not r[k + "_flag"] else None for k in HEALTH})
            period[c] = r["period"]
    for r in rows("groundwater-districts.csv"):
        c = code_for(r["state"], r["district"])
        if c:
            put("water", c, {k: int(r[k]) for k in ["total", "safe", "semi_critical", "critical", "over_exploited", "saline"]})
    for r in rows("mgnrega-2025-26.csv"):
        c = int(r["dist_lgd"] or 0)
        # This table uses the 2023 codes: 766 was Itanagar there and is Mauganj now. A handful of rows cover too few
        # homes, or show a daily wage no state pays, and are left out
        if c in name and c != 766 and "SILIGURI" not in r["district_name"] and int(r["households"]) >= 200 and float(r["mean_daily_wage"]) <= 500:
            put("work", c, {"days": round(float(r["mean_days"]), 1), "wage": round(float(r["mean_daily_wage"])), "households": int(r["households"])})
    tally = defaultdict(lambda: defaultdict(float))
    for r in rows("crop-seasons-2022-23.csv"):
        c = code_for(r["state_name"], r["district_name"])
        assert c == int(r["district_code"]), r["district_name"]
        if r["area"]:
            tally[c][r["crop_name"].replace("(Lint)", "").replace("Rapeseed &Mustard", "Mustard").replace("Moong(Green Gram)", "Moong").strip()] += float(r["area"])
    for c, t in tally.items():
        tot = sum(t.values())
        if tot:
            put("crops", c, [{"name": k, "ha": round(a), "share": round(100 * a / tot)} for a, k in sorted(((a, k) for k, a in t.items()), reverse=True) if not k.startswith("Other")][:3])

    # Jobs (PLFS 2025). Many rows cover several districts together: each keeps the list of the others.
    book = openpyxl.load_workbook(RAW / "plfs-2025-districts.xlsx", read_only=True).worksheets[0]
    num = lambda v: float(v) if isinstance(v, (int, float)) else None  # "3.9*" is too uncertain, "-" is no estimate
    women = {}
    for r in book.iter_rows(min_row=5, values_only=True):
        if r[0] != "Rural+Urban" or r[1] == "Male":
            continue
        st, label = r[2], r[3].replace("#", "").strip()
        if r[1] == "Female":
            women[st, label] = num(r[7])
            continue
        if label.startswith("All districts except "):
            rest = code_for(st, label.removeprefix("All districts except "))
            codes = [c for c in name if norm(state[c]) == STATE_ALIAS.get(norm(st), norm(st)) and c != rest]
        else:
            codes = [c for c in (code_for(st, n) for n in split_names(label)) if c]
        for c in codes:
            v = {"lfpr": num(r[7]), "ur": num(r[11]), "neet": num(r[14]), "women": women.get((st, label))}
            if len(codes) > 1 or "," in label:
                v["with"] = [x for x in codes if x != c] + [n for n in split_names(label) if (norm(st), norm(n)) in GONE]
            if r[5] < 250:
                v["small"] = True
            put("jobs", c, v)

    # Small unincorporated businesses outside farming (ASUSE 2025), with the survey's own error for each count
    for f in sorted((RAW / "asuse-2025").glob("*.xlsx")):
        sheet = list(openpyxl.load_workbook(f).worksheets[0].iter_rows(values_only=True))
        st = next(x[1] for x in sheet if x[0] and str(x[0]).startswith("STATE"))
        split = next(i for i, x in enumerate(sheet) if x[0] and "Standard Error" in str(x[0]))
        table = [x for x in sheet[:split] if x[0] and isinstance(x[1], (int, float))]
        rse = {x[0].strip(): x[1:6] for x in sheet[split:] if x[0] and isinstance(x[1], (int, float))}
        assert table and len(table) == len(rse), f.name
        for x in table:
            c = code_for(st, x[0].strip())
            if c:
                e = rse[x[0].strip()]
                ok = lambda v, k: v if isinstance(e[k], (int, float)) and e[k] <= MAX_RSE else None
                put("firms", c, {"count": ok(x[2], 0), "workers": ok(x[6], 1), "women": round(x[7], 1), "per_worker": ok(x[12], 4)})

    # One District One Product: the government's own list, read by district name
    products = defaultdict(list)
    for r in rows("odop-2025-12.csv"):
        key = (norm(r["state"]), norm(r["district"]))
        c = int(r["dist_lgd"]) if r["dist_lgd"] else by_name.get(key) or alias.get(key)
        if c in name and key not in GONE and c not in REDRAWN["water"]:
            products[c].append(re.sub(r"\s+", " ", r["product"]).strip().replace("jewllery", "jewellery"))

    # Night lights on 2011 borders, kept only where the area still matches today's outline. The series steps up in 2017
    # and changes version in 2022, so it is read as one ratio, set beside the same ratio for the whole country.
    glow = defaultdict(dict)
    for r in rows("nightlights-viirs.csv"):
        if r["status"] == "computed" and r["year"] in LIGHT_YEARS:
            glow[r["state_name"], r["region_name"]][r["year"]] = (float(r["mean"]), float(r["area_km2"]))
    a, b = LIGHT_YEARS
    total = {y: sum(v[y][0] * v[y][1] for v in glow.values()) for y in LIGHT_YEARS}
    lights = {}
    for (s, n), v in glow.items():
        key = (STATE_ALIAS.get(norm(s), norm(s)), norm(n))
        c = by_name.get(key) or alias.get(key)
        if c and c not in WIDER_THAN_SURVEY | REDRAWN["water"] and v[a][0] >= MIN_GLOW:
            km2 = size[c] * 111.32 ** 2 * math.cos(math.radians(centre[c][0]))
            if abs(v[a][1] / km2 - 1) < 0.04:
                lights[c] = round(v[b][0] / v[a][0], 2)

    states = sorted(set(state.values()))
    # The middle district of each state, over the rows as each source published them
    alone = lambda c, k: None if "with" in have["jobs"].get(c, {}) else have["jobs"].get(c, {}).get(k)
    picks = {"lfpr": lambda c: alone(c, "lfpr"), "ur": lambda c: alone(c, "ur"), "days": lambda c: have["work"].get(c, {}).get("days"), **{k: (lambda c, k=k: have["health"].get(c, {}).get(k)) for k in HEALTH}}
    middle = {s: {k: median([f(c) for c in name if state[c] == s]) for k, f in picks.items()} for s in states}

    # Where a newer district has no row, its parent's row may still include it
    gaps = {c: [k for k in SOURCES if c in CUT_FROM and c not in have[k]] for c in name}
    also = defaultdict(lambda: defaultdict(list))
    for child, parents in CUT_FROM.items():
        assert child in name and all(p in name for p in parents), child
        for k in gaps[child]:
            for p in parents:
                if p in have[k]:
                    also[p][k].append(child)
    dropped = defaultdict(list)
    for k in SOURCES:
        for c in list(have[k]):
            kept = size[c] / (size[c] + sum(size[x] * CUT_FROM[x][c] for x in also[c][k]))
            if c in REDRAWN[k] or kept < 0.5:
                dropped[c].append(k)
                del have[k][c]
    # Look-alikes: eight measures, each scaled by its spread, over districts whose land has not changed since the figures
    vec = {}
    for c, h in have["health"].items():
        w = have["water"].get(c)
        if not w or not w["total"] or also[c]["health"] or also[c]["water"] or c in WIDER_THAN_SURVEY or c == 568:
            continue
        v = [h[k] for k in HEALTH] + [100 * w["over_exploited"] / w["total"]]
        if None not in v:
            vec[c] = v
    sd = [statistics.pstdev(v[i] for v in vec.values()) for i in range(8)]
    twins = {c: sorted((math.sqrt(sum(((a - b) / s) ** 2 for a, b, s in zip(v, vec[o], sd)) / 8), o) for o in vec if state[o] != state[c])[:3] for c, v in vec.items()}

    # Outlines: shared borders are simplified once, small islands kept where they are the district
    clean = {}
    for c, ps in geo.items():
        rs = []
        for p in ps:
            r = [(round(x, 5), round(y, 5)) for x, y in p[0]]
            r = [q for i, q in enumerate(r) if q != r[i - 1]]
            if len(r) > 3:
                rs.append(r)
        rs.sort(key=lambda r: -abs(area(r)))
        floor = min(2e-4, abs(area(rs[0])) / 8)
        clean[c] = [r for r in rs if abs(area(r)) >= floor]
    islands = {c for c in clean if size[c] < 0.004 or norm(state[c]) in ("lakshadweep", "andamanandnicobar")}
    simp = simplify({c: r for c, r in clean.items() if c not in islands}, 0.006)
    simp |= simplify({c: clean[c] for c in islands}, 0.0015)

    OUTLINES.mkdir(exist_ok=True)
    out, outline_kb = [], []
    slug = {s: re.sub(r"[^a-z]+", "-", STATE_DISPLAY.get(s, s).lower()).strip("-") for s in states}
    for s in states:
        shapes = {}
        for c in sorted(c for c in name if state[c] == s):
            nd = 4 if c in islands else 3
            rings = [[v for x, y in r for v in (round(x, nd), round(y, nd))] for r in simp[c]]
            assert rings, name[c]
            shapes[c] = rings
            xs = [v for r in rings for v in r[::2]]
            ys = [v for r in rings for v in r[1::2]]
            d = {"code": c, "name": DISPLAY.get(c, name[c]), "state": STATE_DISPLAY.get(s, s), "at": centre[c],
                 "box": [round(min(ys), 3), round(max(ys), 3), round(min(xs), 3), round(max(xs), 3)],
                 "health": have["health"].get(c), "survey_period": period.get(c) if c in have["health"] else None,
                 "water": have["water"].get(c), "work": have["work"].get(c), "crops": have["crops"].get(c),
                 "jobs": have["jobs"].get(c), "firms": have["firms"].get(c), "products": products.get(c), "lights": lights.get(c),
                 "twins": [{"code": o, "gap": round(g, 2)} for g, o in twins.get(c, [])]}
            if gaps[c]:
                d["cut_from"], d["gaps"] = list(CUT_FROM[c]), gaps[c]
            still = {k: v for k, v in also[c].items() if v and k not in dropped[c]}
            if still:
                d["also_covers"] = still
            if dropped[c]:
                d["dropped"] = dropped[c]
                d["lost_to"] = sorted({x for k in dropped[c] for x in also[c][k]})
            if c in WIDER_THAN_SURVEY:
                d["wider"] = True
            out.append(d)
        f = OUTLINES / f"{slug[s]}.json"
        f.write_text(json.dumps(shapes, separators=(",", ":")), encoding="utf-8")
        outline_kb.append((round(f.stat().st_size / 1024), slug[s]))

    # The national pattern behind Find the exception, over every surveyed district (no name join needed)
    pairs = [(float(r["women_literate_pct"]), float(r["stunted_pct"])) for r in surveyed
             if r["women_literate_pct"] and r["stunted_pct"] and not r["women_literate_flag"] and not r["stunted_flag"]]
    xs, ys = zip(*pairs)
    slope, icept = statistics.linear_regression(xs, ys)
    meta = {"generated_by": "scripts/globe/build_district_profiles.py", "health_keys": HEALTH, "lights": {"from": int(a), "to": int(b), "india": round(total[b] / total[a], 2)},
            "states": {STATE_DISPLAY.get(s, s): {"file": slug[s], "middle": middle[s]} for s in states},
            "twin_pool": len(vec), "spread": [round(x, 2) for x in sd],
            "literacy_stunting": {"r": round(statistics.correlation(xs, ys), 2), "slope": round(slope, 3), "intercept": round(icept, 2),
                                  "points": [v for p in pairs for v in p]}}
    OUT.write_text(json.dumps({"meta": meta, "districts": out}, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    print(len(out), "districts;", round(OUT.stat().st_size / 1024), "KB values;", sum(k for k, _ in outline_kb), "KB outlines, largest", max(outline_kb))
    print("twin pool", len(vec), "| rows:", {k: len(v) for k, v in have.items()}, "| survey points", len(pairs))
    print("products", len(products), "| lights", len(lights), "| shared jobs rows", sum("with" in v for v in have["jobs"].values()))
    print("dropped:", {DISPLAY.get(c, name[c]): v for c, v in dropped.items() if v})
    print("no figures at all:", [name[c] for c in name if not any(c in have[k] for k in SOURCES)])


if __name__ == "__main__":
    main()
