"""
Build public/assets/globe/earth_albedo_4k.jpg: the globe's colour map at 4096x2048.

The GLB's packed albedo is 2048x1024 (~20 km a pixel), painted from a 1:110m land outline and
an elevation colour ramp that turns lowland plains navy, so land and sea read alike up close.
This map keeps the GLB untouched and is swapped in at runtime. It uses:
  * true land colour from the 4K Blue Marble (deserts tan, forests green, snow on high peaks),
    gently toned so it sits with Tark's navy ocean;
  * 4K relief shading from elev_bump_4k;
  * a crisp coastline cut from Natural Earth 1:10m countries (India point of view) and big lakes;
  * the existing Tark bathymetry ramp for the oceans.

Run: python scripts/globe/build_albedo_4k.py
"""

import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "scripts" / "globe" / "raw"
OUT = ROOT / "public" / "assets" / "globe" / "earth_albedo_4k.jpg"
W, H = 4096, 2048
SS = 2  # supersample the land mask for anti-aliased coasts


def land_mask() -> np.ndarray:
    img = Image.new("L", (W * SS, H * SS), 0)
    draw = ImageDraw.Draw(img)

    def px(lon, lat):
        return ((lon + 180.0) / 360.0 * W * SS, (90.0 - lat) / 180.0 * H * SS)

    def polys(geom):
        if geom["type"] == "Polygon":
            return [geom["coordinates"]]
        if geom["type"] == "MultiPolygon":
            return geom["coordinates"]
        return []

    countries = json.loads((RAW / "naturalearth" / "ne_10m_admin_0_countries_ind.geojson").read_text(encoding="utf-8"))
    for f in countries["features"]:
        for poly in polys(f["geometry"]):
            draw.polygon([px(x, y) for x, y in poly[0]], fill=255)
            for hole in poly[1:]:
                draw.polygon([px(x, y) for x, y in hole], fill=0)
    lakes = json.loads((RAW / "naturalearth" / "ne_50m_lakes.geojson").read_text(encoding="utf-8"))
    for f in lakes["features"]:
        if (f["properties"].get("scalerank") or 9) > 4:
            continue
        for poly in polys(f["geometry"]):
            draw.polygon([px(x, y) for x, y in poly[0]], fill=0)
    img = img.resize((W, H), Image.Resampling.LANCZOS)
    return np.asarray(img, dtype=np.float32) / 255.0


def main():
    bm = np.asarray(Image.open(RAW / "earth_blue_marble.jpg").convert("RGB").resize((W, H), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    bump = np.asarray(Image.open(RAW / "elev_bump_4k.jpg").convert("L").resize((W, H), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    topo = np.asarray(Image.open(RAW / "earth_topology.png").convert("L").resize((W, H), Image.Resampling.BICUBIC), dtype=np.float32) / 255.0

    land = land_mask()
    hard = land > 0.5

    # ── Relief shading (4K) ──────────────────────────────────────────────
    elev = 0.6 * bump + 0.4 * topo
    elev = np.asarray(Image.fromarray((elev * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)), dtype=np.float32) / 255.0
    dy, dx = np.gradient(elev)
    slope = np.hypot(dx, dy) * 38.0
    aspect = np.arctan2(-dy, dx)
    zen, az = math.radians(50.0), math.radians(315.0)
    hs = math.cos(zen) / np.sqrt(1 + slope**2) + math.sin(zen) * slope / np.sqrt(1 + slope**2) * np.cos(az - aspect)
    hs = np.clip(hs, 0.35, 1.25)

    # ── Land: true colour, toned ─────────────────────────────────────────
    lum = (0.299 * bm[..., 0] + 0.587 * bm[..., 1] + 0.114 * bm[..., 2])[..., None]
    sat = 0.82
    land_rgb = lum + (bm - lum) * sat
    land_rgb = np.power(np.clip(land_rgb, 0, 1), 0.9) * 1.06  # lift the dark Blue Marble land a touch
    # Warm the highlands slightly so plateaus read as rock, not plastic
    high = np.clip((elev - 0.45) / 0.4, 0, 1)[..., None]
    land_rgb = land_rgb * (1 - 0.25 * high) + np.array([0.62, 0.56, 0.47]) * 0.25 * high
    land_rgb = land_rgb * (0.7 + 0.32 * hs[..., None])

    # ── Ocean: Tark bathymetry ramp ──────────────────────────────────────
    bathy = 0.35 * bm[..., 1] + 0.65 * bm[..., 2]
    bathy = np.where(bm[..., 0] > 0.45, 0.22, bathy)
    sig = 0.78 * bathy + 0.22 * topo
    ov = sig[~hard]
    lo, hi = np.percentile(ov, 0.3), np.percentile(ov, 96.5)
    t = np.clip((sig - lo) / max(1e-4, hi - lo), 0, 1)
    stops = np.array([0.0, 0.30, 0.58, 0.82, 0.96, 1.0])
    cols = np.array([[2, 9, 22], [4, 18, 40], [7, 22, 48], [11, 36, 68], [16, 54, 92], [24, 76, 118]], dtype=np.float32) / 255.0
    ocean_rgb = np.stack([np.interp(t, stops, cols[:, c]) for c in range(3)], axis=-1)
    ocean_rgb = ocean_rgb * (0.86 + 0.18 * hs[..., None])

    a = land[..., None]
    rgb = land_rgb * a + ocean_rgb * (1 - a)

    # A fine, quiet shoreline: one pixel of shelf colour just offshore
    edge = np.asarray(Image.fromarray((land * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)), dtype=np.float32) / 255.0 - land
    shore = np.clip(edge, 0, 1)[..., None]
    rgb = rgb * (1 - 0.35 * shore) + np.array([0.13, 0.42, 0.52]) * 0.35 * shore

    out = Image.fromarray(np.clip(rgb * 255, 0, 255).astype(np.uint8), mode="RGB")
    out.save(OUT, quality=88, optimize=True, progressive=True)
    print(f"[build_albedo_4k] wrote {OUT} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
