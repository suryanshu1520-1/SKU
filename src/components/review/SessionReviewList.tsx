import { useMemo, useState } from 'react';
import { Check, CircleAlert, Clock, Minus, Sparkles, X } from 'lucide-react';
import { fetchWithAuth } from '../../lib/api';
import type { ReviewItem, ReviewVerdict } from '../../types';
import { ConceptInsightRenderer } from '../shared';
import { Badge, Button, Notice, Panel, Skeleton, fieldClass } from '../ui';

type FilterId = 'all' | ReviewVerdict;

const FILTERS: ReadonlyArray<{ id: FilterId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'wrong', label: 'Wrong' },
  { id: 'blank', label: 'Blank' },
  { id: 'correct', label: 'Correct' },
];

const OPTION_ORDER = ['A', 'B', 'C', 'D'];

function formatSeconds(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds || 0));
  const mins = Math.floor(whole / 60);
  if (mins > 0) return `${mins}m ${whole % 60}s`;
  return `${whole}s`;
}

function verdictMeta(verdict: ReviewVerdict): { label: string; tone: 'good' | 'bad' | 'warn'; icon: typeof Check } {
  switch (verdict) {
    case 'correct':
      return { label: 'Correct', tone: 'good', icon: Check };
    case 'wrong':
      return { label: 'Wrong', tone: 'bad', icon: X };
    case 'blank':
    default:
      return { label: 'Blank', tone: 'warn', icon: Minus };
  }
}

export interface SessionReviewListProps {
  items: ReviewItem[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyMessage?: string;
}

export function SessionReviewList({
  items,
  loading = false,
  error = null,
  onRetry,
  emptyMessage = 'No question attempts were recorded for this session.',
}: SessionReviewListProps) {
  const counts = useMemo(() => {
    const out: Record<FilterId, number> = { all: items.length, wrong: 0, blank: 0, correct: 0 };
    for (const item of items) {
      out[item.verdict] += 1;
    }
    return out;
  }, [items]);

  const [filter, setFilter] = useState<FilterId>(() => (items.some((i) => i.verdict === 'wrong') ? 'wrong' : 'all'));
  const [subject, setSubject] = useState<string>('all');
  const [fetchedExplanations, setFetchedExplanations] = useState<Record<string, string>>({});
  const [loadingExplanations, setLoadingExplanations] = useState<Record<string, boolean>>({});
  const [explanationErrors, setExplanationErrors] = useState<Record<string, string>>({});

  // Reset default filter synchronously when a new list of items arrives (e.g. after async load)
  const itemsSignature = useMemo(() => items.map((i) => i.questionId).join(','), [items]);
  const [prevSignature, setPrevSignature] = useState(itemsSignature);
  if (prevSignature !== itemsSignature) {
    setPrevSignature(itemsSignature);
    setFilter(items.some((i) => i.verdict === 'wrong') ? 'wrong' : 'all');
    setSubject('all');
  }

  const subjects = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      const name = item.subject || 'General Studies';
      map.set(name, (map.get(name) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  const indexedItems = useMemo(() => items.map((item, idx) => ({ item, number: idx + 1 })), [items]);

  const visibleItems = useMemo(() => {
    return indexedItems.filter(({ item }) => {
      if (filter !== 'all' && item.verdict !== filter) return false;
      if (subject !== 'all' && (item.subject || 'General Studies') !== subject) return false;
      return true;
    });
  }, [indexedItems, filter, subject]);

  const requestExplanation = async (item: ReviewItem) => {
    const qId = item.questionId;
    setLoadingExplanations((prev) => ({ ...prev, [qId]: true }));
    setExplanationErrors((prev) => {
      const next = { ...prev };
      delete next[qId];
      return next;
    });

    try {
      const answerText = item.correctOption ? item.options[item.correctOption] : undefined;
      const res = await fetchWithAuth('/api/explanation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId: qId,
          question: item.questionText || '',
          answer: answerText || item.correctOption || '',
        }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.message || errBody.error || `Request failed (${res.status})`);
      }
      const data = await res.json();
      const text = (data.explanation || data.conceptual_explanation || '').trim();
      if (!text) {
        throw new Error('No explanation was returned for this question.');
      }
      setFetchedExplanations((prev) => ({ ...prev, [qId]: text }));
    } catch (err: any) {
      setExplanationErrors((prev) => ({
        ...prev,
        [qId]: err?.message || 'Could not load explanation. Try again.',
      }));
    } finally {
      setLoadingExplanations((prev) => ({ ...prev, [qId]: false }));
    }
  };

  if (loading && items.length === 0) {
    return (
      <div className="space-y-4" role="status">
        <span className="sr-only">Loading question review</span>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-24" />
        </div>
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (error && items.length === 0) {
    return (
      <Notice tone="bad" icon={CircleAlert} role="alert">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{error}</span>
          {onRetry && (
            <Button size="sm" onClick={onRetry}>
              Try again
            </Button>
          )}
        </div>
      </Notice>
    );
  }

  if (items.length === 0) {
    return (
      <Panel className="p-6 text-center text-sm text-ink-2">
        {emptyMessage}
      </Panel>
    );
  }

  return (
    <div className="space-y-5">
      {/* Filter bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="group" aria-label="Filter questions by outcome" className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => {
            const count = counts[f.id];
            const active = filter === f.id;
            const disabled = f.id !== 'all' && count === 0;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                disabled={disabled}
                onClick={() => setFilter(f.id)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-ui font-medium transition-colors duration-150 ${
                  active
                    ? 'border-gold/60 bg-gold/10 text-gold'
                    : disabled
                      ? 'cursor-not-allowed border-line bg-well/40 text-ink-3 opacity-45'
                      : 'cursor-pointer border-line bg-well text-ink-2 hover:border-line-strong hover:text-ink'
                }`}
              >
                <span>{f.label}</span>
                <span className="tabular-nums text-xs opacity-80">{count}</span>
              </button>
            );
          })}
        </div>

        {subjects.length > 0 && (
          <div className="w-full sm:w-60">
            <label htmlFor="review-subject-filter" className="sr-only">
              Filter by subject
            </label>
            <select
              id="review-subject-filter"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className={fieldClass}
            >
              <option value="all">All subjects ({items.length})</option>
              {subjects.map(([name, count]) => (
                <option key={name} value={name}>
                  {name} ({count})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Question cards */}
      {visibleItems.length === 0 ? (
        <Panel className="p-6 text-center text-sm text-ink-2">
          No questions match this filter.{' '}
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setSubject('all');
            }}
            className="cursor-pointer font-medium text-gold hover:underline"
          >
            Show all {items.length}
          </button>
        </Panel>
      ) : (
        <ol className="space-y-4">
          {visibleItems.map(({ item, number }) => {
            const meta = verdictMeta(item.verdict);
            const VerdictIcon = meta.icon;
            const explanationText = item.explanation || fetchedExplanations[item.questionId] || null;
            const isLoadingExp = !!loadingExplanations[item.questionId];
            const expError = explanationErrors[item.questionId];

            const optionKeys = Object.keys(item.options || {}).sort((a, b) => {
              const ia = OPTION_ORDER.indexOf(a);
              const ib = OPTION_ORDER.indexOf(b);
              if (ia !== -1 && ib !== -1) return ia - ib;
              if (ia !== -1) return -1;
              if (ib !== -1) return 1;
              return a.localeCompare(b);
            });

            return (
              <li key={`${item.questionId}-${number}`}>
                <Panel className="p-5 md:p-6">
                  {/* Card header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold tabular-nums text-ink">Q{number}</span>
                      <span className="text-ink-3" aria-hidden="true">·</span>
                      <span className="text-ui text-ink-2">{item.subject || 'General Studies'}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1 text-xs tabular-nums text-ink-3">
                        <Clock className="size-3.5" aria-hidden="true" />
                        {formatSeconds(item.timeSpentSeconds)}
                      </span>
                      <Badge tone={meta.tone}>
                        <VerdictIcon className="size-3.5" aria-hidden="true" />
                        {meta.label}
                      </Badge>
                    </div>
                  </div>

                  {item.unavailable ? (
                    <div className="mt-4 space-y-2">
                      <Notice tone="neutral" icon={CircleAlert}>
                        This question is no longer available in the question bank.
                        {item.selectedOption ? ` Your recorded answer was option ${item.selectedOption}.` : ' You left this question blank.'}
                      </Notice>
                    </div>
                  ) : (
                    <>
                      {/* Question stem */}
                      <p className="mt-4 whitespace-pre-line font-serif text-base leading-relaxed text-ink">
                        {item.questionText}
                      </p>

                      {/* Options */}
                      {optionKeys.length > 0 && (
                        <ul className="mt-4 space-y-2">
                          {optionKeys.map((key) => {
                            const isCorrectOpt = item.correctOption === key;
                            const isSelectedOpt = item.selectedOption === key;
                            const isWrongSelection = isSelectedOpt && !isCorrectOpt;

                            let optionStyle = 'border-line bg-well/40 text-ink-2';
                            if (isCorrectOpt) {
                              optionStyle = 'border-good/45 bg-good/10 text-ink';
                            } else if (isWrongSelection) {
                              optionStyle = 'border-bad/45 bg-bad/10 text-ink';
                            }

                            return (
                              <li
                                key={key}
                                className={`flex flex-wrap items-start justify-between gap-2 rounded-md border px-3.5 py-2.5 text-sm leading-relaxed ${optionStyle}`}
                              >
                                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                  <span className="mt-0.5 font-semibold tabular-nums text-ink">{key}.</span>
                                  <span className="min-w-0 flex-1 whitespace-pre-line">{item.options[key]}</span>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  {isSelectedOpt && isCorrectOpt && (
                                    <Badge tone="good">
                                      <Check className="size-3" aria-hidden="true" />
                                      Your answer · Correct
                                    </Badge>
                                  )}
                                  {isSelectedOpt && !isCorrectOpt && (
                                    <Badge tone="bad">
                                      <X className="size-3" aria-hidden="true" />
                                      Your answer
                                    </Badge>
                                  )}
                                  {!isSelectedOpt && isCorrectOpt && (
                                    <Badge tone="good">
                                      <Check className="size-3" aria-hidden="true" />
                                      Correct answer
                                    </Badge>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      {/* Explanation */}
                      <div className="mt-4 border-t border-line pt-4">
                        {explanationText ? (
                          <div>
                            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink-3">
                              Explanation
                            </p>
                            <ConceptInsightRenderer content={explanationText} />
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="text-sm text-ink-3">No stored explanation for this question yet.</p>
                            <Button
                              size="sm"
                              icon={Sparkles}
                              loading={isLoadingExp}
                              onClick={() => requestExplanation(item)}
                            >
                              Get explanation
                            </Button>
                          </div>
                        )}
                        {expError && (
                          <p role="alert" className="mt-2 text-xs text-bad">
                            {expError}
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </Panel>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
