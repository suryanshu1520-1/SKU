"""
Build public/assets/globe/earth_albedo_4k.jpg: the globe's base picture at 4096x2048.

Source: NASA Blue Marble Next Generation with shaded relief and bathymetry (public domain), level 3
of NASA GIBS' EPSG:4326 500 m tile set: 10 x 5 tiles of 512 px, kept in scripts/globe/raw/nasa_gibs/z3/.

The toning here is the same as `tarkTone` in src/components/globe/globeTiles.tsx. The page streams
finer tiles of the same picture up close, so the two must match or their edges will show.

Run: python scripts/globe/build_albedo_4k.py
"""

import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
TILES = ROOT / "scripts" / "globe" / "raw" / "nasa_gibs" / "z3"
OUT = ROOT / "public" / "assets" / "globe" / "earth_albedo_4k.jpg"
URL = "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_ShadedRelief_Bathymetry/default/500m/3/{y}/{x}.jpeg"

SEA_AT = [0.0, 0.058, 0.160, 0.256, 0.344, 0.430]
SEA = np.array(
    [[0.003, 0.020, 0.055], [0.005, 0.037, 0.088], [0.014, 0.065, 0.149], [0.025, 0.087, 0.186], [0.047, 0.144, 0.262], [0.089, 0.278, 0.434]]
)


def tile(xy):
    x, y = xy
    f = TILES / f"{y}_{x}.jpg"
    if not f.exists():
        f.write_bytes(urllib.request.urlopen(URL.format(x=x, y=y), timeout=30).read())
    return xy, Image.open(f).convert("RGB")


def tone(c: np.ndarray) -> np.ndarray:
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    lum = (0.299 * r + 0.587 * g + 0.114 * b)[..., None]
    land = np.clip(lum + (c - lum) * 0.82, 0, 1) ** 0.9
    s = 0.35 * g + 0.65 * b
    sea = np.stack([np.interp(s, SEA_AT, SEA[:, k]) for k in range(3)], axis=-1)
    w = np.clip(((b - r) / (b + 0.02) - 0.3) / 0.3, 0, 1)
    w = (w * w * (3 - 2 * w))[..., None]
    return land * (1 - w) + sea * w


def main():
    TILES.mkdir(parents=True, exist_ok=True)
    world = Image.new("RGB", (5120, 2560))
    with ThreadPoolExecutor(6) as ex:
        for (x, y), im in ex.map(tile, [(x, y) for y in range(5) for x in range(10)]):
            world.paste(im, (x * 512, y * 512))
    rgb = tone(np.asarray(world, dtype=np.float32) / 255.0)
    out = Image.fromarray(np.clip(rgb * 255 + 0.5, 0, 255).astype(np.uint8)).resize((4096, 2048), Image.Resampling.LANCZOS)
    out.save(OUT, quality=88, optimize=True, progressive=True)
    print(f"[build_albedo_4k] wrote {OUT} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
