"""
Build the globe's soil rasters from ISRIC SoilGrids 2.0 (CC-BY 4.0).

Source: Poggio et al. (2021) SoilGrids 2.0, SOIL 7, 217-240, https://doi.org/10.5194/soil-7-217-2021
Service: https://maps.isric.org (OGC WCS), requested directly in EPSG:4326 at 0.25 degrees.

Outputs in public/assets/globe/soil/ (equirectangular, 1440 x 720, north up, lon -180..180):
  texture_d0..d5.png  RGB = clay, sand, silt in g/kg / 4   (0,0,0 = no data)
                      depths 0-5, 5-15, 15-30, 30-60, 60-100, 100-200 cm
  classes.png         R = USDA texture class of the 0-30 cm layer (1-12, 0 = no data)
                      G = WRB reference soil group with the highest SoilGrids probability, index + 1 (0 = no data)
                      B = 0
  chem.png            R = organic carbon 0-5 cm in g/kg (capped 255)
                      G = pH(H2O) x 10 at 0-5 cm, B = pH(H2O) x 10 at 30-60 cm
  soil.json           legend: depths, USDA classes, WRB groups with SoilGrids colours, source

Usage:  python scripts/globe/build_soil.py [cache_dir]
Requires numpy, tifffile, Pillow, requests.
"""
import io
import json
import os
import sys
import time

import numpy as np
import requests
import tifffile
from PIL import Image

W, H = 1440, 720
DEPTHS = ['0-5cm', '5-15cm', '15-30cm', '30-60cm', '60-100cm', '100-200cm']
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'globe', 'soil')
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '.soil_cache')

# SoilGrids WRB groups in legend order (index -> group, colour), from
# https://files.isric.org/soilgrids/latest/data/wrb/MostProbable.qml
WRB = [
    ('Acrisols', '#9b1270'), ('Albeluvisols', '#ceab76'), ('Alisols', '#bc1f47'), ('Andosols', '#243d9a'),
    ('Arenosols', '#a91d99'), ('Calcisols', '#52da36'), ('Cambisols', '#f9e05f'), ('Chernozems', '#3c2323'),
    ('Cryosols', '#e8fdfd'), ('Durisols', '#e9c8a9'), ('Ferralsols', '#dc7e3d'), ('Fluvisols', '#38f3ff'),
    ('Gleysols', '#7a99c7'), ('Gypsisols', '#f8fbd3'), ('Histosols', '#4d4433'), ('Kastanozems', '#8b5739'),
    ('Leptosols', '#d5d7d9'), ('Lixisols', '#f4a6b6'), ('Luvisols', '#f29eb6'), ('Nitisols', '#ff6e2e'),
    ('Phaeozems', '#b8834f'), ('Planosols', '#f49d7b'), ('Plinthosols', '#7b0000'), ('Podzols', '#00c900'),
    ('Regosols', '#ffe1c9'), ('Solonchaks', '#ff00fe'), ('Solonetz', '#ffd7d8'), ('Stagnosols', '#41c1fe'),
    ('Umbrisols', '#7b6b62'), ('Vertisols', '#9e7c49'),
]

# USDA texture classes (Soil Survey Manual, USDA Handbook 18) with conventional triangle colours
USDA = [
    ('Clay', '#c86b4a'), ('Silty clay', '#b77a63'), ('Sandy clay', '#d48a55'), ('Clay loam', '#c99a6b'),
    ('Silty clay loam', '#b9a07f'), ('Sandy clay loam', '#d9a96f'), ('Loam', '#b8a35e'), ('Silt loam', '#a7ae7a'),
    ('Sandy loam', '#e2c27b'), ('Silt', '#9fb39a'), ('Loamy sand', '#ead08f'), ('Sand', '#f2e2a8'),
]


def wcs(prop: str, coverage: str) -> np.ndarray:
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, f'{coverage}.tif')
    if not os.path.exists(path):
        url = (
            f'https://maps.isric.org/mapserv?map=/map/{prop}.map&SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage'
            f'&COVERAGEID={coverage}&FORMAT=image/tiff&SUBSET=long(-180,180)&SUBSET=lat(-90,90)'
            '&SUBSETTINGCRS=http://www.opengis.net/def/crs/EPSG/0/4326'
            '&OUTPUTCRS=http://www.opengis.net/def/crs/EPSG/0/4326'
            f'&SCALESIZE=long({W}),lat({H})'
        )
        for attempt in range(4):
            r = requests.get(url, timeout=300)
            if r.ok and r.content[:2] in (b'II', b'MM'):
                break
            time.sleep(5 * (attempt + 1))
        else:
            raise RuntimeError(f'{coverage}: {r.status_code} {r.text[:200]}')
        with open(path, 'wb') as f:
            f.write(r.content)
        print('fetched', coverage, len(r.content))
    return regrid(path, coverage)


def regrid(path: str, coverage: str) -> np.ndarray:
    """Place a WCS result on the true global grid. The service crops to its own data extent
    (about 82.7 N to 56 S) and stretches that over the requested size, so rows must be
    re-located from the GeoTIFF tie point and pixel scale, never assumed to span -90..90."""
    with tifffile.TiffFile(path) as t:
        page = t.pages[0]
        a = page.asarray()
        sx, sy = page.tags['ModelPixelScaleTag'].value[:2]
        x0, y0 = page.tags['ModelTiepointTag'].value[3:5]
    lat = 90 - (np.arange(H) + 0.5) / (H / 180)
    lon = -180 + (np.arange(W) + 0.5) / (W / 360)
    rows = np.floor((y0 - lat) / sy).astype(int)
    cols = np.floor((lon - x0) / sx).astype(int)
    ok_r = (rows >= 0) & (rows < a.shape[0])
    ok_c = (cols >= 0) & (cols < a.shape[1])
    out = np.zeros((H, W), a.dtype)
    out[np.ix_(ok_r, ok_c)] = a[np.ix_(rows[ok_r], cols[ok_c])]
    print('regrid', coverage, a.shape, 'tie', round(y0, 3), 'scale', round(sy, 4))
    return out


def usda_class(clay: np.ndarray, sand: np.ndarray, silt: np.ndarray) -> np.ndarray:
    """USDA texture class index 1-12 from percentages (0 where no data)."""
    c, s, si = clay, sand, silt
    out = np.zeros(c.shape, np.uint8)
    rules = [
        (12, (si + 1.5 * c) < 15),
        (11, ((si + 1.5 * c) >= 15) & ((si + 2 * c) < 30)),
        (9, ((c >= 7) & (c < 20) & (s > 52) & ((si + 2 * c) >= 30)) | ((c < 7) & (si < 50) & ((si + 2 * c) >= 30))),
        (7, (c >= 7) & (c < 27) & (si >= 28) & (si < 50) & (s <= 52)),
        (8, ((si >= 50) & (c >= 12) & (c < 27)) | ((si >= 50) & (si < 80) & (c < 12))),
        (10, (si >= 80) & (c < 12)),
        (6, (c >= 20) & (c < 35) & (si < 28) & (s > 45)),
        (4, (c >= 27) & (c < 40) & (s > 20) & (s <= 45)),
        (5, (c >= 27) & (c < 40) & (s <= 20)),
        (3, (c >= 35) & (s > 45)),
        (2, (c >= 40) & (si >= 40)),
        (1, (c >= 40) & (s <= 45) & (si < 40)),
    ]
    for idx, mask in rules:
        out[(out == 0) & mask] = idx
    return out


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    tex = {}
    for d in DEPTHS:
        clay = wcs('clay', f'clay_{d}_mean').astype(np.float32)
        sand = wcs('sand', f'sand_{d}_mean').astype(np.float32)
        silt = wcs('silt', f'silt_{d}_mean').astype(np.float32)
        valid = (clay + sand + silt) > 0
        tex[d] = (clay, sand, silt, valid)
        rgb = np.stack([clay, sand, silt], -1) / 4.0
        rgb = np.clip(np.round(rgb), 0, 255).astype(np.uint8)
        rgb[~valid] = 0
        Image.fromarray(rgb, 'RGB').save(os.path.join(OUT, f'texture_d{DEPTHS.index(d)}.png'), optimize=True)

    # Topsoil (0-30 cm) texture, thickness-weighted, as percentages
    wts = {'0-5cm': 5, '5-15cm': 10, '15-30cm': 15}
    acc = [np.zeros((H, W), np.float32) for _ in range(3)]
    for d, w in wts.items():
        for k in range(3):
            acc[k] += tex[d][k] * w
    tot = sum(wts.values())
    clay, sand, silt = (a / tot for a in acc)
    s = clay + sand + silt
    valid = s > 0
    pct = [np.where(valid, a / np.where(valid, s, 1) * 100, 0) for a in (clay, sand, silt)]
    usda = usda_class(pct[0], pct[1], pct[2])
    usda[~valid] = 0

    # The group with the highest SoilGrids probability. Built from the 30 probability layers
    # rather than the MostProbable class map: a coarse request samples single 250 m pixels, which
    # for a class map is noise, while probabilities vary smoothly; and in the class map 0 means
    # both Acrisols and no data.
    probs = np.stack([wcs('wrb', name).astype(np.int16) for name, _ in WRB])
    best = probs.argmax(0)
    wrb_code = np.where(valid & (probs.max(0) > 0), best + 1, 0).astype(np.uint8)
    classes = np.stack([usda, wrb_code, np.zeros_like(usda)], -1)
    Image.fromarray(classes, 'RGB').save(os.path.join(OUT, 'classes.png'), optimize=True)

    soc = wcs('soc', 'soc_0-5cm_mean').astype(np.float32) / 10.0  # dg/kg -> g/kg
    ph0 = wcs('phh2o', 'phh2o_0-5cm_mean').astype(np.float32)  # pH x 10
    ph3 = wcs('phh2o', 'phh2o_30-60cm_mean').astype(np.float32)
    chem = np.stack([np.clip(soc, 0, 255), np.clip(ph0, 0, 255), np.clip(ph3, 0, 255)], -1).round().astype(np.uint8)
    chem[~valid] = 0
    Image.fromarray(chem, 'RGB').save(os.path.join(OUT, 'chem.png'), optimize=True)

    legend = {
        'source': {
            'title': 'SoilGrids 2.0 (ISRIC — World Soil Information)',
            'citation': 'Poggio, L. et al. (2021). SoilGrids 2.0: producing soil information for the globe with quantified spatial uncertainty. SOIL 7, 217–240.',
            'url': 'https://doi.org/10.5194/soil-7-217-2021',
            'service': 'https://maps.isric.org',
            'licence': 'CC BY 4.0',
            'resolution': '0.25 degrees (resampled by the ISRIC WCS from 250 m predictions)',
            'built': time.strftime('%Y-%m-%d'),
            'note': 'Model predictions, not field surveys: each cell is SoilGrids’ mean estimate. The texture class is computed here from the predicted clay, sand and silt of the top 30 cm using the USDA rules.',
        },
        'depths': DEPTHS,
        'usda': [{'id': i + 1, 'name': n, 'color': c} for i, (n, c) in enumerate(USDA)],
        'wrb': [{'id': i + 1, 'name': n, 'color': c} for i, (n, c) in enumerate(WRB)],
    }
    with open(os.path.join(OUT, 'soil.json'), 'w', encoding='utf-8') as f:
        json.dump(legend, f, ensure_ascii=False, indent=1)

    # Known places must land on their textbook soils, or the grid is misplaced
    names = [n for n, _ in WRB]
    for place, (lat, lon), want in [
        ('Deccan lava plateau', (19.5, 76.0), 'Vertisols'),
        ('Ukrainian steppe', (49.0, 35.0), 'Chernozems'),
        ('Congo basin', (0.0, 22.0), 'Ferralsols'),
        ('Finland', (63.0, 27.0), 'Podzols'),
        ('Bengal delta', (24.0, 90.0), 'Fluvisols'),
    ]:
        r, c = int((90 - lat) * 4), int((lon + 180) * 4)
        got = names[wrb_code[r, c] - 1] if wrb_code[r, c] else None
        assert got == want, f'{place}: expected {want}, got {got}'
    counts = np.bincount(usda[valid], minlength=13)
    print('USDA class counts', {USDA[i - 1][0]: int(counts[i]) for i in range(1, 13)})
    print('valid cells', int(valid.sum()))
    for name in sorted(os.listdir(OUT)):
        print(name, os.path.getsize(os.path.join(OUT, name)))


if __name__ == '__main__':
    main()
