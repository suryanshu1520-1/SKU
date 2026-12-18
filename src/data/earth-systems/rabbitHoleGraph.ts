import { BLOC_BY_KEY } from '../../components/globe/globeBlocs';
import { conceptTitle } from '../../components/globe/globeConcepts';
import { BLOC_TIMELINES } from './blocTimelines';
import { CONCEPT_TO_MAP_SPOTS } from './conceptMapLinks';
import { INDIA_CORE_SAMPLES } from './coreSampleIndia';
import { ALL_LESSONS, LESSON_BY_ID, lessonsNear } from './lessons/index';
import { MYSTERY_PLACES } from './mysteryPlaceBank';
import { PHENOMENA_BY_ID, PHENOMENA_CATALOGUE } from './phenomenaCatalogue';
import { RIVER_ENRICHMENT } from './riverEnrichment';

export type RabbitHoleNodeKind =
  | 'lesson'
  | 'place'
  | 'concept'
  | 'phenomenon'
  | 'river'
  | 'bloc';

export interface RabbitHoleEdge {
  from: string;
  fromKind: RabbitHoleNodeKind;
  to: string;
  toKind: RabbitHoleNodeKind;
  toLabel: string;
  relation: string;
  weight: number;
}

export interface RabbitHoleSuggestion {
  nodeId: string;
  kind: RabbitHoleNodeKind;
  label: string;
  relation: string;
  weight: number;
}

const NODE_META = new Map<string, { kind: RabbitHoleNodeKind; label: string }>();

for (const lesson of ALL_LESSONS) {
  NODE_META.set(lesson.id, { kind: 'lesson', label: lesson.title });
}
for (const cs of INDIA_CORE_SAMPLES) {
  NODE_META.set(cs.id, { kind: 'place', label: cs.title });
}
for (const mp of MYSTERY_PLACES) {
  NODE_META.set(mp.id, { kind: 'place', label: mp.answer.name });
}
for (const ph of PHENOMENA_CATALOGUE) {
  NODE_META.set(ph.id, { kind: 'phenomenon', label: ph.name });
}
for (const [riverId, river] of Object.entries(RIVER_ENRICHMENT)) {
  NODE_META.set(`river:${riverId}`, { kind: 'river', label: `${river.name} Basin` });
  NODE_META.set(riverId, { kind: 'river', label: `${river.name} Basin` });
}
for (const blocKey of Object.keys(BLOC_TIMELINES)) {
  const label = BLOC_BY_KEY[blocKey]?.label ?? blocKey.toUpperCase();
  NODE_META.set(`bloc:${blocKey}`, { kind: 'bloc', label });
  NODE_META.set(`bloc-${blocKey}`, { kind: 'concept', label });
}
for (const conceptId of Object.keys(CONCEPT_TO_MAP_SPOTS)) {
  NODE_META.set(conceptId, { kind: 'concept', label: conceptTitle(conceptId) });
}

const edgeList: RabbitHoleEdge[] = [];
const seenPair = new Set<string>();

function addBidirectionalEdge(
  a: string,
  aKind: RabbitHoleNodeKind,
  aLabel: string,
  b: string,
  bKind: RabbitHoleNodeKind,
  bLabel: string,
  relationAB: string,
  relationBA: string,
  weight = 1
): void {
  if (!a || !b || a === b) return;
  const k1 = `${a}->${b}`;
  if (!seenPair.has(k1)) {
    seenPair.add(k1);
    edgeList.push({
      from: a,
      fromKind: aKind,
      to: b,
      toKind: bKind,
      toLabel: bLabel,
      relation: relationAB,
      weight,
    });
  }
  const k2 = `${b}->${a}`;
  if (!seenPair.has(k2)) {
    seenPair.add(k2);
    edgeList.push({
      from: b,
      fromKind: bKind,
      to: a,
      toKind: aKind,
      toLabel: aLabel,
      relation: relationBA,
      weight,
    });
  }
}

// 1. Phenomena <-> Lessons & Concepts
for (const ph of PHENOMENA_CATALOGUE) {
  for (const lessonId of ph.linked_lesson_ids) {
    const lesson = LESSON_BY_ID[lessonId];
    if (!lesson) continue;
    addBidirectionalEdge(
      ph.id,
      'phenomenon',
      ph.name,
      lesson.id,
      'lesson',
      lesson.title,
      'explored_in_lesson',
      'features_phenomenon',
      3
    );
  }
  for (const conceptId of ph.linked_concept_ids) {
    addBidirectionalEdge(
      ph.id,
      'phenomenon',
      ph.name,
      conceptId,
      'concept',
      conceptTitle(conceptId),
      'governed_by_concept',
      'drives_phenomenon',
      2
    );
  }
}

// 2. Concept Map Spots <-> Lessons
for (const [conceptId, spots] of Object.entries(CONCEPT_TO_MAP_SPOTS)) {
  for (const spot of spots) {
    if (spot.lesson_id && LESSON_BY_ID[spot.lesson_id]) {
      const lesson = LESSON_BY_ID[spot.lesson_id];
      addBidirectionalEdge(
        conceptId,
        'concept',
        conceptTitle(conceptId),
        lesson.id,
        'lesson',
        lesson.title,
        'exemplified_in_lesson',
        'teaches_concept',
        3
      );
    }
  }
}

// 3. Rivers <-> Lessons & Concepts
for (const [riverId, river] of Object.entries(RIVER_ENRICHMENT)) {
  const rNodeId = `river:${riverId}`;
  for (const lessonId of river.linked_lesson_ids) {
    const lesson = LESSON_BY_ID[lessonId];
    if (!lesson) continue;
    addBidirectionalEdge(
      rNodeId,
      'river',
      `${river.name} Basin`,
      lesson.id,
      'lesson',
      lesson.title,
      'basin_case_study',
      'studies_river_basin',
      3
    );
  }
  addBidirectionalEdge(
    rNodeId,
    'river',
    `${river.name} Basin`,
    'river-floodplain',
    'concept',
    conceptTitle('river-floodplain'),
    'hydrology_mechanism',
    'basin_example',
    1
  );
}

// 4. Core Samples <-> Lessons & Rivers
for (const cs of INDIA_CORE_SAMPLES) {
  for (const near of lessonsNear(cs.lat, cs.lon, 350)) {
    addBidirectionalEdge(
      cs.id,
      'place',
      cs.title,
      near.lesson.id,
      'lesson',
      near.lesson.title,
      'passes_through_place',
      'core_sample_context',
      3
    );
  }
}

// 5. Mystery Places <-> Lessons
for (const mp of MYSTERY_PLACES) {
  if (mp.linked_lesson_id && LESSON_BY_ID[mp.linked_lesson_id]) {
    const lesson = LESSON_BY_ID[mp.linked_lesson_id];
    addBidirectionalEdge(
      mp.id,
      'place',
      mp.answer.name,
      lesson.id,
      'lesson',
      lesson.title,
      'deep_dive_lesson',
      'mystery_place_challenge',
      2
    );
  }
}

// 6. Political Blocs <-> Concepts & Strategic Lessons
const BLOC_LESSON_LINKS: Record<string, string[]> = {
  asean: ['lesson_indian_ocean_ports'],
  saarc: ['lesson_farakka', 'lesson_radcliffe_1947'],
  bimstec: ['lesson_farakka', 'lesson_sundarbans_slr', 'lesson_indian_ocean_ports'],
  quad: ['lesson_indian_ocean_ports'],
  iora: ['lesson_indian_ocean_ports', 'lesson_hormuz'],
  gcc: ['lesson_hormuz'],
  brics: ['lesson_indian_ocean_ports'],
  g20: ['lesson_states_reorganisation'],
  sco: ['lesson_radcliffe_1947', 'lesson_hormuz'],
};

for (const blocKey of Object.keys(BLOC_TIMELINES)) {
  const bNode = `bloc:${blocKey}`;
  const bLabel = BLOC_BY_KEY[blocKey]?.label ?? blocKey.toUpperCase();
  const conceptId = `bloc-${blocKey}`;
  addBidirectionalEdge(
    bNode,
    'bloc',
    bLabel,
    conceptId,
    'concept',
    bLabel,
    'glossary_concept',
    'grouping_timeline',
    2
  );
  for (const lessonId of BLOC_LESSON_LINKS[blocKey] ?? []) {
    const lesson = LESSON_BY_ID[lessonId];
    if (!lesson) continue;
    addBidirectionalEdge(
      bNode,
      'bloc',
      bLabel,
      lesson.id,
      'lesson',
      lesson.title,
      'strategic_lesson',
      'related_grouping',
      2
    );
  }
}

export const RABBIT_HOLE_EDGES: readonly RabbitHoleEdge[] = edgeList;

const ADJACENCY = new Map<string, RabbitHoleEdge[]>();
for (const edge of RABBIT_HOLE_EDGES) {
  let list = ADJACENCY.get(edge.from);
  if (!list) {
    list = [];
    ADJACENCY.set(edge.from, list);
  }
  list.push(edge);
}

for (const list of ADJACENCY.values()) {
  list.sort((a, b) => b.weight - a.weight || a.toLabel.localeCompare(b.toLabel));
}

/**
 * Returns connected next-step rabbit holes for any lesson, core sample, mystery place,
 * concept, phenomenon, river (`river:<id>` or `<id>`), or bloc (`bloc:<key>`).
 */
export function getRabbitHoles(nodeId: string, limit = 8): RabbitHoleSuggestion[] {
  const direct = ADJACENCY.get(nodeId);
  const resolved =
    direct ??
    ADJACENCY.get(`river:${nodeId}`) ??
    ADJACENCY.get(`bloc:${nodeId}`) ??
    (PHENOMENA_BY_ID[nodeId] ? ADJACENCY.get(nodeId) : undefined) ??
    [];

  return resolved.slice(0, Math.max(0, limit)).map((edge) => ({
    nodeId: edge.to,
    kind: edge.toKind,
    label: edge.toLabel,
    relation: edge.relation,
    weight: edge.weight,
  }));
}
