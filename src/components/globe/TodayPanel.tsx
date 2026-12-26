import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { SOURCES } from '../../data/earth-systems/sources';
import { LESSON_BY_ID } from '../../data/earth-systems/lessons';
import { BIOME_ENRICHMENT } from '../../data/earth-systems/biomeEnrichment';
import { evaluateMysteryGuess, MYSTERY_PLACES } from '../../data/earth-systems/mysteryPlaceBank';
import { ON_THIS_DAY_EVENTS } from '../../data/earth-systems/onThisDayIndex';
import { MONTH_NAMES } from './geoMath';
import ExceptionPuzzle from './ExceptionPuzzle';
import { focusRing, linkButton, mainButton, PanelShell } from './globeUi';

// Phenomenon entries carry a placeholder day for events that span months or years, so only
// events with a real calendar date are offered here.
const DATED = ON_THIS_DAY_EVENTS.filter((e) => e.origin !== 'phenomenon');

// Hill towns sit far above or below the ~50 km NASA POWER cell their climate clue comes from
// (Shimla's cell gives a 30 °C June; the town is near 19 °C), so they stay out until re-sourced.
const CLIMATE_CELL_MISMATCH = new Set(['mp_shimla', 'mp_gangtok', 'mp_srinagar', 'mp_dehradun']);
const PUZZLES = MYSTERY_PLACES.filter((p) => !CLIMATE_CELL_MISMATCH.has(p.id));

function dailyPuzzle(dateKey: string) {
  let h = 0;
  for (const ch of dateKey) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PUZZLES[h % PUZZLES.length];
}

function onThisDay(month: number, day: number) {
  const exact = DATED.filter((e) => e.month === month && e.day === day);
  if (exact.length) return { exact: true, events: exact };
  // Otherwise the next date still to come this year (wrapping round to January)
  const ord = (m: number, d: number) => m * 32 + d;
  const today = ord(month, day);
  const sorted = [...DATED].sort((a, b) => ((ord(a.month, a.day) - today + 416) % 416) - ((ord(b.month, b.day) - today + 416) % 416));
  const next = sorted[0];
  return { exact: false, events: DATED.filter((e) => e.month === next.month && e.day === next.day) };
}

interface TodayPanelProps {
  /** The student's latest click on the globe while the mystery is open. */
  guess: [number, number] | null;
  onFly: (lat: number, lon: number) => void;
  onOpenLesson: (lessonId: string) => void;
  /** The exception puzzle's answer: turn to it and outline it, or go on to read it. */
  onShowDistrict: (at: [number, number]) => void;
  onReadDistrict: (at: [number, number]) => void;
  onClose: () => void;
}

/**
 * One small reason to come back each day: a mystery place to find from five clues, and what
 * happened on this date somewhere on the globe.
 */
export default function TodayPanel({ guess, onFly, onOpenLesson, onShowDistrict, onReadDistrict, onClose }: TodayPanelProps) {
  const now = new Date();
  // The student's own calendar day, not UTC's
  const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const puzzle = useMemo(() => dailyPuzzle(dateKey), [dateKey]);
  const [clues, setClues] = useState(1);
  const [submitted, setSubmitted] = useState<[number, number] | null>(null);
  const result = submitted ? evaluateMysteryGuess(puzzle, submitted) : null;
  const otd = useMemo(() => onThisDay(now.getMonth() + 1, now.getDate()), [now.getMonth(), now.getDate()]); // eslint-disable-line react-hooks/exhaustive-deps

  // The answer button goes when it is pressed, so the result takes the focus
  const resultRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (submitted) resultRef.current?.focus({ preventScroll: true });
  }, [submitted]);

  // So does the clue button with the last clue: the list it was adding to takes the focus
  const cluesRef = useRef<HTMLOListElement | null>(null);

  const biome = BIOME_ENRICHMENT[puzzle.biome_num];
  const clueList = [
    { label: 'Climate', text: puzzle.climate_summary },
    { label: 'Soil', text: puzzle.soil_wrb_usda },
    { label: 'Natural cover', text: biome ? biome.name : `Biome ${puzzle.biome_num}` },
    { label: 'Ruled in 1600 by', text: puzzle.ruler_1600_ce },
    { label: 'Grows', text: puzzle.primary_crop },
  ];
  const lesson = puzzle.linked_lesson_id ? LESSON_BY_ID[puzzle.linked_lesson_id] : undefined;

  return (
    <PanelShell testId="today-panel" title="Daily puzzle" onClose={onClose} closeTestId="today-close">
      <div data-testid="mystery-place" className="pb-4 space-y-3">
        <div>
          <h3 className="font-serif text-[20px] leading-tight">Where on Earth?</h3>
          <p className="mt-0.5 font-sans text-[13px] text-[#b5c1d1]">
            The place for {now.getDate()} {MONTH_NAMES[now.getMonth()]}. A new one tomorrow.
          </p>
        </div>
        <ol ref={cluesRef} tabIndex={-1} aria-label="Clues" className="space-y-2 outline-none">
          {clueList.slice(0, clues).map((c, i) => (
            <li key={c.label} className="motion-safe:animate-[tark-fade-in_200ms_ease-out]">
              <span className="font-sans text-[13px] font-semibold text-[#e0d0ab]">
                {i + 1} · {c.label}
              </span>
              <span className="block font-serif text-[15px] leading-snug text-[#dfe6ef]">{c.text}</span>
            </li>
          ))}
        </ol>
        {!result && clues < clueList.length && (
          <button
            type="button"
            data-testid="mystery-more-clue"
            onClick={() => {
              if (clues + 1 >= clueList.length) cluesRef.current?.focus({ preventScroll: true });
              setClues(clues + 1);
            }}
            className={linkButton}
          >
            Another clue
          </button>
        )}

        {!result && (
          <div className="rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.14)] p-3">
            <p role="status" className="font-sans text-[13px] text-[#b5c1d1]">
              {guess ? `Your pin: ${guess[0].toFixed(1)}°, ${guess[1].toFixed(1)}°` : 'Pick the spot on the globe. On a keyboard, turn it with the arrows and press Enter.'}
            </p>
            <button
              type="button"
              data-testid="mystery-submit"
              disabled={!guess}
              onClick={() => {
                if (!guess) return;
                setSubmitted(guess);
                onFly(puzzle.answer.lat, puzzle.answer.lon);
              }}
              className={`mt-2 w-full disabled:opacity-40 disabled:cursor-not-allowed ${mainButton}`}
            >
              That’s my answer
            </button>
          </div>
        )}

        {result && (
          <div ref={resultRef} tabIndex={-1} data-testid="mystery-result" className="outline-none rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.14)] p-3 space-y-1.5 motion-safe:animate-[tark-fade-in_200ms_ease-out]">
            <p className={`font-sans text-[14px] font-semibold ${result.correct ? 'text-[#6ee7b7]' : 'text-[#fbbf24]'}`}>
              {result.correct ? 'Found it.' : `${result.distanceKm.toLocaleString()} km off.`} {puzzle.answer.name}
            </p>
            <p className="font-serif text-[15px] leading-snug text-[#dfe6ef]">{result.revealExplanation}</p>
            {lesson && (
              <button
                type="button"
                onClick={() => onOpenLesson(lesson.id)}
                className={`inline-flex items-center gap-1 text-left ${linkButton}`}
              >
                Go deeper: {lesson.short_name}
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            <p className="font-sans text-[12px] text-[#a3b1c4]">
              {puzzle.source_ids.map((id) => SOURCES[id]?.publisher).filter(Boolean).join(' · ')}
            </p>
          </div>
        )}
      </div>

      {/* It pads itself; this lines it up with the rest */}
      <div className="-mx-4">
        <ExceptionPuzzle onShow={onShowDistrict} onRead={onReadDistrict} />
      </div>

      <div data-testid="on-this-day" className="pt-4 border-t border-[rgba(224,208,171,0.14)]">
        <h3 className="font-serif text-[20px] leading-tight">
          {otd.exact ? 'On this day' : `Coming up · ${otd.events[0].day} ${MONTH_NAMES[otd.events[0].month - 1]}`}
        </h3>
        <ul className="mt-1 space-y-2.5">
          {otd.events.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => onFly(e.lat, e.lon)}
                className={`min-h-11 text-left font-serif text-[16px] leading-snug text-[#f4ecd8] hover:text-[#7fd6e4] cursor-pointer ${focusRing}`}
              >
                {e.year}: {e.title}
              </button>
              <p className="font-sans text-[13px] leading-snug text-[#b5c1d1]">{e.summary}</p>
            </li>
          ))}
        </ul>
      </div>
    </PanelShell>
  );
}
