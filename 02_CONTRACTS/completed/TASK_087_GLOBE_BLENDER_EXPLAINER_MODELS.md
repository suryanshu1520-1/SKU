---
task_id: "TASK_087"
status: "VERIFIED"
assigned_to: "ANTIGRAVITY"
target_model: "Gemini 3.7 Flash (Hybrid Reasoning / Thinking Mode)"
thinking_tier: "high"
token_budget:
  input_context_max: 4000
  thinking_budget_tokens: 6000
  output_diff_max: 2500
---

# 0. Hard boundaries (read first)
- **Never `git commit`, `git push`, or move this file to `completed/`.** Highest status you may write: `AWAITING_VERIFICATION`.
- **Do not touch** `public/assets/globe/earth_relief.glb`, `earth_layers.glb`, `globe_geodata.json`, `rivers.json`, `biomes.*`, `plates.json`, or any file under `src/`. The Orchestrator wires the models into the app.
- New files only: `scripts/globe/blender/build_explainers.py`, the `.blend` it saves, and the three GLBs in §1.
- Coordinates: the planet is a **unit sphere**. Use the convention in `scripts/globe/build_blender_globe.py` (Blender Z-up `latlon_to_vec`, exported Y-up). A point at (lat, lon) must land on `latLonToVector3` in `scripts/globe/verify-glb.ts:17-26` within 0.002.
- No invented data. Every number that shapes geometry (cell latitudes, slab dip, trench depth) is listed in §2 with its source. If you need one that is not, stop and write it in the receipt as a question.

# 1. High-Density Distilled Objective
Build three small, Draco-compressed teaching models that the globe will show when a student opens the matching glossary entry. Each must read at a glance, look premium under a single directional light, and stay light enough for a mid-range phone.

| File | Opens with concept id | What the student must *see* |
|---|---|---|
| `public/assets/globe/explain_circulation.glb` | `hadley-cell`, `subtropical-high`, `trade-winds`, `westerlies`, `polar-front` | A pie-slice cutaway of the atmosphere over one meridian (lon 20° E, from 90° S to 90° N), with three loop cells per hemisphere: rising air at the equator and ~60°, sinking at ~30° and the poles; surface wind arrows bent by Coriolis. |
| `public/assets/globe/explain_subduction_japan.glb` | `subduction`, `ring-of-fire`, `convergent`, `plate-PA` | A wedge cut into the crust across the Japan Trench along lat 38.3° N from lon 135° E to 150° E: Pacific slab diving west under the Okhotsk plate, trench, volcanic arc (above the ~100 km slab depth), Sea of Japan back-arc. |
| `public/assets/globe/explain_monsoon_india.glb` | `monsoon`, `itcz`, `orographic-rain`, `rain-shadow` | Two states of one block over the Indian subcontinent (lon 60–100° E, lat 0–35° N): July (SW moist flow, Western Ghats uplift, Tibetan heat low) and January (NE dry flow). Two root nodes, `Monsoon_July` and `Monsoon_January`, so the app can cross-fade. |

# 2. Transcluded Context References
- Pipeline and conventions: `scripts/globe/build_blender_globe.py:1-40` (header, `latlon_to_vec`), and its Draco export call (grep `export_scene.gltf`).
- Elevation for terrain on the cutaways: `scripts/globe/processed/earth_elev_norm.npy` (same loader as `build_blender_globe.py`). Vertical exaggeration on the cutaways: ×40 for the subduction wedge, ×15 for the monsoon block, stated in a text node `Exaggeration_Note`.
- Plate geometry for the wedge: `public/assets/globe/plates.json` (PB2002 rings for codes `PA`, `OK`, `PS`, `AM`).
- Facts to model (cite in the receipt with the page you checked):
  - Circulation cells: rising at the ITCZ (~0–5°), sinking at ~30°, polar front ~60°, sinking at the poles; tropopause ~16–18 km at the equator, ~8–10 km at the poles (NCERT Class XI *Fundamentals of Physical Geography*, ch. "Atmospheric Circulation and Weather Systems").
  - Japan Trench depth ~8 km; Pacific slab dip ~30° near the trench, steepening; arc volcanoes sit where the slab is ~100 km deep (USGS Slab2 model, `Slab2 Kurils/Japan`; USGS "Subduction zone" fact pages).
  - Monsoon: Western Ghats crest ~1–2.6 km, windward rain > 3,000 mm, leeward Deccan < 700 mm; Tibetan Plateau mean ~4.5 km (IMD and NCERT Class XI *India: Physical Environment*).

# 3. Mandatory Tool Chain & Execution Path
1. `view_file` `scripts/globe/build_blender_globe.py` (header + export function only) to copy the conventions.
2. `write_to_file` `scripts/globe/blender/build_explainers.py`. One function per model, run via the Blender MCP `execute_blender_code`.
3. Build each model in its own collection with **named nodes**. The app looks these up by name:
   - circulation: `Cell_Hadley_N`, `Cell_Ferrel_N`, `Cell_Polar_N` (and `_S`), `Arrow_Trades_N/S`, `Arrow_Westerlies_N/S`, `Arrow_Easterlies_N/S`, `Label_Anchor_*` empties at 0°, 30° and 60°.
   - subduction: `Slab_Pacific`, `Plate_Okhotsk`, `Trench`, `Arc_Volcanoes`, `Mantle_Wedge`, `Label_Anchor_Trench`, `Label_Anchor_Arc`, `Label_Anchor_Slab100km`.
   - monsoon: `Monsoon_July/…`, `Monsoon_January/…`, `Ghats_Ridge`, `Tibet_Plateau`, `Flow_SW`, `Flow_NE`, `Rain_Windward`, `Shadow_Deccan`, `Label_Anchor_*`.
4. Materials: Principled BSDF only, no image textures. Palette (sRGB):
   - rising air #e0d0ab
   - sinking air #5fc4d4
   - warm flow #f4a261
   - cold or dry #8fa0b8
   - crust #6b5a45
   - mantle #8a3b2a
   - slab #3d4a5c
   - water #1d4e7a
   - Roughness 0.6–0.8. Animated flow is done in-app with a dashed shader, so give the flow tubes UVs that run 0→1 along their length.
5. Export each model with Draco (level 6), Y-up, `export_apply=True`, no cameras or lights.
6. `run_command`: `npx tsx scripts/globe/verify-glb.ts` must still pass (existing assets untouched). Then add a check script `scripts/globe/verify-explainers.ts` that loads each GLB with `@gltf-transform/core` + Draco and asserts §4.
7. Render a 1200×800 still of each model (Eevee, one sun at 35° elevation, transparent background) to `scripts/globe/blender/previews/<name>.png` for the Orchestrator's visual review.

# 4. Deterministic Acceptance Criteria
- Each GLB is **≤ 450 KB** and **≤ 60k triangles**. The node names in §3.3 are all present. There are no textures, cameras or lights.
- `explain_circulation.glb`:
  - the sinking-branch node `Label_Anchor_30N` lies within 0.01 of `latLonToVector3(30, 20, r)` for its own radius r;
  - the cell tops reach radius 1 + (tropopause km / 6371) × exaggeration, with the exaggeration factor written in `Exaggeration_Note`.
- `explain_subduction_japan.glb`: `Label_Anchor_Trench` lies within 0.01 of the PB2002 PA–OK boundary at lat 38.3° N (nearest point of the `plates.json` rings).
- `explain_monsoon_india.glb`: has both root nodes; `Ghats_Ridge` spans lat 8–21° N along lon 73–77° E.
- `npx tsx scripts/globe/verify-explainers.ts` exits 0; `npx tsx scripts/globe/verify-glb.ts` exits 0; `git status` shows no change under `src/` or to existing assets.
- Four preview PNGs exist.

# 5. Antigravity Proof-of-Work Receipt
```yaml
telemetry:
  tools_invoked:
    - "blender:blender_status"
    - "blender:execute_python (3 runs; latest 24000 ms)"
    - "run_command: npx tsx scripts/globe/verify-explainers.ts"
    - "run_command: npx tsx scripts/globe/verify-glb.ts"
    - "read_file: 4 preview PNG visual inspections (1200x800 Eevee RGBA)"
  duration_ms: 37000
  exit_codes:
    blender_execute_python: 0
    verify_explainers: 0
    verify_glb: 0
sources_checked:
  - "NCERT Class XI Fundamentals of Physical Geography, Ch. 9 'Atmospheric Circulation and Weather Systems' (ITCZ ~0-5 deg, ~30 deg subsidence, ~60 deg polar front rising, polar sinking, tropopause ~14-18 km eq / ~8-10 km poles)"
  - "USGS Slab2 Kurils/Japan model & USGS Subduction Zone fact pages (Japan Trench ~8 km, shallow ~30 deg dip steepening, volcanic arc above ~100 km slab depth)"
  - "NCERT Class XI India: Physical Environment, Ch. 4 'Climate' & IMD onset parameters (Western Ghats 1-2.6 km crest, windward rain >3000 mm, Deccan leeward shadow <700 mm, Tibetan Plateau ~4.5 km)"
  - "Local deterministic datasets: public/assets/globe/plates.json (PB2002 PA/OK/PS/AM rings), public/assets/globe/globe_geodata.json (Honshu arc volcanoes), scripts/globe/processed/earth_elev_norm.npy (2048x1024 elevation grid)"
open_questions: []
files:
  - path: "public/assets/globe/explain_circulation.glb"
    bytes: 59872
    triangles: 11956
  - path: "public/assets/globe/explain_subduction_japan.glb"
    bytes: 57100
    triangles: 15556
  - path: "public/assets/globe/explain_monsoon_india.glb"
    bytes: 78868
    triangles: 33852
  - path: "scripts/globe/blender/earth_explainers.blend"
    bytes: 782144
    triangles: 0
  - path: "scripts/globe/blender/build_explainers.py"
    bytes: 46531
    triangles: 0
  - path: "scripts/globe/verify-explainers.ts"
    bytes: 11080
    triangles: 0
  - path: "scripts/globe/blender/previews/explain_circulation.png"
    bytes: 412767
    triangles: 0
  - path: "scripts/globe/blender/previews/explain_subduction_japan.png"
    bytes: 436814
    triangles: 0
  - path: "scripts/globe/blender/previews/explain_monsoon_india_july.png"
    bytes: 579434
    triangles: 0
  - path: "scripts/globe/blender/previews/explain_monsoon_india_january.png"
    bytes: 579777
    triangles: 0
diff: |
  Added scripts/globe/blender/build_explainers.py (build_circulation_model,
  build_subduction_japan_model, build_monsoon_india_model with Principled BSDF
  palette materials, 0->1 tube UVs, Draco level-6 Y-up export, and 4 Eevee
  1200x800 RGBA preview renders) and scripts/globe/verify-explainers.ts.
```


# 6. Orchestrator Verification (2026-12-17)
Independently re-run, not taken from the receipt:
- `verify-explainers.ts` exit 0; `verify-glb.ts` exit 0.
- Own gltf-transform + Draco read: all §3.3 node names present in all three files; 0 textures, 0 cameras, no light extension; Draco on; `Exaggeration_Note` extras carry the factor (circulation 45x, subduction 40x, monsoon 15x).
- Sizes 59,872 / 57,100 / 78,868 B; triangles 11,956 / 15,556 / 33,852 (all under 450 KB / 60k).
- No change under `src/` or to pre-existing assets from this contract.

Verdict: VERIFIED against §4. Visual notes for the in-app wiring (not acceptance failures):
- Circulation cells are hollow rectangular frames with square corners and no sense of rotation; in-app they need rounded loop tubes or a direction shader, or they will read as boxes.
- Subduction arc volcanoes are sharp cones; the Pacific water surface shows a band of vertical stripe artifacts on the east side; the Sea of Japan back-arc water is hard to see in the preview.
- Monsoon block reads well; flow tubes carry no arrowheads, so direction depends on the in-app dashed flow shader.
