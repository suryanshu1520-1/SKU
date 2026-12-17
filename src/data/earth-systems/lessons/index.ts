import type { LessonDefinition, LessonFamilyKey, TypedCausalEdge } from '../../../types/earthSystems';
import { CAUVERY_LESSON } from './cauvery';
import { DELHI_AIR_LESSON } from './delhiAir';
import { FARAKKA_LESSON } from './farakka';

export interface LessonFamily {
  key: LessonFamilyKey;
  label: string;
  /** The question every lesson in the family trains. */
  question: string;
}

/** Families in library order. Only families with a built lesson are listed to students. */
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

export const ALL_LESSONS: readonly LessonDefinition[] = [FARAKKA_LESSON, CAUVERY_LESSON, DELHI_AIR_LESSON];

export const LESSON_BY_ID: Readonly<Record<string, LessonDefinition>> = Object.fromEntries(
  ALL_LESSONS.map((lesson) => [lesson.id, lesson])
);

export const ALL_LESSON_TYPED_EDGES: readonly TypedCausalEdge[] = ALL_LESSONS.flatMap(
  (lesson) => lesson.edges
);

/** The library: families that have at least one lesson, each with its lessons in order. */
export const LESSON_LIBRARY: readonly { family: LessonFamily; lessons: LessonDefinition[] }[] = LESSON_FAMILIES.map((family) => ({
  family,
  lessons: ALL_LESSONS.filter((l) => l.family === family.key),
})).filter((g) => g.lessons.length > 0);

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
