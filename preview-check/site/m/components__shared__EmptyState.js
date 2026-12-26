import './react.js';
import React from './react.js';
import { Button } from './components__ui__index.js';
export function EmptyState({ icon: Icon, title, description, actionText, onAction, className = '' }) {
    return (React.createElement("div", { className: `flex flex-col items-center rounded-lg border border-dashed border-line-strong px-6 py-12 text-center ${className}` },
        Icon && React.createElement(Icon, { className: "mb-3 size-5 text-ink-3", strokeWidth: 1.75 }),
        React.createElement("h3", { className: "text-base font-semibold text-ink" }, title),
        description && React.createElement("p", { className: "mt-1 max-w-sm text-sm leading-relaxed text-ink-2" }, description),
        actionText && onAction && React.createElement(Button, { className: "mt-5", onClick: onAction }, actionText)));
}
export default EmptyState;
