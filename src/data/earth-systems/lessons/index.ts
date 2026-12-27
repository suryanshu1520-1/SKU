import type {
  FollowOnTopicSpec,
  LessonDefinition,
  LessonFamilyKey,
  LessonSparkDefinition,
  TypedCausalEdge,
} from '../../../types/earthSystems';
import { ASHOKA_EDICTS_LESSON } from './ashokaEdicts.js';
import { CAUVERY_LESSON } from './cauvery.js';
import { DELHI_AIR_LESSON } from './delhiAir.js';
import { FARAKKA_LESSON } from './farakka.js';
import { FOLLOW_ON_TOPICS } from './followOns.js';
import { HORMUZ_LESSON } from './hormuz.js';
import { INDIAN_OCEAN_PORTS_LESSON } from './indianOceanPorts.js';
import { JAMSHEDPUR_STEEL_LESSON } from './jamshedpurSteel.js';
import { ALL_MASTERCLASSES } from './masterclasses.js';
import { ODISHA_CYCLONES_LESSON } from './odishaCyclones.js';
import { PARTITION_MIGRATION_LESSON } from './partitionMigration.js';
import { PUNJAB_RICE_TRAP_LESSON } from './punjabRiceTrap.js';
import { RADCLIFFE_1947_LESSON } from './radcliffe1947.js';
import { ALL_SPARKS } from './sparks.js';
import { STATES_REORGANISATION_LESSON } from './statesReorganisation.js';
import { SUNDARBANS_SLR_LESSON } from './sundarbansSlr.js';

export interface LessonFamily {
  key: LessonFamilyKey;
  label: string;
  /** The question every lesson in the family trains. */
  question: string;
}

/** Families in library order across all 12 curriculum archetypes. */
export const LESSON_FAMILIES: readonly LessonFamily[] = [
  { key: 'shared_water', label: 'Shared water', question: 'Who owns a river that crosses a border?' },
  { key: 'air_and_season', label: 'Air and the season', question: 'Why is it worst here, and why now?' },
  { key: 'chokepoints', label: 'Chokepoints and sea lanes', question: 'What happens when one strait closes?' },
  { key: 'empires', label: 'Empires and their reach', question: 'How do we know where a kingdom ruled?' },
  { key: 'lines_on_map', label: 'Lines on the map', question: 'Why is the border here?' },
  { key: 'hazards', label: 'Hazards and resilience', question: 'Why does it strike here, and why do fewer die now?' },
  { key: 'industry', label: 'Where industry sits', question: 'Why is the factory here?' },
  { key: 'food_and_farm', label: 'Food and the farm', question: 'What decides what is grown where?' },
  { key: 'people_moving', label: 'People on the move', question: 'Why do people leave, and where do they go?' },
  { key: 'changing_climate', label: 'Changing climate', question: 'What melts, rises or shifts, and who pays?' },
  { key: 'federal_map', label: 'The federal map', question: 'Why does India have these states?' },
  { key: 'ports_and_power', label: 'Ports and power at sea', question: 'Who builds the ports around India, and why?' },
];

export const ALL_LESSONS: readonly LessonDefinition[] = [
  FARAKKA_LESSON,
  CAUVERY_LESSON,
  DELHI_AIR_LESSON,
  ASHOKA_EDICTS_LESSON,
  RADCLIFFE_1947_LESSON,
  ODISHA_CYCLONES_LESSON,
  JAMSHEDPUR_STEEL_LESSON,
  PUNJAB_RICE_TRAP_LESSON,
  SUNDARBANS_SLR_LESSON,
  STATES_REORGANISATION_LESSON,
];

/**
 * Written but not shown to students until their facts are fixed (provenance audit, 2026-12-18):
 * - Partition: credits Hill et al. 2008 with route and Bengal flows the paper does not measure.
 * - Indian Ocean ports: Gwadar–Chabahar "72 km" (about 170 km), oil-share figures its source lacks.
 * - Hormuz: Zagros geology wrong, and silent on the 2026 strait closure and Chabahar waiver lapse.
 * Their sparks and masterclasses are held with them, since those key off the parent lesson.
 */
export const HELD_LESSONS: readonly LessonDefinition[] = [PARTITION_MIGRATION_LESSON, INDIAN_OCEAN_PORTS_LESSON, HORMUZ_LESSON];

/** Every written lesson id, shown or held: for integrity checks, not for what students see. */
export const AUTHORED_LESSON_IDS: ReadonlySet<string> = new Set([...ALL_LESSONS, ...HELD_LESSONS].map((l) => l.id));

/**
 * A spark plays in the lesson drawer like any lesson: its own three scenes, with the parent
 * lesson's causal graph behind them (unless it brings its own), so Break it still works.
 */
function sparkAsLesson(spark: LessonSparkDefinition): LessonDefinition | null {
  const parent = ALL_LESSONS.find((l) => l.id === spark.parent_lesson_id);
  if (!parent) return null;
  return {
    ...parent,
    id: spark.id,
    family: spark.family,
    short_name: spark.short_name,
    minutes: spark.minutes,
    title: spark.title,
    subtitle: spark.subtitle,
    region: spark.region,
    hook_stat: spark.hook_stat,
    format: 'spark',
    scenes: spark.scenes,
    nodes: spark.nodes?.length ? spark.nodes : parent.nodes,
    edges: spark.edges?.length ? spark.edges : parent.edges,
    mains_prompt: spark.mains_prompt ?? parent.mains_prompt,
  };
}

export const SPARK_LESSONS: readonly LessonDefinition[] = ALL_SPARKS.map(sparkAsLesson).filter((l): l is LessonDefinition => l !== null);

export const LESSON_BY_ID: Readonly<Record<string, LessonDefinition>> = Object.fromEntries(
  [...ALL_LESSONS, ...SPARK_LESSONS].map((lesson) => [lesson.id, lesson])
);

export const ALL_LESSON_TYPED_EDGES: readonly TypedCausalEdge[] = ALL_LESSONS.flatMap(
  (lesson) => lesson.edges
);

/** The library: families that have at least one lesson, each with its lessons in order. */
export const LESSON_LIBRARY: readonly { family: LessonFamily; lessons: LessonDefinition[]; sparks: LessonDefinition[] }[] = LESSON_FAMILIES.map((family) => ({
  family,
  lessons: ALL_LESSONS.filter((l) => l.family === family.key),
  sparks: SPARK_LESSONS.filter((l) => l.family === family.key),
})).filter((g) => g.lessons.length > 0);

export const SPARK_BY_ID: Readonly<Record<string, LessonSparkDefinition>> = Object.fromEntries(
  ALL_SPARKS.map((spark) => [spark.id, spark])
);

export const FOLLOW_ON_BY_ID: Readonly<Record<string, FollowOnTopicSpec>> = Object.fromEntries(
  FOLLOW_ON_TOPICS.map((topic) => [topic.id, topic])
);

export { ALL_MASTERCLASSES, ALL_SPARKS, FOLLOW_ON_TOPICS };

/** Lessons with a node within `km` of a point, nearest first, with the node that is closest. */
export function lessonsNear(lat: number, lon: number, km = 250): { lesson: LessonDefinition; nodeLabel: string; km: number }[] {
  const rad = Math.PI / 180;
  const out: { lesson: LessonDefinition; nodeLabel: string; km: number }[] = [];
  for (const lesson of ALL_LESSONS) {
    let best: { nodeLabel: string; km: number } | null = null;
    for (const n of lesson.nodes) {
      if (n.lat === undefined || n.lon === undefined) continue;
      const dLat = (n.lat - lat) * rad;
      const dLon = (n.lon - lon) * rad;
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat * rad) * Math.cos(n.lat * rad) * Math.sin(dLon / 2) ** 2;
      const d = 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
      if (d <= km && (!best || d < best.km)) best = { nodeLabel: n.label, km: d };
    }
    if (best) out.push({ lesson, ...best });
  }
  return out.sort((a, b) => a.km - b.km);
}
