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
   - [`scripts/globe/build_worldbank_atlas.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_worldbank_atlas.py) → `src/data/earth-systems/worldbank-indicators.json` (World Bank API v2 `CC BY 4.0`, 36 countries: India, 7 South Asia neighbours, 11 ASEAN, sovereign G20).
   - [`scripts/globe/build_climate_climatology.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_climate_climatology.py) → `public/assets/globe/climate_stations.json` (NASA POWER US Govt PD/CC0 20-year monthly climatology across 72 stations).
   - [`scripts/globe/build_gplates_deep_time.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_gplates_deep_time.py) → `public/assets/globe/deep_time_plates.json` (GPlates Web Service `CC BY 4.0` Müller et al. 2022 simplified coastline rings at `[200, 140, 100, 66, 50, 20, 0]` Ma).
   - [`scripts/globe/build_modern_series.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_modern_series.py) → `public/assets/globe/modern_series.json` (NOAA CPC Niño 3.4, NOAA GML CO₂, NASA GISS GISTEMP v4, 1950–2025).
   - [`scripts/globe/build_ocean_wind_manifest.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_ocean_wind_manifest.py) → `public/assets/globe/ocean_wind_climatology.json` (NOAA PSL NCEP/NCAR 250 hPa monthly LTM winds + ERA5 / Copernicus Marine attribution manifests).
   - [`scripts/globe/audit_pyq_globe_tags.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/audit_pyq_globe_tags.py) → `src/data/earth-systems/pyq-globe-mappings.json` + [`docs/globe/PYQ_AUDIT_REPORT.md`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/docs/globe/PYQ_AUDIT_REPORT.md) (R5 PYQ verification audit).
   - [`scripts/globe/build_albedo_4k.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_albedo_4k.py) + [`scripts/globe/build_ground_tiles.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_ground_tiles.py) → `earth_albedo_4k.jpg` + `public/assets/globe/ground/` (`2,357` tiles, `37.09 MB`, NASA Blue Marble Next Generation via GIBS: 1 km global land, 0.5 km South Asia).
   - [`scripts/globe/build_borders_fine.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_borders_fine.py) → `public/assets/globe/borders_fine.json` (Natural Earth 1:10m India-edition fine borders).
   - [`scripts/globe/build_district_profiles.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_district_profiles.py) + [`scripts/globe/build_district_names.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_district_names.py) → `public/assets/globe/districts.json`, `district_names.json`, and `public/assets/globe/districts/` (`36` state/UT outline files, `1.51 MB`, `784` districts).
   - [`scripts/globe/build_country_economy.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_country_economy.py) → `public/assets/globe/countries.json` (CEPII BACI 2024 goods trade + World Bank WDI indicators).
   - `plates.json` — PB2002 plate boundary rings (`PA`, `OK`, `PS`, `AM`, etc.) for interactive plate overlays and Blender cutaway alignment.
   - Raw and intermediate downloads under `scripts/globe/raw/`, `scripts/globe/processed/`, and `*.blend1` backups are gitignored; compiled `public/assets/globe/*` and `public/assets/draco/*` assets are committed for local-first serving.
2. **Epistemic Causal Graph, Knowledge Base & Country Atlas (`src/types/earthSystems.ts`, `src/data/earth-systems/`)**
   - Enforces the 4-step causal chain format (`primary_planetary_driver` → `regional_mechanism` → `local_derivative_feature` → `consequence`) and explicit persistence separation (`permanent_geometry` vs. `dynamic_state`).
   - Curriculum modules: `phase0-physics.json` through `phase4-south-asia-dossiers.json` (aggregated in [`src/data/earth-systems/index.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/data/earth-systems/index.ts)).
   - Fact-checked Knowledge Base: [`scripts/globe/build_knowledge_base.py`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/scripts/globe/build_knowledge_base.py) → `src/data/earth-systems/knowledge-base.json` (42 curated glossary entries covering climate exceptions, modes like IOD/MJO/NAO/PDO/AMO, plates, groupings/blocs, and crop chains; documented in [`docs/globe/KNOWLEDGE_BASE_NOTES.md`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/docs/globe/KNOWLEDGE_BASE_NOTES.md)).
   - Country Atlas: [`src/data/earth-systems/country-atlas.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/data/earth-systems/country-atlas.ts) powering [`src/components/globe/CountryAtlasPanel.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/globe/CountryAtlasPanel.tsx) (land/climate, crops, mines/energy, trade flows, regional/India links, and exam hooks).
3. **Cross-Subject Reasoning Engine, 12 Lesson Families, Sparks, Masterclasses & Retention (`src/components/globe/reasoningEngine.ts`, `src/data/earth-systems/lessons/`)**
   - `TypedCausalEdge` & Evidence Gate: Every non-physical edge (`history`, `polity`, `economy`) cites `SOURCES` (modularized across `sources.ts`, `sourcesHistory.ts`, `sourcesLessons.ts`, `sourcesFeatures.ts`, `sourcesPhenomena.ts`) and astronomical `valid_from` years, enforced by `validate-manifests.ts` & `audit-curriculum-rubric.ts`. All 70 module `causal_edges` across `phase0`–`phase4` have matching `typed_causal_edges` (74 module typed edges total) with explicit `necessary` / `contributing` strengths.
   - **12 Lesson Families & 13 Flagships (`src/data/earth-systems/lessons/`):** Covers all 12 curriculum families (`shared_water`: `farakka.ts`, `cauvery.ts`; `air_and_season`: `delhiAir.ts`; `chokepoints`: `hormuz.ts`; `empires`: `ashokaEdicts.ts`; `lines_on_map`: `radcliffe1947.ts`; `hazards`: `odishaCyclones.ts`; `industry`: `jamshedpurSteel.ts`; `food_and_farm`: `punjabRiceTrap.ts`; `people_moving`: `partitionMigration.ts`; `changing_climate`: `sundarbansSlr.ts`; `federal_map`: `statesReorganisation.ts`; `ports_and_power`: `indianOceanPorts.ts`), paired with `predictionAnswers.ts`, `lessonAuthoring.ts`, **12 Sparks** (`sparks.ts`, 3-scene micro-lessons), **12 Masterclasses** (`masterclasses.ts`, Day 1/3/7 recall scaffolds), **40 Follow-on Topics** (`followOns.ts`), and **7 Lens Prompts** (`lensPrompts.ts`) including symmetric `draw-line` evaluation and `PredictionAutopsyEntry` logging in `MasteryLedger`.
   - **Break the Earth (`breakTheEarth` & `breakEarthScenarios.ts`):** Deterministic dependency walk distinguishing `necessary` failures vs. `contributing` weakening across 7 curated `MAIN_GLOBE_BREAK_SCENARIOS`, with the Boos & Kuang (2010) vs plateau-heating disagreement shown as a note, explicitly labelled non-forecast reasoning practice.
   - **Time Ladder, Deep Time, Modern Series, 7 Evidence-Shaded Eras & 10 Core Samples:** 5-stop unified time axis (`Deep Time` via `timeLadderSeries.ts` / `deep_time_plates.json`, `Ice Age -120 m` LGM bridges, `History` across 7 chronological eras `-267` Mauryan, `1025` Chola, `1325` Delhi Sultanate, `1605` Mughal, `1858` Colonial Presidencies, `1947` Partition, `1996` Farakka in `historicalEvidence.ts` + `HISTORY_YEAR_STOPS` in `reasoningHelpers.ts`, `Modern 1950–2025` via `modern_series.json`, and `This Month` via `ocean_wind_climatology.json`), plus 10 regional 4-strata `INDIA_CORE_SAMPLES` (`coreSampleIndia.ts`) with `governance_tags` and `economy_tags`.
   - **Section 3 Feature Enrichments & Section 4 Retention Hooks:** `placeReaderEnrichment.ts` (`climate_stations.json` + `getPlaceDepthSummary`), `timelineEvents.ts` (>=45 dated events), `soilEnrichment.ts` (12 USDA + 30 WRB + 8 NCERT), `biomeEnrichment.ts` (16 classes), `riverEnrichment.ts` (14 Indian + global basins), `blocTimelines.ts` (17 groupings), `countryIndicators.ts` (World Bank 36-country reader), `landformEnrichment.ts` (all 60 `CORE_60_LANDFORMS` + major peaks), `conceptMapLinks.ts` (`CONCEPT_TO_MAP_SPOTS`), plus `retentionState.ts`, `mysteryPlaceBank.ts` (36 station-linked puzzles), `rabbitHoleGraph.ts`, `onThisDayIndex.ts`, and `newsPlacePins.ts`.
   - **87 Earth Phenomena, 8 Depiction Tools, Extended Oscillations & PYQ Audit (`R5`/`R6`):** `phenomenaCatalogue.ts` + `phenomenaData.json` map all 87 phenomena from `PHENOMENA_CATALOGUE.md` across 8 engines in `depictionTools.ts` (`living_flow`, `sail_it_yourself`, `phase_dial`, `air_curtain`, `event_replay`, `heat_and_pulse`, `tipping_board`, `orbit_sandbox`), paired with MJO/Modoki/SAM/QBO in `oscillations.ts` and `pyqMappings.ts` (`pyq-globe-mappings.json`, 147 audited mappings enforcing strict `official_verified` vs `coaching_compiled_unverified` vs `unverified_needs_human_review` separation). Licence audit in [`docs/globe/DATA_SOURCES.md`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/docs/globe/DATA_SOURCES.md).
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
| Topic strip and "More on ..." sheet (see `docs/globe/GLOBE_NAVIGATION.md`) | `TopicStrip.tsx`, `MoreSheet.tsx`, `ViewCluster.tsx`, `ReadingDrawer.tsx`, `globeTopics.ts`, `globeView.ts`, `globeUi.tsx` | Unified 7-topic navigation (`Land`, `Climate`, `Oceans`, `Rivers`, `Soil`, `People`, `History`), single `setView` state setter, quiet defaults, first-visit/return `GuessFirst.tsx` & `ExceptionPuzzle.tsx`, and `MeasureReadout.tsx` |
| Districts, Ground Tiles & Country Trade | `DistrictOutline.tsx`, `DistrictProfile.tsx`, `districts.ts`, `globeTiles.tsx`, `countryEconomy.ts`, `cropPins.ts` | 784-district outlines/profiles (NFHS-5, CGWB 2025, MGNREGA, PLFS/ASUSE, ODOP, VIIRS), progressive GIBS Blue Marble ground tiles, fine Natural Earth borders, and CEPII BACI 2024 bilateral trade lines (`docs/globe/GLOBE_DATA_POTENTIAL.md`) |
| Map Lenses, Blocs & 2D Projections | `MapToolsSheet.tsx`, `globeLenses.ts`, `globeFlat.ts`, `globePolitical.ts`, `globeBlocs.ts`, `globeMeasure.ts`, `EarthGlobeCanvas.tsx` | Seven topics, outline map, bloc member highlighting, 3D globe ↔ 2D map projection toggle, day/night terminator, great-circle distance ruler, and 60 fps label culling / batched transforms |
| Glossary, Inline Concepts & 3D Cutaways | `ConceptPanel.tsx`, `ExplainerModel.tsx`, `globeConcepts.ts`, `conceptLinks.tsx`, `conceptSources.ts` | Cross-linked concept entries with live layer switching, inline cited links (AMS, NCERT Class XI, NOAA, USGS, USDA, IUSS WRB), and embedded R3F cutaway models with animated flow-tube UVs and anchor labels |
| Soil Layers & 2 m Profile | `SoilProfilePanel.tsx`, `SoilLegend.tsx`, `globeSoil.ts`, `globeRaster.ts` | ISRIC SoilGrids 2.0 6-depth 2 m texture profiles, 12 USDA classes / 30 WRB groups, organic carbon, pH, off-thread raster decode, and single-pixel lookup |
| Place History Timeline | `PlaceTimeline.tsx`, `globeHistory.ts`, `historicalEvidence.ts` | Seshat Cliopatria 3400 BCE–2024 CE tiled place timelines (RELATION rows stripped, Wikipedia/Wikidata links) merged with nearby curated archaeological/treaty sites |
| Country Atlas, Dossiers & Search | `CountryAtlasPanel.tsx`, `CausalDossierPanel.tsx`, `PlaceReaderPanel.tsx`, `GlobeSearch.tsx` | Instant search across features/countries/concepts, place-bound map pin highlights, trade arcs, 4-step causal chain drawers, and Soil/History place depth tabs |
| Orographic Profile & Curriculum | `OrographicCrossSection.tsx`, `CurriculumBrowserModal.tsx` | Interactive SVG elevation transect and full Phase 0–4 manifest browser |

---

## 3. SEO & Dev-Mode Routing

- [`src/lib/seo.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/lib/seo.ts), [`server-lib/seo/sitemap.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/server-lib/seo/sitemap.ts), [`server-lib/seo/bot-renderer.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/server-lib/seo/bot-renderer.ts), and [`server-lib/seo/routes.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/server-lib/seo/routes.ts) serve crawler metadata for `/globe` and `/earth-systems` in production (`NODE_ENV === 'production'` or `?seo=true`), while calling `next()` for non-bot human requests in development so Vite dev middleware handles `/src/main.tsx` cleanly.
- [`vercel.json`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/vercel.json) routes `/globe*` and `/earth-systems*` and preserves static serving for `.glb`, `.gltf`, `.wasm`, and `.bin` assets.

---

## 4. Verification Commands

```bash
npm run validate:globe-manifests   # Passes 1-9: schemas, 70+ module typed edges, 12 families/sparks/masterclasses, 40 follow-ons, enrichments, 87 phenomena, R6 licences & R5 PYQs
npm run audit:globe-rubric         # 4-step causal chain & permanent/dynamic rubric audit
python scripts/globe/audit_pyq_globe_tags.py  # Reproducible UPSC PYQ audit -> pyq-globe-mappings.json & PYQ_AUDIT_REPORT.md
npm run verify:globe-glb           # Base relief & layer .glb verification
npx tsx scripts/globe/verify-explainers.ts  # Explainer .glb size, tris, nodes, UVs, and previews
npx tsx --test scripts/globe/globe-*.test.ts
npm run test:globe-e2e             # Playwright WebGL E2E across controls and routes
```
