import { useEffect, useRef, useState } from 'react';
import { Clock, X } from 'lucide-react';
import { getStoredVulnerabilityIndex, hasPersonalMinistrySwapRisk } from '../../lib/vulnerabilityIndex';
import { AnswerOption } from '../arena/AnswerOption';
import { Badge, Button, IconButton, Notice, Panel, useOverlay } from '../ui';

interface ChallengeItem {
  headline: string;
  source: string;
  agency: string;
  law: string;
  story: string;
  question: string;
  statements: string[];
  options: string[];
  correct: string;
  explanation: string;
  /** Where the same trick, or the same fact, has been asked before. Only questions we hold a copy of. */
  askedBefore?: { year: number; text: string };
}

const ITEMS: ChallengeItem[] = [
  {
    headline: 'Cabinet approves Strategic Interventions for Green Hydrogen Transition (SIGHT)',
    source: 'Press Information Bureau',
    agency: 'Ministry of New and Renewable Energy',
    law: 'National Green Hydrogen Mission, 2023',
    story: 'The Union Cabinet approved the National Green Hydrogen Mission with an outlay of ₹19,744 crore. Its SIGHT component pays incentives for making electrolysers in India (₹4,440 crore) and for producing green hydrogen (₹13,050 crore). The Ministry of New and Renewable Energy runs the Mission. Targets for domestic use are phased, not binding from the first day.',
    question: 'With reference to the National Green Hydrogen Mission approved by the Union Cabinet, consider the following statements:',
    statements: [
      'The Strategic Interventions for Green Hydrogen Transition (SIGHT) programme provides direct financial incentives for domestic electrolyser manufacturing.',
      'The Mission is administratively anchored and implemented under the Ministry of Petroleum and Natural Gas.',
      'It imposes an immediate statutory procurement obligation of 10% green hydrogen on all domestic refineries from year one.',
    ],
    options: ['1 only', '1 and 2 only', '2 and 3 only', '1, 2 and 3'],
    correct: 'A',
    explanation: 'Statement 2 swaps the ministry: the Mission is under New and Renewable Energy, not Petroleum and Natural Gas. Statement 3 turns a phased target into an immediate legal duty.',
  },
  {
    headline: 'Ministry of Mines announces auction of offshore mineral operating rights',
    source: 'Gazette of India',
    agency: 'Ministry of Mines',
    law: 'Offshore Areas Mineral (Development and Regulation) Amendment Act, 2023',
    story: 'The amendment introduced competitive e-auctions for operating rights in territorial waters and the exclusive economic zone. Revenue from offshore auctions goes to the Consolidated Fund of India. Private companies may mine offshore minerals other than atomic minerals.',
    question: 'With reference to the Offshore Areas Mineral (Development and Regulation) Amendment Act, consider the following statements:',
    statements: [
      'Revenues generated from the offshore auction of critical mineral production leases are allocated entirely to the Consolidated Fund of India.',
      'The Act establishes an absolute statutory prohibition barring private entities from mining any offshore mineral deposits.',
    ],
    options: ['1 only', '2 only', 'Both 1 and 2', 'Neither 1 nor 2'],
    correct: 'A',
    explanation: 'Statement 2 leans on “absolute” and “any”. The amendment did the opposite: it opened offshore minerals, other than atomic minerals, to private companies through auctions.',
  },
  {
    headline: 'Delimitation Commission orders published under Article 82',
    source: 'Election Commission of India',
    agency: 'Delimitation Commission of India',
    law: 'Articles 82 and 329(a) of the Constitution',
    story: 'Under the Delimitation Commission Act, and Article 82 read with Article 329(a), the Commission’s orders have the force of law once they are published in the Gazette of India. No court can question them. They do not wait for the President’s approval or a vote in Parliament.',
    question: 'Consider the following statements regarding the Delimitation Commission under Article 82:',
    statements: [
      'Its orders have the force of law and cannot be questioned in any court.',
      'Its recommendations require prior Presidential ratification before taking effect.',
    ],
    options: ['1 only', '2 only', 'Both 1 and 2', 'Neither 1 nor 2'],
    correct: 'A',
    explanation: 'Article 329(a) keeps the courts out, so statement 1 holds. Statement 2 does not: the orders become law on publication, which keeps constituency boundaries out of the government’s hands.',
    askedBefore: { year: 2012, text: 'The orders of the Delimitation Commission cannot be challenged in a Court of Law.' },
  },
];

const SECONDS = 60;
const marks = (value: number) => `${value < 0 ? '−' : value > 0 ? '+' : ''}${Math.abs(value).toFixed(2)}`;

export default function DailyChallenge({ onExit, onStartArena }: { onExit: () => void; onStartArena?: () => void }) {
  const ref = useOverlay(true, onExit);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [struck, setStruck] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);
  const [left, setLeft] = useState(SECONDS);
  const [right, setRight] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [finished, setFinished] = useState(false);
  const [agencyRisk] = useState(() => hasPersonalMinistrySwapRisk(getStoredVulnerabilityIndex()));

  const answerRef = useRef<HTMLDivElement>(null);

  const item = ITEMS[index];
  const correct = selected === item.correct;
  const net = right * 2 - wrong * 0.66;

  const lock = () => {
    if (locked) return;
    setLocked(true);
    if (correct) setRight((n) => n + 1);
    else setWrong((n) => n + 1);
  };
  const next = () => {
    if (index + 1 === ITEMS.length) setFinished(true);
    else {
      setIndex(index + 1);
      setSelected(null);
      setStruck([]);
      setLocked(false);
      setLeft(SECONDS);
    }
    ref.current?.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (locked || finished) return;
    if (left === 0) {
      lock();
      return;
    }
    const timer = window.setTimeout(() => setLeft(left - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [left, locked, finished]);

  // The reasoning can open below the fold, so bring it up.
  useEffect(() => {
    if (locked) answerRef.current?.scrollIntoView({ block: 'end', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, [locked]);

  const action = locked
    ? <Button variant="primary" size="lg" className="w-full sm:w-auto" onClick={next}>{index + 1 < ITEMS.length ? 'Next question' : 'See your score'}</Button>
    : <Button variant="primary" size="lg" className="w-full sm:w-auto" disabled={selected === null} onClick={lock}>Check answer</Button>;

  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label="3-question sample" tabIndex={-1} className="fixed inset-0 z-[400] overflow-y-auto bg-canvas font-sans text-ink outline-none">
      <header className="sticky top-0 z-10 border-b border-line bg-canvas">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-2.5 px-4 sm:gap-4 md:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <p className="min-w-0 truncate text-sm font-semibold text-ink"><span className={finished ? '' : 'max-sm:sr-only'}>3-question sample</span>{!finished && <span className="tabular-nums text-ink sm:ml-2 sm:font-normal sm:text-ink-3">{index + 1} of {ITEMS.length}</span>}</p>
            <Badge tone="gold" className="shrink-0">Interactive sample</Badge>
          </div>
          {!finished && (
            <>
              <span className="whitespace-nowrap text-sm tabular-nums text-ink-2">{marks(net)} marks</span>
              <span role="timer" aria-label={`${left} seconds left`} className={`inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold tabular-nums ${left <= 15 && !locked ? 'text-bad' : 'text-ink'}`}><Clock className="size-4" /> {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>
            </>
          )}
          <IconButton label="Close sample" icon={X} onClick={onExit} className="-mr-2" />
        </div>
      </header>

      {finished ? (
        <div className="page-enter mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-md flex-col justify-center px-5 pb-10 text-center">
          <div className="mb-3 flex justify-center">
            <Badge tone="gold">Interactive sample</Badge>
          </div>
          <h2 className="font-serif text-3xl font-medium tracking-tight">Sample complete</h2>
          <p className="mt-6 font-serif text-6xl font-medium tabular-nums text-gold">{marks(net)}</p>
          <p className="mt-2 text-sm tabular-nums text-ink-2">out of {ITEMS.length * 2} marks. {right} right, {wrong} wrong.</p>
          <p className="mt-3 text-sm leading-relaxed text-ink-3">Sample scores are not saved. Start a live Test Arena drill to practise current questions with saved marks.</p>
          <div className="mt-8 flex flex-col gap-3">
            {onStartArena && (
              <Button variant="primary" size="lg" onClick={onStartArena}>Start live Arena drill</Button>
            )}
            <Button variant={onStartArena ? 'secondary' : 'primary'} size="lg" onClick={onExit}>Back to Tark</Button>
          </div>
        </div>
      ) : (
        <div key={index} className="page-enter mx-auto grid w-full max-w-5xl gap-6 px-4 pb-28 pt-6 sm:pb-12 md:px-8 md:pt-10 lg:grid-cols-[2fr_3fr] lg:gap-10">
          <section className="self-start lg:sticky lg:top-24">
            <p className="text-ui text-ink-3">{item.source}</p>
            <h2 className="mt-1 font-serif text-2xl font-medium leading-snug tracking-tight text-ink">{item.headline}</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-2">{item.story}</p>
            <p className="mt-3 text-ui text-ink-3">{item.law}</p>
            {agencyRisk && <Notice tone="warn" className="mt-4">You have lost marks on swapped ministries before. This one is under the {item.agency}.</Notice>}
          </section>

          <Panel className="p-5 md:p-7">
            <div className="font-serif text-lg leading-relaxed text-ink">
              <p id="challenge-question">{item.question}</p>
              <ol className="my-3 list-decimal space-y-2 pl-6 marker:text-ink-3">{item.statements.map((statement) => <li key={statement}>{statement}</li>)}</ol>
              <p>Which of the statements given above is/are correct?</p>
            </div>
            <div role="radiogroup" aria-labelledby="challenge-question" className="mt-5 grid gap-2">
              {item.options.map((option, at) => {
                const letter = 'ABCD'[at];
                return (
                  <AnswerOption
                    key={letter}
                    optionKey={letter}
                    optionVal={option}
                    isSelected={selected === letter}
                    isQuestionLocked={locked}
                    isOptionCorrect={letter === item.correct}
                    isStruck={struck.includes(letter)}
                    onSelect={setSelected}
                    onToggleStrike={(key) => setStruck((previous) => (previous.includes(key) ? previous.filter((entry) => entry !== key) : [...previous, key]))}
                  />
                );
              })}
            </div>
            <div ref={answerRef} role="status" className="scroll-mb-24">
              {locked && (
                <div className="page-enter mt-6 border-t border-line pt-5">
                  <p className={`text-base font-semibold ${correct ? 'text-good' : 'text-bad'}`}>{correct ? 'Right, +2 marks.' : `${selected ? 'Not this one' : 'Time ran out'}, −0.66. The answer is ${item.correct}.`}</p>
                  <p className="mt-2 max-w-[62ch] text-base leading-relaxed text-ink-2">{item.explanation}</p>
                  {item.askedBefore && <p className="mt-3 max-w-[62ch] text-sm leading-relaxed text-ink-3">Prelims {item.askedBefore.year} asked about the same point: “{item.askedBefore.text}”</p>}
                </div>
              )}
            </div>
            {/* On a phone the button stays under the thumb. */}
            <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-canvas px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:static sm:mt-6 sm:border-0 sm:bg-transparent sm:p-0">{action}</div>
          </Panel>
        </div>
      )}
    </div>
  );
}
