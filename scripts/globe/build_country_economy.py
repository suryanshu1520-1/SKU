"""
What every country trades, with whom, and its World Bank headline numbers.

Reads the open tables in scripts/globe/raw/world/ and raw/worldbank/ (see docs/globe/DATA_SOURCES.md) and writes
public/assets/globe/countries.json, keyed by the country codes the globe's outlines use.

Run: python -X utf8 scripts/globe/build_country_economy.py
"""

import csv
import json
from collections import defaultdict
from pathlib import Path

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.csv as pacsv

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "scripts/globe/raw"
OUT = ROOT / "public/assets/globe/countries.json"
TRADE_YEAR = 2024
PARTNERS, GOODS = 8, 6
# Under this a country's trade is a handful of shipments, and shares say little (US$ thousand)
MIN_TRADE = 20_000

# Source code -> the code on our outlines. BACI reports Taiwan as "Other Asia, not elsewhere specified"
CODE = {"PSE": "PSX", "SSD": "SDS", "S19": "TWN"}
# Not a country today, or a leftover group: counted in totals, never named as a partner
NOT_A_COUNTRY = {"R20", "ZA1", "CSK", "DDR", "ANT", "SUN", "SCG", "PUS"}
NAMES = {"TWN": "Taiwan", "USA": "United States", "GBR": "United Kingdom", "HKG": "Hong Kong", "KOR": "South Korea", "ARE": "United Arab Emirates",
         "RUS": "Russia", "COD": "DR Congo", "MAC": "Macao", "BIH": "Bosnia and Herzegovina", "DOM": "Dominican Republic", "SDS": "South Sudan"}

# Four-digit headings worth naming on their own; everything else goes under its two-digit chapter
HEADING = {
    "2701": "coal", "2709": "crude oil", "2710": "refined fuels", "2711": "natural gas", "2716": "electricity",
    "7108": "gold", "7102": "diamonds", "7113": "jewellery", "2601": "iron ore", "2603": "copper ore", "7403": "refined copper", "2606": "aluminium ore",
    "8542": "computer chips", "8517": "phones and network gear", "8471": "computers", "8703": "cars", "8708": "vehicle parts", "8802": "aircraft",
    "3004": "medicines", "1006": "rice", "1001": "wheat", "1005": "maize", "1201": "soya beans", "1511": "palm oil", "0901": "coffee", "0902": "tea",
    "1801": "cocoa beans", "1701": "sugar", "4001": "natural rubber", "5201": "raw cotton", "0202": "frozen beef", "8901": "ships", "8541": "solar cells and diodes",
    "8507": "batteries", "2605": "cobalt ore", "8105": "cobalt",
}
CHAPTER = {
    "01": "live animals", "02": "meat", "03": "fish and shellfish", "04": "dairy, eggs and honey", "05": "other animal products", "06": "plants and flowers",
    "07": "vegetables", "08": "fruit and nuts", "09": "spices", "10": "other cereals", "11": "flour and starch", "12": "oilseeds and seeds", "13": "gums and resins",
    "14": "plaiting materials", "15": "oils and fats", "16": "prepared meat and fish", "17": "sweets and molasses", "18": "cocoa and chocolate", "19": "baked goods and pasta",
    "20": "prepared fruit and vegetables", "21": "other foods", "22": "drinks", "23": "animal feed", "24": "tobacco", "25": "salt, stone and cement", "26": "other ores",
    "27": "other fuels", "28": "inorganic chemicals", "29": "organic chemicals", "30": "vaccines and other medical goods", "31": "fertilisers", "32": "dyes and paints",
    "33": "perfume and cosmetics", "34": "soap and waxes", "35": "glues and proteins", "36": "explosives and matches", "37": "photographic goods", "38": "other chemicals",
    "39": "plastics", "40": "rubber goods", "41": "hides and leather", "42": "leather goods", "43": "furs", "44": "wood", "45": "cork", "46": "basketware", "47": "wood pulp",
    "48": "paper", "49": "printed matter", "50": "silk", "51": "wool", "52": "cotton yarn and cloth", "53": "jute and other plant fibres", "54": "synthetic yarn and cloth",
    "55": "synthetic fibres", "56": "felt, rope and twine", "57": "carpets", "58": "special fabrics", "59": "coated fabrics", "60": "knitted fabrics",
    "61": "knitted clothes", "62": "woven clothes", "63": "home textiles", "64": "footwear", "65": "hats", "66": "umbrellas", "67": "feather and hair goods",
    "68": "stone and plaster goods", "69": "ceramics", "70": "glass", "71": "other precious metals and stones", "72": "iron and steel", "73": "iron and steel goods",
    "74": "copper goods", "75": "nickel", "76": "aluminium", "78": "lead", "79": "zinc", "80": "tin", "81": "other metals", "82": "tools and cutlery", "83": "metal fittings",
    "84": "machinery", "85": "electrical goods", "86": "railway equipment", "87": "other vehicles", "88": "aircraft and spacecraft", "89": "other vessels",
    "90": "optical and medical instruments", "91": "clocks and watches", "92": "musical instruments", "93": "arms", "94": "furniture and lamps", "95": "toys and sports goods",
    "96": "other manufactures", "97": "art and antiques",
}
# Residues of a chapter whose main headings are named separately
OTHER = {"99"}

INDICATORS = ["SP.POP.TOTL", "NY.GDP.PCAP.CD", "SI.POV.GINI", "SI.POV.DDAY", "SP.URB.TOTL.IN.ZS", "AG.LND.FRST.ZS", "EG.FEC.RNEW.ZS", "NE.TRD.GNFS.ZS"]
FROM_YEAR = 2015


def rows(path, skip=0, enc="utf-8-sig"):
    with open(path, encoding=enc) as f:
        for _ in range(skip):
            next(f)
        return list(csv.DictReader(f))


def label(hs):
    return HEADING.get(hs[:4]) or CHAPTER.get(hs[:2])


def main():
    atlas = {c["iso3"]: c["name"] for c in json.loads((ROOT / "public/assets/globe/atlas.json").read_text(encoding="utf-8"))["countries"]}
    out = defaultdict(dict)

    # Trade: BACI, value in thousand US dollars
    codes = {int(r["country_code"]): r for r in rows(RAW / "world/country_codes_V202601.csv", enc="latin-1")}
    t = pacsv.read_csv(RAW / f"world/BACI_HS22_Y{TRADE_YEAR}_V202601.csv",
                       convert_options=pacsv.ConvertOptions(include_columns=["i", "j", "k", "v"], column_types={"k": pa.string(), "v": pa.float64()}))
    assert pc.min(pc.utf8_length(t["k"])).as_py() == 6, "product codes lost their leading zero"
    world = pc.sum(t["v"]).as_py()
    iso = lambda c: CODE.get(codes[c]["country_iso3"], codes[c]["country_iso3"])
    names = {}
    pairs = [(iso(a), iso(b), v) for a, b, v in zip(*(c.to_pylist() for c in t.group_by(["i", "j"]).aggregate([("v", "sum")]).select(["i", "j", "v_sum"]).columns))]
    hs = t.append_column("h", pc.utf8_slice_codeunits(t["k"], 0, 4))
    for side, who in (("sells", 0), ("buys", 1)):
        by, goods = defaultdict(dict), defaultdict(lambda: defaultdict(float))
        for p in pairs:
            by[p[who]][p[1 - who]] = by[p[who]].get(p[1 - who], 0) + p[2]
        col = "ij"[who]
        g = hs.group_by([col, "h"]).aggregate([("v", "sum")])
        for c, h, v in zip(g[col].to_pylist(), g["h"].to_pylist(), g["v_sum"].to_pylist()):
            name = label(h)
            assert name or h[:2] in OTHER, h
            goods[iso(c)][name or "goods not itemised"] += v
        for c, m in by.items():
            tot = sum(m.values())
            assert abs(sum(goods[c].values()) / tot - 1) < 1e-6, c
            if c not in atlas or tot < MIN_TRADE:
                continue
            top = [(k, v) for k, v in sorted(m.items(), key=lambda x: -x[1]) if k not in NOT_A_COUNTRY][:PARTNERS]
            for k, _ in top:
                names[k] = NAMES.get(k) or atlas.get(k) or next(r["country_name"] for r in codes.values() if r["country_iso3"] == k)
            share = lambda v: round(100 * v / tot, 1)
            out[c][side] = {"bn": float(f"{tot / 1e6:.3g}"), "with": [[k, share(v)] for k, v in top],
                            "goods": [[k, share(v)] for k, v in sorted(goods[c].items(), key=lambda x: -x[1]) if k != "goods not itemised"][:GOODS]}

    # World Bank: each country's latest figure since 2015, with its year
    for code in INDICATORS:
        for r in rows(RAW / f"worldbank/{code}.csv", skip=4):
            c = CODE.get(r["Country Code"], r["Country Code"])
            if c not in atlas:
                continue
            years = [y for y in r if y and y.isdigit() and int(y) >= FROM_YEAR and r[y]]
            if years:
                y = max(years)
                v = float(r[y])
                out[c].setdefault("wb", {})[code] = [round(v) if abs(v) >= 1000 else round(v, 1), int(y)]

    meta = {"generated_by": "scripts/globe/build_country_economy.py", "licence_class": "cc_by",
            "attribution": "CEPII BACI (Etalab 2.0); World Bank Open Data (CC BY 4.0)",
            "trade_year": TRADE_YEAR, "world_trade_bn": round(world / 1e6), "names": dict(sorted(names.items()))}
    OUT.write_text(json.dumps({"meta": meta, "countries": {c: {"name": NAMES.get(c) or atlas[c], **v} for c, v in sorted(out.items())}}, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    print(len(out), "countries;", round(OUT.stat().st_size / 1024), "KB; world trade US$ bn", meta["world_trade_bn"],
          "|", {k: sum(k in v for v in out.values()) for k in ("sells", "buys", "wb")})


if __name__ == "__main__":
    main()
