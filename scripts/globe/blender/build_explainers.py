"""
Blender 5.3 Procedural Explainer Model Factory for Tark Earth-Systems Globe (TASK_087).

Builds three lightweight, Draco-compressed GLB teaching cutaways on the unit sphere
matching `scripts/globe/build_blender_globe.py` coordinate conventions:
  - public/assets/globe/explain_circulation.glb
  - public/assets/globe/explain_subduction_japan.glb
  - public/assets/globe/explain_monsoon_india.glb

Also saves `scripts/globe/blender/earth_explainers.blend` and renders four 1200x800
transparent-background Eevee stills into `scripts/globe/blender/previews/`.

Execute inside Blender 5.3 via the `blender` MCP `execute_python` tool.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

ROOT_DIR = Path(r"c:\Users\bentn\OneDrive\Desktop\SKU")
PROCESSED_DIR = ROOT_DIR / "scripts" / "globe" / "processed"
PUBLIC_GLOBE_DIR = ROOT_DIR / "public" / "assets" / "globe"
BLENDER_DIR = ROOT_DIR / "scripts" / "globe" / "blender"
PREVIEW_DIR = BLENDER_DIR / "previews"

ELEV_NPY_PATH = PROCESSED_DIR / "earth_elev_norm.npy"
PLATES_JSON_PATH = PUBLIC_GLOBE_DIR / "plates.json"
GEODATA_JSON_PATH = PUBLIC_GLOBE_DIR / "globe_geodata.json"

EARTH_RADIUS_KM = 6371.0

# Exact TASK_087 §3.4 sRGB Palette
PALETTE_HEX = {
    "rising_air": "#e0d0ab",
    "sinking_air": "#5fc4d4",
    "warm_flow": "#f4a261",
    "cold_dry": "#8fa0b8",
    "crust": "#6b5a45",
    "mantle": "#8a3b2a",
    "slab": "#3d4a5c",
    "water": "#1d4e7a",
}


# ---------------------------------------------------------------------------
# Coordinate, Color & Material Helpers
# ---------------------------------------------------------------------------

def latlon_to_vec(lat_deg: float, lon_deg: float, radius: float = 1.0) -> Vector:
    """Exact Blender Z-up spherical projection matching build_blender_globe.py."""
    lat_r = math.radians(lat_deg)
    lon_r = math.radians(lon_deg)
    c = math.cos(lat_r)
    return Vector((
        radius * c * math.cos(lon_r),
        radius * c * math.sin(lon_r),
        radius * math.sin(lat_r),
    ))


def srgb_hex_to_linear(hex_str: str) -> tuple[float, float, float, float]:
    s = hex_str.strip().lstrip("#")
    vals = [int(s[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in vals]
    return (lin[0], lin[1], lin[2], 1.0)


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=False)
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def ensure_materials() -> dict[str, bpy.types.Material]:
    mats: dict[str, bpy.types.Material] = {}
    configs = {
        "rising_air": {"roughness": 0.62, "metallic": 0.0, "alpha": 1.0},
        "sinking_air": {"roughness": 0.62, "metallic": 0.0, "alpha": 1.0},
        "warm_flow": {"roughness": 0.60, "metallic": 0.05, "alpha": 1.0},
        "cold_dry": {"roughness": 0.65, "metallic": 0.0, "alpha": 1.0},
        "crust": {"roughness": 0.78, "metallic": 0.0, "alpha": 1.0},
        "mantle": {"roughness": 0.72, "metallic": 0.0, "alpha": 1.0},
        "slab": {"roughness": 0.70, "metallic": 0.05, "alpha": 1.0},
        "water": {"roughness": 0.60, "metallic": 0.0, "alpha": 0.88},
    }
    for key, hex_color in PALETTE_HEX.items():
        mat_name = f"Mat_{key}"
        mat = bpy.data.materials.get(mat_name) or bpy.data.materials.new(mat_name)
        nt = getattr(mat, "node_tree", None)
        if nt is None and hasattr(mat, "use_nodes"):
            mat.use_nodes = True
            nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

        cfg = configs[key]
        bsdf.inputs["Base Color"].default_value = srgb_hex_to_linear(hex_color)
        bsdf.inputs["Roughness"].default_value = cfg["roughness"]
        bsdf.inputs["Metallic"].default_value = cfg["metallic"]
        bsdf.inputs["Alpha"].default_value = cfg["alpha"]
        if cfg["alpha"] < 1.0 and hasattr(mat, "surface_render_method"):
            mat.surface_render_method = "BLENDED"
        mats[key] = mat
    return mats


def link_obj(obj: bpy.types.Object, col: bpy.types.Collection, parent: bpy.types.Object | None = None) -> bpy.types.Object:
    col.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def create_empty_anchor(
    name: str,
    pos: Vector,
    col: bpy.types.Collection,
    parent: bpy.types.Object | None = None,
    extras: dict | None = None,
) -> bpy.types.Object:
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = 0.012
    obj.location = pos
    if extras:
        for k, v in extras.items():
            obj[k] = v
    return link_obj(obj, col, parent)


def create_exaggeration_note(
    unique_name: str,
    text_body: str,
    pos: Vector,
    normal: Vector,
    east: Vector,
    size: float,
    exaggeration: float,
    details: str,
    mat: bpy.types.Material,
    col: bpy.types.Collection,
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    txt = bpy.data.curves.new(f"{unique_name}_Curve", type="FONT")
    txt.body = text_body
    txt.size = size
    txt.extrude = size * 0.08
    txt.resolution_u = 2
    txt.align_x = "CENTER"
    txt.align_y = "CENTER"

    obj = bpy.data.objects.new(unique_name, txt)
    col.objects.link(obj)
    obj.location = pos
    n_vec = normal.normalized()
    e_vec = (east - n_vec * east.dot(n_vec)).normalized()
    up_vec = n_vec.cross(e_vec).normalized()
    obj.rotation_mode = "XYZ"
    obj.rotation_euler = Matrix((e_vec, up_vec, n_vec)).transposed().to_3x3().to_euler("XYZ")

    with bpy.context.temp_override(object=obj, active_object=obj, selected_objects=[obj], selected_editable_objects=[obj]):
        bpy.ops.object.convert(target="MESH")
    obj.data.materials.append(mat)
    obj["exaggeration"] = float(exaggeration)
    obj["note"] = details
    obj["text"] = text_body
    if parent is not None:
        obj.parent = parent
    return obj


# ---------------------------------------------------------------------------
# Procedural Tube, Multi-Stream Arrow & Block Builders (with 0 -> 1 UVs)
# ---------------------------------------------------------------------------

def _cumulative_arc_lengths(points: list[Vector]) -> list[float]:
    dists = [0.0]
    for i in range(1, len(points)):
        dists.append(dists[-1] + (points[i] - points[i - 1]).length)
    return dists


def _append_tube_to_bm(
    bm: bmesh.types.BMesh,
    uv_layer,
    points: list[Vector],
    radius: float,
    sides: int,
    mat_index_fn=None,
    closed: bool = False,
    arrow_head: bool = False,
    arrow_radius_mult: float = 2.4,
    arrow_length: float | None = None,
) -> None:
    """Append a tube (with optional arrowhead cone) into a bmesh with U: 0 -> 1 along length."""
    n_pts = len(points)
    arc = _cumulative_arc_lengths(points)
    total_len = max(arc[-1], 1e-6)

    tangents: list[Vector] = []
    for i in range(n_pts):
        if closed:
            t = (points[(i + 1) % n_pts] - points[(i - 1) % n_pts]).normalized()
        elif i == 0:
            t = (points[1] - points[0]).normalized()
        elif i == n_pts - 1:
            t = (points[-1] - points[-2]).normalized()
        else:
            t = (points[i + 1] - points[i - 1]).normalized()
        tangents.append(t)

    rings: list[list[bmesh.types.BMVert]] = []
    prev_n = None
    for i in range(n_pts):
        t = tangents[i]
        if prev_n is None:
            ref = Vector((0.0, 0.0, 1.0)) if abs(t.z) < 0.9 else Vector((1.0, 0.0, 0.0))
            n_vec = t.cross(ref).normalized()
        else:
            n_vec = prev_n - t * prev_n.dot(t)
            if n_vec.length < 1e-5:
                ref = Vector((0.0, 1.0, 0.0)) if abs(t.y) < 0.9 else Vector((1.0, 0.0, 0.0))
                n_vec = t.cross(ref).normalized()
            else:
                n_vec.normalize()
        prev_n = n_vec
        b_vec = t.cross(n_vec).normalized()

        ring = []
        for s in range(sides):
            ang = 2.0 * math.pi * s / sides
            offset = (n_vec * math.cos(ang) + b_vec * math.sin(ang)) * radius
            ring.append(bm.verts.new(points[i] + offset))
        rings.append(ring)

    seg_count = n_pts if closed else (n_pts - 1)
    for i in range(seg_count):
        j = (i + 1) % n_pts
        u0 = arc[i] / total_len
        u1 = 1.0 if (closed and j == 0) else (arc[j] / total_len)
        m_idx = mat_index_fn(u0) if mat_index_fn else 0
        for s in range(sides):
            s_next = (s + 1) % sides
            v0, v1, v2, v3 = rings[i][s], rings[j][s], rings[j][s_next], rings[i][s_next]
            face = bm.faces.new((v0, v1, v2, v3))
            face.smooth = True
            face.material_index = m_idx
            v_a, v_b = s / sides, (s + 1) / sides
            face.loops[0][uv_layer].uv = (u0, v_a)
            face.loops[1][uv_layer].uv = (u1, v_a)
            face.loops[2][uv_layer].uv = (u1, v_b)
            face.loops[3][uv_layer].uv = (u0, v_b)

    if not closed:
        start_cap = bm.faces.new(list(reversed(rings[0])))
        start_cap.material_index = mat_index_fn(0.0) if mat_index_fn else 0
        for lp in start_cap.loops:
            lp[uv_layer].uv = (0.0, 0.5)

        if arrow_head:
            tip_dir = tangents[-1]
            a_len = arrow_length if arrow_length is not None else radius * 4.2
            a_rad = radius * arrow_radius_mult
            base_pt = points[-1]
            tip_pt = base_pt + tip_dir * a_len
            ref = Vector((0.0, 0.0, 1.0)) if abs(tip_dir.z) < 0.9 else Vector((1.0, 0.0, 0.0))
            n_vec = tip_dir.cross(ref).normalized()
            b_vec = tip_dir.cross(n_vec).normalized()
            cone_ring = [
                bm.verts.new(base_pt + (n_vec * math.cos(2 * math.pi * s / sides) + b_vec * math.sin(2 * math.pi * s / sides)) * a_rad)
                for s in range(sides)
            ]
            tip_v = bm.verts.new(tip_pt)
            cone_mat = mat_index_fn(1.0) if mat_index_fn else 0
            cap_base = bm.faces.new(list(reversed(cone_ring)))
            cap_base.material_index = cone_mat
            for lp in cap_base.loops:
                lp[uv_layer].uv = (0.95, 0.5)
            for s in range(sides):
                s_next = (s + 1) % sides
                tri = bm.faces.new((cone_ring[s], cone_ring[s_next], tip_v))
                tri.smooth = True
                tri.material_index = cone_mat
                tri.loops[0][uv_layer].uv = (0.95, s / sides)
                tri.loops[1][uv_layer].uv = (0.95, (s + 1) / sides)
                tri.loops[2][uv_layer].uv = (1.0, 0.5)
        else:
            end_cap = bm.faces.new(rings[-1])
            end_cap.material_index = mat_index_fn(1.0) if mat_index_fn else 0
            for lp in end_cap.loops:
                lp[uv_layer].uv = (1.0, 0.5)


def build_uv_tube_mesh(
    name: str,
    points: list[Vector],
    radius: float,
    sides: int,
    materials: list[bpy.types.Material],
    mat_index_fn=None,
    closed: bool = False,
    arrow_head: bool = False,
    arrow_radius_mult: float = 2.4,
    arrow_length: float | None = None,
) -> bpy.types.Object:
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    _append_tube_to_bm(bm, uv_layer, points, radius, sides, mat_index_fn, closed, arrow_head, arrow_radius_mult, arrow_length)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in materials:
        mesh.materials.append(m)
    return bpy.data.objects.new(name, mesh)


def build_multi_stream_mesh(
    name: str,
    streams: list[list[Vector]],
    radius: float,
    sides: int,
    materials: list[bpy.types.Material],
    arrow_head: bool = True,
    arrow_radius_mult: float = 2.4,
    arrow_length: float | None = None,
) -> bpy.types.Object:
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for pts in streams:
        _append_tube_to_bm(bm, uv_layer, pts, radius, sides, None, False, arrow_head, arrow_radius_mult, arrow_length)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in materials:
        mesh.materials.append(m)
    return bpy.data.objects.new(name, mesh)


def sample_elev_norm(elev_arr: np.ndarray, lat_deg: float, lon_deg: float) -> float:
    h, w = elev_arr.shape
    lon_w = ((lon_deg + 180.0) % 360.0) - 180.0
    lat_c = max(-90.0, min(90.0, lat_deg))
    x = (lon_w + 180.0) / 360.0 * (w - 1)
    y = (90.0 - lat_c) / 180.0 * (h - 1)
    x0, y0 = int(math.floor(x)), int(math.floor(y))
    x1, y1 = min(w - 1, x0 + 1), min(h - 1, y0 + 1)
    fx, fy = x - x0, y - y0
    return float(
        (elev_arr[y0, x0] * (1.0 - fx) + elev_arr[y0, x1] * fx) * (1.0 - fy)
        + (elev_arr[y1, x0] * (1.0 - fx) + elev_arr[y1, x1] * fx) * fy
    )


def elev_norm_to_km(en: float) -> float:
    return en * 8.5 if en < 0.0 else en * 6.0


def build_solid_spherical_shell_block(
    name: str,
    lat_min: float,
    lat_max: float,
    lon_min: float,
    lon_max: float,
    n_lat: int,
    n_lon: int,
    r_top_fn,
    r_bot_fn,
    mats: list[bpy.types.Material],
    top_mat_idx_fn=None,
    side_mat_idx: int = 0,
) -> bpy.types.Object:
    bm = bmesh.new()
    top_grid: list[list[bmesh.types.BMVert]] = []
    bot_grid: list[list[bmesh.types.BMVert]] = []

    for i in range(n_lat):
        lat = lat_min + (lat_max - lat_min) * (i / (n_lat - 1))
        t_row, b_row = [], []
        for j in range(n_lon):
            lon = lon_min + (lon_max - lon_min) * (j / (n_lon - 1))
            t_row.append(bm.verts.new(latlon_to_vec(lat, lon, r_top_fn(lat, lon))))
            b_row.append(bm.verts.new(latlon_to_vec(lat, lon, r_bot_fn(lat, lon))))
        top_grid.append(t_row)
        bot_grid.append(b_row)

    for i in range(n_lat - 1):
        lat_mid = lat_min + (lat_max - lat_min) * ((i + 0.5) / (n_lat - 1))
        for j in range(n_lon - 1):
            lon_mid = lon_min + (lon_max - lon_min) * ((j + 0.5) / (n_lon - 1))
            t_face = bm.faces.new((top_grid[i][j], top_grid[i][j + 1], top_grid[i + 1][j + 1], top_grid[i + 1][j]))
            t_face.smooth = True
            t_face.material_index = top_mat_idx_fn(lat_mid, lon_mid) if top_mat_idx_fn else 0

            b_face = bm.faces.new((bot_grid[i][j], bot_grid[i + 1][j], bot_grid[i + 1][j + 1], bot_grid[i][j + 1]))
            b_face.smooth = True
            b_face.material_index = side_mat_idx

    for j in range(n_lon - 1):
        f_s = bm.faces.new((bot_grid[0][j], bot_grid[0][j + 1], top_grid[0][j + 1], top_grid[0][j]))
        f_s.material_index = side_mat_idx
        f_n = bm.faces.new((top_grid[-1][j], top_grid[-1][j + 1], bot_grid[-1][j + 1], bot_grid[-1][j]))
        f_n.material_index = side_mat_idx

    for i in range(n_lat - 1):
        f_w = bm.faces.new((top_grid[i][0], top_grid[i + 1][0], bot_grid[i + 1][0], bot_grid[i][0]))
        f_w.material_index = side_mat_idx
        f_e = bm.faces.new((bot_grid[i][-1], bot_grid[i + 1][-1], top_grid[i + 1][-1], top_grid[-1 if i == -99 else i][-1]))
        f_e.material_index = side_mat_idx

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in mats:
        mesh.materials.append(m)
    return bpy.data.objects.new(name, mesh)


# ---------------------------------------------------------------------------
# MODEL 1: Global Atmospheric Circulation Cutaway (lon 20E, 90S -> 90N)
# ---------------------------------------------------------------------------

def tropopause_km(lat_deg: float) -> float:
    """NCERT Class XI Ch.9: ~17 km at equator (16-18 km), ~9 km at poles (8-10 km)."""
    s = math.sin(math.radians(abs(lat_deg)))
    return 17.0 - 8.0 * (s ** 1.35)


def build_circulation_model(elev_arr: np.ndarray, mats: dict[str, bpy.types.Material]) -> bpy.types.Collection:
    col = bpy.data.collections.new("Collection_Explain_Circulation")
    bpy.context.scene.collection.children.link(col)

    LON_CENTER = 20.0
    EXAGGERATION = 45.0

    def cell_top_radius(lat_deg: float) -> float:
        return 1.0 + (tropopause_km(lat_deg) / EARTH_RADIUS_KM) * EXAGGERATION

    # 1. Meridian Crust / Ocean slice along lon 20E (15E .. 25E, -88S .. 88N)
    base_obj = build_solid_spherical_shell_block(
        name="Meridian_Slice_Base",
        lat_min=-88.0,
        lat_max=88.0,
        lon_min=15.0,
        lon_max=25.0,
        n_lat=88,
        n_lon=6,
        r_top_fn=lambda la, lo: 1.0 + max(-0.010, min(0.016, elev_norm_to_km(sample_elev_norm(elev_arr, la, lo)) * 14.0 / EARTH_RADIUS_KM)),
        r_bot_fn=lambda _la, _lo: 0.962,
        mats=[mats["crust"], mats["water"]],
        top_mat_idx_fn=lambda la, lo: 0 if sample_elev_norm(elev_arr, la, lo) > 0.0 else 1,
        side_mat_idx=0,
    )
    link_obj(base_obj, col)

    # 2. Six circulation cells along lon = 20.0E (clear above surface r_sfc=1.024)
    cell_specs = [
        ("Cell_Hadley_N", 2.0, 29.0, 1),
        ("Cell_Ferrel_N", 31.0, 59.0, -1),
        ("Cell_Polar_N", 61.0, 87.5, 1),
        ("Cell_Hadley_S", -2.0, -29.0, 1),
        ("Cell_Ferrel_S", -31.0, -59.0, -1),
        ("Cell_Polar_S", -61.0, -87.5, 1),
    ]

    r_sfc = 1.024
    for cname, lat_inner, lat_outer, flow_sign in cell_specs:
        pts: list[Vector] = []
        n_edge = 14
        if flow_sign == 1:
            r_top_in = cell_top_radius(lat_inner)
            r_top_out = cell_top_radius(lat_outer)
            for k in range(n_edge):
                t = k / n_edge
                pts.append(latlon_to_vec(lat_inner, LON_CENTER, r_sfc + (r_top_in - r_sfc) * t))
            for k in range(n_edge):
                t = k / n_edge
                la = lat_inner + (lat_outer - lat_inner) * t
                pts.append(latlon_to_vec(la, LON_CENTER, cell_top_radius(la)))
            for k in range(n_edge):
                t = k / n_edge
                pts.append(latlon_to_vec(lat_outer, LON_CENTER, r_top_out - (r_top_out - r_sfc) * t))
            for k in range(n_edge):
                t = k / n_edge
                la = lat_outer + (lat_inner - lat_outer) * t
                pts.append(latlon_to_vec(la, LON_CENTER, r_sfc))

            def mat_fn(u: float) -> int:
                return 0 if u < 0.45 else 1
        else:
            r_top_out = cell_top_radius(lat_outer)
            r_top_in = cell_top_radius(lat_inner)
            for k in range(n_edge):
                t = k / n_edge
                pts.append(latlon_to_vec(lat_outer, LON_CENTER, r_sfc + (r_top_out - r_sfc) * t))
            for k in range(n_edge):
                t = k / n_edge
                la = lat_outer + (lat_inner - lat_outer) * t
                pts.append(latlon_to_vec(la, LON_CENTER, cell_top_radius(la)))
            for k in range(n_edge):
                t = k / n_edge
                pts.append(latlon_to_vec(lat_inner, LON_CENTER, r_top_in - (r_top_in - r_sfc) * t))
            for k in range(n_edge):
                t = k / n_edge
                la = lat_inner + (lat_outer - lat_inner) * t
                pts.append(latlon_to_vec(la, LON_CENTER, r_sfc))

            def mat_fn(u: float) -> int:
                return 0 if (u < 0.35 or u > 0.72) else 1

        cell_obj = build_uv_tube_mesh(
            name=cname,
            points=pts,
            radius=0.0085,
            sides=10,
            materials=[mats["rising_air"], mats["sinking_air"]],
            mat_index_fn=mat_fn,
            closed=True,
        )
        link_obj(cell_obj, col)

    # 3. Coriolis-deflected surface wind arrows hovering cleanly above slice top (r = 1.028)
    wind_specs = [
        ("Arrow_Trades_N", 27.0, 5.0, 24.2, 15.6, "warm_flow"),
        ("Arrow_Trades_S", -27.0, -5.0, 24.2, 15.6, "warm_flow"),
        ("Arrow_Westerlies_N", 33.0, 56.0, 15.8, 24.4, "warm_flow"),
        ("Arrow_Westerlies_S", -33.0, -56.0, 15.8, 24.4, "warm_flow"),
        ("Arrow_Easterlies_N", 84.0, 63.0, 24.2, 15.6, "cold_dry"),
        ("Arrow_Easterlies_S", -84.0, -63.0, 24.2, 15.6, "cold_dry"),
    ]
    for wname, la0, la1, lo0, lo1, mkey in wind_specs:
        w_pts = []
        steps = 16
        for k in range(steps + 1):
            t = k / steps
            la = la0 + (la1 - la0) * t
            lo = lo0 + (lo1 - lo0) * (t ** 1.25)
            w_pts.append(latlon_to_vec(la, lo, 1.028))
        w_obj = build_uv_tube_mesh(
            name=wname,
            points=w_pts,
            radius=0.0065,
            sides=10,
            materials=[mats[mkey]],
            closed=False,
            arrow_head=True,
            arrow_radius_mult=2.3,
            arrow_length=0.032,
        )
        link_obj(w_obj, col)

    # 4. Label_Anchor_* empties at 0, 30, 60 (exact latLonToVector3(lat, 20, r))
    anchors = [
        ("Label_Anchor_0", 0.0, cell_top_radius(0.0) + 0.015),
        ("Label_Anchor_30N", 30.0, cell_top_radius(30.0) + 0.015),
        ("Label_Anchor_60N", 60.0, cell_top_radius(60.0) + 0.015),
        ("Label_Anchor_30S", -30.0, cell_top_radius(-30.0) + 0.015),
        ("Label_Anchor_60S", -60.0, cell_top_radius(-60.0) + 0.015),
    ]
    for aname, alat, arad in anchors:
        create_empty_anchor(aname, latlon_to_vec(alat, LON_CENTER, arad), col, extras={"lat": alat, "lon": LON_CENTER, "r": arad})

    # 5. Exaggeration_Note facing camera outside the meridian slice edge
    note_pos = latlon_to_vec(0.0, 29.5, 0.96)
    east_vec = Vector((-math.sin(math.radians(29.5)), math.cos(math.radians(29.5)), 0.0)).normalized()
    create_exaggeration_note(
        unique_name="Exaggeration_Note_Circ",
        text_body="45x Vert. Exagg.",
        pos=note_pos,
        normal=east_vec,
        east=Vector((0.0, 0.0, 1.0)),
        size=0.032,
        exaggeration=EXAGGERATION,
        details="Atmospheric tropopause vertical exaggeration 45x (17 km equator to 9 km poles on R=6371 km unit sphere).",
        mat=mats["rising_air"],
        col=col,
    )
    return col


# ---------------------------------------------------------------------------
# MODEL 2: Japan Trench Subduction Wedge (lat 38.3N, lon 135E -> 150E)
# ---------------------------------------------------------------------------

def _find_pb2002_trench_lon(plates_data: dict, target_lat: float = 38.3) -> float:
    pa_rings = next(pl["rings"] for pl in plates_data["plates"] if pl["code"] == "PA")
    best_lon = None
    best_dist = 999.0
    for ring in pa_rings:
        pts = [(ring[i + 1], ring[i]) for i in range(0, len(ring), 2)]
        for i in range(len(pts) - 1):
            la0, lo0 = pts[i]
            la1, lo1 = pts[i + 1]
            if not (135.0 <= lo0 <= 150.0 and 135.0 <= lo1 <= 150.0):
                continue
            if (la0 <= target_lat <= la1) or (la1 <= target_lat <= la0):
                t = 0.0 if abs(la1 - la0) < 1e-9 else (target_lat - la0) / (la1 - la0)
                best_lon = lo0 + t * (lo1 - lo0)
                best_dist = 0.0
                break
            d = min(abs(la0 - target_lat), abs(la1 - target_lat))
            if d < best_dist:
                best_dist = d
                best_lon = lo0 if abs(la0 - target_lat) < abs(la1 - target_lat) else lo1
        if best_dist == 0.0:
            break
    return float(best_lon if best_lon is not None else 143.986)


def build_subduction_japan_model(
    elev_arr: np.ndarray,
    plates_data: dict,
    geodata: dict,
    mats: dict[str, bpy.types.Material],
) -> bpy.types.Collection:
    col = bpy.data.collections.new("Collection_Explain_Subduction_Japan")
    bpy.context.scene.collection.children.link(col)

    LAT_CENTER = 38.3
    LAT_MIN, LAT_MAX = 36.4, 40.2
    LON_MIN, LON_MAX = 135.0, 150.0
    EXAGGERATION = 40.0

    trench_lon = _find_pb2002_trench_lon(plates_data, LAT_CENTER)

    def surface_r(lat: float, lon: float) -> float:
        en = sample_elev_norm(elev_arr, lat, lon)
        km = elev_norm_to_km(en)
        dist_trench = abs(lon - trench_lon)
        if dist_trench < 0.75:
            trench_km = -8.0 * (1.0 - dist_trench / 0.75) ** 1.5
            km = min(km, trench_km)
        return 1.0 + (km / EARTH_RADIUS_KM) * EXAGGERATION

    cos_lat = math.cos(math.radians(LAT_CENTER))

    # Proportional wedge depth so cross-section reads cleanly (~30 deg shallow dip steepening under Japan)
    def slab_top_r(lat: float, lon: float) -> float:
        if lon >= trench_lon:
            return surface_r(lat, lon)
        arc_x = math.radians(trench_lon - lon) * cos_lat
        dip_drop = 0.577 * arc_x + 1.4 * (arc_x ** 2)
        return surface_r(lat, trench_lon) - min(0.115, dip_drop)

    slab_thickness = 0.018
    plate_ok_thickness = 0.016

    # 1. Slab_Pacific (from 150E west to trench_lon, diving at ~30 deg -> 45 deg beneath Honshu & Sea of Japan)
    slab_obj = build_solid_spherical_shell_block(
        name="Slab_Pacific",
        lat_min=LAT_MIN,
        lat_max=LAT_MAX,
        lon_min=135.8,
        lon_max=LON_MAX,
        n_lat=18,
        n_lon=52,
        r_top_fn=slab_top_r,
        r_bot_fn=lambda la, lo: slab_top_r(la, lo) - slab_thickness,
        mats=[mats["slab"]],
        side_mat_idx=0,
    )
    link_obj(slab_obj, col)

    # 2. Plate_Okhotsk (Honshu arc + Sea of Japan crust; ocean surface included cleanly via water sheet)
    ok_obj = build_solid_spherical_shell_block(
        name="Plate_Okhotsk",
        lat_min=LAT_MIN,
        lat_max=LAT_MAX,
        lon_min=LON_MIN,
        lon_max=trench_lon,
        n_lat=22,
        n_lon=52,
        r_top_fn=surface_r,
        r_bot_fn=lambda la, lo: max(slab_top_r(la, lo) + 0.002, surface_r(la, lo) - plate_ok_thickness),
        mats=[mats["crust"]],
        side_mat_idx=0,
    )
    link_obj(ok_obj, col)

    # Solid bathymetric Ocean Water volume between sea level (r=1.0005) and seafloor surface_r (fills Japan Trench & Sea of Japan cleanly)
    ocean_obj = build_solid_spherical_shell_block(
        name="Ocean_Pacific_Japan",
        lat_min=LAT_MIN + 0.02,
        lat_max=LAT_MAX - 0.02,
        lon_min=LON_MIN + 0.02,
        lon_max=LON_MAX - 0.02,
        n_lat=18,
        n_lon=52,
        r_top_fn=lambda la, lo: max(1.0005, surface_r(la, lo) - 0.001),
        r_bot_fn=lambda la, lo: min(0.9995, surface_r(la, lo)),
        mats=[mats["water"]],
        side_mat_idx=0,
    )
    link_obj(ocean_obj, col, parent=ok_obj)

    # 3. Mantle_Wedge (wedge between Plate_Okhotsk base and diving Slab_Pacific top, cropped to clean cross-section base)
    mantle_obj = build_solid_spherical_shell_block(
        name="Mantle_Wedge",
        lat_min=LAT_MIN + 0.02,
        lat_max=LAT_MAX - 0.02,
        lon_min=LON_MIN,
        lon_max=trench_lon - 0.65,
        n_lat=14,
        n_lon=34,
        r_top_fn=lambda la, lo: max(slab_top_r(la, lo) + 0.002, surface_r(la, lo) - plate_ok_thickness),
        r_bot_fn=lambda la, lo: max(slab_top_r(la, lo) + 0.002, 0.870),
        mats=[mats["mantle"]],
        side_mat_idx=0,
    )
    link_obj(mantle_obj, col)

    # 4. Trench axis highlight ribbon along PA-OK boundary
    trench_pts = [latlon_to_vec(LAT_MIN + (LAT_MAX - LAT_MIN) * (k / 12.0), trench_lon, surface_r(LAT_CENTER, trench_lon) + 0.004) for k in range(13)]
    trench_obj = build_uv_tube_mesh(
        name="Trench",
        points=trench_pts,
        radius=0.0038,
        sides=8,
        materials=[mats["sinking_air"]],
        closed=False,
    )
    link_obj(trench_obj, col)

    # 5. Arc_Volcanoes (Honshu cones + vertical magma feeder tubes from ~100 km slab depth)
    japan_volcs = [
        v for v in geodata.get("volcanoes", [])
        if LAT_MIN + 0.1 <= float(v.get("lat", 0)) <= LAT_MAX - 0.1
        and 138.0 <= float(v.get("lon", 0)) <= 142.0
    ]
    if not japan_volcs:
        japan_volcs = [{"lat": 38.14, "lon": 140.44}, {"lat": 37.73, "lon": 140.25}]

    bm_v = bmesh.new()
    uv_v = bm_v.loops.layers.uv.new("UVMap")
    for v in japan_volcs[:6]:
        vla, vlo = float(v["lat"]), float(v["lon"])
        base_r = max(1.001, surface_r(vla, vlo))
        slab_r = slab_top_r(vla, vlo)
        center = latlon_to_vec(vla, vlo, base_r - 0.002)
        n_vec = center.normalized()
        east = Vector((-math.sin(math.radians(vlo)), math.cos(math.radians(vlo)), 0.0)).normalized()
        north = n_vec.cross(east).normalized()
        c_rad = 0.0055
        c_h = 0.015
        ring = [
            bm_v.verts.new(center + (east * math.cos(2 * math.pi * s / 10) + north * math.sin(2 * math.pi * s / 10)) * c_rad)
            for s in range(10)
        ]
        apex = bm_v.verts.new(center + n_vec * c_h)
        bm_v.faces.new(list(reversed(ring)))
        for s in range(10):
            f = bm_v.faces.new((ring[s], ring[(s + 1) % 10], apex))
            f.smooth = True
        # Magma conduit from 100 km slab to arc cone
        _append_tube_to_bm(
            bm_v,
            uv_v,
            [latlon_to_vec(vla, vlo, slab_r + 0.002), latlon_to_vec(vla, vlo, base_r)],
            radius=0.0018,
            sides=6,
        )
    bmesh.ops.recalc_face_normals(bm_v, faces=bm_v.faces)
    v_mesh = bpy.data.meshes.new("Arc_Volcanoes")
    bm_v.to_mesh(v_mesh)
    bm_v.free()
    v_mesh.materials.append(mats["warm_flow"])
    link_obj(bpy.data.objects.new("Arc_Volcanoes", v_mesh), col)

    arc_lon = sum(float(v["lon"]) for v in japan_volcs[:6]) / len(japan_volcs[:6])
    arc_lat = LAT_CENTER

    # 6. Required Label_Anchor_* empties
    create_empty_anchor(
        "Label_Anchor_Trench",
        latlon_to_vec(LAT_CENTER, trench_lon, 1.0),
        col,
        extras={"lat": LAT_CENTER, "lon": trench_lon, "depth_km": 8.0},
    )
    create_empty_anchor(
        "Label_Anchor_Arc",
        latlon_to_vec(arc_lat, arc_lon, surface_r(arc_lat, arc_lon) + 0.018),
        col,
        extras={"lat": arc_lat, "lon": arc_lon},
    )
    create_empty_anchor(
        "Label_Anchor_Slab100km",
        latlon_to_vec(arc_lat, arc_lon, slab_top_r(arc_lat, arc_lon)),
        col,
        extras={"lat": arc_lat, "lon": arc_lon, "slab_depth_km": 100.0},
    )

    # 7. Compact Exaggeration_Note clearly below the cutaway corner
    note_pos = latlon_to_vec(LAT_MIN - 0.35, 146.5, 0.90)
    note_up = latlon_to_vec(LAT_MIN - 0.35, 146.5, 1.0).normalized()
    note_east = Vector((-math.sin(math.radians(146.5)), math.cos(math.radians(146.5)), 0.0)).normalized()
    note_south = note_east.cross(note_up).normalized()
    create_exaggeration_note(
        unique_name="Exaggeration_Note_Sub",
        text_body="40x Relief Exagg.",
        pos=note_pos,
        normal=note_south,
        east=note_east,
        size=0.012,
        exaggeration=EXAGGERATION,
        details="Subduction wedge surface relief vertical exaggeration 40x (Japan Trench ~8 km; arc above ~100 km slab depth).",
        mat=mats["rising_air"],
        col=col,
    )
    return col


# ---------------------------------------------------------------------------
# MODEL 3: Indian Monsoon Dual-State Cutaway (lon 60-100E, lat 0-35N)
# ---------------------------------------------------------------------------

def build_monsoon_india_model(elev_arr: np.ndarray, mats: dict[str, bpy.types.Material]) -> bpy.types.Collection:
    col = bpy.data.collections.new("Collection_Explain_Monsoon_India")
    bpy.context.scene.collection.children.link(col)

    LAT_MIN, LAT_MAX = 0.0, 35.0
    LON_MIN, LON_MAX = 60.0, 100.0
    EXAGGERATION = 15.0

    def terrain_r(lat: float, lon: float) -> float:
        en = sample_elev_norm(elev_arr, lat, lon)
        km = elev_norm_to_km(en)
        if 8.0 <= lat <= 21.0 and 73.8 <= lon <= 76.5 and en > 0.0:
            km = max(km, 1.8)
        if lat >= 30.0 and 78.0 <= lon <= 96.0 and en > 0.3:
            km = max(km, 4.5)
        return 1.0 + (km / EARTH_RADIUS_KM) * EXAGGERATION

    # 1. Smooth continuous crust block + sea-level Ocean water sheet (zero jagged coastline!)
    terrain_obj = build_solid_spherical_shell_block(
        name="Terrain_India_Block",
        lat_min=LAT_MIN,
        lat_max=LAT_MAX,
        lon_min=LON_MIN,
        lon_max=LON_MAX,
        n_lat=74,
        n_lon=82,
        r_top_fn=terrain_r,
        r_bot_fn=lambda _la, _lo: 0.972,
        mats=[mats["crust"]],
        side_mat_idx=0,
    )
    link_obj(terrain_obj, col)

    ocean_obj = build_solid_spherical_shell_block(
        name="Ocean_India_Surface",
        lat_min=LAT_MIN + 0.05,
        lat_max=LAT_MAX - 0.05,
        lon_min=LON_MIN + 0.05,
        lon_max=LON_MAX - 0.05,
        n_lat=28,
        n_lon=32,
        r_top_fn=lambda _la, _lo: 1.0004,
        r_bot_fn=lambda _la, _lo: 0.9988,
        mats=[mats["water"]],
        side_mat_idx=0,
    )
    link_obj(ocean_obj, col)

    # Ghats_Ridge spanning lat 8-21 N along lon 73-77 E
    ghats_pts = []
    for k in range(20):
        t = k / 19.0
        la = 8.0 + 13.0 * t
        lo = 76.8 - 3.3 * t
        ghats_pts.append(latlon_to_vec(la, lo, terrain_r(la, lo) + 0.0025))
    ghats_obj = build_uv_tube_mesh(
        name="Ghats_Ridge",
        points=ghats_pts,
        radius=0.0055,
        sides=8,
        materials=[mats["slab"]],
        closed=False,
    )
    link_obj(ghats_obj, col)

    # Tibet_Plateau (~4.5 km mean)
    tibet_obj = build_solid_spherical_shell_block(
        name="Tibet_Plateau",
        lat_min=29.5,
        lat_max=34.8,
        lon_min=78.0,
        lon_max=96.0,
        n_lat=14,
        n_lon=24,
        r_top_fn=lambda la, lo: terrain_r(la, lo) + 0.0012,
        r_bot_fn=lambda _la, _lo: 1.001,
        mats=[mats["rising_air"]],
        side_mat_idx=0,
    )
    link_obj(tibet_obj, col)

    # 2. Root node Monsoon_July
    root_july = bpy.data.objects.new("Monsoon_July", None)
    link_obj(root_july, col)

    # Flow_SW: Arabian Sea branch curving NE over Western Ghats + Bay of Bengal branch toward Ganga/Tibet
    arabian_pts = []
    bengal_pts = []
    for k in range(24):
        t = k / 23.0
        la_a = 4.0 + 21.0 * t
        lo_a = 62.0 + 16.0 * t
        lift_a = 0.015 + 0.018 * math.exp(-((t - 0.55) / 0.14) ** 2)
        arabian_pts.append(latlon_to_vec(la_a, lo_a, max(1.006, terrain_r(la_a, lo_a)) + lift_a))

        la_b = 5.0 + 23.0 * t
        lo_b = 85.0 + 4.5 * math.sin(math.pi * t) - 7.0 * (t ** 1.4)
        bengal_pts.append(latlon_to_vec(la_b, lo_b, max(1.006, terrain_r(la_b, lo_b)) + 0.016))

    flow_sw_obj = build_multi_stream_mesh(
        name="Flow_SW",
        streams=[arabian_pts, bengal_pts],
        radius=0.0068,
        sides=10,
        materials=[mats["warm_flow"]],
        arrow_head=True,
        arrow_radius_mult=2.4,
        arrow_length=0.028,
    )
    link_obj(flow_sw_obj, col, parent=root_july)

    # Rain_Windward: tapered windward orographic cloud bank west of Ghats_Ridge (>3,000 mm)
    rain_obj = build_solid_spherical_shell_block(
        name="Rain_Windward",
        lat_min=9.5,
        lat_max=19.8,
        lon_min=71.8,
        lon_max=74.8,
        n_lat=18,
        n_lon=10,
        r_top_fn=lambda la, lo: terrain_r(la, lo) + 0.026 * math.sin(math.pi * ((la - 9.5) / 10.3)) ** 0.5 * ((lo - 71.5) / 3.5) ** 0.6,
        r_bot_fn=lambda la, lo: terrain_r(la, lo) + 0.003,
        mats=[mats["sinking_air"]],
        side_mat_idx=0,
    )
    link_obj(rain_obj, col, parent=root_july)

    # Shadow_Deccan: leeward descending dry-air stream curves east of Western Ghats (<700 mm)
    deccan_streams = []
    for lat_s in (12.0, 15.5, 19.0):
        pts = []
        for k in range(14):
            t = k / 13.0
            lo = 75.5 + 5.5 * t
            lift = 0.022 * ((1.0 - t) ** 1.4) + 0.003
            pts.append(latlon_to_vec(lat_s, lo, max(1.003, terrain_r(lat_s, lo)) + lift))
        deccan_streams.append(pts)
    shadow_obj = build_multi_stream_mesh(
        name="Shadow_Deccan",
        streams=deccan_streams,
        radius=0.0042,
        sides=8,
        materials=[mats["cold_dry"]],
        arrow_head=True,
        arrow_radius_mult=2.2,
        arrow_length=0.018,
    )
    link_obj(shadow_obj, col, parent=root_july)

    # 3. Root node Monsoon_January (NE dry outflow across Bay of Bengal & Deccan)
    root_jan = bpy.data.objects.new("Monsoon_January", None)
    link_obj(root_jan, col)

    ne_streams = []
    for offset_lon in (-4.0, 4.0):
        pts = []
        for k in range(24):
            t = k / 23.0
            la = 26.5 - 21.0 * t
            lo = (88.0 + offset_lon) - 21.0 * t
            pts.append(latlon_to_vec(la, lo, max(1.005, terrain_r(la, lo)) + 0.018))
        ne_streams.append(pts)
    flow_ne_obj = build_multi_stream_mesh(
        name="Flow_NE",
        streams=ne_streams,
        radius=0.0068,
        sides=10,
        materials=[mats["cold_dry"]],
        arrow_head=True,
        arrow_radius_mult=2.4,
        arrow_length=0.028,
    )
    link_obj(flow_ne_obj, col, parent=root_jan)

    # 4. Anchors & Exaggeration_Note
    create_empty_anchor("Label_Anchor_Ghats", latlon_to_vec(14.5, 74.8, terrain_r(14.5, 74.8) + 0.02), col)
    create_empty_anchor("Label_Anchor_Deccan", latlon_to_vec(15.5, 78.0, terrain_r(15.5, 78.0) + 0.02), col)
    create_empty_anchor("Label_Anchor_Tibet", latlon_to_vec(32.0, 86.0, terrain_r(32.0, 86.0) + 0.025), col)
    create_empty_anchor("Label_Anchor_ITCZ_July", latlon_to_vec(25.0, 78.0, terrain_r(25.0, 78.0) + 0.035), col, parent=root_july)
    create_empty_anchor("Label_Anchor_ITCZ_Jan", latlon_to_vec(3.0, 76.0, 1.035), col, parent=root_jan)

    note_pos = latlon_to_vec(1.8, 80.0, 1.006)
    create_exaggeration_note(
        unique_name="Exaggeration_Note_Mon",
        text_body="15x Vert. Exagg.",
        pos=note_pos,
        normal=note_pos.normalized(),
        east=Vector((-math.sin(math.radians(80.0)), math.cos(math.radians(80.0)), 0.0)),
        size=0.020,
        exaggeration=EXAGGERATION,
        details="Monsoon block relief vertical exaggeration 15x (Western Ghats 1-2.6 km; Tibetan Plateau ~4.5 km).",
        mat=mats["rising_air"],
        col=col,
    )
    return col


# ---------------------------------------------------------------------------
# Export & Eevee Preview Rendering
# ---------------------------------------------------------------------------

def export_collection_glb(col_name: str, note_obj: bpy.types.Object, temp_name: str, filepath: Path) -> int:
    """Temporarily set the collection's Exaggeration_Note object name to exact 'Exaggeration_Note' for glTF export."""
    note_obj.name = "Exaggeration_Note"
    try:
        bpy.ops.export_scene.gltf(
            filepath=str(filepath),
            export_format="GLB",
            collection=col_name,
            export_yup=True,
            export_apply=True,
            export_extras=True,
            export_animations=False,
            export_gn_mesh=True,
            export_cameras=False,
            export_lights=False,
            export_draco_mesh_compression_enable=True,
            export_draco_mesh_compression_level=6,
        )
    finally:
        note_obj.name = temp_name
    return filepath.stat().st_size


def _frame_camera_on_collection(cam_obj: bpy.types.Object, col: bpy.types.Collection, dir_vec: Vector, pad: float = 1.32) -> Vector:
    pts: list[Vector] = []
    for obj in col.all_objects:
        if obj.hide_render or obj.type == "EMPTY":
            continue
        for corner in obj.bound_box:
            pts.append(obj.matrix_world @ Vector(corner))
    if not pts:
        return Vector((0.0, 0.0, 1.0))
    min_v = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    max_v = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (min_v + max_v) * 0.5
    radius = max((p - center).length for p in pts)
    fov = 2.0 * math.atan(cam_obj.data.sensor_width / (2.0 * cam_obj.data.lens))
    dist = (radius * pad) / max(0.15, math.tan(fov * 0.5))
    cam_obj.location = center + dir_vec.normalized() * dist
    cam_obj.rotation_mode = "XYZ"
    cam_obj.rotation_euler = (center - cam_obj.location).to_track_quat("-Z", "Y").to_euler("XYZ")
    return center


def _local_dir_vec(lat_deg: float, lon_deg: float, east_w: float, north_w: float, up_w: float) -> Vector:
    up = latlon_to_vec(lat_deg, lon_deg, 1.0).normalized()
    east = Vector((-math.sin(math.radians(lon_deg)), math.cos(math.radians(lon_deg)), 0.0)).normalized()
    north = up.cross(east).normalized()
    return (east * east_w + north * north_w + up * up_w).normalized()


def render_preview(
    col: bpy.types.Collection,
    out_path: Path,
    sun_obj: bpy.types.Object,
    cam_obj: bpy.types.Object,
    dir_vec: Vector,
    sun_azimuth_ref: Vector,
) -> None:
    for c in bpy.data.collections:
        is_target = c.name == col.name
        c.hide_viewport = not is_target
        c.hide_render = not is_target

    center = _frame_camera_on_collection(cam_obj, col, dir_vec)
    local_up = center.normalized() if center.length > 0.05 else Vector((0.0, 0.0, 1.0))
    tangent_az = sun_azimuth_ref - local_up * sun_azimuth_ref.dot(local_up)
    if tangent_az.length < 1e-4:
        tangent_az = Vector((0.0, 0.0, 1.0)).cross(local_up)
    tangent_az.normalize()
    sun_dir = (math.sin(math.radians(35.0)) * local_up + math.cos(math.radians(35.0)) * tangent_az).normalized()
    sun_obj.rotation_mode = "XYZ"
    sun_obj.rotation_euler = (-sun_dir).to_track_quat("-Z", "Y").to_euler("XYZ")

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1200
    scene.render.resolution_y = 800
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.filepath = str(out_path)
    bpy.ops.render.render(write_still=True)


def main() -> dict:
    clear_scene()
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_GLOBE_DIR.mkdir(parents=True, exist_ok=True)

    elev_arr = np.load(ELEV_NPY_PATH)
    plates_data = json.loads(PLATES_JSON_PATH.read_text(encoding="utf-8"))
    geodata = json.loads(GEODATA_JSON_PATH.read_text(encoding="utf-8"))
    mats = ensure_materials()

    col_circ = build_circulation_model(elev_arr, mats)
    col_sub = build_subduction_japan_model(elev_arr, plates_data, geodata, mats)
    col_mon = build_monsoon_india_model(elev_arr, mats)

    # Export each collection cleanly with exact 'Exaggeration_Note' node name
    sizes = {
        "explain_circulation": export_collection_glb(
            col_circ.name, bpy.data.objects["Exaggeration_Note_Circ"], "Exaggeration_Note_Circ", PUBLIC_GLOBE_DIR / "explain_circulation.glb"
        ),
        "explain_subduction_japan": export_collection_glb(
            col_sub.name, bpy.data.objects["Exaggeration_Note_Sub"], "Exaggeration_Note_Sub", PUBLIC_GLOBE_DIR / "explain_subduction_japan.glb"
        ),
        "explain_monsoon_india": export_collection_glb(
            col_mon.name, bpy.data.objects["Exaggeration_Note_Mon"], "Exaggeration_Note_Mon", PUBLIC_GLOBE_DIR / "explain_monsoon_india.glb"
        ),
    }

    # Preview rig in root scene collection
    scene = bpy.context.scene
    if scene.world is None:
        scene.world = bpy.data.worlds.new("Preview_World")
    nt = scene.world.node_tree
    bg = nt.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.04, 0.07, 0.14, 1.0)
        bg.inputs[1].default_value = 0.85

    sun_data = bpy.data.lights.new("Preview_Sun_35deg", type="SUN")
    sun_data.energy = 3.2
    sun_data.color = (1.0, 0.97, 0.92)
    sun_obj = bpy.data.objects.new("Preview_Sun_35deg", sun_data)
    scene.collection.objects.link(sun_obj)

    cam_data = bpy.data.cameras.new("Preview_Camera")
    cam_data.lens = 45.0
    cam_obj = bpy.data.objects.new("Preview_Camera", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    circ_cam = _local_dir_vec(5.0, 20.0, 1.0, 0.12, 0.25)
    circ_sun = _local_dir_vec(5.0, 20.0, 0.7, 0.6, 0.0)
    render_preview(col_circ, PREVIEW_DIR / "explain_circulation.png", sun_obj, cam_obj, circ_cam, circ_sun)

    sub_cam = _local_dir_vec(38.3, 142.5, 0.28, -0.92, 0.40)
    sub_sun = _local_dir_vec(38.3, 142.5, 0.6, -0.7, 0.0)
    render_preview(col_sub, PREVIEW_DIR / "explain_subduction_japan.png", sun_obj, cam_obj, sub_cam, sub_sun)

    mon_cam = _local_dir_vec(18.0, 78.0, -0.35, -0.78, 0.58)
    mon_sun = _local_dir_vec(18.0, 78.0, -0.6, -0.5, 0.0)

    bpy.data.objects["Monsoon_July"].hide_render = False
    for ch in bpy.data.objects["Monsoon_July"].children:
        ch.hide_render = False
    bpy.data.objects["Monsoon_January"].hide_render = True
    for ch in bpy.data.objects["Monsoon_January"].children:
        ch.hide_render = True
    render_preview(col_mon, PREVIEW_DIR / "explain_monsoon_india_july.png", sun_obj, cam_obj, mon_cam, mon_sun)

    bpy.data.objects["Monsoon_July"].hide_render = True
    for ch in bpy.data.objects["Monsoon_July"].children:
        ch.hide_render = True
    bpy.data.objects["Monsoon_January"].hide_render = False
    for ch in bpy.data.objects["Monsoon_January"].children:
        ch.hide_render = False
    render_preview(col_mon, PREVIEW_DIR / "explain_monsoon_india_january.png", sun_obj, cam_obj, mon_cam, mon_sun)

    for c in bpy.data.collections:
        c.hide_viewport = False
        c.hide_render = False
    for root_name in ("Monsoon_July", "Monsoon_January"):
        obj = bpy.data.objects[root_name]
        obj.hide_render = False
        for ch in obj.children:
            ch.hide_render = False

    blend_path = BLENDER_DIR / "earth_explainers.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path), compress=True)

    return {
        "ok": True,
        "blend_path": str(blend_path),
        "glb_bytes": sizes,
        "previews": [str(p) for p in sorted(PREVIEW_DIR.glob("*.png"))],
    }


result = main()
