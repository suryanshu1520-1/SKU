import './react.js';
import { useState } from './react.js';
import { ArrowUpRight } from './lucide.js';
import { AnswerOption } from './components__arena__AnswerOption.js';
import { Button, Panel } from './components__ui__index.js';
// Text and key: CSE-2024-GS1-A-Q08 in tark_pyq_handoff/data/cse2024_gs1_seriesA_questions.csv.
// Checked against verified_pyqs_15yr.json, db_62bd80c9-9e61-4038-b3a1-98ca7972f7cb.
// Nothing here is scored or saved.
const COUNTRIES = ['Finland', 'Germany', 'Norway', 'Russia'];
const ANSWERS = ['Only one', 'Only two', 'Only three', 'All four'];
const CORRECT = 'B';
const SOURCE = 'https://upsc.gov.in/sites/default/files/QP-CSP-24-GENERAL-STUDIES-PAPER-I-180624.pdf#page=5';
export default function LandingTrial({ onNavigateArena }) {
    const [answer, setAnswer] = useState(null);
    const [struck, setStruck] = useState([]);
    const reset = () => {
        setAnswer(null);
        setStruck([]);
    };
    return (React.createElement(Panel, { className: "bg-canvas p-5 md:p-7" },
        React.createElement("a", { href: SOURCE, target: "_blank", rel: "noopener noreferrer", className: "tap inline-flex items-center gap-1 text-ui text-ink-3 hover:text-ink hover:underline" },
            "UPSC Prelims 2024, question 8 ",
            React.createElement(ArrowUpRight, { className: "size-3.5" })),
        React.createElement("div", { className: "mt-3 font-serif text-xl leading-relaxed text-ink" },
            React.createElement("p", { id: "trial-question" }, "Consider the following countries:"),
            React.createElement("ol", { className: "my-2 grid grid-cols-2 gap-x-6 pl-6" }, COUNTRIES.map((country) => React.createElement("li", { key: country, className: "list-decimal marker:text-ink-3" }, country))),
            React.createElement("p", null, "How many of the above countries have a border with the North Sea?")),
        React.createElement("div", { role: "radiogroup", "aria-labelledby": "trial-question", className: "mt-5 grid gap-2 sm:grid-cols-2" }, ANSWERS.map((label, index) => {
            const letter = 'ABCD'[index];
            return (React.createElement(AnswerOption, { key: letter, optionKey: letter, optionVal: label, isSelected: answer === letter, isQuestionLocked: answer !== null, isOptionCorrect: letter === CORRECT, isStruck: struck.includes(letter), onSelect: setAnswer, onToggleStrike: (key) => setStruck((previous) => (previous.includes(key) ? previous.filter((item) => item !== key) : [...previous, key])) }));
        })),
        React.createElement("div", { role: "status" }, answer && (React.createElement("div", { className: "page-enter mt-5 border-t border-line pt-5" },
            React.createElement("p", { className: `text-base font-semibold ${answer === CORRECT ? 'text-good' : 'text-bad'}` }, answer === CORRECT ? 'Right. Germany and Norway.' : 'Not this one. It is two: Germany and Norway.'),
            React.createElement("p", { className: "mt-1 text-sm leading-relaxed text-ink-2" }, "Finland is on the Baltic Sea. Russia has Baltic and Arctic coasts, but none on the North Sea."),
            React.createElement("div", { className: "mt-4 flex flex-wrap gap-2" },
                React.createElement(Button, { variant: "primary", onClick: onNavigateArena }, "Try more in the Test Arena"),
                React.createElement(Button, { variant: "quiet", onClick: reset }, "Start again")))))));
}
