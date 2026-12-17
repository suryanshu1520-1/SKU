import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, History, Pause, Play } from 'lucide-react';
import { HISTORICAL_EVIDENCE_LAYERS } from '../../data/earth-systems/historicalEvidence';
import { SOURCES } from '../../data/earth-systems/sources';
import { erasAt, formatSpan, formatYear, loadPlaceHistory, tToYear, wikipediaUrl, yearToT, type PlaceEra, type PlaceHistory } from './globeHistory';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';
const TICKS = [-3000, -1000, 0, 1000, 1500, 1800, 2024];
const LANES = 3;
const NOW = 2024;

/** Muted, distinct colours: the same state gets the same colour wherever it appears. */
function eraColour(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return `hsl(${h % 360} 42% 58%)`;
}

interface Placed extends PlaceEra {
  lane: number;
}

function placeInLanes(eras: PlaceEra[]): Placed[] {
  const ends: number[] = [];
  return eras.map((e) => {
    let lane = ends.findIndex((end) => end < e.from);
    if (lane < 0) lane = ends.length < LANES ? ends.length : ends.indexOf(Math.min(...ends));
    ends[lane] = e.to;
    return { ...e, lane };
  });
}

/** Curated evidence sites (edicts, capitals, treaty points) within reach of the place. */
function nearbyEvidence(lat: number, lon: number) {
  const out: { id: string; year: number; era: string; name: string; text: string; source?: { title: string; url?: string } }[] = [];
  for (const layer of HISTORICAL_EVIDENCE_LAYERS) {
    for (const s of layer.evidence_sites) {
      if (Math.hypot(s.lat - lat, (s.lon - lon) * Math.cos((lat * Math.PI) / 180)) > 1.6) continue;
      const src = SOURCES[s.source_id];
      out.push({ id: s.id, year: layer.year, era: layer.era_label, name: s.name, text: s.inscription_or_clause, source: src ? { title: src.title, url: src.url } : undefined });
    }
  }
  return out.sort((a, b) => a.year - b.year);
}

/**
 * "Who held this place?" A slider from 3400 BCE to today over a ribbon of every state mapped
 * here, with the one(s) in charge at the chosen year, a link to read on, and the evidence
 * sites nearby. Drag, use the arrow keys, step ruler to ruler, or press play.
 */
export default function PlaceTimeline({ lat, lon }: { lat: number; lon: number }) {
  const [history, setHistory] = useState<PlaceHistory | null>(null);
  const [failed, setFailed] = useState(false);
  const [year, setYear] = useState(NOW);
  const [playing, setPlaying] = useState(false);
  const raf = useRef(0);

  useEffect(() => {
    let cancelled = false;
    setHistory(null);
    setFailed(false);
    setYear(NOW);
    setPlaying(false);
    loadPlaceHistory(lat, lon)
      .then((h) => {
        if (!cancelled) setHistory(h);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [lat, lon]);

  const eras = history?.eras ?? [];
  const placed = useMemo(() => placeInLanes(eras), [eras]);
  const lanes = Math.max(1, Math.min(LANES, placed.reduce((m, p) => Math.max(m, p.lane + 1), 0)));
  const evidence = useMemo(() => nearbyEvidence(lat, lon), [lat, lon]);
  const here = erasAt(eras, year);
  const changes = useMemo(() => [...new Set(eras.flatMap((e) => [e.from, e.to + 1]))].filter((y) => y <= NOW).sort((a, b) => a - b), [eras]);
  const first = eras.length ? eras[0].from : null;

  // Play: sweep from the first record to today in about twelve seconds
  useEffect(() => {
    if (!playing || first === null) return;
    const t0 = performance.now();
    const start = yearToT(year >= NOW - 1 ? first : year);
    const step = (now: number) => {
      const t = Math.min(1, start + (now - t0) / 12000);
      setYear(tToYear(t));
      if (t < 1) raf.current = requestAnimationFrame(step);
      else setPlaying(false);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
    // The sweep starts from wherever the slider was when play was pressed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, first]);

  const jump = (dir: -1 | 1) => {
    setPlaying(false);
    const target = dir < 0 ? [...changes].reverse().find((y) => y < year) : changes.find((y) => y > year);
    if (target !== undefined) setYear(Math.min(NOW, target));
  };

  if (failed) return null;

  return (
    <section data-testid="place-timeline" className="mb-6">
      <h3 className="font-sans text-[13px] font-semibold text-[#e0d0ab] flex items-center gap-1.5">
        <History className="w-3.5 h-3.5 text-[#5fc4d4]" aria-hidden="true" />
        Through time
      </h3>
      {!history && <p className="mt-2 font-serif text-[15px] text-[#8fa0b8]">Reading the historical record…</p>}
      {history && (
        <>
          <div className="mt-2 flex items-baseline justify-between gap-3">
            <p data-testid="place-timeline-year" aria-live="polite" className="font-serif text-[26px] leading-none tabular-nums text-[#f4ecd8]">
              {year >= NOW ? 'Today' : formatYear(year)}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous change of ruler"
                onClick={() => jump(-1)}
                className={`w-8 h-8 rounded-full inline-flex items-center justify-center text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.08)] cursor-pointer ${focusRing}`}
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="place-timeline-play"
                aria-label={playing ? 'Pause' : 'Play through time'}
                disabled={first === null}
                onClick={() => setPlaying((p) => !p)}
                className={`w-8 h-8 rounded-full inline-flex items-center justify-center bg-[rgba(95,196,212,0.12)] text-[#a6e3ee] hover:bg-[rgba(95,196,212,0.22)] disabled:opacity-40 cursor-pointer ${focusRing}`}
              >
                {playing ? <Pause className="w-3.5 h-3.5" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}
              </button>
              <button
                type="button"
                aria-label="Next change of ruler"
                onClick={() => jump(1)}
                className={`w-8 h-8 rounded-full inline-flex items-center justify-center text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.08)] cursor-pointer ${focusRing}`}
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* The ribbon: every state on record here, with the slider laid over it */}
          <div className="relative mt-3 select-none">
            <div className="relative rounded-[6px] bg-[#050b1a] border border-[rgba(224,208,171,0.12)] overflow-hidden" style={{ height: lanes * 9 + 10 }}>
              {placed.map((e, i) => {
                const x0 = yearToT(e.from) * 100;
                const x1 = yearToT(Math.min(NOW, e.to + 1)) * 100;
                const on = e.from <= year && e.to >= year;
                return (
                  <span
                    key={`${e.name}-${e.from}-${i}`}
                    title={`${e.name}, ${formatSpan(e.from, e.to)}`}
                    className="absolute rounded-full transition-opacity duration-200"
                    style={{
                      left: `${x0}%`,
                      width: `max(3px, ${x1 - x0}%)`,
                      top: 5 + e.lane * 9,
                      height: 6,
                      background: eraColour(e.name),
                      opacity: on ? 1 : 0.42,
                      boxShadow: on ? `0 0 0 1px rgba(244,236,216,0.7)` : 'none',
                    }}
                  />
                );
              })}
              {evidence.map((ev) => (
                <span
                  key={ev.id}
                  aria-hidden="true"
                  className="absolute bottom-0 w-[2px] h-[5px] rounded-full bg-[#e0d0ab]"
                  style={{ left: `${yearToT(ev.year) * 100}%` }}
                />
              ))}
              <span
                aria-hidden="true"
                className="absolute top-0 bottom-0 w-[2px] -ml-px bg-[#f4ecd8] shadow-[0_0_8px_rgba(244,236,216,0.6)]"
                style={{ left: `${yearToT(year) * 100}%` }}
              />
            </div>
            <input
              type="range"
              data-testid="place-timeline-slider"
              aria-label="Year"
              aria-valuetext={year >= NOW ? 'Today' : formatYear(year)}
              min={0}
              max={1000}
              step={1}
              value={Math.round(yearToT(year) * 1000)}
              onChange={(e) => {
                setPlaying(false);
                setYear(tToYear(Number(e.target.value) / 1000));
              }}
              className={`absolute inset-0 w-full h-full opacity-0 cursor-ew-resize ${focusRing}`}
            />
            <div className="relative h-4 mt-1">
              {TICKS.map((t) => (
                <span
                  key={t}
                  className="absolute -translate-x-1/2 font-sans text-[11px] text-[#6e7d94] tabular-nums whitespace-nowrap first:translate-x-0 last:-translate-x-full"
                  style={{ left: `${yearToT(t) * 100}%` }}
                >
                  {t === 2024 ? 'Now' : t === 0 ? '1 CE' : t < 0 ? `${-t} BCE` : t}
                </span>
              ))}
            </div>
          </div>

          {/* Who held it in the chosen year */}
          <div data-testid="place-timeline-now" className="mt-3 min-h-[64px]">
            {here.length > 0 ? (
              <ul className="space-y-2">
                {here.map((e) => (
                  <li key={`${e.name}-${e.from}`} className="flex gap-2.5 motion-safe:animate-[tark-fade-in_220ms_ease-out]">
                    <span aria-hidden="true" className="mt-[7px] w-2.5 h-2.5 rounded-full shrink-0" style={{ background: eraColour(e.name) }} />
                    <div>
                      <p className="font-serif text-[17px] leading-snug text-[#f4ecd8]">
                        {e.wikipedia ? (
                          <a
                            href={wikipediaUrl(e.wikipedia)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`hover:text-[#d8f1ff] underline decoration-[rgba(224,208,171,0.3)] underline-offset-[3px] hover:decoration-[#e0d0ab] rounded-[2px] ${focusRing}`}
                          >
                            {e.name}
                            <ArrowUpRight className="inline w-3.5 h-3.5 ml-0.5 -mt-0.5 text-[#8fa0b8]" aria-hidden="true" />
                          </a>
                        ) : (
                          e.name
                        )}
                      </p>
                      <p className="font-sans text-[12px] text-[#8fa0b8]">
                        Held this place {formatSpan(e.from, e.to)}
                        {e.within ? ` · part of the ${e.within}` : ''}
                      </p>
                    </div>
                  </li>
                ))}
                {here.length > 1 && (
                  <li className="font-sans text-[12px] text-[#fbbf24]">More than one state is mapped here this year: a contested or shared frontier.</li>
                )}
              </ul>
            ) : (
              <p className="font-serif text-[15px] leading-[1.5] text-[#b5c1d1]">
                {first !== null && year < first
                  ? `The record starts here in ${formatYear(first)}.`
                  : 'No state is mapped over this point in this year.'}{' '}
                <span className="text-[#8fa0b8]">The record maps states, not peoples: people lived here all the same.</span>
              </p>
            )}
          </div>

          {evidence.length > 0 && (
            <div className="mt-3 rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.16)] px-3 py-2.5">
              <p className="font-sans text-[12px] font-semibold text-[#e0d0ab]">Evidence near here</p>
              <ul className="mt-1.5 space-y-2">
                {evidence.map((ev) => (
                  <li key={ev.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setPlaying(false);
                        setYear(ev.year);
                      }}
                      className={`text-left font-sans text-[13px] text-[#a6e3ee] hover:text-[#d8f1ff] cursor-pointer rounded-[2px] ${focusRing}`}
                    >
                      {ev.era} · {ev.name}
                    </button>
                    <p className="font-serif text-[14px] leading-[1.45] text-[#c9d3e0]">{ev.text}</p>
                    {ev.source && (
                      <p className="font-sans text-[11.5px] text-[#8fa0b8]">
                        Source:{' '}
                        {ev.source.url ? (
                          <a href={ev.source.url} target="_blank" rel="noopener noreferrer" className={`underline underline-offset-2 hover:text-[#f4ecd8] ${focusRing}`}>
                            {ev.source.title}
                          </a>
                        ) : (
                          ev.source.title
                        )}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {eras.length > 0 && (
            <details className="mt-3 group">
              <summary className={`cursor-pointer list-none font-sans text-[13px] text-[#7fd6e4] hover:text-[#b5eef6] rounded-[4px] ${focusRing}`}>
                <span className="group-open:hidden">All {eras.length} states on record here</span>
                <span className="hidden group-open:inline">Hide the list</span>
              </summary>
              <ol className="mt-2 space-y-1">
                {eras.map((e, i) => (
                  <li key={`${e.name}-${e.from}-${i}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setPlaying(false);
                        setYear(e.from);
                      }}
                      className={`w-full min-h-8 px-2 -mx-2 rounded-[6px] flex items-center gap-2.5 text-left hover:bg-[rgba(224,208,171,0.06)] cursor-pointer ${focusRing}`}
                    >
                      <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ background: eraColour(e.name) }} />
                      <span className="flex-1 font-sans text-[13px] text-[#f4ecd8]">{e.name}</span>
                      <span className="font-sans text-[12px] text-[#8fa0b8] tabular-nums whitespace-nowrap">{formatSpan(e.from, e.to)}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </details>
          )}

          <p className="mt-3 font-sans text-[11.5px] leading-[1.45] text-[#6e7d94]">
            Borders from{' '}
            <a href={history.source.url} target="_blank" rel="noopener noreferrer" className={`underline underline-offset-2 hover:text-[#b5c1d1] ${focusRing}`}>
              Cliopatria
            </a>{' '}
            (Seshat Global History Databank; Bennett et al. 2025, CC BY 4.0), mapped to about 25 km. One scholarly reconstruction: borders before modern surveys are uncertain.
          </p>
        </>
      )}
    </section>
  );
}
