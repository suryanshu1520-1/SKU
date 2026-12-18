import type { PyqGlobeMapping, PyqVerificationStatus } from '../../types/earthSystems';
import {
  getPlaceDepthSummary,
  type MonthlyClimateStation,
  type PlaceDepthSummary,
} from './placeReaderEnrichment';
import rawPyqData from './pyq-globe-mappings.json';

interface RawPyqPayload {
  meta: {
    schema_version: number;
    generated_by: string;
    total_mappings: number;
    counts_by_status: Partial<Record<PyqVerificationStatus, number>>;
    official_key_rows_audited: number;
    policy: string;
  };
  mappings: PyqGlobeMapping[];
}

const PAYLOAD = rawPyqData as unknown as RawPyqPayload;

export const PYQ_GLOBE_MAPPINGS: readonly PyqGlobeMapping[] = PAYLOAD.mappings;

export const PYQ_VERIFICATION_SUMMARY = {
  totalMappings: PYQ_GLOBE_MAPPINGS.length,
  countsByStatus: {
    official_verified: PYQ_GLOBE_MAPPINGS.filter((m) => m.verification_status === 'official_verified').length,
    coaching_compiled_unverified: PYQ_GLOBE_MAPPINGS.filter(
      (m) => m.verification_status === 'coaching_compiled_unverified'
    ).length,
    unverified_needs_human_review: PYQ_GLOBE_MAPPINGS.filter(
      (m) => m.verification_status === 'unverified_needs_human_review'
    ).length,
  } satisfies Record<PyqVerificationStatus, number>,
  auditedYears: Array.from(new Set(PYQ_GLOBE_MAPPINGS.map((m) => m.year))).sort((a, b) => a - b),
  officialKeyRowsAudited: PAYLOAD.meta.official_key_rows_audited,
  caveats: [
    'official_verified applies strictly to items backed by both T1-proofread UPSC question text and official Series-A answer keys (e.g., 2024 GS-I and 2021 GS-I Q1-16).',
    '2025 GS-I questions are T1-proofread (100/100) but lack an official UPSC answer key (no_official_key_2025); they are classified as unverified_needs_human_review.',
    'Items originating solely from gs1ExamPool.ts or PHENOMENA_CATALOGUE.md coaching compilations are tagged coaching_compiled_unverified or unverified_needs_human_review.',
  ] as const,
};

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function getPyqsForPlace(
  lat: number,
  lon: number,
  radiusKm = 300,
  iso3?: string | null
): PyqGlobeMapping[] {
  const normIso3 = iso3 ? iso3.trim().toUpperCase() : null;
  return PYQ_GLOBE_MAPPINGS.filter((mapping) =>
    mapping.place_refs.some(
      (ref) =>
        haversineKm(lat, lon, ref.lat, ref.lon) <= radiusKm ||
        (normIso3 !== null && ref.iso3?.toUpperCase() === normIso3)
    )
  );
}

export function getPyqsForPhenomenon(phenomenonId: string): PyqGlobeMapping[] {
  return PYQ_GLOBE_MAPPINGS.filter((mapping) => mapping.phenomenon_ids.includes(phenomenonId));
}

export function getPyqsForLesson(lessonId: string): PyqGlobeMapping[] {
  return PYQ_GLOBE_MAPPINGS.filter((mapping) => mapping.lesson_ids.includes(lessonId));
}

export function getPlaceDepthWithPyqs(
  lat: number,
  lon: number,
  iso3: string | null,
  climateStations?: MonthlyClimateStation[]
): PlaceDepthSummary {
  return getPlaceDepthSummary(lat, lon, iso3, {
    pyqs: [...PYQ_GLOBE_MAPPINGS],
    climateStations,
  });
}
