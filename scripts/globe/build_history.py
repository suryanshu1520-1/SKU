"""
Build the place-history timeline from Seshat's Cliopatria (CC-BY 4.0).

Source: Bennett, J. S. et al. (2025). Cliopatria – a geospatial database of world-wide political
entities from 3400BCE to 2024CE. Scientific Data 12, 247. https://doi.org/10.1038/s41597-025-04516-9
Data: https://github.com/Seshat-Global-History-Databank/cliopatria (cliopatria.geojson.zip)

Every polygon row (an entity's territory for a span of years) is rasterised onto a 0.25-degree
grid. For each cell we keep the list of (entity, from-year, to-year) intervals, merging an
entity's consecutive rows. Output is tiled 30 x 30 degrees so the app loads only the tile under
the place being read.

Outputs in public/assets/globe/history/:
  entities.json   [[name, wikipedia, wikidata, type, memberOf], ...] and the source block
  t_{row}_{col}.bin  little-endian. Neighbouring cells usually share a history, so each distinct
                     timeline is stored once:
                       Uint16 cellList[120 * 120]  (timeline index + 1 per cell, 0 = none; cells
                                                    row-major north to south, west to east)
                       Uint32 nLists, Uint32 offsets[nLists + 1] (in int16 units)
                       Int16 data, three per interval: entity index, from year, to year

Usage: python scripts/globe/build_history.py path/to/cliopatria.geojson
"""
import json
import os
import sys
from collections import defaultdict

import numpy as np
from PIL import Image, ImageDraw

RES = 4  # cells per degree
W, H = 360 * RES, 180 * RES
TILE = 30 * RES
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'globe', 'history')


def rings(geom):
    if geom['type'] == 'Polygon':
        yield geom['coordinates']
    elif geom['type'] == 'MultiPolygon':
        yield from geom['coordinates']


def raster_cells(geom):
    """Cell indices (y*W + x) covered by the geometry (cell centres inside, holes respected)."""
    cells = []
    for poly in rings(geom):
        outer = poly[0]
        xs = [p[0] for p in outer]
        ys = [p[1] for p in outer]
        x0 = max(0, int(np.floor((min(xs) + 180) * RES)) - 1)
        x1 = min(W, int(np.ceil((max(xs) + 180) * RES)) + 1)
        y0 = max(0, int(np.floor((90 - max(ys)) * RES)) - 1)
        y1 = min(H, int(np.ceil((90 - min(ys)) * RES)) + 1)
        if x1 <= x0 or y1 <= y0:
            continue
        im = Image.new('L', (x1 - x0, y1 - y0), 0)
        dr = ImageDraw.Draw(im)
        # Pixel (i, j) covers [i, i+1); shift by half a cell so the test is at cell centres
        to_px = lambda p: ((p[0] + 180) * RES - x0 - 0.5, (90 - p[1]) * RES - y0 - 0.5)
        dr.polygon([to_px(p) for p in outer], fill=1)
        for hole in poly[1:]:
            dr.polygon([to_px(p) for p in hole], fill=0)
        m = np.asarray(im, dtype=bool)
        if not m.any():
            # Small polities still own the cell they sit in
            cx = int((np.mean(xs) + 180) * RES)
            cy = int((90 - np.mean(ys)) * RES)
            if 0 <= cx < W and 0 <= cy < H:
                cells.append(np.array([cy * W + cx]))
            continue
        yy, xx = np.nonzero(m)
        cells.append((yy + y0) * W + (xx + x0))
    return np.unique(np.concatenate(cells)) if cells else np.array([], dtype=np.int64)


def main(path: str) -> None:
    with open(path, encoding='utf-8') as f:
        feats = json.load(f)['features']
    names, index = [], {}
    per_cell = defaultdict(list)
    for k, ft in enumerate(feats):
        p = ft['properties']
        # RELATION rows are unions of a suzerain and its subjects (e.g. a kingdom 'nominally subject
        # to' an empire); their shapes reach far beyond either, so they are left out
        if not ft.get('geometry') or p.get('Type') == 'RELATION':
            continue
        key = p['Name']
        if key not in index:
            index[key] = len(names)
            names.append([p['Name'], p.get('Wikipedia') or '', p.get('Wikidata') or '', p.get('Type') or 'POLITY', p.get('MemberOf') or ''])
        e = index[key]
        for c in raster_cells(ft['geometry']):
            per_cell[int(c)].append((e, int(p['FromYear']), int(p['ToYear'])))
        if k % 2000 == 0:
            print(k, len(per_cell))

    # Merge each entity's touching or overlapping spans per cell
    merged = {}
    for c, iv in per_cell.items():
        iv.sort(key=lambda t: (t[0], t[1]))
        out = []
        for e, a, b in iv:
            if out and out[-1][0] == e and a <= out[-1][2] + 1:
                out[-1][2] = max(out[-1][2], b)
            else:
                out.append([e, a, b])
        out.sort(key=lambda t: (t[1], t[2]))
        merged[c] = out

    os.makedirs(OUT, exist_ok=True)
    for name in os.listdir(OUT):
        if name.startswith('t_') and name.endswith('.bin'):
            os.remove(os.path.join(OUT, name))
    total = 0
    tiles = []
    for tr in range(H // TILE):
        for tc in range(W // TILE):
            cell_list = np.zeros(TILE * TILE, np.uint16)
            lists = {}
            data, offsets = [], [0]
            for j in range(TILE):
                for i in range(TILE):
                    c = (tr * TILE + j) * W + (tc * TILE + i)
                    iv = merged.get(c)
                    if not iv:
                        continue
                    key = tuple(v for t in iv for v in t)
                    if key not in lists:
                        lists[key] = len(lists)
                        data.extend(key)
                        offsets.append(len(data))
                    cell_list[j * TILE + i] = lists[key] + 1
            if not lists:
                continue
            assert len(lists) < 65535
            buf = (
                cell_list.astype('<u2').tobytes()
                + np.array([len(lists)], '<u4').tobytes()
                + np.array(offsets, '<u4').tobytes()
                + np.array(data, dtype='<i2').tobytes()
            )
            fn = f't_{tr}_{tc}.bin'
            with open(os.path.join(OUT, fn), 'wb') as f:
                f.write(buf)
            tiles.append(fn)
            total += len(buf)
    assert len(names) < 32768
    meta = {
        'source': {
            'title': 'Cliopatria (Seshat Global History Databank), via GitHub release on main',
            'citation': 'Bennett, J. S. et al. (2025). Cliopatria – a geospatial database of world-wide political entities from 3400BCE to 2024CE. Scientific Data 12, 247.',
            'url': 'https://doi.org/10.1038/s41597-025-04516-9',
            'data': 'https://github.com/Seshat-Global-History-Databank/cliopatria',
            'licence': 'CC BY 4.0',
            'note': 'Polygons are one scholarly reconstruction; borders before modern surveys are uncertain. Rasterised here to 0.25-degree cells (changes made: rasterised, merged consecutive spans, and left out RELATION rows).',
        },
        'res': RES,
        'tile': TILE,
        'tiles': tiles,
        'minYear': -3400,
        'maxYear': 2024,
        'entities': names,
    }
    with open(os.path.join(OUT, 'entities.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, separators=(',', ':'))
    print('entities', len(names), 'tiles', len(tiles), 'bytes', total, 'entities.json', os.path.getsize(os.path.join(OUT, 'entities.json')))


if __name__ == '__main__':
    main(sys.argv[1])
