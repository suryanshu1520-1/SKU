# Unified Earth-Systems 3D Globe (`tark-earth-systems`)

Interactive 3D geography, history, and geopolitics learning engine pairing a causal-chain Earth-systems curriculum (`LOD 0–3`) with a Blender 5.3 procedural `.glb` asset factory and a local-first React Three Fiber runtime.

- **Routes:** `/globe`, `/earth-systems` (deep-link params `?feature=<id>` and `?country=<iso3>`)
- **Primary Entry:** [`src/components/EarthSystemsGlobe.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/EarthSystemsGlobe.tsx)

---

## 1. Three-Layer Architecture

1. **Deterministic Geospatial Data Layer (`scripts/globe/fetch-geodata.py` → `public/assets/globe/globe_geodata.json`)**
   - Pre-processes topography/bathymetry relief, Natural Earth coastlines and river hierarchies, PB2002 tectonic plate boundaries, volcano coordinates, and mountain orographic transects (`Himalayas`, `Western Ghats`, `Andes`, `Cascades`).
   - Raw and intermediate downloads under `scripts/globe/raw/` and `scripts/globe/processed/` are gitignored; compiled `public/assets/globe/*` and `public/assets/draco/*` assets are committed for local-first serving.
2. **Epistemic Causal Graph (`src/types/earthSystems.ts`, `src/data/earth-systems/`)**
   - Enforces the 4-step causal chain format (`primary_planetary_driver` → `regional_mechanism` → `local_derivative_feature` → `consequence`) and explicit persistence separation (`permanent_geometry` vs. `dynamic_state`).
   - Modules:
     - `phase0-physics.json` — Planetary Physics Engine (atmospheric cells, Coriolis, boundary currents, ENSO/IOD/NAO, tectonics, terrain-climate interfaces, hydrology)
     - `phase1-oceans.json` — Five Oceans (Pacific, Atlantic, Indian, Southern/ACC, Arctic) & maritime chokepoints
     - `phase2-asia-relief.json` — Asia & Indian Subcontinent tectonic backbone, rain shadows & passes (+ global reference barriers)
     - `phase3-asia-basins.json` — Transboundary river basins & Strahler tributary hierarchies
     - `phase4-south-asia-dossiers.json` — 10 neighboring sovereign dossiers (`IND`, `PAK`, `NPL`, `BTN`, `BGD`, `LKA`, `CHN`, `MMR`, `AFG`, `MDV`)
3. **Blender 5.3 Factory → React Three Fiber Runtime**
   - [`scripts/globe/build_blender_globe.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_blender_globe.py) authors [`scripts/globe/blender/earth_systems.blend`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/blender/earth_systems.blend) and exports Draco-compressed [`public/assets/globe/earth_relief.glb`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/public/assets/globe/earth_relief.glb) (with `exaggerated_relief` morph target) and [`public/assets/globe/earth_layers.glb`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/public/assets/globe/earth_layers.glb) (`16` layer nodes).
   - [`src/components/globe/EarthGlobeCanvas.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/globe/EarthGlobeCanvas.tsx) loads both `.glb` files via local Draco WASM (`public/assets/draco/`), aligns coordinates with [`src/components/globe/geoMath.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/globe/geoMath.ts), and provides a WebGL error boundary fallback to curriculum/dossier mode.

---

## 2. Seven Interactive Layers & Controls

| # | Layer / Control | Component | Mechanics |
|---|---|---|---|
| 1 | Relief & Bathymetry (`Z_Exaggeration`) | `GlobeControlDock.tsx` + `EarthGlobeCanvas.tsx` | `1x–25x` slider drives `exaggerated_relief` morph influence |
| 2 | Tectonic Plates & Ring of Fire | `GlobeControlDock.tsx` + `EarthGlobeCanvas.tsx` | Toggleable PB2002 boundary segments & volcano markers |
| 3 | Coriolis, ITCZ & Wind Belts | `GlobeControlDock.tsx` + `geoMath.ts` | `Month (1–12)` slider shifts ITCZ latitude and reverses SW/NE Asian monsoon vectors |
| 4 | Ocean Currents & ENSO | `GlobeControlDock.tsx` + `EarthGlobeCanvas.tsx` | `Neutral` / `El Niño` / `La Niña` selector updates Pacific warm-pool & Walker state |
| 5 | Orographic Lift & Rain Shadows | `OrographicCrossSection.tsx` | Interactive SVG elevation transect & barrier switcher |
| 6 | Rivers, Tributaries & Basins | `GlobeControlDock.tsx` + `EarthGlobeCanvas.tsx` | Mouth-to-headwaters upstream trace (`Indus`, `Ganga-GBM`, `Yangtze`, `Mekong`, `Nile`, `Amazon`) |
| 7 | Passes, Straits & Historical Anchors | `CausalDossierPanel.tsx` + `CurriculumBrowserModal.tsx` | Searchable pin list, camera fly-to, causal subgraph illumination, and country dossiers |

---

## 3. SEO & Dev-Mode Routing

- [`src/lib/seo.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/lib/seo.ts), [`server-lib/seo/sitemap.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/server-lib/seo/sitemap.ts), [`server-lib/seo/bot-renderer.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/server-lib/seo/bot-renderer.ts), and [`server-lib/seo/routes.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/server-lib/seo/routes.ts) serve crawler metadata for `/globe` and `/earth-systems` in production (`NODE_ENV === 'production'` or `?seo=true`), while calling `next()` for non-bot human requests in development so Vite dev middleware handles `/src/main.tsx` cleanly.
- [`vercel.json`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/vercel.json) routes `/globe*` and `/earth-systems*` and preserves static serving for `.glb`, `.gltf`, `.wasm`, and `.bin` assets.

---

## 4. Verification Commands

```bash
npm run validate:globe-manifests   # Schema, registry, and edge integrity across 5 modules
npm run audit:globe-rubric         # 4-step causal chain & permanent/dynamic rubric audit
npm run verify:globe-glb           # .glb payload budget, morph targets, and spherical alignment
npx tsx --test scripts/globe/globe-unit.test.ts  # Unit & regression suite
npm run test:globe-e2e             # Playwright WebGL E2E across all 7 controls and routes
```
