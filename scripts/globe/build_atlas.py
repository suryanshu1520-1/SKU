"""
Build public/assets/globe/atlas.json: the reference-map data for the Tark globe.

Inputs (Natural Earth, public domain) in scripts/globe/raw/naturalearth/:
  ne_10m_admin_0_countries_ind   country polygons drawn from India's official point of view
  ne_10m_admin_1_states_provinces  Indian states and union territories
  ne_10m_populated_places_simple   cities
  ne_10m_geography_regions_points  islands, capes, waterfalls, poles
  ne_10m_geography_regions_polys   named ranges, deserts, plateaus, plains, basins, deltas, valleys
  ne_10m_geography_regions_elevation_points  named peaks and passes, with heights
  ne_10m_geography_marine_polys    seas, gulfs, bays, straits
  ne_50m_lakes                     lakes

Boundary rule: India's outer boundary always comes from the India point-of-view country file.
Indian state lines are kept only where two Indian states meet, so the de facto edges of the
Jammu & Kashmir and Ladakh polygons are never drawn as boundaries.

Run: python -I scripts/globe/build_atlas.py
"""

import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "scripts" / "globe" / "raw" / "naturalearth"
OUT = ROOT / "public" / "assets" / "globe" / "atlas.json"


def load(name):
    return json.loads((RAW / f"{name}.geojson").read_text(encoding="utf-8"))["features"]


def polygons(geom):
    if geom is None:
        return []
    if geom["type"] == "Polygon":
        return [geom["coordinates"]]
    if geom["type"] == "MultiPolygon":
        return geom["coordinates"]
    return []


def _perp_dist(p, a, b):
    (x, y), (x1, y1), (x2, y2) = p, a, b
    dx, dy = x2 - x1, y2 - y1
    if dx == 0 and dy == 0:
        return math.hypot(x - x1, y - y1)
    t = max(0.0, min(1.0, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)))
    return math.hypot(x - (x1 + t * dx), y - (y1 + t * dy))


def simplify(points, tol):
    """Iterative Douglas-Peucker."""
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


def flat(ring):
    out = []
    for x, y in ring:
        out.append(round(x, 2))
        out.append(round(y, 2))
    return out


def ring_area_centroid(ring):
    a = cx = cy = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        f = x1 * y2 - x2 * y1
        a += f
        cx += (x1 + x2) * f
        cy += (y1 + y2) * f
    if abs(a) < 1e-12:
        xs = [p[0] for p in ring]
        ys = [p[1] for p in ring]
        return 0.0, (sum(ys) / len(ys), sum(xs) / len(xs))
    a *= 0.5
    return abs(a), (cy / (6 * a), cx / (6 * a))


def point_in_ring(x, y, ring):
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-15) + xi:
            inside = not inside
        j = i
    return inside


def outer_rings(geom, tol, min_area=0.0):
    rings = []
    for poly in polygons(geom):
        ring = poly[0]
        area, _ = ring_area_centroid(ring)
        if area < min_area:
            continue
        simp = simplify(ring, tol)
        if len(simp) >= 4:
            rings.append(simp)
    return rings


def build_countries():
    out = []
    for f in load("ne_10m_admin_0_countries_ind"):
        p = f["properties"]
        rings = outer_rings(f["geometry"], 0.06, min_area=0.02)
        if not rings:
            continue
        out.append(
            {
                "iso3": p["ADM0_A3"],
                "name": p["NAME"],
                "label": [round(p.get("LABEL_Y") or 0, 2), round(p.get("LABEL_X") or 0, 2)],
                "rank": p.get("LABELRANK") or 6,
                "pop": p.get("POP_EST") or 0,
                "continent": p.get("CONTINENT") or "",
                "subregion": p.get("SUBREGION") or "",
                "rings": [flat(r) for r in rings],
            }
        )
    return out


def build_states():
    feats = [f for f in load("ne_10m_admin_1_states_provinces") if f["properties"]["adm0_a3"] == "IND"]
    states = []
    for f in feats:
        p = f["properties"]
        rings = outer_rings(f["geometry"], 0.02, min_area=0.0005)
        states.append(
            {
                "name": p["name"],
                "kind": p.get("type_en") or "State",
                "label": [round(p["latitude"], 2), round(p["longitude"], 2)],
                "rings": rings,
            }
        )

    def inside_any(x, y, exclude):
        for k, s in enumerate(states):
            if k == exclude:
                continue
            for r in s["rings"]:
                if point_in_ring(x, y, r):
                    return True
        return False

    # Internal lines: keep a segment only if the far side belongs to another Indian state
    lines = []
    for k, s in enumerate(states):
        for ring in s["rings"]:
            run = []
            for a, b in zip(ring, ring[1:]):
                mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
                dx, dy = b[0] - a[0], b[1] - a[1]
                ln = math.hypot(dx, dy) or 1.0
                nx, ny = -dy / ln * 0.04, dx / ln * 0.04
                shared = inside_any(mx + nx, my + ny, k) or inside_any(mx - nx, my - ny, k)
                if shared:
                    if not run:
                        run.append(a)
                    run.append(b)
                elif run:
                    if len(run) >= 2:
                        lines.append(flat(run))
                    run = []
            if len(run) >= 2:
                lines.append(flat(run))

    for s in states:
        s["rings"] = [flat(r) for r in s["rings"]]
    return states, lines


def build_cities():
    out = []
    for f in load("ne_10m_populated_places_simple"):
        p = f["properties"]
        is_ind = p["adm0_a3"] == "IND"
        cap = 1 if p.get("adm0cap") else (2 if p.get("featurecla") == "Admin-1 capital" else 0)
        if not (p["scalerank"] <= 4 or cap == 1 or (is_ind and (p["scalerank"] <= 8 or cap == 2))):
            continue
        out.append(
            {
                "n": p["name"],
                "lat": round(p["latitude"], 3),
                "lon": round(p["longitude"], 3),
                "pop": int(p.get("pop_max") or 0),
                "rank": p["scalerank"],
                "cap": cap,
                "c": p["adm0_a3"],
                "s": p.get("adm1name") or "",
            }
        )
    return out


def build_lights():
    """Every populated place as [lat, lon, population in thousands], flattened: drives the night-side glow."""
    out = []
    for f in load("ne_10m_populated_places_simple"):
        p = f["properties"]
        pop_k = max(1, int((p.get("pop_max") or 0) / 1000))
        out += [round(p["latitude"], 1), round(p["longitude"], 1), pop_k]
    return out


def build_regions():
    out = []
    for f in load("ne_10m_geography_regions_points"):
        p = f["properties"]
        name = p.get("name_en") or p.get("name")
        if not name:
            continue
        x, y = f["geometry"]["coordinates"]
        out.append({"n": name, "kind": p["featurecla"], "lat": round(y, 2), "lon": round(x, 2), "rank": p["scalerank"]})
    return out


def label_point(geom):
    best = (0.0, None)
    for poly in polygons(geom):
        area, c = ring_area_centroid(poly[0])
        if area >= best[0]:
            best = (area, c)
    return best[1]


LANDFORM_KINDS = {
    "Range/mtn": "range", "Plateau": "plateau", "Desert": "desert", "Plain": "plain", "Delta": "delta",
    "Basin": "basin", "Valley": "valley", "Lowland": "lowland", "Tundra": "tundra", "Wetlands": "wetland",
    "Gorge": "gorge", "Foothills": "foothills", "Depression": "depression", "Peninsula": "peninsula",
    "Pen/cape": "peninsula", "Isthmus": "isthmus", "Geoarea": "region",
}


def inside(ring, x, y):
    c = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-12) + xi:
            c = not c
        j = i
    return c


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = ((px - ax) * dx + (py - ay) * dy) / ((dx * dx + dy * dy) or 1e-12)
    t = max(0.0, min(1.0, t))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def interior_point(geom):
    """A label point well inside the largest polygon (a coarse pole of inaccessibility), so the
    name of a curving range sits on the range, not in the valley its arc encloses."""
    best_poly, best_area = None, -1.0
    for poly in polygons(geom):
        area, _ = ring_area_centroid(poly[0])
        if area > best_area:
            best_poly, best_area = poly, area
    if not best_poly:
        return None
    ring = best_poly[0]
    if len(ring) > 400:
        step = len(ring) // 400 + 1
        ring = ring[::step] + [ring[-1]]
    xs = [p[0] for p in ring]
    ys = [p[1] for p in ring]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    best, best_d = None, -1.0
    n = 24
    for i in range(n + 1):
        for j in range(n + 1):
            x = x0 + (x1 - x0) * (i + 0.5) / (n + 1)
            y = y0 + (y1 - y0) * (j + 0.5) / (n + 1)
            if not inside(ring, x, y):
                continue
            d = min(seg_dist(x, y, ring[k][0], ring[k][1], ring[k + 1][0], ring[k + 1][1]) for k in range(len(ring) - 1))
            if d > best_d:
                best, best_d = (y, x), d
    if best is None:
        _, c = ring_area_centroid(ring)
        return c
    return best


def build_landforms():
    out = []
    for f in load("ne_10m_geography_regions_polys"):
        p = f["properties"]
        kind = LANDFORM_KINDS.get(p.get("FEATURECLA"))
        name = p.get("NAME_EN") or p.get("NAME")
        if not kind or not name:
            continue
        pt = interior_point(f["geometry"])
        if not pt:
            continue
        out.append({"n": name.strip(), "kind": kind, "lat": round(pt[0], 2), "lon": round(pt[1], 2), "rank": p.get("SCALERANK") or 6})
    return out


def build_peaks():
    out = []
    for f in load("ne_10m_geography_regions_elevation_points"):
        p = f["properties"]
        kind = p.get("featurecla")
        name = p.get("name")
        if kind not in ("mountain", "pass") or not name:
            continue
        x, y = f["geometry"]["coordinates"]
        elev = p.get("elevation")
        out.append({"n": name, "kind": "pass" if kind == "pass" else "peak", "lat": round(y, 3), "lon": round(x, 3), "elev": int(elev) if elev else None, "rank": p["scalerank"]})
    return out


def build_marine():
    out = []
    for f in load("ne_10m_geography_marine_polys"):
        p = f["properties"]
        name = p.get("name_en") or p.get("name")
        pt = label_point(f["geometry"])
        if not name or not pt:
            continue
        out.append({"n": name, "kind": p["featurecla"], "lat": round(pt[0], 2), "lon": round(pt[1], 2), "rank": p["scalerank"]})
    return out


def build_lakes():
    out = []
    for f in load("ne_50m_lakes"):
        p = f["properties"]
        name = p.get("name_en") or p.get("name")
        rings = outer_rings(f["geometry"], 0.03, min_area=0.05)
        pt = label_point(f["geometry"])
        if not rings or not pt:
            continue
        out.append({"n": name or "", "lat": round(pt[0], 2), "lon": round(pt[1], 2), "rank": p["scalerank"], "rings": [flat(r) for r in rings]})
    return out


def main():
    countries = build_countries()
    states, state_lines = build_states()
    atlas = {
        "meta": {
            "source": "Natural Earth (public domain), naturalearthdata.com",
            "boundaries": "Country polygons from Natural Earth's India point-of-view edition; Indian state lines only where two states meet",
        },
        "countries": countries,
        "states": states,
        "stateLines": state_lines,
        "cities": build_cities(),
        "lights": build_lights(),
        "regions": build_regions(),
        "marine": build_marine(),
        "lakes": build_lakes(),
        "landforms": build_landforms(),
        "peaks": build_peaks(),
    }
    OUT.write_text(json.dumps(atlas, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    counts = {k: len(v) for k, v in atlas.items() if isinstance(v, list)}
    print(f"[build_atlas] wrote {OUT} ({OUT.stat().st_size // 1024} KB) {counts}")


def add_landforms():
    """Add only the landform and peak layers to an existing atlas.json."""
    atlas = json.loads(OUT.read_text(encoding="utf-8"))
    atlas["landforms"] = build_landforms()
    atlas["peaks"] = build_peaks()
    OUT.write_text(json.dumps(atlas, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    print(f"[build_atlas] landforms {len(atlas['landforms'])}, peaks {len(atlas['peaks'])}, {OUT.stat().st_size // 1024} KB")


if __name__ == "__main__":
    sys.setrecursionlimit(10000)
    if "--landforms" in sys.argv:
        add_landforms()
    else:
        main()
