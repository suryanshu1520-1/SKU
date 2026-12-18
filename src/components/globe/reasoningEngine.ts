import { LESSON_PREDICTION_ANSWERS } from '../../data/earth-systems/lessons/predictionAnswers';
import { SOURCES } from '../../data/earth-systems/sources';
import type {
  CounterfactualWalkResult,
  PredictionAnswerEntry,
  PredictionAutopsyEntry,
  ScenePrompt,
  Strength,
  TypedCausalEdge,
} from '../../types/earthSystems';
import { sampleElevNorm, type ElevGrid } from './geoMath';

/**
 * Deterministic Break-the-Earth counterfactual walk (Tark Reasoning Engine).
 * Never uses LLM calls or climate physics simulation — strictly propagates dependency
 * failures across curated TypedCausalEdges:
 *   - breaking a node with a `necessary` outbound edge -> downstream target FAILS
 *   - breaking a node with a `contributing` outbound edge -> downstream target WEAKENS
 */
export function breakTheEarth(
  removedNodeIds: string[],
  edges: readonly TypedCausalEdge[],
  options?: {
    suppressedEdgeIds?: string[];
    activeContestedTheoryId?: string;
  }
): CounterfactualWalkResult {
  const removed = new Set(removedNodeIds);
  const suppressed = new Set(options?.suppressedEdgeIds ?? []);
  const failed = new Set<string>();
  const weakened = new Set<string>();
  const disruptedEdges: CounterfactualWalkResult['disruptedEdges'] = [];
  const seenEdges = new Set<string>();

  // Filter out purely contesting meta-edges or suppressed hypotheses
  const activeEdges = edges.filter((e) => {
    if (e.kind === 'contests') return false;
    if (suppressed.has(e.id)) return false;
    if (options?.activeContestedTheoryId && e.contested_by?.includes(options.activeContestedTheoryId)) {
      return false;
    }
    return true;
  });

  // Frontier tracks nodes whose upstream support just vanished or failed
  const frontier = new Set<string>(removedNodeIds);

  let guard = 0;
  while (frontier.size > 0 && guard < 32) {
    guard += 1;
    const nextFrontier = new Set<string>();

    for (const src of frontier) {
      const srcFailed = removed.has(src) || failed.has(src);
      for (const edge of activeEdges) {
        if (edge.source !== src) continue;
        if (removed.has(edge.target)) continue;

        const targetEffect: 'failed' | 'weakened' =
          srcFailed && edge.strength === 'necessary' ? 'failed' : 'weakened';

        if (!seenEdges.has(edge.id)) {
          seenEdges.add(edge.id);
          disruptedEdges.push({
            edgeId: edge.id,
            target: edge.target,
            strength: edge.strength,
            effect: targetEffect,
          });
        }

        if (targetEffect === 'failed') {
          if (!failed.has(edge.target)) {
            failed.add(edge.target);
            weakened.delete(edge.target);
            nextFrontier.add(edge.target);
          }
        } else if (!failed.has(edge.target) && !weakened.has(edge.target)) {
          weakened.add(edge.target);
          nextFrontier.add(edge.target);
        }
      }
    }

    frontier.clear();
    for (const n of nextFrontier) frontier.add(n);
  }

  const failedList = Array.from(failed);
  const weakenedList = Array.from(weakened);

  const summary =
    removedNodeIds.length === 0
      ? 'All physical and institutional links active.'
      : `Removing ${removedNodeIds.length} node(s) failed ${failedList.length} downstream dependency link(s) and weakened ${weakenedList.length} secondary node(s).`;

  return {
    removedNodeIds: Array.from(removed),
    failedNodeIds: failedList,
    weakenedNodeIds: weakenedList,
    disruptedEdges,
    summary,
    disclaimer:
      'Reasoning practice only: deterministic graph walk over curated textbook dependencies, not a climate or policy forecast.',
  };
}

/**
 * Validates TypedCausalEdge[] evidence and temporal provenance rules:
 *   1. Non-physical edges (from/to discipline in history, polity, economy) MUST carry >= 1 Evidence item AND valid_from year.
 *   2. Every Evidence.source_id MUST resolve in SOURCES registry.
 *   3. Contested edges should point to contested_by rival IDs or explicit evidence.
 */
export function validateTypedEdgesEvidence(edges: readonly TypedCausalEdge[]): string[] {
  const errors: string[] = [];
  for (const edge of edges) {
    const isPhysicalOnly = edge.from_discipline === 'physical' && edge.to_discipline === 'physical';
    if (!edge.id || !edge.id.trim()) {
      errors.push(`TypedCausalEdge ${edge.source}->${edge.target} missing id`);
    }
    if (!isPhysicalOnly) {
      if (!Array.isArray(edge.evidence) || edge.evidence.length === 0) {
        errors.push(`TypedCausalEdge '${edge.id}' crosses non-physical discipline (${edge.from_discipline}->${edge.to_discipline}) without evidence[]`);
      }
      if (typeof edge.valid_from !== 'number' || Number.isNaN(edge.valid_from)) {
        errors.push(`TypedCausalEdge '${edge.id}' non-physical edge missing numeric astronomical valid_from year`);
      }
    }
    if (typeof edge.valid_from === 'number' && typeof edge.valid_to === 'number' && edge.valid_to < edge.valid_from) {
      errors.push(`TypedCausalEdge '${edge.id}' has valid_to (${edge.valid_to}) < valid_from (${edge.valid_from})`);
    }
    for (const ev of edge.evidence ?? []) {
      if (!SOURCES[ev.source_id]) {
        errors.push(`TypedCausalEdge '${edge.id}' cites unknown source_id '${ev.source_id}'`);
      }
    }
  }
  return errors;
}

export interface PredictionSubmission {
  shadedMonths?: number[];
  pickedPin?: [number, number];
  drawnLine?: [number, number][];
  chosenNodeId?: string;
  allocations?: { indiaPct: number; bangladeshPct: number };
}

export interface PredictionEvaluation {
  correct: boolean;
  scorePct: number;
  truthSummary: string;
  gapNote: string;
  misconceptionConceptId?: string;
}

/** Canonical truth answers keyed by ScenePrompt.answer_ref. */
export const PREDICTION_ANSWERS: Record<string, PredictionAnswerEntry> = {
  'ans_farakka_lean_months': {
    months: [3, 4, 5],
    truthSummary:
      'In the treaty’s 1949–88 averages (Annexure II), flow first drops below 75,000 cusecs on 1–10 March (74,419) and stays below it until 11–20 May (73,590). January and February stay above it.',
    misconceptionConceptId: 'monsoon',
    matchNote: 'Exact match: the squeeze runs from March to mid-May.',
    gapExplanation:
      'January (about 90,000–1,07,500 cusecs) and February (about 79,000–86,000) are dry but still above 75,000, so India takes its full 40,000 then. The squeeze runs from March to mid-May.',
  },
  'ans_farakka_break_node': {
    nodeId: 'node_farakka_barrage',
    truthSummary:
      'Without the barrage nothing raises the river to feed the Feeder Canal, so the Bhagirathi–Hooghly loses its dry-season supply while more water stays in the Padma.',
    misconceptionConceptId: 'river-floodplain',
    gapExplanation:
      'The Himalaya and the Joint Rivers Commission do not divert water. Only the barrage pond lifts the Ganga high enough to send up to 40,000 cusecs down the Feeder Canal.',
  },
  'ans_farakka_jrc_allocate': {
    indiaShareRange: [46, 54],
    truthSummary:
      'At 65,000 cusecs Annexure I gives 50:50, but between 11 March and 10 May each side is guaranteed 35,000 cusecs in alternate 10-day periods. So a late-March period splits 35,000 : 30,000 one way or the other (India 46–54%).',
    misconceptionConceptId: 'tides-deltas',
    gapExplanation:
      'India’s full 40,000 applies only at 75,000 cusecs or more. At 65,000 neither side can get it: the formula and the alternate guarantee keep each share between 30,000 and 35,000.',
  },
  'ans_cauvery_sw_monsoon_pin': {
    pin: [12.38, 75.49],
    matchNote: 'Your pin is within the tolerance of Talakaveri, the Kaveri’s source.',
    truthSummary: 'Talakaveri in Kodagu (Western Ghats, Karnataka) captures the heavy June–September SW monsoon feeding Kabini, Hemavati and Harangi.',
    misconceptionConceptId: 'orographic-rain',
    gapExplanation:
      'Karnataka reservoirs fill during the SW monsoon (Jun–Sep), whereas lower delta Tamil Nadu (Thanjavur) relies primarily on the Oct–Dec NE monsoon — creating a two-calendar mismatch.',
  },
  'ans_air_worst_months': {
    months: [11, 12, 1],
    truthSummary:
      'In CAQM’s monthly averages for 2018–2025, only November (about 347), December (about 335) and January (about 315) average “Very Poor” (above 300). October is “Poor” (about 228). July to September are the cleanest.',
    misconceptionConceptId: 'lapse-rate',
    matchNote: 'Exact match: November, December and January.',
    gapExplanation:
      'The farm fires end by late November, yet December and January stay nearly as bad. The winter weather, not only the smoke, keeps the air dirty.',
  },
  'ans_air_smoke_source': {
    pin: [30.3, 75.4],
    matchNote: 'Your pin is in the paddy fields of Punjab, upwind of Delhi.',
    truthSummary:
      'Most farm fires burn in Punjab’s paddy fields, north-west of Delhi: 7,206 of the 7,682 counted in 2026. After the monsoon the light winds blow from the north-west, towards Delhi.',
    misconceptionConceptId: 'monsoon',
    gapExplanation:
      'Look upwind. After the monsoon withdraws, Delhi’s light winds come mostly from the north-west, across Punjab and Haryana.',
  },
  'ans_air_break_cause': {
    nodeId: 'node_air_winter_lid',
    truthSummary:
      'Only the winter lid is necessary. Switch off every farm fire and November still has a shallow, stagnant boundary layer trapping Delhi’s own emissions, which is why December and January stay “Very Poor” after the fires stop.',
    misconceptionConceptId: 'lapse-rate',
    gapExplanation:
      'Smoke adds to the peak, but its share is contested (from about 10% to over 50% on single days). The weather lid acts every winter, with or without fires.',
  },
  'ans_cauvery_break_monsoon': {
    nodeId: 'node_cauvery_sw_monsoon',
    truthSummary: 'A failed June–September SW monsoon starves Karnataka upland storage (KRS/Kabini), tightening SC 2018 monthly releases to Biligundlu and Mettur.',
    misconceptionConceptId: 'rain-shadow',
    gapExplanation:
      'Even before October’s NE monsoon reaches Tamil Nadu, summer paddy (Kuruvai) depends directly on upland Western Ghats rainfall crossing the border at Biligundlu.',
  },
  ...LESSON_PREDICTION_ANSWERS,
};

function wrapDeltaLon(dLon: number): number {
  let d = (((dLon + 180) % 360) + 360) % 360 - 180;
  if (d === -180 && dLon > 0) d = 180;
  return d;
}

function polylineLengthDeg(line: readonly [number, number][]): number {
  let total = 0;
  for (let i = 0; i < line.length - 1; i += 1) {
    const dLat = line[i + 1][0] - line[i][0];
    const dLon = wrapDeltaLon(line[i + 1][1] - line[i][1]);
    total += Math.hypot(dLat, dLon);
  }
  return total;
}

function pointToSegmentDistDeg(
  pt: [number, number],
  a: [number, number],
  b: [number, number]
): number {
  const dLat = b[0] - a[0];
  const dLon = wrapDeltaLon(b[1] - a[1]);
  const midLon = a[1] + dLon / 2;
  const aLat = a[0];
  const aLon = -dLon / 2;
  const ptLat = pt[0];
  const ptLon = wrapDeltaLon(pt[1] - midLon);

  const lenSq = dLat * dLat + dLon * dLon;
  if (lenSq === 0) return Math.hypot(ptLat - aLat, ptLon - aLon);
  const t = Math.max(0, Math.min(1, ((ptLat - aLat) * dLat + (ptLon - aLon) * dLon) / lenSq));
  return Math.hypot(ptLat - (aLat + t * dLat), ptLon - (aLon + t * dLon));
}

function pointToPolylineDistDeg(
  pt: [number, number],
  polyline: readonly [number, number][]
): number {
  if (polyline.length === 0) return Number.POSITIVE_INFINITY;
  if (polyline.length === 1) {
    return Math.hypot(pt[0] - polyline[0][0], wrapDeltaLon(pt[1] - polyline[0][1]));
  }
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < polyline.length - 1; i += 1) {
    const d = pointToSegmentDistDeg(pt, polyline[i], polyline[i + 1]);
    if (d < best) best = d;
  }
  return best;
}

export function evaluatePrediction(prompt: ScenePrompt, sub: PredictionSubmission): PredictionEvaluation {
  const ans = PREDICTION_ANSWERS[prompt.answer_ref];
  if (!ans) {
    // No answer key means nothing to score against: never award a match
    return {
      correct: false,
      scorePct: 0,
      truthSummary: 'This prompt has no answer key yet, so it cannot be scored.',
      gapNote: 'Compare your prediction with the evidence cited in the next scene.',
    };
  }

  if (prompt.kind === 'shade-months' && ans.months) {
    const picked = new Set(sub.shadedMonths ?? []);
    const truth = new Set(ans.months);
    let hits = 0;
    for (const m of truth) if (picked.has(m)) hits += 1;
    let falsePositives = 0;
    for (const m of picked) if (!truth.has(m)) falsePositives += 1;
    const score = Math.max(0, Math.round(((hits - falsePositives * 0.5) / truth.size) * 100));
    const exact = hits === truth.size && falsePositives === 0;
    return {
      correct: exact || score >= 70,
      scorePct: score,
      truthSummary: ans.truthSummary,
      gapNote: exact
        ? ans.matchNote ?? 'Exact match.'
        : `You shaded ${picked.size} month(s); key gap: ${ans.gapExplanation}`,
      misconceptionConceptId: exact ? undefined : ans.misconceptionConceptId,
    };
  }

  if (prompt.kind === 'remove-node' && ans.nodeId) {
    const ok = sub.chosenNodeId === ans.nodeId;
    return {
      correct: ok,
      scorePct: ok ? 100 : 25,
      truthSummary: ans.truthSummary,
      gapNote: ok ? 'Directly identified the pivotal causal switch.' : ans.gapExplanation,
      misconceptionConceptId: ok ? undefined : ans.misconceptionConceptId,
    };
  }

  if (prompt.kind === 'allocate' && ans.indiaShareRange) {
    const pct = sub.allocations?.indiaPct ?? 50;
    const [lo, hi] = ans.indiaShareRange;
    const ok = pct >= lo && pct <= hi;
    const dist = ok ? 0 : Math.min(Math.abs(pct - lo), Math.abs(pct - hi));
    const score = Math.max(0, Math.round(100 - dist * 2));
    return {
      correct: ok,
      scorePct: score,
      truthSummary: ans.truthSummary,
      gapNote: ok
        ? `Your ${pct}:${100 - pct} split sits inside what the treaty formula gives at this flow.`
        : `Your ${pct}:${100 - pct} split falls outside what the treaty formula gives at this flow. ${ans.gapExplanation}`,
      misconceptionConceptId: ok ? undefined : ans.misconceptionConceptId,
    };
  }

  if (prompt.kind === 'drop-pin' && ans.pin) {
    if (!sub.pickedPin) {
      return {
        correct: false,
        scorePct: 0,
        truthSummary: 'Click the globe to drop your pin first.',
        gapNote: 'Nothing to score yet.',
      };
    }
    const [lat, lon] = sub.pickedPin;
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      return {
        correct: false,
        scorePct: 0,
        truthSummary: ans.truthSummary,
        gapNote: 'Invalid pin coordinates — click the globe to drop a valid pin.',
        misconceptionConceptId: ans.misconceptionConceptId,
      };
    }
    const degErr = Math.hypot(lat - ans.pin[0], wrapDeltaLon(lon - ans.pin[1]));
    const ok = degErr <= (prompt.tolerance ?? 5);
    return {
      correct: ok,
      scorePct: ok ? 100 : Math.max(10, Math.round(100 - degErr * 6)),
      truthSummary: ans.truthSummary,
      gapNote: ok ? ans.matchNote ?? 'Your pin is close enough.' : ans.gapExplanation,
      misconceptionConceptId: ok ? undefined : ans.misconceptionConceptId,
    };
  }

  if (prompt.kind === 'draw-line' && ans.line && ans.line.length > 0) {
    const drawn = sub.drawnLine;
    if (!drawn || drawn.length < 2) {
      return {
        correct: false,
        scorePct: 0,
        truthSummary: ans.truthSummary,
        gapNote: 'Draw a line with at least two points on the globe before checking.',
        misconceptionConceptId: ans.misconceptionConceptId,
      };
    }
    const hasInvalidPoint = drawn.some(
      (p) => !Array.isArray(p) || p.length < 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1])
    );
    if (hasInvalidPoint) {
      return {
        correct: false,
        scorePct: 0,
        truthSummary: ans.truthSummary,
        gapNote: 'Invalid line coordinates — draw a valid path on the globe before checking.',
        misconceptionConceptId: ans.misconceptionConceptId,
      };
    }
    let sumDrawnToTruth = 0;
    for (const pt of drawn) {
      sumDrawnToTruth += pointToPolylineDistDeg(pt, ans.line);
    }
    let sumTruthToDrawn = 0;
    for (const pt of ans.line) {
      sumTruthToDrawn += pointToPolylineDistDeg(pt, drawn);
    }
    const meanDistDeg =
      (sumDrawnToTruth / drawn.length + sumTruthToDrawn / ans.line.length) / 2;
    const tolerance = prompt.tolerance ?? ans.lineToleranceDeg ?? 2.5;
    const targetLengthDeg = polylineLengthDeg(ans.line);
    const drawnLengthDeg = polylineLengthDeg(drawn);
    const isShortStub = targetLengthDeg > 0.5 && drawnLengthDeg < targetLengthDeg * 0.35;
    const ok = !isShortStub && meanDistDeg <= tolerance;
    const scorePct = ok
      ? Math.max(75, Math.round(100 - meanDistDeg * 8))
      : isShortStub
        ? Math.min(55, Math.max(10, Math.round(100 - meanDistDeg * 14)))
        : Math.max(10, Math.round(100 - meanDistDeg * 14));
    return {
      correct: ok,
      scorePct,
      truthSummary: ans.truthSummary,
      gapNote: ok
        ? ans.matchNote ?? 'Your drawn line closely follows the evidence trace.'
        : isShortStub
          ? `Your drawn line only covers a fraction of the required path. ${ans.gapExplanation}`
          : ans.gapExplanation,
      misconceptionConceptId: ok ? undefined : ans.misconceptionConceptId,
    };
  }

  // The answer key does not fit this prompt kind: report it rather than inventing a score
  return {
    correct: false,
    scorePct: 0,
    truthSummary: ans.truthSummary,
    gapNote: ans.gapExplanation,
  };
}

/**
 * Ice Age sea-level computation (-120 m Last Glacial Maximum to 0 m present).
 * ETOPO / globe_geodata.json elev_grid uses normalized units in [-1, 1] (~ -5500 m to +5500 m).
 * Therefore seaLevelM / 5500 gives the sea-level threshold in normalized elevation units.
 */
export function seaLevelThresholdNorm(seaLevelM: number): number {
  const clamped = Math.max(-140, Math.min(20, seaLevelM));
  return clamped / 5500;
}

export function isExposedAtSeaLevel(
  lat: number,
  lon: number,
  elevGrid: ElevGrid | null | undefined,
  seaLevelM: number
): boolean {
  const en = sampleElevNorm(lat, lon, elevGrid);
  return en >= seaLevelThresholdNorm(seaLevelM);
}

export interface LgmBridgeFeature {
  id: string;
  name: string;
  lat: number;
  lon: number;
  exposeAtM: number;
  humanStory: string;
}

/** Notable Ice Age shelves exposed at low sea-level stands (using -120 m LGM threshold). */
export const LGM_LAND_BRIDGES: LgmBridgeFeature[] = [
  {
    id: 'lgm_palk_bridge',
    name: 'Palk Strait / Adam’s Bridge Land Link',
    lat: 9.25,
    lon: 79.4,
    exposeAtM: -20,
    humanStory: 'Exposed shallow carbonate bridge (<15 m deep) linked southern India and Sri Lanka continuously during glacial low-stands.',
  },
  {
    id: 'lgm_sundaland',
    name: 'Sundaland Continental Plain',
    lat: 1.5,
    lon: 106.5,
    exposeAtM: -60,
    humanStory: 'Exposed a vast river-crossed landmass merging Sumatra, Java, Borneo, and the Malay Peninsula during late Pleistocene low sea levels.',
  },
  {
    id: 'lgm_beringia',
    name: 'Beringia Steppe-Tundra Bridge',
    lat: 65.5,
    lon: -168.5,
    exposeAtM: -55,
    humanStory: 'Shallow Bering Strait (-50 m sill) connected Northeast Asia and Alaska, forming the primary human migration corridor into the Americas.',
  },
  {
    id: 'lgm_persian_gulf',
    name: 'Emergent Gulf Ur-Schatt Valley',
    lat: 26.8,
    lon: 52.0,
    exposeAtM: -85,
    humanStory: 'Before Holocene flooding, the Tigris–Euphrates flowed along the exposed Gulf floor all the way to the Strait of Hormuz.',
  },
];

export interface MasteryLedger {
  clearedConcepts: string[];
  misconceptions: Record<string, number>;
  completedScenes: string[];
  completedMainsPrompts: string[];
  predictionLog?: PredictionAutopsyEntry[];
}

const MASTERY_STORAGE_KEY = 'tark_globe_mastery_v1';
const MAX_PREDICTION_LOG_ENTRIES = 250;

export function loadMasteryLedger(): MasteryLedger {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {
      clearedConcepts: [],
      misconceptions: {},
      completedScenes: [],
      completedMainsPrompts: [],
      predictionLog: [],
    };
  }
  try {
    const raw = window.localStorage.getItem(MASTERY_STORAGE_KEY);
    if (!raw) {
      return {
        clearedConcepts: [],
        misconceptions: {},
        completedScenes: [],
        completedMainsPrompts: [],
        predictionLog: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<MasteryLedger>;
    return {
      clearedConcepts: Array.isArray(parsed.clearedConcepts) ? parsed.clearedConcepts : [],
      misconceptions: parsed.misconceptions && typeof parsed.misconceptions === 'object' ? parsed.misconceptions : {},
      completedScenes: Array.isArray(parsed.completedScenes) ? parsed.completedScenes : [],
      completedMainsPrompts: Array.isArray(parsed.completedMainsPrompts) ? parsed.completedMainsPrompts : [],
      predictionLog: Array.isArray(parsed.predictionLog) ? parsed.predictionLog : [],
    };
  } catch {
    return {
      clearedConcepts: [],
      misconceptions: {},
      completedScenes: [],
      completedMainsPrompts: [],
      predictionLog: [],
    };
  }
}

export function saveMasteryLedger(ledger: MasteryLedger): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const normalized: MasteryLedger = {
      clearedConcepts: [...ledger.clearedConcepts],
      misconceptions: { ...ledger.misconceptions },
      completedScenes: [...ledger.completedScenes],
      completedMainsPrompts: [...ledger.completedMainsPrompts],
      predictionLog: Array.isArray(ledger.predictionLog) ? [...ledger.predictionLog] : [],
    };
    window.localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Storage quota or private mode; silently degrade.
  }
}

export function recordMasteryResult(
  ledger: MasteryLedger,
  update: { sceneId?: string; clearedConceptId?: string; misconceptionConceptId?: string; mainsLessonId?: string }
): MasteryLedger {
  const next: MasteryLedger = {
    clearedConcepts: [...ledger.clearedConcepts],
    misconceptions: { ...ledger.misconceptions },
    completedScenes: [...ledger.completedScenes],
    completedMainsPrompts: [...ledger.completedMainsPrompts],
    predictionLog: [...(ledger.predictionLog ?? [])],
  };
  if (update.sceneId && !next.completedScenes.includes(update.sceneId)) {
    next.completedScenes.push(update.sceneId);
  }
  if (update.clearedConceptId && !next.clearedConcepts.includes(update.clearedConceptId)) {
    next.clearedConcepts.push(update.clearedConceptId);
  }
  if (update.misconceptionConceptId) {
    next.misconceptions[update.misconceptionConceptId] =
      (next.misconceptions[update.misconceptionConceptId] ?? 0) + 1;
  }
  if (update.mainsLessonId && !next.completedMainsPrompts.includes(update.mainsLessonId)) {
    next.completedMainsPrompts.push(update.mainsLessonId);
  }
  saveMasteryLedger(next);
  return next;
}

export function logPredictionAutopsy(
  ledger: MasteryLedger,
  entry: Omit<PredictionAutopsyEntry, 'id' | 'timestampIso'>
): MasteryLedger {
  const timestampIso = new Date().toISOString();
  const id = `autopsy_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const nextEntry: PredictionAutopsyEntry = {
    ...entry,
    id,
    timestampIso,
  };
  const updatedLog = [...(ledger.predictionLog ?? []), nextEntry].slice(-MAX_PREDICTION_LOG_ENTRIES);
  const next: MasteryLedger = {
    clearedConcepts: [...ledger.clearedConcepts],
    misconceptions: { ...ledger.misconceptions },
    completedScenes: [...ledger.completedScenes],
    completedMainsPrompts: [...ledger.completedMainsPrompts],
    predictionLog: updatedLog,
  };
  saveMasteryLedger(next);
  return next;
}
