"""
Build public/assets/globe/ground/: the sharp ground picture for close views, served by Tark itself.

Source: NASA Blue Marble Next Generation with shaded relief and bathymetry (public domain), from NASA
GIBS' EPSG:4326 500 m tile set. Originals are kept in scripts/globe/raw/nasa_gibs/tiles/ (git-ignored).

  level 4  ~3.9 km a pixel   whole world
  level 5  ~2.0 km a pixel   wherever there is land or a detailed sea floor
  level 6  ~1.0 km a pixel   the same
  level 7  ~0.5 km a pixel   South Asia only

Tiles are not toned here: the globe shader does it (tarkTone in globeTiles.tsx). index.json lists the
tiles that exist, so the page never asks for one that does not.

Run: python scripts/globe/build_ground_tiles.py
"""

import json
import shutil
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "scripts" / "globe" / "raw" / "nasa_gibs" / "tiles"
OUT = ROOT / "public" / "assets" / "globe" / "ground"
URL = "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_ShadedRelief_Bathymetry/default/500m/{z}/{y}/{x}.jpeg"
QUALITY = {4: 80, 5: 74, 6: 70, 7: 70}
SOUTH_ASIA = (4.5, 38.5, 60.0, 99.0)  # lat0, lat1, lon0, lon1
SOUTHERN_LIMIT = -60.0  # Antarctica stays at level 4


def cols(z):
    return 10 * 2 ** (z - 3)


def raw(t):
    z, x, y = t
    return RAW / str(z) / f"{y}_{x}.jpg"


def fetch(level):
    """Download what is missing. curl reuses its connections, which is many times faster here."""
    for _ in range(4):
        todo = [t for t in level if not raw(t).exists()]
        if not todo:
            return
        part = {t: raw(t).with_suffix(".part") for t in todo}
        lines = [f'url = "{URL.format(z=t[0], x=t[1], y=t[2])}"\noutput = "{f.as_posix()}"' for t, f in part.items()]
        subprocess.run(
            ["curl", "-sS", "--fail", "--parallel", "--parallel-max", "10", "--max-time", "60", "--retry", "2", "-K", "-"],
            input="\n".join(lines), text=True, check=False,
        )
        for t, f in part.items():
            try:
                Image.open(f).load()
                f.replace(raw(t))
            except Exception:
                f.unlink(missing_ok=True)
    raise SystemExit(f"{sum(not raw(t).exists() for t in level)} tiles could not be downloaded")


def worth_keeping(im):
    """Land, or a sea floor with something to see. Plain deep sea looks the same in the base picture."""
    c = np.asarray(im.resize((128, 128), Image.Resampling.BOX), dtype=np.float32) / 255
    sea = (c[..., 2] - c[..., 0]) / (c[..., 2] + 0.02) > 0.45
    return (~sea).mean() > 0.002 or c[..., 2].std() > 0.07


def make(t):
    z, x, y = t
    im = Image.open(raw(t)).convert("RGB")
    if z > 4 and not worth_keeping(im):
        return t, 0
    f = OUT / str(z) / str(y) / f"{x}.webp"
    f.parent.mkdir(parents=True, exist_ok=True)
    im.save(f, "WEBP", quality=QUALITY[z], method=5)
    return t, f.stat().st_size


def children(t):
    z, x, y = t
    return [(z + 1, 2 * x + i, 2 * y + j) for i in (0, 1) for j in (0, 1)]


def box(t):
    z, x, y = t
    span = 360 / cols(z)
    return 90 - (y + 1) * span, 90 - y * span, x * span - 180, (x + 1) * span - 180


def main():
    if OUT.exists():
        shutil.rmtree(OUT)  # only ever holds this script's output
    index, total = {}, 0
    level = [(4, x, y) for y in range(cols(4) // 2) for x in range(cols(4))]
    for z in (4, 5, 6, 7):
        (RAW / str(z)).mkdir(parents=True, exist_ok=True)
        t0 = time.time()
        fetch(level)
        with ThreadPoolExecutor(6) as ex:
            done = [(t, s) for t, s in ex.map(make, level) if s]
        size = sum(s for _, s in done)
        total += size
        index[z] = sorted(y * cols(z) + x for (_, x, y), _ in done)
        print(f"level {z}: {len(done)} of {len(level)} tiles, {size / 1e6:.1f} MB, {time.time() - t0:.0f} s", flush=True)
        level = [c for t, _ in done for c in children(t) if box(c)[1] > SOUTHERN_LIMIT]
        if z == 6:
            la0, la1, lo0, lo1 = SOUTH_ASIA
            level = [c for c in level if (b := box(c)) and b[1] > la0 and b[0] < la1 and b[3] > lo0 and b[2] < lo1]
    # Runs of neighbouring tiles as [first gap, length, gap, length, ...]
    packed = {}
    for z, ids in index.items():
        runs, at, i = [], 0, 0
        while i < len(ids):
            j = i
            while j + 1 < len(ids) and ids[j + 1] == ids[j] + 1:
                j += 1
            runs += [ids[i] - at, j - i + 1]
            at = ids[j] + 1
            i = j + 1
        packed[z] = runs
    (OUT / "index.json").write_text(json.dumps(packed, separators=(",", ":")), encoding="utf-8")
    print(f"total {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
