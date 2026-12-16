"""
Bake a climatologically shaped cloud layer for the Tark globe in Blender (headless).

Run:
  blender -b --factory-startup --python scripts/globe/bake_cloud_layer.py

Output: public/assets/globe/clouds_2k.jpg (2048x1024 equirectangular, greyscale = cloud density)

The noise is sampled in 3D object space on a sphere, so the map has no seam at the date line
and no pinching at the poles. Density is modulated by latitude to follow the real circulation:
dense along the ITCZ (equator) and the mid-latitude storm tracks (~50-60 deg), thin over the
subtropical highs (~20-30 deg) where the world's great deserts sit. The globe can therefore
teach the Hadley cell just by being looked at.
"""

from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "assets" / "globe" / "clouds_2k.jpg"
W, H = 2048, 1024


def build_sphere():
    bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128, radius=1.0)
    obj = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    # Blender's UV sphere unwraps equirectangularly; rotate so u=0.5 sits on lon 0 like the globe GLB
    return obj


def build_material(obj, image):
    mat = bpy.data.materials.new("CloudBake")
    mat.use_nodes = True
    nt = mat.node_tree
    nodes, links = nt.nodes, nt.links
    nodes.clear()

    coord = nodes.new("ShaderNodeTexCoord")

    # Large weather systems
    big = nodes.new("ShaderNodeTexNoise")
    big.noise_dimensions = "3D"
    big.inputs["Scale"].default_value = 2.6
    big.inputs["Detail"].default_value = 9.0
    big.inputs["Roughness"].default_value = 0.62
    big.inputs["Distortion"].default_value = 0.3
    links.new(coord.outputs["Object"], big.inputs["Vector"])

    # Fine streaks
    fine = nodes.new("ShaderNodeTexNoise")
    fine.noise_dimensions = "3D"
    fine.inputs["Scale"].default_value = 11.0
    fine.inputs["Detail"].default_value = 6.0
    fine.inputs["Roughness"].default_value = 0.55
    links.new(coord.outputs["Object"], fine.inputs["Vector"])

    mix_noise = nodes.new("ShaderNodeMath")
    mix_noise.operation = "MULTIPLY_ADD"
    mix_noise.inputs[1].default_value = 0.72
    links.new(big.outputs["Fac"], mix_noise.inputs[0])
    fine_scaled = nodes.new("ShaderNodeMath")
    fine_scaled.operation = "MULTIPLY"
    fine_scaled.inputs[1].default_value = 0.28
    links.new(fine.outputs["Fac"], fine_scaled.inputs[0])
    links.new(fine_scaled.outputs[0], mix_noise.inputs[2])

    # Latitude weighting: z = sin(lat); lat = asin(z)
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(coord.outputs["Object"], sep.inputs["Vector"])
    lat = nodes.new("ShaderNodeMath")
    lat.operation = "ARCSINE"
    links.new(sep.outputs["Z"], lat.inputs[0])
    # cos(lat * 7.2): +1 at 0 and ~50 deg, -1 at ~25 deg and ~75 deg
    lat_scaled = nodes.new("ShaderNodeMath")
    lat_scaled.operation = "MULTIPLY"
    lat_scaled.inputs[1].default_value = 7.2
    links.new(lat.outputs[0], lat_scaled.inputs[0])
    band = nodes.new("ShaderNodeMath")
    band.operation = "COSINE"
    links.new(lat_scaled.outputs[0], band.inputs[0])
    band_w = nodes.new("ShaderNodeMath")
    band_w.operation = "MULTIPLY_ADD"
    band_w.inputs[1].default_value = 0.055
    band_w.inputs[2].default_value = 0.0
    links.new(band.outputs[0], band_w.inputs[0])

    shaped = nodes.new("ShaderNodeMath")
    shaped.operation = "ADD"
    links.new(mix_noise.outputs[0], shaped.inputs[0])
    links.new(band_w.outputs[0], shaped.inputs[1])

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "EASE"
    ramp.color_ramp.elements[0].position = 0.47
    ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    links.new(shaped.outputs[0], ramp.inputs["Fac"])

    emit = nodes.new("ShaderNodeEmission")
    links.new(ramp.outputs["Color"], emit.inputs["Color"])
    out = nodes.new("ShaderNodeOutputMaterial")
    links.new(emit.outputs["Emission"], out.inputs["Surface"])

    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    nt.nodes.active = tex
    obj.data.materials.append(mat)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 1

    image = bpy.data.images.new("clouds", width=W, height=H, alpha=False, float_buffer=False)
    image.colorspace_settings.name = "Non-Color"

    obj = build_sphere()
    build_material(obj, image)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)

    bpy.ops.object.bake(type="EMIT", margin=4, use_clear=True)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    image.file_format = "JPEG"
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 82
    scene.render.image_settings.color_mode = "BW"
    image.save_render(str(OUT), scene=scene)
    print(f"[bake_cloud_layer] wrote {OUT} ({OUT.stat().st_size // 1024} KB)")


main()
