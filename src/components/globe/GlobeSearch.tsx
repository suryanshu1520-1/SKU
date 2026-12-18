import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, CornerDownLeft } from 'lucide-react';
import type { Atlas } from './globeAtlas';
import type { RiverData } from './globeRivers';
import { conceptIndex } from './globeConcepts';
import { FEATURE_REGISTRY, HISTORICAL_ANCHOR_REGISTRY } from '../../data/earth-systems';
import { COUNTRY_ATLAS } from '../../data/earth-systems/country-atlas';
import { nodeName } from './globeLenses';
import type { PhenomenonRecord } from '../../data/earth-systems/phenomenaCatalogue';

export type SearchKind =
  | 'place'
  | 'country'
  | 'state'
  | 'city'
  | 'river'
  | 'sea'
  | 'lake'
  | 'landform'
  | 'system'
  | 'dossier'
  | 'concept'
  | 'phenomenon'
  | 'coord';

export interface SearchHit {
  key: string;
  title: string;
  sub: string;
  kind: SearchKind;
  lat?: number;
  lon?: number;
  /** River id, causal node id, concept id or ISO3, depending on the kind. */
  id?: string;
  /** Pre-computed lowercase, accent-free search text. */
  hay: string;
  boost: number;
}

const KIND_TAG: Record<SearchKind, string> = {
  place: 'Place',
  country: 'Country',
  state: 'Indian state',
  city: 'City',
  river: 'River',
  sea: 'Sea',
  lake: 'Lake',
  landform: 'Landform',
  system: 'On the globe',
  dossier: 'Country atlas',
  concept: 'Explainer',
  phenomenon: 'Phenomenon',
  coord: 'Coordinates',
};

const fold = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

function parseCoords(q: string): [number, number] | null {
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])?\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?\s*$/i.exec(q);
  if (!m) return null;
  let lat = parseFloat(m[1]);
  let lon = parseFloat(m[3]);
  if (m[2]?.toUpperCase() === 'S') lat = -Math.abs(lat);
  if (m[4]?.toUpperCase() === 'W') lon = -Math.abs(lon);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return [lat, lon];
}

export function buildSearchIndex(
  atlas: Atlas | null,
  rivers: RiverData | null,
  conceptsReady: boolean,
  phenomena: readonly PhenomenonRecord[] = []
): SearchHit[] {
  const out: SearchHit[] = [];
  const add = (h: Omit<SearchHit, 'hay'> & { also?: string }) => {
    const { also, ...rest } = h;
    out.push({ ...rest, hay: fold(`${h.title} ${also ?? ''}`) });
  };
  for (const d of COUNTRY_ATLAS) {
    add({ key: `dos-${d.iso3}`, title: `${d.name}: grows, mines, trades`, sub: 'Country atlas', kind: 'dossier', id: d.iso3, boost: 14, also: d.name });
  }
  if (atlas) {
    for (const c of atlas.countries) add({ key: `c-${c.iso3}`, title: c.name, sub: c.subregion ?? '', kind: 'country', lat: c.label[0], lon: c.label[1], id: c.iso3, boost: 12 - c.rank });
    for (const s of atlas.states) add({ key: `s-${s.name}`, title: s.name, sub: `${s.kind}, India`, kind: 'state', lat: s.label[0], lon: s.label[1], boost: 9 });
    const nameOf = new Map(atlas.countries.map((c) => [c.iso3, c.name]));
    for (const c of atlas.cities)
      add({
        key: `ci-${c.n}-${c.lat}`,
        title: c.n,
        sub: [c.s, nameOf.get(c.c) ?? c.c].filter(Boolean).join(', '),
        kind: 'city',
        lat: c.lat,
        lon: c.lon,
        boost: (c.cap === 1 ? 10 : c.cap === 2 ? 6 : 0) + Math.max(0, 8 - c.rank),
      });
    for (const m of atlas.marine) add({ key: `m-${m.n}-${m.lat}`, title: m.n, sub: m.kind, kind: 'sea', lat: m.lat, lon: m.lon, boost: 6 - m.rank });
    for (const l of atlas.lakes) add({ key: `l-${l.n}-${l.lat}`, title: l.n, sub: 'Lake', kind: 'lake', lat: l.lat, lon: l.lon, boost: 4 - l.rank });
    for (const r of atlas.regions) add({ key: `r-${r.n}-${r.lat}`, title: r.n, sub: r.kind, kind: 'landform', lat: r.lat, lon: r.lon, boost: 5 - r.rank });
  }
  if (rivers) {
    for (const r of rivers.rivers) {
      if (!r.name) continue;
      const where = r.risesIn ? `Rises in ${r.risesIn}` : '';
      add({ key: `rv-${r.id}`, title: r.name, sub: `${r.km.toLocaleString()} km · ${where}`, kind: 'river', id: r.id, lat: r.label[0], lon: r.label[1], boost: 10 - r.rank + Math.min(4, r.km / 800), also: r.alt });
    }
  }
  for (const f of Object.values(FEATURE_REGISTRY)) add({ key: `f-${f.id}`, title: nodeName(f.id), sub: 'Cause and effect on the globe', kind: 'system', id: f.id, boost: 7 });
  for (const a of Object.values(HISTORICAL_ANCHOR_REGISTRY)) add({ key: `a-${a.id}`, title: nodeName(a.id), sub: a.anchor_type.replace(/_/g, ' '), kind: 'system', id: a.id, boost: 7 });
  for (const p of phenomena) add({ key: `ph-${p.id}`, title: p.name, sub: p.where, kind: 'phenomenon', id: p.id, boost: 9 });
  if (conceptsReady) for (const c of conceptIndex()) add({ key: `k-${c.id}`, title: c.title, sub: c.kind === 'plate' ? 'Tectonic plate' : c.kind === 'biome' ? 'Biome' : 'Explainer', kind: 'concept', id: c.id, boost: 8 });
  return out;
}

function score(h: SearchHit, q: string): number {
  const t = h.hay;
  if (t === q) return 100 + h.boost;
  if (t.startsWith(q)) return 80 + h.boost;
  if (t.includes(` ${q}`)) return 60 + h.boost;
  if (t.includes(q)) return 35 + h.boost;
  return 0;
}

interface GlobeSearchProps {
  index: SearchHit[];
  onPick: (hit: SearchHit) => void;
}

/**
 * One box for the whole globe: type a place, river, sea, system or idea, or paste coordinates,
 * and go there. Ctrl+K or "/" opens it from anywhere on the page.
 */
export default function GlobeSearch({ index, onPick }: GlobeSearchProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest('input, textarea, [contenteditable="true"]');
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 0);
  }, [open]);

  const results = useMemo(() => {
    const query = fold(q.trim());
    if (!query) return [];
    const hits: SearchHit[] = [];
    const coord = parseCoords(q);
    if (coord) hits.push({ key: 'coord', title: `${Math.abs(coord[0]).toFixed(2)}° ${coord[0] >= 0 ? 'N' : 'S'}, ${Math.abs(coord[1]).toFixed(2)}° ${coord[1] >= 0 ? 'E' : 'W'}`, sub: 'Go to this point and read it', kind: 'coord', lat: coord[0], lon: coord[1], hay: '', boost: 0 });
    const scored: { h: SearchHit; s: number }[] = [];
    for (const h of index) {
      const s = score(h, query);
      if (s > 0) scored.push({ h, s });
    }
    scored.sort((a, b) => b.s - a.s);
    const seen = new Set<string>();
    for (const { h } of scored) {
      const k = `${h.kind}|${h.title}|${h.sub}`;
      if (seen.has(k)) continue;
      seen.add(k);
      hits.push(h);
      if (hits.length >= 24) break;
    }
    return hits;
  }, [q, index]);

  useEffect(() => setActive(0), [q]);

  const close = () => {
    setOpen(false);
    setQ('');
  };
  const pick = (h: SearchHit) => {
    onPick(h);
    close();
  };

  return (
    <>
      <button
        type="button"
        data-testid="globe-search-toggle"
        onClick={() => setOpen(true)}
        aria-label="Search the globe"
        title="Search the globe (Ctrl+K)"
        className="h-9 max-md:h-10 max-md:w-10 md:px-3 rounded-[7px] bg-[#071630] border border-[rgba(224,208,171,0.2)] hover:border-[rgba(224,208,171,0.45)] text-[#f4ecd8] font-sans text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]"
      >
        <Search className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="max-md:hidden">Search</span>
        <kbd className="max-lg:hidden ml-1 px-1 rounded-[4px] border border-[rgba(224,208,171,0.2)] font-sans text-[11px] text-[#8fa0b8]">/</kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-start justify-center pt-[12vh] px-3 bg-[#050b1a]/55 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div
            role="dialog"
            aria-label="Search the globe"
            data-testid="globe-search"
            className="w-full max-w-[600px] bg-[#071630] border border-[rgba(224,208,171,0.22)] rounded-[12px] shadow-[0_24px_60px_rgba(0,0,0,0.5)] overflow-hidden motion-safe:animate-[tark-fade-in_140ms_ease-out]"
          >
            <label className="flex items-center gap-3 px-4 h-14 border-b border-[rgba(224,208,171,0.12)]">
              <Search className="w-5 h-5 text-[#8fa0b8] shrink-0" aria-hidden="true" />
              <span className="sr-only">Search places, rivers and ideas</span>
              <input
                ref={inputRef}
                data-testid="globe-search-input"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') close();
                  else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActive((a) => Math.min(results.length - 1, a + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActive((a) => Math.max(0, a - 1));
                  } else if (e.key === 'Enter' && results[active]) pick(results[active]);
                }}
                placeholder="A place, river, sea, plate, biome or idea… or 12.97, 77.59"
                className="flex-1 min-w-0 bg-transparent font-sans text-[16px] text-[#f4ecd8] placeholder:text-[#6e7d94] focus:outline-none"
              />
              <button
                type="button"
                onClick={close}
                aria-label="Close search"
                className="w-9 h-9 -mr-2 rounded-[7px] text-[#8fa0b8] hover:text-[#f4ecd8] inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e0d0ab]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </label>
            {q.trim() && (
              <ul className="max-h-[56vh] overflow-y-auto custom-scrollbar py-1.5" role="listbox" aria-label="Results">
                {results.length === 0 && <li className="px-4 py-4 font-serif text-[15px] text-[#b5c1d1]">Nothing on the globe matches “{q}”.</li>}
                {results.map((h, i) => (
                  <li key={h.key} role="option" aria-selected={i === active}>
                    <button
                      type="button"
                      data-testid={`globe-search-hit-${h.kind}`}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => pick(h)}
                      className={`w-full px-4 min-h-12 py-1.5 flex items-center gap-3 text-left cursor-pointer ${i === active ? 'bg-[rgba(224,208,171,0.08)]' : ''}`}
                    >
                      <span className="flex-1 min-w-0">
                        <span className="block font-sans text-[15px] text-[#f4ecd8] truncate">{h.title}</span>
                        {h.sub && <span className="block font-sans text-[12px] text-[#8fa0b8] truncate">{h.sub}</span>}
                      </span>
                      <span className="shrink-0 font-sans text-[12px] text-[#a6e3ee]">{KIND_TAG[h.kind]}</span>
                      {i === active && <CornerDownLeft className="w-3.5 h-3.5 text-[#8fa0b8] shrink-0" aria-hidden="true" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!q.trim() && (
              <p className="px-4 py-3.5 font-sans text-[13px] text-[#8fa0b8]">
                Try “Godavari”, “Mekong”, “Bay of Bengal”, “Ring of Fire”, “Indian Plate”, “Mediterranean”, “Thailand” or “Western Ghats”.
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
