"""
Build public/assets/globe/borders_fine.json: borders for close views.

atlas.json keeps borders to about 6 km, which is right for the whole globe but zigzags against the
sharp ground picture up close. This keeps them to about 0.8 km (coasts to about 2 km: the picture
itself shows the shore). Same sources and the same point of
view as atlas.json: Natural Earth 1:10m, India edition for countries, and Indian state lines only
where two states meet.

Each line is stored once: an edge used by two countries is a border, an edge used by one is coast.
Lines are [x0, y0, dx, dy, ...] in units of 1/`q` degree.

Run: python scripts/globe/build_borders_fine.py
"""

import json
from collections import Counter, defaultdict
from pathlib import Path

from build_atlas import load, polygons, simplify

OUT = Path(__file__).resolve().parents[2] / "public" / "assets" / "globe" / "borders_fine.json"
Q = 500
TOL = 0.007


def edges(features):
    """Every edge of every ring, with how many features use it."""
    count = Counter()
    for f in features:
        mine = set()
        for poly in polygons(f["geometry"]):
            for ring in poly:
                pts = [(round(x, 6), round(y, 6)) for x, y in ring]
                for a, b in zip(pts, pts[1:]):
                    if a != b:
                        mine.add((a, b) if a < b else (b, a))
        count.update(mine)
    return count


def chains(edge_list, stops=frozenset()):
    """Join loose edges into lines that end only at junctions."""
    near = defaultdict(list)
    for a, b in edge_list:
        near[a].append(b)
        near[b].append(a)
    ends = {p for p, n in near.items() if len(n) != 2 or p in stops}
    used = set()
    out = []

    def walk(a, b):
        line = [a, b]
        used.add((min(a, b), max(a, b)))
        while line[-1] not in ends:
            p = line[-1]
            nxt = [q for q in near[p] if (min(p, q), max(p, q)) not in used]
            if not nxt:
                break
            used.add((min(p, nxt[0]), max(p, nxt[0])))
            line.append(nxt[0])
        return line

    for p in ends:
        for q in near[p]:
            if (min(p, q), max(p, q)) not in used:
                out.append(walk(p, q))
    for a, b in edge_list:  # closed loops with no junction
        if (a, b) not in used:
            out.append(walk(a, b))
    return out


def pack(lines, smallest=0.0, tol=TOL):
    out = []
    for line in lines:
        if smallest and line[0] == line[-1]:
            xs, ys = [p[0] for p in line], [p[1] for p in line]
            if max(xs) - min(xs) < smallest and max(ys) - min(ys) < smallest:
                continue
        if line[0] == line[-1] and len(line) > 3:
            half = len(line) // 2  # a loop has no far end to measure from: do it in halves
            pts = simplify(line[: half + 1], tol)[:-1] + simplify(line[half:], tol)
        else:
            pts = simplify(line, tol)
        q = [(round(x * Q), round(y * Q)) for x, y in pts]
        flat = [*q[0]]
        for a, b in zip(q, q[1:]):
            if a != b:
                flat += [b[0] - a[0], b[1] - a[1]]
        if len(flat) >= 4:
            out.append(flat)
    return out


def km(lines):
    return sum(((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5 for ln in lines for a, b in zip(ln, ln[1:])) * 111


def main():
    world = edges(load("ne_10m_admin_0_countries_ind"))
    states = edges([f for f in load("ne_10m_admin_1_states_provinces") if f["properties"]["adm0_a3"] == "IND"])
    # The antimeridian is where the map is cut, not a coast
    cut = lambda e: abs(e[0][0]) > 179.99 and abs(e[1][0]) > 179.99 or min(e[0][1], e[1][1]) < -89.9
    border = chains([e for e, n in world.items() if n > 1])
    coast = chains([e for e, n in world.items() if n == 1 and not cut(e)])
    inner = chains([e for e, n in states.items() if n > 1])
    data = {
        "meta": {"source": "Natural Earth 1:10m (public domain); India point-of-view edition for countries"},
        "q": Q,
        "borders": pack(border),
        "coast": pack(coast, smallest=0.08, tol=0.02),
        "states": pack(inner),
    }
    OUT.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    atlas = json.loads((OUT.parent / "atlas.json").read_text(encoding="utf-8"))
    coarse = [list(zip(r[::2], r[1::2])) for r in atlas["stateLines"]]
    print({k: (len(v), sum(len(x) // 2 for x in v)) for k, v in data.items() if isinstance(v, list)}, OUT.stat().st_size // 1024, "KB")
    print("state lines km: fine", round(km(inner)), "coarse, each side drawn", round(km(coarse)))


if __name__ == "__main__":
    main()
