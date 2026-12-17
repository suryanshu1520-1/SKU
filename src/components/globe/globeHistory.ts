/**
 * Who held a place, year by year, from Seshat's Cliopatria (CC BY 4.0), baked by
 * scripts/globe/build_history.py into public/assets/globe/history/ on a 0.25-degree grid.
 * Each era carries its Wikipedia and Wikidata ids so a student can read on and check.
 */

const BASE = '/assets/globe/history/';

export interface HistorySource {
  title: string;
  citation: string;
  url: string;
  data: string;
  licence: string;
  note: string;
}

interface HistoryMeta {
  source: HistorySource;
  res: number;
  tile: number;
  tiles: string[];
  minYear: number;
  maxYear: number;
  /** [name, wikipedia phrase, wikidata id, type, member of] */
  entities: [string, string, string, string, string][];
}

export interface PlaceEra {
  name: string;
  from: number;
  to: number;
  wikipedia: string | null;
  wikidata: string | null;
  /** The larger grouping it belonged to, e.g. "Delhi Sultanate" for the Tughlaq dynasty. */
  within: string | null;
}

export interface PlaceHistory {
  eras: PlaceEra[];
  source: HistorySource;
  minYear: number;
  maxYear: number;
}

let metaPromise: Promise<HistoryMeta> | null = null;
const tiles = new Map<string, Promise<ArrayBuffer>>();

function loadMeta(): Promise<HistoryMeta> {
  if (!metaPromise) {
    metaPromise = fetch(`${BASE}entities.json`).then((r) => {
      if (!r.ok) throw new Error(`history entities ${r.status}`);
      return r.json() as Promise<HistoryMeta>;
    });
    metaPromise.catch(() => {
      metaPromise = null;
    });
  }
  return metaPromise;
}

function loadTile(name: string): Promise<ArrayBuffer> {
  let p = tiles.get(name);
  if (!p) {
    p = fetch(`${BASE}${name}`).then((r) => {
      if (!r.ok) throw new Error(`history tile ${r.status}`);
      return r.arrayBuffer();
    });
    p.catch(() => tiles.delete(name));
    tiles.set(name, p);
  }
  return p;
}

const umbrella = (name: string) => name.startsWith('(') && name.endsWith(')');
const unwrap = (name: string) => (umbrella(name) ? name.slice(1, -1) : name);

/** Every state recorded over this point, oldest first. Empty at sea or where none is mapped. */
export async function loadPlaceHistory(lat: number, lon: number): Promise<PlaceHistory | null> {
  const meta = await loadMeta();
  const T = meta.tile;
  const row = Math.min(180 * meta.res - 1, Math.max(0, Math.floor((90 - lat) * meta.res)));
  const col = Math.min(360 * meta.res - 1, Math.max(0, Math.floor(((lon + 540) % 360) * meta.res)));
  const name = `t_${Math.floor(row / T)}_${Math.floor(col / T)}.bin`;
  const base = { source: meta.source, minYear: meta.minYear, maxYear: meta.maxYear };
  if (!meta.tiles.includes(name)) return { eras: [], ...base };
  const buf = await loadTile(name);
  const cells = new Uint16Array(buf, 0, T * T);
  const k = cells[(row % T) * T + (col % T)];
  if (!k) return { eras: [], ...base };
  const head = T * T * 2;
  const n = new DataView(buf).getUint32(head, true);
  const offsets = new Uint32Array(buf, head + 4, n + 1);
  const data = new Int16Array(buf, head + 4 + 4 * (n + 1));
  const all: (PlaceEra & { isUmbrella: boolean })[] = [];
  for (let i = offsets[k - 1]; i < offsets[k]; i += 3) {
    const e = meta.entities[data[i]];
    if (!e) continue;
    all.push({
      name: unwrap(e[0]),
      from: data[i + 1],
      to: data[i + 2],
      wikipedia: e[1] || null,
      wikidata: e[2] || null,
      within: e[4] ? unwrap(e[4]) : null,
      isUmbrella: umbrella(e[0]),
    });
  }
  // A grouping ("Delhi Sultanate") shows through its members; keep it only where no member is mapped
  const members = all.filter((a) => !a.isUmbrella);
  const eras = all
    .filter((a) => !a.isUmbrella || !members.some((m) => m.from <= a.to && m.to >= a.from))
    .map(({ isUmbrella: _u, ...era }) => era)
    .sort((a, b) => a.from - b.from || a.to - b.to);
  return { eras, ...base };
}

export const erasAt = (eras: PlaceEra[], year: number) => eras.filter((e) => e.from <= year && e.to >= year);

/** Years before present are squeezed so recent centuries, where most changes are, get room. */
const SPAN = 2024 + 3400;
export function yearToT(year: number): number {
  return 1 - Math.sqrt(Math.min(1, Math.max(0, (2024 - year) / SPAN)));
}
export function tToYear(t: number): number {
  const u = 1 - Math.min(1, Math.max(0, t));
  return Math.round(2024 - SPAN * u * u);
}

/**
 * Years as people write them: 1862, not "1862 CE". BCE is always marked; CE only for the
 * first millennium, where a bare "150" could be read as a quantity or a BCE date.
 */
export function formatYear(y: number): string {
  // Cliopatria counts -1 as 1 BCE (no year zero is used in its rows)
  if (y < 0) return `${-y} BCE`;
  return y < 1000 ? `${y} CE` : String(y);
}

export function formatSpan(a: number, b: number): string {
  if (a < 0 && b < 0) return `${-a}–${-b} BCE`;
  if (a >= 0 && b >= 0) return b < 1000 ? `${a}–${b} CE` : a < 1000 ? `${a} CE – ${b}` : `${a}–${b}`;
  return `${formatYear(a)} – ${formatYear(b)}`;
}

export { wikipediaUrl } from '../../data/earth-systems/conceptSources';
