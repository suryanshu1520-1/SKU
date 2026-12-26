import './react.js';
import React from './react.js';
import Markdown from './markdown.js';
import remarkGfm from './nothing.js';
import rehypeSanitize from './nothing.js';
import { Check, Strikethrough, Undo2, X } from './lucide.js';
import { IconButton } from './components__ui__index.js';
const inline = { p: ({ node, ...props }) => React.createElement("span", { ...props }) };
/** Some papers store the letter in the text as well, as in "(a) Mercury". The row already shows it. */
const withoutKey = (key, text) => String(text ?? '').replace(new RegExp(`^\\s*\\(?${key}[).]\\s+`, 'i'), '');
export const AnswerOption = ({ optionKey, optionVal, isSelected, isQuestionLocked, isOptionCorrect, isStruck, onSelect, onToggleStrike, }) => {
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
    return (React.createElement("div", { className: `flex items-stretch rounded-md border transition-colors duration-150 ${row}`, onContextMenu: (event) => {
            if (isQuestionLocked)
                return;
            event.preventDefault();
            onToggleStrike(optionKey);
        } },
        React.createElement("button", { type: "button", role: "radio", "aria-checked": isSelected, "aria-disabled": isQuestionLocked || undefined, onClick: () => !isQuestionLocked && onSelect(optionKey), className: `flex min-w-0 flex-1 items-start gap-3.5 rounded-md px-4 py-3.5 text-left ${isQuestionLocked ? 'cursor-default' : 'cursor-pointer'}` },
            React.createElement("span", { className: `grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold ${key}` }, right ? React.createElement(Check, { className: "size-3.5" }) : wrong ? React.createElement(X, { className: "size-3.5" }) : optionKey),
            React.createElement("span", { className: `min-w-0 flex-1 text-base leading-6 ${isStruck && !isSelected ? 'text-ink-3 line-through' : isQuestionLocked && !right && !isSelected ? 'text-ink-2' : 'text-ink'}` },
                React.createElement(Markdown, { remarkPlugins: [remarkGfm], rehypePlugins: [rehypeSanitize], components: inline }, withoutKey(optionKey, optionVal)),
                right && React.createElement("span", { className: "sr-only" }, " (right answer)"),
                wrong && React.createElement("span", { className: "sr-only" }, " (your answer, wrong)"),
                isStruck && React.createElement("span", { className: "sr-only" }, " (ruled out)"))),
        !isQuestionLocked && (React.createElement(IconButton, { label: isStruck ? `Bring back option ${optionKey}` : `Rule out option ${optionKey}`, icon: isStruck ? Undo2 : Strikethrough, onClick: () => onToggleStrike(optionKey), className: "m-2 self-start" }))));
};
