"""
Build public/assets/globe/modern_series.json from open US Govt / CC0 time series (1950-2025+):
  1. NOAA CPC Detrended Niño 3.4 Index (detrend.nino34.ascii.txt, US Govt Public Domain)
  2. NOAA GML Mauna Loa Atmospheric CO2 (co2_annmean_mlo.txt & co2_mm_mlo.txt, US Govt Public Domain)
  3. NASA GISS Surface Temperature Analysis GISTEMP v4 (GLB.Ts+dSST.csv, CC0 / US Govt Public Domain)

Caches raw downloads in scripts/globe/raw/modern_series/ (gitignored).

Run:
    python -X utf8 scripts/globe/build_modern_series.py
"""

import csv
import json
import time
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "scripts" / "globe" / "raw" / "modern_series"
OUT = ROOT / "public" / "assets" / "globe" / "modern_series.json"

URLS = {
    "cpc_nino34": "https://www.cpc.ncep.noaa.gov/data/indices/detrend.nino34.ascii.txt",
    "gml_co2_ann": "https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_annmean_mlo.txt",
    "gml_co2_mm": "https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.txt",
    "nasa_gistemp": "https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv",
}

MONTHS_CSV = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def fetch_cached(key: str, url: str, filename: str) -> str:
    RAW.mkdir(parents=True, exist_ok=True)
    cache = RAW / filename
    if cache.exists():
        return cache.read_text(encoding="utf-8")
    last_err: Exception | None = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "TarkGlobeETL/1.0 (+https://github.com/suryanshu1520-1/tark)"},
            )
            with urllib.request.urlopen(req, timeout=40) as resp:
                txt = resp.read().decode("utf-8", errors="replace")
            cache.write_text(txt, encoding="utf-8")
            time.sleep(0.3)
            return txt
        except Exception as err:
            last_err = err
            time.sleep(1.5 * (attempt + 1))
    assert last_err is not None
    raise RuntimeError(f"Failed fetch for {key} ({url}): {last_err}")


def parse_cpc_nino34(text: str) -> dict[tuple[int, int], float]:
    monthly: dict[tuple[int, int], float] = {}
    for line in text.splitlines():
        parts = line.split()
        if len(parts) < 5 or not parts[0].isdigit():
            continue
        yr = int(parts[0])
        mon = int(parts[1])
        anom = float(parts[4])
        if yr >= 1950 and 1 <= mon <= 12:
            monthly[(yr, mon)] = round(anom, 2)
    return monthly


def parse_gml_co2_annual(text: str) -> dict[int, tuple[float, float | None]]:
    out: dict[int, tuple[float, float | None]] = {}
    for line in text.splitlines():
        s = line.strip()
        if not s or s.startswith("#"):
            continue
        parts = s.split()
        if len(parts) >= 2 and parts[0].isdigit():
            yr = int(parts[0])
            mean = float(parts[1])
            unc = float(parts[2]) if len(parts) >= 3 else None
            if mean > 0:
                out[yr] = (round(mean, 2), round(unc, 2) if unc is not None and unc >= 0 else None)
    return out


def parse_gml_co2_monthly(text: str) -> dict[tuple[int, int], float]:
    out: dict[tuple[int, int], float] = {}
    for line in text.splitlines():
        s = line.strip()
        if not s or s.startswith("#"):
            continue
        parts = s.split()
        if len(parts) >= 4 and parts[0].isdigit() and parts[1].isdigit():
            yr, mon = int(parts[0]), int(parts[1])
            avg = float(parts[3])
            if avg > 0:
                out[(yr, mon)] = round(avg, 2)
    return out


def _opt_float(raw: str | None) -> float | None:
    if raw is None:
        return None
    s = raw.strip()
    if not s or "*" in s:
        return None
    return round(float(s), 2)


def parse_gistemp(text: str) -> tuple[dict[int, dict[str, float | None]], dict[tuple[int, int], float]]:
    lines = text.splitlines()
    hdr_idx = next((i for i, ln in enumerate(lines[:5]) if ln.startswith("Year,")), 1)
    reader = csv.DictReader(lines[hdr_idx:])
    annual: dict[int, dict[str, float | None]] = {}
    monthly: dict[tuple[int, int], float] = {}
    for row in reader:
        yr_raw = (row.get("Year") or "").strip()
        if not yr_raw.isdigit():
            continue
        yr = int(yr_raw)
        if yr < 1950:
            continue
        annual[yr] = {
            "jd": _opt_float(row.get("J-D")),
            "djf": _opt_float(row.get("DJF")),
            "mam": _opt_float(row.get("MAM")),
            "jja": _opt_float(row.get("JJA")),
            "son": _opt_float(row.get("SON")),
        }
        for m_idx, m_col in enumerate(MONTHS_CSV, start=1):
            val = _opt_float(row.get(m_col))
            if val is not None:
                monthly[(yr, m_idx)] = val
    return annual, monthly


def avg_or_none(vals: list[float | None]) -> float | None:
    clean = [v for v in vals if v is not None]
    if not clean:
        return None
    res = round(sum(clean) / len(clean), 2)
    return 0.0 if res == 0 else res


def main() -> None:
    print("[build_modern_series] Fetching NOAA CPC Niño 3.4, NOAA GML CO2, NASA GISS GISTEMP v4...")
    cpc_txt = fetch_cached("cpc_nino34", URLS["cpc_nino34"], "detrend.nino34.ascii.txt")
    co2_ann_txt = fetch_cached("gml_co2_ann", URLS["gml_co2_ann"], "co2_annmean_mlo.txt")
    co2_mm_txt = fetch_cached("gml_co2_mm", URLS["gml_co2_mm"], "co2_mm_mlo.txt")
    gistemp_txt = fetch_cached("nasa_gistemp", URLS["nasa_gistemp"], "GLB.Ts+dSST.csv")

    nino_m = parse_cpc_nino34(cpc_txt)
    co2_a = parse_gml_co2_annual(co2_ann_txt)
    co2_m = parse_gml_co2_monthly(co2_mm_txt)
    gist_a, gist_m = parse_gistemp(gistemp_txt)

    all_years = sorted(
        {y for (y, _) in nino_m} | set(co2_a.keys()) | set(gist_a.keys())
    )
    all_years = [y for y in all_years if 1950 <= y <= 2025]

    annual_rows = []
    for yr in all_years:
        nino_all = [nino_m.get((yr, m)) for m in range(1, 13)]
        nino_djf = [nino_m.get((yr - 1, 12)), nino_m.get((yr, 1)), nino_m.get((yr, 2))]
        nino_jjas = [nino_m.get((yr, m)) for m in (6, 7, 8, 9)]
        nino_son = [nino_m.get((yr, m)) for m in (9, 10, 11)]
        jjas_mean = avg_or_none(nino_jjas)
        son_mean = avg_or_none(nino_son)
        ref_val = son_mean if son_mean is not None else jjas_mean
        if ref_val is None:
            enso_tag = "unknown"
        elif ref_val >= 0.5:
            enso_tag = "el_nino"
        elif ref_val <= -0.5:
            enso_tag = "la_nina"
        else:
            enso_tag = "neutral"

        co2_entry = co2_a.get(yr)
        gist_entry = gist_a.get(yr, {})

        annual_rows.append({
            "year": yr,
            "nino34_ann_c": avg_or_none(nino_all),
            "nino34_djf_c": avg_or_none(nino_djf),
            "nino34_jjas_c": jjas_mean,
            "nino34_son_c": son_mean,
            "enso_state": enso_tag,
            "co2_ppm": co2_entry[0] if co2_entry else None,
            "co2_unc_ppm": co2_entry[1] if co2_entry else None,
            "gistemp_jd_c": gist_entry.get("jd"),
            "gistemp_djf_c": gist_entry.get("djf"),
            "gistemp_mam_c": gist_entry.get("mam"),
            "gistemp_jja_c": gist_entry.get("jja"),
            "gistemp_son_c": gist_entry.get("son"),
        })

    monthly_rows = []
    ym_keys = sorted(
        {(y, m) for (y, m) in (set(nino_m.keys()) | set(co2_m.keys()) | set(gist_m.keys())) if 1950 <= y <= 2025}
    )
    for yr, mon in ym_keys:
        monthly_rows.append({
            "ym": f"{yr:04d}-{mon:02d}",
            "year": yr,
            "month": mon,
            "nino34_anom_c": nino_m.get((yr, mon)),
            "co2_ppm": co2_m.get((yr, mon)),
            "gistemp_c": gist_m.get((yr, mon)),
        })

    doc = {
        "meta": {
            "title": "Modern Earth-System Time Series (1950–2025)",
            "range_years": [all_years[0], all_years[-1]],
            "licence": "US Government Public Domain / CC0",
            "licence_class": "public_domain",
            "attribution": "NOAA Climate Prediction Center (CPC), NOAA Global Monitoring Laboratory (GML), and NASA Goddard Institute for Space Studies (GISS)",
            "sources": [
                {
                    "id": "src_noaa_cpc_nino34",
                    "name": "NOAA CPC Detrended Niño 3.4 Index (1950–present)",
                    "url": URLS["cpc_nino34"],
                    "publisher": "NOAA Climate Prediction Center",
                    "licence": "US Government Public Domain",
                    "licence_class": "public_domain",
                },
                {
                    "id": "src_noaa_gml_co2",
                    "name": "NOAA GML Mauna Loa Atmospheric CO2 (ppm)",
                    "url": URLS["gml_co2_ann"],
                    "publisher": "NOAA Global Monitoring Laboratory",
                    "licence": "US Government Public Domain",
                    "licence_class": "public_domain",
                },
                {
                    "id": "src_nasa_giss_gistemp",
                    "name": "NASA GISS Surface Temperature Analysis (GISTEMP v4, 1951–1980 baseline)",
                    "url": URLS["nasa_gistemp"],
                    "publisher": "NASA Goddard Institute for Space Studies",
                    "licence": "CC0 / US Government Public Domain",
                    "licence_class": "cc0",
                },
            ],
        },
        "annual": annual_rows,
        "monthly": monthly_rows,
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(doc, indent=2, sort_keys=True, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(
        f"[build_modern_series] wrote {OUT} ({OUT.stat().st_size // 1024} KB): "
        f"{len(annual_rows)} annual rows ({all_years[0]}–{all_years[-1]}), {len(monthly_rows)} monthly rows"
    )


if __name__ == "__main__":
    main()
