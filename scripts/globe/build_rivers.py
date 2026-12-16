"""Build public/assets/globe/rivers.json from Natural Earth 10m river centerlines.

For every river it works out, from geometry alone (nothing typed in by hand):
  - the main stem (longest path through its segments) and which end is the mouth,
  - where it rises (state/province and country, using India's official boundaries for India),
  - where it ends: the named sea, the lake, or the river it joins,
  - which rivers join it (its tributaries) and its length along the main stem.

Inputs (scripts/globe/raw/, git-ignored):
  naturalearth/ne_10m_rivers_lake_centerlines.geojson
  naturalearth/ne_10m_geography_marine_polys.geojson
  naturalearth/ne_10m_admin_1_states_provinces.geojson
  ../../public/assets/globe/atlas.json (countries, India's states, lakes)
  ../../public/assets/globe/globe_geodata.json (elevation grid, used only to break ties)

Run: python -I scripts/globe/build_rivers.py
"""
import heapq
import json
import math
import os
import sys
import unicodedata
from collections import defaultdict

from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
RAW = os.path.join(ROOT, 'scripts', 'globe', 'raw', 'naturalearth')
OUT = os.path.join(ROOT, 'public', 'assets', 'globe', 'rivers.json')

RES = 20  # raster cells per degree (0.05 degrees)
W, H = 360 * RES, 180 * RES

# Names as Indian classrooms say them; the Natural Earth name is kept as the alternative
NAME_OVERRIDES = {
    'Ganges': 'Ganga',
    'Cauvery': 'Kaveri',
    'Mahana Nadi': 'Mahanadi',
    'Godavari': 'Godavari',
    'Ghaghara': 'Ghaghara',
    'Tista': 'Teesta',
    'Amu  Darya': 'Amu Darya',
    'Amazonas': 'Amazon',
    'Ayeyarwady': 'Irrawaddy',
    'Huang': 'Huang He (Yellow River)',
}
# Hand-checked: flat deltas where elevation can't tell the mouth end apart ((lon, lat) near the real mouth)
MOUTH_NEAR = {'Chao Phraya': (100.58, 13.55), 'Brahmaputra': (90.6, 23.0)}
# Upstream pieces Natural Earth names separately but which are the same river
SAME_RIVER = {'Dihang': 'Brahmaputra', 'Yarlung': 'Brahmaputra'}


def fold(s):
    return ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.combining(c))


def load(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def px(lon, lat):
    return ((lon + 180.0) * RES, (90.0 - lat) * RES)


def lines_of(geom):
    if geom is None:
        return []
    if geom['type'] == 'LineString':
        return [geom['coordinates']]
    if geom['type'] == 'MultiLineString':
        return geom['coordinates']
    return []


def polys_of(geom):
    if geom['type'] == 'Polygon':
        return [geom['coordinates']]
    if geom['type'] == 'MultiPolygon':
        return geom['coordinates']
    return []


def rdp(pts, eps):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = pts[a]
        bx, by = pts[b]
        dx, dy = bx - ax, by - ay
        n = math.hypot(dx, dy) or 1e-12
        best, idx = 0.0, -1
        for i in range(a + 1, b):
            px_, py_ = pts[i]
            d = abs(dy * px_ - dx * py_ + bx * ay - by * ax) / n
            if d > best:
                best, idx = d, i
        if best > eps and idx > 0:
            keep[idx] = True
            stack.append((a, idx))
            stack.append((idx, b))
    return [p for p, k in zip(pts, keep) if k]


def hav_km(a, b):
    lon1, lat1 = map(math.radians, a)
    lon2, lat2 = map(math.radians, b)
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 2 * 6371.0 * math.asin(min(1.0, math.sqrt(h)))


def raster_ids(polys_with_ids, mode='I'):
    """Rasterise [(id, [ring, ...]), ...] in the given order (later wins)."""
    img = Image.new(mode, (W, H), 0)
    dr = ImageDraw.Draw(img)
    for pid, rings in polys_with_ids:
        for k, ring in enumerate(rings):
            if len(ring) < 3:
                continue
            dr.polygon([px(x, y) for x, y in ring], fill=pid if k == 0 else 0)
    return img


def flat_rings(flat):
    return [list(zip(flat[0::2], flat[1::2]))]


def main():
    atlas = load(os.path.join(ROOT, 'public', 'assets', 'globe', 'atlas.json'))
    geo = load(os.path.join(ROOT, 'public', 'assets', 'globe', 'globe_geodata.json'))
    rivers_raw = load(os.path.join(RAW, 'ne_10m_rivers_lake_centerlines.geojson'))['features']

    # ── Rasters: land (countries), India's states, other provinces, lakes, named seas ──
    print('rasterising countries / states / lakes …', file=sys.stderr)
    countries = atlas['countries']
    country_img = raster_ids([(i + 1, [list(zip(r[0::2], r[1::2])) for r in [ring]])
                              for i, c in enumerate(countries) for ring in c['rings']])
    states = atlas['states']
    state_img = raster_ids([(i + 1, [list(zip(r[0::2], r[1::2]))]) for i, s in enumerate(states) for r in s['rings']])
    lakes = atlas['lakes']
    lake_img = raster_ids([(i + 1, [list(zip(r[0::2], r[1::2]))]) for i, l in enumerate(lakes) for r in l['rings']])

    print('rasterising provinces …', file=sys.stderr)
    adm = load(os.path.join(RAW, 'ne_10m_admin_1_states_provinces.geojson'))['features']
    adm_meta = []
    adm_polys = []
    for f in adm:
        p = f['properties']
        adm_meta.append((p.get('name') or p.get('name_en') or '', p.get('adm0_a3') or ''))
        for poly in polys_of(f['geometry']):
            adm_polys.append((len(adm_meta), poly))
    adm_img = raster_ids(adm_polys)
    del adm

    print('rasterising seas …', file=sys.stderr)
    marine = load(os.path.join(RAW, 'ne_10m_geography_marine_polys.geojson'))['features']
    m_meta, m_polys = [], []
    for f in marine:
        p = f['properties']
        name = p.get('name_en') or p.get('name')
        if not name:
            continue
        polys = polys_of(f['geometry'])
        area = 0.0
        for poly in polys:
            ring = poly[0]
            area += abs(sum(ring[i][0] * ring[i - 1][1] - ring[i - 1][0] * ring[i][1] for i in range(len(ring)))) / 2
        m_meta.append((name, area, polys))
    m_meta.sort(key=lambda t: -t[1])  # big oceans first, small bays drawn over them
    sea_names = [m[0] for m in m_meta]
    sea_img = raster_ids([(i + 1, poly) for i, m in enumerate(m_meta) for poly in m[2]])
    del marine

    cpx, spx, lpx, apx, mpx = country_img.load(), state_img.load(), lake_img.load(), adm_img.load(), sea_img.load()

    def cell(lon, lat):
        x = int((lon + 180.0) * RES) % W
        y = min(H - 1, max(0, int((90.0 - lat) * RES)))
        return x, y

    def near(img_px, lon, lat, radius_deg, want=lambda v: v != 0):
        """Closest cell value within a radius that passes want(), or 0."""
        x0, y0 = cell(lon, lat)
        r = int(radius_deg * RES)
        best, bd = 0, 1e9
        for dy in range(-r, r + 1):
            y = y0 + dy
            if y < 0 or y >= H:
                continue
            for dx in range(-r, r + 1):
                d = dx * dx + dy * dy
                if d >= bd or d > r * r:
                    continue
                v = img_px[(x0 + dx) % W, y]
                if want(v):
                    best, bd = v, d
        return best

    def near_sea(lon, lat, radius_deg):
        x0, y0 = cell(lon, lat)
        r = int(radius_deg * RES)
        for dy in range(-r, r + 1):
            y = y0 + dy
            if 0 <= y < H:
                for dx in range(-r, r + 1):
                    if dx * dx + dy * dy <= r * r and cpx[(x0 + dx) % W, y] == 0 and lpx[(x0 + dx) % W, y] == 0:
                        return True
        return False

    eg = geo['elev_grid']
    ev, ew, eh = eg['values'], eg['width'], eg['height']

    def elev(lon, lat):
        x = int((lon + 180.0) / 360.0 * ew) % ew
        y = min(eh - 1, max(0, int((lat + 90.0) / 180.0 * eh)))
        return ev[y * ew + x]

    # ── Group segments into rivers: same name AND connected (Natural Earth's rivernum is not unique) ──
    by_name = defaultdict(list)  # name -> [(seg, rank, alt)]
    for i, f in enumerate(rivers_raw):
        p = f['properties']
        nm = p.get('name_en') or p.get('name')
        if nm:
            nm = SAME_RIVER.get(nm, SAME_RIVER.get(p.get('name') or '', nm))
        gkey = nm or f"#{p.get('rivernum')}"
        rank = int(p['scalerank']) if p.get('scalerank') is not None else 99
        alt = p.get('name') if p.get('name') and p.get('name') != nm else (p.get('name_alt') or None)
        for ln in lines_of(f['geometry']):
            if len(ln) >= 2:
                by_name[gkey].append(([(round(x, 4), round(y, 4)) for x, y in ln], rank, alt))

    groups = {}
    for gkey, items in by_name.items():
        # union-find over pieces whose ends come within ~2 km of each other
        parent = list(range(len(items)))

        def find(i):
            while parent[i] != i:
                parent[i] = parent[parent[i]]
                i = parent[i]
            return i

        ends = defaultdict(list)
        for i, (seg, _, _) in enumerate(items):
            for pt in (seg[0], seg[-1]):
                ends[(int(math.floor(pt[0] / 0.05)), int(math.floor(pt[1] / 0.05)))].append((i, pt))
        for i, (seg, _, _) in enumerate(items):
            for pt in seg[:: max(1, len(seg) // 40)] + [seg[-1]]:
                cx, cy = int(math.floor(pt[0] / 0.05)), int(math.floor(pt[1] / 0.05))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        for j, q in ends.get((cx + dx, cy + dy), ()):
                            if j != i and (q[0] - pt[0]) ** 2 + (q[1] - pt[1]) ** 2 < 0.02 ** 2 * 4:
                                parent[find(i)] = find(j)
        comps = defaultdict(list)
        for i in range(len(items)):
            comps[find(i)].append(items[i])
        for ci, (root, members) in enumerate(comps.items()):
            key = f"{gkey}|{ci}"
            alts = [m[2] for m in members if m[2]]
            groups[key] = {
                'segs': [m[0] for m in members],
                'names': {gkey} if not gkey.startswith('#') else set(),
                'rank': min(m[1] for m in members),
                'alt': alts[0] if alts else None,
            }

    # Spatial hash of every river point, to find where one river meets another
    HCELL = 0.1
    hash_pts = defaultdict(list)
    for key, g in groups.items():
        for s in g['segs']:
            for x, y in s:
                hash_pts[(int(math.floor(x / HCELL)), int(math.floor(y / HCELL)))].append((x, y, key))

    def touching(lon, lat, self_key, tol=0.05):
        cx, cy = int(math.floor(lon / HCELL)), int(math.floor(lat / HCELL))
        best, bd = None, tol * tol
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for x, y, k in hash_pts.get((cx + dx, cy + dy), ()):
                    if k == self_key:
                        continue
                    d = (x - lon) ** 2 + (y - lat) ** 2
                    if d <= bd:
                        best, bd = k, d
        return best

    out = []
    key_to_idx = {}
    print(f'{len(groups)} rivers; tracing main stems …', file=sys.stderr)
    for key, g in groups.items():
        segs = list(g['segs'])
        if not segs:
            continue
        n_real = len(segs)
        # Graph over segment endpoints
        def nid(p):
            return (round(p[0] / 0.03), round(p[1] / 0.03))  # snap ends ~3 km apart into one node
        adj = defaultdict(list)
        for si, s in enumerate(segs):
            a, b = nid(s[0]), nid(s[-1])
            ln = sum(math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]) for i in range(1, len(s)))
            adj[a].append((b, ln, si, False))
            adj[b].append((a, ln, si, True))

        def farthest(src):
            dist = {src: 0.0}
            prev = {}
            pq = [(0.0, src)]
            while pq:
                d, u = heapq.heappop(pq)
                if d > dist[u]:
                    continue
                for v, w, si, rev in adj[u]:
                    nd = d + w
                    if nd < dist.get(v, 1e18):
                        dist[v] = nd
                        prev[v] = (u, si, rev)
                        heapq.heappush(pq, (nd, v))
            far = max(dist, key=dist.get)
            return far, prev

        # Bridge gaps in the source data: join each stray piece to the network at its closest point
        nodes = list(adj)
        while True:
            seen = {nodes[0]}
            stack = [nodes[0]]
            while stack:
                u = stack.pop()
                for v, *_ in adj[u]:
                    if v not in seen:
                        seen.add(v)
                        stack.append(v)
            rest = [n for n in nodes if n not in seen]
            if not rest:
                break
            best = None
            for u in seen:
                for v in rest:
                    d = (u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2
                    if best is None or d < best[0]:
                        best = (d, u, v)
            d, u, v = best
            w = math.sqrt(d) * 0.03
            segs.append([(u[0] * 0.03, u[1] * 0.03), (v[0] * 0.03, v[1] * 0.03)])
            si = len(segs) - 1
            adj[u].append((v, w, si, False))
            adj[v].append((u, w, si, True))

        start = next(iter(adj))
        a, _ = farthest(start)
        b, prev = farthest(a)
        # Rebuild the stem from a to b
        stem = []
        node = b
        chain = []
        while node != a:
            u, si, rev = prev[node]
            chain.append((si, rev))
            node = u
        chain.reverse()
        for si, rev in chain:
            s = segs[si][::-1] if rev else segs[si]
            stem.extend(s if not stem else s[1:])
        if len(stem) < 2:
            stem = segs[0]

        # Which end is the mouth?
        e0, e1 = stem[0], stem[-1]

        def end_score(pt, other):
            lon, lat = pt
            s = 0.0
            if touching(lon, lat, key):
                s += 2.0
            if near_sea(lon, lat, 0.4):
                s += 2.5  # reaches open water (outside every country)
            if near(lpx, lon, lat, 0.06):
                s += 1.0
            s += (elev(*other) - elev(lon, lat)) * 40.0  # lower end is likelier the mouth
            return s

        fixed = MOUTH_NEAR.get(NAME_OVERRIDES.get(fold(next(iter(g['names']))), next(iter(g['names']))) if g['names'] else '')
        if fixed:
            if (e1[0] - fixed[0]) ** 2 + (e1[1] - fixed[1]) ** 2 < (e0[0] - fixed[0]) ** 2 + (e0[1] - fixed[1]) ** 2:
                stem = stem[::-1]
        elif end_score(e1, e0) > end_score(e0, e1):
            stem = stem[::-1]
        mouth, source = stem[0], stem[-1]

        names = sorted(g['names'], key=len)
        raw_name = names[0] if names else None
        name = NAME_OVERRIDES.get(fold(raw_name), fold(raw_name) if fold(raw_name) != raw_name and len(raw_name) < 20 else raw_name) if raw_name else None
        alt = None
        if raw_name and name != raw_name:
            alt = raw_name
        elif g['alt'] and g['alt'] != name:
            alt = g['alt']

        length = sum(hav_km(stem[i - 1], stem[i]) for i in range(1, len(stem)))
        lines = [rdp(s, 0.012) for s in segs[:n_real]]
        item = {
            'key': key,
            'name': name,
            'alt': alt,
            'rank': g['rank'],
            'km': int(round(length / 10.0) * 10),
            'mouth': [round(mouth[1], 3), round(mouth[0], 3)],
            'source': [round(source[1], 3), round(source[0], 3)],
            'stem': stem,
            'lines': lines,
        }
        key_to_idx[key] = len(out)
        out.append(item)

    # Fold small same-name pieces (delta arms, gaps in the source data) into their main river
    by_nm = defaultdict(list)
    for it in out:
        if it['name']:
            by_nm[it['name']].append(it)
    drop = set()
    for nm, items in by_nm.items():
        items.sort(key=lambda t: -t['km'])
        for small in items[1:]:
            for big in items:
                if big is small or id(big) in drop or big['km'] < small['km'] * 2:
                    continue
                d = min(hav_km((small['source'][1], small['source'][0]), q) for q in big['stem'][::5] + [big['stem'][-1]])
                d = min(d, min(hav_km((small['mouth'][1], small['mouth'][0]), q) for q in big['stem'][::5] + [big['stem'][-1]]))
                if d < 160:
                    big['lines'].extend(small['lines'])
                    drop.add(id(small))
                    key_to_idx[small['key']] = key_to_idx[big['key']]
                    break
    kept = [it for it in out if id(it) not in drop]
    remap = {}
    for i, it in enumerate(kept):
        remap[it['key']] = i
    for k, v in list(key_to_idx.items()):
        key_to_idx[k] = remap.get(out[v]['key'], remap.get(k, 0)) if out[v]['key'] in remap else remap.get(k, 0)
    out = kept

    # ── Where each river rises and ends ──
    print('naming sources and mouths …', file=sys.stderr)
    for it in out:
        mlat, mlon = it['mouth']
        slat, slon = it['source']
        # Rises in
        ci = cpx[cell(slon, slat)] or near(cpx, slon, slat, 0.3)
        country = countries[ci - 1] if ci else None
        place = None
        if country and country['iso3'] == 'IND':
            si = spx[cell(slon, slat)] or near(spx, slon, slat, 0.2)
            if si:
                place = states[si - 1]['name']
        elif country:
            ai = apx[cell(slon, slat)] or near(apx, slon, slat, 0.2)
            if ai:
                nm, a3 = adm_meta[ai - 1]
                if nm and a3 == country['iso3']:
                    place = nm
        it['risesIn'] = ', '.join([x for x in [place, country['name'] if country else None] if x]) or None
        it['risesIso'] = country['iso3'] if country else None

        # Ends in: another river, a lake, a sea, or inland
        into = None
        tk = touching(mlon, mlat, it['key'], tol=0.06)
        if tk is not None and tk in key_to_idx and out[key_to_idx[tk]]['name'] and out[key_to_idx[tk]]['name'] != it['name']:
            parent = out[key_to_idx[tk]]
            # A big river "joining" a lesser channel is entering its delta: it reaches the sea
            delta = parent['rank'] > it['rank'] or any(w in parent['name'] for w in ('Branch', 'Delta', 'Bratul', 'Canal', 'Protoka'))
            if delta and near_sea(mlon, mlat, 2.5):
                si = near(mpx, mlon, mlat, 3.0)
                into = {'kind': 'sea', 'name': sea_names[si - 1] if si else None, 'via': 'delta'}
            else:
                into = {'kind': 'river', 'name': parent['name'], 'key': parent['key']}
        if into is None:
            li = near(lpx, mlon, mlat, 0.08)
            if li and lakes[li - 1].get('n'):
                into = {'kind': 'lake', 'name': lakes[li - 1]['n']}
        if into is None and near_sea(mlon, mlat, 0.6):
            si = near(mpx, mlon, mlat, 2.0)
            into = {'kind': 'sea', 'name': sea_names[si - 1] if si else None}
        if into is None:
            into = {'kind': 'inland', 'name': None}
        it['into'] = into

    # Hand-checked: the nearest named-sea polygon misleads for these deltas
    MOUTH_FIX = {'Nile': 'Mediterranean Sea', 'Kaveri': 'Bay of Bengal', 'Amazon': 'Atlantic Ocean', 'Yangtze': 'East China Sea', 'Brahmaputra': 'Bay of Bengal', 'Chao Phraya': 'Gulf of Thailand', 'Huang He (Yellow River)': 'Bohai Sea'}
    for it in out:
        if it['name'] in MOUTH_FIX:
            it['into'] = {'kind': 'sea', 'name': MOUTH_FIX[it['name']]}

    # Tributaries: rivers that end on this one
    tribs = defaultdict(list)
    for it in out:
        if it['into']['kind'] == 'river' and it['name']:
            tribs[it['into']['key']].append(it)
    for it in out:
        ts = sorted(tribs.get(it['key'], []), key=lambda t: (t['rank'], -t['km']))
        seen, names = set(), []
        for t in ts:
            if t['name'] not in seen:
                seen.add(t['name'])
                names.append(t['name'])
        it['tribs'] = names[:14]

    # Label point: 40 % of the way up the stem from the mouth
    for it in out:
        st = it['stem']
        total = sum(math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1]) for i in range(1, len(st))) or 1
        goal, acc = total * 0.4, 0.0
        lab = st[len(st) // 2]
        for i in range(1, len(st)):
            seg = math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1])
            if acc + seg >= goal:
                t = (goal - acc) / (seg or 1)
                lab = (st[i - 1][0] + (st[i][0] - st[i - 1][0]) * t, st[i - 1][1] + (st[i][1] - st[i - 1][1]) * t)
                break
            acc += seg
        it['label'] = [round(lab[1], 3), round(lab[0], 3)]

    result = []
    for it in out:
        rec = {
            'id': 'rv' + str(key_to_idx[it['key']]),
            'name': it['name'],
            'rank': it['rank'],
            'km': it['km'],
            'source': it['source'],
            'mouth': it['mouth'],
            'label': it['label'],
            'lines': [[v for x, y in ln for v in (round(x, 3), round(y, 3))] for ln in it['lines']],
        }
        if it['name']:
            rec['risesIn'] = it['risesIn']
            rec['into'] = {k: v for k, v in it['into'].items() if k != 'key' and v is not None}
            if it['into'].get('key') is not None and it['into'].get('key') in key_to_idx:
                rec['into']['id'] = 'rv' + str(key_to_idx[it['into']['key']])
            if it['tribs']:
                rec['tribs'] = it['tribs']
            if it['alt']:
                rec['alt'] = it['alt']
        result.append({k: v for k, v in rec.items() if v is not None})

    result.sort(key=lambda r: (r['rank'], -r['km']))
    meta = {
        'source': 'Natural Earth 10m rivers and lake centerlines (public domain); sources, mouths and tributaries derived from geometry by scripts/globe/build_rivers.py',
        'count': len(result),
        'named': sum(1 for r in result if r.get('name')),
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'meta': meta, 'rivers': result}, f, ensure_ascii=False, separators=(',', ':'))
    print(json.dumps(meta), os.path.getsize(OUT), file=sys.stderr)


if __name__ == '__main__':
    main()
