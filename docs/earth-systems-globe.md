# Unified Earth-Systems 3D Globe (`tark-earth-systems`)

Interactive 3D & 2D geography, history, and geopolitics learning engine pairing a causal-chain Earth-systems curriculum (`LOD 0–3`), a fact-checked 42-entry glossary/knowledge base, a Country Atlas, and a Blender 5.3 procedural `.glb` asset factory inside a local-first React Three Fiber runtime.

- **Routes:** `/globe`, `/earth-systems` (deep-link params `?feature=<id>` and `?country=<iso3>`)
- **Primary Entry:** [`src/components/EarthSystemsGlobe.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/EarthSystemsGlobe.tsx)

---

## 1. Layered Architecture

1. **Deterministic Geospatial Data Layer (`scripts/globe/` → `public/assets/globe/`)**
   - [`scripts/globe/fetch-geodata.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/fetch-geodata.py) → `globe_geodata.json` (relief, coastlines, Natural Earth rivers, PB2002 tectonic boundaries, volcanoes, orographic transects).
   - [`scripts/globe/build_biomes.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_biomes.py) → `biomes.json` + `biomes.png` (16-class biome classification overlay including Dry scrub and thorn forest and Monsoon forest via `--resplit`).
   - [`scripts/globe/build_atlas.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_atlas.py) → `atlas.json` (Natural Earth 10m landforms and elevation peaks via `--landforms`).
   - [`scripts/globe/build_rivers.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_rivers.py) → `rivers.json` (global river vector network).
   - [`scripts/globe/build_soil.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_soil.py) → `public/assets/globe/soil/` (`texture_d0..d5.png`, `classes.png`, `chem.png`, `soil.json` from ISRIC SoilGrids 2.0: 6 depths to 2 m, 12 USDA classes, 30 WRB groups, organic carbon, pH).
   - [`scripts/globe/build_history.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_history.py) → `public/assets/globe/history/` (51 `.bin` tiles + `entities.json` from Seshat Cliopatria, 0.25° grid, 3400 BCE–2024 CE).
   - `plates.json` — PB2002 plate boundary rings (`PA`, `OK`, `PS`, `AM`, etc.) for interactive plate overlays and Blender cutaway alignment.
   - Raw and intermediate downloads under `scripts/globe/raw/`, `scripts/globe/processed/`, and `*.blend1` backups are gitignored; compiled `public/assets/globe/*` and `public/assets/draco/*` assets are committed for local-first serving.
2. **Epistemic Causal Graph, Knowledge Base & Country Atlas (`src/types/earthSystems.ts`, `src/data/earth-systems/`)**
   - Enforces the 4-step causal chain format (`primary_planetary_driver` → `regional_mechanism` → `local_derivative_feature` → `consequence`) and explicit persistence separation (`permanent_geometry` vs. `dynamic_state`).
   - Curriculum modules: `phase0-physics.json` through `phase4-south-asia-dossiers.json` (aggregated in [`src/data/earth-systems/index.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/data/earth-systems/index.ts)).
   - Fact-checked Knowledge Base: [`scripts/globe/build_knowledge_base.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_knowledge_base.py) → `src/data/earth-systems/knowledge-base.json` (42 curated glossary entries covering climate exceptions, modes like IOD/MJO/NAO/PDO/AMO, plates, groupings/blocs, and crop chains; documented in [`docs/globe/KNOWLEDGE_BASE_NOTES.md`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/docs/globe/KNOWLEDGE_BASE_NOTES.md)).
   - Country Atlas: [`src/data/earth-systems/country-atlas.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/data/earth-systems/country-atlas.ts) powering [`src/components/globe/CountryAtlasPanel.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/globe/CountryAtlasPanel.tsx) (land/climate, crops, mines/energy, trade flows, regional/India links, and exam hooks).
3. **Cross-Subject Reasoning Engine & Flagship Lessons (`src/components/globe/reasoningEngine.ts`, `src/data/earth-systems/lessons/`)**
   - `TypedCausalEdge` & Evidence Gate: Every non-physical edge (`history`, `polity`, `economy`) cites `SOURCES` (`src/data/earth-systems/sources.ts`) and astronomical `valid_from` years, enforced by `validate-manifests.ts` & `audit-curriculum-rubric.ts`.
   - Flagship Multi-Discipline Lessons (`LessonReasoningDrawer.tsx`): **The Ganga at Farakka** (8 scenes; the flat chart is the treaty’s own Annexure II schedule, fifteen 10-day periods 1 Jan–31 May from 1949–88 averages, shown only after the student commits a prediction; treaty lapsed 12 Dec 2026; `shade-months` / `remove-node` / `allocate` predictions; 150-word Mains recall) and **The Kaveri (Cauvery) Basin** (6 scenes contrasting Art. 262 / ISWDA tribunals with Union treaty-making). The drawer has two tabs (Story, Break it); the earlier “Syllabus & Fog” tab was removed because its exam-incidence labels were hard-coded, not sourced. Facts were checked against primary text on 17 Dec 2026; corrections are listed in `docs/globe/KNOWLEDGE_BASE_NOTES.md`.
   - **Break the Earth (`breakTheEarth`):** Deterministic dependency walk distinguishing `necessary` failures vs. `contributing` weakening with the Boos & Kuang (2010) vs plateau-heating disagreement shown as a note (it never changed the walk), explicitly labelled non-forecast reasoning practice.
   - **Time Ladder, Ice Age `-120 m`, Evidence-Shaded History & 4-Strata Core Sample:** 5-stop unified time axis (`Deep Time`, `Ice Age -120 m` LGM bridges, `History 268 BCE–1947`, `Modern 1950–2026`, `This Month`), Ashoka epigraphic soft reach vs. fixed treaty polylines (`historicalEvidence.ts`), 4-strata vertical Core Sample inside `PlaceReaderPanel.tsx` (`coreSampleIndia.ts`), rule-of-thumb Köppen–Geiger estimate (labelled “estimated” in the reader) + NCERT `-3 °C` exam tooltip (`globeClimate.ts`), coastal land-polygon clamping (`globeAtlas.ts`), climatological monthly wind streamlines (`windField.ts`), all 16+1 blocs (`globeBlocs.ts`), and `verifiedAtlasCatalog.ts` (26 crops, 52 plates, 12 Ring-of-Fire segments, 6 hazards, 60 core landforms, Indian degree channels & SoI border/coastline stats). Licence audit in [`docs/globe/DATA_SOURCES.md`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/docs/globe/DATA_SOURCES.md).
4. **Blender 5.3 Factory → React Three Fiber Runtime**
   - [`scripts/globe/build_blender_globe.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_blender_globe.py) → `earth_relief.glb` (with `exaggerated_relief` morph target) + `earth_layers.glb` (`16` layer nodes).
   - [`scripts/globe/blender/build_explainers.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/blender/build_explainers.py) (`TASK_087`) → [`scripts/globe/blender/earth_explainers.blend`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/blender/earth_explainers.blend) + three Draco-compressed teaching cutaway GLBs rendered inside [`src/components/globe/ExplainerModel.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/globe/ExplainerModel.tsx):
     - `public/assets/globe/explain_circulation.glb` — 20° E pole-to-pole atmospheric cells (Hadley/Ferrel/Polar, Coriolis surface winds, `45x` tropopause exaggeration).
     - `public/assets/globe/explain_subduction_japan.glb` — 38.3° N Japan Trench cross-section (`Slab_Pacific`, `Plate_Okhotsk`, `Mantle_Wedge`, `Trench`, `Arc_Volcanoes`, `40x` surface relief exaggeration).
     - `public/assets/globe/explain_monsoon_india.glb` — Dual-state (`Monsoon_July`, `Monsoon_January`) Indian subcontinent block (`Ghats_Ridge`, `Tibet_Plateau`, `Flow_SW`, `Flow_NE`, `Rain_Windward`, `Shadow_Deccan`, `15x` relief exaggeration).
   - [`src/components/globe/EarthGlobeCanvas.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/globe/EarthGlobeCanvas.tsx) loads `.glb` assets via local Draco WASM (`public/assets/draco/`), aligns coordinates via [`src/components/globe/geoMath.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/globe/geoMath.ts), and provides a WebGL fallback UI.

---

## 2. Interactive Surfaces, Lenses & Controls

| Surface / Control | Component(s) | Mechanics |
|---|---|---|
| 7 Coupled Layers Dock | `GlobeControlDock.tsx`, `MapLayersMenu.tsx` | Relief `Z_Exaggeration` (`1x–25x`), Tectonics & Volcanoes, Month `1–12` ITCZ/Monsoon, ENSO (`Neutral`/`El Niño`/`La Niña`), Orographic triggers, River upstream traces, and 32 Historical/Pass/Strait pins |
| Map Lenses, Blocs & 2D Projections | `MapToolsPanel.tsx`, `globeLenses.ts`, `globeFlat.ts`, `globePolitical.ts`, `globeBlocs.ts`, `globeMeasure.ts`, `EarthGlobeCanvas.tsx` | Lens switcher (`Everything`, `Rain`, `Biomes`, `Political`), bloc member highlighting, 3D globe ↔ 2D map projection toggle, day/night terminator, great-circle distance ruler, and 60 fps label culling / batched transforms |
| Glossary, Inline Concepts & 3D Cutaways | `ConceptPanel.tsx`, `ExplainerModel.tsx`, `globeConcepts.ts`, `conceptLinks.tsx`, `conceptSources.ts` | Cross-linked concept entries with live layer switching, inline cited links (AMS, NCERT Class XI, NOAA, USGS, USDA, IUSS WRB), and embedded R3F cutaway models with animated flow-tube UVs and anchor labels |
| Soil Layers & 2 m Profile | `SoilProfilePanel.tsx`, `SoilLegend.tsx`, `globeSoil.ts`, `globeRaster.ts` | ISRIC SoilGrids 2.0 6-depth 2 m texture profiles, 12 USDA classes / 30 WRB groups, organic carbon, pH, off-thread raster decode, and single-pixel lookup |
| Place History Timeline | `PlaceTimeline.tsx`, `globeHistory.ts`, `historicalEvidence.ts` | Seshat Cliopatria 3400 BCE–2024 CE tiled place timelines (RELATION rows stripped, Wikipedia/Wikidata links) merged with nearby curated archaeological/treaty sites |
| Country Atlas, Dossiers & Search | `CountryAtlasPanel.tsx`, `CountryMenu.tsx`, `CausalDossierPanel.tsx`, `PlaceReaderPanel.tsx`, `GlobeSearch.tsx` | Instant search across features/countries/concepts, place-bound map pin highlights, trade arcs, 4-step causal chain drawers, and Soil/History place depth tabs |
| Orographic Profile & Curriculum | `OrographicCrossSection.tsx`, `CurriculumBrowserModal.tsx` | Interactive SVG elevation transect and full Phase 0–4 manifest browser |

---

## 3. SEO & Dev-Mode Routing

- [`src/lib/seo.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/lib/seo.ts), [`server-lib/seo/sitemap.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/server-lib/seo/sitemap.ts), [`server-lib/seo/bot-renderer.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/server-lib/seo/bot-renderer.ts), and [`server-lib/seo/routes.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/server-lib/seo/routes.ts) serve crawler metadata for `/globe` and `/earth-systems` in production (`NODE_ENV === 'production'` or `?seo=true`), while calling `next()` for non-bot human requests in development so Vite dev middleware handles `/src/main.tsx` cleanly.
- [`vercel.json`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/vercel.json) routes `/globe*` and `/earth-systems*` and preserves static serving for `.glb`, `.gltf`, `.wasm`, and `.bin` assets.

---

## 4. Verification Commands

```bash
npm run validate:globe-manifests   # Schema, registry, and edge integrity across 5 modules
npm run audit:globe-rubric         # 4-step causal chain & permanent/dynamic rubric audit
npm run verify:globe-glb           # Base relief & layer .glb verification
npx tsx scripts/globe/verify-explainers.ts  # Explainer .glb size, tris, nodes, UVs, and previews
npx tsx --test scripts/globe/globe-unit.test.ts scripts/globe/globe-atlas.test.ts scripts/globe/globe-country-atlas.test.ts scripts/globe/globe-knowledge.test.ts scripts/globe/globe-map.test.ts scripts/globe/globe-reasoning.test.ts scripts/globe/globe-place-depth.test.ts
npm run test:globe-e2e             # Playwright WebGL E2E across controls and routes
```
