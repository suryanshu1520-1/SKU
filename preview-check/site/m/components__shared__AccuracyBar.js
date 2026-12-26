import './react.js';
import React from './react.js';
export function AccuracyBar({ label, accuracy, correctCount, totalCount, className = '' }) {
    const value = Math.max(0, Math.min(100, Math.round(accuracy)));
    return (React.createElement("div", { className: className },
        React.createElement("div", { className: "flex items-baseline justify-between gap-3 text-sm" },
            React.createElement("span", { className: "min-w-0 truncate font-medium text-ink", title: label }, label),
            React.createElement("span", { className: "shrink-0 tabular-nums text-ink-2" },
                totalCount !== undefined && correctCount !== undefined && React.createElement("span", { className: "mr-2 text-xs text-ink-3" },
                    correctCount,
                    " of ",
                    totalCount),
                value,
                "%")),
        React.createElement("div", { className: "mt-2 h-1.5 overflow-hidden rounded-full bg-raised", "aria-hidden": "true" },
            React.createElement("div", { className: `h-full rounded-full ${value >= 70 ? 'bg-good' : value >= 40 ? 'bg-gold' : 'bg-bad'}`, style: { width: `${value}%` } }))));
}
/** Right, wrong and blank as parts of one test. */
export function OutcomeBar({ correct, incorrect, unattempted, compact, className = '' }) {
    const parts = [
        { label: 'right', count: correct, fill: 'bg-good' },
        { label: 'wrong', count: incorrect, fill: 'bg-bad' },
        { label: 'blank', count: unattempted, fill: 'bg-ink-3/40' },
    ];
    const summary = parts.map((p) => `${p.count} ${p.label}`).join(', ');
    return (React.createElement("div", { className: className },
        React.createElement("div", { role: "img", "aria-label": summary, title: compact ? summary : undefined, className: `flex gap-0.5 overflow-hidden rounded-full ${compact ? 'h-1.5' : 'h-2.5'}` }, parts.filter((p) => p.count > 0).map((p) => React.createElement("div", { key: p.label, className: p.fill, style: { flexGrow: p.count } }))),
        !compact && (React.createElement("dl", { className: "mt-4 flex flex-wrap gap-x-8 gap-y-2", "aria-hidden": "true" }, parts.map((p) => (React.createElement("div", { key: p.label, className: "flex items-center gap-2" },
            React.createElement("span", { className: `size-2 rounded-full ${p.fill}` }),
            React.createElement("dd", { className: "text-lg font-semibold leading-none tabular-nums text-ink" }, p.count),
            React.createElement("dt", { className: "text-sm text-ink-2" }, p.label))))))));
}
export default AccuracyBar;
