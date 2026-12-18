import type {
  EarthSystemLayer,
  LessonFamilyKey,
  LessonSparkDefinition,
  LicenceClass,
  PyqVerificationStatus,
  Scene,
} from '../../types/earthSystems';
import type { DepictionToolKey } from './depictionTools';
import { LESSON_BY_ID } from './lessons/index';
import rawPhenomena from './phenomenaData.json';

export type PhenomenonGroup =
  | 'ocean_circulation'
  | 'climate_oscillations'
  | 'atmosphere'
  | 'hazards_and_land'
  | 'space_and_planet'
  | 'human_made_and_recent';

export const PHENOMENON_GROUP_LABELS: Record<PhenomenonGroup, string> = {
  ocean_circulation: 'Ocean circulation and sailing',
  climate_oscillations: 'Climate oscillations',
  atmosphere: 'Atmosphere',
  hazards_and_land: 'Hazards and land',
  space_and_planet: 'Space and planet',
  human_made_and_recent: 'Human-made and recent terms',
};

export type PhenomenonSourceQuality =
  | 'primary_authoritative'
  | 'secondary_flagged'
  | 'needs_primary_source';

export interface PhenomenonPyqRef {
  year?: number;
  paper?: string;
  note: string;
  verification_status: PyqVerificationStatus;
}

export interface PhenomenonDatasetRef {
  name: string;
  bundled: boolean;
  licence_status: LicenceClass;
  licence_note: string;
  fallback_dataset?: string;
}

export interface PhenomenonShowMePreset {
  tool: DepictionToolKey;
  camera: Scene['camera'];
  time: Scene['time'];
  layers: EarthSystemLayer[];
  highlight: string[];
  tool_params: Record<string, string | number | boolean>;
  scene: Scene;
}

export interface PhenomenonRecord {
  id: string;
  catalogue_index: number;
  group: PhenomenonGroup;
  name: string;
  definition: string;
  tool: DepictionToolKey;
  where: string;
  when: string;
  why_india_cares: string;
  linked_lesson_ids: string[];
  linked_concept_ids: string[];
  show_me_preset: PhenomenonShowMePreset;
  source_ids: string[];
  source_quality: PhenomenonSourceQuality;
  pyq_refs: PhenomenonPyqRef[];
  dataset: PhenomenonDatasetRef;
}

type RawPhenomenonRow = Omit<PhenomenonRecord, 'show_me_preset'> & {
  show_me_preset: Omit<PhenomenonShowMePreset, 'scene'>;
};

function buildShowMeScene(row: RawPhenomenonRow): Scene {
  return {
    id: `${row.id}_show_me`,
    title: row.name,
    narration: `${row.definition} Why India cares: ${row.why_india_cares}`,
    camera: row.show_me_preset.camera,
    time: row.show_me_preset.time,
    layers: row.show_me_preset.layers,
    highlight: row.show_me_preset.highlight,
    sources: row.source_ids.map((source_id) => ({
      source_id,
      kind: row.source_quality === 'secondary_flagged' ? ('secondary' as const) : ('primary' as const),
    })),
  };
}

export const PHENOMENA_CATALOGUE: readonly PhenomenonRecord[] = (
  rawPhenomena as RawPhenomenonRow[]
).map((row) => ({
  ...row,
  show_me_preset: {
    ...row.show_me_preset,
    scene: buildShowMeScene(row),
  },
}));

export const PHENOMENA_BY_ID: Readonly<Record<string, PhenomenonRecord>> = Object.fromEntries(
  PHENOMENA_CATALOGUE.map((p) => [p.id, p])
);

export const PHENOMENA_BY_GROUP: Readonly<Record<PhenomenonGroup, readonly PhenomenonRecord[]>> = {
  ocean_circulation: PHENOMENA_CATALOGUE.filter((p) => p.group === 'ocean_circulation'),
  climate_oscillations: PHENOMENA_CATALOGUE.filter((p) => p.group === 'climate_oscillations'),
  atmosphere: PHENOMENA_CATALOGUE.filter((p) => p.group === 'atmosphere'),
  hazards_and_land: PHENOMENA_CATALOGUE.filter((p) => p.group === 'hazards_and_land'),
  space_and_planet: PHENOMENA_CATALOGUE.filter((p) => p.group === 'space_and_planet'),
  human_made_and_recent: PHENOMENA_CATALOGUE.filter((p) => p.group === 'human_made_and_recent'),
};

export function getPhenomenaByTool(tool: DepictionToolKey): PhenomenonRecord[] {
  return PHENOMENA_CATALOGUE.filter((p) => p.tool === tool);
}

export function getPhenomenaByGroup(group: PhenomenonGroup): PhenomenonRecord[] {
  return [...PHENOMENA_BY_GROUP[group]];
}

const DEFAULT_GROUP_FAMILY: Record<PhenomenonGroup, LessonFamilyKey> = {
  ocean_circulation: 'ports_and_power',
  climate_oscillations: 'food_and_farm',
  atmosphere: 'air_and_season',
  hazards_and_land: 'hazards',
  space_and_planet: 'ports_and_power',
  human_made_and_recent: 'changing_climate',
};

/**
 * Converts any phenomenon card's "Show me" preset into a 1-scene LessonSparkDefinition
 * compatible with the Earth-Systems Reasoning Engine (`format: 'spark'`).
 */
export function buildPhenomenonSpark(id: string): LessonSparkDefinition {
  const phenomenon = PHENOMENA_BY_ID[id];
  if (!phenomenon) {
    throw new Error(`Unknown phenomenon id '${id}' in buildPhenomenonSpark`);
  }
  const parentId = phenomenon.linked_lesson_ids[0] ?? 'lesson_farakka';
  const parentLesson = LESSON_BY_ID[parentId];
  const family: LessonFamilyKey = parentLesson?.family ?? DEFAULT_GROUP_FAMILY[phenomenon.group];

  const baseName = phenomenon.name.trim();
  const whereShort = phenomenon.where.split(/[;,(]/)[0].trim();
  const title =
    baseName.length >= 4
      ? baseName
      : whereShort.length > 0
        ? `${baseName} — ${whereShort}`.slice(0, 80)
        : `${baseName} (Spark)`;

  return {
    id: `spark_${phenomenon.id}`,
    family,
    short_name: phenomenon.name.split('(')[0].trim().slice(0, 32) || baseName,
    minutes: 1,
    title,
    subtitle: `${PHENOMENON_GROUP_LABELS[phenomenon.group]} · ${phenomenon.when}`,
    region: phenomenon.where,
    hook_stat:
      phenomenon.why_india_cares.trim().length >= 10
        ? phenomenon.why_india_cares
        : `${phenomenon.name}: ${phenomenon.definition}`,
    format: 'spark',
    parent_lesson_id: parentId,
    scenes: [phenomenon.show_me_preset.scene],
    authoring: {
      version: 1,
      author_role: 'curriculum',
      evidence_checked_at: '2026-12-18',
      tags: ['phenomenon_spark', phenomenon.group, phenomenon.tool],
    },
  };
}
