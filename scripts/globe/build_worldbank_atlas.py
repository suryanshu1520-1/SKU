"""
Build src/data/earth-systems/worldbank-indicators.json from World Bank Open Data API v2 (CC BY 4.0).

Covers:
  - India (IND)
  - 7 South Asia neighbours (AFG, BGD, BTN, LKA, MDV, NPL, PAK)
  - All 11 ASEAN members (BRN, KHM, IDN, LAO, MYS, MMR, PHL, SGP, THA, TLS, VNM)
  - All 19 G20 sovereign members (ARG, AUS, BRA, CAN, CHN, DEU, FRA, GBR, IDN, IND,
    ITA, JPN, KOR, MEX, RUS, SAU, TUR, USA, ZAF)

Caches raw downloads in scripts/globe/raw/worldbank/ (gitignored).
Run:
    python -X utf8 scripts/globe/build_worldbank_atlas.py
"""

import csv
import io
import json
import os
import time
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "scripts" / "globe" / "raw" / "worldbank"
OUT = ROOT / "src" / "data" / "earth-systems" / "worldbank-indicators.json"

ATTRIBUTION = "World Bank Open Data (CC BY 4.0)"

GROUPS = {
    "india": ["IND"],
    "south_asia_neighbours": ["AFG", "BGD", "BTN", "LKA", "MDV", "NPL", "PAK"],
    "asean": ["BRN", "IDN", "KHM", "LAO", "MMR", "MYS", "PHL", "SGP", "THA", "TLS", "VNM"],
    "g20_sovereign": [
        "ARG", "AUS", "BRA", "CAN", "CHN", "DEU", "FRA", "GBR", "IDN", "IND",
        "ITA", "JPN", "KOR", "MEX", "RUS", "SAU", "TUR", "USA", "ZAF",
    ],
}

ALL_ISO3 = sorted({iso for members in GROUPS.values() for iso in members})

INDICATORS = [
    {
        "code": "NY.GDP.MKTP.CD",
        "label": "GDP (current US$)",
        "unit": "current US$",
        "round": 0,
    },
    {
        "code": "NY.GDP.PCAP.CD",
        "label": "GDP per capita (current US$)",
        "unit": "current US$",
        "round": 2,
    },
    {
        "code": "SP.POP.TOTL",
        "label": "Population, total",
        "unit": "persons",
        "round": 0,
    },
    {
        "code": "NY.GDP.MKTP.KD.ZG",
        "label": "GDP growth (annual %)",
        "unit": "%",
        "round": 2,
    },
    {
        "code": "NE.TRD.GNFS.ZS",
        "label": "Trade (% of GDP)",
        "unit": "% of GDP",
        "round": 2,
    },
    {
        "code": "AG.LND.FRST.ZS",
        "label": "Forest area (% of land area)",
        "unit": "% of land area",
        "round": 2,
    },
    {
        "code": "EG.FEC.RNEW.ZS",
        "label": "Renewable energy consumption (% of total final energy)",
        "unit": "% of total final energy",
        "round": 2,
    },
    {
        "code": "SP.URB.TOTL.IN.ZS",
        "label": "Urban population (% of total population)",
        "unit": "%",
        "round": 2,
    },
]


def http_get(url: str, timeout: int = 40, retries: int = 3) -> bytes:
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "TarkGlobeETL/1.0 (+https://github.com/suryanshu1520-1/tark)"},
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except Exception as err:
            last_err = err
            if attempt < retries - 1:
                time.sleep(1.5 * (attempt + 1))
    assert last_err is not None
    raise last_err


def fetch_countries_meta() -> dict[str, dict[str, str]]:
    RAW.mkdir(parents=True, exist_ok=True)
    cache = RAW / "countries_meta.json"
    if cache.exists():
        raw_json = json.loads(cache.read_text(encoding="utf-8"))
    else:
        url = "https://api.worldbank.org/v2/country?format=json&per_page=400"
        data = http_get(url, timeout=40, retries=3)
        raw_json = json.loads(data.decode("utf-8"))
        cache.write_text(json.dumps(raw_json, indent=2), encoding="utf-8")

    meta_by_iso3: dict[str, dict[str, str]] = {}
    rows = raw_json[1] if isinstance(raw_json, list) and len(raw_json) > 1 else []
    for row in rows:
        iso3 = row.get("id")
        if iso3 in ALL_ISO3:
            meta_by_iso3[iso3] = {
                "name": row.get("name", iso3),
                "region": (row.get("region") or {}).get("value", ""),
                "income_level": (row.get("incomeLevel") or {}).get("value", ""),
                "capital": row.get("capitalCity", ""),
            }
    return meta_by_iso3


def fetch_indicator_latest(code: str, decimals: int) -> dict[str, dict]:
    """
    Fetch latest available value (preferring >= 2015) for all ALL_ISO3 via World Bank API v2.
    Tries the JSON indicator endpoint first; if the upstream JSON gateway returns HTTP 5xx,
    falls back to the official World Bank API v2 CSV bulk download endpoint for that indicator.
    """
    RAW.mkdir(parents=True, exist_ok=True)
    json_cache = RAW / f"{code}.json"
    csv_cache = RAW / f"{code}.csv"

    results: dict[str, dict] = {}

    if json_cache.exists():
        payload = json.loads(json_cache.read_text(encoding="utf-8"))
        for row in payload[1] or []:
            iso3 = row.get("countryiso3code")
            val = row.get("value")
            yr = row.get("date")
            if iso3 not in ALL_ISO3 or val is None or not yr:
                continue
            y_int = int(yr)
            prev = results.get(iso3)
            if prev is None or y_int > prev["year"]:
                num = int(round(float(val))) if decimals == 0 else round(float(val), decimals)
                results[iso3] = {"value": num, "year": y_int}
        if results:
            return results

    # Try live JSON API in batches
    iso_joined = ";".join(ALL_ISO3)
    json_url = (
        f"https://api.worldbank.org/v2/country/{iso_joined}/indicator/{code}"
        "?format=json&mrv=10&per_page=1000"
    )
    try:
        raw_bytes = http_get(json_url, timeout=30, retries=2)
        payload = json.loads(raw_bytes.decode("utf-8"))
        if isinstance(payload, list) and len(payload) > 1 and isinstance(payload[1], list):
            json_cache.write_text(json.dumps(payload, indent=2), encoding="utf-8")
            for row in payload[1]:
                iso3 = row.get("countryiso3code")
                val = row.get("value")
                yr = row.get("date")
                if iso3 not in ALL_ISO3 or val is None or not yr:
                    continue
                y_int = int(yr)
                prev = results.get(iso3)
                if prev is None or y_int > prev["year"]:
                    num = int(round(float(val))) if decimals == 0 else round(float(val), decimals)
                    results[iso3] = {"value": num, "year": y_int}
            if results:
                return results
    except Exception as err:
        print(f"  [wb] JSON endpoint fallback for {code} ({err}); using official API v2 CSV download")

    # Fallback: official World Bank API v2 bulk CSV zip endpoint
    if not csv_cache.exists():
        csv_url = f"https://api.worldbank.org/v2/en/indicator/{code}?downloadformat=csv"
        zip_bytes = http_get(csv_url, timeout=60, retries=3)
        with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
            data_name = next(
                (n for n in zf.namelist() if n.startswith("API_") and n.endswith(".csv")),
                None,
            )
            if not data_name:
                raise RuntimeError(f"No API_*.csv found in World Bank zip for {code}")
            csv_cache.write_bytes(zf.read(data_name))
        time.sleep(0.3)

    text = csv_cache.read_text(encoding="utf-8-sig")
    lines = text.splitlines()
    # World Bank CSVs have 4 metadata lines before header row on line 5 (index 4)
    header_idx = next(
        (i for i, ln in enumerate(lines[:10]) if '"Country Code"' in ln or "Country Code" in ln),
        4,
    )
    reader = csv.DictReader(lines[header_idx:])
    year_cols = sorted(
        [col for col in (reader.fieldnames or []) if col and col.isdigit()],
        key=int,
        reverse=True,
    )
    for row in reader:
        iso3 = (row.get("Country Code") or "").strip()
        if iso3 not in ALL_ISO3:
            continue
        for y_col in year_cols:
            raw_val = (row.get(y_col) or "").strip()
            if raw_val == "":
                continue
            fval = float(raw_val)
            num = int(round(fval)) if decimals == 0 else round(fval, decimals)
            results[iso3] = {"value": num, "year": int(y_col)}
            break

    return results


def main() -> None:
    print(f"[build_worldbank_atlas] Fetching metadata for {len(ALL_ISO3)} sovereigns...")
    country_meta = fetch_countries_meta()

    countries: dict[str, dict] = {}
    for iso3 in ALL_ISO3:
        meta = country_meta.get(iso3, {})
        membership = [g for g, members in GROUPS.items() if iso3 in members]
        countries[iso3] = {
            "iso3": iso3,
            "name": meta.get("name", iso3),
            "region": meta.get("region", ""),
            "income_level": meta.get("income_level", ""),
            "capital": meta.get("capital", ""),
            "groups": sorted(membership),
            "indicators": {},
        }

    for ind in INDICATORS:
        code = ind["code"]
        print(f"[build_worldbank_atlas] Fetching {code} ({ind['label']})...")
        latest_by_iso = fetch_indicator_latest(code, ind["round"])
        for iso3 in ALL_ISO3:
            hit = latest_by_iso.get(iso3)
            if hit is not None:
                countries[iso3]["indicators"][code] = {
                    "code": code,
                    "label": ind["label"],
                    "value": hit["value"],
                    "year": hit["year"],
                    "unit": ind["unit"],
                    "attribution": ATTRIBUTION,
                }

    out_doc = {
        "meta": {
            "source": "World Bank Open Data API v2",
            "source_id": "src_worldbank_open_data",
            "licence": "CC BY 4.0",
            "licence_class": "cc_by",
            "attribution": ATTRIBUTION,
            "url": "https://data.worldbank.org/",
            "groups": {k: sorted(v) for k, v in GROUPS.items()},
            "iso3_count": len(ALL_ISO3),
            "indicator_codes": [ind["code"] for ind in INDICATORS],
        },
        "countries": countries,
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(out_doc, indent=2, sort_keys=True, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    ind_count = sum(len(c["indicators"]) for c in countries.values())
    print(
        f"[build_worldbank_atlas] wrote {OUT} ({OUT.stat().st_size // 1024} KB): "
        f"{len(countries)} countries, {ind_count} indicator values"
    )


if __name__ == "__main__":
    main()
