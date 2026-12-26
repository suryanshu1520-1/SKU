import type { EarthSystemLayer } from '../../types/earthSystems';

export const BASE_1X_DELTA = 0.002;
export const MAX_25X_DELTA = 0.048;

export const LAYER_OFFSETS: Record<EarthSystemLayer, number> = {
  relief_bathymetry: 0.0,
  tectonics: 0.004,
  rivers_basins: 0.006,
  orographic: 0.008,
  historical_chokepoints: 0.01,
  ocean_currents: 0.012,
  wind_belts: 0.028,
};

export interface ElevGrid {
  width: number;
  height: number;
  lat_order: 'south_to_north' | 'north_to_south';
  lon_order: 'west_to_east';
  values: number[];
}

export interface OrographicSample {
  dist_km: number;
  elev_m: number;
  zone: 'windward' | 'crest' | 'leeward';
}

export interface OrographicProfile {
  id: string;
  name: string;
  start_latlon: [number, number];
  end_latlon: [number, number];
  samples: OrographicSample[];
}

export interface GeodataCountry {
  iso3: string;
  name: string;
  lat: number;
  lon: number;
  subregion: string;
}

export interface GeodataTectonicBoundary {
  id: string;
  name: string;
  type: 'convergent' | 'divergent' | 'transform';
  raw_type?: string;
  coords: [number, number][];
}

export interface GeodataVolcano {
  id: string;
  name: string;
  lat: number;
  lon: number;
  elev_m: number;
  type: string;
  country: string;
}

export interface GeodataRiver {
  id: string;
  name: string;
  basin_id: string;
  strahler_order: number;
  parent_river_id?: string;
  coords_mouth_to_source: [number, number][];
}

export interface GlobeGeodata {
  meta: {
    generated_by: string;
    sources: string[];
    base_1x_delta: number;
    max_25x_delta: number;
  };
  elev_grid: ElevGrid;
  countries: GeodataCountry[];
  tectonic_boundaries: GeodataTectonicBoundary[];
  volcanoes: GeodataVolcano[];
  rivers: GeodataRiver[];
  orographic_profiles: Record<string, OrographicProfile>;
}

/**
 * Mandatory shared Blender <-> Three.js Y-up coordinate conversion.
 * lat = 0, lon = 0 -> +X
 * lat = 0, lon = +90E -> -Z
 * lat = +90N -> +Y
 */
export function latLonToVector3(
  latDeg: number,
  lonDeg: number,
  radius = 1.0
): [number, number, number] {
  const latRad = (latDeg * Math.PI) / 180;
  const lonRad = (lonDeg * Math.PI) / 180;
  const cosLat = Math.cos(latRad);
  return [
    radius * cosLat * Math.cos(lonRad),
    radius * Math.sin(latRad),
    -radius * cosLat * Math.sin(lonRad),
  ];
}

export function vector3ToLatLon(
  x: number,
  y: number,
  z: number
): { lat: number; lon: number } {
  const r = Math.hypot(x, y, z) || 1;
  const lat = (Math.asin(Math.max(-1, Math.min(1, y / r))) * 180) / Math.PI;
  const lon = (Math.atan2(-z, x) * 180) / Math.PI;
  return { lat, lon };
}

export function getMorphInfluence(zExaggeration: number): number {
  const clamped = Math.max(1, Math.min(25, zExaggeration));
  return (clamped - 1) / 24;
}

/**
 * Bilinear interpolation over globe_geodata.json elev_grid.
 * elev_grid is stored 360x180 south_to_north (row 0 = -89.5S, row 179 = +89.5N)
 * and west_to_east (col 0 = -179.5W, col 359 = +179.5E).
 */
export function sampleElevNorm(
  latDeg: number,
  lonDeg: number,
  elevGrid: ElevGrid | null | undefined
): number {
  if (!elevGrid || !elevGrid.values || elevGrid.values.length === 0) return 0;
  const { width, height, values, lat_order } = elevGrid;

  const lonWrapped = ((((lonDeg + 180) % 360) + 360) % 360) - 180;
  const latClamped = Math.max(-89.5, Math.min(89.5, latDeg));

  const x = ((lonWrapped + 179.5) / 360) * width;
  const yRaw = ((latClamped + 89.5) / 180) * height;
  const y = lat_order === 'north_to_south' ? height - 1 - yRaw : yRaw;

  const x0 = Math.floor(x);
  const y0 = Math.max(0, Math.min(height - 1, Math.floor(y)));
  const x1 = (x0 + 1) % width;
  const y1 = Math.max(0, Math.min(height - 1, y0 + 1));

  const fx = x - x0;
  const fy = y - y0;

  const x0Wrapped = ((x0 % width) + width) % width;
  const x1Wrapped = ((x1 % width) + width) % width;

  const v00 = values[y0 * width + x0Wrapped] ?? 0;
  const v10 = values[y0 * width + x1Wrapped] ?? 0;
  const v01 = values[y1 * width + x0Wrapped] ?? 0;
  const v11 = values[y1 * width + x1Wrapped] ?? 0;

  return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
}

export function getTerrainDelta(
  latDeg: number,
  lonDeg: number,
  morphInfluence: number,
  elevGrid: ElevGrid | null | undefined
): number {
  const en = sampleElevNorm(latDeg, lonDeg, elevGrid);
  return en * (BASE_1X_DELTA + (MAX_25X_DELTA - BASE_1X_DELTA) * morphInfluence);
}

/**
 * Mandatory radial coupling formula so overlays rise and fall in lockstep
 * with Earth_Relief_Mesh morphTargetInfluences[0] and are never buried at 25x.
 */
export function getCoupledRadius(
  latDeg: number,
  lonDeg: number,
  morphInfluence: number,
  layerOffset: number,
  elevGrid: ElevGrid | null | undefined
): number {
  const terrainDelta = getTerrainDelta(latDeg, lonDeg, morphInfluence, elevGrid);
  return 1.0 + Math.max(0, terrainDelta) + layerOffset;
}

/**
 * Generates coupled 3D points along a sequence of [lat, lon] waypoints using
 * spherical linear interpolation (slerp) so curves hug the globe cleanly.
 */
export function generateCoupledCurvePoints(
  coords: [number, number][],
  morphInfluence: number,
  layerOffset: number,
  elevGrid: ElevGrid | null | undefined,
  subdivisionsPerSegment = 8,
  arcLift = 0
): [number, number, number][] {
  if (coords.length === 0) return [];
  if (coords.length === 1) {
    const [lat, lon] = coords[0];
    const r = getCoupledRadius(lat, lon, morphInfluence, layerOffset, elevGrid);
    return [latLonToVector3(lat, lon, r)];
  }

  // Unwrap longitudes so every step takes the short way round, then pass a Catmull-Rom spline
  // through the anchors: the curve still hits every anchor, but bends smoothly instead of
  // turning a corner at each one. With two anchors it is exactly the straight interpolation.
  const pts: [number, number][] = [[coords[0][0], coords[0][1]]];
  for (let i = 1; i < coords.length; i++) {
    let dLon = coords[i][1] - coords[i - 1][1];
    if (dLon > 180) dLon -= 360;
    if (dLon < -180) dLon += 360;
    pts.push([coords[i][0], pts[i - 1][1] + dLon]);
  }
  const n = pts.length;
  const at = (k: number): [number, number] => {
    if (k < 0) return [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]];
    if (k >= n) return [2 * pts[n - 1][0] - pts[n - 2][0], 2 * pts[n - 1][1] - pts[n - 2][1]];
    return pts[k];
  };
  const cr = (a: number, b: number, c: number, d: number, t: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);

  const out: [number, number, number][] = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const steps = i === n - 2 ? subdivisionsPerSegment : subdivisionsPerSegment - 1;
    for (let s = 0; s <= steps; s++) {
      const t = s / subdivisionsPerSegment;
      const lat = Math.max(-89.9, Math.min(89.9, cr(p0[0], p1[0], p2[0], p3[0], t)));
      let lon = cr(p0[1], p1[1], p2[1], p3[1], t);
      lon = ((((lon + 180) % 360) + 360) % 360) - 180;
      const globalT = (i + t) / (n - 1);
      const lift = arcLift > 0 ? Math.sin(Math.PI * globalT) * arcLift : 0;
      const r = getCoupledRadius(lat, lon, morphInfluence, layerOffset, elevGrid) + lift;
      out.push(latLonToVector3(lat, lon, r));
    }
  }
  return out;
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/**
 * Seasonal ITCZ latitude as a function of longitude and month (1..12).
 * Migrates strongly north over the Asian/Indian landmass during JJA (months 6-9)
 * because low-heat-capacity continental crust + Tibetan Plateau heating pulls the
 * thermal equator to ~25-28N over South Asia while oceans remain near ~5-12N.
 */
export function getItczLatitude(lonDeg: number, month: number): number {
  // Phase: July (month 7) = +1.0 (boreal summer peak), January (month 1) = -1.0 (austral summer peak)
  const seasonal = -Math.cos(((month - 1) / 12) * Math.PI * 2);
  // Over oceans, ITCZ shifts roughly from -5S (Jan) to +11N (Jul)
  const baseLat = 3.0 + seasonal * 8.0;

  // Regional land-sea thermal asymmetry bumps:
  // South/East Asia (55E..120E) pulls ITCZ dramatically north in summer (to about 25N, over the Ganga plain, in July)
  const asiaDist = Math.abs(lonDeg - 82);
  const asiaBump =
    asiaDist < 42 && seasonal > -0.2
      ? Math.cos((asiaDist / 42) * (Math.PI / 2)) * Math.max(0, seasonal + 0.15) * 12.2
      : 0;

  // West/Central Africa (15W..45E) pulls ITCZ up to ~18N in JJA and ~10S in DJF
  const africaDist = Math.abs(lonDeg - 18);
  const africaBump =
    africaDist < 30
      ? Math.cos((africaDist / 30) * (Math.PI / 2)) * seasonal * 6.5
      : 0;

  return Math.max(-18, Math.min(28, baseLat + asiaBump + africaBump));
}

export function getMeanItczLatitude(month: number): number {
  let sum = 0;
  const samples = 36;
  for (let i = 0; i < samples; i++) {
    const lon = -180 + i * (360 / samples);
    sum += getItczLatitude(lon, month);
  }
  return sum / samples;
}

export type MonsoonPhase = 'SW Summer Monsoon' | 'NE Winter Monsoon' | 'Transition';

export function getMonsoonPhase(month: number): MonsoonPhase {
  if (month >= 6 && month <= 9) return 'SW Summer Monsoon';
  if (month >= 11 || month <= 3) return 'NE Winter Monsoon';
  return 'Transition';
}

export interface WindVectorSample {
  lat: number;
  lon: number;
  /** Azimuthal direction in degrees: 0 = North, 90 = East, 180 = South, 270 = West */
  bearingDeg: number;
  belt: 'trade' | 'westerly' | 'polar' | 'monsoon_sw' | 'monsoon_ne';
  strength: number;
}

/**
 * Generates deterministic global Coriolis wind belt + monsoon reversal samples
 * for a given Month (1..12).
 */
export function generateWindFieldSamples(month: number): WindVectorSample[] {
  const samples: WindVectorSample[] = [];
  const monsoon = getMonsoonPhase(month);

  for (let lat = -70; lat <= 70; lat += 14) {
    const lonStep = Math.abs(lat) > 50 ? 28 : 20;
    for (let lon = -170; lon <= 170; lon += lonStep) {
      const itcz = getItczLatitude(lon, month);
      const relLat = lat - itcz;

      // South & Southeast Asia monsoon corridor (lat 0..28N, lon 48E..125E)
      const inAsianMonsoon = lat >= 0 && lat <= 28 && lon >= 48 && lon <= 125;
      if (inAsianMonsoon && monsoon === 'SW Summer Monsoon') {
        samples.push({
          lat,
          lon,
          bearingDeg: 45, // blowing toward NE (SW -> NE)
          belt: 'monsoon_sw',
          strength: 1.25,
        });
        continue;
      }
      if (inAsianMonsoon && monsoon === 'NE Winter Monsoon') {
        samples.push({
          lat,
          lon,
          bearingDeg: 225, // blowing toward SW (NE -> SW)
          belt: 'monsoon_ne',
          strength: 1.05,
        });
        continue;
      }

      const absLat = Math.abs(lat);
      if (absLat >= 58) {
        // Polar Easterlies
        samples.push({
          lat,
          lon,
          bearingDeg: lat > 0 ? 240 : 295,
          belt: 'polar',
          strength: 0.85,
        });
      } else if (absLat >= 31) {
        // Prevailing Westerlies (Coriolis right in NH -> NE; left in SH -> SE)
        samples.push({
          lat,
          lon,
          bearingDeg: lat > 0 ? 68 : 112,
          belt: 'westerly',
          strength: 1.1,
        });
      } else {
        // Hadley Trade Winds converging toward ITCZ
        const bearing = relLat >= 0 ? 235 : 305; // NE Trades (to SW) vs SE Trades (to NW)
        samples.push({
          lat,
          lon,
          bearingDeg: bearing,
          belt: 'trade',
          strength: 0.95,
        });
      }
    }
  }
  return samples;
}
