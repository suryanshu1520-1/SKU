"""
Blender 5.3 Procedural 3D Asset Factory for Tark Unified Earth-Systems Globe.

Executed inside Blender 5.3 via the `blender` MCP server (`execute_python`).
Reads deterministic preprocessed geospatial data from:
  - scripts/globe/processed/earth_elev_norm.npy
  - scripts/globe/processed/earth_albedo.png
  - scripts/globe/processed/earth_roughness.png
  - public/assets/globe/globe_geodata.json
  - src/data/earth-systems/phase0-physics.json
  - src/data/earth-systems/phase1-oceans.json
  - src/data/earth-systems/phase2-asia-relief.json
  - src/data/earth-systems/phase3-asia-basins.json
  - src/data/earth-systems/phase4-south-asia-dossiers.json

Constructs:
  1. Earth_Relief_Mesh (192x96 UV sphere, equirectangular UVs, Basis 1x + exaggerated_relief 25x Shape Keys)
  2. Layer_Tectonics -> Plates_Convergent, Plates_Divergent, Plates_Transform, Subduction_Indicators, Volcano_Markers (with Basis + exaggerated_relief Shape Keys)
  3. Layer_Rivers -> Rivers_Strahler_5Plus, Rivers_Strahler_3_4 (with Basis + exaggerated_relief Shape Keys)
  4. Layer_Ocean_Currents -> Currents_Warm, Currents_Cold, Currents_Deep_AMOC (fixed ocean radius r = 1.012)
  5. Layer_Anchors -> Pins_Straits (fixed r = 1.010), Pins_Mountain_Passes (with Basis + exaggerated_relief Shape Keys)

Exports deterministic Draco-compressed GLBs:
  - public/assets/globe/earth_relief.glb (Collection_Relief)
  - public/assets/globe/earth_layers.glb (Collection_Layers)

Mandatory coordinate convention (Blender Z-up -> glTF Y-up on export):
  latlon_to_vec(lat, lon, r) = (r*cos(lat)*cos(lon), r*cos(lat)*sin(lon), r*sin(lat))
"""

import json
import math
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

ROOT_DIR = Path(r"c:\Users\bentn\OneDrive\Desktop\SKU")
PROCESSED_DIR = ROOT_DIR / "scripts" / "globe" / "processed"
PUBLIC_GLOBE_DIR = ROOT_DIR / "public" / "assets" / "globe"
BLENDER_DIR = ROOT_DIR / "scripts" / "globe" / "blender"
MANIFEST_DIR = ROOT_DIR / "src" / "data" / "earth-systems"

GEODATA_PATH = PUBLIC_GLOBE_DIR / "globe_geodata.json"
ELEV_NPY_PATH = PROCESSED_DIR / "earth_elev_norm.npy"
ALBEDO_PATH = PROCESSED_DIR / "earth_albedo.png"
ROUGHNESS_PATH = PROCESSED_DIR / "earth_roughness.png"

MANIFEST_FILES = [
    "phase0-physics.json",
    "phase1-oceans.json",
    "phase2-asia-relief.json",
    "phase3-asia-basins.json",
    "phase4-south-asia-dossiers.json",
]

BASE_1X_DELTA = 0.002
MAX_25X_DELTA = 0.048


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)


def latlon_to_vec(lat_deg: float, lon_deg: float, radius: float = 1.0) -> Vector:
    lat_r = math.radians(lat_deg)
    lon_r = math.radians(lon_deg)
    c = math.cos(lat_r)
    return Vector((
        radius * c * math.cos(lon_r),
        radius * c * math.sin(lon_r),
        radius * math.sin(lat_r),
    ))


def sample_elev_norm(elev_arr: np.ndarray, lat_deg: float, lon_deg: float) -> float:
    h, w = elev_arr.shape
    lon_w = ((lon_deg + 180.0) % 360.0) - 180.0
    lat_c = max(-90.0, min(90.0, lat_deg))
    x = (lon_w + 180.0) / 360.0 * (w - 1)
    y = (90.0 - lat_c) / 180.0 * (h - 1)
    x0 = int(math.floor(x))
    y0 = int(math.floor(y))
    x1 = min(w - 1, x0 + 1)
    y1 = min(h - 1, y0 + 1)
    fx = x - x0
    fy = y - y0
    v00 = float(elev_arr[y0, x0])
    v10 = float(elev_arr[y0, x1])
    v01 = float(elev_arr[y1, x0])
    v11 = float(elev_arr[y1, x1])
    return (v00 * (1.0 - fx) + v10 * fx) * (1.0 - fy) + (v01 * (1.0 - fx) + v11 * fx) * fy


def load_manifests() -> list[dict]:
    modules = []
    for fname in MANIFEST_FILES:
        fpath = MANIFEST_DIR / fname
        modules.append(json.loads(fpath.read_text(encoding="utf-8")))
    return modules


def make_pbr_material(name: str, base_color, roughness=0.5, metallic=0.05, emission_color=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission_color is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission_color, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def build_earth_relief_mesh(collection, elev_arr: np.ndarray):
    segments = 192
    rings = 96

    mesh = bpy.data.meshes.new("Earth_Relief_Mesh_Data")
    obj = bpy.data.objects.new("Earth_Relief_Mesh", mesh)
    collection.objects.link(obj)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    # Grid of vertices (rings + 1) x (segments + 1) so UVs cleanly wrap [0..1] without seam wraparound
    grid = []
    south_elev = float(np.mean(elev_arr[-1, :]))
    north_elev = float(np.mean(elev_arr[0, :]))

    basis_positions = []
    exag_positions = []

    for r_i in range(rings + 1):
        lat = -90.0 + 180.0 * (r_i / rings)
        v_uv = r_i / rings
        row = []
        for s_i in range(segments + 1):
            lon = -180.0 + 360.0 * (s_i / segments)
            u_uv = s_i / segments
            if r_i == 0:
                en = south_elev
            elif r_i == rings:
                en = north_elev
            else:
                en = sample_elev_norm(elev_arr, lat, lon)

            p_basis = latlon_to_vec(lat, lon, 1.0 + en * BASE_1X_DELTA)
            p_exag = latlon_to_vec(lat, lon, 1.0 + en * MAX_25X_DELTA)

            vert = bm.verts.new(p_basis)
            row.append((vert, u_uv, v_uv))
            basis_positions.append(p_basis)
            exag_positions.append(p_exag)
        grid.append(row)

    bm.verts.ensure_lookup_table()

    for r_i in range(rings):
        for s_i in range(segments):
            v00, u00, w00 = grid[r_i][s_i]
            v10, u10, w10 = grid[r_i][s_i + 1]
            v11, u11, w11 = grid[r_i + 1][s_i + 1]
            v01, u01, w01 = grid[r_i + 1][s_i]

            if r_i == 0:
                f = bm.faces.new((v00, v11, v01))
                f.smooth = True
                uvs = [(u00, w00), (u11, w11), (u01, w01)]
                for loop, uv in zip(f.loops, uvs):
                    loop[uv_layer].uv = uv
            elif r_i == rings - 1:
                f = bm.faces.new((v00, v10, v11))
                f.smooth = True
                uvs = [(u00, w00), (u10, w10), (u11, w11)]
                for loop, uv in zip(f.loops, uvs):
                    loop[uv_layer].uv = uv
            else:
                f = bm.faces.new((v00, v10, v11, v01))
                f.smooth = True
                uvs = [(u00, w00), (u10, w10), (u11, w11), (u01, w01)]
                for loop, uv in zip(f.loops, uvs):
                    loop[uv_layer].uv = uv

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    # Shape Keys: Basis (1x) + exaggerated_relief (25x)
    obj.shape_key_add(name="Basis", from_mix=False)
    sk_exag = obj.shape_key_add(name="exaggerated_relief", from_mix=False)
    sk_exag.value = 0.0
    for idx, p_ex in enumerate(exag_positions):
        sk_exag.data[idx].co = p_ex

    # Material with packed Tark Albedo + Roughness
    mat = bpy.data.materials.new(name="Tark_Earth_PBR")
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Metallic"].default_value = 0.08
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.35

    img_albedo = bpy.data.images.load(str(ALBEDO_PATH), check_existing=True)
    img_albedo.colorspace_settings.name = "sRGB"
    img_albedo.pack()
    tex_albedo = nodes.new("ShaderNodeTexImage")
    tex_albedo.image = img_albedo
    links.new(tex_albedo.outputs["Color"], bsdf.inputs["Base Color"])

    img_rough = bpy.data.images.load(str(ROUGHNESS_PATH), check_existing=True)
    img_rough.colorspace_settings.name = "Non-Color"
    img_rough.pack()
    tex_rough = nodes.new("ShaderNodeTexImage")
    tex_rough.image = img_rough
    links.new(tex_rough.outputs["Color"], bsdf.inputs["Roughness"])

    mesh.materials.append(mat)
    return obj


def slerp_path(points_latlon: list, step_deg: float = 3.0) -> list:
    """Subdivide linear segments along great-circle arcs so long tectonic/river chords stay at radius r."""
    if len(points_latlon) < 2:
        return points_latlon
    vecs = [latlon_to_vec(la, lo, 1.0) for la, lo in points_latlon]
    out_ll = []
    for i in range(len(vecs) - 1):
        p1, p2 = vecs[i], vecs[i + 1]
        ang = p1.angle(p2, 0.0)
        steps = max(1, int(math.ceil(math.degrees(ang) / step_deg)))
        for s in range(steps):
            t = s / steps
            v = p1.lerp(p2, t)
            if v.length > 1e-6:
                v.normalize()
            out_ll.append([math.degrees(math.asin(max(-1.0, min(1.0, v.z)))), math.degrees(math.atan2(v.y, v.x))])
    v_last = vecs[-1]
    out_ll.append([math.degrees(math.asin(max(-1.0, min(1.0, v_last.z)))), math.degrees(math.atan2(v_last.y, v_last.x))])
    return out_ll


def densify_spherical_path(points_latlon: list, step_deg: float = 2.5) -> list:
    """Subdivide coarse [lat, lon] waypoints along spherical Catmull-Rom arcs so chords never dip inside r=1."""
    if len(points_latlon) < 2:
        return points_latlon
    vecs = [latlon_to_vec(la, lo, 1.0) for la, lo in points_latlon]
    out_vecs = []
    n = len(vecs)
    for i in range(n - 1):
        p0 = vecs[max(0, i - 1)]
        p1 = vecs[i]
        p2 = vecs[i + 1]
        p3 = vecs[min(n - 1, i + 2)]
        angle_deg = math.degrees(p1.angle(p2, 0.0))
        steps = max(2, int(math.ceil(angle_deg / step_deg)))
        for s in range(steps):
            t = s / steps
            t2 = t * t
            t3 = t2 * t
            pt = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            if pt.length > 1e-6:
                pt.normalize()
            out_vecs.append(pt)
    out_vecs.append(vecs[-1])
    out_ll = []
    for v in out_vecs:
        lat = math.degrees(math.asin(max(-1.0, min(1.0, v.z))))
        lon = math.degrees(math.atan2(v.y, v.x))
        out_ll.append([lat, lon])
    return out_ll


def add_ribbon_polyline(
    bm: bmesh.types.BMesh,
    points_latlon: list,
    layer_offset: float,
    half_width: float,
    elev_arr: np.ndarray,
    terrain_coupled: bool = True,
    exag_positions: list | None = None,
):
    """Add a clean surface ribbon along lat/lon points, optionally tracking 25x radial shape key coordinates."""
    if len(points_latlon) < 2:
        return

    vecs = []
    delta_rs = []
    for lat, lon in points_latlon:
        if terrain_coupled:
            en = max(0.0, sample_elev_norm(elev_arr, lat, lon))
            r_basis = layer_offset + en * BASE_1X_DELTA
            r_exag = layer_offset + en * MAX_25X_DELTA
        else:
            r_basis = layer_offset
            r_exag = layer_offset
        vecs.append(latlon_to_vec(lat, lon, r_basis))
        delta_rs.append(r_exag - r_basis)

    left_verts = []
    right_verts = []
    for i, p in enumerate(vecs):
        if i == 0:
            tangent = vecs[1] - vecs[0]
        elif i == len(vecs) - 1:
            tangent = vecs[-1] - vecs[-2]
        else:
            tangent = vecs[i + 1] - vecs[i - 1]
        if tangent.length < 1e-8:
            continue
        normal = p.normalized()
        side = tangent.cross(normal)
        if side.length < 1e-8:
            side = Vector((0, 0, 1)).cross(normal)
        side.normalize()

        p_l = p - side * half_width
        p_r = p + side * half_width
        v_l = bm.verts.new(p_l)
        v_r = bm.verts.new(p_r)
        left_verts.append(v_l)
        right_verts.append(v_r)

        if exag_positions is not None:
            delta_vec = normal * delta_rs[i]
            exag_positions.append(p_l + delta_vec)
            exag_positions.append(p_r + delta_vec)

    for i in range(len(left_verts) - 1):
        try:
            f = bm.faces.new((left_verts[i], right_verts[i], right_verts[i + 1], left_verts[i + 1]))
            f.smooth = True
        except ValueError:
            pass


def add_wedge_chevron(
    bm: bmesh.types.BMesh,
    lat: float,
    lon: float,
    next_lat: float,
    next_lon: float,
    layer_offset: float,
    size: float,
    elev_arr: np.ndarray,
    exag_positions: list | None = None,
):
    en = max(0.0, sample_elev_norm(elev_arr, lat, lon))
    r_basis = layer_offset + en * BASE_1X_DELTA
    r_exag = layer_offset + en * MAX_25X_DELTA
    p = latlon_to_vec(lat, lon, r_basis)
    p_next = latlon_to_vec(next_lat, next_lon, r_basis)
    tangent = p_next - p
    if tangent.length < 1e-7:
        return
    normal = p.normalized()
    perp = tangent.cross(normal).normalized()
    tang = tangent.normalized()

    co_tip = p + perp * (size * 1.4) + normal * (size * 0.25)
    co_b1 = p - tang * (size * 0.8)
    co_b2 = p + tang * (size * 0.8)

    tip = bm.verts.new(co_tip)
    b1 = bm.verts.new(co_b1)
    b2 = bm.verts.new(co_b2)
    try:
        bm.faces.new((b1, b2, tip))
    except ValueError:
        pass

    if exag_positions is not None:
        delta_vec = normal * (r_exag - r_basis)
        exag_positions.append(co_tip + delta_vec)
        exag_positions.append(co_b1 + delta_vec)
        exag_positions.append(co_b2 + delta_vec)


def add_beacon_pin(
    bm: bmesh.types.BMesh,
    lat: float,
    lon: float,
    layer_offset: float,
    base_r: float,
    height: float,
    elev_arr: np.ndarray | None = None,
    terrain_coupled: bool = False,
    exag_positions: list | None = None,
):
    """Create a crisp 4-sided radial pyramid beacon oriented outward along the surface normal."""
    if terrain_coupled and elev_arr is not None:
        en = max(0.0, sample_elev_norm(elev_arr, lat, lon))
        r_basis = layer_offset + en * BASE_1X_DELTA
        r_exag = layer_offset + en * MAX_25X_DELTA
    else:
        r_basis = layer_offset
        r_exag = layer_offset

    p = latlon_to_vec(lat, lon, r_basis)
    n = p.normalized()
    ref = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))
    u = n.cross(ref).normalized()
    v = n.cross(u).normalized()

    base_pts = [
        p + u * base_r,
        p + v * base_r,
        p - u * base_r,
        p - v * base_r,
    ]
    apex = p + n * height
    bv = [bm.verts.new(pt) for pt in base_pts]
    av = bm.verts.new(apex)
    for i in range(4):
        bm.faces.new((bv[i], bv[(i + 1) % 4], av))
    bm.faces.new((bv[3], bv[2], bv[1], bv[0]))

    if exag_positions is not None:
        delta_vec = n * (r_exag - r_basis)
        for pt in base_pts:
            exag_positions.append(pt + delta_vec)
        exag_positions.append(apex + delta_vec)


def create_mesh_object(name: str, bm: bmesh.types.BMesh, collection, parent, material, exag_positions: list | None = None):
    mesh = bpy.data.meshes.new(f"{name}_Data")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.parent = parent
    mesh.materials.append(material)
    collection.objects.link(obj)

    if exag_positions is not None:
        if len(exag_positions) != len(mesh.vertices):
            raise RuntimeError(f"Vertex count mismatch for shape key on {name}: {len(exag_positions)} != {len(mesh.vertices)}")
        obj.shape_key_add(name="Basis", from_mix=False)
        sk_exag = obj.shape_key_add(name="exaggerated_relief", from_mix=False)
        sk_exag.value = 0.0
        for idx, p_ex in enumerate(exag_positions):
            sk_exag.data[idx].co = p_ex

    return obj


def create_empty_group(name: str, collection):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = 0.05
    collection.objects.link(obj)
    return obj


def build_layers(collection, geodata: dict, elev_arr: np.ndarray, manifests: list[dict]):
    # Materials calibrated to Tark Chamber palette
    mat_conv = make_pbr_material("Mat_Plates_Convergent", (0.97, 0.44, 0.44), roughness=0.4, emission_color=(0.97, 0.38, 0.38), emission_strength=0.6)
    mat_div = make_pbr_material("Mat_Plates_Divergent", (0.01, 0.58, 0.66), roughness=0.4, emission_color=(0.01, 0.72, 0.82), emission_strength=0.6)
    mat_trans = make_pbr_material("Mat_Plates_Transform", (0.78, 0.72, 0.60), roughness=0.5, emission_color=(0.88, 0.82, 0.67), emission_strength=0.35)
    mat_volc = make_pbr_material("Mat_Volcanoes", (0.98, 0.62, 0.22), roughness=0.35, emission_color=(1.0, 0.45, 0.15), emission_strength=0.8)

    mat_river_5 = make_pbr_material("Mat_Rivers_Major", (0.22, 0.74, 0.97), roughness=0.35, emission_color=(0.22, 0.74, 0.97), emission_strength=0.45)
    mat_river_3 = make_pbr_material("Mat_Rivers_Trib", (0.05, 0.55, 0.78), roughness=0.4, emission_color=(0.08, 0.62, 0.85), emission_strength=0.3)

    mat_curr_warm = make_pbr_material("Mat_Currents_Warm", (0.96, 0.52, 0.28), roughness=0.35, emission_color=(0.96, 0.52, 0.28), emission_strength=0.55)
    mat_curr_cold = make_pbr_material("Mat_Currents_Cold", (0.20, 0.82, 0.92), roughness=0.35, emission_color=(0.20, 0.82, 0.92), emission_strength=0.55)
    mat_curr_amoc = make_pbr_material("Mat_Currents_AMOC", (0.55, 0.45, 0.95), roughness=0.4, emission_color=(0.55, 0.45, 0.95), emission_strength=0.5)

    mat_pin_strait = make_pbr_material("Mat_Pin_Strait", (0.88, 0.82, 0.67), roughness=0.3, metallic=0.3, emission_color=(0.88, 0.82, 0.67), emission_strength=0.7)
    mat_pin_pass = make_pbr_material("Mat_Pin_Pass", (0.20, 0.83, 0.60), roughness=0.3, metallic=0.2, emission_color=(0.20, 0.83, 0.60), emission_strength=0.7)

    # 1. Layer_Tectonics (terrain-coupled Basis 1x + exaggerated_relief 25x)
    grp_tect = create_empty_group("Layer_Tectonics", collection)
    bm_conv, ex_conv = bmesh.new(), []
    bm_div, ex_div = bmesh.new(), []
    bm_trans, ex_trans = bmesh.new(), []
    bm_sub, ex_sub = bmesh.new(), []

    for seg in geodata["tectonic_boundaries"]:
        coords = slerp_path(seg["coords"], 3.0)
        btype = seg["type"]
        if btype == "convergent":
            add_ribbon_polyline(bm_conv, coords, 1.004, half_width=0.0028, elev_arr=elev_arr, terrain_coupled=True, exag_positions=ex_conv)
            for k in range(0, len(coords) - 1, 4):
                la, lo = coords[k]
                nla, nlo = coords[k + 1]
                add_wedge_chevron(bm_sub, la, lo, nla, nlo, 1.0055, size=0.008, elev_arr=elev_arr, exag_positions=ex_sub)
        elif btype == "divergent":
            add_ribbon_polyline(bm_div, coords, 1.004, half_width=0.0024, elev_arr=elev_arr, terrain_coupled=True, exag_positions=ex_div)
        else:
            add_ribbon_polyline(bm_trans, coords, 1.004, half_width=0.0018, elev_arr=elev_arr, terrain_coupled=True, exag_positions=ex_trans)

    bm_volc, ex_volc = bmesh.new(), []
    for v in geodata["volcanoes"]:
        add_beacon_pin(
            bm_volc,
            v["lat"],
            v["lon"],
            1.008,
            base_r=0.0042,
            height=0.009,
            elev_arr=elev_arr,
            terrain_coupled=True,
            exag_positions=ex_volc,
        )

    create_mesh_object("Plates_Convergent", bm_conv, collection, grp_tect, mat_conv, exag_positions=ex_conv)
    create_mesh_object("Plates_Divergent", bm_div, collection, grp_tect, mat_div, exag_positions=ex_div)
    create_mesh_object("Plates_Transform", bm_trans, collection, grp_tect, mat_trans, exag_positions=ex_trans)
    create_mesh_object("Subduction_Indicators", bm_sub, collection, grp_tect, mat_conv, exag_positions=ex_sub)
    create_mesh_object("Volcano_Markers", bm_volc, collection, grp_tect, mat_volc, exag_positions=ex_volc)

    # 2. Layer_Rivers (terrain-coupled Basis 1x + exaggerated_relief 25x)
    grp_rivers = create_empty_group("Layer_Rivers", collection)
    bm_r5, ex_r5 = bmesh.new(), []
    bm_r34, ex_r34 = bmesh.new(), []
    for rv in geodata["rivers"]:
        coords = rv["coords_mouth_to_source"]
        order = rv["strahler_order"]
        if order >= 5:
            add_ribbon_polyline(bm_r5, coords, 1.006, half_width=0.0022, elev_arr=elev_arr, terrain_coupled=True, exag_positions=ex_r5)
        else:
            add_ribbon_polyline(bm_r34, coords, 1.006, half_width=0.0014, elev_arr=elev_arr, terrain_coupled=True, exag_positions=ex_r34)

    create_mesh_object("Rivers_Strahler_5Plus", bm_r5, collection, grp_rivers, mat_river_5, exag_positions=ex_r5)
    create_mesh_object("Rivers_Strahler_3_4", bm_r34, collection, grp_rivers, mat_river_3, exag_positions=ex_r34)

    # 3. Layer_Ocean_Currents (loaded 1:1 from manifests; fixed ocean radius r = 1.012)
    grp_curr = create_empty_group("Layer_Ocean_Currents", collection)
    bm_warm = bmesh.new()
    bm_cold = bmesh.new()
    bm_amoc = bmesh.new()
    current_counts = {"warm": 0, "cold": 0, "deep": 0}

    for mod in manifests:
        for feat in mod.get("features", []):
            if feat.get("layer") != "ocean_currents" or feat.get("geometry_type") != "animated_spline":
                continue
            coords = feat.get("anchor_coords") or []
            if len(coords) < 2:
                continue
            tclass = ((feat.get("physical_metrics") or {}).get("thermal_class") or "warm").lower()
            densified = densify_spherical_path(coords, 2.0)
            if tclass == "cold":
                add_ribbon_polyline(bm_cold, densified, 1.012, half_width=0.0040, elev_arr=elev_arr, terrain_coupled=False)
                current_counts["cold"] += 1
            elif tclass == "deep":
                add_ribbon_polyline(bm_amoc, densified, 1.012, half_width=0.0036, elev_arr=elev_arr, terrain_coupled=False)
                current_counts["deep"] += 1
            else:
                # 'warm' and seasonal 'neutral' (e.g. Somali Current) render under Currents_Warm
                add_ribbon_polyline(bm_warm, densified, 1.012, half_width=0.0040, elev_arr=elev_arr, terrain_coupled=False)
                current_counts["warm"] += 1

    create_mesh_object("Currents_Warm", bm_warm, collection, grp_curr, mat_curr_warm)
    create_mesh_object("Currents_Cold", bm_cold, collection, grp_curr, mat_curr_cold)
    create_mesh_object("Currents_Deep_AMOC", bm_amoc, collection, grp_curr, mat_curr_amoc)

    # 4. Layer_Anchors (loaded 1:1 from manifests)
    #    - strait / maritime_lane -> Pins_Straits (fixed ocean radius r = 1.010)
    #    - mountain_pass / civilization_node -> Pins_Mountain_Passes (terrain-coupled Basis 1x + exaggerated_relief 25x)
    grp_anc = create_empty_group("Layer_Anchors", collection)
    bm_strait = bmesh.new()
    bm_pass, ex_pass = bmesh.new(), []
    anchor_counts = {"strait_maritime": 0, "pass_civ": 0}

    for mod in manifests:
        for anc in mod.get("historical_anchors", []):
            atype = anc.get("anchor_type")
            coords = anc.get("coords")
            if not coords or len(coords) < 2:
                continue
            lat, lon = float(coords[0]), float(coords[1])
            if atype in ("strait", "maritime_lane"):
                add_beacon_pin(bm_strait, lat, lon, 1.010, base_r=0.009, height=0.022, terrain_coupled=False)
                anchor_counts["strait_maritime"] += 1
            elif atype in ("mountain_pass", "civilization_node"):
                add_beacon_pin(
                    bm_pass,
                    lat,
                    lon,
                    1.010,
                    base_r=0.009,
                    height=0.022,
                    elev_arr=elev_arr,
                    terrain_coupled=True,
                    exag_positions=ex_pass,
                )
                anchor_counts["pass_civ"] += 1

    create_mesh_object("Pins_Straits", bm_strait, collection, grp_anc, mat_pin_strait)
    create_mesh_object("Pins_Mountain_Passes", bm_pass, collection, grp_anc, mat_pin_pass, exag_positions=ex_pass)

    return {
        "current_counts": current_counts,
        "anchor_counts": anchor_counts,
    }


def setup_lighting_and_world():
    scene = bpy.context.scene
    world = bpy.data.worlds.new("Tark_Void_World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.015, 0.032, 0.08, 1.0)
        bg.inputs[1].default_value = 0.6

    key_data = bpy.data.lights.new(name="Tark_Key_Sun", type="SUN")
    key_data.energy = 3.2
    key_data.color = (1.0, 0.96, 0.88)
    key_obj = bpy.data.objects.new("Tark_Key_Sun", key_data)
    key_obj.rotation_euler = (math.radians(45), math.radians(15), math.radians(-120))
    scene.collection.objects.link(key_obj)

    rim_data = bpy.data.lights.new(name="Tark_Cyan_Rim", type="SUN")
    rim_data.energy = 1.4
    rim_data.color = (0.35, 0.82, 0.95)
    rim_obj = bpy.data.objects.new("Tark_Cyan_Rim", rim_data)
    rim_obj.rotation_euler = (math.radians(110), math.radians(-20), math.radians(60))
    scene.collection.objects.link(rim_obj)


def export_glb(collection_name: str, filepath: Path) -> int:
    bpy.ops.export_scene.gltf(
        filepath=str(filepath),
        export_format="GLB",
        collection=collection_name,
        export_yup=True,
        export_apply=True,
        export_extras=True,
        export_animations=True,
        export_gn_mesh=True,
        export_cameras=False,
        export_lights=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    return filepath.stat().st_size


def main():
    clear_scene()
    BLENDER_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_GLOBE_DIR.mkdir(parents=True, exist_ok=True)

    geodata = json.loads(GEODATA_PATH.read_text(encoding="utf-8"))
    elev_arr = np.load(ELEV_NPY_PATH)
    manifests = load_manifests()

    col_relief = bpy.data.collections.new("Collection_Relief")
    col_layers = bpy.data.collections.new("Collection_Layers")
    bpy.context.scene.collection.children.link(col_relief)
    bpy.context.scene.collection.children.link(col_layers)

    relief_obj = build_earth_relief_mesh(col_relief, elev_arr)
    layer_stats = build_layers(col_layers, geodata, elev_arr, manifests)
    setup_lighting_and_world()

    # Save blend file
    blend_path = str(BLENDER_DIR / "earth_systems.blend")
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=blend_path, compress=True)

    # Deterministic glTF .glb export
    relief_glb_path = PUBLIC_GLOBE_DIR / "earth_relief.glb"
    layers_glb_path = PUBLIC_GLOBE_DIR / "earth_layers.glb"
    relief_bytes = export_glb("Collection_Relief", relief_glb_path)
    layers_bytes = export_glb("Collection_Layers", layers_glb_path)

    return {
        "ok": True,
        "blend_path": blend_path,
        "relief_glb": str(relief_glb_path),
        "layers_glb": str(layers_glb_path),
        "relief_bytes": relief_bytes,
        "layers_bytes": layers_bytes,
        "combined_mb": round((relief_bytes + layers_bytes) / (1024 * 1024), 4),
        "relief_verts": len(relief_obj.data.vertices),
        "relief_polys": len(relief_obj.data.polygons),
        "shape_keys": [k.name for k in relief_obj.data.shape_keys.key_blocks],
        "layer_stats": layer_stats,
        "objects": [o.name for o in bpy.data.objects],
    }


result = main()
