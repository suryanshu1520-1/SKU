# Object: Unified Earth-Systems 3D Globe

- **Universe:** `live`
- **Status:** `verified 2026-12-16`
- **Source of Truth:** [`src/types/earthSystems.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/types/earthSystems.ts), [`src/data/earth-systems/index.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/data/earth-systems/index.ts)
- **Manual:** [`docs/earth-systems-globe.md`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/docs/earth-systems-globe.md)

## Entities & Invariants

1. **Manifests (`phase0`–`phase4`):** Every `SpatialFeature` and `HistoricalAnchor` must include a 4-step `CausalChainStep` and `persistence` (`permanent_geometry` | `dynamic_state`). All `causal_edges` (`source` → `relation` → `target`) must resolve within the aggregated registry.
2. **Coordinate Alignment:** `geoMath.ts` (`latLonToVector3` / `vector3ToLatLon`) shares the Blender-to-Three.js Y-up unit-sphere contract with `scripts/globe/build_blender_globe.py`.
3. **E2E Contracts:** `EarthSystemsGlobe.tsx` exposes `window.__TARK_GLOBE_DEBUG__` and `data-testid` hooks verified by `scripts/globe/verify-globe-e2e.ts`.
4. **Explainer Models (`TASK_087`):** `explain_circulation.glb`, `explain_subduction_japan.glb`, and `explain_monsoon_india.glb` (built by `scripts/globe/blender/build_explainers.py` and verified by `scripts/globe/verify-explainers.ts`) render inside `ConceptPanel.tsx` via `ExplainerModel.tsx` with `0→1` tube UVs and no external textures/cameras/lights.
5. **Knowledge Base & Country Atlas:** `knowledge-base.json` (42 fact-checked glossary entries) and `country-atlas.ts` power `ConceptPanel.tsx`, `CountryAtlasPanel.tsx`, and `GlobeSearch.tsx`, covered by `globe-knowledge.test.ts`, `globe-country-atlas.test.ts`, and `globe-map.test.ts`.
