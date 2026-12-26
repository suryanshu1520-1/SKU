import { useId, useMemo, useState } from 'react';
import { Panel, SectionHeading } from '../ui';

const RIGHT = 2;
const WRONG = 0.66;
const SWING = RIGHT + WRONG;
const CUTOFFS = [['2021', '87.54'], ['2022', '88.22'], ['2023', '75.41']];

const signed = (value: number, digits = 2) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`;

function Slider({ label, note, value, max, min = 0, unit = '', onChange }: { label: string; note: string; value: number; max: number; min?: number; unit?: string; onChange: (value: number) => void }) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-sm font-medium text-ink">{label}</label>
        <output htmlFor={id} className="text-base font-semibold tabular-nums text-ink">{value}{unit}</output>
      </div>
      <input id={id} type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} className="h-10 w-full md:h-6 accent-gold cursor-pointer" />
      <p className="mt-1 text-ui text-ink-3">{note}</p>
    </div>
  );
}

function verdict(score: number) {
  if (score < 84) return { tone: 'text-bad', text: 'Below most recent cutoffs. Ruling out one more option on a few questions moves this more than extra guesses do.' };
  if (score < 95) return { tone: 'text-warn', text: 'Close to the line. Your 50:50 guesses are what would carry you over.' };
  if (score < 105) return { tone: 'text-good', text: 'Above every recent cutoff, with a little room for error.' };
  return { tone: 'text-good', text: 'Well clear of recent cutoffs. Blind guesses only add risk from here.' };
}

export default function GuessCalculator() {
  const [certain, setCertain] = useState(45);
  const [two, setTwo] = useState(22);
  const [three, setThree] = useState(10);
  const [blind, setBlind] = useState(0);
  const [accuracy, setAccuracy] = useState(50);

  const result = useMemo(() => {
    const worth = (count: number, chance: number) => count * (chance * RIGHT - (1 - chance) * WRONG);
    const spread = (count: number, chance: number) => count * chance * (1 - chance) * SWING ** 2;
    const score = certain * RIGHT + worth(two, 1 / 2) + worth(three, 1 / 3) + worth(blind, 1 / 4);
    const deviation = Math.sqrt(spread(two, 1 / 2) + spread(three, 1 / 3) + spread(blind, 1 / 4));
    return {
      score,
      low: Math.max(0, score - 1.645 * deviation),
      high: score + 1.645 * deviation,
      two: worth(two, 1 / 2),
      three: worth(three, 1 / 3),
      blind: worth(blind, 1 / 4),
      attempts: certain + two + three + blind,
    };
  }, [certain, two, three, blind]);

  const reading = verdict(result.score);
  const perGuess = (accuracy / 100) * SWING - WRONG;

  return (
    <div className="space-y-10">
      <section>
        <SectionHeading title="What your paper would score" description="Set how many questions you would answer in each way. Right is 2 marks, wrong takes off 0.66." />
        <Panel className="grid lg:grid-cols-[3fr_2fr]">
          <div className="space-y-6 p-5 md:p-7">
            <Slider label="Sure of the answer" note="Counted as right" value={certain} max={80} onChange={setCertain} />
            <Slider label="Down to two options" note={`Adds about ${signed(result.two)} marks`} value={two} max={45} onChange={setTwo} />
            <Slider label="Down to three options" note={`Adds about ${signed(result.three)} marks`} value={three} max={30} onChange={setThree} />
            <Slider label="No idea" note={`Adds about ${signed(result.blind)} marks, with the most risk`} value={blind} max={20} onChange={setBlind} />
          </div>
          <div className="border-t border-line p-5 md:p-7 lg:border-l lg:border-t-0" aria-live="polite">
            <p className="text-sm text-ink-2">Likely score</p>
            <p className="mt-1 font-serif text-5xl font-medium tabular-nums tracking-tight text-ink">{result.score.toFixed(1)}</p>
            <p className="mt-1 text-ui tabular-nums text-ink-3">Nine times in ten, between {result.low.toFixed(0)} and {result.high.toFixed(0)}</p>
            <p className={`mt-4 text-sm leading-relaxed ${reading.tone}`}>{reading.text}</p>
            <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm tabular-nums">
              <div className="flex justify-between"><dt className="text-ink-2">Questions attempted</dt><dd className={result.attempts > 100 ? 'text-bad' : 'text-ink'}>{result.attempts} of 100</dd></div>
              {CUTOFFS.map(([year, marks]) => (
                <div key={year} className="flex justify-between"><dt className="text-ink-2">General cutoff, {year}</dt><dd className="text-ink">{marks}</dd></div>
              ))}
            </dl>
          </div>
        </Panel>
      </section>

      <section>
        <SectionHeading title="When a 50:50 stops paying" description="A good trap makes the wrong option look better, so you may be right less than half the time." />
        <Panel className="grid items-center gap-6 p-5 md:grid-cols-[3fr_2fr] md:gap-10 md:p-7">
          <Slider label="How often you pick the right one of the two" note="Check this against your own drills" value={accuracy} max={100} unit="%" onChange={setAccuracy} />
          <div aria-live="polite">
            <p className={`font-serif text-3xl font-medium tabular-nums ${perGuess > 0 ? 'text-good' : 'text-bad'}`}>{signed(perGuess)} marks</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-2">
              {perGuess > 0 ? `for each guess, or ${signed(perGuess * 15, 1)} over fifteen of them. It pays as long as you are right at least one time in four.` : 'for each guess. Below about one in four, leave these blank.'}
            </p>
          </div>
        </Panel>
      </section>
    </div>
  );
}
