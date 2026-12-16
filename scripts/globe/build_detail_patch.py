"""
Build public/assets/globe/detail_south_asia.webp: a ~1 km/pixel colour patch for South Asia.

Source: NASA Blue Marble Next Generation with shaded relief (public domain), fetched from NASA GIBS
as four 2048 px quadrants covering lat 0-40 N, lon 60-100 E into scripts/globe/raw/nasa_gibs/:

  https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0
    &LAYERS=BlueMarble_ShadedRelief_Bathymetry&STYLES=&CRS=EPSG:4326&WIDTH=2048&HEIGHT=2048
    &FORMAT=image/jpeg&BBOX=<lat0>,<lon0>,<lat1>,<lon1>

The patch is toned to match earth_albedo_4k.jpg, keeps land only (cut by the Natural Earth 1:10m
India point-of-view coastline), and fades out at its rim so it melts into the global map.
The globe shader blends it in where alpha > 0.

Run: python scripts/globe/build_detail_patch.py
"""

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "scripts" / "globe" / "raw"
SRC = RAW / "nasa_gibs"
OUT = ROOT / "public" / "assets" / "globe" / "detail_south_asia.webp"
BASE = ROOT / "public" / "assets" / "globe" / "earth_albedo_4k.jpg"

LAT0, LAT1, LON0, LON1 = 0.0, 40.0, 60.0, 100.0
N = 4096


def stitch() -> Image.Image:
    out = Image.new("RGB", (N, N))
    half = N // 2
    for name, (x, y) in {"nw": (0, 0), "ne": (half, 0), "sw": (0, half), "se": (half, half)}.items():
        tile = Image.open(SRC / f"sa_{name}.jpg").convert("RGB")
        if tile.size != (half, half):
            raise SystemExit(f"unexpected tile size {tile.size} for {name}")
        out.paste(tile, (x, y))
    return out


def land_mask() -> np.ndarray:
    ss = 2
    img = Image.new("L", (N * ss, N * ss), 0)
    draw = ImageDraw.Draw(img)

    def px(lon, lat):
        return ((lon - LON0) / (LON1 - LON0) * N * ss, (LAT1 - lat) / (LAT1 - LAT0) * N * ss)

    def polys(geom):
        if geom["type"] == "Polygon":
            return [geom["coordinates"]]
        if geom["type"] == "MultiPolygon":
            return geom["coordinates"]
        return []

    feats = json.loads((RAW / "naturalearth" / "ne_10m_admin_0_countries_ind.geojson").read_text(encoding="utf-8"))["features"]
    for f in feats:
        for poly in polys(f["geometry"]):
            xs = [p[0] for p in poly[0]]
            ys = [p[1] for p in poly[0]]
            if max(xs) < LON0 - 1 or min(xs) > LON1 + 1 or max(ys) < LAT0 - 1 or min(ys) > LAT1 + 1:
                continue
            draw.polygon([px(x, y) for x, y in poly[0]], fill=255)
            for hole in poly[1:]:
                draw.polygon([px(x, y) for x, y in hole], fill=0)
    lakes = json.loads((RAW / "naturalearth" / "ne_50m_lakes.geojson").read_text(encoding="utf-8"))["features"]
    for f in lakes:
        for poly in polys(f["geometry"]):
            draw.polygon([px(x, y) for x, y in poly[0]], fill=0)
    return np.asarray(img.resize((N, N), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0


def main():
    rgb = np.asarray(stitch(), dtype=np.float32) / 255.0
    land = land_mask()

    # Tone like the global map: slightly desaturated, gentle gamma lift
    lum = (0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2])[..., None]
    rgb = lum + (rgb - lum) * 0.82
    rgb = np.power(np.clip(rgb, 0, 1), 0.9)

    # Match the global map's land colour over the same box so there is no visible seam
    base = Image.open(BASE).convert("RGB")
    bw, bh = base.size
    box = (
        int((LON0 + 180) / 360 * bw),
        int((90 - LAT1) / 180 * bh),
        int((LON1 + 180) / 360 * bw),
        int((90 - LAT0) / 180 * bh),
    )
    base_crop = np.asarray(base.crop(box).resize((N, N), Image.Resampling.BICUBIC), dtype=np.float32) / 255.0
    sel = land > 0.9
    gain = base_crop[sel].mean(axis=0) / np.maximum(1e-4, rgb[sel].mean(axis=0))
    gain = np.clip(gain, 0.75, 1.35)
    rgb = np.clip(rgb * gain, 0, 1)
    print("[build_detail_patch] colour gain", np.round(gain, 3))

    # Alpha: land only, with a soft fade over the outer 6% of the box
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / (N - 1)
    edge = np.minimum.reduce([xx, 1 - xx, yy, 1 - yy])
    rim = np.clip(edge / 0.06, 0, 1)
    rim = rim * rim * (3 - 2 * rim)
    alpha = land * rim

    rgba = np.dstack([rgb, alpha[..., None]])
    out = Image.fromarray(np.clip(rgba * 255, 0, 255).astype(np.uint8), mode="RGBA")
    out.save(OUT, format="WEBP", quality=86, method=6)
    print(f"[build_detail_patch] wrote {OUT} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
