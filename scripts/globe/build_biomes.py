"""Build the biome and plate lookups for the globe.

Outputs (public/assets/globe/):
  biomes.png   4096 x 2048 equirectangular, north up. R = biome number (1-14, 0 = none / rock & ice),
               G,B = ecoregion index (G * 256 + B, 1-based into biomes.json "eco").
  biomes.json  {"eco": [[name, biome, realm], ...]}  (realm = biogeographic realm)
  plates.json  {"plates": [{"code", "name", "rings": [[lon, lat, ...], ...]}]}  simplified PB2002 plates

Inputs (scripts/globe/raw/, git-ignored):
  ecoregions/x/Ecoregions2017.shp  RESOLVE Ecoregions 2017 (Dinerstein et al. 2017), CC-BY 4.0
  PB2002_plates.json               Bird (2003) plate model

Run: python scripts/globe/build_biomes.py
"""
import json
import math
import os
import sys

import shapefile  # pyshp
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
RAW = os.path.join(ROOT, 'scripts', 'globe', 'raw')
OUT = os.path.join(ROOT, 'public', 'assets', 'globe')
W, H = 4096, 2048


def px(lon, lat):
    return ((lon + 180.0) / 360.0 * W, (90.0 - lat) / 180.0 * H)


def ring_area(pts):
    return abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))) / 2


def rdp(pts, eps):
    if len(pts) < 4:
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
            d = abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / n
            if d > best:
                best, idx = d, i
        if best > eps and idx > 0:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(pts, keep) if k]


XERIC_SCRUB = 15   # RESOLVE biome 13 ecoregions that are scrub, thorn forest or woodland, not desert
MONSOON_FOREST = 16  # RESOLVE biome 1 ecoregions named moist deciduous forests


def vegetation_class(name, biome):
    """The colour class drawn on the globe. RESOLVE's 14 biomes are kept, but two are too broad to
    read honestly at map scale: biome 13 lumps the Sahara with the Deccan thorn scrub, and biome 1
    lumps the Amazon with the Gangetic moist deciduous forests. The split uses only RESOLVE's own
    ecoregion names, so it can be checked against the source."""
    n = name.lower()
    if 'mangrove' in n:
        return 14
    if biome == 13 and 'desert' not in n:
        return XERIC_SCRUB
    if biome == 1 and 'moist deciduous' in n:
        return MONSOON_FOREST
    return biome if 1 <= biome <= 14 else 0


def resplit(path_png, path_json):
    """Re-apply vegetation_class to an existing biomes.png (R = class, G/B = ecoregion index)."""
    import numpy as np
    eco = json.load(open(path_json, encoding='utf-8'))['eco']
    a = np.array(Image.open(path_png).convert('RGB'))
    idx = a[..., 1].astype(np.int32) * 256 + a[..., 2]
    table = np.zeros(len(eco) + 1, np.uint8)
    for i, (name, biome, _realm) in enumerate(eco, start=1):
        table[i] = vegetation_class(name, biome)
    a[..., 0] = np.where(idx > 0, table[np.clip(idx, 0, len(eco))], a[..., 0])
    Image.fromarray(a).save(path_png, optimize=True)
    print('resplit', path_png, np.bincount(a[..., 0].ravel(), minlength=17).tolist(), file=sys.stderr)


def main():
    if '--resplit' in sys.argv:
        resplit(os.path.join(OUT, 'biomes.png'), os.path.join(OUT, 'biomes.json'))
        return
    sf = shapefile.Reader(os.path.join(RAW, 'ecoregions', 'x', 'Ecoregions2017.shp'), encoding='latin-1')
    fields = [f[0] for f in sf.fields[1:]]
    print(fields, file=sys.stderr)
    recs = []
    for i, sr in enumerate(sf.iterShapeRecords()):
        r = dict(zip(fields, sr.record))
        biome = int(r.get('BIOME_NUM') or 0)
        name = (r.get('ECO_NAME') or '').strip()
        realm = (r.get('REALM') or '').strip()
        shp = sr.shape
        parts = list(shp.parts) + [len(shp.points)]
        rings = [shp.points[parts[k]:parts[k + 1]] for k in range(len(parts) - 1)]
        area = sum(ring_area(rg) for rg in rings[:1]) if rings else 0
        recs.append((area, name, biome, realm, rings))
        if i % 100 == 0:
            print('read', i, file=sys.stderr)

    eco_index = {}
    eco = []
    for _, name, biome, realm, _ in recs:
        key = (name, biome)
        if key not in eco_index:
            eco.append([name, biome if 1 <= biome <= 14 else 0, realm])
            eco_index[key] = len(eco)

    recs.sort(key=lambda t: -t[0])
    img = Image.new('RGB', (W, H), (0, 0, 0))
    dr = ImageDraw.Draw(img)
    for area, name, biome, realm, rings in recs:
        idx = eco_index[(name, biome)]
        col = (vegetation_class(name, biome), idx // 256, idx % 256)
        for rg in rings:
            if len(rg) < 3:
                continue
            # Holes are filled too: what sits inside a hole is a smaller ecoregion, drawn later (largest first)
            dr.polygon([px(x, y) for x, y in rg], fill=col)
    img.save(os.path.join(OUT, 'biomes.png'), optimize=True)
    with open(os.path.join(OUT, 'biomes.json'), 'w', encoding='utf-8') as f:
        json.dump({'meta': {'source': 'RESOLVE Ecoregions 2017 (Dinerstein et al. 2017), CC-BY 4.0'}, 'eco': eco}, f,
                  ensure_ascii=False, separators=(',', ':'))
    print('biomes.png', os.path.getsize(os.path.join(OUT, 'biomes.png')), 'eco', len(eco), file=sys.stderr)

    # Plates
    with open(os.path.join(RAW, 'PB2002_plates.json'), encoding='utf-8') as f:
        pl = json.load(f)
    plates = []
    for ft in pl['features']:
        p = ft['properties']
        g = ft['geometry']
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        rings = []
        for poly in polys:
            for rg in poly[:1]:
                pts = [(round(x, 3), round(y, 3)) for x, y in rg]
                k = len(pts) // 2  # a closed ring starts and ends on the same point: simplify it in two halves
                s = rdp(pts[: k + 1], 0.05) + rdp(pts[k:], 0.05)[1:]
                rings.append([round(v, 2) for x, y in s for v in (x, y)])
        plates.append({'code': p['Code'], 'name': p['PlateName'], 'rings': rings})
    with open(os.path.join(OUT, 'plates.json'), 'w', encoding='utf-8') as f:
        json.dump({'meta': {'source': 'Bird (2003) PB2002 plate model'}, 'plates': plates}, f, separators=(',', ':'))
    print('plates.json', os.path.getsize(os.path.join(OUT, 'plates.json')), file=sys.stderr)


if __name__ == '__main__':
    main()
