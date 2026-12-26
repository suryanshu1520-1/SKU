import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_EARTH_MODULES } from '../../src/data/earth-systems/index.ts';
import {
  ALL_LESSONS,
  HELD_LESSONS,
  ALL_LESSON_TYPED_EDGES,
  ALL_MASTERCLASSES,
  ALL_SPARKS,
  FOLLOW_ON_TOPICS,
  AUTHORED_LESSON_IDS,
  LESSON_FAMILIES,
} from '../../src/data/earth-systems/lessons/index.ts';
import { LENS_PROMPTS } from '../../src/data/earth-systems/lensPrompts.ts';
import { MAIN_GLOBE_BREAK_SCENARIOS } from '../../src/data/earth-systems/breakEarthScenarios.ts';
import { INDIA_CORE_SAMPLES } from '../../src/data/earth-systems/coreSampleIndia.ts';
import { HISTORICAL_EVIDENCE_LAYERS } from '../../src/data/earth-systems/historicalEvidence.ts';
import { BIOME_ENRICHMENT } from '../../src/data/earth-systems/biomeEnrichment.ts';
import {
  NCERT_SOIL_TAXONOMY,
  USDA_SOIL_ENRICHMENT,
  WRB_SOIL_ENRICHMENT,
} from '../../src/data/earth-systems/soilEnrichment.ts';
import { LANDFORM_ENRICHMENT } from '../../src/data/earth-systems/landformEnrichment.ts';
import { RIVER_ENRICHMENT } from '../../src/data/earth-systems/riverEnrichment.ts';
import { TIMELINE_EVENTS } from '../../src/data/earth-systems/timelineEvents.ts';
import { BLOC_TIMELINES } from '../../src/data/earth-systems/blocTimelines.ts';
import { MYSTERY_PLACES } from '../../src/data/earth-systems/mysteryPlaceBank.ts';
import { CONCEPT_TO_MAP_SPOTS } from '../../src/data/earth-systems/conceptMapLinks.ts';
import { PHENOMENA_CATALOGUE } from '../../src/data/earth-systems/phenomenaCatalogue.ts';
import { DEPICTION_TOOLS, DEPICTION_TOOL_KEYS } from '../../src/data/earth-systems/depictionTools.ts';
import { INDIAN_RIVERS_META } from '../../src/data/earth-systems/indianRiversMeta.ts';
import { CORE_60_LANDFORMS } from '../../src/data/earth-systems/verifiedAtlasCatalog.ts';
import { BLOC_BY_KEY } from '../../src/components/globe/globeBlocs.ts';
import { conceptIndex } from '../../src/components/globe/globeConcepts.ts';
import { SOURCES } from '../../src/data/earth-systems/sources.ts';
import { SOURCES_FEATURES } from '../../src/data/earth-systems/sourcesFeatures.ts';
import { SOURCES_HISTORY } from '../../src/data/earth-systems/sourcesHistory.ts';
import { SOURCES_LESSONS } from '../../src/data/earth-systems/sourcesLessons.ts';
import { SOURCES_PHENOMENA } from '../../src/data/earth-systems/sourcesPhenomena.ts';
import {
  DEEP_TIME_STOPS,
  MODERN_SERIES_META,
  OCEAN_WIND_CLIMATOLOGY_MANIFEST,
} from '../../src/data/earth-systems/timeLadderSeries.ts';
import {
  PREDICTION_ANSWERS,
  breakTheEarth,
  validateTypedEdgesEvidence,
} from '../../src/components/globe/reasoningEngine.ts';
import knowledgeBaseJson from '../../src/data/earth-systems/knowledge-base.json' with { type: 'json' };
import pyqMappingsJson from '../../src/data/earth-systems/pyq-globe-mappings.json' with { type: 'json' };
import type {
  CausalChainStep,
  EarthSystemLayer,
  EarthSystemsManifestModule,
  GeometryPersistence,
  GeometryPrimitiveType,
  LicenceClass,
  PyqGlobeMapping,
  PyqVerificationStatus,
} from '../../src/types/earthSystems.ts';

const VALID_LAYERS = new Set<EarthSystemLayer>([
  'relief_bathymetry',
  'tectonics',
  'wind_belts',
  'ocean_currents',
  'orographic',
  'rivers_basins',
  'historical_chokepoints',
]);

const VALID_PERSISTENCE = new Set<GeometryPersistence>([
  'permanent_geometry',
  'dynamic_state',
]);

const VALID_GEOMETRY_TYPES = new Set<GeometryPrimitiveType>([
  'relief_mesh',
  'tectonic_line',
  'volcano_point',
  'wind_field',
  'animated_spline',
  'orographic_section',
  'river_basin',
  'pin_anchor',
  'route_arc',
  'polygon_region',
]);

const ISO3_REGEX = /^[A-Z]{3}$/;

const REQUIRED_PHASE1_CHOKEPOINTS = [
  'hist_malacca_strait',
  'hist_hormuz_strait',
  'hist_bab_el_mandeb',
  'hist_suez_canal',
  'hist_gibraltar_strait',
  'hist_bosporus_strait',
  'hist_dardanelles_strait',
  'hist_danish_straits',
  'hist_giuk_gap',
  'hist_panama_canal',
  'hist_magellan_strait',
  'hist_drake_passage',
  'hist_bering_strait',
  'hist_lombok_strait',
  'hist_sunda_strait',
  'hist_hippalus_monsoon_trade',
];

const REQUIRED_INDUS_TRIBUTARIES = [
  'feat_river_jhelum',
  'feat_river_chenab',
  'feat_river_ravi',
  'feat_river_beas',
  'feat_river_sutlej',
];

const REQUIRED_COUNTRIES = [
  'IND',
  'PAK',
  'NPL',
  'BTN',
  'BGD',
  'LKA',
  'CHN',
  'MMR',
  'AFG',
  'MDV',
];

const errors: string[] = [];

function fail(msg: string) {
  errors.push(msg);
}

function validateCoordPair(coord: unknown, context: string) {
  if (!Array.isArray(coord) || coord.length !== 2) {
    fail(`${context}: coordinate must be [lat, lon] tuple`);
    return;
  }
  const [lat, lon] = coord;
  if (
    typeof lat !== 'number' ||
    typeof lon !== 'number' ||
    Number.isNaN(lat) ||
    Number.isNaN(lon)
  ) {
    fail(`${context}: coordinate values must be finite numbers`);
    return;
  }
  if (lat < -90 || lat > 90) {
    fail(`${context}: latitude ${lat} out of range [-90, 90]`);
  }
  if (lon < -180 || lon > 180) {
    fail(`${context}: longitude ${lon} out of range [-180, 180]`);
  }
}

function validateCausalChain(chain: CausalChainStep | undefined, context: string) {
  if (!chain || typeof chain !== 'object') {
    fail(`${context}: missing causal_chain`);
    return;
  }
  const fields: (keyof CausalChainStep)[] = [
    'primary_planetary_driver',
    'regional_mechanism',
    'local_derivative_feature',
    'consequence',
  ];
  for (const field of fields) {
    const val = chain[field];
    if (typeof val !== 'string' || val.trim().length < 10) {
      fail(`${context}: causal_chain.${field} must be a non-empty substantive explanation (>=10 chars)`);
    }
  }
}

function validateModuleSchema(mod: EarthSystemsManifestModule) {
  if (!mod.module_id || typeof mod.module_id !== 'string') {
    fail(`Module missing valid module_id`);
  }
  if (![0, 1, 2, 3, 4].includes(mod.phase)) {
    fail(`${mod.module_id}: invalid phase ${String(mod.phase)}`);
  }
  if (![0, 1, 2, 3].includes(mod.lod)) {
    fail(`${mod.module_id}: invalid lod ${String(mod.lod)}`);
  }
  if (!mod.title || !mod.subtitle) {
    fail(`${mod.module_id}: missing title or subtitle`);
  }
  if (!Array.isArray(mod.sections) || mod.sections.length === 0) {
    fail(`${mod.module_id}: sections must be a non-empty array`);
  }
  if (!Array.isArray(mod.features)) {
    fail(`${mod.module_id}: features must be an array`);
  }
  if (!Array.isArray(mod.causal_edges)) {
    fail(`${mod.module_id}: causal_edges must be an array`);
  }
  if (!Array.isArray(mod.historical_anchors)) {
    fail(`${mod.module_id}: historical_anchors must be an array`);
  }
}

function main() {
  if (!Array.isArray(ALL_EARTH_MODULES) || ALL_EARTH_MODULES.length < 5) {
    fail(`Expected 5 earth modules (Phases 0-4), got ${ALL_EARTH_MODULES?.length ?? 0}`);
  }

  const featureIds = new Map<string, string>();
  const anchorIds = new Map<string, string>();
  const sectionIds = new Map<string, string>();
  const countryIds = new Map<string, string>();
  const moduleIds = new Set<string>();

  // Pass 1: Schema, uniqueness, coordinates, persistence, causal chains
  for (const mod of ALL_EARTH_MODULES) {
    validateModuleSchema(mod);

    if (moduleIds.has(mod.module_id)) {
      fail(`Duplicate module_id: ${mod.module_id}`);
    }
    moduleIds.add(mod.module_id);

    for (const sec of mod.sections) {
      if (sectionIds.has(sec.id)) {
        fail(`Duplicate section id '${sec.id}' in ${mod.module_id}`);
      }
      sectionIds.set(sec.id, mod.module_id);
      if (!VALID_PERSISTENCE.has(sec.persistence)) {
        fail(`Section '${sec.id}': invalid persistence '${sec.persistence}'`);
      }
      if (!sec.summary || sec.summary.trim().length < 15) {
        fail(`Section '${sec.id}': summary too short or missing`);
      }
      if (!Array.isArray(sec.causal_chains) || sec.causal_chains.length === 0) {
        fail(`Section '${sec.id}': must include at least one causal_chain`);
      }
      for (const c of sec.causal_chains) {
        if (!VALID_PERSISTENCE.has(c.persistence)) {
          fail(`Section '${sec.id}' chain '${c.title}': invalid persistence`);
        }
        validateCausalChain(c.chain, `Section '${sec.id}' -> '${c.title}'`);
      }
    }

    for (const feat of mod.features) {
      if (featureIds.has(feat.id) || anchorIds.has(feat.id)) {
        fail(`Duplicate feature/node ID '${feat.id}' in ${mod.module_id}`);
      }
      featureIds.set(feat.id, mod.module_id);

      if (!VALID_LAYERS.has(feat.layer)) {
        fail(`Feature '${feat.id}': invalid layer '${feat.layer}'`);
      }
      if (!VALID_PERSISTENCE.has(feat.persistence)) {
        fail(`Feature '${feat.id}': invalid persistence '${feat.persistence}'`);
      }
      if (!VALID_GEOMETRY_TYPES.has(feat.geometry_type)) {
        fail(`Feature '${feat.id}': invalid geometry_type '${feat.geometry_type}'`);
      }
      if (!Array.isArray(feat.anchor_coords)) {
        fail(`Feature '${feat.id}': anchor_coords must be an array`);
      } else {
        if (mod.phase >= 1 && feat.anchor_coords.length === 0) {
          fail(`Feature '${feat.id}' (phase ${mod.phase}): anchor_coords must be non-empty for phase >= 1`);
        }
        feat.anchor_coords.forEach((coord, idx) =>
          validateCoordPair(coord, `Feature '${feat.id}' anchor_coords[${idx}]`)
        );
      }

      if (!Array.isArray(feat.linked_countries)) {
        fail(`Feature '${feat.id}': linked_countries must be an array`);
      } else {
        for (const iso of feat.linked_countries) {
          if (!ISO3_REGEX.test(iso)) {
            fail(`Feature '${feat.id}': invalid ISO3 code '${iso}'`);
          }
        }
      }

      if (!feat.mechanism_notes || feat.mechanism_notes.trim().length < 10) {
        fail(`Feature '${feat.id}': missing mechanism_notes`);
      }
      validateCausalChain(feat.causal_chain, `Feature '${feat.id}'`);
    }

    for (const anchor of mod.historical_anchors) {
      if (anchorIds.has(anchor.id) || featureIds.has(anchor.id)) {
        fail(`Duplicate anchor/node ID '${anchor.id}' in ${mod.module_id}`);
      }
      anchorIds.set(anchor.id, mod.module_id);

      validateCoordPair(anchor.coords, `Anchor '${anchor.id}' coords`);
      if (anchor.route_coords) {
        anchor.route_coords.forEach((c, idx) =>
          validateCoordPair(c, `Anchor '${anchor.id}' route_coords[${idx}]`)
        );
      }
      if (!Array.isArray(anchor.linked_countries) || anchor.linked_countries.length === 0) {
        fail(`Anchor '${anchor.id}': linked_countries must be non-empty`);
      } else {
        for (const iso of anchor.linked_countries) {
          if (!ISO3_REGEX.test(iso)) {
            fail(`Anchor '${anchor.id}': invalid ISO3 code '${iso}'`);
          }
        }
      }
      if (!Array.isArray(anchor.linked_feature_ids) || anchor.linked_feature_ids.length === 0) {
        fail(`Anchor '${anchor.id}': linked_feature_ids must be non-empty`);
      }
      validateCausalChain(anchor.causal_chain, `Anchor '${anchor.id}'`);
    }

    for (const dossier of mod.country_dossiers ?? []) {
      if (!ISO3_REGEX.test(dossier.iso3)) {
        fail(`CountryDossier '${dossier.name}': invalid ISO3 '${dossier.iso3}'`);
      }
      if (countryIds.has(dossier.iso3)) {
        fail(`Duplicate country dossier ISO3 '${dossier.iso3}'`);
      }
      countryIds.set(dossier.iso3, mod.module_id);

      validateCoordPair(dossier.centroid, `Country '${dossier.iso3}' centroid`);

      // Check 5 required dossier parts
      if (
        !dossier.macro_inputs?.ocean_currents?.length ||
        !dossier.macro_inputs?.wind_belts?.length ||
        !dossier.macro_inputs?.pressure_cells?.length ||
        !dossier.macro_inputs?.tectonic_plates?.length
      ) {
        fail(`Country '${dossier.iso3}': incomplete macro_inputs`);
      }
      if (
        !dossier.internal_relief_drainage?.ranges?.length ||
        !dossier.internal_relief_drainage?.passes?.length ||
        !dossier.internal_relief_drainage?.rivers_tributaries?.length ||
        !dossier.internal_relief_drainage?.plains_deserts_islands?.length
      ) {
        fail(`Country '${dossier.iso3}': incomplete internal_relief_drainage`);
      }
      if (!dossier.localized_micro_phenomena?.length) {
        fail(`Country '${dossier.iso3}': missing localized_micro_phenomena`);
      }
      if (!dossier.economy_ecology_link || dossier.economy_ecology_link.trim().length < 30) {
        fail(`Country '${dossier.iso3}': incomplete economy_ecology_link`);
      }
      if (!dossier.historical_memory_anchors?.length) {
        fail(`Country '${dossier.iso3}': missing historical_memory_anchors`);
      }
      for (const mem of dossier.historical_memory_anchors) {
        validateCausalChain(mem.causal_chain, `Country '${dossier.iso3}' memory '${mem.title}'`);
      }
      if (!dossier.linked_feature_ids?.length) {
        fail(`Country '${dossier.iso3}': missing linked_feature_ids`);
      }
    }
  }

  // Pass 2: Referential integrity across combined registry
  const allNodeIds = new Set<string>([...featureIds.keys(), ...anchorIds.keys()]);
  const featureById = new Map(
    ALL_EARTH_MODULES.flatMap((m) => m.features.map((f) => [f.id, f]))
  );
  const anchorById = new Map(
    ALL_EARTH_MODULES.flatMap((m) => m.historical_anchors.map((a) => [a.id, a]))
  );

  for (const mod of ALL_EARTH_MODULES) {
    for (const edge of mod.causal_edges) {
      if (!allNodeIds.has(edge.source)) {
        fail(`${mod.module_id}: unresolved causal_edge.source '${edge.source}'`);
      }
      if (!allNodeIds.has(edge.target)) {
        fail(`${mod.module_id}: unresolved causal_edge.target '${edge.target}'`);
      }
      if (!edge.relation || edge.relation.trim().length < 2) {
        fail(`${mod.module_id}: causal_edge missing relation`);
      }
    }

    for (const feat of mod.features) {
      const parentId = feat.physical_metrics?.parent_river_id;
      if (parentId && !featureIds.has(parentId)) {
        fail(`Feature '${feat.id}': unresolved parent_river_id '${parentId}'`);
      }
    }

    for (const anchor of mod.historical_anchors) {
      for (const fid of anchor.linked_feature_ids) {
        if (!featureIds.has(fid)) {
          fail(`Anchor '${anchor.id}': unresolved linked_feature_id '${fid}'`);
        }
      }
    }

    for (const dossier of mod.country_dossiers ?? []) {
      for (const fid of dossier.linked_feature_ids) {
        const feat = featureById.get(fid);
        if (!feat) {
          fail(`Country '${dossier.iso3}': unresolved linked_feature_id '${fid}'`);
        } else if (!feat.linked_countries.includes(dossier.iso3)) {
          fail(
            `Country '${dossier.iso3}': linked feature '${fid}' does not include '${dossier.iso3}' in linked_countries`
          );
        }
      }
      for (const mem of dossier.historical_memory_anchors) {
        if (mem.linked_anchor_id) {
          const anchor = anchorById.get(mem.linked_anchor_id);
          if (!anchor) {
            fail(`Country '${dossier.iso3}': unresolved linked_anchor_id '${mem.linked_anchor_id}'`);
          } else if (!anchor.linked_countries.includes(dossier.iso3)) {
            fail(
              `Country '${dossier.iso3}': linked anchor '${mem.linked_anchor_id}' does not include '${dossier.iso3}' in linked_countries`
            );
          }
        }
      }
    }
  }

  // Pass 3: Curriculum coverage assertions
  const p0 = ALL_EARTH_MODULES.find((m) => m.phase === 0);
  if (!p0 || p0.sections.length < 6) {
    fail(`Phase 0 must contain all 6 planetary physics core sections`);
  }

  const p1 = ALL_EARTH_MODULES.find((m) => m.phase === 1);
  if (!p1 || p1.sections.length < 5) {
    fail(`Phase 1 must cover all 5 oceans`);
  }
  for (const requiredId of REQUIRED_PHASE1_CHOKEPOINTS) {
    if (!anchorIds.has(requiredId)) {
      fail(`Phase 1 missing required maritime chokepoint / anchor: '${requiredId}'`);
    }
  }

  const p2 = ALL_EARTH_MODULES.find((m) => m.phase === 2);
  if (!p2 || p2.features.length < 8) {
    fail(`Phase 2 must cover Asia & Indian Subcontinent macro-realm + global reference barriers`);
  }
  for (const barrierId of [
    'feat_himalayas_barrier',
    'feat_western_ghats_barrier',
    'feat_andes_barrier',
    'feat_cascades_barrier',
  ]) {
    if (!featureIds.has(barrierId)) {
      fail(`Phase 2 missing required orographic barrier '${barrierId}'`);
    }
  }
  if (!anchorIds.has('hist_khyber_pass')) {
    fail(`Phase 2 missing required 'hist_khyber_pass' anchor`);
  }

  const p3 = ALL_EARTH_MODULES.find((m) => m.phase === 3);
  if (!p3 || p3.features.length < 15) {
    fail(`Phase 3 must cover major Asian basins + Nile & Amazon`);
  }
  for (const tribId of REQUIRED_INDUS_TRIBUTARIES) {
    const trib = featureById.get(tribId);
    if (!trib || trib.physical_metrics?.parent_river_id !== 'feat_river_indus') {
      fail(`Indus tributary '${tribId}' missing or not linked via parent_river_id='feat_river_indus'`);
    }
  }
  for (const riverId of [
    'feat_river_indus',
    'feat_river_ganga',
    'feat_river_yangtze',
    'feat_river_mekong',
    'feat_river_nile',
    'feat_river_amazon',
  ]) {
    if (!featureIds.has(riverId)) {
      fail(`Phase 3 missing required river trace stem '${riverId}'`);
    }
  }

  const p4 = ALL_EARTH_MODULES.find((m) => m.phase === 4);
  const p4Count = p4?.country_dossiers?.length ?? 0;
  if (p4Count < 8 || p4Count > 12) {
    fail(`Phase 4 must contain 8-12 neighboring countries, found ${p4Count}`);
  }
  for (const iso of REQUIRED_COUNTRIES) {
    if (!countryIds.has(iso)) {
      fail(`Phase 4 missing required country dossier '${iso}'`);
    }
  }

  // Pass 4: TypedCausalEdge Evidence Gate & Lesson/Evidence Layer Integrity
  const moduleTypedEdges = ALL_EARTH_MODULES.flatMap((m) => m.typed_causal_edges ?? []);
  const allTypedEdges = [...moduleTypedEdges, ...ALL_LESSON_TYPED_EDGES];
  const typedErrors = validateTypedEdgesEvidence(allTypedEdges);
  for (const err of typedErrors) {
    fail(`EvidenceGate: ${err}`);
  }
  for (const lesson of [...ALL_LESSONS, ...HELD_LESSONS]) {
    const nodeIds = new Set(lesson.nodes.map((n) => n.id));
    for (const edge of lesson.edges) {
      if (!nodeIds.has(edge.source)) fail(`Lesson '${lesson.id}' edge '${edge.id}' unresolved source '${edge.source}'`);
      if (!nodeIds.has(edge.target)) fail(`Lesson '${lesson.id}' edge '${edge.id}' unresolved target '${edge.target}'`);
    }
    if (lesson.scenes.length < 6) {
      fail(`Lesson '${lesson.id}' must define >= 6 scenes, found ${lesson.scenes.length}`);
    }
  }
  for (const layer of HISTORICAL_EVIDENCE_LAYERS) {
    for (const site of layer.evidence_sites) {
      if (!SOURCES[site.source_id]) {
        fail(`HistoricalEvidence '${layer.id}' site '${site.id}' cites unknown source_id '${site.source_id}'`);
      }
    }
  }

  // Pass 5: Break-the-Earth & Study Ideas (70 module causal_edges -> typed_causal_edges + scenarios)
  const expectedModuleEdgeTotal = ALL_EARTH_MODULES.reduce((acc, m) => acc + m.causal_edges.length, 0);
  if (moduleTypedEdges.length < expectedModuleEdgeTotal || moduleTypedEdges.length < 70) {
    fail(
      `Pass 5: Expected >= ${Math.max(70, expectedModuleEdgeTotal)} module typed_causal_edges, found ${moduleTypedEdges.length}`
    );
  }
  for (const mod of ALL_EARTH_MODULES) {
    const typed = mod.typed_causal_edges ?? [];
    for (const ce of mod.causal_edges) {
      const match = typed.find((te) => te.source === ce.source && te.target === ce.target);
      if (!match) {
        fail(`Pass 5: ${mod.module_id} causal_edge ${ce.source} -> ${ce.target} missing corresponding typed_causal_edge`);
      } else if (match.strength !== 'necessary' && match.strength !== 'contributing') {
        fail(`Pass 5: ${mod.module_id} typed_causal_edge '${match.id}' has invalid strength '${String(match.strength)}'`);
      }
    }
    for (const te of typed) {
      if (!allNodeIds.has(te.source)) {
        fail(`Pass 5: ${mod.module_id} typed_causal_edge '${te.id}' unresolved source '${te.source}'`);
      }
      if (!allNodeIds.has(te.target)) {
        fail(`Pass 5: ${mod.module_id} typed_causal_edge '${te.id}' unresolved target '${te.target}'`);
      }
      if (te.strength !== 'necessary' && te.strength !== 'contributing') {
        fail(`Pass 5: ${mod.module_id} typed_causal_edge '${te.id}' invalid strength '${String(te.strength)}'`);
      }
    }
  }
  if (MAIN_GLOBE_BREAK_SCENARIOS.length === 0) {
    fail(`Pass 5: MAIN_GLOBE_BREAK_SCENARIOS must be non-empty`);
  }
  for (const scenario of MAIN_GLOBE_BREAK_SCENARIOS) {
    for (const nodeId of scenario.removedNodeIds) {
      if (!allNodeIds.has(nodeId)) {
        fail(`Pass 5: Break scenario '${scenario.id}' references unknown nodeId '${nodeId}'`);
      }
    }
    for (const sid of scenario.source_ids) {
      if (!SOURCES[sid]) {
        fail(`Pass 5: Break scenario '${scenario.id}' cites unknown source_id '${sid}'`);
      }
    }
    const walk = breakTheEarth(scenario.removedNodeIds, moduleTypedEdges);
    if (walk.disruptedEdges.length === 0 || (walk.failedNodeIds.length === 0 && walk.weakenedNodeIds.length === 0)) {
      fail(`Pass 5: Break scenario '${scenario.id}' produced empty cascade on module typed_causal_edges`);
    }
  }

  // Pass 6: 12 Lesson Families, Sparks, Masterclasses, Follow-ons & Lens Prompts
  if (LESSON_FAMILIES.length !== 12) {
    fail(`Pass 6: Expected 12 LESSON_FAMILIES, found ${LESSON_FAMILIES.length}`);
  }
  for (const fam of LESSON_FAMILIES) {
    const flagships = [...ALL_LESSONS, ...HELD_LESSONS].filter((l) => l.family === fam.key && l.scenes.length >= 6);
    if (flagships.length === 0) {
      fail(`Pass 6: Family '${fam.key}' missing full flagship lesson (>= 6 scenes)`);
    }
    const familySparks = ALL_SPARKS.filter((s) => s.family === fam.key);
    if (familySparks.length === 0) {
      fail(`Pass 6: Family '${fam.key}' missing Spark in ALL_SPARKS`);
    }
    const familyMasterclasses = Object.values(ALL_MASTERCLASSES).filter((m) => m.family === fam.key);
    if (familyMasterclasses.length === 0) {
      fail(`Pass 6: Family '${fam.key}' missing Masterclass in ALL_MASTERCLASSES`);
    }
  }
  for (const spark of ALL_SPARKS) {
    if (spark.scenes.length !== 3) {
      fail(`Pass 6: Spark '${spark.id}' must have exactly 3 scenes, found ${spark.scenes.length}`);
    }
    if (!AUTHORED_LESSON_IDS.has(spark.parent_lesson_id)) {
      fail(`Pass 6: Spark '${spark.id}' has unknown parent_lesson_id '${spark.parent_lesson_id}'`);
    }
    if (spark.edges && spark.edges.length > 0) {
      const sparkNodeIds = new Set((spark.nodes ?? []).map((n) => n.id));
      for (const edge of spark.edges) {
        if (!sparkNodeIds.has(edge.source)) {
          fail(`Pass 6: Spark '${spark.id}' edge '${edge.id}' unresolved source '${edge.source}'`);
        }
        if (!sparkNodeIds.has(edge.target)) {
          fail(`Pass 6: Spark '${spark.id}' edge '${edge.id}' unresolved target '${edge.target}'`);
        }
      }
      const sparkEdgeErrors = validateTypedEdgesEvidence(spark.edges);
      for (const err of sparkEdgeErrors) {
        fail(`Pass 6: Spark '${spark.id}' ${err}`);
      }
    }
    for (const scene of spark.scenes) {
      if (scene.prompt && !PREDICTION_ANSWERS[scene.prompt.answer_ref]) {
        fail(`Pass 6: Spark '${spark.id}' scene '${scene.id}' unknown answer_ref '${scene.prompt.answer_ref}'`);
      }
    }
  }
  for (const lesson of [...ALL_LESSONS, ...HELD_LESSONS]) {
    for (const scene of lesson.scenes) {
      if (scene.prompt && !PREDICTION_ANSWERS[scene.prompt.answer_ref]) {
        fail(`Pass 6: Lesson '${lesson.id}' scene '${scene.id}' unknown answer_ref '${scene.prompt.answer_ref}'`);
      }
    }
  }
  for (const [mcKey, mc] of Object.entries(ALL_MASTERCLASSES)) {
    if (!AUTHORED_LESSON_IDS.has(mc.lesson_id)) {
      fail(`Pass 6: Masterclass '${mcKey}' references unknown lesson_id '${mc.lesson_id}'`);
    }
    if (mc.recall_prompts.length < 3) {
      fail(`Pass 6: Masterclass '${mcKey}' must define >= 3 recall_prompts`);
    }
  }
  if (FOLLOW_ON_TOPICS.length < 40) {
    fail(`Pass 6: Expected >= 40 FOLLOW_ON_TOPICS, found ${FOLLOW_ON_TOPICS.length}`);
  }
  for (const fo of FOLLOW_ON_TOPICS) {
    validateCoordPair(fo.coords, `Pass 6: FollowOn '${fo.id}' coords`);
    if (!fo.source_ids?.length) {
      fail(`Pass 6: FollowOn '${fo.id}' missing source_ids`);
    }
    for (const sid of fo.source_ids) {
      if (!SOURCES[sid]) {
        fail(`Pass 6: FollowOn '${fo.id}' cites unknown source_id '${sid}'`);
      }
    }
  }
  if (LENS_PROMPTS.length === 0) {
    fail(`Pass 6: LENS_PROMPTS must be non-empty`);
  }
  for (const lp of LENS_PROMPTS) {
    if (!PREDICTION_ANSWERS[lp.prompt.answer_ref]) {
      fail(`Pass 6: LensPrompt '${lp.id}' unknown answer_ref '${lp.prompt.answer_ref}'`);
    }
    validateCoordPair([lp.camera.lat, lp.camera.lon], `Pass 6: LensPrompt '${lp.id}' camera`);
    if (!lp.source_ids?.length) {
      fail(`Pass 6: LensPrompt '${lp.id}' missing source_ids`);
    }
    for (const sid of lp.source_ids) {
      if (!SOURCES[sid]) {
        fail(`Pass 6: LensPrompt '${lp.id}' cites unknown source_id '${sid}'`);
      }
    }
  }

  // Pass 7: Section 3 & 4 Enrichments
  if (HISTORICAL_EVIDENCE_LAYERS.length < 7) {
    fail(`Pass 7: Expected >= 7 HISTORICAL_EVIDENCE_LAYERS, found ${HISTORICAL_EVIDENCE_LAYERS.length}`);
  }
  if (INDIA_CORE_SAMPLES.length < 10) {
    fail(`Pass 7: Expected >= 10 INDIA_CORE_SAMPLES, found ${INDIA_CORE_SAMPLES.length}`);
  }
  for (const cs of INDIA_CORE_SAMPLES) {
    validateCoordPair([cs.lat, cs.lon], `Pass 7: CoreSample '${cs.id}'`);
    if (!cs.governance_tags?.state_or_ut) {
      fail(`Pass 7: CoreSample '${cs.id}' missing governance_tags`);
    }
    if (!cs.economy_tags || !cs.economy_tags.source_ids?.length) {
      fail(`Pass 7: CoreSample '${cs.id}' missing economy_tags or economy_tags.source_ids`);
    } else {
      for (const sid of cs.economy_tags.source_ids) {
        if (!SOURCES[sid]) {
          fail(`Pass 7: CoreSample '${cs.id}' economy_tags unknown source_id '${sid}'`);
        }
      }
    }
    for (const sid of [
      ...(cs.strata.polity_governance.source_ids ?? []),
      ...(cs.strata.economy_livelihood.source_ids ?? []),
    ]) {
      if (!SOURCES[sid]) {
        fail(`Pass 7: CoreSample '${cs.id}' strata unknown source_id '${sid}'`);
      }
    }
  }

  for (let bNum = 1; bNum <= 16; bNum += 1) {
    const biome = BIOME_ENRICHMENT[bNum];
    if (!biome) {
      fail(`Pass 7: BIOME_ENRICHMENT missing biome class ${bNum}`);
      continue;
    }
    if (!biome.source_ids?.length) {
      fail(`Pass 7: BIOME_ENRICHMENT[${bNum}] missing source_ids`);
    }
    for (const sid of biome.source_ids) {
      if (!SOURCES[sid]) fail(`Pass 7: BIOME_ENRICHMENT[${bNum}] unknown source_id '${sid}'`);
    }
    for (const pa of biome.protected_areas) {
      validateCoordPair([pa.lat, pa.lon], `Pass 7: BIOME_ENRICHMENT[${bNum}] protected_area '${pa.name}'`);
    }
  }

  for (let uId = 1; uId <= 12; uId += 1) {
    const usda = USDA_SOIL_ENRICHMENT.find((u) => u.id === uId);
    if (!usda) {
      fail(`Pass 7: USDA_SOIL_ENRICHMENT missing USDA class ${uId}`);
      continue;
    }
    for (const sid of usda.source_ids) {
      if (!SOURCES[sid]) fail(`Pass 7: USDA_SOIL_ENRICHMENT[${uId}] unknown source_id '${sid}'`);
    }
  }
  if (WRB_SOIL_ENRICHMENT.length < 30) {
    fail(`Pass 7: Expected 30 WRB_SOIL_ENRICHMENT entries, found ${WRB_SOIL_ENRICHMENT.length}`);
  }
  for (let wId = 1; wId <= 30; wId += 1) {
    const wrb = WRB_SOIL_ENRICHMENT.find((w) => w.id === wId);
    if (!wrb) {
      fail(`Pass 7: WRB_SOIL_ENRICHMENT missing WRB group ${wId}`);
      continue;
    }
    for (const sid of wrb.source_ids) {
      if (!SOURCES[sid]) fail(`Pass 7: WRB_SOIL_ENRICHMENT[${wId}] unknown source_id '${sid}'`);
    }
  }
  if (NCERT_SOIL_TAXONOMY.length < 8) {
    fail(`Pass 7: Expected >= 8 NCERT_SOIL_TAXONOMY entries, found ${NCERT_SOIL_TAXONOMY.length}`);
  }
  for (const ns of NCERT_SOIL_TAXONOMY) {
    for (const sid of ns.source_ids) {
      if (!SOURCES[sid]) fail(`Pass 7: NCERT_SOIL_TAXONOMY '${ns.id}' unknown source_id '${sid}'`);
    }
  }

  const validConceptIds = new Set<string>([
    ...conceptIndex().map((c) => c.id),
    ...(knowledgeBaseJson as { concepts: Array<{ id: string }> }).concepts.map((c) => c.id),
  ]);

  const landformByCoreId = new Set<number>();
  for (const lf of Object.values(LANDFORM_ENRICHMENT)) {
    if (lf.core_landform_id !== undefined) landformByCoreId.add(lf.core_landform_id);
    for (const sid of lf.source_ids) {
      if (!SOURCES[sid]) fail(`Pass 7: LandformEnrichment '${lf.id}' unknown source_id '${sid}'`);
    }
    for (const cid of lf.linked_concept_ids ?? []) {
      if (!validConceptIds.has(cid)) {
        fail(`Pass 7: LandformEnrichment '${lf.id}' unknown linked_concept_id '${cid}'`);
      }
    }
    for (const lid of lf.linked_lesson_ids ?? []) {
      if (!AUTHORED_LESSON_IDS.has(lid)) {
        fail(`Pass 7: LandformEnrichment '${lf.id}' unknown linked_lesson_id '${lid}'`);
      }
    }
  }
  for (const coreLf of CORE_60_LANDFORMS) {
    if (!landformByCoreId.has(coreLf.id)) {
      fail(`Pass 7: LANDFORM_ENRICHMENT missing CORE_60_LANDFORMS id ${coreLf.id} (${coreLf.name})`);
    }
  }

  for (const rMeta of INDIAN_RIVERS_META) {
    if (!RIVER_ENRICHMENT[rMeta.id]) {
      fail(`Pass 7: RIVER_ENRICHMENT missing Indian river '${rMeta.id}'`);
    }
  }
  for (const [rKey, rVal] of Object.entries(RIVER_ENRICHMENT)) {
    for (const sid of rVal.source_ids) {
      if (!SOURCES[sid]) fail(`Pass 7: RIVER_ENRICHMENT '${rKey}' unknown source_id '${sid}'`);
    }
    for (const lid of rVal.linked_lesson_ids ?? []) {
      if (!AUTHORED_LESSON_IDS.has(lid)) {
        fail(`Pass 7: RIVER_ENRICHMENT '${rKey}' unknown linked_lesson_id '${lid}'`);
      }
    }
  }

  if (TIMELINE_EVENTS.length < 45) {
    fail(`Pass 7: Expected >= 45 TIMELINE_EVENTS, found ${TIMELINE_EVENTS.length}`);
  }
  for (const ev of TIMELINE_EVENTS) {
    validateCoordPair([ev.lat, ev.lon], `Pass 7: TimelineEvent '${ev.id}'`);
    if (!SOURCES[ev.source_id]) {
      fail(`Pass 7: TimelineEvent '${ev.id}' unknown source_id '${ev.source_id}'`);
    }
  }

  for (const blocKey of Object.keys(BLOC_BY_KEY)) {
    const bt = BLOC_TIMELINES[blocKey];
    if (!bt) {
      fail(`Pass 7: BLOC_TIMELINES missing bloc key '${blocKey}'`);
      continue;
    }
    if (!SOURCES[bt.india_trade_figures.source_id]) {
      fail(`Pass 7: BLOC_TIMELINES['${blocKey}'] unknown india_trade_figures.source_id '${bt.india_trade_figures.source_id}'`);
    }
  }

  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const climateStationsRaw = JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'public/assets/globe/climate_stations.json'), 'utf8')
  ) as {
    meta?: { licence_class?: string; attribution?: string; source_id?: string };
    stations: Array<{ id: string }>;
  };
  const stationIds = new Set(climateStationsRaw.stations.map((s) => s.id));

  if (MYSTERY_PLACES.length < 30) {
    fail(`Pass 7: Expected >= 30 MYSTERY_PLACES, found ${MYSTERY_PLACES.length}`);
  }
  for (const mp of MYSTERY_PLACES) {
    validateCoordPair([mp.answer.lat, mp.answer.lon], `Pass 7: MysteryPlace '${mp.id}'`);
    if (!stationIds.has(mp.station_id)) {
      fail(`Pass 7: MysteryPlace '${mp.id}' unknown station_id '${mp.station_id}'`);
    }
    if (!Number.isInteger(mp.biome_num) || mp.biome_num < 1 || mp.biome_num > 16 || !BIOME_ENRICHMENT[mp.biome_num]) {
      fail(`Pass 7: MysteryPlace '${mp.id}' invalid biome_num ${String(mp.biome_num)}`);
    }
    for (const sid of mp.source_ids) {
      if (!SOURCES[sid]) fail(`Pass 7: MysteryPlace '${mp.id}' unknown source_id '${sid}'`);
    }
  }

  const validWrbNames = new Set(WRB_SOIL_ENRICHMENT.map((w) => w.name.toLowerCase()));
  for (const [conceptId, spots] of Object.entries(CONCEPT_TO_MAP_SPOTS)) {
    if (!validConceptIds.has(conceptId)) {
      fail(`Pass 7: CONCEPT_TO_MAP_SPOTS key '${conceptId}' does not resolve in conceptIndex`);
    }
    for (const spot of spots) {
      validateCoordPair([spot.lat, spot.lon], `Pass 7: ConceptMapSpot '${conceptId}' -> '${spot.label}'`);
      if (spot.feature_id && !allNodeIds.has(spot.feature_id)) {
        fail(`Pass 7: ConceptMapSpot '${conceptId}' unknown feature_id '${spot.feature_id}'`);
      }
      if (spot.biome_num !== undefined && !BIOME_ENRICHMENT[spot.biome_num]) {
        fail(`Pass 7: ConceptMapSpot '${conceptId}' unknown biome_num ${spot.biome_num}`);
      }
      if (spot.wrb_soil && !validWrbNames.has(spot.wrb_soil.toLowerCase())) {
        fail(`Pass 7: ConceptMapSpot '${conceptId}' unknown wrb_soil '${spot.wrb_soil}'`);
      }
      if (spot.lesson_id && !AUTHORED_LESSON_IDS.has(spot.lesson_id)) {
        fail(`Pass 7: ConceptMapSpot '${conceptId}' unknown lesson_id '${spot.lesson_id}'`);
      }
    }
  }

  // Pass 8: 87 Phenomena & 8 Depiction Tools
  if (PHENOMENA_CATALOGUE.length !== 87) {
    fail(`Pass 8: Expected 87 PHENOMENA_CATALOGUE items, found ${PHENOMENA_CATALOGUE.length}`);
  }
  const representedTools = new Set<string>();
  const seenCatalogueIndices = new Set<number>();
  for (const ph of PHENOMENA_CATALOGUE) {
    if (seenCatalogueIndices.has(ph.catalogue_index) || ph.catalogue_index < 1 || ph.catalogue_index > 87) {
      fail(`Pass 8: Phenomenon '${ph.id}' invalid/duplicate catalogue_index ${ph.catalogue_index}`);
    }
    seenCatalogueIndices.add(ph.catalogue_index);
    if (!DEPICTION_TOOLS[ph.tool]) {
      fail(`Pass 8: Phenomenon '${ph.id}' uses unknown tool '${ph.tool}'`);
    }
    representedTools.add(ph.tool);
    if (!ph.source_ids?.length) {
      fail(`Pass 8: Phenomenon '${ph.id}' missing source_ids`);
    }
    for (const sid of ph.source_ids) {
      if (!SOURCES[sid]) fail(`Pass 8: Phenomenon '${ph.id}' unknown source_id '${sid}'`);
    }
    for (const lid of ph.linked_lesson_ids) {
      if (!AUTHORED_LESSON_IDS.has(lid)) fail(`Pass 8: Phenomenon '${ph.id}' unknown linked_lesson_id '${lid}'`);
    }
    for (const cid of ph.linked_concept_ids ?? []) {
      if (!validConceptIds.has(cid)) {
        fail(`Pass 8: Phenomenon '${ph.id}' unknown linked_concept_id '${cid}'`);
      }
    }
    for (const hid of ph.show_me_preset?.highlight ?? []) {
      if (!allNodeIds.has(hid)) {
        fail(`Pass 8: Phenomenon '${ph.id}' unknown show_me_preset.highlight nodeId '${hid}'`);
      }
    }
    const sc = ph.show_me_preset?.scene;
    if (!sc || !sc.id || !sc.camera || !Array.isArray(sc.layers) || sc.layers.length === 0) {
      fail(`Pass 8: Phenomenon '${ph.id}' invalid show_me_preset.scene`);
    } else {
      validateCoordPair([sc.camera.lat, sc.camera.lon], `Pass 8: Phenomenon '${ph.id}' camera`);
      for (const layer of sc.layers) {
        if (!VALID_LAYERS.has(layer)) {
          fail(`Pass 8: Phenomenon '${ph.id}' invalid layer '${layer}'`);
        }
      }
    }
    if (ph.dataset.bundled && ph.dataset.licence_status === 'restricted_excluded') {
      fail(`Pass 8: Bundled phenomenon '${ph.id}' uses restricted_excluded dataset`);
    }
  }
  for (const toolKey of DEPICTION_TOOL_KEYS) {
    if (!DEPICTION_TOOLS[toolKey]) {
      fail(`Pass 8: DEPICTION_TOOLS missing '${toolKey}'`);
    }
    if (!representedTools.has(toolKey)) {
      fail(`Pass 8: Depiction tool '${toolKey}' has zero phenomena assigned`);
    }
  }

  // Pass 9: R6 Licence Gate & R5 PYQ Verification Status
  const PAID_TIER_SAFE_LICENCES = new Set<LicenceClass>([
    'cc0',
    'cc_by',
    'public_domain',
    'odc_by',
    'india_ndsap',
    'statutory_public',
    'wwf_attributed',
  ]);

  const oceanWindRaw = JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'public/assets/globe/ocean_wind_climatology.json'), 'utf8')
  ) as {
    meta?: { licence_class?: string; attribution?: string };
    bulk_datasets_manifest?: Array<{ id: string; bundled?: boolean; licence_class?: string; attribution?: string }>;
  };

  const datasetChecks: Array<{
    file: string;
    meta: {
      licence_class?: string;
      attribution?: string;
      source_id?: string;
      sources?: Array<{ id: string; licence_class?: string }>;
    };
  }> = [
    {
      file: 'src/data/earth-systems/worldbank-indicators.json',
      meta: (JSON.parse(
        fs.readFileSync(path.join(repoRoot, 'src/data/earth-systems/worldbank-indicators.json'), 'utf8')
      ) as { meta?: { licence_class?: string; attribution?: string; source_id?: string } }).meta ?? {},
    },
    {
      file: 'public/assets/globe/countries.json',
      meta: (JSON.parse(fs.readFileSync(path.join(repoRoot, 'public/assets/globe/countries.json'), 'utf8')) as { meta?: { licence_class?: string; attribution?: string } }).meta ?? {},
    },
    {
      file: 'public/assets/globe/climate_stations.json',
      meta: climateStationsRaw.meta ?? {},
    },
    {
      file: 'public/assets/globe/deep_time_plates.json',
      meta: (JSON.parse(
        fs.readFileSync(path.join(repoRoot, 'public/assets/globe/deep_time_plates.json'), 'utf8')
      ) as { meta?: { licence_class?: string; attribution?: string; source_id?: string } }).meta ?? {},
    },
    {
      file: 'public/assets/globe/modern_series.json',
      meta: (JSON.parse(
        fs.readFileSync(path.join(repoRoot, 'public/assets/globe/modern_series.json'), 'utf8')
      ) as { meta?: { licence_class?: string; attribution?: string; source_id?: string; sources?: Array<{ id: string; licence_class?: string }> } }).meta ?? {},
    },
    {
      file: 'public/assets/globe/ocean_wind_climatology.json',
      meta: oceanWindRaw.meta ?? {},
    },
  ];
  for (const bm of oceanWindRaw.bulk_datasets_manifest ?? []) {
    const bmLc = bm.licence_class as LicenceClass | undefined;
    if (!bmLc || !PAID_TIER_SAFE_LICENCES.has(bmLc)) {
      fail(`Pass 9: ocean_wind_climatology.json manifest '${bm.id}' has non-paid-safe licence_class '${String(bmLc)}'`);
    }
    if (!bm.attribution || bm.attribution.trim().length < 5) {
      fail(`Pass 9: ocean_wind_climatology.json manifest '${bm.id}' missing attribution`);
    }
  }

  for (const ds of datasetChecks) {
    const lc = ds.meta.licence_class as LicenceClass | undefined;
    if (!lc || !PAID_TIER_SAFE_LICENCES.has(lc)) {
      fail(`Pass 9: Bundled dataset '${ds.file}' missing paid-tier-safe licence_class (found '${String(lc)}')`);
    }
    if (!ds.meta.attribution || ds.meta.attribution.trim().length < 5) {
      fail(`Pass 9: Bundled dataset '${ds.file}' missing required attribution string`);
    }
    if (ds.meta.source_id && !SOURCES[ds.meta.source_id]) {
      fail(`Pass 9: Bundled dataset '${ds.file}' cites unknown meta.source_id '${ds.meta.source_id}'`);
    }
    for (const subSrc of ds.meta.sources ?? []) {
      const subLc = subSrc.licence_class as LicenceClass | undefined;
      if (!subLc || !PAID_TIER_SAFE_LICENCES.has(subLc)) {
        fail(`Pass 9: Bundled dataset '${ds.file}' sub-source '${subSrc.id}' has non-paid-safe licence_class '${String(subLc)}'`);
      }
      if (!SOURCES[subSrc.id]) {
        fail(`Pass 9: Bundled dataset '${ds.file}' sub-source '${subSrc.id}' missing in SOURCES`);
      }
    }
  }

  for (const stop of DEEP_TIME_STOPS) {
    if (!SOURCES[stop.source_id]) {
      fail(`Pass 9: timeLadderSeries.ts DEEP_TIME_STOPS (${stop.ma} Ma) unknown source_id '${stop.source_id}'`);
    }
  }
  for (const ms of MODERN_SERIES_META.sources) {
    if (!SOURCES[ms.id]) {
      fail(`Pass 9: timeLadderSeries.ts MODERN_SERIES_META unknown source '${ms.id}'`);
    }
  }
  if (!SOURCES[OCEAN_WIND_CLIMATOLOGY_MANIFEST.source_id]) {
    fail(
      `Pass 9: timeLadderSeries.ts OCEAN_WIND_CLIMATOLOGY_MANIFEST unknown source_id '${OCEAN_WIND_CLIMATOLOGY_MANIFEST.source_id}'`
    );
  }

  // Pass 9: Duplicate source key check across sources.ts and modular source registries
  const baseSourcesSrc = fs.readFileSync(path.join(repoRoot, 'src/data/earth-systems/sources.ts'), 'utf8');
  const seenSourceKeys = new Map<string, string>();
  for (const m of baseSourcesSrc.matchAll(/^\s{2}(src_[a-z0-9_]+)\s*:/gm)) {
    const k = m[1];
    if (seenSourceKeys.has(k)) {
      fail(`Pass 9: Duplicate base source key '${k}' in sources.ts`);
    }
    seenSourceKeys.set(k, 'sources.ts');
  }
  const sourceModules: Array<[string, Record<string, unknown>]> = [
    ['sourcesHistory.ts', SOURCES_HISTORY],
    ['sourcesLessons.ts', SOURCES_LESSONS],
    ['sourcesFeatures.ts', SOURCES_FEATURES],
    ['sourcesPhenomena.ts', SOURCES_PHENOMENA],
  ];
  for (const [modName, modObj] of sourceModules) {
    for (const k of Object.keys(modObj)) {
      const prev = seenSourceKeys.get(k);
      if (prev) {
        fail(`Pass 9: Duplicate source key '${k}' across '${prev}' and '${modName}'`);
      }
      seenSourceKeys.set(k, modName);
    }
  }

  // Pass 9: Ensure knowledge-base.json contains zero unverified Prelims/GS1 paper citations
  const kbSerialized = JSON.stringify(knowledgeBaseJson);
  const unverifiedKbMatches = kbSerialized.match(/(?:asked in\s+Prelims|Prelims\s+20\d\d|GS\s*1\s+20\d\d)/gi);
  if (unverifiedKbMatches && unverifiedKbMatches.length > 0) {
    fail(
      `Pass 9: knowledge-base.json contains prohibited unverified paper citation(s): ${unverifiedKbMatches.slice(0, 5).join(', ')}`
    );
  }

  for (const ph of PHENOMENA_CATALOGUE) {
    if (ph.dataset.bundled && !PAID_TIER_SAFE_LICENCES.has(ph.dataset.licence_status)) {
      fail(
        `Pass 9: Phenomenon '${ph.id}' marks dataset.bundled=true with non-paid-safe licence_status '${ph.dataset.licence_status}'`
      );
    }
  }
  for (const tool of Object.values(DEPICTION_TOOLS)) {
    for (const ds of tool.primary_datasets) {
      if (!SOURCES[ds.source_id]) {
        fail(`Pass 9: DepictionTool '${tool.key}' dataset '${ds.name}' cites unknown source_id '${ds.source_id}'`);
      }
      if (ds.bundled_in_repo && !PAID_TIER_SAFE_LICENCES.has(ds.licence_status)) {
        fail(`Pass 9: DepictionTool '${tool.key}' bundled dataset '${ds.name}' has non-paid-safe licence '${ds.licence_status}'`);
      }
    }
  }

  const ALLOWED_PYQ_STATUS = new Set<PyqVerificationStatus>([
    'official_verified',
    'coaching_compiled_unverified',
    'unverified_needs_human_review',
  ]);
  const validPhenomenonIds = new Set(PHENOMENA_CATALOGUE.map((p) => p.id));
  const pyqList = (pyqMappingsJson as { mappings: PyqGlobeMapping[] }).mappings;
  if (!Array.isArray(pyqList) || pyqList.length === 0) {
    fail(`Pass 9: pyq-globe-mappings.json mappings must be a non-empty array`);
  }
  for (const pyq of pyqList) {
    if (!ALLOWED_PYQ_STATUS.has(pyq.verification_status)) {
      fail(`Pass 9: PYQ '${pyq.canonical_id}' invalid verification_status '${String(pyq.verification_status)}'`);
    }
    if (pyq.year === 2025 && pyq.verification_status === 'official_verified') {
      fail(`Pass 9: PYQ '${pyq.canonical_id}' (2025) cannot be official_verified without an official UPSC key`);
    }
    if (!pyq.evidence_note || pyq.evidence_note.trim().length < 10) {
      fail(`Pass 9: PYQ '${pyq.canonical_id}' missing evidence_note`);
    }
    for (const pref of pyq.place_refs) {
      validateCoordPair([pref.lat, pref.lon], `Pass 9: PYQ '${pyq.canonical_id}' place '${pref.name}'`);
      if (pref.feature_id && !allNodeIds.has(pref.feature_id)) {
        fail(`Pass 9: PYQ '${pyq.canonical_id}' unknown place_ref feature_id '${pref.feature_id}'`);
      }
    }
    for (const phId of pyq.phenomenon_ids) {
      if (!validPhenomenonIds.has(phId)) {
        fail(`Pass 9: PYQ '${pyq.canonical_id}' unknown phenomenon_id '${phId}'`);
      }
    }
    for (const lId of pyq.lesson_ids) {
      if (!AUTHORED_LESSON_IDS.has(lId)) {
        fail(`Pass 9: PYQ '${pyq.canonical_id}' unknown lesson_id '${lId}'`);
      }
    }
    for (const cId of pyq.concept_ids) {
      if (!validConceptIds.has(cId)) {
        fail(`Pass 9: PYQ '${pyq.canonical_id}' unknown concept_id '${cId}'`);
      }
    }
  }

  if (errors.length > 0) {
    console.error(`\n[validate-manifests] FAILED with ${errors.length} error(s):\n`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  const totalFeatures = featureIds.size;
  const totalAnchors = anchorIds.size;
  const totalEdges = ALL_EARTH_MODULES.reduce((acc, m) => acc + m.causal_edges.length, 0);
  const totalTypedEdges = allTypedEdges.length;
  const totalCountries = countryIds.size;

  console.log(
    `[validate-manifests] PASS (Passes 1-9) — Modules: ${ALL_EARTH_MODULES.length}, Features: ${totalFeatures}, Historical Anchors: ${totalAnchors}, Causal Edges: ${totalEdges} (Module Typed: ${moduleTypedEdges.length}), Total Typed Evidenced Edges: ${totalTypedEdges}, Families: ${LESSON_FAMILIES.length}, Lessons: ${ALL_LESSONS.length} shown + ${HELD_LESSONS.length} held, Sparks: ${ALL_SPARKS.length}, FollowOns: ${FOLLOW_ON_TOPICS.length}, LensPrompts: ${LENS_PROMPTS.length}, Phenomena: ${PHENOMENA_CATALOGUE.length} (Tools: ${DEPICTION_TOOL_KEYS.length}), CoreSamples: ${INDIA_CORE_SAMPLES.length}, HistoryEras: ${HISTORICAL_EVIDENCE_LAYERS.length}, MysteryPlaces: ${MYSTERY_PLACES.length}, PYQs: ${pyqList.length}, Country Dossiers: ${totalCountries}`
  );
}

main();
