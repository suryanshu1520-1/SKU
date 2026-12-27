import React from 'react';
import { CircleAlert } from 'lucide-react';
import { Button } from './ui';
import type { CandidatePreferences, ArenaLaunchConfig, ArenaReviewMeta } from '../types';
import { useArenaSession } from './arena/useArenaSession';
import { ArenaLobby } from './arena/ArenaLobby';
import { DrillLoading, DrillScreen } from './arena/DrillScreen';
import type { ExamLaunch } from './exam/types';

// The hall has its own typeface, so its fonts travel with it and nowhere else.
const ExamHall = React.lazy(async () => {
  const [hall] = await Promise.all([
    import('./exam/ExamHall'),
    import('../styles/exam-hall-fonts.css'),
  ]);
  return hall;
});

export interface ArenaProps {
  onComplete: (
    stats: {
      correct: number;
      incorrect: number;
      unattempted: number;
      totalTimeSeconds: number;
      subjectStats: Record<string, { correct: number; total: number; missedQuestions?: string[] }>;
      isRanked?: boolean;
      contextTag?: string;
      isUnsaved?: boolean;
      uncheckedCount?: number;
    },
    percentile: number,
    reviewMeta?: ArenaReviewMeta
  ) => void;
  userId: string;
  candidateName?: string | null;
  onRequestLogin?: () => void;
  targetPillar?: { id: string; title: string } | null;
  arenaConfig?: ArenaLaunchConfig | null;
  candidatePreferences?: CandidatePreferences;
  onClearTargetPillar?: () => void;
  onReturnToDashboard?: (originTab?: string) => void;
  onTestStatusChange?: (isActive: boolean, kind?: 'drill' | 'exam') => void;
  initialExamLaunch?: ExamLaunch | null;
  onClearExamLaunch?: () => void;
  /** Tells the page frame that the exam hall is showing, so the frame can give it the layout it was built for. */
  onHallChange?: (open: boolean) => void;
  onReattemptWrong?: (questionIds: string[], title?: string) => void;
}

export default function Arena({
  onComplete,
  userId,
  candidateName,
  onRequestLogin,
  targetPillar,
  arenaConfig,
  candidatePreferences,
  onClearTargetPillar,
  onReturnToDashboard,
  onTestStatusChange,
  initialExamLaunch,
  onClearExamLaunch,
  onHallChange,
  onReattemptWrong,
}: ArenaProps) {
  const session = useArenaSession({
    onComplete,
    userId,
    targetPillar,
    arenaConfig,
    candidatePreferences,
    onClearTargetPillar,
    onReturnToDashboard,
    onTestStatusChange,
  });

  const [examLaunch, setExamLaunch] = React.useState<ExamLaunch | null>(initialExamLaunch ?? null);
  const [examKey, setExamKey] = React.useState(0);
  const isGuest = !userId || userId === 'guest' || userId === 'anonymous';

  React.useEffect(() => {
    if (initialExamLaunch) {
      setExamLaunch(initialExamLaunch);
      setExamKey((k) => k + 1);
    }
  }, [initialExamLaunch]);

  const hallOpen = examLaunch !== null;
  React.useLayoutEffect(() => {
    onHallChange?.(hallOpen);
    return () => onHallChange?.(false);
  }, [hallOpen, onHallChange]);

  if (examLaunch) {
    return (
      <React.Suspense fallback={<div className="min-h-[50vh] grid place-items-center text-sm text-ink-3">Opening the exam hall…</div>}>
        <ExamHall
          key={examKey}
          launch={examLaunch}
          userId={userId}
          candidateName={candidateName ?? null}
          onRequestLogin={onRequestLogin}
          onExit={() => {
            setExamLaunch(null);
            onClearExamLaunch?.();
          }}
          onSittingChange={(active) => onTestStatusChange?.(active, 'exam')}
          onStartPaper={(paperCode, subject) => {
            setExamLaunch({ kind: 'new', paperCode, subject });
            setExamKey((k) => k + 1);
          }}
          onReattemptWrong={
            onReattemptWrong
              ? (questionIds) => {
                  setExamLaunch(null);
                  onClearExamLaunch?.();
                  onReattemptWrong(questionIds, 'Exam paper wrong questions');
                }
              : undefined
          }
        />
      </React.Suspense>
    );
  }

  if (session.arenaPhase === 'intro') {
    return (
      <ArenaLobby
        arenaConfig={arenaConfig}
        targetPillar={targetPillar}
        candidatePreferences={candidatePreferences}
        errorMsg={session.errorMsg}
        cachedSessionAvailable={session.cachedSessionAvailable}
        examTrack={session.examTrack}
        setExamTrack={session.setExamTrack}
        pacingMode={session.pacingMode}
        setPacingMode={session.setPacingMode}
        isGuest={isGuest}
        allSubjects={session.allSubjects}
        loadingSubjects={session.loadingSubjects}
        selectedSubjects={session.selectedSubjects}
        setSelectedSubjects={session.setSelectedSubjects}
        toggleSubject={session.toggleSubject}
        loadSubjects={session.loadSubjects}
        trainingLength={session.trainingLength}
        setTrainingLength={session.setTrainingLength}
        practiceSource={session.practiceSource}
        setPracticeSource={session.setPracticeSource}
        practicePool={session.practicePool}
        setPracticePool={session.setPracticePool}
        yearFrom={session.yearFrom}
        setYearFrom={session.setYearFrom}
        yearTo={session.yearTo}
        setYearTo={session.setYearTo}
        difficulty={session.difficulty}
        setDifficulty={session.setDifficulty}
        onOpenExam={(launch) => {
          if (isGuest && launch.kind !== 'result') {
            onRequestLogin?.();
            return;
          }
          setExamLaunch(launch);
          setExamKey((k) => k + 1);
        }}
        onRequestLogin={onRequestLogin}
        onClearTargetPillar={onClearTargetPillar}
        onResumeSavedSession={session.handleResumeSavedSession}
        onDiscardSavedSession={session.handleDiscardSavedSession}
        onStartTargetedDrill={session.handleStartTargetedDrill}
        onStartTimedDrill={session.startTimedDrill}
        onStartPractice={session.startTraining}
        onStartPyqSession={session.startPyqSession}
      />
    );
  }

  if (session.errorMsg) {
    return (
      <div className="mx-auto grid min-h-[50vh] max-w-md place-content-center justify-items-center text-center" role="alert">
        <CircleAlert className="size-6 text-bad" />
        <h1 className="mt-3 text-lg font-semibold text-ink">The test didn't load</h1>
        <p className="mt-1 text-sm leading-relaxed text-ink-2">{session.errorMsg}</p>
        <Button
          className="mt-5"
          onClick={() => {
            session.setErrorMsg('');
            session.setArenaPhase('intro');
          }}
        >
          Back to the arena
        </Button>
      </div>
    );
  }

  if (session.isLoading || !session.currentQuestion) return <DrillLoading marking={session.isSubmitting || session.quizSubmitted} />;

  const title = session.sessionTitle || arenaConfig?.title || targetPillar?.title || (session.isRanked ? 'Timed drill' : 'Practice');
  return <DrillScreen session={session} title={title} onRequestLogin={onRequestLogin} />;
}
