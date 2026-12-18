import { validateTypedEdgesEvidence } from '../../components/globe/reasoningEngine';
import type {
  FollowOnTopicSpec,
  LessonAuthoringMeta,
  LessonDefinition,
  LessonMasterclassSpec,
  LessonSparkDefinition,
  TutorLessonTemplate,
} from '../../types/earthSystems';

export type {
  FollowOnTopicSpec,
  LessonAuthoringMeta,
  LessonMasterclassSpec,
  LessonSparkDefinition,
  TutorLessonTemplate,
};

export interface AuthoredLessonValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Pure validator for tutor- and curriculum-authored Lessons and Sparks.
 * Checks scene counts, node/edge referential integrity, non-physical evidence & dates,
 * and Mains prompt presence.
 */
export function validateAuthoredLesson(
  lesson: LessonDefinition | LessonSparkDefinition
): AuthoredLessonValidationResult {
  const errors: string[] = [];

  if (!lesson.id || !lesson.id.trim()) errors.push('Missing lesson id');
  if (!lesson.title || lesson.title.trim().length < 4) errors.push('Missing or too-short lesson title');
  if (!lesson.short_name || !lesson.short_name.trim()) errors.push('Missing lesson short_name');
  if (!lesson.family) errors.push('Missing lesson family');
  if (!lesson.region || !lesson.region.trim()) errors.push('Missing lesson region');
  if (!lesson.hook_stat || lesson.hook_stat.trim().length < 10) {
    errors.push('Missing or too-short hook_stat');
  }
  if (typeof lesson.minutes !== 'number' || Number.isNaN(lesson.minutes) || lesson.minutes <= 0) {
    errors.push('minutes must be a positive number');
  }

  const isSpark = lesson.format === 'spark';
  const scenes = Array.isArray(lesson.scenes) ? lesson.scenes : [];

  if (isSpark) {
    if (scenes.length < 1 || scenes.length > 3) {
      errors.push(`Spark '${lesson.id}' must contain 1–3 scenes (found ${scenes.length})`);
    }
  } else if (scenes.length < 6) {
    errors.push(`Lesson '${lesson.id}' must contain >= 6 scenes (found ${scenes.length})`);
  }

  const sceneIds = new Set<string>();
  for (const scene of scenes) {
    if (!scene.id || !scene.id.trim()) {
      errors.push(`Scene missing id in '${lesson.id}'`);
    } else if (sceneIds.has(scene.id)) {
      errors.push(`Duplicate scene id '${scene.id}' in '${lesson.id}'`);
    } else {
      sceneIds.add(scene.id);
    }

    if (!scene.title || !scene.title.trim()) {
      errors.push(`Scene '${scene.id}' missing title`);
    }
    if (!scene.narration || scene.narration.trim().length < 15) {
      errors.push(`Scene '${scene.id}' narration must be >= 15 characters`);
    }
    if (
      !scene.camera ||
      typeof scene.camera.lat !== 'number' ||
      scene.camera.lat < -90 ||
      scene.camera.lat > 90 ||
      typeof scene.camera.lon !== 'number' ||
      scene.camera.lon < -180 ||
      scene.camera.lon > 180 ||
      typeof scene.camera.distance !== 'number' ||
      scene.camera.distance <= 0
    ) {
      errors.push(`Scene '${scene.id}' has invalid camera coordinates or distance`);
    }
    if (!Array.isArray(scene.layers) || scene.layers.length === 0) {
      errors.push(`Scene '${scene.id}' must specify at least one globe layer`);
    }
  }

  const nodes = Array.isArray(lesson.nodes) ? lesson.nodes : [];
  const nodeIds = new Set<string>();
  for (const node of nodes) {
    if (!node.id || !node.id.trim()) {
      errors.push(`Node missing id in '${lesson.id}'`);
    } else if (nodeIds.has(node.id)) {
      errors.push(`Duplicate node id '${node.id}' in '${lesson.id}'`);
    } else {
      nodeIds.add(node.id);
    }
  }

  const edges = Array.isArray(lesson.edges) ? lesson.edges : [];
  const edgeIds = new Set<string>();
  for (const edge of edges) {
    if (!edge.id || !edge.id.trim()) {
      errors.push(`Edge missing id in '${lesson.id}'`);
    } else if (edgeIds.has(edge.id)) {
      errors.push(`Duplicate edge id '${edge.id}' in '${lesson.id}'`);
    } else {
      edgeIds.add(edge.id);
    }

    if (nodes.length > 0) {
      if (!nodeIds.has(edge.source)) {
        errors.push(`Edge '${edge.id}' has unresolved source node '${edge.source}'`);
      }
      if (!nodeIds.has(edge.target)) {
        errors.push(`Edge '${edge.id}' has unresolved target node '${edge.target}'`);
      }
    }
  }

  if (edges.length > 0) {
    const evidenceErrors = validateTypedEdgesEvidence(edges);
    errors.push(...evidenceErrors);
  }

  if (!isSpark) {
    const mp = lesson.mains_prompt;
    if (!mp) {
      errors.push(`Lesson '${lesson.id}' missing required mains_prompt`);
    } else {
      if (!mp.question || mp.question.trim().length < 15) {
        errors.push(`Lesson '${lesson.id}' mains_prompt.question too short or missing`);
      }
      if (typeof mp.word_limit !== 'number' || mp.word_limit <= 0) {
        errors.push(`Lesson '${lesson.id}' mains_prompt.word_limit must be > 0`);
      }
      if (!Array.isArray(mp.key_points) || mp.key_points.length < 2) {
        errors.push(`Lesson '${lesson.id}' mains_prompt.key_points must contain >= 2 points`);
      }
    }
  } else if (lesson.mains_prompt) {
    if (!lesson.mains_prompt.question || lesson.mains_prompt.question.trim().length < 15) {
      errors.push(`Spark '${lesson.id}' mains_prompt.question too short`);
    }
    if (!Array.isArray(lesson.mains_prompt.key_points) || lesson.mains_prompt.key_points.length === 0) {
      errors.push(`Spark '${lesson.id}' mains_prompt.key_points cannot be empty when provided`);
    }
  }

  if (lesson.authoring) {
    if (typeof lesson.authoring.version !== 'number' || lesson.authoring.version < 1) {
      errors.push(`Lesson '${lesson.id}' authoring.version must be >= 1`);
    }
    if (!lesson.authoring.evidence_checked_at || !lesson.authoring.evidence_checked_at.trim()) {
      errors.push(`Lesson '${lesson.id}' authoring.evidence_checked_at is required`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Starter templates for tutor-authored Lessons, Sparks, and Masterclasses.
 * Each template enforces Tark's four-subject causal structure and evidence gate.
 */
export const TUTOR_LESSON_TEMPLATES: readonly TutorLessonTemplate[] = [
  {
    format: 'lesson',
    family: 'shared_water',
    title: 'Four-Subject Case Study Template (Physical · History · Polity · Economy)',
    region: 'India / Target Basin or Corridor',
    nodes: [
      {
        id: 'tpl_node_physical',
        label: 'Physical Driver (Relief / Monsoon)',
        discipline: 'physical',
        lat: 24.8,
        lon: 87.93,
        feature_ref: 'feat_sw_monsoon',
        summary: 'Specify the permanent terrain barrier or seasonal atmospheric/oceanic driver.',
      },
      {
        id: 'tpl_node_history',
        label: 'Historical Juncture (Treaty / Partition / Edict)',
        discipline: 'history',
        lat: 24.8,
        lon: 87.93,
        summary: 'Specify the dated historical turning point anchoring territorial or resource claims.',
      },
      {
        id: 'tpl_node_polity',
        label: 'Constitutional / Statutory Mechanism',
        discipline: 'polity',
        lat: 28.61,
        lon: 77.21,
        summary: 'Cite the governing constitutional article, schedule, or statutory authority.',
      },
      {
        id: 'tpl_node_economy',
        label: 'Economic / Livelihood Stake',
        discipline: 'economy',
        lat: 22.57,
        lon: 88.36,
        summary: 'Quantify agricultural, industrial, energy, or port livelihoods affected.',
      },
    ],
    edges: [
      {
        id: 'tpl_edge_phys_econ',
        source: 'tpl_node_physical',
        relation: 'supplies_seasonal_resource_to',
        target: 'tpl_node_economy',
        kind: 'enables',
        from_discipline: 'physical',
        to_discipline: 'economy',
        strength: 'necessary',
        valid_from: 1947,
        confidence: 'textbook',
        evidence: [
          {
            source_id: 'src_ncert_india_physical',
            span: 'Baseline physical geography dependency',
            kind: 'textbook',
          },
        ],
        summary: 'Physical seasonality governs downstream economic capacity.',
      },
      {
        id: 'tpl_edge_hist_polity',
        source: 'tpl_node_history',
        relation: 'framed_statutory_jurisdiction_of',
        target: 'tpl_node_polity',
        kind: 'causes',
        from_discipline: 'history',
        to_discipline: 'polity',
        strength: 'necessary',
        valid_from: 1950,
        confidence: 'established',
        evidence: [
          {
            source_id: 'src_constitution_india_water',
            span: 'Constitutional allocation of Union and State powers',
            kind: 'primary',
          },
        ],
        summary: 'Historical boundary or treaty shifts require constitutional dispute/implementation architecture.',
      },
      {
        id: 'tpl_edge_polity_econ',
        source: 'tpl_node_polity',
        relation: 'regulates_allocation_for',
        target: 'tpl_node_economy',
        kind: 'governs',
        from_discipline: 'polity',
        to_discipline: 'economy',
        strength: 'necessary',
        valid_from: 1956,
        confidence: 'established',
        evidence: [
          {
            source_id: 'src_iswda_1956',
            span: 'Statutory allocation or tribunal award framework',
            kind: 'primary',
          },
        ],
        summary: 'Statutory and constitutional rules allocate scarce resources across competing users.',
      },
    ],
    scenes: [
      {
        id: 'tpl_s1_hook',
        title: '1 · Hook & Problem Statement',
        narration: 'State one concrete, dated hook statistic tying geography to present policy stakes.',
        camera: { lat: 23.0, lon: 80.0, distance: 2.3 },
        time: { stop: 'modern', year: 2026, month: 6, enso: 'neutral', sea_level_m: 0 },
        layers: ['relief_bathymetry', 'rivers_basins'],
        highlight: ['feat_sw_monsoon'],
      },
      {
        id: 'tpl_s2_predict',
        title: '2 · Predict Before Reveal',
        narration: 'Prompt the learner to predict the location, timing, line, or split before revealing data.',
        camera: { lat: 23.0, lon: 80.0, distance: 2.2 },
        time: { stop: 'modern', year: 2026, month: 7, enso: 'neutral', sea_level_m: 0 },
        layers: ['relief_bathymetry', 'wind_belts'],
        highlight: ['feat_sw_monsoon'],
      },
      {
        id: 'tpl_s3_physical_break',
        title: '3 · Physical Mechanism & Break-It',
        narration: 'Explain the terrain or climate engine and test removing the pivotal causal node.',
        camera: { lat: 24.5, lon: 82.0, distance: 2.1 },
        time: { stop: 'modern', year: 2026, month: 7, enso: 'neutral', sea_level_m: 0 },
        layers: ['relief_bathymetry', 'orographic'],
        highlight: ['feat_himalayas_barrier'],
        active_break_node: 'tpl_node_physical',
      },
      {
        id: 'tpl_s4_history',
        title: '4 · History With Evidence & Dates',
        narration: 'Rewind on the time ladder to show the dated epigraphic, colonial, or treaty turning point.',
        camera: { lat: 24.5, lon: 85.0, distance: 2.1 },
        time: { stop: 'history', year: 1947, month: 8, enso: 'neutral', sea_level_m: 0 },
        layers: ['relief_bathymetry', 'historical_chokepoints'],
        highlight: [],
      },
      {
        id: 'tpl_s5_polity',
        title: '5 · Who Decides? (Polity & Governance)',
        narration: 'Map Union vs State jurisdiction, Schedules V/VI, Art. 262/253/371, or statutory bodies.',
        camera: { lat: 28.6, lon: 77.2, distance: 2.2 },
        time: { stop: 'modern', year: 2024, month: 1, enso: 'neutral', sea_level_m: 0 },
        layers: ['relief_bathymetry'],
        highlight: [],
      },
      {
        id: 'tpl_s6_economy_recall',
        title: '6 · Economy & Mains Synthesis',
        narration: 'Connect crop, mineral, or port stakes to a timed 150-word UPSC Mains synthesis prompt.',
        camera: { lat: 22.6, lon: 88.3, distance: 2.2 },
        time: { stop: 'this_month', year: 2026, month: 12, enso: 'neutral', sea_level_m: 0 },
        layers: ['relief_bathymetry', 'rivers_basins'],
        highlight: [],
      },
    ],
    mains_prompt: {
      question:
        'Examine how physical geography, historical boundary/institutional inheritance, and constitutional federalism shape resource governance in the study region. (150 words)',
      word_limit: 150,
      key_points: [
        'Physical driver (relief, monsoon seasonality, or oceanic circulation) setting resource supply.',
        'Dated historical turning point and constitutional/statutory resolution mechanism.',
        'Economic livelihood trade-offs across competing regions or sectors.',
      ],
    },
    authoring: {
      version: 1,
      author_role: 'tutor',
      evidence_checked_at: '2026-12-17',
      tags: ['template', 'four-subject', 'upsc-gs'],
    },
  },
  {
    format: 'spark',
    family: 'chokepoints',
    title: 'Three-Scene Daily Spark Template (Hook · Predict · Reveal)',
    region: 'India / Global Chokepoint or Phenomenon',
    nodes: [
      {
        id: 'tpl_spark_driver',
        label: 'Primary Geographic Driver',
        discipline: 'physical',
        lat: 26.57,
        lon: 56.25,
        summary: 'Core physical constriction or atmospheric driver.',
      },
      {
        id: 'tpl_spark_stake',
        label: 'Strategic / Economic Consequence',
        discipline: 'economy',
        lat: 25.29,
        lon: 60.64,
        summary: 'Direct trade, energy, or climate exposure for India.',
      },
    ],
    edges: [
      {
        id: 'tpl_spark_edge_1',
        source: 'tpl_spark_driver',
        relation: 'constrains_maritime_transit_for',
        target: 'tpl_spark_stake',
        kind: 'constrains',
        from_discipline: 'physical',
        to_discipline: 'economy',
        strength: 'necessary',
        valid_from: 1973,
        confidence: 'established',
        evidence: [
          {
            source_id: 'src_eia_world_chokepoints',
            span: 'Chokepoint channel width and global transit share',
            kind: 'primary',
          },
        ],
        summary: 'Narrow geographic pinch points concentrate maritime energy and trade risk.',
      },
    ],
    scenes: [
      {
        id: 'tpl_spark_s1_hook',
        title: '1 · Daily Hook',
        narration: 'Introduce the phenomenon or chokepoint with one verified anchor statistic and camera fly-to.',
        camera: { lat: 26.57, lon: 56.25, distance: 2.0 },
        time: { stop: 'this_month', year: 2026, month: 12, enso: 'neutral', sea_level_m: 0 },
        layers: ['relief_bathymetry', 'historical_chokepoints'],
        highlight: [],
      },
      {
        id: 'tpl_spark_s2_predict',
        title: '2 · One Prediction',
        narration: 'Pose one focused prediction prompt (pin, month, line, or break-node) before revealing.',
        camera: { lat: 26.0, lon: 58.0, distance: 2.1 },
        time: { stop: 'this_month', year: 2026, month: 12, enso: 'neutral', sea_level_m: 0 },
        layers: ['relief_bathymetry', 'historical_chokepoints'],
        highlight: [],
      },
      {
        id: 'tpl_spark_s3_reveal',
        title: '3 · Evidence-Gated Reveal',
        narration: 'Reveal the causal link with its primary citation and direct link to the full flagship lesson.',
        camera: { lat: 25.3, lon: 60.6, distance: 2.2 },
        time: { stop: 'this_month', year: 2026, month: 12, enso: 'neutral', sea_level_m: 0 },
        layers: ['relief_bathymetry', 'ocean_currents', 'historical_chokepoints'],
        highlight: [],
      },
    ],
    mains_prompt: {
      question: 'Assess India’s strategic vulnerability and bypass options around maritime chokepoints. (150 words)',
      word_limit: 150,
      key_points: [
        'Tectonic/bathymetric constraint creating the chokepoint.',
        'India’s energy, diaspora, and port-corridor diversification.',
      ],
    },
    authoring: {
      version: 1,
      author_role: 'tutor',
      evidence_checked_at: '2026-12-17',
      tags: ['template', 'spark', '3-minute'],
    },
  },
];
