import React from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { Check, Strikethrough, Undo2, X } from 'lucide-react';
import { IconButton } from '../ui';

interface AnswerOptionProps {
  optionKey: string;
  optionVal: string;
  isSelected: boolean;
  isQuestionLocked: boolean;
  /** Undefined until the marking comes back. */
  isOptionCorrect?: boolean;
  isStruck?: boolean;
  onSelect: (key: string) => void;
  onToggleStrike: (key: string) => void;
}

const inline = { p: ({ node, ...props }: any) => <span {...props} /> };

/** Some papers store the letter in the text as well, as in "(a) Mercury". The row already shows it. */
const withoutKey = (key: string, text: unknown) =>
  String(text ?? '').replace(new RegExp(`^\\s*\\(?${key}[).]\\s+`, 'i'), '');

export const AnswerOption: React.FC<AnswerOptionProps> = ({
  optionKey, optionVal, isSelected, isQuestionLocked, isOptionCorrect, isStruck, onSelect, onToggleStrike,
}) => {
  const right = isQuestionLocked && isOptionCorrect === true;
  const wrong = isQuestionLocked && isSelected && isOptionCorrect === false;
  const row = right
    ? 'border-good/50 bg-good/10'
    : wrong
      ? 'border-bad/50 bg-bad/10'
      : isSelected
        ? 'border-gold bg-gold/10'
        : isQuestionLocked
          ? 'border-line'
          : 'border-line-strong hover:border-gold/50 hover:bg-raised/40';
  const key = right
    ? 'border-good text-good'
    : wrong
      ? 'border-bad text-bad'
      : isSelected
        ? 'border-gold bg-gold text-on-gold'
        : 'border-line-strong text-ink-2';

  return (
    <div
      className={`flex items-stretch rounded-md border transition-colors duration-150 ${row}`}
      onContextMenu={(event) => {
        if (isQuestionLocked) return;
        event.preventDefault();
        onToggleStrike(optionKey);
      }}
    >
      <button
        type="button"
        role="radio"
        aria-checked={isSelected}
        aria-disabled={isQuestionLocked || undefined}
        onClick={() => !isQuestionLocked && onSelect(optionKey)}
        className={`flex min-w-0 flex-1 items-start gap-3.5 rounded-md px-4 py-3.5 text-left ${isQuestionLocked ? 'cursor-default' : 'cursor-pointer'}`}
      >
        <span className={`grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold ${key}`}>
          {right ? <Check className="size-3.5" /> : wrong ? <X className="size-3.5" /> : optionKey}
        </span>
        <span className={`min-w-0 flex-1 text-base leading-6 ${isStruck && !isSelected ? 'text-ink-3 line-through' : isQuestionLocked && !right && !isSelected ? 'text-ink-2' : 'text-ink'}`}>
          <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]} components={inline}>
            {withoutKey(optionKey, optionVal)}
          </Markdown>
          {right && <span className="sr-only"> (right answer)</span>}
          {wrong && <span className="sr-only"> (your answer, wrong)</span>}
          {isStruck && <span className="sr-only"> (ruled out)</span>}
        </span>
      </button>
      {!isQuestionLocked && (
        <IconButton
          label={isStruck ? `Bring back option ${optionKey}` : `Rule out option ${optionKey}`}
          icon={isStruck ? Undo2 : Strikethrough}
          onClick={() => onToggleStrike(optionKey)}
          className="m-2 self-start"
        />
      )}
    </div>
  );
};
