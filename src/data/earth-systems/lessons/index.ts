import type { LessonDefinition, TypedCausalEdge } from '../../../types/earthSystems';
import { CAUVERY_LESSON } from './cauvery';
import { FARAKKA_LESSON } from './farakka';

export const ALL_LESSONS: readonly LessonDefinition[] = [FARAKKA_LESSON, CAUVERY_LESSON];

export const LESSON_BY_ID: Readonly<Record<string, LessonDefinition>> = Object.fromEntries(
  ALL_LESSONS.map((lesson) => [lesson.id, lesson])
);

export const ALL_LESSON_TYPED_EDGES: readonly TypedCausalEdge[] = ALL_LESSONS.flatMap(
  (lesson) => lesson.edges
);
