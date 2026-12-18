"""
Build public/assets/globe/deep_time_plates.json from the GPlates Web Service
(https://gws.gplates.org/, model MULLER2022, Müller et al. 2022, CC BY 4.0).

Reconstructs global continental coastline polygons and Indian Plate reference points at
[200, 140, 100, 66, 50, 20, 0] Ma, RDP-thinned so total file size stays < 1.2 MB.

Caches raw responses in scripts/globe/raw/gplates/ (gitignored).

Run:
    python -X utf8 scripts/globe/build_gplates_deep_time.py
"""

import json
import math
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "scripts" / "globe" / "raw" / "gplates"
OUT = ROOT / "public" / "assets" / "globe" / "deep_time_plates.json"

STOPS_META = [
    {
        "ma": 200,
        "label": "200 Ma · Pangaea Breakup",
        "plate_notes": "India sits attached to East Gondwana (Africa–Antarctica–Madagascar–Australia) in the southern hemisphere, before the opening of the Indian Ocean.",
    },
    {
        "ma": 140,
        "label": "140 Ma · Early Cretaceous Drift",
        "plate_notes": "Eastern Gondwana fragments; Greater India begins rifting away from Antarctica and Australia as the proto-Indian Ocean widens.",
    },
    {
        "ma": 100,
        "label": "100 Ma · Mid-Cretaceous Northward Sprint",
        "plate_notes": "India separates from Madagascar (~90–84 Ma) and accelerates rapidly northward across the Tethys Ocean.",
    },
    {
        "ma": 66,
        "label": "66 Ma · Deccan Traps & K–Pg Passage",
        "plate_notes": "Indian Plate crosses the Réunion mantle plume near the Equator/southern tropics, erupting the Deccan flood basalts at ~66 Ma.",
    },
    {
        "ma": 50,
        "label": "50 Ma · Initial India–Eurasia Collision",
        "plate_notes": "Northern Greater India makes initial contact with the Eurasian margin, closing the Neo-Tethys and initiating Himalayan uplift.",
    },
    {
        "ma": 20,
        "label": "20 Ma · Miocene Himalayan Orogeny",
        "plate_notes": "Continued convergence raises the Himalaya and Tibetan Plateau high enough to reorganize South Asian atmospheric circulation and intensify the monsoon.",
    },
    {
        "ma": 0,
        "label": "0 Ma · Present Continents",
        "plate_notes": "India continues indenting Eurasia at ~4–5 cm/year, driving ongoing seismicity along the Himalayan frontal thrust and Indo-Gangetic foredeep.",
    },
]

# Reference points on the Indian shield: [lat, lon]
INDIA_REF_POINTS = {
    "nagpur": (21.15, 79.09),
    "delhi": (28.61, 77.21),
    "cape_comorin": (8.09, 77.55),
}

MODEL = "MULLER2022"
SOURCE_ID = "src_gplates_muller2022"
LICENCE = "CC BY 4.0"
ATTRIBUTION = "GPlates Web Service / EarthByte (Müller et al., 2022, MULLER2022, CC BY 4.0)"


def http_get_json(url: str, cache_path: Path) -> dict:
    if cache_path.exists():
        return json.loads(cache_path.read_text(encoding="utf-8"))
    last_err: Exception | None = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "TarkGlobeETL/1.0 (+https://github.com/suryanshu1520-1/tark)"},
            )
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            cache_path.parent.mkdir(parents=True, exist_ok=True)
            cache_path.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
            time.sleep(0.4)
            return data
        except Exception as err:
            last_err = err
            time.sleep(2.0 * (attempt + 1))
    assert last_err is not None
    raise RuntimeError(f"GPlates request failed ({url}): {last_err}")


def _perp_dist(p, a, b):
    (x, y), (x1, y1), (x2, y2) = p, a, b
    dx, dy = x2 - x1, y2 - y1
    if dx == 0 and dy == 0:
        return math.hypot(x - x1, y - y1)
    t = max(0.0, min(1.0, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)))
    return math.hypot(x - (x1 + t * dx), y - (y1 + t * dy))


def simplify_rdp(points: list[list[float]], tol: float) -> list[list[float]]:
    if len(points) < 4:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        s, e = stack.pop()
        best, idx = 0.0, -1
        for i in range(s + 1, e):
            d = _perp_dist(points[i], points[s], points[e])
            if d > best:
                best, idx = d, i
        if best > tol and idx > 0:
            keep[idx] = True
            stack.append((s, idx))
            stack.append((idx, e))
    return [p for p, k in zip(points, keep) if k]


def ring_area(ring: list[list[float]]) -> float:
    a = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        a += x1 * y2 - x2 * y1
    return abs(a) * 0.5


def extract_rings(geojson: dict, tol: float, min_area: float, precision: int) -> list[list[float]]:
    rings_flat: list[list[float]] = []
    for feat in geojson.get("features", []):
        geom = feat.get("geometry")
        if not geom:
            continue
        gtype = geom.get("type")
        coords = geom.get("coordinates") or []
        polys = [coords] if gtype == "Polygon" else (coords if gtype == "MultiPolygon" else [])
        for poly in polys:
            if not poly:
                continue
            outer = poly[0]
            if len(outer) < 4 or ring_area(outer) < min_area:
                continue
            simp = simplify_rdp(outer, tol)
            if len(simp) < 4:
                continue
            flat: list[float] = []
            for lon, lat in simp:
                flat.append(round(float(lon), precision))
                flat.append(round(float(lat), precision))
            rings_flat.append(flat)
    return rings_flat


def reconstruct_india_points(ma: int) -> dict[str, list[float]]:
    if ma == 0:
        return {k: [round(lat, 2), round(lon, 2)] for k, (lat, lon) in INDIA_REF_POINTS.items()}
    out: dict[str, list[float]] = {}
    for name, (lat, lon) in INDIA_REF_POINTS.items():
        url = f"https://gws.gplates.org/reconstruct/reconstruct_points/?points={lon},{lat}&time={ma}&model={MODEL}"
        cache_path = RAW / f"pt_{name}_{ma}Ma_{MODEL}.json"
        data = http_get_json(url, cache_path)
        coords = data.get("coordinates", [])
        if coords and len(coords[0]) == 2:
            rlon, rlat = coords[0]
            out[name] = [round(float(rlat), 2), round(float(rlon), 2)]
    return out


def build_stops(tol: float, min_area: float, precision: int) -> list[dict]:
    stops = []
    for meta in STOPS_META:
        ma = meta["ma"]
        coast_url = f"https://gws.gplates.org/reconstruct/coastlines/?time={ma}&model={MODEL}"
        coast_raw = http_get_json(coast_url, RAW / f"coastlines_{ma}Ma_{MODEL}.json")
        rings = extract_rings(coast_raw, tol=tol, min_area=min_area, precision=precision)
        pts = reconstruct_india_points(ma)
        stops.append({
            "ma": ma,
            "label": meta["label"],
            "plate_notes": meta["plate_notes"],
            "india_lat_lon_approx": pts["nagpur"],
            "india_ref_points": pts,
            "polygon_count": len(rings),
            "coastline_rings": rings,
        })
    return stops


def main() -> None:
    print("[build_gplates_deep_time] Fetching GPlates coastlines & India reference points (MULLER2022)...")
    OUT.parent.mkdir(parents=True, exist_ok=True)

    # Try progressively slightly firmer RDP thinning until output < 1.15 MB
    configs = [
        (0.55, 0.35, 2),
        (0.70, 0.45, 2),
        (0.85, 0.55, 1),
        (1.05, 0.70, 1),
    ]
    for tol, min_area, precision in configs:
        stops = build_stops(tol=tol, min_area=min_area, precision=precision)
        doc = {
            "meta": {
                "source": "GPlates Web Service (EarthByte)",
                "source_id": SOURCE_ID,
                "model": MODEL,
                "licence": LICENCE,
                "licence_class": "cc_by",
                "attribution": ATTRIBUTION,
                "url": "https://gws.gplates.org/",
                "stops_ma": [s["ma"] for s in stops],
                "ring_format": "[lon, lat, lon, lat, ...]",
                "rdp_tolerance_deg": tol,
                "min_area_deg2": min_area,
            },
            "stops": stops,
        }
        encoded = json.dumps(doc, separators=(",", ":"), sort_keys=True, ensure_ascii=False)
        size_kb = len(encoded.encode("utf-8")) // 1024
        print(f"  tol={tol}, min_area={min_area}, prec={precision} -> {size_kb} KB")
        if len(encoded.encode("utf-8")) <= 1_150_000 or (tol, min_area, precision) == configs[-1]:
            OUT.write_text(encoded, encoding="utf-8")
            print(f"[build_gplates_deep_time] wrote {OUT} ({size_kb} KB) across {len(stops)} stops")
            break


if __name__ == "__main__":
    main()
