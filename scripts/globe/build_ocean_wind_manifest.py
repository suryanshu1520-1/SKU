"""
Build public/assets/globe/ocean_wind_climatology.json:
  1. NCEP/NCAR Reanalysis 1 monthly long-term mean 1991-2020 upper-level winds (uwnd, vwnd)
     at 250 hPa (NOAA PSL, US Govt Public Domain), downsampled to a 5-degree 12-month grid
     for the `air_curtain` (X8) jet-stream depiction tool.
  2. Machine-readable bulk-dataset attribution & licence manifest for `living_flow` (X7),
     documenting ERA5 (CC BY 4.0) and Copernicus Marine Service (free w/ attribution until 2028-06-30),
     while explicitly excluding restricted datasets (RAPID AMOC, BoM IOD/SAM).

Caches raw OPeNDAP ASCII in scripts/globe/raw/ncep/ (gitignored).

Run:
    python -X utf8 scripts/globe/build_ocean_wind_manifest.py
"""

import json
import re
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "scripts" / "globe" / "raw" / "ncep"
OUT = ROOT / "public" / "assets" / "globe" / "ocean_wind_climatology.json"

# Level index 8 corresponds to 250.0 hPa in NCEP/NCAR Reanalysis 1 pressure levels:
# [1000, 925, 850, 700, 600, 500, 400, 300, 250, 200, 150, 100, 70, 50, 30, 20, 10]
LEVEL_INDEX_250HPA = 8
BASE_URL = (
    "https://psl.noaa.gov/thredds/dodsC/Datasets/ncep.reanalysis.derived/pressure/"
    "{v}wnd.mon.ltm.1991-2020.nc.ascii?{v}wnd%5B0:1:11%5D%5B"
    + str(LEVEL_INDEX_250HPA)
    + ":1:"
    + str(LEVEL_INDEX_250HPA)
    + "%5D%5B0:1:72%5D%5B0:1:143%5D"
)

STEP = 2  # 2.5 deg native -> 5 deg grid
LAT_MAX = 75

BULK_DATASETS_MANIFEST = [
    {
        "id": "manifest_ncep_250hpa_ltm",
        "name": "NOAA PSL NCEP/NCAR Reanalysis 1 (250 hPa Monthly LTM 1991–2020)",
        "tool": "air_curtain",
        "roadmap_item": "X8",
        "bundled": True,
        "licence": "US Government Public Domain",
        "licence_class": "public_domain",
        "attribution": "NCEP/NCAR Reanalysis 1 data provided by the NOAA Physical Sciences Laboratory (PSL), Boulder, Colorado, USA.",
        "url": "https://psl.noaa.gov/data/gridded/data.ncep.reanalysis.derived.pressure.html",
        "variables": ["uwnd (250 hPa, m/s)", "vwnd (250 hPa, m/s)"],
        "grid": "5 deg (31 lats x 72 lons x 12 months)",
        "notes": "Captures Subtropical Westerly Jet (STJ), Polar-Front Jet, and Tropical Easterly Jet (TEJ) seasonal migration across the Himalaya.",
    },
    {
        "id": "manifest_ncep_surface_winds",
        "name": "NOAA PSL NCEP/NCAR Reanalysis 1 (Surface Sigma 0.995 Monthly LTM 1991–2020)",
        "tool": "sail_it_yourself",
        "roadmap_item": "X7",
        "bundled": True,
        "bundled_asset": "/assets/globe/winds.json",
        "licence": "US Government Public Domain",
        "licence_class": "public_domain",
        "attribution": "NCEP/NCAR Reanalysis 1 data provided by the NOAA Physical Sciences Laboratory (PSL), Boulder, Colorado, USA.",
        "url": "https://psl.noaa.gov/data/gridded/data.ncep.reanalysis.derived.surface.html",
        "variables": ["uwnd (sigma 0.995, m/s)", "vwnd (sigma 0.995, m/s)"],
        "grid": "5 deg (29 lats x 72 lons x 12 months)",
        "notes": "Already bundled in winds.json for Sail it yourself and Living flow surface wind baseline.",
    },
    {
        "id": "manifest_era5_monthly_reanalysis",
        "name": "Copernicus Climate Change Service (C3S) ERA5 Monthly & Hourly Reanalysis",
        "tool": "living_flow",
        "roadmap_item": "X7",
        "bundled": False,
        "licence": "CC BY 4.0 (Copernicus / ECMWF)",
        "licence_class": "cc_by",
        "attribution": "Contains modified Copernicus Climate Change Service information; neither the European Commission nor ECMWF is responsible for any use that may be made of the Copernicus information or data it contains.",
        "url": "https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels-monthly-means",
        "variables": ["10m u-component of wind (u10)", "10m v-component of wind (v10)", "250 hPa u/v wind"],
        "notes": "Bulk multi-GB archive documented here without raw repo bundling; paid-tier safe under CC BY 4.0 with mandatory attribution.",
    },
    {
        "id": "manifest_copernicus_marine_glorys",
        "name": "Copernicus Marine Service Global Ocean Physics Reanalysis (GLORYS12V1)",
        "tool": "living_flow",
        "roadmap_item": "X7",
        "bundled": False,
        "licence": "Free with mandatory attribution until 2028-06-30 (Copernicus Marine Service Terms)",
        "licence_class": "cc_by",
        "valid_until": "2028-06-30",
        "attribution": "Generated using E.U. Copernicus Marine Service Information (https://doi.org/10.48670/moi-00021).",
        "url": "https://data.marine.copernicus.eu/product/GLOBAL_MULTIYEAR_PHY_001_030/description",
        "variables": ["eastward_sea_water_velocity (uo)", "northward_sea_water_velocity (vo)"],
        "notes": "Bulk global ocean current archive for Living flow (Somali Current reversal, Agulhas, Gulf Stream, Kuroshio, ACC, Indonesian Throughflow). Explicitly replaces restricted RAPID AMOC raw array.",
    },
]


def fetch_var(var: str) -> str:
    RAW.mkdir(parents=True, exist_ok=True)
    cache = RAW / f"{var}wnd.250hpa.mon.ltm.1991-2020.ascii.txt"
    if cache.exists():
        return cache.read_text(encoding="utf-8")

    url = BASE_URL.format(v=var)
    last_err: Exception | None = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "TarkGlobeETL/1.0 (+https://github.com/suryanshu1520-1/tark)"},
            )
            with urllib.request.urlopen(req, timeout=180) as resp:
                txt = resp.read().decode("utf-8")
            cache.write_text(txt, encoding="utf-8")
            time.sleep(0.3)
            return txt
        except Exception as err:
            last_err = err
            time.sleep(2.0 * (attempt + 1))
    assert last_err is not None
    raise RuntimeError(f"Failed NOAA PSL fetch for {var}wnd 250 hPa: {last_err}")


def parse_psl_4d(text: str, var: str):
    body = text.split("---------------------------------------------", 1)[1]
    grid = [[[0.0] * 144 for _ in range(73)] for _ in range(12)]
    matched_rows = 0
    for m, _lvl, la, vals in re.findall(r"^\[(\d+)\]\[(\d+)\]\[(\d+)\],\s*(.+)$", body, flags=re.M):
        row = [float(x) for x in vals.split(",")]
        if len(row) == 144:
            grid[int(m)][int(la)] = row
            matched_rows += 1
    if matched_rows != 12 * 73:
        raise ValueError(f"Expected {12 * 73} rows for {var}wnd 250 hPa, parsed {matched_rows}")

    lat_m = re.search(rf"{var}wnd\.lat\[73\]\s*\n(.+)", body)
    lon_m = re.search(rf"{var}wnd\.lon\[144\]\s*\n(.+)", body)
    if not lat_m or not lon_m:
        raise ValueError(f"Could not locate lat/lon axes in PSL response for {var}wnd")
    lat = [float(x) for x in lat_m.group(1).split(",")]
    lon = [float(x) for x in lon_m.group(1).split(",")]
    return grid, lat, lon


def main() -> None:
    print("[build_ocean_wind_manifest] Fetching NOAA PSL NCEP/NCAR 250 hPa uwnd & vwnd...")
    u, lat, lon = parse_psl_4d(fetch_var("u"), "u")
    v, _, _ = parse_psl_4d(fetch_var("v"), "v")

    lat_idx = [i for i in range(0, 73, STEP) if abs(lat[i]) <= LAT_MAX]
    lats = [round(lat[i], 2) for i in lat_idx]

    lon_idx = list(range(0, 144, STEP))
    lons_raw = [lon[i] if lon[i] <= 180 else lon[i] - 360 for i in lon_idx]
    order = sorted(range(len(lon_idx)), key=lambda k: lons_raw[k])
    lon_idx = [lon_idx[k] for k in order]
    lons = [round(lons_raw[k], 2) for k in order]

    months = []
    for m in range(12):
        months.append({
            "u": [[round(u[m][i][j], 1) for j in lon_idx] for i in lat_idx],
            "v": [[round(v[m][i][j], 1) for j in lon_idx] for i in lat_idx],
        })

    doc = {
        "meta": {
            "source": "NCEP/NCAR Reanalysis 1, 250 hPa monthly long-term mean 1991–2020, NOAA PSL",
            "source_id": "src_ncep_250hpa_ltm",
            "level_hpa": 250,
            "units": "m/s",
            "licence": "US Government Public Domain",
            "licence_class": "public_domain",
            "attribution": "NCEP/NCAR Reanalysis 1 data provided by the NOAA PSL, Boulder, Colorado, USA.",
            "url": "https://psl.noaa.gov/data/gridded/data.ncep.reanalysis.derived.pressure.html",
        },
        "lats": lats,
        "lons": lons,
        "months": months,
        "bulk_datasets_manifest": BULK_DATASETS_MANIFEST,
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(doc, separators=(",", ":"), sort_keys=True, ensure_ascii=False),
        encoding="utf-8",
    )
    print(
        f"[build_ocean_wind_manifest] wrote {OUT} ({OUT.stat().st_size // 1024} KB): "
        f"{len(lats)} lats x {len(lons)} lons x 12 months at 250 hPa + {len(BULK_DATASETS_MANIFEST)} bulk manifest entries"
    )


if __name__ == "__main__":
    main()
