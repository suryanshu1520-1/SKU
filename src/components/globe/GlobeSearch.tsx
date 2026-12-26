import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CornerDownLeft, Search, X } from 'lucide-react';
import { haversineKm, type Atlas } from './globeAtlas';
import type { RiverData } from './globeRivers';
import { conceptIndex } from './globeConcepts';
import { FEATURE_REGISTRY, HISTORICAL_ANCHOR_REGISTRY } from '../../data/earth-systems';
import { COUNTRY_ATLAS } from '../../data/earth-systems/country-atlas';
import type { DistrictNameRow } from '../../data/earth-systems/districts';
import { LENSES, LENS_BY_KEY, nodeName, type LensKey } from './globeLenses';
import { JUMPS } from './globeTopics';
import { OpenRow, focusRing } from './globeUi';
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
  | 'district'
  | 'view'
  | 'coord';

export interface SearchHit {
  key: string;
  title: string;
  sub: string;
  kind: SearchKind;
  lat?: number;
  lon?: number;
  /** River id, causal node id, concept id, jump id or ISO3, depending on the kind. */
  id?: string;
  /** Said on the right in place of the kind's own word. */
  tag?: string;
  /** Folded ahead of time, so a keystroke only compares: the title and any other full names... */
  names: string[];
  /** ...the title's words, and the other words that lead here. */
  titleWords: string[];
  moreWords: string[];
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
  district: 'District',
  view: 'View',
  coord: 'Coordinates',
};

const FILLER = new Set(['the', 'of', 'in', 'a', 'and', 'does', 'why', 'when', 'where', 'what', 'is']);

/** Lowercase words without accents, apostrophes, hyphens or filler ("in" alone may be the start of "India"). */
function foldWords(s: string): string[] {
  const words = s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’‘ʻ]/g, '')
    .toLowerCase()
    .replace(/ø/g, 'o')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const kept = words.filter((w) => !FILLER.has(w));
  return kept.length ? kept : words;
}

/** Everyday names the data lacks (it already knows Ganges and Cauvery). */
const OTHER_NAMES: Record<string, string[]> = {
  Mumbai: ['Bombay'],
  Chennai: ['Madras'],
  Kolkata: ['Calcutta'],
  Varanasi: ['Benares', 'Banaras'],
  Beijing: ['Peking'],
  Myanmar: ['Burma'],
  'Sri Lanka': ['Ceylon'],
  Iran: ['Persia'],
  Nyanza: ['Lake Victoria'],
};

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
  phenomena: readonly PhenomenonRecord[] = [],
  districts: readonly DistrictNameRow[] = []
): SearchHit[] {
  const out: SearchHit[] = [];
  /** `aka` holds other full names for the thing; `also` holds loose words that lead to it. */
  const add = ({ aka = [], also = '', ...h }: Omit<SearchHit, 'names' | 'titleWords' | 'moreWords'> & { aka?: string[]; also?: string }) => {
    const others = [...aka, ...(OTHER_NAMES[h.title] ?? [])];
    const titleWords = foldWords(h.title);
    out.push({ ...h, names: [titleWords.join(' '), ...others.map((n) => foldWords(n).join(' '))], titleWords, moreWords: foldWords(`${others.join(' ')} ${also}`) });
  };
  for (const d of COUNTRY_ATLAS) {
    add({ key: `dos-${d.iso3}`, title: `${d.name}: grows, mines, trades`, sub: 'Country atlas', kind: 'dossier', id: d.iso3, boost: 7 });
  }
  if (atlas) {
    for (const c of atlas.countries) add({ key: `c-${c.iso3}`, title: c.name, sub: c.subregion ?? '', kind: 'country', lat: c.label[0], lon: c.label[1], id: c.iso3, boost: 12 - c.rank });
    for (const s of atlas.states) add({ key: `s-${s.name}`, title: s.name, sub: `${s.kind}, India`, kind: 'state', lat: s.label[0], lon: s.label[1], boost: 9, also: 'state' });
    const nameOf = new Map(atlas.countries.map((c) => [c.iso3, c.name]));
    for (const c of atlas.cities) {
      const sub = [c.s, nameOf.get(c.c) ?? c.c].filter(Boolean).join(', ');
      add({ key: `ci-${c.n}-${c.lat}`, title: c.n, sub, kind: 'city', lat: c.lat, lon: c.lon, boost: cityBoost(c), also: `${sub} city` });
    }
    for (const m of atlas.marine) add({ key: `m-${m.n}-${m.lat}`, title: m.n, sub: m.kind, kind: 'sea', lat: m.lat, lon: m.lon, boost: 6 - m.rank, also: m.kind });
    for (const l of atlas.lakes) add({ key: `l-${l.n}-${l.lat}`, title: l.n, sub: 'Lake', kind: 'lake', lat: l.lat, lon: l.lon, boost: 4 - l.rank, also: 'lake' });
    for (const r of [...atlas.regions, ...(atlas.landforms ?? [])]) add({ key: `r-${r.n}-${r.lat}`, title: r.n, sub: r.kind, kind: 'landform', lat: r.lat, lon: r.lon, boost: 5 - r.rank, also: r.kind });
    for (const p of atlas.peaks ?? []) add({ key: `pk-${p.n}-${p.lat}`, title: p.n, sub: [p.kind, p.elev && `${p.elev.toLocaleString('en-IN')} m`].filter(Boolean).join(', '), kind: 'landform', lat: p.lat, lon: p.lon, boost: 5 - p.rank, also: p.kind });
  }
  if (rivers) {
    for (const r of rivers.rivers) {
      if (!r.name) continue;
      const where = r.risesIn ? `Rises in ${r.risesIn}` : '';
      add({ key: `rv-${r.id}`, title: r.name, sub: `${r.km.toLocaleString()} km · ${where}`, kind: 'river', id: r.id, lat: r.label[0], lon: r.label[1], boost: 10 - r.rank + Math.min(4, r.km / 800), aka: r.alt ? [r.alt] : [], also: 'river' });
    }
  }
  for (const f of Object.values(FEATURE_REGISTRY)) add({ key: `f-${f.id}`, title: nodeName(f.id), sub: 'Cause and effect on the globe', kind: 'system', id: f.id, boost: 7 });
  for (const a of Object.values(HISTORICAL_ANCHOR_REGISTRY)) add({ key: `a-${a.id}`, title: nodeName(a.id), sub: a.anchor_type.replace(/_/g, ' '), kind: 'system', id: a.id, boost: 7 });
  for (const p of phenomena) add({ key: `ph-${p.id}`, title: p.name, sub: p.where, kind: 'phenomenon', id: p.id, boost: 9 });
  if (conceptsReady) for (const c of conceptIndex()) add({ key: `k-${c.id}`, title: c.title, sub: c.kind === 'plate' ? 'Tectonic plate' : c.kind === 'biome' ? 'Biome' : 'Explainer', kind: 'concept', id: c.id, boost: 8 });
  const cities = new Map<string, Atlas['cities']>();
  for (const c of atlas?.cities ?? []) cities.set(c.n, [...(cities.get(c.n) ?? []), c]);
  for (const [name, state, lat, lon] of districts) {
    // A town and the district around it share a name: the town leads unless "district" is typed
    const town = cities.get(name)?.find((c) => haversineKm(lat, lon, c.lat, c.lon) <= 60);
    add({ key: `d-${name}-${state}`, title: name, sub: state, kind: 'district', lat, lon, boost: town ? Math.min(5, cityBoost(town) - 0.5) : 5, aka: [`${name} district`], also: state });
  }
  for (const j of JUMPS) add({ key: `j-${j.id}`, title: j.title, sub: '', kind: 'view', id: j.id, tag: j.lens ? LENS_BY_KEY[j.lens].label : 'Map tools', boost: 10, also: j.words });
  return out;
}

const cityBoost = (c: Atlas['cities'][number]) => (c.cap === 1 ? 10 : c.cap === 2 ? 6 : 0) + Math.max(0, 8 - c.rank);

interface Query {
  words: string[];
  text: string;
  joined: string;
}

function starts(words: string[], w: string): boolean {
  for (const x of words) if (x.startsWith(w)) return true;
  return false;
}

function score(h: SearchHit, q: Query): number {
  if (h.names.includes(q.text)) return 400 + h.boost;
  if (h.names.some((n) => n.startsWith(q.text))) return 300 + h.boost;
  // "mohenjodaro" and "elnino": the spaces are often left out
  if (q.joined.length >= 5 && h.titleWords.length > 1 && h.titleWords.join('').startsWith(q.joined)) return 300 + h.boost;
  let inTitle = true;
  for (const w of q.words) {
    if (starts(h.titleWords, w)) continue;
    if (!starts(h.moreWords, w)) return 0;
    inTitle = false;
  }
  return (inTitle ? 200 : 100) + h.boost;
}

/** Whether what is left of `typed` continues `word` from `at`: 2 to its end, 1 part of the way, 0 not at all. */
function restFits(typed: string, from: number, word: string, at: number): 0 | 1 | 2 {
  const left = typed.length - from;
  if (at + left > word.length) return 0;
  for (let i = 0; i < left; i++) if (typed.charCodeAt(from + i) !== word.charCodeAt(at + i)) return 0;
  return at + left === word.length ? 2 : 1;
}

/** One letter wrong, missing, extra or swapped with its neighbour: 2 for the whole word, 1 for its start, 0 for no. */
function oneSlip(typed: string, word: string): number {
  if (word.length < typed.length - 1) return 0;
  let i = 0;
  while (i < typed.length && typed.charCodeAt(i) === word.charCodeAt(i)) i++;
  const swapped = typed[i + 1] === word[i] && typed[i] === word[i + 1];
  return Math.max(restFits(typed, i + 1, word, i + 1), restFits(typed, i, word, i + 1), restFits(typed, i + 1, word, i), swapped ? restFits(typed, i + 2, word, i + 2) : 0);
}

function bestSlip(typed: string, list: string[]): number {
  let best = 0;
  for (const x of list) best = Math.max(best, oneSlip(typed, x));
  return best;
}

/** As `score`, with one word of five letters or more allowed one slip. */
function scoreWithSlip(h: SearchHit, words: string[]): number {
  let missed = '';
  for (const w of words) {
    if (starts(h.titleWords, w) || starts(h.moreWords, w)) continue;
    if (missed || w.length < 5) return 0;
    missed = w;
  }
  const inTitle = bestSlip(missed, h.titleWords);
  const fit = inTitle ? 100 + inTitle * 100 : bestSlip(missed, h.moreWords) * 50;
  return fit && fit + h.boost;
}

const MOST = 24;

/** What a typed line finds, best first: whole title, start of a title, words in a title, then words that lead there. */
export function searchGlobe(index: readonly SearchHit[], typed: string): SearchHit[] {
  const words = foldWords(typed);
  if (!words.length) return [];
  const coord = parseCoords(typed);
  if (coord) {
    const title = `${Math.abs(coord[0]).toFixed(2)}° ${coord[0] >= 0 ? 'N' : 'S'}, ${Math.abs(coord[1]).toFixed(2)}° ${coord[1] >= 0 ? 'E' : 'W'}`;
    return [{ key: 'coord', title, sub: 'Go to this point and read it', kind: 'coord', lat: coord[0], lon: coord[1], names: [], titleWords: [], moreWords: [], boost: 0 }];
  }
  const q: Query = { words, text: words.join(' '), joined: words.join('') };
  const rank = (scoreOf: (h: SearchHit) => number) => {
    const found: { h: SearchHit; s: number }[] = [];
    for (const h of index) {
      const s = scoreOf(h);
      if (s > 0) found.push({ h, s });
    }
    return found.sort((a, b) => b.s - a.s);
  };
  let found = rank((h) => score(h, q));
  if (!found.length) found = rank((h) => scoreWithSlip(h, words));
  const seen = new Set<string>();
  const hits: SearchHit[] = [];
  for (const { h } of found) {
    const k = `${h.kind}|${h.title}|${h.sub}`;
    if (seen.has(k)) continue;
    seen.add(k);
    hits.push(h);
    if (hits.length >= MOST) break;
  }
  return hits;
}

interface GlobeSearchProps {
  index: SearchHit[];
  onPick: (hit: SearchHit) => void;
  /** The box has opened for the first time: load the district names now. */
  onOpen?: () => void;
  carryOn: { title: string; note: string; onGo: () => void } | null;
  onTopic: (lens: LensKey) => void;
  onPuzzle: () => void;
}

/**
 * One box for the whole globe: type a place, river, sea, system or idea, or paste coordinates,
 * and go there. Empty, it offers the topics. Ctrl+K or "/" opens it from anywhere on the page.
 */
export default function GlobeSearch({ index, onPick, onOpen, carryOn, onTopic, onPuzzle }: GlobeSearchProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const openedBefore = useRef(false);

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
  useEffect(() => {
    if (!open || openedBefore.current) return;
    openedBefore.current = true;
    onOpen?.();
  }, [open, onOpen]);

  const results = useMemo(() => searchGlobe(index, q), [q, index]);
  useEffect(() => setActive(0), [q]);

  const close = () => {
    setOpen(false);
    setQ('');
    toggleRef.current?.focus();
  };
  // Focus goes back to the button first, so whatever opens knows where to return it
  const go = (run: () => void) => {
    close();
    run();
  };

  const onDialogKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    // Tab walks every control and wraps at the ends; the arrow keys walk the results
    const stops = [...(dialogRef.current?.querySelectorAll<HTMLElement>('input, button') ?? [])];
    const at = stops.indexOf(document.activeElement as HTMLElement);
    const past = e.shiftKey ? at <= 0 : at === stops.length - 1;
    if (!past) return;
    e.preventDefault();
    stops[e.shiftKey ? stops.length - 1 : 0]?.focus();
  };

  const typed = q.trim();
  return (
    <>
      <button
        ref={toggleRef}
        type="button"
        data-testid="globe-search-toggle"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`h-11 px-3.5 max-md:flex-1 min-w-0 md:w-[300px] md:shrink rounded-[8px] bg-[#071630] border border-[rgba(224,208,171,0.2)] hover:border-[rgba(224,208,171,0.45)] text-[#b5c1d1] font-sans text-[14px] text-left flex items-center gap-2.5 cursor-pointer motion-safe:transition-colors ${focusRing}`}
      >
        <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 truncate">
          Find a place<span className="max-md:hidden"> or topic</span>
        </span>
      </button>

      {/* Drawn at the top of the page: the toolbar it opens from sits under the site's own header */}
      {open && createPortal(
        <div
          className="fixed inset-0 z-[60] flex items-start justify-center pt-[12vh] max-md:pt-3 px-3 bg-[#050b1a]/55 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Find a place or topic"
            tabIndex={-1}
            onKeyDown={onDialogKey}
            data-testid="globe-search"
            className="w-full max-w-[600px] bg-[#071630] border border-[rgba(224,208,171,0.22)] rounded-[12px] shadow-[0_24px_60px_rgba(0,0,0,0.5)] overflow-hidden outline-none motion-safe:animate-[tark-fade-in_140ms_ease-out]"
          >
            <div className="flex items-center gap-3 px-4 h-14 border-b border-[rgba(224,208,171,0.14)]">
              <Search className="w-5 h-5 text-[#a3b1c4] shrink-0" aria-hidden="true" />
              <input
                ref={inputRef}
                data-testid="globe-search-input"
                role="combobox"
                aria-label="Find a place or topic"
                aria-expanded={results.length > 0}
                aria-controls={results.length > 0 ? 'globe-search-results' : undefined}
                aria-activedescendant={results[active] ? `globe-hit-${active}` : undefined}
                aria-autocomplete="list"
                autoComplete="off"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActive((a) => Math.max(0, Math.min(results.length - 1, a + 1)));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActive((a) => Math.max(0, a - 1));
                  } else if (e.key === 'Enter' && results[active]) {
                    // Picking hands focus to the search button: the same key press must not click it
                    e.preventDefault();
                    go(() => onPick(results[active]));
                  }
                }}
                placeholder="Find a place or topic"
                className="flex-1 min-w-0 h-11 bg-transparent font-sans text-[16px] text-[#f4ecd8] placeholder:text-[#a3b1c4] focus:outline-none"
              />
              <button type="button" onClick={close} aria-label="Close search" className={`w-11 h-11 -mr-2 rounded-[7px] text-[#b5c1d1] hover:text-[#f4ecd8] inline-flex items-center justify-center cursor-pointer ${focusRing}`}>
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {results.length > 0 && (
              <ul id="globe-search-results" className="max-h-[56vh] overflow-y-auto custom-scrollbar py-1.5" role="listbox" aria-label="Results">
                {results.map((h, i) => (
                  <li
                    key={h.key}
                    id={`globe-hit-${i}`}
                    role="option"
                    aria-selected={i === active}
                    ref={i === active ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
                    data-testid={`globe-search-hit-${h.kind}`}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(() => onPick(h))}
                    className={`px-4 min-h-12 py-1.5 flex items-center gap-3 cursor-pointer ${i === active ? 'bg-[rgba(224,208,171,0.08)]' : ''}`}
                  >
                    <span className="flex-1 min-w-0">
                      <span className="block font-sans text-[15px] text-[#f4ecd8] truncate">{h.title}</span>
                      {h.sub && <span className="block font-sans text-[13px] text-[#a3b1c4] truncate">{h.sub}</span>}
                    </span>
                    <span className="shrink-0 font-sans text-[13px] text-[#7fd6e4]">{h.tag ?? KIND_TAG[h.kind]}</span>
                    <CornerDownLeft className={`w-4 h-4 shrink-0 text-[#e0d0ab] ${i === active ? '' : 'invisible'}`} aria-hidden="true" />
                  </li>
                ))}
              </ul>
            )}
            {typed && results.length === 0 && <p className="px-4 py-4 font-serif text-[16px] text-[#dfe6ef]">Nothing here matches “{typed}”. Try a place, a river or a topic.</p>}
            <p role="status" className="sr-only">
              {typed && (results.length ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : 'No results')}
            </p>

            {!typed && (
              <div className="max-h-[70vh] overflow-y-auto custom-scrollbar px-4 pt-1 pb-4">
                {carryOn && <OpenRow testId="globe-search-carry-on" label={`Carry on: ${carryOn.title}`} note={carryOn.note} onClick={() => go(carryOn.onGo)} />}
                <ul aria-label="Topics" className="py-1.5 grid grid-cols-2 gap-x-3 border-b border-[rgba(224,208,171,0.14)]">
                  {LENSES.map((l) => (
                    <li key={l.key}>
                      <button
                        type="button"
                        data-testid={`globe-search-topic-${l.key}`}
                        onClick={() => go(() => onTopic(l.key))}
                        className={`w-full min-h-11 flex items-center gap-2.5 text-left font-sans text-[15px] text-[#f4ecd8] hover:text-[#7fd6e4] rounded-[7px] cursor-pointer motion-safe:transition-colors ${focusRing}`}
                      >
                        <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: l.swatch }} />
                        {l.label}
                      </button>
                    </li>
                  ))}
                </ul>
                <OpenRow testId="globe-search-puzzle" label="Daily puzzle" onClick={() => go(onPuzzle)} />
                <p className="mt-3 font-sans text-[13px] leading-snug text-[#a3b1c4]">Try “Jaisalmer”, “Godavari”, “black soil” or “Chennai winter rain”.</p>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
