import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AnswerOption } from '../arena/AnswerOption';
import { Button, Panel } from '../ui';

// Text and key: CSE-2024-GS1-A-Q08 in tark_pyq_handoff/data/cse2024_gs1_seriesA_questions.csv.
// Checked against verified_pyqs_15yr.json, db_62bd80c9-9e61-4038-b3a1-98ca7972f7cb.
// Nothing here is scored or saved.
const COUNTRIES = ['Finland', 'Germany', 'Norway', 'Russia'];
const ANSWERS = ['Only one', 'Only two', 'Only three', 'All four'];
const CORRECT = 'B';
const SOURCE = 'https://upsc.gov.in/sites/default/files/QP-CSP-24-GENERAL-STUDIES-PAPER-I-180624.pdf#page=5';

export default function LandingTrial({ onNavigateArena }: { onNavigateArena: () => void }) {
  const [answer, setAnswer] = useState<string | null>(null);
  const [struck, setStruck] = useState<string[]>([]);
  const reset = () => {
    setAnswer(null);
    setStruck([]);
  };
  return (
    <Panel className="bg-canvas p-5 md:p-7">
      <a href={SOURCE} target="_blank" rel="noopener noreferrer" className="tap inline-flex items-center gap-1 text-ui text-ink-3 hover:text-ink hover:underline">
        UPSC Prelims 2024, question 8 <ArrowUpRight className="size-3.5" />
      </a>
      <div className="mt-3 font-serif text-xl leading-relaxed text-ink">
        <p id="trial-question">Consider the following countries:</p>
        <ol className="my-2 grid grid-cols-2 gap-x-6 pl-6">
          {COUNTRIES.map((country) => <li key={country} className="list-decimal marker:text-ink-3">{country}</li>)}
        </ol>
        <p>How many of the above countries have a border with the North Sea?</p>
      </div>
      <div role="radiogroup" aria-labelledby="trial-question" className="mt-5 grid gap-2 sm:grid-cols-2">
        {ANSWERS.map((label, index) => {
          const letter = 'ABCD'[index];
          return (
            <AnswerOption
              key={letter}
              optionKey={letter}
              optionVal={label}
              isSelected={answer === letter}
              isQuestionLocked={answer !== null}
              isOptionCorrect={letter === CORRECT}
              isStruck={struck.includes(letter)}
              onSelect={setAnswer}
              onToggleStrike={(key) => setStruck((previous) => (previous.includes(key) ? previous.filter((item) => item !== key) : [...previous, key]))}
            />
          );
        })}
      </div>
      <div role="status">
        {answer && (
          <div className="page-enter mt-5 border-t border-line pt-5">
            <p className={`text-base font-semibold ${answer === CORRECT ? 'text-good' : 'text-bad'}`}>{answer === CORRECT ? 'Right. Germany and Norway.' : 'Not this one. It is two: Germany and Norway.'}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-2">Finland is on the Baltic Sea. Russia has Baltic and Arctic coasts, but none on the North Sea.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="primary" onClick={onNavigateArena}>Try more in the Test Arena</Button>
              <Button variant="quiet" onClick={reset}>Start again</Button>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}
