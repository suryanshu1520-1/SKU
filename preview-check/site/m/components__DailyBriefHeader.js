import './react.js';
import { useEffect, useRef, useState } from './react.js';
import { ChevronDown, Landmark, Search, SlidersHorizontal, X } from './lucide.js';
import { PolicyStoryIndex } from './components__policy-story__PolicyStory.js';
import { hasPersonalMinistrySwapRisk } from './lib__vulnerabilityIndex.js';
import { Button, Field, IconButton, PageHeader, Panel, Tabs, fieldClass } from './components__ui__index.js';
const VIEW_NOTE = {
    latest: 'Government decisions and policy news, cut down to what UPSC and State PSC papers ask about.',
    track: 'Stories that touch your optional subject and the papers you chose to focus on.',
    edition: 'Ten stories picked for the day. Read them, tick them off, and you are done.',
    international: 'Treaties, summits and foreign policy, with India’s part in each.',
    prs: 'Bills, Acts and committee reports from PRS Legislative Research, explained in depth.',
    saved: 'Briefs you kept to read again.',
};
export default function DailyBriefHeader({ view, showTrack, metrics, onView, onInspectGrounding, onOpenPib, onLaunchPractice, onLaunchConveyor }) {
    const [toolsOpen, setToolsOpen] = useState(false);
    const hasAgencyHistory = !metrics.isColdStart && (metrics.ministryEvidenceCount || 0) >= 3;
    const stats = [
        {
            label: 'A 50:50 guess is worth',
            value: `${metrics.fiftyFiftyEV >= 0 ? '+' : ''}${metrics.fiftyFiftyEV} marks`,
            note: 'On average, each time you guess between two options',
        },
        {
            label: 'Caught by words like “only” and “all”',
            value: `${metrics.qualifierVulnerabilityRate}%`,
            note: 'Of questions that turn on one of these words',
        },
        {
            label: 'Mixing up ministries and agencies',
            value: !hasAgencyHistory ? 'Too early to say' : hasPersonalMinistrySwapRisk(metrics) ? 'Worth revising' : 'Looking fine',
            note: hasAgencyHistory ? `From ${metrics.ministryEvidenceCount} of your answers` : 'Needs a few more answers from you',
        },
    ];
    return (React.createElement(React.Fragment, null,
        React.createElement(PageHeader, { className: "mb-4 md:mb-5", actionsBelow: true, title: "Daily Brief", description: VIEW_NOTE[view], meta: (React.createElement(React.Fragment, null,
                "From PIB, The Hindu, RBI and PRS.",
                ' ',
                React.createElement("button", { type: "button", onClick: onInspectGrounding, "data-tour": "grounding-info", className: "tap text-cyan hover:underline cursor-pointer" }, "How we check the facts"))), actions: (React.createElement(React.Fragment, null,
                React.createElement(PolicyStoryIndex, null),
                React.createElement(Button, { icon: Landmark, onClick: onOpenPib }, "PIB digest"),
                React.createElement(Button, { "aria-expanded": toolsOpen, "aria-controls": "daily-brief-tools", onClick: () => setToolsOpen(!toolsOpen) },
                    "Practice",
                    React.createElement(ChevronDown, { className: `size-4 transition-transform duration-150 ${toolsOpen ? 'rotate-180' : ''}` })))) }),
        toolsOpen && (React.createElement(Panel, { id: "daily-brief-tools", className: "mb-6 p-5 md:p-6" },
            React.createElement("h2", { className: "text-base font-semibold text-ink" }, "Where current affairs questions cost marks"),
            React.createElement("p", { className: "mt-0.5 text-sm text-ink-3" }, metrics.isColdStart ? 'Averages from past UPSC papers. They become yours once you have answered some questions.' : 'Worked out from your own answers.'),
            React.createElement("dl", { className: "mt-5 grid gap-5 md:grid-cols-3 md:gap-8" }, stats.map((stat) => (React.createElement("div", { key: stat.label },
                React.createElement("dt", { className: "text-ui text-ink-2" }, stat.label),
                React.createElement("dd", { className: "mt-1 text-xl font-semibold tabular-nums text-ink" }, stat.value),
                React.createElement("dd", { className: "mt-0.5 text-xs text-ink-3" }, stat.note))))),
            (onLaunchPractice || onLaunchConveyor) && (React.createElement("div", { className: "mt-6 flex flex-wrap gap-2" },
                onLaunchPractice && React.createElement(Button, { variant: "primary", onClick: onLaunchPractice }, "Practise current affairs"),
                onLaunchConveyor && React.createElement(Button, { onClick: onLaunchConveyor }, "Eight-minute trap drill"))))),
        React.createElement(Tabs, { label: "Daily Brief views", className: "mb-6", value: view, onChange: onView, items: [
                { id: 'latest', label: 'Latest' },
                ...(showTrack ? [{ id: 'track', label: 'For you' }] : []),
                { id: 'edition', label: "Today's edition" },
                { id: 'international', label: 'International' },
                { id: 'prs', label: 'Bills and Acts' },
                { id: 'saved', label: 'Saved' },
            ] })));
}
const TIME_LABEL = { ALL: 'Any time', TODAY: 'Today', WEEK: 'Past 7 days', MONTH: 'Past 30 days', CUSTOM: 'Between two dates' };
const TRUST_LABEL = { ALL: 'All briefs', HIGH_GROUNDING: 'At least 90% checked', CONTESTED: 'Sources disagree' };
const SOURCE_LABEL = { PIB: 'PIB', PRS: 'PRS Legislative Research', RBI: 'RBI', 'THE HINDU': 'The Hindu' };
export function DailyBriefFilters(props) {
    const { topic, source, fixedSource, ministry, time, trust, search, open, topics } = props;
    const toggleRef = useRef(null);
    const wasOpen = useRef(open);
    useEffect(() => {
        if (wasOpen.current && !open)
            toggleRef.current?.focus();
        wasOpen.current = open;
    }, [open]);
    const sourceOptions = Array.from(new Set(['PIB', 'THE HINDU', 'RBI', ...props.sources.filter((value) => value !== 'PRS'), ...(source !== 'ALL' ? [source] : [])]));
    const ministryOptions = Array.from(new Set([...props.ministries, ...(ministry !== 'ALL' ? [ministry] : [])])).sort();
    const active = [
        ...(topic !== 'ALL' ? [{ label: topics.find((option) => option.id === topic)?.label || topic, clear: () => props.onTopic('ALL') }] : []),
        ...(!fixedSource && source !== 'ALL' ? [{ label: SOURCE_LABEL[source] || source, clear: () => props.onSource('ALL') }] : []),
        ...(ministry !== 'ALL' ? [{ label: ministry, clear: () => props.onMinistry('ALL') }] : []),
        ...(time !== 'ALL' ? [{ label: time === 'CUSTOM' ? `${props.startDate || 'Any date'} to ${props.endDate || 'today'}` : TIME_LABEL[time], clear: () => props.onTime('ALL') }] : []),
        ...(trust !== 'ALL' ? [{ label: TRUST_LABEL[trust], clear: () => props.onTrust('ALL') }] : []),
    ];
    return (React.createElement("div", { className: "mb-6" },
        React.createElement("div", { className: "flex items-center gap-2" },
            React.createElement("div", { className: "relative min-w-0 flex-1 md:max-w-sm" },
                React.createElement(Search, { className: "pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" }),
                React.createElement("input", { type: "search", "aria-label": "Search briefs", placeholder: "Search briefs", value: search, onChange: (event) => props.onSearch(event.target.value), className: `${fieldClass} px-9 [&::-webkit-search-cancel-button]:hidden` }),
                search && React.createElement(IconButton, { label: "Clear search", icon: X, onClick: () => props.onSearch(''), className: "absolute right-0.5 top-0.5" })),
            React.createElement(Button, { ref: toggleRef, icon: SlidersHorizontal, "aria-expanded": open, "aria-controls": "daily-brief-filters", onClick: props.onToggle },
                "Filters",
                active.length > 0 && React.createElement("span", { className: "tabular-nums text-gold" }, active.length))),
        open && (React.createElement(Panel, { id: "daily-brief-filters", role: "region", "aria-label": "Filter briefs", className: "mt-3 p-5", onKeyDown: (event) => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    props.onToggle();
                }
            } },
            React.createElement("div", { className: "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" },
                React.createElement(Field, { label: "Topic" }, (id) => React.createElement("select", { id: id, value: topic, onChange: (event) => props.onTopic(event.target.value), className: fieldClass }, topics.map((option) => React.createElement("option", { key: option.id, value: option.id }, option.label)))),
                !fixedSource && React.createElement(Field, { label: "Source" }, (id) => React.createElement("select", { id: id, value: source, onChange: (event) => props.onSource(event.target.value), className: fieldClass },
                    React.createElement("option", { value: "ALL" }, "All sources"),
                    sourceOptions.map((value) => React.createElement("option", { key: value, value: value }, SOURCE_LABEL[value] || value)))),
                React.createElement(Field, { label: "Ministry or department" }, (id) => React.createElement("select", { id: id, value: ministry, onChange: (event) => props.onMinistry(event.target.value), className: fieldClass },
                    React.createElement("option", { value: "ALL" }, "All ministries"),
                    ministryOptions.map((value) => React.createElement("option", { key: value, value: value },
                        value,
                        props.ministryCounts[value] ? ` (${props.ministryCounts[value]})` : '')))),
                React.createElement(Field, { label: "Published" }, (id) => React.createElement("select", { id: id, value: time, onChange: (event) => props.onTime(event.target.value), className: fieldClass }, Object.entries(TIME_LABEL).map(([value, label]) => React.createElement("option", { key: value, value: value }, label)))),
                time === 'CUSTOM' && React.createElement(React.Fragment, null,
                    React.createElement(Field, { label: "From" }, (id) => React.createElement("input", { id: id, type: "date", value: props.startDate, max: props.endDate || undefined, onChange: (event) => props.onStartDate(event.target.value), className: fieldClass })),
                    React.createElement(Field, { label: "To" }, (id) => React.createElement("input", { id: id, type: "date", value: props.endDate, min: props.startDate || undefined, onChange: (event) => props.onEndDate(event.target.value), className: fieldClass }))),
                React.createElement(Field, { label: "Fact check" }, (id) => React.createElement("select", { id: id, value: trust, onChange: (event) => props.onTrust(event.target.value), className: fieldClass }, Object.entries(TRUST_LABEL).map(([value, label]) => React.createElement("option", { key: value, value: value }, label))))),
            React.createElement("div", { className: "mt-5 flex flex-wrap items-center justify-between gap-3" },
                React.createElement("span", { role: "status", className: "text-ui tabular-nums text-ink-3" }, props.loading ? 'Looking…' : props.resultCount === 1 ? '1 brief matches' : `${props.resultCount} briefs match`),
                React.createElement("div", { className: "flex gap-2" },
                    React.createElement(Button, { variant: "quiet", onClick: props.onReset }, "Clear all"),
                    React.createElement(Button, { variant: "primary", onClick: props.onToggle }, "Done"))))),
        !open && active.length > 0 && (React.createElement("div", { className: "mt-3 flex flex-wrap items-center gap-2", "aria-label": "Active filters" },
            active.map((filter) => (React.createElement(Button, { key: filter.label, size: "sm", iconRight: X, "aria-label": `Remove filter: ${filter.label}`, onClick: filter.clear }, filter.label))),
            React.createElement(Button, { size: "sm", variant: "quiet", onClick: props.onReset }, "Clear all")))));
}
