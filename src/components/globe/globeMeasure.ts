/**
 * Distance tool maths: the great circle (shortest route over the Earth) and the rhumb line
 * (constant compass bearing, the straight line on a Mercator map), with what each costs.
 * Everything in degrees in and out; coordinates are [lat, lon].
 */

const R_KM = 6371.0088;
const D = Math.PI / 180;

export type LatLon = [number, number];

function wrap180(d: number) {
  return ((((d + 180) % 360) + 360) % 360) - 180;
}

/** Points along the great circle from a to b (inclusive), by spherical interpolation. */
export function greatCirclePoints(a: LatLon, b: LatLon, n = 160): LatLon[] {
  const toV = ([lat, lon]: LatLon) => [Math.cos(lat * D) * Math.cos(lon * D), Math.sin(lat * D), Math.cos(lat * D) * Math.sin(lon * D)];
  const p = toV(a);
  const q = toV(b);
  const dot = Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]));
  const om = Math.acos(dot);
  if (om < 1e-9) return [a, b];
  const so = Math.sin(om);
  const out: LatLon[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const ka = Math.sin((1 - t) * om) / so;
    const kb = Math.sin(t * om) / so;
    const x = ka * p[0] + kb * q[0];
    const y = ka * p[1] + kb * q[1];
    const z = ka * p[2] + kb * q[2];
    out.push([Math.atan2(y, Math.hypot(x, z)) / D, Math.atan2(z, x) / D]);
  }
  return out;
}

const merc = (latDeg: number) => Math.log(Math.tan(Math.PI / 4 + (Math.max(-89.9, Math.min(89.9, latDeg)) * D) / 2));

/** Points along the rhumb line from a to b, taking the shorter way round in longitude. */
export function rhumbPoints(a: LatLon, b: LatLon, n = 160): LatLon[] {
  const dLon = wrap180(b[1] - a[1]);
  const pa = merc(a[0]);
  const pb = merc(b[0]);
  const out: LatLon[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const psi = pa + (pb - pa) * t;
    const lat = (2 * Math.atan(Math.exp(psi)) - Math.PI / 2) / D;
    out.push([lat, wrap180(a[1] + dLon * t)]);
  }
  return out;
}

export interface MeasureStats {
  greatCircleKm: number;
  rhumbKm: number;
  /** Starting compass bearing of the great circle, 0–360. */
  bearingDeg: number;
  /** The single bearing a rhumb-line course holds, 0–360. */
  rhumbBearingDeg: number;
  /** Signed longitude difference b − a, shorter way round. */
  dLonDeg: number;
  /** Local (solar) time difference in minutes: 4 minutes per degree of longitude. */
  solarMinutes: number;
}

export function measure(a: LatLon, b: LatLon): MeasureStats {
  const f1 = a[0] * D;
  const f2 = b[0] * D;
  const dLonDeg = wrap180(b[1] - a[1]);
  const dl = dLonDeg * D;
  const df = f2 - f1;
  const h = Math.sin(df / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) ** 2;
  const greatCircleKm = 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
  const y = Math.sin(dl) * Math.cos(f2);
  const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
  const bearingDeg = ((Math.atan2(y, x) / D) + 360) % 360;
  const dPsi = merc(b[0]) - merc(a[0]);
  const q = Math.abs(dPsi) > 1e-12 ? df / dPsi : Math.cos(f1);
  const rhumbKm = R_KM * Math.sqrt(df * df + q * q * dl * dl);
  const rhumbBearingDeg = ((Math.atan2(dl, dPsi) / D) + 360) % 360;
  return { greatCircleKm, rhumbKm, bearingDeg, rhumbBearingDeg, dLonDeg, solarMinutes: Math.abs(dLonDeg) * 4 };
}

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export function compassPoint(bearing: number): string {
  return POINTS[Math.round(bearing / 45) % 8];
}

export function formatKm(km: number): string {
  return `${Math.round(km).toLocaleString('en-IN')} km`;
}

export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min - h * 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
