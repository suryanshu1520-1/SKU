import type { CoreSampleStrata, LessonFamilyKey, PyqGlobeMapping } from '../../types/earthSystems';
import { findNearestCoreSample } from './coreSampleIndia';
import { lessonsNear } from './lessons/index';

export interface MonthlyClimateStation {
  id: string;
  name: string;
  iso3: string;
  lat: number;
  lon: number;
  elev_m: number;
  source_id: string;
  licence?: string;
  region_group?: string;
  /** 12 monthly values Jan–Dec (°C). */
  temp_c: number[];
  /** 12 monthly values Jan–Dec (mm/month). */
  precip_mm: number[];
  /** 12 monthly values Jan–Dec (°C). */
  tmin_c: number[];
  /** 12 monthly values Jan–Dec (°C). */
  tmax_c: number[];
}

export interface ClimateStationsDataset {
  meta: {
    attribution: string;
    licence: string;
    licence_class: string;
    source: string;
    source_id: string;
    station_count: number;
    url: string;
  };
  stations: MonthlyClimateStation[];
}

let stationsPromise: Promise<MonthlyClimateStation[]> | null = null;

/**
 * Loads NASA POWER 25-year (2001–2025) monthly climatology stations from public assets via fetch,
 * matching loadAtlas() / loadRivers() / loadSoil().
 */
export function loadClimateStations(): Promise<MonthlyClimateStation[]> {
  if (!stationsPromise) {
    stationsPromise = fetch('/assets/globe/climate_stations.json')
      .then((r) => {
        if (!r.ok) throw new Error(`climate_stations.json ${r.status}`);
        return r.json() as Promise<ClimateStationsDataset>;
      })
      .then((payload) => payload.stations ?? []);
    stationsPromise.catch(() => {
      stationsPromise = null;
    });
  }
  return stationsPromise;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export interface NearestClimateStationResult {
  station: MonthlyClimateStation;
  km: number;
}

export function nearestClimateStation(
  stations: readonly MonthlyClimateStation[],
  lat: number,
  lon: number,
  maxKm = Infinity
): NearestClimateStationResult | null {
  if (!stations.length) return null;
  let best: MonthlyClimateStation | null = null;
  let bestKm = Infinity;
  for (const st of stations) {
    const km = haversineKm(lat, lon, st.lat, st.lon);
    if (km < bestKm) {
      bestKm = km;
      best = st;
    }
  }
  if (!best || bestKm > maxKm) return null;
  return { station: best, km: Math.round(bestKm * 10) / 10 };
}

export interface PlaceLinkedLesson {
  lessonId: string;
  title: string;
  shortName: string;
  family: LessonFamilyKey;
  nodeLabel: string;
  km: number;
}

export interface PlaceDepthSummary {
  lat: number;
  lon: number;
  iso3: string | null;
  coreSample: CoreSampleStrata | null;
  governance: {
    state_or_ut?: string;
    schedule_area?: 'Fifth Schedule' | 'Sixth Schedule' | 'None';
    article_371?: string;
    river_tribunal?: string;
    local_body_regime?: string;
    constitutional_provisions: string[];
    summary?: string;
    source_ids: string[];
  } | null;
  economy: {
    major_crops: string[];
    minerals_or_industry: string[];
    nearest_port_or_corridor?: string;
    key_assets: string[];
    summary?: string;
    source_ids: string[];
  } | null;
  climateStation: NearestClimateStationResult | null;
  linkedLessons: PlaceLinkedLesson[];
  pyqs: PyqGlobeMapping[];
  source_ids: string[];
}

export interface PlaceDepthOptions {
  pyqs?: PyqGlobeMapping[];
  climateStations?: MonthlyClimateStation[];
  lessonRadiusKm?: number;
  pyqRadiusKm?: number;
}

/**
 * Aggregates Core Sample governance & economy strata, linked curriculum lessons,
 * nearest NASA POWER climate station (when supplied), and matching PYQ mappings
 * (passed optionally so placeReaderEnrichment never statically imports pyqMappings.ts).
 */
export function getPlaceDepthSummary(
  lat: number,
  lon: number,
  iso3: string | null,
  options: PlaceDepthOptions = {}
): PlaceDepthSummary {
  const coreSample = findNearestCoreSample(lat, lon, iso3);
  const climateStation = options.climateStations
    ? nearestClimateStation(options.climateStations, lat, lon)
    : null;

  const lessonRadiusKm = options.lessonRadiusKm ?? 250;
  const linkedLessons: PlaceLinkedLesson[] = lessonsNear(lat, lon, lessonRadiusKm).map((hit) => ({
    lessonId: hit.lesson.id,
    title: hit.lesson.title,
    shortName: hit.lesson.short_name,
    family: hit.lesson.family,
    nodeLabel: hit.nodeLabel,
    km: Math.round(hit.km * 10) / 10,
  }));

  const governance = coreSample
    ? {
        ...coreSample.governance_tags,
        constitutional_provisions: coreSample.strata.polity_governance.constitutional_provisions,
        summary: coreSample.strata.polity_governance.summary,
        source_ids: coreSample.strata.polity_governance.source_ids,
      }
    : null;

  const economy = coreSample
    ? {
        major_crops: coreSample.economy_tags?.major_crops ?? [],
        minerals_or_industry: coreSample.economy_tags?.minerals_or_industry ?? [],
        nearest_port_or_corridor: coreSample.economy_tags?.nearest_port_or_corridor,
        key_assets: coreSample.strata.economy_livelihood.key_assets,
        summary: coreSample.strata.economy_livelihood.summary,
        source_ids: Array.from(
          new Set([
            ...(coreSample.economy_tags?.source_ids ?? []),
            ...coreSample.strata.economy_livelihood.source_ids,
          ])
        ),
      }
    : null;

  const pyqRadiusKm = options.pyqRadiusKm ?? 300;
  const normIso3 = iso3 ? iso3.toUpperCase() : null;
  const pyqs = (options.pyqs ?? []).filter((p) =>
    p.place_refs.some(
      (ref) =>
        haversineKm(lat, lon, ref.lat, ref.lon) <= pyqRadiusKm ||
        (normIso3 !== null && ref.iso3?.toUpperCase() === normIso3)
    )
  );

  const sourceSet = new Set<string>();
  if (governance) governance.source_ids.forEach((s) => sourceSet.add(s));
  if (economy) economy.source_ids.forEach((s) => sourceSet.add(s));
  if (climateStation?.station.source_id) sourceSet.add(climateStation.station.source_id);

  return {
    lat,
    lon,
    iso3: normIso3,
    coreSample,
    governance,
    economy,
    climateStation,
    linkedLessons,
    pyqs,
    source_ids: Array.from(sourceSet),
  };
}
