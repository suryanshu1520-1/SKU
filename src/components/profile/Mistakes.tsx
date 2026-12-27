import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, CircleAlert, Lock, RotateCcw } from 'lucide-react';
import type { MistakeItem, MistakesResponse } from '../../types';
import { ConceptInsightRenderer, EmptyState } from '../shared';
import { Badge, Button, Notice, Panel, Skeleton } from '../ui';
import { longDate } from './format';
import type { Loaded } from './useProfileData';

interface MistakesProps {
  userId?: string;
  mistakes: Loaded<MistakesResponse>;
  onRetry: () => void;
  onRepractice: (questionIds: string[], subject?: string) => void;
  onOpenArena: () => void;
  onRequestLogin?: () => void;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;

export function Mistakes({
  userId,
  mistakes,
  onRetry,
  onRepractice,
  onOpenArena,
  onRequestLogin,
}: MistakesProps) {
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const isGuest = !userId || userId === 'guest' || userId === 'anonymous';

  const items: MistakeItem[] = useMemo(() => {
    if (!mistakes || mistakes === 'failed') return [];
    return mistakes.mistakes;
  }, [mistakes]);

  const subjects = useMemo(() => {
    if (!mistakes || mistakes === 'failed') return [];
    return mistakes.subjects;
  }, [mistakes]);

  const visible = useMemo(() => {
    if (selectedSubject === 'all') return items;
    return items.filter((item) => item.subject.toLowerCase() === selectedSubject.toLowerCase());
  }, [items, selectedSubject]);

  const practiceableIds = useMemo(
    () => visible.filter((item) => !item.unavailable).map((item) => item.questionId),
    [visible]
  );

  if (isGuest) {
    return (
      <EmptyState
        icon={Lock}
        title="Sign in to track your mistakes"
        description="Your wrong answers from timed drills, practice sets, and exam hall papers are collected here once you sign in."
        actionText={onRequestLogin ? 'Sign in' : undefined}
        onAction={onRequestLogin}
      />
    );
  }

  if (mistakes === null) {
    return (
      <div className="space-y-4" role="status">
        <span className="sr-only">Loading your mistakes</span>
        <Skeleton className="h-20" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    );
  }

  if (mistakes === 'failed') {
    return (
      <Notice tone="bad" icon={CircleAlert} role="alert">
        <span className="flex flex-wrap items-center justify-between gap-3">
          Your mistake notebook did not load.
          <Button size="sm" onClick={onRetry}>
            Try again
          </Button>
        </span>
      </Notice>
    );
  }

  if (mistakes.totalCount === 0 || items.length === 0) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title="No unresolved mistakes"
        description="Every question you miss in drills, practice sets, or exam papers appears here until you answer it right on re-attempt."
        actionText="Start normal practice"
        onAction={onOpenArena}
      />
    );
  }

  const activeSubjectLabel = selectedSubject === 'all' ? undefined : selectedSubject;

  return (
    <div className="space-y-6">
      <Panel className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">
            {activeSubjectLabel ? `${activeSubjectLabel} mistakes` : 'Unresolved mistakes'}
          </h2>
          <p className="mt-1 text-sm text-ink-2">
            <span className="tabular-nums font-medium text-ink">{visible.length}</span>{' '}
            {visible.length === 1 ? 'question' : 'questions'} waiting to be cleared. Answer a question right in re-practice and it leaves this list.
          </p>
        </div>
        <Button
          variant="primary"
          icon={RotateCcw}
          disabled={practiceableIds.length === 0}
          onClick={() => onRepractice(practiceableIds, activeSubjectLabel)}
        >
          Re-practice mistakes ({practiceableIds.length})
        </Button>
      </Panel>

      {subjects.length > 0 && (
        <div role="group" aria-label="Filter mistakes by subject" className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={selectedSubject === 'all'}
            onClick={() => setSelectedSubject('all')}
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-ui font-medium transition-colors duration-150 cursor-pointer ${
              selectedSubject === 'all'
                ? 'border-gold/60 bg-gold/10 text-ink'
                : 'border-line text-ink-2 hover:border-line-strong hover:text-ink'
            }`}
          >
            All subjects
            <span className="tabular-nums text-xs text-ink-3">({mistakes.totalCount})</span>
          </button>
          {subjects.map(({ subject, count }) => {
            const active = selectedSubject.toLowerCase() === subject.toLowerCase();
            return (
              <button
                key={subject}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedSubject(subject)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-ui font-medium transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'border-gold/60 bg-gold/10 text-ink'
                    : 'border-line text-ink-2 hover:border-line-strong hover:text-ink'
                }`}
              >
                {subject}
                <span className="tabular-nums text-xs text-ink-3">({count})</span>
              </button>
            );
          })}
        </div>
      )}

      {visible.length === 0 ? (
        <p className="py-10 text-center text-sm text-ink-2">
          No unresolved mistakes in {selectedSubject}.
        </p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {visible.map((item) => {
            const expanded = openId === item.questionId;
            return (
              <li key={item.questionId} className="py-2">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenId(expanded ? null : item.questionId)}
                  className="flex min-h-11 w-full cursor-pointer items-start gap-3 rounded-md py-2 text-left"
                >
                  <ChevronDown
                    aria-hidden="true"
                    className={`mt-1 size-4 shrink-0 text-ink-3 transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className={`block font-serif text-base leading-relaxed text-ink ${expanded ? '' : 'line-clamp-2'}`}>
                      {item.questionText || 'Question text unavailable'}
                    </span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-ink-3">
                      <Badge>{item.subject}</Badge>
                      <Badge tone="bad">
                        Missed {item.mistakeCount} {item.mistakeCount === 1 ? 'time' : 'times'}
                      </Badge>
                      {item.lastMissedAt && (
                        <span>Last missed {longDate(item.lastMissedAt)}</span>
                      )}
                    </span>
                  </span>
                </button>

                {expanded && (
                  <div className="page-enter max-w-3xl space-y-4 pb-4 pl-7 pt-2">
                    {Object.keys(item.options).length > 0 && (
                      <ul className="space-y-1.5 text-sm">
                        {OPTION_KEYS.filter((k) => item.options[k]).map((key) => {
                          const isCorrect = item.correctOption === key;
                          const isLastWrong = item.lastSelectedOption === key && !isCorrect;
                          return (
                            <li
                              key={key}
                              className={`flex items-start gap-2.5 rounded-md border px-3 py-2 ${
                                isCorrect
                                  ? 'border-good/50 bg-good/10 text-ink'
                                  : isLastWrong
                                    ? 'border-bad/50 bg-bad/10 text-ink'
                                    : 'border-line text-ink-2'
                              }`}
                            >
                              <span className="font-semibold tabular-nums">{key}.</span>
                              <span className="flex-1">{item.options[key]}</span>
                              {isCorrect && <span className="text-xs font-medium text-good">Correct</span>}
                              {isLastWrong && <span className="text-xs font-medium text-bad">Your answer</span>}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {item.explanation && (
                      <ConceptInsightRenderer content={item.explanation} showBadges />
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
