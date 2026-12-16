/**
 * Every named river on the map (Natural Earth 10m), with where it rises, where it ends and
 * which rivers join it. Built by scripts/globe/build_rivers.py from the geometry itself.
 */
import type { GlobeLabel } from './globeLenses';

export interface RiverRec {
  id: string;
  name?: string;
  alt?: string;
  /** Natural Earth scale rank: 0-2 great rivers … 9-10 small ones. */
  rank: number;
  km: number;
  source: [number, number];
  mouth: [number, number];
  label: [number, number];
  /** Flat [lon, lat, lon, lat, …] polylines. */
  lines: number[][];
  risesIn?: string;
  into?: { kind: 'sea' | 'river' | 'lake' | 'inland'; name?: string; id?: string; via?: 'delta' };
  tribs?: string[];
}

export interface RiverData {
  rivers: RiverRec[];
  byId: Map<string, RiverRec>;
  byName: Map<string, RiverRec[]>;
}

let riversPromise: Promise<RiverData> | null = null;

export function loadRivers(): Promise<RiverData> {
  if (!riversPromise) {
    riversPromise = fetch('/assets/globe/rivers.json')
      .then((r) => {
        if (!r.ok) throw new Error(`rivers.json ${r.status}`);
        return r.json() as Promise<{ rivers: RiverRec[] }>;
      })
      .then(({ rivers }) => {
        const byId = new Map(rivers.map((r) => [r.id, r]));
        const byName = new Map<string, RiverRec[]>();
        for (const r of rivers) {
          if (!r.name) continue;
          const list = byName.get(r.name) ?? [];
          list.push(r);
          byName.set(r.name, list);
        }
        for (const list of byName.values()) list.sort((a, b) => b.km - a.km);
        return { rivers, byId, byName };
      });
    riversPromise.catch(() => {
      riversPromise = null;
    });
  }
  return riversPromise;
}

/** One label per named river, on its stem 40 % of the way up from the mouth. Big rivers show first. */
export function buildRiverLabels(data: RiverData | null, on: boolean): GlobeLabel[] {
  if (!data || !on) return [];
  const out: GlobeLabel[] = [];
  for (const r of data.rivers) {
    if (!r.name || r.km < 60) continue;
    const big = r.rank <= 2 || r.km >= 2000;
    out.push({
      key: `river-${r.id}`,
      text: r.name,
      lat: r.label[0],
      lon: r.label[1],
      kind: 'river',
      riverId: r.id,
      priority: 30 - Math.min(9, r.rank) * 2 + Math.min(6, r.km / 600),
      maxDist: big ? undefined : r.rank <= 4 ? 3.0 : r.rank <= 6 ? 2.3 : r.rank <= 8 ? 1.85 : 1.6,
    });
  }
  return out;
}

/** Flat [lon, lat] rings split into big rivers (always drawn) and the fine network (drawn up close). */
export function riverRings(data: RiverData | null): { major: number[][]; minor: number[][] } | null {
  if (!data) return null;
  const major: number[][] = [];
  const minor: number[][] = [];
  for (const r of data.rivers) {
    const target = r.rank <= 5 || r.km >= 900 ? major : minor;
    for (const ln of r.lines) if (ln.length >= 4) target.push(ln);
  }
  return { major, minor };
}

function hav(lat1: number, lon1: number, lat2: number, lon2: number) {
  const r = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * r) / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** The named river closest to a point, if one passes within maxKm. */
export function nearestRiver(data: RiverData | null, lat: number, lon: number, maxKm = 30): { river: RiverRec; km: number } | null {
  if (!data) return null;
  const box = maxKm / 90;
  let best: RiverRec | null = null;
  let bestKm = maxKm;
  for (const r of data.rivers) {
    if (!r.name) continue;
    for (const ln of r.lines) {
      for (let i = 0; i < ln.length; i += 2) {
        const x = ln[i];
        const y = ln[i + 1];
        if (Math.abs(y - lat) > box || Math.abs(x - lon) > box * 2.5) continue;
        const d = hav(lat, lon, y, x);
        if (d < bestKm) {
          bestKm = d;
          best = r;
        }
      }
    }
  }
  return best ? { river: best, km: bestKm } : null;
}

/** "It rises in … and ends in …", in one plain sentence. */
export function riverEnds(r: RiverRec): { rises: string; ends: string } {
  const rises = r.risesIn ? `Rises in ${r.risesIn}` : 'Its source is not named in the map data';
  const i = r.into;
  let ends = 'Its end is not named in the map data';
  if (i?.kind === 'sea') ends = i.name ? `Ends in the ${i.name.replace(/^the /i, '')}${i.via === 'delta' ? ', through its delta' : ''}` : 'Reaches the sea';
  else if (i?.kind === 'river') ends = `Joins the ${i.name}`;
  else if (i?.kind === 'lake') ends = `Ends in ${/lake|reservoir/i.test(i.name ?? '') ? '' : 'Lake '}${i.name}`;
  else if (i?.kind === 'inland') ends = 'Ends inland: it never reaches the sea';
  return { rises, ends };
}
