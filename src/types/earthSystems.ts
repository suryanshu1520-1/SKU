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

export type Discipline = 'physical' | 'history' | 'polity' | 'economy';
export type EdgeKind = 'causes' | 'enables' | 'constrains' | 'governs' | 'funds' | 'contests';
export type Strength = 'necessary' | 'contributing';
export type EvidenceKind = 'primary' | 'secondary' | 'textbook' | 'model';
export type EdgeConfidence = 'established' | 'textbook' | 'contested';

export type LicenceClass =
  | 'cc0'
  | 'cc_by'
  | 'public_domain'
  | 'odc_by'
  | 'india_ndsap'
  | 'statutory_public'
  | 'wwf_attributed'
  | 'cited_fact_only'
  | 'restricted_excluded';

export interface SourceRecord {
  id: string;
  title: string;
  url?: string;
  publisher: string;
  licence: string;
  licence_class?: LicenceClass;
  attribution_text?: string;
  retrieved_at: string;
  note?: string;
}

export interface Evidence {
  source_id: string;
  span?: string;
  kind: EvidenceKind;
}

export interface TypedCausalEdge extends CausalEdge {
  id: string;
  kind: EdgeKind;
  from_discipline: Discipline;
  to_discipline: Discipline;
  strength: Strength;
  /** Astronomical year (1 BCE = 0, 268 BCE = -267). Required on non-physical edges. */
  valid_from?: number;
  valid_to?: number;
  confidence: EdgeConfidence;
  evidence: Evidence[];
  contested_by?: string[];
  summary?: string;
}

export interface ReasoningNode {
  id: string;
  label: string;
  discipline: Discipline;
  lat?: number;
  lon?: number;
  feature_ref?: string;
  summary: string;
}

export type TimeStopKey = 'deep_time' | 'ice_age' | 'history' | 'modern' | 'this_month';
export type PromptKind = 'shade-months' | 'drop-pin' | 'draw-line' | 'remove-node' | 'allocate';

export interface ScenePrompt {
  kind: PromptKind;
  instruction: string;
  answer_ref: string;
  tolerance?: number;
  options?: Array<{ id: string; label: string }>;
  allocation_total?: number;
  allocation_unit?: string;
  line_hint?: {
    start_label?: string;
    end_label?: string;
    expected_points_min?: number;
  };
}

export interface Scene {
  id: string;
  title: string;
  narration: string;
  camera: { lat: number; lon: number; distance: number };
  time: {
    stop?: TimeStopKey;
    year?: number;
    month?: number;
    enso?: 'neutral' | 'el_nino' | 'la_nina';
    sea_level_m?: number;
  };
  layers: EarthSystemLayer[];
  highlight: string[];
  active_break_node?: string;
  prompt?: ScenePrompt;
  sources?: Evidence[];
}

/** One 10-day period of a treaty sharing schedule (e.g. Farakka Annexure II). */
export interface HydrographPoint {
  month: number;
  /** The period, e.g. '1–10 Jan'. */
  label: string;
  inbound_cusecs: number;
  india_share: number;
  bangladesh_share: number;
  /** Periods where the 35,000-cusec alternate guarantee applies, and to whom. */
  guaranteed_to?: 'india' | 'bangladesh';
}

/** A lesson family: one reusable question shape (see docs/globe/GLOBE_DEPTH_ROADMAP.md §2). */
export type LessonFamilyKey =
  | 'shared_water'
  | 'air_and_season'
  | 'chokepoints'
  | 'empires'
  | 'lines_on_map'
  | 'hazards'
  | 'industry'
  | 'food_and_farm'
  | 'people_moving'
  | 'changing_climate'
  | 'federal_map'
  | 'ports_and_power';

export interface MonthlySeries {
  /** What is measured, e.g. "Delhi, average AQI". */
  label: string;
  /** Twelve values, January first. */
  values: number[];
  /** A threshold line drawn across the chart, e.g. the "Very Poor" AQI band. */
  threshold?: { value: number; label: string };
  caption: string;
  source_id: string;
}

export interface LessonAuthoringMeta {
  version: number;
  author_role: 'curriculum' | 'tutor';
  evidence_checked_at: string;
  tags: string[];
}

export interface LessonMasterclassSpec {
  lesson_id: string;
  family: LessonFamilyKey;
  mains_prompt: LessonDefinition['mains_prompt'] & { model_structure?: string[] };
  recall_schedule_days: [1, 3, 7];
  recall_prompts: Array<{
    day: 1 | 3 | 7;
    question: string;
    key_points: string[];
    linked_node_id?: string;
  }>;
}

export interface LessonSparkDefinition {
  id: string;
  family: LessonFamilyKey;
  short_name: string;
  minutes: number;
  title: string;
  subtitle: string;
  region: string;
  hook_stat: string;
  format: 'spark';
  parent_lesson_id: string;
  scenes: Scene[];
  nodes?: ReasoningNode[];
  edges?: TypedCausalEdge[];
  mains_prompt?: LessonDefinition['mains_prompt'];
  authoring?: LessonAuthoringMeta;
}

export interface FollowOnTopicSpec {
  id: string;
  family: LessonFamilyKey;
  title: string;
  coords: [number, number];
  signature_interaction: string;
  key_dates: string;
  summary: string;
  source_ids: string[];
}

export interface TutorLessonTemplate {
  format: 'spark' | 'lesson' | 'masterclass';
  family: LessonFamilyKey;
  title: string;
  region: string;
  nodes: ReasoningNode[];
  edges: TypedCausalEdge[];
  scenes: Scene[];
  mains_prompt: LessonDefinition['mains_prompt'];
  authoring: LessonAuthoringMeta;
}

export type GlobeLensKey = 'land' | 'rain' | 'ocean' | 'rivers' | 'biomes' | 'history' | 'all';

export interface LensPromptSpec {
  id: string;
  lens_key: GlobeLensKey;
  title: string;
  prompt: ScenePrompt;
  camera: { lat: number; lon: number; distance: number };
  reveal_summary: string;
  source_ids: string[];
}

export type PyqVerificationStatus =
  | 'official_verified'
  | 'coaching_compiled_unverified'
  | 'unverified_needs_human_review';

export interface PyqGlobeMapping {
  canonical_id: string;
  year: number;
  paper: string;
  qnum?: number;
  topic_label: string;
  place_refs: Array<{ name: string; lat: number; lon: number; iso3?: string; feature_id?: string }>;
  phenomenon_ids: string[];
  concept_ids: string[];
  lesson_ids: string[];
  verification_status: PyqVerificationStatus;
  evidence_note: string;
}

export interface PredictionAutopsyEntry {
  id: string;
  timestampIso: string;
  lessonId?: string;
  sceneId?: string;
  lensKey?: string;
  promptKind: PromptKind;
  answerRef: string;
  correct: boolean;
  scorePct: number;
  misconceptionConceptId?: string;
  reviewDueIso?: string;
}

export interface PredictionAnswerEntry {
  months?: number[];
  pin?: [number, number];
  line?: [number, number][];
  lineToleranceDeg?: number;
  nodeId?: string;
  indiaShareRange?: [number, number];
  truthSummary: string;
  misconceptionConceptId: string;
  gapExplanation: string;
  /** Said when the prediction matches exactly (shade-months) or lands in range (drop-pin / draw-line). */
  matchNote?: string;
}

export interface LessonDefinition {
  id: string;
  /** Which family of lessons this belongs to, for the lesson library. */
  family: LessonFamilyKey;
  /** One or two words for the library list, e.g. "Farakka". */
  short_name: string;
  /** Rough time to work through every scene, in minutes. */
  minutes: number;
  title: string;
  subtitle: string;
  region: string;
  hook_stat: string;
  format?: 'spark' | 'lesson' | 'masterclass';
  parent_lesson_id?: string;
  authoring?: LessonAuthoringMeta;
  masterclass?: LessonMasterclassSpec;
  nodes: ReasoningNode[];
  edges: TypedCausalEdge[];
  scenes: Scene[];
  hydrograph?: HydrographPoint[];
  /** A sourced value for each month, revealed after a shade-months prediction. */
  monthly_series?: MonthlySeries;
  mains_prompt: {
    question: string;
    word_limit: number;
    key_points: string[];
  };
}

export type EvidencePrecision = 'approximate' | 'moderately_precise' | 'fixed_by_law';

export interface EvidenceSite {
  id: string;
  name: string;
  lat: number;
  lon: number;
  site_type: 'edict' | 'capital' | 'port' | 'treaty_line' | 'barrage';
  inscription_or_clause: string;
  source_id: string;
}

export interface HistoricalEvidenceLayer {
  id: string;
  era_label: string;
  year: number;
  title: string;
  precision: EvidencePrecision;
  confidence_note: string;
  boundary_disclaimer: string;
  evidence_sites: EvidenceSite[];
  /** Soft zone centres + radius in degrees, rendered without sharp frontier polygons. */
  soft_reach?: Array<{ lat: number; lon: number; radius_deg: number }>;
  treaty_polylines?: Array<[number, number][]>;
}

export interface CoreSampleStrata {
  id: string;
  title: string;
  lat: number;
  lon: number;
  iso3: string;
  governance_tags?: {
    state_or_ut: string;
    schedule_area?: 'Fifth Schedule' | 'Sixth Schedule' | 'None';
    article_371?: string;
    river_tribunal?: string;
    local_body_regime?: string;
  };
  economy_tags?: {
    major_crops: string[];
    minerals_or_industry: string[];
    nearest_port_or_corridor?: string;
    source_ids: string[];
  };
  strata: {
    land_climate: {
      summary: string;
      koppen_code: string;
      koppen_note: string;
      points: string[];
    };
    history_evidence: {
      summary: string;
      year_range: string;
      evidence_refs: string[];
      points: string[];
    };
    polity_governance: {
      summary: string;
      constitutional_provisions: string[];
      points: string[];
      source_ids: string[];
    };
    economy_livelihood: {
      summary: string;
      key_assets: string[];
      points: string[];
      source_ids: string[];
    };
  };
}

export interface CounterfactualWalkResult {
  removedNodeIds: string[];
  failedNodeIds: string[];
  weakenedNodeIds: string[];
  disruptedEdges: Array<{
    edgeId: string;
    target: string;
    strength: Strength;
    effect: 'failed' | 'weakened';
  }>;
  summary: string;
  disclaimer: string;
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
  typed_causal_edges?: TypedCausalEdge[];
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
  /** Soil texture layer (SoilGrids) on the land. */
  soilsOn?: boolean;
  /** Glossary entry open in the concept panel. */
  conceptId?: string | null;
  /** Reasoning Engine state (optional for backward compatibility). */
  lessonId?: string | null;
  sceneId?: string | null;
  timeStop?: TimeStopKey;
  seaLevelM?: number;
  historicalYear?: number | null;
  brokenNodeIds?: string[];
  windParticlesOn?: boolean;
  /** Indian Ocean Dipole phase on the phase dial. */
  iodPhase?: 'negative' | 'neutral' | 'positive';
}

declare global {
  interface Window {
    __TARK_GLOBE_DEBUG__?: TarkGlobeDebugState;
  }
}
