import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { ChevronDown } from 'lucide-react';
import { SOURCES } from '../../data/earth-systems/sources';
import { MONTH_NAMES } from './geoMath';
import { questionsFor, type GuessQuestion } from './globeGuesses';
import { LENSES, LENS_BY_KEY, type LensKey } from './globeLenses';
import { AGES, COVER_OPTIONS, ENSO_OPTIONS, RIVER_OPTIONS, SIDE_OPTIONS, YEAR_OPTIONS, ageFromKey, noteFor } from './globeTopics';
import { SegRow, focusRing, linkButton } from './globeUi';
import { ageOf, ageView, yearView, type GlobeView } from './globeView';

export interface RainBars {
  place: string;
  /** Millimetres, January to December. */
  mm: number[];
}

export interface Ask {
  q: GuessQuestion;
  pick: number | null;
}

interface TopicStripProps {
  view: GlobeView;
  onView: (patch: Partial<GlobeView>) => void;
  onTopic: (lens: LensKey) => void;
  onMore: () => void;
  ask: Ask | null;
  onAsk: () => void;
  onPick: (i: number) => void;
  onSkip: () => void;
  /** Said under the question where the words depend on loaded figures. */
  note?: string;
  /** The ocean's real state this month, so "Normal" is never mistaken for it. */
  real: string;
  bars: RainBars | null;
  countries: { iso3: string; name: string }[];
  /** Offered on a return visit, until the first thing the student does. */
  welcome: ReactNode;
  /** Folded, only the topic's own line and the topics are left, and the globe takes the room. */
  folded: boolean;
  onFold: (folded: boolean) => void;
  /** Set when a question was asked by a button that is now gone, so focus goes to the question. */
  justAsked: RefObject<boolean>;
}

const range = `w-full h-11 cursor-pointer [color-scheme:dark] accent-[#e0d0ab] rounded-[6px] ${focusRing}`;

function MonthControl({ month, onChange, bars }: { month: number; onChange: (m: number) => void; bars: RainBars | null }) {
  const name = MONTH_NAMES[month - 1];
  const most = bars ? Math.max(...bars.mm) : 0;
  return (
    <div>
      {bars && (
        <>
          <p className="font-sans text-[13px] text-[#b5c1d1]">
            Rain in {bars.place}, month by month. {name}: <span className="font-semibold text-[#f4ecd8]">{Math.round(bars.mm[month - 1])} mm</span>
          </p>
          <div data-testid="rain-bars" role="img" aria-label={`${bars.place}, rain in millimetres: ${bars.mm.map((v, i) => `${MONTH_NAMES[i]} ${Math.round(v)}`).join(', ')}`} className="mt-1.5 h-12 max-md:h-9 grid grid-cols-12 items-end">
            {bars.mm.map((v, i) => (
              <span key={i} className="mx-auto w-3/5 rounded-t-[3px] motion-safe:transition-[background-color] duration-200" style={{ height: `${Math.max(4, (v / most) * 100)}%`, background: i + 1 === month ? '#e0d0ab' : '#3a74a6' }} />
            ))}
          </div>
        </>
      )}
      {/* The slider runs from the middle of the first column to the middle of the last, so its handle sits under its bar */}
      <input
        data-testid="control-month-slider"
        type="range"
        min={1}
        max={12}
        step={1}
        value={month}
        aria-label="Month"
        aria-valuetext={name}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`${range} block`}
        style={{ width: 'calc(100% * 11 / 12 + 16px)', marginLeft: 'calc(100% / 24 - 8px)' }}
      />
      <div aria-hidden="true" className="-mt-2.5 grid grid-cols-12 font-sans text-[13px] text-center">
        {MONTH_NAMES.map((m, i) => (
          <span key={m} className={i + 1 === month ? 'font-semibold text-[#e0d0ab]' : 'text-[#a3b1c4]'}>
            <span className="@max-[520px]:hidden">{m.slice(0, 3)}</span>
            <span className="@min-[520px]:hidden">{m[0]}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** A topic's one control. Nothing else changes the picture from the strip. */
export function TopicControl({ view, onView, bars, countries }: Pick<TopicStripProps, 'view' | 'onView' | 'bars' | 'countries'>) {
  switch (view.lens) {
    case 'land':
      return <SegRow label="Age of the Earth" options={AGES} value={String(ageOf(view))} onChange={(k) => onView(ageView(ageFromKey(k)))} />;
    case 'rain':
      return <MonthControl month={view.month} onChange={(month) => onView({ month })} bars={bars} />;
    case 'ocean':
      return <SegRow label="The Pacific" options={ENSO_OPTIONS} value={view.enso} onChange={(enso) => onView({ enso, atIndia: false })} />;
    case 'rivers':
      return <SegRow label="Follow a river" options={RIVER_OPTIONS} value={view.river} onChange={(river) => onView({ river })} />;
    case 'biomes':
      return <SegRow label="Show" options={COVER_OPTIONS} value={view.cover} onChange={(cover) => onView({ cover, biome: 0 })} />;
    case 'people':
      return (
        <div className="flex gap-2">
          <select
            data-testid="trade-country"
            aria-label="Country"
            value={view.country}
            onChange={(e) => onView({ country: e.target.value })}
            className={`flex-1 min-w-0 h-[52px] px-3 rounded-[9px] bg-[#050b1a] text-[#f4ecd8] font-sans text-[15px] font-semibold cursor-pointer [color-scheme:dark] ${focusRing}`}
          >
            {countries.map((c) => (
              <option key={c.iso3} value={c.iso3}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="@min-[520px]:flex-1 shrink-0">
            <SegRow label="Trade" options={SIDE_OPTIONS} value={view.side} onChange={(side) => onView({ side })} />
          </div>
        </div>
      );
    case 'history':
      return (
        <SegRow
          label="India in"
          options={YEAR_OPTIONS}
          value={view.timeStop === 'history' ? String(view.year) : 'now'}
          onChange={(k) => onView(yearView(k === 'now' ? null : Number(k)))}
        />
      );
  }
}

/**
 * The one strip: a topic's question, its one control, and the seven topics. Everything else a topic
 * holds is behind "More on …".
 */
export default function TopicStrip({ view, onView, onTopic, onMore, ask, onAsk, onPick, onSkip, note, real, bars, countries, welcome, folded, onFold, justAsked }: TopicStripProps) {
  const headingId = useId();
  const topic = LENS_BY_KEY[view.lens];
  const asking = ask !== null && ask.pick === null;
  const answered = ask !== null && ask.pick !== null;
  const said = note ?? noteFor(view, real);

  const heading = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => {
    if (!asking || !justAsked.current) return;
    justAsked.current = false;
    heading.current?.focus({ preventScroll: true });
  });

  // The answer replaces the buttons that were just used: carry a keyboard or screen reader to it
  const reveal = useRef<HTMLParagraphElement | null>(null);
  useEffect(() => {
    if (answered) reveal.current?.focus({ preventScroll: true });
  }, [answered, ask?.q.id]);

  return (
    <div className="@container pointer-events-auto w-full max-w-[760px] mx-auto rounded-[12px] max-md:rounded-[10px] bg-[#071630] border border-[rgba(224,208,171,0.2)] text-[#f4ecd8]">
      <section data-testid="topic-strip" aria-labelledby={headingId} className="px-5 max-md:px-3.5 pt-3.5 max-md:pt-3 max-h-[46dvh] overflow-y-auto custom-scrollbar">
        <div className="flex items-start gap-2">
          <h2 ref={heading} tabIndex={-1} id={headingId} className={`flex-1 min-w-0 outline-none font-serif text-[21px] max-md:text-[18px] leading-snug ${folded ? 'truncate pb-3' : 'text-pretty'}`}>
            {ask ? ask.q.ask : topic.question}
          </h2>
          <button
            type="button"
            data-testid="strip-fold"
            aria-expanded={!folded}
            aria-label={folded ? 'Show the controls' : 'Hide the controls'}
            title={folded ? 'Show the controls' : 'Hide the controls'}
            onClick={() => onFold(!folded)}
            className={`-mt-2 -mr-2.5 w-11 h-11 shrink-0 inline-flex items-center justify-center rounded-[8px] text-[#e0d0ab] hover:text-[#f4ecd8] hover:bg-[#0a2148] cursor-pointer motion-safe:transition-colors ${focusRing}`}
          >
            <ChevronDown className={`w-5 h-5 motion-safe:transition-transform duration-200 ${folded ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        </div>

        <div hidden={folded}>
        {asking ? (
          <div role="group" aria-labelledby={headingId} className="mt-2.5 mb-3 grid gap-2 @min-[600px]:grid-cols-3">
            {ask.q.options.map((o, i) => (
              <button
                key={o}
                type="button"
                data-testid={`strip-option-${i}`}
                onClick={() => onPick(i)}
                className={`min-h-11 px-3 py-2 rounded-[8px] border border-[rgba(224,208,171,0.35)] hover:border-[#e0d0ab] hover:bg-[#0a2148] font-sans text-[15px] font-medium leading-snug cursor-pointer motion-safe:transition-colors ${focusRing}`}
              >
                {o}
              </button>
            ))}
          </div>
        ) : answered ? (
          <p ref={reveal} tabIndex={-1} data-testid="strip-answer" className="mt-1.5 mb-2.5 font-serif text-[17px] max-md:text-[15px] leading-snug text-[#dfe6ef] outline-none text-pretty motion-safe:animate-[tark-fade-in_200ms_ease-out]">
            <span className="font-sans text-[15px] max-md:text-[14px] font-semibold text-[#e0d0ab]">
              {ask.pick === ask.q.answer ? 'Yes. ' : `The answer: ${ask.q.options[ask.q.answer]}. `}
            </span>
            {ask.q.why} <span className="text-[#7fd6e4]">{ask.q.look}</span>
            <span className="block mt-1 font-sans text-[12px] text-[#a3b1c4]">Source: {SOURCES[ask.q.source_id]?.publisher}</span>
          </p>
        ) : (
          said && (
            <p
              data-testid={view.lens === 'rain' ? 'readout-month-state' : view.lens === 'rivers' ? 'readout-river-trace' : 'topic-note'}
              className="mt-1 mb-2.5 font-serif text-[17px] max-md:text-[15px] leading-snug text-[#c9d3e0] text-pretty"
            >
              {view.lens === 'rain' && <span className="sr-only">{MONTH_NAMES[view.month - 1]}: </span>}
              {said}
            </p>
          )
        )}

        {!asking && (
          // A small phone has no room for a slice through a mountain and the month as well
          <div className={view.barrier ? 'max-md:hidden' : ''}>
            <TopicControl view={view} onView={onView} bars={bars} countries={countries} />
          </div>
        )}
        {welcome}

        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4">
          <button type="button" data-testid="lens-more-toggle" onClick={onMore} className={linkButton}>
            More on {topic.low}
          </button>
          {asking ? (
            <button type="button" data-testid="strip-skip" onClick={onSkip} className={linkButton}>
              Skip
            </button>
          ) : view.lens === 'ocean' && view.enso !== 'neutral' ? (
            <button type="button" data-testid="ocean-turn" onClick={() => onView({ atIndia: !view.atIndia })} className={linkButton}>
              {view.atIndia ? 'Back to the Pacific' : 'Now look at India'}
            </button>
          ) : (
            questionsFor(view.lens).length > 0 && (
              <button type="button" data-testid="strip-ask" onClick={onAsk} className={linkButton}>
                {answered ? 'Next question' : 'Ask me something'}
              </button>
            )
          )}
        </div>
        </div>
      </section>

      <nav aria-label="Topics" className="flex @max-[330px]:flex-wrap items-stretch gap-0.5 p-1.5 border-t border-[rgba(224,208,171,0.14)]">
        {LENSES.map((l) => {
          const on = l.key === view.lens;
          return (
            <button
              key={l.key}
              type="button"
              data-testid={`globe-lens-${l.key}`}
              aria-pressed={on}
              aria-label={l.label}
              onClick={() => onTopic(l.key)}
              className={`flex-auto min-w-0 @max-[330px]:min-w-[23%] px-1 min-h-11 @max-[639px]:flex-1 @max-[639px]:px-0 @max-[639px]:min-h-[52px] rounded-[7px] font-sans text-[14px] @max-[639px]:text-[12.5px] whitespace-nowrap inline-flex @max-[639px]:flex-col items-center justify-center gap-1.5 @max-[639px]:gap-1 cursor-pointer motion-safe:transition-colors ${focusRing} ${
                on ? 'bg-[#e0d0ab] text-[#050b1a] font-semibold' : 'text-[#c9d3e0] hover:text-[#f4ecd8] hover:bg-[#0a2148]'
              }`}
            >
              <span aria-hidden="true" className="w-2 h-2 shrink-0 rounded-full" style={{ background: on ? '#050b1a' : l.swatch }} />
              <span className="@max-[639px]:hidden">{l.label}</span>
              <span className="@min-[639px]:hidden">{l.short}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
