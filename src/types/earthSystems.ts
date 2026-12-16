export type EarthSystemLayer =
  | 'relief_bathymetry'
  | 'tectonics'
  | 'wind_belts'
  | 'ocean_currents'
  | 'orographic'
  | 'rivers_basins'
  | 'historical_chokepoints';

export type GeometryPersistence = 'permanent_geometry' | 'dynamic_state';

export type GeometryPrimitiveType =
  | 'relief_mesh'
  | 'tectonic_line'
  | 'volcano_point'
  | 'wind_field'
  | 'animated_spline'
  | 'orographic_section'
  | 'river_basin'
  | 'pin_anchor'
  | 'route_arc'
  | 'polygon_region';

export interface CausalChainStep {
  primary_planetary_driver: string;
  regional_mechanism: string;
  local_derivative_feature: string;
  consequence: string; // Economic / Ecological / Historical Consequence
}

export interface SpatialFeature {
  id: string; // e.g. "feat_somali_current"
  name: string;
  layer: EarthSystemLayer;
  persistence: GeometryPersistence;
  geometry_type: GeometryPrimitiveType;
  /** Seasonal/oscillation states keyed by condition token */
  dynamic_states?: Record<string, string>;
  /** Permanent physical specs (elev_m, strahler_order, temp_class, boundary_type, pass_elev_m) */
  physical_metrics?: {
    elevation_m?: number;
    depth_m?: number;
    thermal_class?: 'warm' | 'cold' | 'deep' | 'neutral';
    strahler_order?: number;
    boundary_type?: 'convergent' | 'divergent' | 'transform' | 'collision';
    basin_id?: string;
    parent_river_id?: string;
  };
  /** Ordered [lat, lon] pairs (required non-empty for phase >= 1; optional/[] for phase === 0 planetary laws) */
  anchor_coords: [number, number][];
  /** ISO-3166-1 alpha-3 codes (e.g. ["IND", "PAK"]) */
  linked_countries: string[];
  /** Explicit 4-step causal chain */
  causal_chain: CausalChainStep;
  /** Concise physical mechanism summary (zero filler) */
  mechanism_notes: string;
}

export interface CausalEdge {
  source: string; // Must resolve to a SpatialFeature.id or HistoricalAnchor.id in the combined registry
  relation: string; // e.g. "thermal_low_draws", "upwelling_chills", "orogeny_blocks"
  target: string; // Must resolve to a SpatialFeature.id or HistoricalAnchor.id in the combined registry
  condition?: string; // e.g. "month in [6,7,8,9]", "enso == el_nino", "permanent"
}

export interface HistoricalAnchor {
  id: string; // e.g. "hist_hippalus_monsoon_trade"
  coords: [number, number]; // [lat, lon]
  route_coords?: [number, number][]; // Optional historical route arc waypoints
  title: string;
  era_or_date: string;
  anchor_type: 'strait' | 'mountain_pass' | 'maritime_lane' | 'civilization_node';
  terrain_link: string;
  linked_countries: string[];
  linked_feature_ids: string[];
  causal_chain: CausalChainStep;
}

export interface CountryCausalDossier {
  iso3: string; // e.g. "IND"
  name: string;
  macro_realm: string;
  centroid: [number, number]; // [lat, lon]
  macro_inputs: {
    ocean_currents: string[];
    wind_belts: string[];
    pressure_cells: string[];
    tectonic_plates: string[];
  };
  internal_relief_drainage: {
    ranges: string[];
    passes: string[];
    rivers_tributaries: string[];
    plains_deserts_islands: string[];
  };
  localized_micro_phenomena: string[]; // Named regional winds, rain shadows, monsoons, seismic hazards
  economy_ecology_link: string;
  historical_memory_anchors: Array<{
    title: string;
    era_or_date: string;
    causal_chain: CausalChainStep;
    linked_anchor_id?: string;
  }>;
  linked_feature_ids: string[];
}

export interface CurriculumSection {
  id: string;
  title: string;
  persistence: GeometryPersistence;
  summary: string;
  causal_chains: Array<{
    title: string;
    chain: CausalChainStep;
    persistence: GeometryPersistence;
  }>;
}

export interface EarthSystemsManifestModule {
  module_id: string; // e.g. "PHASE0_PLANETARY_PHYSICS", "LOD0_INDIAN_OCEAN", "LOD1_ASIA_INDIAN_SUBCONTINENT"
  phase: 0 | 1 | 2 | 3 | 4;
  lod: 0 | 1 | 2 | 3;
  title: string;
  subtitle: string;
  sections: CurriculumSection[];
  features: SpatialFeature[];
  causal_edges: CausalEdge[];
  historical_anchors: HistoricalAnchor[];
  country_dossiers?: CountryCausalDossier[];
}

export interface TarkGlobeDebugState {
  ready: boolean;
  glbLoaded: boolean;
  meshCount: number;
  morphInfluence: number;
  activeMonth: number;
  ensoPhase: 'neutral' | 'el_nino' | 'la_nina';
  illuminatedFeatureIds: string[];
  cameraTargetLatLon: [number, number] | null;
  activeLayerVisibility: Record<EarthSystemLayer, boolean>;
  /** Globe or flat map (added with the map view; optional so older readers still match). */
  viewMode?: 'globe' | 'map';
  mapProjection?: 'equirect' | 'mercator' | 'equalArea';
  mapStyle?: 'physical' | 'political';
  /** ISO3 of the open country atlas dossier, if any. */
  atlasIso3?: string | null;
  /** River being read (rivers.json id), if any. */
  riverFocusId?: string | null;
  /** Biome colours showing on the land. */
  biomesOn?: boolean;
  /** Glossary entry open in the concept panel. */
  conceptId?: string | null;
}

declare global {
  interface Window {
    __TARK_GLOBE_DEBUG__?: TarkGlobeDebugState;
  }
}
