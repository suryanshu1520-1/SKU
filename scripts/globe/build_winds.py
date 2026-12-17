"""
Build public/assets/globe/winds.json: long-term monthly mean near-surface wind (u, v in m/s)
from the NCEP/NCAR Reanalysis 1, sigma 0.995 level, 1991-2020 climatology (NOAA PSL; public domain).

Fetched as ASCII through PSL's OPeNDAP server (the .nc files are HDF5 and need no extra
Python packages this way), cached in scripts/globe/raw/ncep/, then thinned to a 5-degree grid.

    python scripts/globe/build_winds.py
"""
import json
import os
import re
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw", "ncep")
OUT = os.path.join(HERE, "..", "..", "public", "assets", "globe", "winds.json")
BASE = "https://psl.noaa.gov/thredds/dodsC/Datasets/ncep.reanalysis.derived/surface/{v}wnd.sig995.mon.ltm.1991-2020.nc.ascii?{v}wnd%5B0:1:11%5D%5B0:1:72%5D%5B0:1:143%5D"
STEP = 2  # native grid is 2.5 degrees; keep every 2nd point -> 5 degrees
LAT_MAX = 70


def fetch(var: str) -> str:
    os.makedirs(RAW, exist_ok=True)
    path = os.path.join(RAW, f"{var}wnd.sig995.mon.ltm.1991-2020.ascii.txt")
    if not os.path.exists(path):
        with urllib.request.urlopen(BASE.format(v=var), timeout=300) as r:
            data = r.read().decode("utf-8")
        with open(path, "w", encoding="utf-8") as f:
            f.write(data)
    with open(path, encoding="utf-8") as f:
        return f.read()


def parse(text: str, var: str):
    """Returns grid[month][latIdx][lonIdx] plus the lat and lon axes."""
    body = text.split("---------------------------------------------", 1)[1]
    grid = [[[0.0] * 144 for _ in range(73)] for _ in range(12)]
    for m, la, vals in re.findall(r"^\[(\d+)\]\[(\d+)\], (.+)$", body, flags=re.M):
        row = [float(x) for x in vals.split(",")]
        if len(row) == 144:
            grid[int(m)][int(la)] = row
    lat = [float(x) for x in re.search(rf"{var}wnd\.lat\[73\]\s*\n(.+)", body).group(1).split(",")]
    lon = [float(x) for x in re.search(rf"{var}wnd\.lon\[144\]\s*\n(.+)", body).group(1).split(",")]
    return grid, lat, lon


def main():
    u, lat, lon = parse(fetch("u"), "u")
    v, _, _ = parse(fetch("v"), "v")
    lat_idx = [i for i in range(0, 73, STEP) if abs(lat[i]) <= LAT_MAX]
    lats = [lat[i] for i in lat_idx]
    lon_idx = list(range(0, 144, STEP))
    lons = [lon[i] if lon[i] <= 180 else lon[i] - 360 for i in lon_idx]
    order = sorted(range(len(lon_idx)), key=lambda k: lons[k])
    lon_idx = [lon_idx[k] for k in order]
    lons = [lons[k] for k in order]
    months = []
    for m in range(12):
        months.append({
            "u": [[round(u[m][i][j], 1) for j in lon_idx] for i in lat_idx],
            "v": [[round(v[m][i][j], 1) for j in lon_idx] for i in lat_idx],
        })
    out = {
        "source": "NCEP/NCAR Reanalysis 1, sigma 0.995 monthly long-term mean 1991-2020, NOAA PSL (public domain)",
        "lats": lats,
        "lons": lons,
        "months": months,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"wrote {OUT}: {len(lats)} lats x {len(lons)} lons x 12 months, {os.path.getsize(OUT)//1024} KB")


if __name__ == "__main__":
    main()
