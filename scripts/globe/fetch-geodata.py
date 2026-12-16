#!/usr/bin/env python3
"""
Deterministic Open Geospatial Data Downloader & Preprocessor for Tark Earth-Systems 3D Globe.

Downloads and verifies open geospatial datasets into scripts/globe/raw/ (gitignored),
synthesizes Tark-styled bathymetric & hypsometric PBR textures into scripts/globe/processed/ (gitignored),
and outputs paired deterministic spatial metadata into public/assets/globe/globe_geodata.json.

Idempotent: re-running with cached raw files produces identical outputs.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import os
import re
from pathlib import Path
from typing import Any

import numpy as np
import requests
from PIL import Image, ImageDraw

ROOT_DIR = Path(__file__).resolve().parents[2]
RAW_DIR = ROOT_DIR / "scripts" / "globe" / "raw"
PROCESSED_DIR = ROOT_DIR / "scripts" / "globe" / "processed"
PUBLIC_GLOBE_DIR = ROOT_DIR / "public" / "assets" / "globe"

SOURCES = {
    "earth_topology.png": "https://raw.githubusercontent.com/vasturiano/three-globe/master/example/img/earth-topology.png",
    "elev_bump_4k.jpg": "https://raw.githubusercontent.com/turban/webgl-earth/master/images/elev_bump_4k.jpg",
    "earth_blue_marble.jpg": "https://raw.githubusercontent.com/vasturiano/three-globe/master/example/img/earth-blue-marble.jpg",
    "ne_110m_land.geojson": "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson",
    "ne_110m_admin_0_countries.geojson": "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson",
    "ne_50m_rivers_lake_centerlines.geojson": "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_rivers_lake_centerlines.geojson",
    "PB2002_boundaries.json": "https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_boundaries.json",
    "PB2002_plates.json": "https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_plates.json",
    "PB2002_orogens.json": "https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_orogens.json",
    "volcano_db.csv": "https://raw.githubusercontent.com/plotly/datasets/master/volcano_db.csv",
}

TEX_W = 2048
TEX_H = 1024


def download_file(filename: str, url: str, force: bool = False) -> Path:
    dest = RAW_DIR / filename
    if dest.exists() and dest.stat().st_size > 0 and not force:
        return dest
    print(f"[fetch] Downloading {filename} ...")
    resp = requests.get(url, timeout=90)
    resp.raise_for_status()
    dest.write_bytes(resp.content)
    print(f"[fetch] Saved {filename} ({dest.stat().st_size:,} bytes)")
    return dest


def rasterize_land_mask(land_geojson: dict[str, Any], width: int, height: int) -> np.ndarray:
    """Rasterize Natural Earth 110m land polygons to equirectangular boolean mask (top=90N, bottom=-90S)."""
    mask_img = Image.new("L", (width, height), 0)
    draw = ImageDraw.Draw(mask_img)

    def lonlat_to_px(lon: float, lat: float) -> tuple[float, float]:
        x = (lon + 180.0) / 360.0 * (width - 1)
        y = (90.0 - lat) / 180.0 * (height - 1)
        return (x, y)

    def draw_poly(rings: list[list[list[float]]]) -> None:
        if not rings:
            return
        outer = [lonlat_to_px(pt[0], pt[1]) for pt in rings[0]]
        if len(outer) >= 3:
            draw.polygon(outer, fill=255)
        for hole in rings[1:]:
            hole_pts = [lonlat_to_px(pt[0], pt[1]) for pt in hole]
            if len(hole_pts) >= 3:
                draw.polygon(hole_pts, fill=0)

    for feat in land_geojson.get("features", []):
        geom = feat.get("geometry") or {}
        gtype = geom.get("type")
        coords = geom.get("coordinates") or []
        if gtype == "Polygon":
            draw_poly(coords)
        elif gtype == "MultiPolygon":
            for poly in coords:
                draw_poly(poly)

    return np.asarray(mask_img, dtype=np.float32) / 255.0


def build_elevation_and_textures(
    topo_path: Path,
    bump_path: Path,
    blue_marble_path: Path,
    land_geojson: dict[str, Any],
) -> tuple[np.ndarray, Image.Image, Image.Image, Image.Image]:
    """
    Build deterministic normalized elevation field in [-1.0, +1.0] (2048x1024, row 0 = +90N)
    and synthesize Tark PBR albedo, roughness, and heightmap PNGs.
    """
    topo_img = Image.open(topo_path).convert("L").resize((TEX_W, TEX_H), Image.Resampling.BILINEAR)
    bump_img = Image.open(bump_path).convert("L").resize((TEX_W, TEX_H), Image.Resampling.BILINEAR)
    bm_img = Image.open(blue_marble_path).convert("RGB").resize((TEX_W, TEX_H), Image.Resampling.BILINEAR)

    topo = np.asarray(topo_img, dtype=np.float32) / 255.0
    bump = np.asarray(bump_img, dtype=np.float32) / 255.0
    bm = np.asarray(bm_img, dtype=np.float32) / 255.0

    land_mask = rasterize_land_mask(land_geojson, TEX_W, TEX_H) > 0.5

    # Ocean bathymetry signal from Blue Marble marine shelf/ridge/trench color + topo
    # Shallow shelves & ridges have higher G+B than abyssal plains and trenches.
    bm_bathy = 0.35 * bm[:, :, 1] + 0.65 * bm[:, :, 2]
    # Suppress polar sea-ice whiteness (>0.65 brightness near poles) so bathymetry stays clean
    bm_bathy = np.where(bm[:, :, 0] > 0.45, 0.22, bm_bathy)
    ocean_signal = 0.78 * bm_bathy + 0.22 * topo
    ocean_vals = ocean_signal[~land_mask]
    ocean_min = float(np.percentile(ocean_vals, 0.3))
    ocean_shelf = float(np.percentile(ocean_vals, 96.5))
    if ocean_shelf <= ocean_min + 1e-4:
        ocean_shelf = ocean_min + 0.25

    # Blend topo and bump for land detail (elev_bump_4k has sharp mountain ridges like Himalayas & Andes)
    land_combo = 0.45 * topo + 0.55 * bump
    land_low = float(np.percentile(land_combo[land_mask], 1.0))
    land_peak = float(np.max(land_combo[land_mask]))
    if land_peak <= land_low + 1e-4:
        land_peak = land_low + 0.5

    # Ocean: [-1.0, -0.02]
    ocean_scaled = -1.0 + 0.98 * np.clip((ocean_signal - ocean_min) / max(1e-4, ocean_shelf - ocean_min), 0.0, 1.0)
    ocean_scaled = np.clip(ocean_scaled, -1.0, -0.02)

    # Land: [0.01, +1.0] with gentle gamma so plains sit around 0.03-0.18 and Himalayas/Andes reach 0.75-1.0
    land_scaled = (land_combo - land_low) / max(1e-4, land_peak - land_low)
    land_scaled = np.clip(land_scaled, 0.0, 1.0)
    land_scaled = 0.01 + 0.99 * np.power(land_scaled, 0.85)

    elev_norm = np.where(land_mask, land_scaled, ocean_scaled).astype(np.float32)

    # Compute smooth hillshade from elev_norm for crisp Tark relief readability
    dy, dx = np.gradient(elev_norm)
    slope = np.hypot(dx * 24.0, dy * 24.0)
    aspect = np.arctan2(-dy, dx)
    zenith = math.radians(48.0)
    azimuth = math.radians(315.0)
    hs = (
        math.cos(zenith) * (1.0 / np.sqrt(1.0 + slope * slope))
        + math.sin(zenith) * (slope / np.sqrt(1.0 + slope * slope)) * np.cos(azimuth - aspect)
    )
    hs = np.clip(hs, 0.50, 1.28)

    # Synthesize Tark Albedo RGB:
    # Oceans: Chamber Void/Navy #020916 -> #041228 -> #071630 -> ridge #0d2b4e -> shelf #164873
    # Land: #1b3554 -> #2c4a6b -> #5a6d7a -> #9c927d -> #c8b998 -> #e0d0ab
    albedo = np.zeros((TEX_H, TEX_W, 3), dtype=np.float32)

    t_ocean = np.clip(1.0 + elev_norm, 0.0, 1.0)
    ocean_stops = np.array([0.0, 0.30, 0.58, 0.82, 0.96, 1.0], dtype=np.float32)
    ocean_colors = np.array(
        [
            [2, 9, 22],      # Deep trench #020916
            [4, 18, 40],     # Chamber Shell #041228
            [7, 22, 48],     # Chamber Ground #071630
            [11, 36, 68],    # Mid-ocean ridge
            [16, 54, 92],    # Continental slope
            [24, 76, 118],   # Coastal shelf
        ],
        dtype=np.float32,
    )

    t_land = np.clip(elev_norm, 0.0, 1.0)
    land_stops = np.array([0.0, 0.08, 0.24, 0.48, 0.72, 0.92, 1.0], dtype=np.float32)
    land_colors = np.array(
        [
            [27, 53, 84],     # #1b3554 coastal lowlands
            [38, 69, 98],     # #264562 plains
            [67, 90, 106],    # #435a6a foothills / uplands
            [122, 126, 117],  # #7a7e75 plateaus
            [178, 165, 134],  # #b2a586 alpine ridges
            [200, 185, 152],  # #c8b998 Tark muted gold
            [224, 208, 171],  # #e0d0ab Tark warm gold peaks
        ],
        dtype=np.float32,
    )

    for c in range(3):
        oc_c = np.interp(t_ocean, ocean_stops, ocean_colors[:, c])
        ln_c = np.interp(t_land, land_stops, land_colors[:, c])
        oc_shaded = oc_c * (0.82 + 0.22 * hs)
        ln_shaded = ln_c * (0.72 + 0.34 * hs)
        albedo[:, :, c] = np.where(land_mask, ln_shaded, oc_shaded)

    # Crisp coastline rim (#1e6a86 muted Tark cyan along land/sea boundary)
    land_u8 = land_mask.astype(np.float32)
    edge = np.abs(np.gradient(land_u8, axis=0)) + np.abs(np.gradient(land_u8, axis=1))
    coast_rim = np.clip(edge * 1.35, 0.0, 1.0)
    coast_rgb = np.array([34, 148, 172], dtype=np.float32)
    for c in range(3):
        albedo[:, :, c] = albedo[:, :, c] * (1.0 - 0.55 * coast_rim) + coast_rgb[c] * (0.55 * coast_rim)

    albedo_u8 = np.clip(albedo, 0, 255).astype(np.uint8)
    albedo_img = Image.fromarray(albedo_u8, mode="RGB")

    # Synthesize Tark Roughness map: oceans smoother (0.40), shelves (0.52), land matte (0.85)
    roughness = np.where(land_mask, 0.86 - 0.08 * t_land, 0.38 + 0.14 * t_ocean)
    roughness_u8 = np.clip(roughness * 255.0, 0, 255).astype(np.uint8)
    roughness_img = Image.fromarray(roughness_u8, mode="L")

    hm_u8 = np.clip((elev_norm + 1.0) * 0.5 * 255.0, 0, 255).astype(np.uint8)
    heightmap_img = Image.fromarray(hm_u8, mode="L")

    return elev_norm, albedo_img, roughness_img, heightmap_img


def extract_elev_grid(elev_norm: np.ndarray) -> dict[str, Any]:
    """
    Downsample 2048x1024 elev_norm (row 0 = +90N) to 360x180 1-degree grid
    ordered south_to_north (row 0 = -89.5S, row 179 = +89.5N) and west_to_east (col 0 = -179.5W).
    Matches equirectangular UV v = (lat + 90) / 180 and u = (lon + 180) / 360.
    """
    w, h = 360, 180
    # Sample at exact 1-degree cell centers: lat = -89.5 + row, lon = -179.5 + col
    values: list[float] = []
    for row in range(h):
        lat = -89.5 + row
        py = (90.0 - lat) / 180.0 * (TEX_H - 1)
        iy = int(round(py))
        iy = max(0, min(TEX_H - 1, iy))
        for col in range(w):
            lon = -179.5 + col
            px = (lon + 180.0) / 360.0 * (TEX_W - 1)
            ix = int(round(px))
            ix = max(0, min(TEX_W - 1, ix))
            values.append(round(float(elev_norm[iy, ix]), 4))

    return {
        "width": w,
        "height": h,
        "lat_order": "south_to_north",
        "lon_order": "west_to_east",
        "values": values,
    }


def sample_elev_norm_bilinear(elev_norm: np.ndarray, lat: float, lon: float) -> float:
    lon_wrapped = ((lon + 180.0) % 360.0) - 180.0
    lat_clamped = max(-90.0, min(90.0, lat))
    x = (lon_wrapped + 180.0) / 360.0 * (TEX_W - 1)
    y = (90.0 - lat_clamped) / 180.0 * (TEX_H - 1)
    x0 = int(math.floor(x))
    y0 = int(math.floor(y))
    x1 = min(TEX_W - 1, x0 + 1)
    y1 = min(TEX_H - 1, y0 + 1)
    fx = x - x0
    fy = y - y0
    v00 = float(elev_norm[y0, x0])
    v10 = float(elev_norm[y0, x1])
    v01 = float(elev_norm[y1, x0])
    v11 = float(elev_norm[y1, x1])
    return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy


def polygon_centroid(ring: list[list[float]]) -> tuple[float, float]:
    if not ring:
        return (0.0, 0.0)
    lons = [p[0] for p in ring]
    lats = [p[1] for p in ring]
    return (sum(lats) / len(lats), sum(lons) / len(lons))


def extract_countries(countries_geojson: dict[str, Any]) -> list[dict[str, Any]]:
    countries: list[dict[str, Any]] = []
    seen_iso: set[str] = set()
    for feat in countries_geojson.get("features", []):
        props = feat.get("properties") or {}
        iso3 = (
            props.get("ISO_A3")
            if props.get("ISO_A3") and props.get("ISO_A3") != "-99"
            else props.get("ADM0_A3") or ""
        )
        iso3 = str(iso3).strip().upper()
        name = str(props.get("NAME") or props.get("ADMIN") or "").strip()
        if not iso3 or len(iso3) != 3 or iso3 in seen_iso:
            continue

        # Prefer LABEL_Y / LABEL_X if present, else compute largest polygon centroid
        lat = props.get("LABEL_Y")
        lon = props.get("LABEL_X")
        if lat is None or lon is None:
            geom = feat.get("geometry") or {}
            gtype = geom.get("type")
            coords = geom.get("coordinates") or []
            if gtype == "Polygon" and coords:
                lat, lon = polygon_centroid(coords[0])
            elif gtype == "MultiPolygon" and coords:
                largest = max(coords, key=lambda p: len(p[0]) if p else 0)
                lat, lon = polygon_centroid(largest[0])
            else:
                continue

        seen_iso.add(iso3)
        countries.append(
            {
                "iso3": iso3,
                "name": name,
                "lat": round(float(lat), 4),
                "lon": round(float(lon), 4),
                "subregion": str(props.get("SUBREGION") or ""),
            }
        )
    countries.sort(key=lambda c: c["iso3"])
    return countries


def classify_pb2002_type(raw_type: str, plate_a: str, plate_b: str, name: str) -> str:
    t = (raw_type or "").strip().upper()
    n = (name or "").upper()
    if any(k in t for k in ("SUB", "CONV", "CCB", "OCB")) or "SUBDUCTION" in n or "TRENCH" in n:
        return "convergent"
    if any(k in t for k in ("RIDGE", "RIFT", "OSR", "CRB", "DIV", "SPREAD")) or "RIDGE" in n or "RIFT" in n:
        return "divergent"
    if any(k in t for k in ("TRANS", "OTF", "CTF", "FAULT")) or "TRANSFORM" in n or "FAULT" in n:
        return "transform"

    pair = frozenset([plate_a.strip().upper(), plate_b.strip().upper()])
    # Continental collision / convergence zones without 'subduction' tag in PB2002
    convergent_pairs = {
        frozenset(["IN", "EU"]),  # Himalayas
        frozenset(["AR", "EU"]),  # Zagros / Bitlis
        frozenset(["EU", "AF"]),  # Alpine-Mediterranean
        frozenset(["IN", "AU"]),
        frozenset(["AS", "EU"]),
        frozenset(["OK", "EU"]),
        frozenset(["ND", "EU"]),
        frozenset(["PS", "EU"]),
        frozenset(["SU", "BU"]),
        frozenset(["SW", "PA"]),
        frozenset(["TO", "AU"]),
        frozenset(["KE", "AU"]),
        frozenset(["NH", "AU"]),
    }
    if pair in convergent_pairs:
        return "convergent"

    # Major divergent mid-ocean ridges & continental rifts
    divergent_pairs = {
        frozenset(["NA", "EU"]),  # North Mid-Atlantic Ridge
        frozenset(["NA", "AF"]),  # Central Mid-Atlantic Ridge
        frozenset(["AF", "SA"]),  # South Mid-Atlantic Ridge
        frozenset(["AR", "AF"]),  # Red Sea Rift
        frozenset(["AR", "SO"]),  # Gulf of Aden
        frozenset(["AF", "SO"]),  # East African Rift
        frozenset(["SO", "IN"]),  # Carlsberg Ridge
        frozenset(["AF", "IN"]),
        frozenset(["SO", "AN"]),  # Southwest Indian Ridge
        frozenset(["AF", "AN"]),  # Southwest Indian Ridge
        frozenset(["AU", "AN"]),  # Southeast Indian Ridge
        frozenset(["IN", "AN"]),
        frozenset(["PA", "AN"]),  # Pacific-Antarctic Ridge
        frozenset(["NZ", "AN"]),  # Chile Rise
        frozenset(["PA", "NZ"]),  # East Pacific Rise
        frozenset(["PA", "CO"]),  # East Pacific Rise
        frozenset(["CO", "NZ"]),  # Galapagos Spreading Center
        frozenset(["PA", "JF"]),  # Juan de Fuca Ridge
        frozenset(["PA", "RI"]),
        frozenset(["PA", "EA"]),
        frozenset(["NZ", "EA"]),
        frozenset(["PA", "JZ"]),
        frozenset(["SO", "AU"]),
        frozenset(["BR", "AU"]),
        frozenset(["PA", "BR"]),
        frozenset(["MA", "PA"]),
        frozenset(["NB", "AU"]),
    }
    if pair in divergent_pairs:
        return "divergent"

    return "transform"


def simplify_coords_latlon(coords_lonlat: list[list[float]], max_pts: int = 24) -> list[list[float]]:
    if len(coords_lonlat) <= max_pts:
        return [[round(pt[1], 3), round(pt[0], 3)] for pt in coords_lonlat]
    step = (len(coords_lonlat) - 1) / (max_pts - 1)
    out = []
    for i in range(max_pts):
        idx = min(len(coords_lonlat) - 1, int(round(i * step)))
        pt = coords_lonlat[idx]
        out.append([round(pt[1], 3), round(pt[0], 3)])
    return out


def extract_tectonic_boundaries(pb_geojson: dict[str, Any]) -> list[dict[str, Any]]:
    boundaries: list[dict[str, Any]] = []
    for idx, feat in enumerate(pb_geojson.get("features", [])):
        props = feat.get("properties") or {}
        geom = feat.get("geometry") or {}
        gtype = geom.get("type")
        coords = geom.get("coordinates") or []
        raw_type = str(props.get("Type") or props.get("TYPE") or props.get("Layer") or "")
        plate_a = str(props.get("PlateA") or "")
        plate_b = str(props.get("PlateB") or "")
        name = str(props.get("Name") or props.get("LAYER") or f"PB2002_{idx}")
        btype = classify_pb2002_type(raw_type, plate_a, plate_b, name)

        lines = [coords] if gtype == "LineString" else (coords if gtype == "MultiLineString" else [])
        for seg_idx, line in enumerate(lines):
            if len(line) < 2:
                continue
            latlon = simplify_coords_latlon(line, max_pts=28)
            boundaries.append(
                {
                    "id": f"pb2002_{idx}_{seg_idx}",
                    "name": name,
                    "type": btype,
                    "raw_type": raw_type,
                    "coords": latlon,
                }
            )
    return boundaries


def extract_volcanoes(volcano_csv_path: Path) -> list[dict[str, Any]]:
    volcanoes: list[dict[str, Any]] = []
    with volcano_csv_path.open("r", encoding="utf-8", errors="replace", newline="") as f:
        reader = csv.DictReader(f)
        for idx, row in enumerate(reader):
            try:
                lat = float(row.get("Latitude") or row.get("latitude") or "")
                lon = float(row.get("Longitude") or row.get("longitude") or "")
            except ValueError:
                continue
            if not (-90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0):
                continue
            elev_raw = row.get("Elev") or row.get("Elevation (m)") or "0"
            try:
                elev_m = int(round(float(elev_raw)))
            except ValueError:
                elev_m = 0
            name = str(row.get("Volcano Name") or row.get("Name") or f"Volcano {idx}").strip()
            vtype = str(row.get("Type") or row.get("Primary Volcano Type") or "Stratovolcano").strip()
            country = str(row.get("Country") or "").strip()
            vid_num = str(row.get("Number") or idx).strip()
            slug = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")[:24]
            volcanoes.append(
                {
                    "id": f"volc_{vid_num}_{slug}",
                    "name": name,
                    "lat": round(lat, 4),
                    "lon": round(lon, 4),
                    "elev_m": elev_m,
                    "type": vtype,
                    "country": country,
                }
            )
    return volcanoes


# Deterministic river metadata overrides for key Phase 3 basins & Strahler order
RIVER_BASIN_RULES = [
    ("indus", "basin_indus", 6, None),
    ("sutlej", "basin_indus", 4, "river_indus"),
    ("chenab", "basin_indus", 4, "river_indus"),
    ("jhelum", "basin_indus", 4, "river_indus"),
    ("ravi", "basin_indus", 3, "river_indus"),
    ("beas", "basin_indus", 3, "river_indus"),
    ("ganges", "basin_ganga_brahmaputra", 7, None),
    ("ganga", "basin_ganga_brahmaputra", 7, None),
    ("brahmaputra", "basin_ganga_brahmaputra", 6, "river_ganges"),
    ("yarlung", "basin_ganga_brahmaputra", 6, "river_ganges"),
    ("yamuna", "basin_ganga_brahmaputra", 5, "river_ganges"),
    ("ghaghara", "basin_ganga_brahmaputra", 4, "river_ganges"),
    ("gandak", "basin_ganga_brahmaputra", 4, "river_ganges"),
    ("kosi", "basin_ganga_brahmaputra", 4, "river_ganges"),
    ("jinsha", "basin_yangtze", 6, "river_yangtze"),
    ("yangtze", "basin_yangtze", 7, None),
    ("chang jiang", "basin_yangtze", 7, None),
    ("yellow", "basin_yellow", 6, None),
    ("huang he", "basin_yellow", 6, None),
    ("mekong", "basin_mekong", 6, None),
    ("lancang", "basin_mekong", 6, None),
    ("irrawaddy", "basin_irrawaddy", 5, None),
    ("ayeyarwady", "basin_irrawaddy", 5, None),
    ("salween", "basin_salween", 5, None),
    ("amu darya", "basin_aral", 5, None),
    ("syr darya", "basin_aral", 5, None),
    ("white nile", "basin_nile", 5, "river_nile"),
    ("blue nile", "basin_nile", 5, "river_nile"),
    ("el bahr el abyad", "basin_nile", 5, "river_nile"),
    ("bahr el jebel", "basin_nile", 5, "river_nile"),
    ("el bahr el azraq", "basin_nile", 5, "river_nile"),
    ("abay", "basin_nile", 5, "river_nile"),
    ("nile", "basin_nile", 7, None),
    ("amazon", "basin_amazon", 8, None),
    ("negro", "basin_amazon", 6, "river_amazon"),
    ("madeira", "basin_amazon", 6, "river_amazon"),
    ("tapajos", "basin_amazon", 5, "river_amazon"),
    ("tigris", "basin_tigris_euphrates", 5, None),
    ("euphrates", "basin_tigris_euphrates", 5, None),
    ("mississippi", "basin_mississippi", 7, None),
    ("missouri", "basin_mississippi", 6, "river_mississippi"),
    ("ohio", "basin_mississippi", 5, "river_mississippi"),
    ("danube", "basin_danube", 6, None),
    ("rhine", "basin_rhine", 5, None),
    ("volga", "basin_volga", 6, None),
    ("congo", "basin_congo", 7, None),
    ("niger", "basin_niger", 6, None),
    ("zambezi", "basin_zambezi", 5, None),
    ("parana", "basin_parana", 6, None),
    ("orinoco", "basin_orinoco", 6, None),
    ("mackenzie", "basin_mackenzie", 6, None),
    ("murray", "basin_murray_darling", 5, None),
    ("darling", "basin_murray_darling", 4, "river_murray"),
]


def classify_river(name: str, scalerank: int) -> tuple[str, int, str | None]:
    lname = name.lower()
    for kw, basin_id, strahler, parent in RIVER_BASIN_RULES:
        if kw in lname:
            return basin_id, strahler, parent
    # Fallback based on Natural Earth scalerank (1..9 where smaller = larger river)
    if scalerank <= 2:
        strahler = 6
    elif scalerank <= 4:
        strahler = 5
    elif scalerank <= 6:
        strahler = 4
    else:
        strahler = 3
    slug = re.sub(r"[^a-z0-9]+", "_", lname).strip("_") or "minor"
    return f"basin_{slug}", strahler, None


def extract_rivers(rivers_geojson: dict[str, Any], elev_norm: np.ndarray) -> list[dict[str, Any]]:
    rivers: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    for idx, feat in enumerate(rivers_geojson.get("features", [])):
        props = feat.get("properties") or {}
        featurecla = str(props.get("featurecla") or "")
        if "lake" in featurecla.lower() and "centerline" not in featurecla.lower():
            continue
        raw_name = str(props.get("name") or "").strip()
        name_en = str(props.get("name_en") or "").strip()
        name = name_en or raw_name
        if not name:
            continue
        try:
            scalerank = int(props.get("scalerank") or 6)
        except (TypeError, ValueError):
            scalerank = 6

        geom = feat.get("geometry") or {}
        gtype = geom.get("type")
        coords = geom.get("coordinates") or []
        lines = [coords] if gtype == "LineString" else (coords if gtype == "MultiLineString" else [])
        if not lines:
            continue

        # Take the longest segment or emit each segment if significant
        basin_id, strahler, parent_id = classify_river(f"{raw_name} {name_en}".strip(), scalerank)
        # Keep Strahler >= 4 globally, plus all Strahler >= 3 in key Asian/global basins
        is_key_basin = basin_id != f"basin_{re.sub(r'[^a-z0-9]+', '_', name.lower()).strip('_') or 'minor'}"
        if strahler < 4 and not is_key_basin:
            continue

        slug = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")[:28]
        for seg_i, line in enumerate(lines):
            if len(line) < 2:
                continue
            latlon = simplify_coords_latlon(line, max_pts=36)
            # Ensure mouth-to-source ordering by checking elevation at endpoints!
            # Water flows from higher elevation (source) to lower elevation (mouth).
            e_start = sample_elev_norm_bilinear(elev_norm, latlon[0][0], latlon[0][1])
            e_end = sample_elev_norm_bilinear(elev_norm, latlon[-1][0], latlon[-1][1])
            if e_start > e_end + 0.005:
                latlon = list(reversed(latlon))

            base_rid = f"river_{slug}" if (len(lines) == 1 and seg_i == 0) else f"river_{slug}_{idx}_{seg_i}"
            rid = base_rid
            suffix = 1
            while rid in seen_ids:
                rid = f"{base_rid}_{suffix}"
                suffix += 1
            seen_ids.add(rid)
            entry: dict[str, Any] = {
                "id": rid,
                "name": name,
                "basin_id": basin_id,
                "strahler_order": strahler,
                "coords_mouth_to_source": latlon,
            }
            if parent_id:
                entry["parent_river_id"] = parent_id
            rivers.append(entry)

    return rivers


def build_orographic_profiles(elev_norm: np.ndarray) -> dict[str, Any]:
    """
    Sample 4 canonical orographic barrier transects directly from the ETOPO elevation raster:
    - himalayas: Gangetic Plain (25.5N, 85.0E) across Everest/Himalaya crest to Tibetan Plateau (31.5N, 87.5E)
    - western_ghats: Arabian Sea coast (14.5N, 74.2E) across Western Ghats crest to Deccan Plateau (14.5N, 76.8E)
    - andes: Gran Chaco / Atlantic moist windward (23.5S, 63.0W) east-to-west across Central Andes/Altiplano crest to arid Atacama / Pacific leeward rain shadow (23.5S, 70.6W)
    - cascades: Pacific coast (46.8N, 124.2W) across Cascades (Mt. Rainier) to Columbia Basin leeward (46.8N, 119.2W)
    """
    transects = [
        ("himalayas", "Himalayas & Tibetan Plateau", (25.5, 85.0), (31.5, 87.5)),
        ("western_ghats", "Western Ghats & Deccan Rain Shadow", (14.5, 74.2), (14.5, 76.8)),
        ("andes", "Central Andes & Atacama/Chaco Barrier", (-23.5, -63.0), (-23.5, -70.6)),
        ("cascades", "Cascade Range & Columbia Basin", (46.8, -124.2), (46.8, -119.2)),
    ]

    profiles: dict[str, Any] = {}
    n_samples = 40
    for pid, pname, start_ll, end_ll in transects:
        lat0, lon0 = start_ll
        lat1, lon1 = end_ll
        # Approximate great-circle distance in km
        dlat = math.radians(lat1 - lat0)
        dlon = math.radians(lon1 - lon0)
        a = (
            math.sin(dlat / 2) ** 2
            + math.cos(math.radians(lat0)) * math.cos(math.radians(lat1)) * math.sin(dlon / 2) ** 2
        )
        total_km = 6371.0 * 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))

        raw_samples = []
        for i in range(n_samples):
            t = i / (n_samples - 1)
            lat = lat0 + (lat1 - lat0) * t
            lon = lon0 + (lon1 - lon0) * t
            en = sample_elev_norm_bilinear(elev_norm, lat, lon)
            elev_m = round(max(0.0, en) * 8848.0 if en >= 0 else en * 10994.0)
            raw_samples.append((round(total_km * t, 1), elev_m))

        peak_idx = max(range(len(raw_samples)), key=lambda idx: raw_samples[idx][1])
        samples = []
        for i, (dist_km, elev_m) in enumerate(raw_samples):
            if abs(i - peak_idx) <= 2:
                zone = "crest"
            elif i < peak_idx:
                zone = "windward"
            else:
                zone = "leeward"
            samples.append({"dist_km": dist_km, "elev_m": elev_m, "zone": zone})

        profiles[pid] = {
            "id": pid,
            "name": pname,
            "start_latlon": [lat0, lon0],
            "end_latlon": [lat1, lon1],
            "samples": samples,
        }

    return profiles


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="Re-download raw geospatial datasets")
    args = parser.parse_args()

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_GLOBE_DIR.mkdir(parents=True, exist_ok=True)

    paths = {name: download_file(name, url, force=args.force) for name, url in SOURCES.items()}

    land_geojson = json.loads(paths["ne_110m_land.geojson"].read_text(encoding="utf-8"))
    countries_geojson = json.loads(paths["ne_110m_admin_0_countries.geojson"].read_text(encoding="utf-8"))
    pb_geojson = json.loads(paths["PB2002_boundaries.json"].read_text(encoding="utf-8"))
    rivers_geojson = json.loads(paths["ne_50m_rivers_lake_centerlines.geojson"].read_text(encoding="utf-8"))

    elev_norm, albedo_img, roughness_img, heightmap_img = build_elevation_and_textures(
        paths["earth_topology.png"],
        paths["elev_bump_4k.jpg"],
        paths["earth_blue_marble.jpg"],
        land_geojson,
    )

    albedo_path = PROCESSED_DIR / "earth_albedo.png"
    roughness_path = PROCESSED_DIR / "earth_roughness.png"
    heightmap_path = PROCESSED_DIR / "earth_heightmap.png"
    elev_npy_path = PROCESSED_DIR / "earth_elev_norm.npy"

    albedo_img.save(albedo_path, optimize=True)
    roughness_img.save(roughness_path, optimize=True)
    heightmap_img.save(heightmap_path, optimize=True)
    np.save(elev_npy_path, elev_norm)

    elev_grid = extract_elev_grid(elev_norm)
    countries = extract_countries(countries_geojson)
    tectonic_boundaries = extract_tectonic_boundaries(pb_geojson)
    volcanoes = extract_volcanoes(paths["volcano_db.csv"])
    rivers = extract_rivers(rivers_geojson, elev_norm)
    orographic_profiles = build_orographic_profiles(elev_norm)

    geodata = {
        "meta": {
            "generated_by": "scripts/globe/fetch-geodata.py",
            "sources": list(SOURCES.keys()),
            "base_1x_delta": 0.002,
            "max_25x_delta": 0.048,
        },
        "elev_grid": elev_grid,
        "countries": countries,
        "tectonic_boundaries": tectonic_boundaries,
        "volcanoes": volcanoes,
        "rivers": rivers,
        "orographic_profiles": orographic_profiles,
    }

    out_json = PUBLIC_GLOBE_DIR / "globe_geodata.json"
    out_json.write_text(json.dumps(geodata, separators=(",", ":")), encoding="utf-8")

    # Sanity checks
    himalaya_en = sample_elev_norm_bilinear(elev_norm, 28.0, 87.0)
    mariana_en = sample_elev_norm_bilinear(elev_norm, 11.3, 142.2)
    print(
        f"[fetch-geodata] Done!\n"
        f"  countries={len(countries)}, pb2002_segments={len(tectonic_boundaries)}, "
        f"volcanoes={len(volcanoes)}, rivers={len(rivers)}, orographic={list(orographic_profiles.keys())}\n"
        f"  elev_grid={elev_grid['width']}x{elev_grid['height']} ({len(elev_grid['values'])} vals)\n"
        f"  spot_check: Himalaya(28N,87E)={himalaya_en:+.3f}, Mariana(11.3N,142.2E)={mariana_en:+.3f}\n"
        f"  albedo={albedo_path} ({albedo_path.stat().st_size:,} B)\n"
        f"  geodata={out_json} ({out_json.stat().st_size:,} B)"
    )


if __name__ == "__main__":
    main()
