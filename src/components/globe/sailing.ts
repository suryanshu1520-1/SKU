/**
 * "Sail it yourself": a caravel driven by real monthly-mean surface winds
 * (NCEP/NCAR Reanalysis 1, 1991-2020; public/assets/globe/winds.json, built by build_winds.py).
 *
 * The boat model is a game rule, not a historical measurement: it cannot sail closer than
 * NO_GO_DEG to the wind, goes fastest across it, and moves at a fraction of the wind speed.
 * The panel says so. Everything here is pure so it can be unit-tested.
 */

export interface WindField {
  lats: number[]; // descending, e.g. 70 .. -70
  lons: number[]; // ascending, -175 .. 180
  months: { u: number[][]; v: number[][] }[];
}

let windPromise: Promise<WindField> | null = null;
export function loadWinds(): Promise<WindField> {
  if (!windPromise) {
    windPromise = fetch('/assets/globe/winds.json').then((r) => {
      if (!r.ok) throw new Error(`winds.json ${r.status}`);
      return r.json() as Promise<WindField>;
    });
    windPromise.catch(() => {
      windPromise = null;
    });
  }
  return windPromise;
}

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const EARTH_KM = 6371;

function wrapLon(lon: number) {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

/** Bilinear wind (u east, v north, m/s) at a point for a month (1-12). */
export function windAt(f: WindField, month: number, lat: number, lon: number): { u: number; v: number } {
  const m = f.months[(((Math.round(month) - 1) % 12) + 12) % 12];
  const { lats, lons } = f;
  const dLat = lats[0] - lats[1];
  const la = Math.min(lats[0], Math.max(lats[lats.length - 1], lat));
  const fi = (lats[0] - la) / dLat;
  const i0 = Math.min(lats.length - 2, Math.floor(fi));
  const ti = fi - i0;
  const dLon = lons[1] - lons[0];
  const n = lons.length;
  const fj = (wrapLon(lon) - lons[0]) / dLon;
  const j0f = Math.floor(fj);
  const tj = fj - j0f;
  const j0 = ((j0f % n) + n) % n;
  const j1 = (j0 + 1) % n;
  const mix = (g: number[][]) =>
    (1 - ti) * ((1 - tj) * g[i0][j0] + tj * g[i0][j1]) + ti * ((1 - tj) * g[i0 + 1][j0] + tj * g[i0 + 1][j1]);
  return { u: mix(m.u), v: mix(m.v) };
}

/** Compass bearing (0 = north, clockwise) the wind blows FROM, and its speed. */
export function windFrom(w: { u: number; v: number }): { fromDeg: number; speed: number } {
  const speed = Math.hypot(w.u, w.v);
  const toDeg = (Math.atan2(w.u, w.v) * R2D + 360) % 360;
  return { fromDeg: (toDeg + 180) % 360, speed };
}

export const NO_GO_DEG = 60;

/** Smallest angle between two bearings, 0..180. */
export function angleBetween(a: number, b: number): number {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return d > 180 ? 360 - d : d;
}

/**
 * Share of the best speed the boat makes at an angle off the wind (0 = straight into it).
 * Zero inside the no-go zone, best with the wind on the beam or just behind it.
 */
export function pointOfSailFactor(offWindDeg: number): number {
  if (offWindDeg < NO_GO_DEG) return 0;
  if (offWindDeg < 110) {
    const t = (offWindDeg - NO_GO_DEG) / (110 - NO_GO_DEG);
    return 0.35 + 0.65 * Math.sin((t * Math.PI) / 2);
  }
  // Running before the wind is good but not the fastest
  const t = (offWindDeg - 110) / 70;
  return 1 - 0.2 * t;
}

export function pointOfSailName(offWindDeg: number): string {
  if (offWindDeg < NO_GO_DEG) return 'Into the wind: the sails go slack';
  if (offWindDeg < 80) return 'Close to the wind: slow going';
  if (offWindDeg < 115) return 'Wind across the beam: best speed';
  if (offWindDeg < 160) return 'Wind behind you: fast';
  return 'Running straight downwind';
}

/**
 * A monthly mean wind hides day-to-day breezes: where winds shift a lot (the calm belt near
 * the Azores, the doldrums) the average arrow is short even though ships still moved. So the
 * boat always feels at least a light breeze of GUST_FLOOR_MS from the mean direction.
 */
export const GUST_FLOOR_MS = 3;

/** Boat speed in km/h: half the (floored) wind at best, scaled by point of sail. */
export function boatSpeedKmh(windSpeedMs: number, offWindDeg: number): number {
  const felt = Math.hypot(windSpeedMs, GUST_FLOOR_MS);
  return felt * 3.6 * 0.5 * pointOfSailFactor(offWindDeg);
}

/** Move along a great circle. */
export function destination(lat: number, lon: number, bearingDeg: number, km: number): [number, number] {
  const d = km / EARTH_KM;
  const p1 = lat * D2R;
  const l1 = lon * D2R;
  const b = bearingDeg * D2R;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [p2 * R2D, wrapLon(l2 * R2D)];
}

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const p1 = lat1 * D2R;
  const p2 = lat2 * D2R;
  const dp = p2 - p1;
  const dl = (lon2 - lon1) * D2R;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function bearingTo(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const p1 = lat1 * D2R;
  const p2 = lat2 * D2R;
  const dl = (lon2 - lon1) * D2R;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) * R2D + 360) % 360;
}

export function compassName(deg: number): string {
  const names = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  return names[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

export interface SailState {
  lat: number;
  lon: number;
  heading: number;
  day: number; // days since departure (fractional)
  km: number; // distance sailed
  trail: [number, number][];
  status: 'sailing' | 'paused' | 'arrived' | 'aground';
  /** Hours spent becalmed or in irons, the cost of fighting the wind. */
  stuckHours: number;
}

export interface StepResult {
  state: SailState;
  windFromDeg: number;
  windSpeed: number;
  offWind: number;
  speedKmh: number;
}

/**
 * Advance the voyage by `hours`, in one-hour steps. `isSea` rejects a step onto land; the boat
 * then stops at the shore (status 'aground') until the student turns away and sails again.
 */
export function stepVoyage(
  s: SailState,
  hours: number,
  winds: WindField,
  monthAt: (day: number) => number,
  isSea: (lat: number, lon: number) => boolean,
  target: { lat: number; lon: number; radiusKm: number }
): StepResult {
  let { lat, lon, day, km, stuckHours } = s;
  let status: SailState['status'] = s.status === 'aground' ? 'sailing' : s.status;
  const trail = s.trail;
  let last = { windFromDeg: 0, windSpeed: 0, offWind: 0, speedKmh: 0 };
  for (let h = 0; h < hours; h++) {
    const w = windFrom(windAt(winds, monthAt(day), lat, lon));
    const off = angleBetween(s.heading, w.fromDeg);
    const v = boatSpeedKmh(w.speed, off);
    last = { windFromDeg: w.fromDeg, windSpeed: w.speed, offWind: off, speedKmh: v };
    day += 1 / 24;
    if (v < 0.5) {
      stuckHours += 1;
      continue;
    }
    const [nl, nn] = destination(lat, lon, s.heading, v);
    if (!isSea(nl, nn)) {
      status = 'aground';
      break;
    }
    lat = nl;
    lon = nn;
    km += v;
    const prev = trail[trail.length - 1];
    if (!prev || distanceKm(prev[0], prev[1], lat, lon) > 40) trail.push([lat, lon]);
    if (distanceKm(lat, lon, target.lat, target.lon) <= target.radiusKm) {
      status = 'arrived';
      trail.push([lat, lon]);
      break;
    }
  }
  return { state: { ...s, lat, lon, day, km, stuckHours, status, trail }, ...last };
}
