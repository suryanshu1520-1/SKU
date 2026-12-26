import { useId, useMemo, useState } from 'react';
import { TRAP_CASE_STUDIES } from '../../data/observatory';
import { Panel, SectionHeading, fieldClass } from '../ui';

const ABSOLUTE = ['under no circumstances', 'always', 'never', 'all', 'every', 'only', 'solely', 'exclusively', 'strictly', 'prohibited'];
const HEDGED = ['can be', 'may be', 'some', 'certain', 'generally', 'primarily', 'likely', 'potential', 'usually'];

function find(words: string[], text: string) {
  return words.filter((word) => new RegExp(`\\b${word}\\b`, 'i').test(text));
}

export default function TrapGuide() {
  const id = useId();
  const [statement, setStatement] = useState('All commercial banks in India are strictly prohibited from holding green hydrogen assets under any circumstances.');
  const reading = useMemo(() => {
    const absolute = find(ABSOLUTE, statement);
    const hedged = find(HEDGED, statement);
    if (!statement.trim()) return { tone: 'text-ink-3', text: 'Type a statement to check it.', words: [] };
    if (absolute.length && hedged.length) return { tone: 'text-warn', text: 'It pulls both ways. Look for a named exception.', words: [...absolute, ...hedged] };
    if (absolute.length) return { tone: 'text-bad', text: 'Probably false. In past papers, statements this absolute are wrong about four times in five.', words: absolute };
    if (hedged.length) return { tone: 'text-good', text: 'Probably true. Careful wording like this is usually right.', words: hedged };
    return { tone: 'text-ink-2', text: 'Nothing in the wording gives it away. Judge it on the facts.', words: [] };
  }, [statement]);

  return (
    <div className="space-y-10">
      <section>
        <SectionHeading title="Four traps that repeat" description="Wrong statements are rarely random. Most are true statements with one thing changed." />
        <div className="space-y-5">
          {TRAP_CASE_STUDIES.map((trap) => (
            <Panel key={trap.id} className="grid gap-6 p-5 md:p-7 lg:grid-cols-2 lg:gap-10">
              <div>
                <h3 className="font-serif text-2xl font-medium leading-snug text-ink">{trap.trapName}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">{trap.explanation}</p>
                <p className="mt-4 text-sm leading-relaxed text-ink"><strong className="font-semibold">What to do:</strong> {trap.defenseRule}</p>
              </div>
              <div className="lg:border-l lg:border-line lg:pl-10">
                <p className="whitespace-pre-line font-serif text-base leading-relaxed text-ink">{trap.exampleStem}</p>
                <details className="group mt-3 text-sm">
                  <summary className="max-md:py-2.5 font-medium text-cyan cursor-pointer hover:underline">Show the answer</summary>
                  <p className="mt-2 leading-relaxed text-ink-2"><strong className="font-semibold text-good">{trap.correctKey}.</strong> {trap.decoyAnalysis}</p>
                </details>
              </div>
            </Panel>
          ))}
        </div>
      </section>

      <section>
        <SectionHeading title="Check a statement" description="Paste one from any mock test. This looks only at the wording, not the facts." />
        <Panel className="p-5 md:p-7">
          <label htmlFor={id} className="sr-only">Statement</label>
          <textarea id={id} value={statement} onChange={(event) => setStatement(event.target.value)} rows={3} className={`${fieldClass} !h-auto py-2.5 text-base leading-relaxed`} />
          <div className="mt-3 text-sm leading-relaxed" aria-live="polite">
            <p className={`font-medium ${reading.tone}`}>{reading.text}</p>
            {reading.words.length > 0 && <p className="mt-0.5 text-ink-3">Because of {reading.words.map((word) => `“${word}”`).join(', ')}.</p>}
          </div>
        </Panel>
      </section>
    </div>
  );
}
