import './react.js';
import { useState } from './react.js';
import { ArrowLeft, ArrowUpRight, ChevronRight, History } from './lucide.js';
import { POLICY_FILES } from './data__policy-files.js';
import { formatStepDate, howManyCorrect, policyFileFor } from './lib__policy-files.js';
import { Button, Dialog } from './components__ui__index.js';

function Source({ source }) {
    return (React.createElement("a", { className: "story-source", href: source.url, target: "_blank", rel: "noopener noreferrer" },
        source.label,
        React.createElement(ArrowUpRight, { size: 13, "aria-hidden": "true" })));
}
/** The dated history of one policy. Reads the same inside a brief and in its own dialog. */
export function PolicyStory({ file, titled = true }) {
    const [answered, setAnswered] = useState(false);
    const { question } = file;
    return (React.createElement("div", { className: "story" },
        titled && React.createElement("h4", { className: "story-name" }, file.name),
        React.createElement("p", null, file.about),
        React.createElement("h4", null, "Who is in charge"),
        React.createElement("dl", { className: "story-facts" },
            file.inCharge.map((row) => React.createElement("div", { key: row.role },
                React.createElement("dt", null, row.role),
                React.createElement("dd", null, row.text))),
            React.createElement("div", null,
                React.createElement("dt", null, "Rests on"),
                React.createElement("dd", null, file.restsOn))),
        React.createElement("h4", null, "What happened, in order"),
        React.createElement("ol", { className: "story-steps" }, file.steps.map((step) => (React.createElement("li", { key: step.date + step.text },
            React.createElement("time", { dateTime: step.date }, formatStepDate(step.date)),
            React.createElement("div", null,
                React.createElement("span", null, step.text),
                React.createElement(Source, { source: step.source })))))),
        React.createElement("h4", null, "Not seen yet"),
        React.createElement("ul", { className: "story-list" }, file.notSeenYet.map((line) => React.createElement("li", { key: line }, line))),
        file.changed.map((change) => (React.createElement("div", { key: change.what },
            React.createElement("h4", null, change.conflict ? 'Where official figures differ' : 'What changed'),
            React.createElement("p", null, change.what),
            React.createElement("dl", { className: "story-facts" },
                React.createElement("div", null,
                    React.createElement("dt", null, change.conflict ? 'One figure' : 'Before'),
                    React.createElement("dd", null, change.before)),
                React.createElement("div", null,
                    React.createElement("dt", null, change.conflict ? 'Another' : 'Now'),
                    React.createElement("dd", null, change.after))),
            change.note && React.createElement("p", { className: "story-note" }, change.note),
            React.createElement("div", { className: "story-sources" }, change.sources.map((source) => React.createElement(Source, { key: source.url, source: source })))))),
        React.createElement("section", { className: "story-question", "aria-label": "Practice question" },
            React.createElement("h4", null, "Try one"),
            React.createElement("p", null,
                "With reference to ",
                question.about,
                ", consider the following statements:"),
            React.createElement("ol", null, question.statements.map((statement, index) => (React.createElement("li", { key: statement },
                statement,
                answered && React.createElement("span", { className: "story-reason" },
                    React.createElement("strong", null, question.truth[index] ? 'Correct.' : 'Not correct.'),
                    " ",
                    question.reasons[index]))))),
            React.createElement("p", null, "How many of the statements given above are correct?"),
            React.createElement("div", { "aria-live": "polite" }, answered && React.createElement("p", { className: "story-answer" },
                howManyCorrect(question.truth),
                ".")),
            React.createElement(Button, { size: "sm", onClick: () => setAnswered((shown) => !shown) }, answered ? 'Hide the answer' : 'Show the answer')),
        React.createElement("p", { className: "story-note" },
            "Sources last checked on ",
            formatStepDate(file.checkedOn),
            ". Later steps may be missing.")));
}
/** One line on a story card that opens the policy's history. Shows nothing when no file fits. */
export function PolicyStoryLink({ item }) {
    const [open, setOpen] = useState(false);
    const file = policyFileFor(item);
    if (!file)
        return null;
    return (React.createElement(React.Fragment, null,
        React.createElement(Button, { size: "sm", icon: History, "aria-haspopup": "dialog", onClick: () => setOpen(true) }, "The story so far"),
        React.createElement(Dialog, { isOpen: open, onClose: () => setOpen(false), title: file.name, description: "The story so far", size: "lg" },
            React.createElement(PolicyStory, { file: file, titled: false }))));
}
const latestStep = (file) => file.steps[file.steps.length - 1];
const BY_LATEST = [...POLICY_FILES].sort((a, b) => latestStep(b).date.localeCompare(latestStep(a).date));
/** Every policy history in one place, the most recently changed first. */
export function PolicyStoryIndex() {
    const [open, setOpen] = useState(false);
    const [file, setFile] = useState(null);
    const show = () => { setFile(null); setOpen(true); };
    return (React.createElement(React.Fragment, null,
        React.createElement(Button, { icon: History, "aria-haspopup": "dialog", onClick: show }, "Policy stories"),
        React.createElement(Dialog, { isOpen: open, onClose: () => setOpen(false), title: file ? file.name : 'Policy stories', description: file ? 'The story so far' : `The story so far on ${POLICY_FILES.length} policies: what happened, in order, with a source for each step.`, size: "lg", scrollKey: file?.id ?? 'all' }, file ? (React.createElement(React.Fragment, null,
            React.createElement(Button, { size: "sm", variant: "quiet", icon: ArrowLeft, className: "-ml-3 mb-3", onClick: () => setFile(null) }, "All policies"),
            React.createElement(PolicyStory, { file: file, titled: false }))) : (React.createElement("ul", { className: "story-index" }, BY_LATEST.map((entry) => (React.createElement("li", { key: entry.id },
            React.createElement("button", { type: "button", onClick: () => setFile(entry) },
                React.createElement("span", null,
                    React.createElement("strong", null, entry.name),
                    React.createElement("span", null,
                        formatStepDate(latestStep(entry).date),
                        ": ",
                        latestStep(entry).text)),
                React.createElement(ChevronRight, { size: 16, "aria-hidden": "true" }))))))))));
}
