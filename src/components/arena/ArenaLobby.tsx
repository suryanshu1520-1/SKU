import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Calendar, Check, CircleAlert, FileText, Timer } from 'lucide-react';
import { Badge, Button, Notice, PageHeader, Panel, Segmented, Skeleton, fieldClass } from '../ui';
import { fetchWithAuth } from '../../lib/api';
import type { ArenaLaunchConfig, CandidatePreferences, MistakesResponse, PracticeDifficulty, PracticePool, PracticeSource } from '../../types';
import type { CachedSession, PacingMode, PyqSessionRequest } from './useArenaSession';
import type {
  ActiveResponse,
  AttemptSummary,
  CatalogResponse,
  ExamLaunch,
  PaperCode,
  SectionSubject,
} from '../exam/types';
import { PAPER_SHORT_TITLES, SUBJECT_LABELS } from '../exam/types';
import { examApi } from '../exam/lib/examApi';
import { getLocalScorecards } from '../exam/lib/scorecardStorage';
import { formatMarks, formatTimeLeft, secondsLeft, serverOffsetMs } from '../exam/lib/clock';

export type ArenaMode = 'exam' | 'pyq' | 'drill' | 'practice';

interface PyqYearEntry {
  year: number;
  verifiedCount: number;
  gs1Count: number;
  paperCount: number;
}

export interface ArenaLobbyProps {
  arenaConfig?: ArenaLaunchConfig | null;
  targetPillar?: { id: string; title: string } | null;
  candidatePreferences?: CandidatePreferences;
  errorMsg?: string;
  cachedSessionAvailable: CachedSession | null;
  examTrack: 'upsc' | 'ssc';
  setExamTrack: (track: 'upsc' | 'ssc') => void;
  pacingMode: PacingMode;
  setPacingMode: (mode: PacingMode) => void;
  isGuest: boolean;
  allSubjects: string[];
  loadingSubjects: boolean;
  selectedSubjects: Set<string>;
  setSelectedSubjects: (subjects: Set<string>) => void;
  toggleSubject: (subject: string) => void;
  loadSubjects: () => void;
  trainingLength: number;
  setTrainingLength: (length: number) => void;
  practiceSource: PracticeSource;
  setPracticeSource: (source: PracticeSource) => void;
  practicePool: PracticePool;
  setPracticePool: (pool: PracticePool) => void;
  yearFrom: number | null;
  setYearFrom: (year: number | null) => void;
  yearTo: number | null;
  setYearTo: (year: number | null) => void;
  difficulty: PracticeDifficulty;
  setDifficulty: (difficulty: PracticeDifficulty) => void;
  onOpenExam: (launch: ExamLaunch) => void;
  onRequestLogin?: () => void;
  onClearTargetPillar?: () => void;
  onResumeSavedSession: () => void;
  onDiscardSavedSession: () => void;
  onStartTargetedDrill: () => void;
  onStartTimedDrill: () => void;
  onStartPractice: () => void;
  onStartPyqSession: (request: PyqSessionRequest) => void;
}

const MODES: Array<{ id: ArenaMode; label: string; note: string; icon: typeof FileText }> = [
  { id: 'exam', label: 'Exam hall', note: 'A full UPSC paper on one clock', icon: FileText },
  { id: 'pyq', label: 'Past questions', note: 'Prelims, 2011 to 2023', icon: Calendar },
  { id: 'drill', label: 'Timed drill', note: '25 mixed questions, ranked', icon: Timer },
  { id: 'practice', label: 'Practice', note: 'Your subjects, your pace', icon: BookOpen },
];

const PYQ_SUBJECTS = [
  ['All', 'All subjects'],
  ['Polity', 'Polity'],
  ['Economy', 'Economy'],
  ['Environment', 'Environment'],
  ['Geography', 'Geography'],
  ['History', 'History and culture'],
  ['Science', 'Science and technology'],
  ['CSAT', 'CSAT'],
] as const;

const PYQ_ERAS = [
  ['2011-2023', '2011 to 2023'],
  ['2019-2023', '2019 to 2023'],
  ['2015-2018', '2015 to 2018'],
  ['2011-2014', '2011 to 2014'],
] as const;

const PYQ_FORMATS = [
  ['All', 'All types'],
  ['Direct', 'One fact'],
  ['Pair-Matching', 'How many are correct'],
  ['Multi-Statement', 'Statements 1 and 2'],
  ['Assumption', 'CSAT assumption'],
] as const;

const PYQ_COUNTS = [10, 20, 30, 50] as const;
const FALLBACK_PYQ_YEARS: PyqYearEntry[] = [2023, 2022, 2021, 2019, 2018, 2017, 2016, 2015, 2014, 2013, 2012, 2011].map((year) => ({
  year,
  verifiedCount: 0,
  gs1Count: 0,
  paperCount: 100,
}));

const PAPERS: Array<{ code: PaperCode; label: string; note: string }> = [
  { code: 'GS1_FULL', label: 'Full paper', note: '100 questions, 2 hours' },
  { code: 'GS1_HALF', label: 'Half paper', note: '50 questions, 1 hour' },
  { code: 'GS1_SECTION', label: 'Sectional', note: '25 questions on one subject, 30 minutes' },
];

const PRACTICE_POOLS: Array<{ id: PracticePool; label: string }> = [
  { id: 'unseen', label: 'New questions' },
  { id: 'mistakes', label: 'Missed questions' },
];

const PRACTICE_SOURCES: Array<{ id: PracticeSource; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pyq_only', label: 'Past papers' },
  { id: 'practice_only', label: 'Practice questions' },
];

const PRACTICE_DIFFICULTIES: Array<{ id: PracticeDifficulty; label: string }> = [
  { id: 'all', label: 'Any' },
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];

/** The years Tark holds clean past questions for. */
const PRACTICE_YEARS = [2023, 2022, 2021, 2019, 2018, 2017, 2016, 2015, 2014, 2013, 2012, 2011];

const TIMED_PACES: Array<{ id: PacingMode; label: string }> = [
  { id: 'standard', label: '60 seconds' },
  { id: 'blitz', label: '20 seconds' },
];
const ALL_PACES: Array<{ id: PacingMode; label: string }> = [{ id: 'untimed', label: 'No clock' }, ...TIMED_PACES];

const TRACKS = [
  { id: 'upsc' as const, label: 'UPSC CSE' },
  { id: 'ssc' as const, label: 'SSC CGL' },
];

function toSummary(card: ReturnType<typeof getLocalScorecards>[number]): AttemptSummary {
  return {
    attemptId: card.attemptId,
    paperCode: card.paperCode,
    subject: card.subject ?? null,
    submittedAt: card.submittedAt,
    submitMode: 'manual',
    questionCount: card.questionCount,
    correct: card.correct,
    wrong: card.wrong,
    blank: card.blank,
    netHundredths: card.netHundredths,
    maxHundredths: card.maxHundredths,
    cpEarned: card.cpEarned,
    cutoffCleared: card.cutoffCleared,
  };
}

/** The paper catalogue, any paper still running, and past results. */
function useExamRecords(isGuest: boolean) {
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [running, setRunning] = useState<ActiveResponse | null>(null);
  const [attempts, setAttempts] = useState<AttemptSummary[] | null>(null);

  useEffect(() => {
    let mounted = true;
    const local = getLocalScorecards().map(toSummary);
    examApi.catalog().then((c) => mounted && setCatalog(c)).catch(() => {});
    if (isGuest) {
      setAttempts(local);
    } else {
      examApi.active().then((a) => mounted && setRunning(a)).catch(() => {});
      examApi
        .attempts()
        .then((res) => {
          const known = new Set(res.attempts.map((a) => a.attemptId));
          if (mounted) setAttempts([...res.attempts, ...local.filter((l) => !known.has(l.attemptId))]);
        })
        .catch(() => mounted && setAttempts(local));
    }
    return () => {
      mounted = false;
    };
  }, [isGuest]);

  return { catalog, running, attempts };
}

function Resume({ children, actions }: { children: React.ReactNode; actions: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line-strong bg-gold/5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <p className="text-sm text-ink">{children}</p>
      <div className="flex shrink-0 items-center gap-2">{actions}</div>
    </div>
  );
}

function Setting({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid gap-2.5 py-4 sm:grid-cols-[8.5rem_1fr] sm:gap-6">
      <div className="pt-1 text-sm font-medium text-ink sm:pt-1.5">
        {label}
        {hint && <div className="mt-0.5 text-xs font-normal text-ink-3">{hint}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Facts({ items }: { items: string[] }) {
  return (
    <ul className="mt-5 grid gap-x-6 gap-y-2 text-sm text-ink-2 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2">
          <Check className="mt-0.5 size-4 shrink-0 text-ink-3" />
          {item}
        </li>
      ))}
    </ul>
  );
}

/** On a phone the start button waits above the page bar, in reach of a thumb, while the choices scroll. */
function StartBar({ note, children }: { note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      {note && <p className="mt-5 text-ui text-ink-3 md:hidden">{note}</p>}
      <div className="z-10 mt-5 flex flex-col border-t border-line max-md:sticky max-md:bottom-[calc(3.75rem+env(safe-area-inset-bottom))] max-md:-mx-5 max-md:-mb-5 max-md:rounded-b-lg max-md:bg-panel max-md:px-5 max-md:py-3 md:mt-6 md:flex-row md:items-center md:justify-between md:gap-3 md:pt-5">
        <p className="text-ui text-ink-3 max-md:hidden">{note}</p>
        {children}
      </div>
    </>
  );
}

function PaperHistory({ attempts, onOpen }: { attempts: AttemptSummary[] | null; onOpen: (attemptId: string) => void }) {
  const [showAll, setShowAll] = useState(false);
  const shown = attempts ? (showAll ? attempts : attempts.slice(0, 6)) : [];
  return (
    <section aria-labelledby="papers-title">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="papers-title" className="text-lg font-semibold text-ink">Your papers</h2>
        {attempts && attempts.length > 6 && (
          <button type="button" onClick={() => setShowAll((v) => !v)} className="text-ui text-cyan hover:underline cursor-pointer">
            {showAll ? 'Show fewer' : `Show all ${attempts.length}`}
          </button>
        )}
      </div>
      {attempts === null ? (
        <div className="space-y-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : attempts.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-sm leading-relaxed text-ink-2">
          Papers you finish in the exam hall are kept here with their scorecards. Your first full paper sets the score to beat.
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-panel">
          {shown.map((a) => (
            <li key={a.attemptId}>
              <button
                type="button"
                onClick={() => onOpen(a.attemptId)}
                className="group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-raised/40 cursor-pointer"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">
                    {PAPER_SHORT_TITLES[a.paperCode] ?? a.paperCode}
                    {a.subject && a.subject !== 'Mixed' ? `, ${SUBJECT_LABELS[a.subject] ?? a.subject}` : ''}
                  </span>
                  <span className="text-xs text-ink-3">
                    {new Date(a.submittedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </span>
                <span className="shrink-0 text-right text-sm tabular-nums">
                  <span className="font-semibold text-ink">{formatMarks(a.netHundredths)}</span>
                  <span className="text-ink-3"> / {a.questionCount * 2}</span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-ink-3 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ExamSetup({ catalog, isGuest, onOpenExam, onRequestLogin }: { catalog: CatalogResponse | null } & Pick<ArenaLobbyProps, 'isGuest' | 'onOpenExam' | 'onRequestLogin'>) {
  const [paper, setPaper] = useState<PaperCode>('GS1_FULL');
  const [subject, setSubject] = useState<SectionSubject>('Mixed');
  const subjects = (catalog?.sectionSubjects ?? []).filter((s) => s.subject !== 'Mixed');

  return (
    <>
      <h2 className="font-serif text-2xl font-medium leading-snug text-ink">Sit the paper the way UPSC sets it</h2>
      <p className="mt-1.5 max-w-[60ch] text-sm leading-relaxed text-ink-2">
        One clock for the whole paper. Read in the booklet, bubble on the answer sheet, and see your result only after you hand in.
      </p>
      <fieldset className="mt-5">
        <legend className="sr-only">Choose a paper</legend>
        <div className="divide-y divide-line overflow-hidden rounded-md border border-line-strong">
          {PAPERS.map((p) => {
            const checked = p.code === paper;
            return (
              <div key={p.code} className={checked ? 'bg-raised/60' : 'transition-colors duration-150 hover:bg-raised/30'}>
                <label className="flex items-center gap-3.5 px-4 py-3.5 cursor-pointer has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-gold">
                  <input type="radio" name="paper" value={p.code} checked={checked} onChange={() => setPaper(p.code)} className="size-4 shrink-0 accent-gold outline-none" />
                  <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                    <span className={`text-base font-medium ${checked ? 'text-ink' : 'text-ink-2'}`}>{p.label}</span>
                    <span className="text-ui text-ink-3">{p.note}</span>
                  </span>
                </label>
                {checked && p.code === 'GS1_SECTION' && (
                  <div className="px-4 pb-4 pl-11.5">
                    <label htmlFor="exam-section-subject" className="mb-1.5 block text-ui font-medium text-ink-2">Subject</label>
                    <select id="exam-section-subject" value={subject} onChange={(e) => setSubject(e.target.value as SectionSubject)} className={`${fieldClass} max-w-sm cursor-pointer`}>
                      <option value="Mixed">All subjects, mixed</option>
                      {subjects.map((s) => (
                        <option key={s.subject} value={s.subject}>
                          {SUBJECT_LABELS[s.subject] ?? s.subject} ({s.available} questions)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>
      <Facts
        items={[
          'Real GS Paper I questions, 2011 to 2023',
          '2 marks for a right answer, 0.66 off for a wrong one',
          'Your answer sheet saves as you go',
          'Close the tab and come back while the clock is running',
        ]}
      />
      <StartBar note={isGuest ? 'Sign in first, so your answer sheet is saved to your account.' : 'The clock starts after you read the instructions.'}>
        {isGuest ? (
          <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => onRequestLogin?.()}>Sign in to sit a paper</Button>
        ) : (
          <Button
            variant="primary"
            size="lg"
            iconRight={ArrowRight}
            onClick={() => onOpenExam({ kind: 'new', paperCode: paper, subject: paper === 'GS1_SECTION' ? subject : undefined })}
          >
            Enter the exam hall
          </Button>
        )}
      </StartBar>
    </>
  );
}

function DrillSetup({ examTrack, setExamTrack, pacingMode, setPacingMode, targetPillar, onClearTargetPillar, onStartTimedDrill }: Pick<ArenaLobbyProps, 'examTrack' | 'setExamTrack' | 'pacingMode' | 'setPacingMode' | 'targetPillar' | 'onClearTargetPillar' | 'onStartTimedDrill'>) {
  return (
    <>
      <h2 className="font-serif text-2xl font-medium leading-snug text-ink">25 questions against the clock</h2>
      <p className="mt-1.5 max-w-[60ch] text-sm leading-relaxed text-ink-2">
        A mixed set with a separate clock on every question. You see the right answer and why as soon as you commit to yours.
      </p>
      <div className="mt-3 divide-y divide-line">
        {targetPillar && (
          <Setting label="Subject">
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone="gold">{targetPillar.title}</Badge>
              {onClearTargetPillar && (
                <button type="button" onClick={onClearTargetPillar} className="text-ui text-cyan hover:underline cursor-pointer">Use all subjects instead</button>
              )}
            </div>
          </Setting>
        )}
        <Setting label="Clock">
          <Segmented label="Time for each question" items={TIMED_PACES} value={pacingMode === 'blitz' ? 'blitz' : 'standard'} onChange={setPacingMode} />
        </Setting>
        <Setting label="Exam">
          <Segmented label="Exam" items={TRACKS} value={examTrack} onChange={setExamTrack} />
        </Setting>
      </div>
      <Facts
        items={[
          'Counts towards the leaderboard',
          '3 points for a right answer, 1 off for a wrong one',
          '15 extra points at 80% or better',
          'Leave blanks where you are unsure',
        ]}
      />
      <StartBar note={`The first ${pacingMode === 'blitz' ? '20' : '60'} seconds start as soon as the questions load.`}>
        <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={onStartTimedDrill}>Start the drill</Button>
      </StartBar>
    </>
  );
}

function PracticeSetup({
  candidatePreferences,
  isGuest,
  onRequestLogin,
  allSubjects,
  loadingSubjects,
  selectedSubjects,
  setSelectedSubjects,
  toggleSubject,
  loadSubjects,
  trainingLength,
  setTrainingLength,
  practiceSource,
  setPracticeSource,
  practicePool,
  setPracticePool,
  yearFrom,
  setYearFrom,
  yearTo,
  setYearTo,
  difficulty,
  setDifficulty,
  examTrack,
  setExamTrack,
  pacingMode,
  setPacingMode,
  onStartPractice,
}: Pick<
  ArenaLobbyProps,
  | 'candidatePreferences' | 'isGuest' | 'onRequestLogin' | 'allSubjects' | 'loadingSubjects' | 'selectedSubjects' | 'setSelectedSubjects' | 'toggleSubject' | 'loadSubjects'
  | 'practiceSource' | 'setPracticeSource' | 'practicePool' | 'setPracticePool' | 'yearFrom' | 'setYearFrom' | 'yearTo' | 'setYearTo' | 'difficulty' | 'setDifficulty'
  | 'trainingLength' | 'setTrainingLength' | 'examTrack' | 'setExamTrack' | 'pacingMode' | 'setPacingMode' | 'onStartPractice'
>) {
  const target = candidatePreferences?.dailyMcqTarget;
  const lengths = Array.from(new Set([trainingLength, target, 10, 25, 35, 50].filter((n): n is number => !!n))).sort((a, b) => a - b);
  const allSelected = allSubjects.length > 0 && selectedSubjects.size === allSubjects.length;
  const [tried, setTried] = useState(false);
  const [mistakeSummary, setMistakeSummary] = useState<MistakesResponse | null>(null);
  const [loadingMistakes, setLoadingMistakes] = useState(false);

  useEffect(() => {
    if (loadingSubjects) setTried(true);
  }, [loadingSubjects]);

  useEffect(() => {
    if (practicePool !== 'mistakes' || isGuest) return;
    let active = true;
    setLoadingMistakes(true);
    fetchWithAuth('/api/mistakes')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: MistakesResponse | null) => {
        if (active && data && typeof data.totalCount === 'number') {
          setMistakeSummary(data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingMistakes(false);
      });
    return () => {
      active = false;
    };
  }, [practicePool, isGuest]);

  const isMistakesPool = practicePool === 'mistakes';
  const hasZeroMistakes = isMistakesPool && !isGuest && !loadingMistakes && mistakeSummary !== null && mistakeSummary.totalCount === 0;

  // Only past papers carry a year, so choosing one leaves the other behind.
  const chooseSource = (next: PracticeSource) => {
    setPracticeSource(next);
    if (next === 'practice_only') {
      setYearFrom(null);
      setYearTo(null);
    }
  };
  const chooseYears = (from: number | null, to: number | null, changed: 'from' | 'to') => {
    const crossed = from !== null && to !== null && from > to;
    setYearFrom(crossed && changed === 'to' ? to : from);
    setYearTo(crossed && changed === 'from' ? from : to);
  };

  return (
    <>
      <h2 className="font-serif text-2xl font-medium leading-snug text-ink">Practise what needs work</h2>
      <p className="mt-1.5 max-w-[60ch] text-sm leading-relaxed text-ink-2">
        Choose the subjects and how many questions. Every answer comes with its explanation, and nothing here touches your rank.
      </p>
      <div className="mt-3 divide-y divide-line">
        <Setting
          label="Question pool"
          hint={
            isMistakesPool && !isGuest && mistakeSummary
              ? `${mistakeSummary.totalCount} unresolved`
              : undefined
          }
        >
          <Segmented<PracticePool>
            label="Question pool"
            items={PRACTICE_POOLS}
            value={practicePool}
            onChange={setPracticePool}
            className="max-w-full overflow-x-auto no-scrollbar"
          />
        </Setting>

        {isMistakesPool && isGuest ? (
          <div className="py-6">
            <p className="text-sm font-medium text-ink">Sign in to practise your missed questions</p>
            <p className="mt-1 text-sm text-ink-2">
              Tark tracks unresolved mistakes across your drills, practice sets, and exam papers once you sign in.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {onRequestLogin && (
                <Button variant="primary" size="sm" onClick={onRequestLogin}>
                  Sign in
                </Button>
              )}
              <Button variant="quiet" size="sm" onClick={() => setPracticePool('unseen')}>
                Use new questions instead
              </Button>
            </div>
          </div>
        ) : hasZeroMistakes ? (
          <div className="py-6">
            <p className="text-sm font-medium text-ink">You have no unresolved mistakes right now</p>
            <p className="mt-1 text-sm text-ink-2">
              Every missed question you answer right leaves your mistake queue. Start a normal practice set to keep building accuracy.
            </p>
            <div className="mt-4">
              <Button variant="primary" size="sm" onClick={() => setPracticePool('unseen')}>
                Start normal practice
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Setting
              label="Subjects"
              hint={
                allSubjects.length > 0 && (
                  <button type="button" onClick={() => setSelectedSubjects(allSelected ? new Set() : new Set(allSubjects))} className="text-ui text-cyan hover:underline cursor-pointer">
                    {allSelected ? 'Clear all' : 'Select all'}
                  </button>
                )
              }
            >
              {allSubjects.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {allSubjects.map((subject) => {
                    const on = selectedSubjects.has(subject);
                    return (
                      <button
                        key={subject}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleSubject(subject)}
                        className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-ui font-medium transition-colors duration-150 cursor-pointer ${
                          on ? 'border-gold/60 bg-gold/10 text-ink' : 'border-line text-ink-2 hover:border-line-strong hover:text-ink'
                        }`}
                      >
                        {on && <Check className="size-3.5 text-gold" />}
                        {subject}
                      </button>
                    );
                  })}
                </div>
              ) : loadingSubjects || !tried ? (
                <div className="flex flex-wrap gap-2" aria-label="Loading subjects">
                  {[84, 112, 96, 140, 104, 120].map((width) => <span key={width} style={{ width }}><Skeleton className="h-9" /></span>)}
                </div>
              ) : (
                <p className="text-sm text-ink-2">
                  The subject list didn't load.{' '}
                  <button type="button" onClick={loadSubjects} className="text-cyan hover:underline cursor-pointer">Try again</button>
                </p>
              )}
            </Setting>
            <Setting label="From">
              <Segmented label="Where the questions come from" items={PRACTICE_SOURCES} value={practiceSource} onChange={chooseSource} className="max-w-full overflow-x-auto no-scrollbar" />
            </Setting>
            {practiceSource !== 'practice_only' && (
              <Setting label="Years">
                <div className="flex flex-wrap items-center gap-2">
                  <select aria-label="First year" value={yearFrom ?? ''} onChange={(e) => chooseYears(e.target.value ? Number(e.target.value) : null, yearTo, 'from')} className={`${fieldClass} !w-28 cursor-pointer tabular-nums`}>
                    <option value="">Any</option>
                    {PRACTICE_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                  <span className="text-sm text-ink-3">to</span>
                  <select aria-label="Last year" value={yearTo ?? ''} onChange={(e) => chooseYears(yearFrom, e.target.value ? Number(e.target.value) : null, 'to')} className={`${fieldClass} !w-28 cursor-pointer tabular-nums`}>
                    <option value="">Any</option>
                    {PRACTICE_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
              </Setting>
            )}
            <Setting label="Difficulty">
              <Segmented label="Difficulty" items={PRACTICE_DIFFICULTIES} value={difficulty} onChange={setDifficulty} className="max-w-full overflow-x-auto no-scrollbar" />
            </Setting>
            <Setting label="Questions" hint={target ? `Your daily target is ${target}` : undefined}>
              <Segmented label="How many questions" items={lengths.map((n) => ({ id: String(n), label: String(n) }))} value={String(trainingLength)} onChange={(n) => setTrainingLength(Number(n))} />
            </Setting>
            <Setting label="Clock">
              <Segmented label="Time for each question" items={ALL_PACES} value={pacingMode} onChange={setPacingMode} className="max-w-full overflow-x-auto no-scrollbar" />
            </Setting>
            <Setting label="Exam">
              <Segmented label="Exam" items={TRACKS} value={examTrack} onChange={setExamTrack} />
            </Setting>
          </>
        )}
      </div>
      {!(isMistakesPool && (isGuest || hasZeroMistakes)) && (
        <StartBar
          note={
            isMistakesPool
              ? selectedSubjects.size === 0
                ? `Up to ${trainingLength} unresolved mistakes across all subjects. Unranked.`
                : `Up to ${trainingLength} unresolved mistakes from ${selectedSubjects.size} ${selectedSubjects.size === 1 ? 'subject' : 'subjects'}. Unranked.`
              : selectedSubjects.size === 0
                ? 'Pick at least one subject to start.'
                : `${trainingLength} questions from ${selectedSubjects.size} ${selectedSubjects.size === 1 ? 'subject' : 'subjects'}.`
          }
        >
          <Button
            variant="primary"
            size="lg"
            iconRight={ArrowRight}
            disabled={!isMistakesPool && selectedSubjects.size === 0}
            onClick={onStartPractice}
          >
            {isMistakesPool ? 'Re-practice mistakes' : 'Start practising'}
          </Button>
        </StartBar>
      )}
    </>
  );
}

function PyqSetup({
  pacingMode,
  setPacingMode,
  onStartPyqSession,
}: Pick<ArenaLobbyProps, 'pacingMode' | 'setPacingMode' | 'onStartPyqSession'>) {
  const [subMode, setSubMode] = useState<'paper' | 'drill'>('paper');
  const [years, setYears] = useState<PyqYearEntry[]>([]);
  const [loadingYears, setLoadingYears] = useState(true);
  const [selectedYear, setSelectedYear] = useState<number>(2023);
  const [paperTimed, setPaperTimed] = useState<'timed' | 'untimed'>('timed');

  const [subject, setSubject] = useState('All');
  const [era, setEra] = useState('2011-2023');
  const [format, setFormat] = useState('All');
  const [drillCount, setDrillCount] = useState<number>(10);

  useEffect(() => {
    let mounted = true;
    setLoadingYears(true);
    fetch('/api/pyq-session/years')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!mounted) return;
        const list: PyqYearEntry[] = Array.isArray(json?.years) && json.years.length > 0 ? json.years : FALLBACK_PYQ_YEARS;
        setYears(list);
        if (!list.some((y) => y.year === selectedYear) && list.length > 0) {
          setSelectedYear(list[0].year);
        }
      })
      .catch(() => {
        if (mounted) setYears(FALLBACK_PYQ_YEARS);
      })
      .finally(() => {
        if (mounted) setLoadingYears(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const activePaper = years.find((y) => y.year === selectedYear) ?? years[0];
  const paperMinutes = activePaper ? Math.min(120, Math.max(10, Math.round((activePaper.paperCount * 72) / 60))) : 120;

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-serif text-2xl font-medium leading-snug text-ink">
            {subMode === 'paper' ? 'Practise one year' : 'Practise one topic'}
          </h2>
          <p className="mt-1.5 max-w-[60ch] text-sm leading-relaxed text-ink-2">
            {subMode === 'paper'
              ? 'Real Prelims questions, one year at a time on one clock. Tark holds about half of each paper, and the count is under the year.'
              : 'Choose a subject, the years and the kind of question. Every one is from a real Prelims paper.'}
          </p>
        </div>
        <Segmented<'paper' | 'drill'>
          label="By year or by topic"
          items={[
            { id: 'paper', label: 'By year' },
            { id: 'drill', label: 'By topic' },
          ]}
          value={subMode}
          onChange={setSubMode}
          className="shrink-0 self-start"
        />
      </div>

      {subMode === 'paper' ? (
        <>
          <div className="mt-5">
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-ink">Year</span>
              {activePaper && activePaper.verifiedCount > 0 && (
                <span className="text-ui tabular-nums text-ink-3">
                  {activePaper.paperCount} questions, {paperMinutes} minutes
                </span>
              )}
            </div>
            {loadingYears ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" aria-label="Loading available years">
                {Array.from({ length: 12 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-14 rounded-md" />
                ))}
              </div>
            ) : (
              <div role="radiogroup" aria-label="UPSC Prelims year" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {years.map((entry) => {
                  const selected = entry.year === selectedYear;
                  return (
                    <button
                      key={entry.year}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setSelectedYear(entry.year)}
                      className={`flex flex-col items-start rounded-md border px-3 py-2.5 text-left transition-colors duration-150 cursor-pointer ${
                        selected
                          ? 'border-gold bg-gold/10 text-ink'
                          : 'border-line-strong text-ink-2 hover:border-gold/50 hover:bg-raised/40 hover:text-ink'
                      }`}
                    >
                      <span className="text-base font-semibold tabular-nums leading-tight">{entry.year}</span>
                      <span className="mt-0.5 text-xs tabular-nums text-ink-3">
                        {entry.paperCount > 0 ? `${entry.paperCount} questions` : 'Paper'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-4 divide-y divide-line border-t border-line">
            <Setting label="Clock">
              <Segmented<'timed' | 'untimed'>
                label="Clock"
                items={[
                  { id: 'timed', label: `${paperMinutes} minutes` },
                  { id: 'untimed', label: 'No clock' },
                ]}
                value={paperTimed}
                onChange={setPaperTimed}
              />
            </Setting>
          </div>

          <Facts
            items={[
              'One clock for the whole set, 72 seconds a question',
              '2 marks for a right answer, 0.66 off for a wrong one',
              'The answer and a short note after each question',
            ]}
          />

          <StartBar
            note={
              paperTimed === 'timed'
                ? `${activePaper?.paperCount || 50} questions in ${paperMinutes} minutes. Your rank is not affected.`
                : `${activePaper?.paperCount || 50} questions, no clock. Your rank is not affected.`
            }
          >
            <Button
              variant="primary"
              size="lg"
              iconRight={ArrowRight}
              disabled={loadingYears}
              onClick={() =>
                onStartPyqSession({
                  mode: 'paper',
                  year: selectedYear,
                  count: activePaper?.paperCount || 100,
                  pacingMode: paperTimed === 'timed' ? 'standard' : 'untimed',
                  title: `Prelims ${selectedYear}`,
                })
              }
            >
              Start {selectedYear}
            </Button>
          </StartBar>
        </>
      ) : (
        <>
          <div className="mt-4 divide-y divide-line border-t border-line">
            <Setting label="Subject">
              <select aria-label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} className={`${fieldClass} max-w-sm cursor-pointer`}>
                {PYQ_SUBJECTS.map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </Setting>
            <Setting label="Years">
              <select aria-label="Years" value={era} onChange={(e) => setEra(e.target.value)} className={`${fieldClass} max-w-sm cursor-pointer`}>
                {PYQ_ERAS.map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
                <optgroup label="Single year">
                  {(years.length > 0 ? years : FALLBACK_PYQ_YEARS).map((entry) => (
                    <option key={entry.year} value={String(entry.year)}>
                      {entry.year}{entry.verifiedCount > 0 ? ` (${entry.verifiedCount})` : ''}
                    </option>
                  ))}
                </optgroup>
              </select>
            </Setting>
            <Setting label="Kind">
              <select aria-label="Kind of question" value={format} onChange={(e) => setFormat(e.target.value)} className={`${fieldClass} max-w-sm cursor-pointer`}>
                {PYQ_FORMATS.map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </Setting>
            <Setting label="Questions">
              <Segmented
                label="Number of questions"
                items={PYQ_COUNTS.map((n) => ({ id: String(n), label: String(n) }))}
                value={String(drillCount)}
                onChange={(v) => setDrillCount(Number(v))}
              />
            </Setting>
            <Setting label="Clock">
              <Segmented
                label="Time for each question"
                items={ALL_PACES}
                value={pacingMode}
                onChange={setPacingMode}
                className="max-w-full overflow-x-auto no-scrollbar"
              />
            </Setting>
          </div>

          <StartBar note="Practice only. Your rank is not affected.">
            <Button
              variant="primary"
              size="lg"
              iconRight={ArrowRight}
              onClick={() => {
                const isSingleYear = /^\d{4}$/.test(era);
                const title = [
                  subject !== 'All' ? subject : 'Prelims',
                  isSingleYear ? era : null,
                  'past questions',
                ]
                  .filter(Boolean)
                  .join(' ');
                onStartPyqSession({
                  mode: 'drill',
                  subject,
                  year: isSingleYear ? Number(era) : undefined,
                  era,
                  cognitiveType: format,
                  count: drillCount,
                  pacingMode,
                  title,
                });
              }}
            >
              Start practising
            </Button>
          </StartBar>
        </>
      )}
    </>
  );
}

/** A drill opened from another page: one subject, already chosen, ready to start. */
function TargetedDrill({ config, pacingMode, setPacingMode, onStart }: { config: ArenaLaunchConfig; pacingMode: PacingMode; setPacingMode: (m: PacingMode) => void; onStart: () => void }) {
  const count = config.questionCount || 10;
  return (
    <Panel className="p-5 md:p-8">
      {config.articleRef?.hasQuiz && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge tone="gold">Question 1 is from this brief</Badge>
          {config.articleRef.topicLabel && <Badge>{config.articleRef.topicLabel}</Badge>}
        </div>
      )}
      <dl className="grid grid-cols-3 gap-4 text-sm">
        <div><dt className="text-ui text-ink-3">Questions</dt><dd className="mt-0.5 text-lg font-semibold tabular-nums text-ink">{count}</dd></div>
        <div><dt className="text-ui text-ink-3">Right answer</dt><dd className="mt-0.5 text-lg font-semibold tabular-nums text-ink">+2</dd></div>
        <div><dt className="text-ui text-ink-3">Wrong answer</dt><dd className="mt-0.5 text-lg font-semibold tabular-nums text-ink">−0.66</dd></div>
      </dl>
      <div className="mt-4 border-t border-line">
        <Setting label="Clock">
          <Segmented label="Time for each question" items={ALL_PACES} value={pacingMode} onChange={setPacingMode} className="max-w-full overflow-x-auto no-scrollbar" />
        </Setting>
      </div>
      <StartBar note={config.isRanked ? 'Counts towards the leaderboard.' : 'Practice only. Your rank is not affected.'}>
        <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={onStart}>Start the drill</Button>
      </StartBar>
    </Panel>
  );
}

export const ArenaLobby: React.FC<ArenaLobbyProps> = (props) => {
  const {
    arenaConfig, targetPillar, errorMsg, cachedSessionAvailable, pacingMode, setPacingMode, isGuest, loadSubjects,
    onOpenExam, onClearTargetPillar, onResumeSavedSession, onDiscardSavedSession, onStartTargetedDrill,
  } = props;
  const targeted = arenaConfig && arenaConfig.mode !== 'full_mock' ? arenaConfig : null;
  const { catalog, running, attempts } = useExamRecords(isGuest);
  const [mode, setMode] = useState<ArenaMode>(targetPillar ? 'drill' : 'exam');
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);

  const chooseMode = (next: ArenaMode) => {
    setMode(next);
    if (next === 'practice') {
      loadSubjects();
      setPacingMode('untimed');
    } else if (pacingMode === 'untimed') {
      setPacingMode('standard');
    }
  };

  const minutesLeft = useMemo(() => {
    if (!running?.active) return '';
    const offset = serverOffsetMs(running.active.serverNow, Date.now());
    return formatTimeLeft(secondsLeft(running.active.deadlineAt, Date.now(), offset));
  }, [running]);

  const notices = (errorMsg || cachedSessionAvailable || running?.active || running?.finalized) && (
    <div className="mb-6 space-y-3">
      {errorMsg && <Notice tone="bad" icon={CircleAlert} role="alert">{errorMsg}</Notice>}
      {running?.active && (
        <Resume actions={<Button size="sm" variant="primary" onClick={() => onOpenExam({ kind: 'resume' })}>Return to the paper</Button>}>
          Your paper is still running, with <strong className="font-semibold tabular-nums">{minutesLeft}</strong> left.
        </Resume>
      )}
      {!running?.active && running?.finalized && (
        <Resume actions={<Button size="sm" variant="primary" onClick={() => onOpenExam({ kind: 'result', attemptId: running.finalized!.result.attemptId })}>See your result</Button>}>
          Your last paper was collected when time ran out.
        </Resume>
      )}
      {cachedSessionAvailable && (
        <Resume
          actions={
            <>
              <Button size="sm" variant="quiet" onClick={onDiscardSavedSession}>Discard</Button>
              <Button size="sm" variant="primary" onClick={onResumeSavedSession}>Resume</Button>
            </>
          }
        >
          You left a {cachedSessionAvailable.sessionSource === 'pyq_paper' ? 'past paper' : cachedSessionAvailable.sessionSource === 'pyq_drill' ? 'set of past questions' : cachedSessionAvailable.isRanked ? 'timed drill' : 'practice set'} at question {cachedSessionAvailable.currentQuestionIndex + 1} of {cachedSessionAvailable.questions.length}.
        </Resume>
      )}
    </div>
  );

  if (targeted) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <PageHeader
          title={targeted.title}
          description={targeted.subtitle}
          actionsBelow
          actions={onClearTargetPillar && <Button variant="quiet" onClick={onClearTargetPillar}>Choose a different test</Button>}
        />
        {notices}
        <TargetedDrill config={targeted} pacingMode={pacingMode} setPacingMode={setPacingMode} onStart={onStartTargetedDrill} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Test Arena" description="Sit a full paper under exam conditions, race the clock, or work on one subject at your own pace." />
      {notices}
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel className="overflow-clip">
          <div
            role="tablist"
            aria-label="Kind of test"
            className="grid grid-cols-2 border-b border-line bg-well sm:grid-cols-4"
            onKeyDown={(event) => {
              const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
              if (!step) return;
              event.preventDefault();
              const next = (MODES.findIndex((m) => m.id === mode) + step + MODES.length) % MODES.length;
              chooseMode(MODES[next].id);
              tabs.current[next]?.focus();
            }}
          >
            {MODES.map(({ id, label, note, icon: Icon }, index) => {
              const selected = id === mode;
              return (
                <button
                  key={id}
                  ref={(node) => { tabs.current[index] = node; }}
                  type="button"
                  role="tab"
                  id={`arena-tab-${id}`}
                  aria-selected={selected}
                  aria-controls="arena-setup"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => chooseMode(id)}
                  className={`flex flex-col items-center gap-2 border-b-2 px-2 py-4 text-center transition-colors duration-150 cursor-pointer focus-visible:-outline-offset-2 md:flex-row md:items-start md:gap-3 md:px-5 md:text-left ${
                    selected ? 'border-gold bg-panel' : 'border-transparent hover:bg-panel/60'
                  } ${index > 0 ? 'border-l border-l-line' : ''}`}
                >
                  <Icon className={`size-5 shrink-0 ${selected ? 'text-gold' : 'text-ink-3'}`} strokeWidth={1.75} />
                  <span className="min-w-0">
                    <span className={`block text-sm font-semibold md:text-base md:leading-5 ${selected ? 'text-ink' : 'text-ink-2'}`}>{label}</span>
                    <span className="mt-1 hidden text-ui text-ink-3 md:block">{note}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div id="arena-setup" role="tabpanel" aria-labelledby={`arena-tab-${mode}`} key={mode} className="page-enter p-5 md:p-8">
            {mode === 'exam' && <ExamSetup catalog={catalog} {...props} />}
            {mode === 'pyq' && <PyqSetup {...props} />}
            {mode === 'drill' && <DrillSetup {...props} />}
            {mode === 'practice' && <PracticeSetup {...props} />}
          </div>
        </Panel>
        <PaperHistory attempts={attempts} onOpen={(attemptId) => onOpenExam({ kind: 'result', attemptId })} />
      </div>
    </div>
  );
};
