import { useMemo, useState } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { SOURCES } from '../../data/earth-systems/sources';
import { LESSON_BY_ID } from '../../data/earth-systems/lessons';
import { BIOME_ENRICHMENT } from '../../data/earth-systems/biomeEnrichment';
import { evaluateMysteryGuess, MYSTERY_PLACES } from '../../data/earth-systems/mysteryPlaceBank';
import { ON_THIS_DAY_EVENTS } from '../../data/earth-systems/onThisDayIndex';
import { MONTH_NAMES } from './geoMath';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';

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
  onClose: () => void;
}

/**
 * One small reason to come back each day: a mystery place to find from five clues, and what
 * happened on this date somewhere on the globe.
 */
export default function TodayPanel({ guess, onFly, onOpenLesson, onClose }: TodayPanelProps) {
  const now = new Date();
  // The student's own calendar day, not UTC's
  const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const puzzle = useMemo(() => dailyPuzzle(dateKey), [dateKey]);
  const [clues, setClues] = useState(1);
  const [submitted, setSubmitted] = useState<[number, number] | null>(null);
  const result = submitted ? evaluateMysteryGuess(puzzle, submitted) : null;
  const otd = useMemo(() => onThisDay(now.getMonth() + 1, now.getDate()), [now.getMonth(), now.getDate()]); // eslint-disable-line react-hooks/exhaustive-deps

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
    <section
      data-testid="today-panel"
      aria-label="Today on the globe"
      className="pointer-events-auto w-full md:absolute md:left-0 md:top-0 md:w-[380px] md:max-h-[calc(100%-8px)] md:overflow-y-auto custom-scrollbar bg-[#071630]/95 backdrop-blur-sm border border-[rgba(224,208,171,0.18)] rounded-[10px] text-[#f4ecd8] max-md:max-h-[52vh] max-md:overflow-y-auto motion-safe:animate-[tark-fade-in_220ms_ease-out]"
    >
      <header className="flex items-start gap-2 px-4 pt-3.5">
        <div className="flex-1">
          <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#7fd6e4]">
            Today · {now.getDate()} {MONTH_NAMES[now.getMonth()]}
          </p>
          <h2 className="mt-0.5 font-serif text-[20px] leading-tight">Where on Earth?</h2>
        </div>
        <button
          type="button"
          data-testid="today-close"
          onClick={onClose}
          aria-label="Close"
          className={`w-8 h-8 -mr-1.5 rounded-[7px] text-[#8fa0b8] hover:text-[#f4ecd8] inline-flex items-center justify-center cursor-pointer ${focusRing}`}
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </header>

      <div data-testid="mystery-place" className="px-4 pt-2 pb-4 space-y-3">
        <ol className="space-y-2">
          {clueList.slice(0, clues).map((c, i) => (
            <li key={c.label} className="motion-safe:animate-[tark-fade-in_200ms_ease-out]">
              <span className="font-sans text-[12px] font-semibold text-[#e0d0ab]">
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
            onClick={() => setClues((n) => n + 1)}
            className={`font-sans text-[13px] text-[#7fd6e4] hover:underline cursor-pointer ${focusRing}`}
          >
            Another clue
          </button>
        )}

        {!result && (
          <div className="rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.14)] p-3">
            <p className="font-sans text-[13px] text-[#b5c1d1]">
              {guess ? `Your pin: ${guess[0].toFixed(1)}°, ${guess[1].toFixed(1)}°` : 'Click the globe where you think this is.'}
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
              className={`mt-2 w-full h-10 rounded-[7px] bg-[#e0d0ab] text-[#050b1a] font-sans text-[14px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`}
            >
              That’s my answer
            </button>
          </div>
        )}

        {result && (
          <div data-testid="mystery-result" className="rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.14)] p-3 space-y-1.5 motion-safe:animate-[tark-fade-in_200ms_ease-out]">
            <p className={`font-sans text-[14px] font-semibold ${result.correct ? 'text-[#6ee7b7]' : 'text-[#fbbf24]'}`}>
              {result.correct ? 'Found it.' : `${result.distanceKm.toLocaleString()} km off.`} {puzzle.answer.name}
            </p>
            <p className="font-serif text-[15px] leading-snug text-[#dfe6ef]">{result.revealExplanation}</p>
            {lesson && (
              <button
                type="button"
                onClick={() => onOpenLesson(lesson.id)}
                className={`inline-flex items-center gap-1 font-sans text-[13px] text-[#7fd6e4] hover:underline cursor-pointer ${focusRing}`}
              >
                Go deeper: {lesson.short_name}
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            <p className="font-sans text-[12px] text-[#8fa0b8]">
              {puzzle.source_ids.map((id) => SOURCES[id]?.publisher).filter(Boolean).join(' · ')}
            </p>
          </div>
        )}
      </div>

      <div data-testid="on-this-day" className="px-4 pt-4 pb-4 border-t border-[rgba(224,208,171,0.1)]">
        <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#7fd6e4]">
          {otd.exact ? 'On this day' : `Coming up · ${otd.events[0].day} ${MONTH_NAMES[otd.events[0].month - 1]}`}
        </p>
        <ul className="mt-2 space-y-2.5">
          {otd.events.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => onFly(e.lat, e.lon)}
                className={`text-left font-serif text-[15px] leading-snug text-[#f4ecd8] hover:text-[#7fd6e4] cursor-pointer ${focusRing}`}
              >
                {e.year}: {e.title}
              </button>
              <p className="mt-0.5 font-sans text-[13px] leading-snug text-[#b5c1d1]">{e.summary}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
