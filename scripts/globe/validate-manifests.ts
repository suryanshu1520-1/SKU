import { ALL_EARTH_MODULES } from '../../src/data/earth-systems/index.ts';
import { ALL_LESSON_TYPED_EDGES, ALL_LESSONS } from '../../src/data/earth-systems/lessons/index.ts';
import { HISTORICAL_EVIDENCE_LAYERS } from '../../src/data/earth-systems/historicalEvidence.ts';
import { SOURCES } from '../../src/data/earth-systems/sources.ts';
import { validateTypedEdgesEvidence } from '../../src/components/globe/reasoningEngine.ts';
import type {
  CausalChainStep,
  EarthSystemLayer,
  EarthSystemsManifestModule,
  GeometryPersistence,
  GeometryPrimitiveType,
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
  for (const lesson of ALL_LESSONS) {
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
    `[validate-manifests] PASS — Modules: ${ALL_EARTH_MODULES.length}, Features: ${totalFeatures}, Historical Anchors: ${totalAnchors}, Causal Edges: ${totalEdges}, Typed Evidenced Edges: ${totalTypedEdges}, Lessons: ${ALL_LESSONS.length}, Country Dossiers: ${totalCountries}`
  );
}

main();
