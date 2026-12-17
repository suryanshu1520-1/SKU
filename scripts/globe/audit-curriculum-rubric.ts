import {
  ALL_EARTH_MODULES,
  CAUSAL_EDGE_LIST,
  COUNTRY_DOSSIER_REGISTRY,
  FEATURE_REGISTRY,
  HISTORICAL_ANCHOR_REGISTRY,
} from '../../src/data/earth-systems/index.ts';
import { ALL_LESSON_TYPED_EDGES, ALL_LESSONS } from '../../src/data/earth-systems/lessons/index.ts';
import { validateTypedEdgesEvidence } from '../../src/components/globe/reasoningEngine.ts';
import type {
  CausalChainStep,
  EarthSystemLayer,
  GeometryPersistence,
  SpatialFeature,
} from '../../src/types/earthSystems.ts';

interface AuditViolation {
  scope: string;
  rule: string;
  detail: string;
}

const violations: AuditViolation[] = [];
const warnings: string[] = [];

const PLACEHOLDER_REGEX =
  /\b(todo|tbd|fixme|placeholder|lorem\s+ipsum|coming\s+soon|insert\s+here|sample\s+text|dummy\s+text|fill\s+in|not\s+applicable|n\/a)\b/i;

const REPEATED_CHAR_REGEX = /(.)\1{6,}/;

const PERMANENT_EXPECTED_LAYERS = new Set<EarthSystemLayer>([
  'tectonics',
  'rivers_basins',
  'orographic',
  'relief_bathymetry',
  'historical_chokepoints',
]);

const DYNAMIC_EXPECTED_LAYERS = new Set<EarthSystemLayer>([
  'wind_belts',
  'ocean_currents',
]);

const MIN_STEP_CHARS = 15;

function addViolation(scope: string, rule: string, detail: string) {
  violations.push({ scope, rule, detail });
}

function isSubstantive(text: unknown, minLen = MIN_STEP_CHARS): { ok: boolean; reason?: string } {
  if (typeof text !== 'string') {
    return { ok: false, reason: 'value is not a string' };
  }
  const trimmed = text.trim();
  if (trimmed.length < minLen) {
    return { ok: false, reason: `length ${trimmed.length} < ${minLen} chars ("${trimmed}")` };
  }
  if (PLACEHOLDER_REGEX.test(trimmed)) {
    return { ok: false, reason: `contains placeholder/boilerplate token ("${trimmed.slice(0, 60)}")` };
  }
  if (REPEATED_CHAR_REGEX.test(trimmed)) {
    return { ok: false, reason: `contains repeated dummy characters` };
  }
  return { ok: true };
}

function normalizeStep(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

function auditCausalChain(chain: CausalChainStep | undefined, scope: string): boolean {
  if (!chain || typeof chain !== 'object') {
    addViolation(scope, '4-Step Causal Chain', 'Missing causal_chain object');
    return false;
  }

  const fields: Array<keyof CausalChainStep> = [
    'primary_planetary_driver',
    'regional_mechanism',
    'local_derivative_feature',
    'consequence',
  ];

  let allValid = true;
  const normalizedSteps = new Set<string>();

  for (const field of fields) {
    const val = chain[field];
    const check = isSubstantive(val, MIN_STEP_CHARS);
    if (!check.ok) {
      addViolation(scope, '4-Step Causal Chain', `Step '${field}' failed: ${check.reason}`);
      allValid = false;
    } else {
      const norm = normalizeStep(val);
      if (normalizedSteps.has(norm)) {
        addViolation(scope, '4-Step Causal Chain', `Duplicate step text in '${field}' (steps must be distinct)`);
        allValid = false;
      }
      normalizedSteps.add(norm);
    }
  }

  return allValid;
}

function isValidPersistence(val: unknown): val is GeometryPersistence {
  return val === 'permanent_geometry' || val === 'dynamic_state';
}

function auditFeaturePersistence(feat: SpatialFeature, modPhase: number) {
  const scope = `Feature ${feat.id}`;
  if (!isValidPersistence(feat.persistence)) {
    addViolation(scope, 'Persistence Classification', `Invalid persistence '${String(feat.persistence)}'`);
    return;
  }

  // Permanent physical strata check
  if (PERMANENT_EXPECTED_LAYERS.has(feat.layer) && feat.persistence !== 'permanent_geometry') {
    addViolation(
      scope,
      'Persistence Classification',
      `Layer '${feat.layer}' feature '${feat.name}' must be classified as 'permanent_geometry', got '${feat.persistence}'`
    );
  }

  // Dynamic atmospheric/oceanic strata check
  if (DYNAMIC_EXPECTED_LAYERS.has(feat.layer) && feat.persistence !== 'dynamic_state') {
    addViolation(
      scope,
      'Persistence Classification',
      `Layer '${feat.layer}' feature '${feat.name}' must be classified as 'dynamic_state', got '${feat.persistence}'`
    );
  }

  // Dynamic state features should expose dynamic_states or explicit dynamic mechanism notes
  if (feat.persistence === 'dynamic_state') {
    const states = feat.dynamic_states;
    const hasDynamicStates =
      states !== undefined &&
      typeof states === 'object' &&
      Object.keys(states).length > 0 &&
      Object.entries(states).every(([k, v]) => k.trim().length > 0 && isSubstantive(v, 8).ok);

    if (!hasDynamicStates) {
      if (modPhase >= 1) {
        addViolation(
          scope,
          'Dynamic State Specification',
          `Phase ${modPhase} dynamic_state feature must populate non-empty 'dynamic_states' entries`
        );
      } else {
        const mechCheck = isSubstantive(feat.mechanism_notes, 15);
        if (!mechCheck.ok) {
          addViolation(
            scope,
            'Dynamic State Specification',
            `Phase 0 dynamic_state feature lacks dynamic_states and substantive mechanism_notes`
          );
        } else {
          warnings.push(`${scope}: Phase 0 dynamic_state relies on mechanism_notes (no dynamic_states map).`);
        }
      }
    }
  }
}

function main() {
  let totalCausalChains = 0;
  let passedCausalChains = 0;
  let totalSections = 0;
  let totalFeatures = 0;
  let totalAnchors = 0;
  let totalDossiers = 0;

  const persistenceCounts: Record<GeometryPersistence, number> = {
    permanent_geometry: 0,
    dynamic_state: 0,
  };

  for (const mod of ALL_EARTH_MODULES) {
    // Audit sections
    for (const sec of mod.sections) {
      totalSections++;
      const secScope = `${mod.module_id} > Section ${sec.id}`;

      if (!isValidPersistence(sec.persistence)) {
        addViolation(secScope, 'Persistence Classification', `Invalid section persistence '${String(sec.persistence)}'`);
      } else {
        persistenceCounts[sec.persistence]++;
      }

      const summaryCheck = isSubstantive(sec.summary, 20);
      if (!summaryCheck.ok) {
        addViolation(secScope, 'Section Summary', summaryCheck.reason ?? 'invalid summary');
      }

      if (!Array.isArray(sec.causal_chains) || sec.causal_chains.length === 0) {
        addViolation(secScope, '4-Step Causal Chain', 'Section has zero causal_chains');
      } else {
        for (const item of sec.causal_chains) {
          totalCausalChains++;
          const chainScope = `${secScope} > Chain "${item.title}"`;
          if (!isValidPersistence(item.persistence)) {
            addViolation(chainScope, 'Persistence Classification', `Invalid chain persistence '${String(item.persistence)}'`);
          }
          if (auditCausalChain(item.chain, chainScope)) {
            passedCausalChains++;
          }
        }
      }
    }

    // Audit features
    for (const feat of mod.features) {
      totalFeatures++;
      const featScope = `${mod.module_id} > Feature ${feat.id}`;

      if (isValidPersistence(feat.persistence)) {
        persistenceCounts[feat.persistence]++;
      }
      auditFeaturePersistence(feat, mod.phase);

      const notesCheck = isSubstantive(feat.mechanism_notes, 15);
      if (!notesCheck.ok) {
        addViolation(featScope, 'Mechanism Notes', notesCheck.reason ?? 'invalid mechanism_notes');
      }

      totalCausalChains++;
      if (auditCausalChain(feat.causal_chain, featScope)) {
        passedCausalChains++;
      }
    }

    // Audit historical anchors
    for (const anchor of mod.historical_anchors) {
      totalAnchors++;
      const anchorScope = `${mod.module_id} > Anchor ${anchor.id}`;

      const linkCheck = isSubstantive(anchor.terrain_link, 15);
      if (!linkCheck.ok) {
        addViolation(anchorScope, 'Terrain Link', linkCheck.reason ?? 'invalid terrain_link');
      }
      if (!anchor.era_or_date || anchor.era_or_date.trim().length < 3) {
        addViolation(anchorScope, 'Historical Grounding', 'Missing era_or_date');
      }

      totalCausalChains++;
      if (auditCausalChain(anchor.causal_chain, anchorScope)) {
        passedCausalChains++;
      }
    }

    // Audit country dossiers
    for (const dossier of mod.country_dossiers ?? []) {
      totalDossiers++;
      const dScope = `${mod.module_id} > Country ${dossier.iso3} (${dossier.name})`;

      // 1. Macro Inputs
      const mi = dossier.macro_inputs;
      if (
        !mi ||
        !mi.ocean_currents?.length ||
        !mi.wind_belts?.length ||
        !mi.pressure_cells?.length ||
        !mi.tectonic_plates?.length
      ) {
        addViolation(dScope, 'Dossier Section 1 (Macro Inputs)', 'Missing one or more macro_inputs arrays');
      }

      // 2. Internal Relief & Drainage
      const ird = dossier.internal_relief_drainage;
      if (
        !ird ||
        !ird.ranges?.length ||
        !ird.passes?.length ||
        !ird.rivers_tributaries?.length ||
        !ird.plains_deserts_islands?.length
      ) {
        addViolation(
          dScope,
          'Dossier Section 2 (Internal Relief & Drainage)',
          'Missing one or more internal_relief_drainage arrays'
        );
      }

      // 3. Localized Micro-Phenomena
      if (!dossier.localized_micro_phenomena?.length) {
        addViolation(dScope, 'Dossier Section 3 (Micro-Phenomena)', 'Empty localized_micro_phenomena');
      } else {
        for (const micro of dossier.localized_micro_phenomena) {
          const check = isSubstantive(micro, 10);
          if (!check.ok) {
            addViolation(dScope, 'Dossier Section 3 (Micro-Phenomena)', `Weak entry: ${check.reason}`);
          }
        }
      }

      // 4. Economy & Ecology Link
      const ecoCheck = isSubstantive(dossier.economy_ecology_link, 30);
      if (!ecoCheck.ok) {
        addViolation(dScope, 'Dossier Section 4 (Economy & Ecology Link)', ecoCheck.reason ?? 'too short');
      }

      // 5. Historical Memory Anchors
      if (!dossier.historical_memory_anchors?.length) {
        addViolation(dScope, 'Dossier Section 5 (Historical Memory)', 'No historical_memory_anchors provided');
      } else {
        for (const mem of dossier.historical_memory_anchors) {
          totalCausalChains++;
          const memScope = `${dScope} > Memory "${mem.title}"`;
          if (!mem.era_or_date || mem.era_or_date.trim().length < 3) {
            addViolation(memScope, 'Historical Grounding', 'Missing era_or_date');
          }
          if (auditCausalChain(mem.causal_chain, memScope)) {
            passedCausalChains++;
          }
        }
      }
    }
  }

  // Country dossier batch size rule (8-12 neighboring sovereign countries)
  const dossierCount = Object.keys(COUNTRY_DOSSIER_REGISTRY).length;
  if (dossierCount < 8 || dossierCount > 12) {
    addViolation(
      'PHASE4_DOSSIERS',
      'Country Batch Size',
      `Expected 8-12 neighboring country dossiers, found ${dossierCount}`
    );
  }

  // Phase 0..4 structural coverage rubric
  const phase0 = ALL_EARTH_MODULES.find((m) => m.phase === 0);
  if (!phase0 || phase0.sections.length < 6) {
    addViolation('PHASE0', 'Curriculum Scope', 'Phase 0 must cover all 6 planetary physics domains');
  }

  const phase1 = ALL_EARTH_MODULES.find((m) => m.phase === 1);
  if (!phase1 || phase1.sections.length < 5) {
    addViolation('PHASE1', 'Curriculum Scope', 'Phase 1 (LOD 0) must cover all 5 oceans');
  } else {
    const oceanNames = phase1.sections.map((s) => s.title.toLowerCase()).join(' | ');
    for (const ocean of ['pacific', 'atlantic', 'indian', 'southern', 'arctic']) {
      if (!oceanNames.includes(ocean)) {
        addViolation('PHASE1', 'Curriculum Scope', `Phase 1 missing explicit section for ${ocean} ocean`);
      }
    }
  }

  const phase2 = ALL_EARTH_MODULES.find((m) => m.phase === 2);
  if (!phase2 || phase2.sections.length < 3) {
    addViolation('PHASE2', 'Curriculum Scope', 'Phase 2 (LOD 1) must cover macro-realm skeleton, rain shadows, and passes');
  }

  const phase3 = ALL_EARTH_MODULES.find((m) => m.phase === 3);
  if (!phase3 || phase3.features.length < 15) {
    addViolation('PHASE3', 'Curriculum Scope', 'Phase 3 (LOD 2) must cover transboundary Asian basins + references');
  }

  // Graph connectivity check: ensure dual-output contract has valid node links
  const allNodeIds = new Set<string>([
    ...Object.keys(FEATURE_REGISTRY),
    ...Object.keys(HISTORICAL_ANCHOR_REGISTRY),
  ]);
  let unresolvedEdges = 0;
  for (const edge of CAUSAL_EDGE_LIST) {
    if (!allNodeIds.has(edge.source) || !allNodeIds.has(edge.target)) {
      unresolvedEdges++;
      addViolation(
        'CAUSAL_GRAPH',
        'Dual-Output Contract',
        `Unresolved edge ${edge.source} -> ${edge.relation} -> ${edge.target}`
      );
    }
  }

  // TypedCausalEdge Evidence Gate audit across cross-disciplinary lessons
  const evidenceViolations = validateTypedEdgesEvidence(ALL_LESSON_TYPED_EDGES);
  for (const evErr of evidenceViolations) {
    addViolation('EVIDENCE_GATE', 'Typed Causal Provenance', evErr);
  }

  // Print structured audit summary
  console.log('====================================================================');
  console.log('  TARK UNIFIED EARTH-SYSTEMS CURRICULUM RUBRIC AUDIT');
  console.log('====================================================================');
  console.log(`Modules Audited         : ${ALL_EARTH_MODULES.length}`);
  console.log(`Curriculum Sections     : ${totalSections}`);
  console.log(`Spatial Features        : ${totalFeatures}`);
  console.log(`Historical Anchors      : ${totalAnchors}`);
  console.log(`Country Dossiers (LOD3) : ${totalDossiers} (required: 8-12)`);
  console.log(`Causal Graph Edges      : ${CAUSAL_EDGE_LIST.length} (unresolved: ${unresolvedEdges})`);
  console.log(`Cross-Subject Lessons   : ${ALL_LESSONS.length} (${ALL_LESSON_TYPED_EDGES.length} typed evidenced edges)`);
  console.log(
    `4-Step Causal Chains    : ${passedCausalChains}/${totalCausalChains} passed (>=${MIN_STEP_CHARS} chars/step, distinct, no placeholders)`
  );
  console.log(
    `Persistence Split       : permanent_geometry=${persistenceCounts.permanent_geometry}, dynamic_state=${persistenceCounts.dynamic_state}`
  );
  console.log(`Warnings                : ${warnings.length}`);
  console.log(`Violations              : ${violations.length}`);
  console.log('--------------------------------------------------------------------');

  if (warnings.length > 0) {
    console.log('\nWARNINGS:');
    for (const w of warnings) {
      console.log(`  [WARN] ${w}`);
    }
  }

  if (violations.length > 0) {
    console.error('\nRUBRIC VIOLATIONS:');
    for (const v of violations) {
      console.error(`  [FAIL] [${v.rule}] ${v.scope}: ${v.detail}`);
    }
    console.log('====================================================================');
    process.exit(1);
  }

  console.log('RESULT: PASS — All Phase 0-4 modules satisfy causal-chain & persistence rubrics.');
  console.log('====================================================================');
}

main();
