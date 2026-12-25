import React from 'react';
import type { Question } from '../../types';

interface QuestionNavigatorProps {
  questions: Question[];
  currentQuestionIndex: number;
  userAnswers: Record<string, string>;
  lockedMap: Record<string, boolean>;
  timeouts: Record<string, boolean>;
  revealedAnswers: Record<string, string>;
  markedForReviewMap: Record<string, boolean>;
  onSelectIndex: (index: number) => void;
}

type Status = 'open' | 'answered' | 'right' | 'wrong' | 'missed';

const CELL: Record<Status, string> = {
  open: 'border-line text-ink-2 hover:border-gold/50',
  answered: 'border-gold/50 bg-gold/15 text-gold',
  right: 'border-good/40 bg-good/10 text-good',
  wrong: 'border-bad/40 bg-bad/10 text-bad',
  missed: 'border-line bg-raised/60 text-ink-3',
};
const WORDS: Record<Status, string> = { open: 'not answered', answered: 'answered', right: 'right', wrong: 'wrong', missed: 'out of time' };

export function QuestionNavigator({
  questions, currentQuestionIndex, userAnswers, lockedMap, timeouts, revealedAnswers, markedForReviewMap, onSelectIndex,
}: QuestionNavigatorProps) {
  const statusOf = (id: string): Status => {
    const answer = userAnswers[id];
    if (answer === undefined) return timeouts[id] ? 'missed' : 'open';
    const correct = revealedAnswers[id]?.trim();
    if (!lockedMap[id] || !correct) return 'answered';
    return answer === correct ? 'right' : 'wrong';
  };
  const statuses = questions.map((q) => statusOf(q.id));
  const count = (status: Status) => statuses.filter((s) => s === status).length;
  const flagged = questions.filter((q) => markedForReviewMap[q.id]).length;
  const summary = [
    [count('right'), 'right'],
    [count('wrong'), 'wrong'],
    [count('answered'), 'being marked'],
    [count('missed'), 'out of time'],
    [count('open'), 'to go'],
    [flagged, 'marked for review'],
  ].filter(([n]) => n) as Array<[number, string]>;

  return (
    <div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1.5 lg:grid-cols-5">
        {questions.map((q, index) => {
          const current = index === currentQuestionIndex;
          const marked = !!markedForReviewMap[q.id];
          return (
            <button
              key={q.id || index}
              type="button"
              onClick={() => onSelectIndex(index)}
              aria-current={current ? 'step' : undefined}
              aria-label={`Question ${index + 1}, ${WORDS[statuses[index]]}${marked ? ', marked for review' : ''}`}
              className={`relative grid h-10 place-items-center rounded-md border text-ui font-medium tabular-nums transition-colors duration-150 cursor-pointer ${CELL[statuses[index]]} ${
                current ? 'outline-2 outline-offset-1 outline-ink' : ''
              }`}
            >
              {index + 1}
              {marked && <span className="absolute right-1 top-1 size-1.5 rounded-full bg-warn" />}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-ui leading-relaxed text-ink-3">
        {summary.map(([n, word]) => `${n} ${word}`).join(', ')}
      </p>
    </div>
  );
}
