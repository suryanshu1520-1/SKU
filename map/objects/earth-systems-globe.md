# Object: Unified Earth-Systems 3D Globe

- **Universe:** `live`
- **Status:** `verified 2026-12-17`
- **Source of Truth:** [`src/types/earthSystems.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/types/earthSystems.ts), [`src/data/earth-systems/index.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/data/earth-systems/index.ts)
- **Manual:** [`docs/earth-systems-globe.md`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/docs/earth-systems-globe.md)

## Entities & Invariants

1. **Manifests (`phase0`–`phase4`):** Every `SpatialFeature` and `HistoricalAnchor` must include a 4-step `CausalChainStep` and `persistence` (`permanent_geometry` | `dynamic_state`). All `causal_edges` (`source` → `relation` → `target`) must resolve within the aggregated registry.
2. **Coordinate Alignment:** `geoMath.ts` (`latLonToVector3` / `vector3ToLatLon`) shares the Blender-to-Three.js Y-up unit-sphere contract with `scripts/globe/build_blender_globe.py`.
3. **E2E Contracts:** `EarthSystemsGlobe.tsx` exposes `window.__TARK_GLOBE_DEBUG__` and `data-testid` hooks verified by `scripts/globe/verify-globe-e2e.ts`.
4. **Explainer Models (`TASK_087`):** `explain_circulation.glb`, `explain_subduction_japan.glb`, and `explain_monsoon_india.glb` (built by `scripts/globe/blender/build_explainers.py` and verified by `scripts/globe/verify-explainers.ts`) render inside `ConceptPanel.tsx` via `ExplainerModel.tsx` with `0→1` tube UVs and no external textures/cameras/lights.
5. **Knowledge Base & Country Atlas:** `knowledge-base.json` (42 fact-checked glossary entries) and `country-atlas.ts` power `ConceptPanel.tsx`, `CountryAtlasPanel.tsx`, and `GlobeSearch.tsx`, paired with `verifiedAtlasCatalog.ts` (26 crops, 52 PB2002 plates, 60 landforms, 12 Ring of Fire segments, 6 hazards, corridors & SoI borders), `rivers.json` (with Damodar/Sabarmati/Luni/Barak additions), `globe_geodata.json` (`OK-PS` Sagami convergent boundary fix), and `globeBlocs.ts` (17 groupings including EU, AU, Commonwealth, OPEC+, GCC, IPEF, I2U2).
6. **Reasoning Engine (`farakka.ts`, `cauvery.ts`, `reasoningEngine.ts`, `LessonReasoningDrawer.tsx`):** Enforces `TypedCausalEdge` citations (`sources.ts`) and astronomical dates on non-physical edges via `validate-manifests.ts`; deterministic `breakTheEarth`, two-tab lesson drawer (`Story`, `Break it`) with Annexure II 10-day Farakka schedule and Article 73 / Entries 10 & 14 / Article 253 vs Article 262 constitutional clarity; pre-commit predictions; Time Ladder popover (`Deep Time`, `Ice Age -120 m` LGM bridges, `History`, `Modern`, `This Month`); `historicalEvidence.ts` (Ashokan epigraphic soft reach on History/Modern stops only vs. 1947/1996 treaty lines); `coreSampleIndia.ts` folded 4-strata Core Sample (~4° proximity radius) + estimated Köppen badge in `PlaceReaderPanel.tsx`; and `windField.ts` monthly wind particles, verified by `globe-reasoning.test.ts` and `verify-globe-e2e.ts`.
