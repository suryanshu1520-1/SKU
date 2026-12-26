import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { SOURCES } from '../../data/earth-systems/sources';
import { guessNear, readGuesses, saveGuess, type GuessAct, type GuessQuestion } from './globeGuesses';
import { focusRing } from './globeUi';

/** The last thing in a place's reading: the question that belongs there, if it is still unanswered. */
export function PlaceQuestion({ lat, lon, onAct }: { lat: number; lon: number; onAct: (act: GuessAct, q: GuessQuestion) => void }) {
  // Chosen once per place, so answering it does not make it vanish
  const [q] = useState(() => {
    const near = guessNear(lat, lon);
    return near && readGuesses()[near.id] === undefined ? near : null;
  });
  const [pick, setPick] = useState<number | null>(null);
  if (!q) return null;
  const right = pick === q.answer;
  return (
    <section data-testid="place-question" className="pt-5 mt-5 border-t border-[rgba(224,208,171,0.14)]">
      <h3 className="mb-3 font-sans text-[14px] font-semibold text-[#e0d0ab]">Before you go, take a guess</h3>
      <div data-testid="guess-first" className="rounded-[9px] bg-[#0a2148] p-3">
        <p id={`ask-${q.id}`} className="font-serif text-[17px] leading-snug text-[#f4ecd8] text-pretty">
          {q.ask}
        </p>
        <div role="group" aria-labelledby={`ask-${q.id}`} className="mt-2.5 grid gap-1.5">
          {q.options.map((o, i) => {
            const isAnswer = pick !== null && i === q.answer;
            const isMiss = pick === i && !right;
            // Once answered, only the answer and the guess are worth the space
            if (pick !== null && !isAnswer && !isMiss) return null;
            return (
              <button
                key={o}
                type="button"
                data-testid={`guess-option-${i}`}
                aria-pressed={pick === i}
                aria-disabled={pick !== null}
                onClick={() => {
                  if (pick !== null) return;
                  setPick(i);
                  saveGuess(q.id, i);
                  onAct(q.act, q);
                }}
                className={`min-h-11 px-3 py-2 rounded-[7px] text-left font-sans text-[14px] leading-snug flex items-center justify-between gap-2 border text-[#f4ecd8] motion-safe:transition-colors ${focusRing} ${
                  isAnswer ? 'border-[#6ee7b7]/70 font-semibold' : isMiss ? 'border-[#fbbf24]/60' : 'border-[rgba(224,208,171,0.3)] hover:border-[#e0d0ab] cursor-pointer'
                }`}
              >
                <span>
                  {o}
                  {isAnswer && <span className="sr-only">, the answer</span>}
                  {isMiss && <span className="sr-only">, your guess</span>}
                </span>
                {isAnswer && <Check className="w-4 h-4 shrink-0 text-[#6ee7b7]" aria-hidden="true" />}
                {isMiss && <X className="w-4 h-4 shrink-0 text-[#fbbf24]" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <div role="status">
          {pick !== null && (
            <div data-testid="guess-reveal" className="mt-3 space-y-1.5 motion-safe:animate-[tark-fade-in_200ms_ease-out]">
              <p className="font-serif text-[16px] leading-snug text-[#f4ecd8]">
                <span className={`font-sans text-[14px] font-semibold ${right ? 'text-[#6ee7b7]' : 'text-[#fbbf24]'}`}>{right ? 'Yes. ' : 'Not quite. '}</span>
                {q.why}
              </p>
              <p className="font-sans text-[14px] leading-snug text-[#7fd6e4]">{q.look}</p>
              <p className="font-sans text-[12px] text-[#b5c1d1]">Source: {SOURCES[q.source_id]?.publisher}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
