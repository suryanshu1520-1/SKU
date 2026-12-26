import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check, CircleAlert, FileText, Timer, X } from 'lucide-react';
import { Badge, Button, Notice, PageHeader, Panel, Segmented, Skeleton, fieldClass } from '../ui';
import type { ArenaLaunchConfig, CandidatePreferences, PracticeDifficulty, PracticeSource } from '../../types';
import type { CachedSession, PacingMode } from './useArenaSession';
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
import { durationLabel, formatMarks, formatTimeLeft, secondsLeft, serverOffsetMs } from '../exam/lib/clock';

export type ArenaMode = 'exam' | 'drill' | 'practice';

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
  yearFrom: number | null;
  setYearFrom: (year: number | null) => void;
  yearTo: number | null;
  setYearTo: (year: number | null) => void;
  difficulty: PracticeDifficulty;
  setDifficulty: (difficulty: PracticeDifficulty) => void;
  cognitiveType: string | null;
  setCognitiveType: (cognitiveType: string | null) => void;
  onOpenExam: (launch: ExamLaunch) => void;
  onRequestLogin?: () => void;
  onClearTargetPillar?: () => void;
  onResumeSavedSession: () => void;
  onDiscardSavedSession: () => void;
  onStartTargetedDrill: () => void;
  onStartTimedDrill: () => void;
  onStartPractice: () => void;
}

const MODES: Array<{ id: ArenaMode; label: string; note: string; icon: typeof FileText }> = [
  { id: 'exam', label: 'Exam hall', note: 'A full UPSC paper on one clock', icon: FileText },
  { id: 'drill', label: 'Timed drill', note: '25 mixed questions, ranked', icon: Timer },
  { id: 'practice', label: 'Practice', note: 'Your subjects, your pace', icon: BookOpen },
];

const PAPERS: Array<{ code: PaperCode; label: string; note: string }> = [
  { code: 'GS1_FULL', label: 'Full paper', note: '100 questions, 2 hours' },
  { code: 'GS1_HALF', label: 'Half paper', note: '50 questions, 1 hour' },
  { code: 'GS1_SECTION', label: 'Sectional', note: '25 questions on one subject, 30 minutes' },
  { code: 'GS1_YEAR_PAPER', label: 'Year paper', note: 'Sit a specific UPSC Prelims paper' },
];

const PRACTICE_SOURCES: Array<{ id: PracticeSource; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pyq_only', label: 'Official PYQs' },
  { id: 'practice_only', label: 'Practice only' },
];

const PRACTICE_DIFFICULTIES: Array<{ id: PracticeDifficulty; label: string }> = [
  { id: 'all', label: 'Any' },
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];

const PRACTICE_YEARS = Array.from({ length: 15 }, (_, i) => 2025 - i);

const YEAR_PRESETS: Array<{ label: string; from: number | null; to: number | null }> = [
  { label: 'All years', from: null, to: null },
  { label: '2020–2025', from: 2020, to: 2025 },
  { label: '2015–2019', from: 2015, to: 2019 },
  { label: '2011–2014', from: 2011, to: 2014 },
];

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
    year: card.year ?? null,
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
                    {a.paperCode === 'GS1_YEAR_PAPER' && a.year
                      ? `${a.year} Prelims`
                      : PAPER_SHORT_TITLES[a.paperCode] ?? a.paperCode}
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
  const yearPapers = catalog?.yearPapers ?? [];
  const [selectedYear, setSelectedYear] = useState<number>(2025);
  const subjects = (catalog?.sectionSubjects ?? []).filter((s) => s.subject !== 'Mixed');

  useEffect(() => {
    if (yearPapers.length > 0 && !yearPapers.some((y) => y.year === selectedYear)) {
      setSelectedYear(yearPapers[0].year);
    }
  }, [yearPapers, selectedYear]);

  const activeYearPaper = yearPapers.find((y) => y.year === selectedYear);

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
                    <span className="text-ui text-ink-3">
                      {p.code === 'GS1_YEAR_PAPER' && activeYearPaper
                        ? `${activeYearPaper.year} · ${activeYearPaper.questionCount} questions, ${durationLabel(activeYearPaper.durationSeconds)}`
                        : p.note}
                    </span>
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
                {checked && p.code === 'GS1_YEAR_PAPER' && (
                  <div className="px-4 pb-4 pl-11.5">
                    <label htmlFor="exam-year-paper" className="mb-1.5 block text-ui font-medium text-ink-2">Prelims year</label>
                    {yearPapers.length > 0 ? (
                      <>
                        <select
                          id="exam-year-paper"
                          value={selectedYear}
                          onChange={(e) => setSelectedYear(Number(e.target.value))}
                          className={`${fieldClass} max-w-sm cursor-pointer`}
                        >
                          {yearPapers.map((yp) => (
                            <option key={yp.year} value={yp.year}>
                              {yp.year} Prelims ({yp.questionCount} questions · {durationLabel(yp.durationSeconds)})
                            </option>
                          ))}
                        </select>
                        {activeYearPaper && activeYearPaper.questionCount < 100 && (
                          <p className="mt-1.5 text-xs text-ink-3">
                            {activeYearPaper.questionCount} verified questions recovered for {activeYearPaper.year}; timer scaled proportionally to {durationLabel(activeYearPaper.durationSeconds)}.
                          </p>
                        )}
                      </>
                    ) : (
                      <Skeleton className="h-9 max-w-sm" />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>
      <Facts
        items={[
          `Real GS Paper I questions, ${catalog?.yearsCovered ?? '2011–2025'}`,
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
            disabled={paper === 'GS1_YEAR_PAPER' && yearPapers.length === 0}
            onClick={() =>
              onOpenExam({
                kind: 'new',
                paperCode: paper,
                subject: paper === 'GS1_SECTION' ? subject : undefined,
                year: paper === 'GS1_YEAR_PAPER' ? selectedYear : undefined,
              })
            }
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
  yearFrom,
  setYearFrom,
  yearTo,
  setYearTo,
  difficulty,
  setDifficulty,
  cognitiveType,
  setCognitiveType,
  examTrack,
  setExamTrack,
  pacingMode,
  setPacingMode,
  onStartPractice,
}: Pick<
  ArenaLobbyProps,
  | 'candidatePreferences' | 'allSubjects' | 'loadingSubjects' | 'selectedSubjects' | 'setSelectedSubjects' | 'toggleSubject' | 'loadSubjects'
  | 'trainingLength' | 'setTrainingLength' | 'practiceSource' | 'setPracticeSource' | 'yearFrom' | 'setYearFrom' | 'yearTo' | 'setYearTo'
  | 'difficulty' | 'setDifficulty' | 'cognitiveType' | 'setCognitiveType'
  | 'examTrack' | 'setExamTrack' | 'pacingMode' | 'setPacingMode' | 'onStartPractice'
>) {
  const target = candidatePreferences?.dailyMcqTarget;
  const lengths = Array.from(new Set([trainingLength, target, 10, 25, 35, 50].filter((n): n is number => !!n))).sort((a, b) => a - b);
  const allSelected = allSubjects.length > 0 && selectedSubjects.size === allSubjects.length;
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (loadingSubjects) setTried(true);
  }, [loadingSubjects]);

  const handleSourceChange = (next: PracticeSource) => {
    setPracticeSource(next);
    if (next === 'practice_only') {
      setYearFrom(null);
      setYearTo(null);
    }
  };

  const handleYearFromChange = (val: string) => {
    const nextFrom = val ? Number(val) : null;
    setYearFrom(nextFrom);
    if (nextFrom !== null && yearTo !== null && nextFrom > yearTo) {
      setYearTo(nextFrom);
    }
    if (nextFrom !== null && practiceSource === 'practice_only') {
      setPracticeSource('pyq_only');
    }
  };

  const handleYearToChange = (val: string) => {
    const nextTo = val ? Number(val) : null;
    setYearTo(nextTo);
    if (nextTo !== null && yearFrom !== null && nextTo < yearFrom) {
      setYearFrom(nextTo);
    }
    if (nextTo !== null && practiceSource === 'practice_only') {
      setPracticeSource('pyq_only');
    }
  };

  const applyYearPreset = (from: number | null, to: number | null) => {
    setYearFrom(from);
    setYearTo(to);
    if ((from !== null || to !== null) && practiceSource === 'practice_only') {
      setPracticeSource('pyq_only');
    }
  };

  const startBarNote = useMemo(() => {
    if (selectedSubjects.size === 0) return 'Pick at least one subject to start.';
    const sourceLabel =
      practiceSource === 'pyq_only'
        ? 'Official PYQs'
        : practiceSource === 'practice_only'
          ? 'practice questions'
          : 'questions';
    const parts: string[] = [`${trainingLength} ${sourceLabel}`];
    if (yearFrom !== null && yearTo !== null) {
      parts.push(yearFrom === yearTo ? String(yearFrom) : `${yearFrom}–${yearTo}`);
    } else if (yearFrom !== null) {
      parts.push(`${yearFrom}+`);
    } else if (yearTo !== null) {
      parts.push(`up to ${yearTo}`);
    }
    if (difficulty !== 'all') {
      parts.push(difficulty.charAt(0).toUpperCase() + difficulty.slice(1));
    }
    if (cognitiveType && cognitiveType !== 'All') {
      parts.push(cognitiveType);
    }
    parts.push(`${selectedSubjects.size} ${selectedSubjects.size === 1 ? 'subject' : 'subjects'}`);
    return `${parts.join(' · ')}.`;
  }, [selectedSubjects.size, trainingLength, practiceSource, yearFrom, yearTo, difficulty, cognitiveType]);

  return (
    <>
      <h2 className="font-serif text-2xl font-medium leading-snug text-ink">Practise what needs work</h2>
      <p className="mt-1.5 max-w-[60ch] text-sm leading-relaxed text-ink-2">
        Choose the subjects, PYQ filters, and how many questions. Every answer comes with its explanation, and nothing here touches your rank.
      </p>
      <div className="mt-3 divide-y divide-line">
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
        <Setting label="Source">
          <div className="flex flex-wrap items-center gap-2.5">
            <Segmented label="Question source" items={PRACTICE_SOURCES} value={practiceSource} onChange={handleSourceChange} className="max-w-full overflow-x-auto no-scrollbar" />
            {cognitiveType && cognitiveType !== 'All' && (
              <button
                type="button"
                onClick={() => setCognitiveType(null)}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-gold/50 bg-gold/10 px-2.5 text-xs font-medium text-ink hover:bg-gold/15 cursor-pointer"
                title="Clear question format filter"
              >
                <span>Format: {cognitiveType}</span>
                <X className="size-3.5 text-ink-3" />
              </button>
            )}
          </div>
        </Setting>
        <Setting label="Year" hint={practiceSource === 'practice_only' ? 'PYQs only' : undefined}>
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="From year"
                value={yearFrom ?? ''}
                onChange={(e) => handleYearFromChange(e.target.value)}
                disabled={practiceSource === 'practice_only'}
                className={`${fieldClass} !w-28 cursor-pointer tabular-nums disabled:opacity-50`}
              >
                <option value="">From: Any</option>
                {PRACTICE_YEARS.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
              <span className="text-xs text-ink-3">to</span>
              <select
                aria-label="To year"
                value={yearTo ?? ''}
                onChange={(e) => handleYearToChange(e.target.value)}
                disabled={practiceSource === 'practice_only'}
                className={`${fieldClass} !w-28 cursor-pointer tabular-nums disabled:opacity-50`}
              >
                <option value="">To: Any</option>
                {PRACTICE_YEARS.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {YEAR_PRESETS.map((preset) => {
                const active = yearFrom === preset.from && yearTo === preset.to;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={practiceSource === 'practice_only' && (preset.from !== null || preset.to !== null)}
                    onClick={() => applyYearPreset(preset.from, preset.to)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors duration-150 cursor-pointer disabled:opacity-40 ${
                      active
                        ? 'border-gold/60 bg-gold/10 text-ink'
                        : 'border-line text-ink-3 hover:border-line-strong hover:text-ink-2'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </Setting>
        <Setting label="Difficulty">
          <Segmented label="Difficulty level" items={PRACTICE_DIFFICULTIES} value={difficulty} onChange={setDifficulty} className="max-w-full overflow-x-auto no-scrollbar" />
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
      </div>
      <StartBar note={startBarNote}>
        <Button variant="primary" size="lg" iconRight={ArrowRight} disabled={selectedSubjects.size === 0} onClick={onStartPractice}>Start practising</Button>
      </StartBar>
    </>
  );
}

/** A drill opened from another page: one subject, already chosen, ready to start. */
function TargetedDrill({ config, pacingMode, setPacingMode, onStart }: { config: ArenaLaunchConfig; pacingMode: PacingMode; setPacingMode: (m: PacingMode) => void; onStart: () => void }) {
  const count = config.questionCount || 10;
  return (
    <Panel className="p-5 md:p-8">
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
  const targeted = arenaConfig && arenaConfig.mode !== 'full_mock' && arenaConfig.mode !== 'practice' ? arenaConfig : null;
  const { catalog, running, attempts } = useExamRecords(isGuest);
  const [mode, setMode] = useState<ArenaMode>(
    arenaConfig?.mode === 'practice' ? 'practice' : targetPillar ? 'drill' : 'exam'
  );
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (arenaConfig?.mode === 'practice') {
      setMode('practice');
      loadSubjects();
      setPacingMode('untimed');
    }
  }, [arenaConfig]);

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
          You left a {cachedSessionAvailable.isRanked ? 'timed drill' : 'practice set'} at question {cachedSessionAvailable.currentQuestionIndex + 1} of {cachedSessionAvailable.questions.length}.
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
            className="grid grid-cols-3 border-b border-line bg-well"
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
            {mode === 'drill' && <DrillSetup {...props} />}
            {mode === 'practice' && <PracticeSetup {...props} />}
          </div>
        </Panel>
        <PaperHistory attempts={attempts} onOpen={(attemptId) => onOpenExam({ kind: 'result', attemptId })} />
      </div>
    </div>
  );
};
