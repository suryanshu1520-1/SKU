import { HISTORICAL_EVIDENCE_LAYERS } from './historicalEvidence';
import { PHENOMENA_CATALOGUE } from './phenomenaCatalogue';
import { TIMELINE_EVENTS } from './timelineEvents';
import { VOYAGES } from './voyages';

export type OnThisDayOrigin = 'timeline' | 'historical_evidence' | 'voyage' | 'phenomenon';

export interface OnThisDayEvent {
  id: string;
  origin: OnThisDayOrigin;
  title: string;
  year: number;
  month: number;
  day: number;
  lat: number;
  lon: number;
  summary: string;
  source_ids: string[];
  target_id: string;
}

const MONTH_DAYS_LEAP = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MONTH_PREFIX: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function dayOfYear366(month: number, day: number): number {
  const m = Math.max(1, Math.min(12, Math.trunc(month)));
  const d = Math.max(1, Math.min(MONTH_DAYS_LEAP[m - 1], Math.trunc(day)));
  let total = d;
  for (let i = 0; i < m - 1; i += 1) total += MONTH_DAYS_LEAP[i];
  return total;
}

function circularDayDistance(m1: number, d1: number, m2: number, d2: number): number {
  const diff = Math.abs(dayOfYear366(m1, d1) - dayOfYear366(m2, d2));
  return Math.min(diff, 366 - diff);
}

const events: OnThisDayEvent[] = [];

// 1. Timeline events with explicit month + day
for (const ev of TIMELINE_EVENTS) {
  if (typeof ev.month === 'number' && typeof ev.day === 'number') {
    events.push({
      id: `otd_${ev.id}`,
      origin: 'timeline',
      title: ev.title,
      year: ev.year,
      month: ev.month,
      day: ev.day,
      lat: ev.lat,
      lon: ev.lon,
      summary: ev.summary,
      source_ids: [ev.source_id],
      target_id: ev.id,
    });
  }
}

// 2. Historical Evidence Layers (extract statutory exact dates cited in confidence_note / era_label)
const HIST_EXACT_DATES: Record<string, { year: number; month: number; day: number; summary: string }> = {
  hist_ev_colonial_presidencies_1858: {
    year: 1858,
    month: 11,
    day: 1,
    summary: 'Crown proclamation under the Government of India Act 1858 formally took effect across Bengal, Madras, and Bombay Presidencies.',
  },
  hist_ev_partition_1947: {
    year: 1947,
    month: 8,
    day: 17,
    summary: 'Radcliffe Boundary Award published, dividing Murshidabad (India) and Khulna/Rajshahi (East Pakistan) across the Ganga delta.',
  },
  hist_ev_farakka_1996: {
    year: 1996,
    month: 12,
    day: 12,
    summary: 'Thirty-year India–Bangladesh Ganga Water Sharing Treaty signed at New Delhi, establishing 10-day Jan–May schedules at Farakka and Hardinge Bridge.',
  },
};

for (const layer of HISTORICAL_EVIDENCE_LAYERS) {
  const dated = HIST_EXACT_DATES[layer.id];
  if (!dated) continue;
  const anchorSite = layer.evidence_sites[0];
  events.push({
    id: `otd_${layer.id}`,
    origin: 'historical_evidence',
    title: layer.title,
    year: dated.year,
    month: dated.month,
    day: dated.day,
    lat: anchorSite?.lat ?? 24.8,
    lon: anchorSite?.lon ?? 87.93,
    summary: dated.summary,
    source_ids: layer.evidence_sites.map((s) => s.source_id),
    target_id: layer.id,
  });
}

// 3. Sail It Yourself Voyages (parse exact DD Mon YYYY dates in reveal / brief)
const DATE_REGEX = /\b(\d{1,2})\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{4})\b/gi;

for (const voyage of VOYAGES) {
  const text = `${voyage.brief} ${voyage.reveal.join(' ')}`;
  const seenKey = new Set<string>();
  for (const match of text.matchAll(DATE_REGEX)) {
    const day = Number(match[1]);
    const monPrefix = match[2].slice(0, 3).toLowerCase();
    const month = MONTH_PREFIX[monPrefix];
    const year = Number(match[3]);
    if (!month || !day || !year) continue;
    const key = `${year}-${month}-${day}`;
    if (seenKey.has(key)) continue;
    seenKey.add(key);
    events.push({
      id: `otd_voyage_${voyage.id}_${key}`,
      origin: 'voyage',
      title: `${voyage.title} (${match[0]})`,
      year,
      month,
      day,
      lat: voyage.target.lat,
      lon: voyage.target.lon,
      summary: voyage.reveal[0] ?? voyage.brief,
      source_ids: voyage.sources,
      target_id: voyage.id,
    });
  }
}

// 4. Phenomena Catalogue exact dated milestones
for (const ph of PHENOMENA_CATALOGUE) {
  const text = `${ph.when} ${ph.definition}`;
  const seenKey = new Set<string>();
  for (const match of text.matchAll(DATE_REGEX)) {
    const day = Number(match[1]);
    const monPrefix = match[2].slice(0, 3).toLowerCase();
    const month = MONTH_PREFIX[monPrefix];
    const year = Number(match[3]);
    if (!month || !day || !year) continue;
    const key = `${year}-${month}-${day}`;
    if (seenKey.has(key)) continue;
    seenKey.add(key);
    events.push({
      id: `otd_${ph.id}_${key}`,
      origin: 'phenomenon',
      title: `${ph.name} (${match[0]})`,
      year,
      month,
      day,
      lat: ph.show_me_preset.camera.lat,
      lon: ph.show_me_preset.camera.lon,
      summary: ph.definition,
      source_ids: ph.source_ids,
      target_id: ph.id,
    });
  }
}

export const ON_THIS_DAY_EVENTS: readonly OnThisDayEvent[] = events.sort(
  (a, b) => a.month - b.month || a.day - b.day || a.year - b.year
);

/**
 * Returns all events matching an exact calendar month (1..12) and day (1..31).
 */
export function getEventsOnThisDay(month: number, day: number): OnThisDayEvent[] {
  return ON_THIS_DAY_EVENTS.filter((ev) => ev.month === month && ev.day === day);
}

/**
 * Returns the nearest calendar-date event (wrapping across year-end on a 366-day calendar).
 */
export function getNearestDatedEvent(month: number, day: number): OnThisDayEvent {
  let best = ON_THIS_DAY_EVENTS[0];
  let bestDist = Infinity;
  for (const ev of ON_THIS_DAY_EVENTS) {
    const dist = circularDayDistance(month, day, ev.month, ev.day);
    if (dist < bestDist) {
      bestDist = dist;
      best = ev;
    }
  }
  return best;
}
