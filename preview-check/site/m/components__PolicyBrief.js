import './react.js';
import { useEffect, useRef, useState } from './react.js';
import { createPortal } from './react-dom.js';
import { motion, useReducedMotion } from './motion.js';
import { ArrowUpRight, Bookmark, ChevronDown, ExternalLink, Link2, ShieldCheck, X } from './lucide.js';
import { PolicyStory } from './components__policy-story__PolicyStory.js';
import { policyFileFor } from './lib__policy-files.js';
import { EXAMINER_OPERATORS } from './types.js';
import { resolveArticleExamInsights } from './lib__article-exam-insights.js';
import { articleIssuerLabel, classifyArticle } from './lib__article-classification.js';
import { ContestedCard, SourceAnchor } from './components__TrustUI.js';
import { TheHinduLogo, PibLogo } from './components__SourceLogos.js';
import { getCanonicalArticleUrl } from './lib__seo.js';
import { getArticleNodalSwapRisk, getStoredVulnerabilityIndex } from './lib__vulnerabilityIndex.js';

const allSections = [
    { id: 'revision', label: 'Exam notes' },
    { id: 'story', label: 'Story so far' },
    { id: 'analysis', label: 'Mains analysis' },
    { id: 'connections', label: 'Connections' },
    { id: 'evidence', label: 'Evidence' },
];
function NoteSection({ id, title, children }) {
    return (React.createElement("section", { id: `brief-${id}`, className: "brief-section", "aria-labelledby": `brief-${id}-heading` },
        React.createElement("h3", { id: `brief-${id}-heading`, tabIndex: -1 }, title),
        children));
}
function Note({ title, children }) {
    return React.createElement("div", { className: "brief-note" },
        React.createElement("h4", null, title),
        children);
}
export default function PolicyBrief({ item, syllabusTags, saved, saving, onClose, onSave, onShare, onPractice, onLaunchConveyor, onInspectGrounding }) {
    const summary = item.summary;
    const classification = classifyArticle(item);
    const reducedMotion = useReducedMotion();
    const dialogRef = useRef(null);
    const readerRef = useRef(null);
    const navRef = useRef(null);
    const closeRef = useRef(null);
    const closeCallback = useRef(onClose);
    closeCallback.current = onClose;
    const [activeSection, setActiveSection] = useState('revision');
    const canonicalUrl = getCanonicalArticleUrl(item);
    const examInsights = resolveArticleExamInsights(item);
    const historicalTwin = item.historical_twin;
    const nodalRisk = getArticleNodalSwapRisk(item, getStoredVulnerabilityIndex());
    const policyFile = policyFileFor(item);
    const sections = allSections.filter(section => section.id !== 'story' || policyFile);
    const syllabusPapers = Array.from(new Set(syllabusTags.map(tag => tag.paper)));
    const singleSyllabusTopic = syllabusTags.length === 1 ? `${syllabusTags[0].paper}, ${syllabusTags[0].topic}` : '';
    const syllabusOverview = singleSyllabusTopic && singleSyllabusTopic.length <= 48
        ? singleSyllabusTopic
        : `${syllabusTags.length} ${syllabusTags.length === 1 ? 'topic' : 'topics'} in ${syllabusPapers.join(', ')}`;
    const articleDate = item.created_at ? new Date(item.created_at) : null;
    const validDate = articleDate && Number.isFinite(articleDate.getTime()) ? articleDate : null;
    const targets = [
        { label: 'Key figure', value: summary?.revision_targets?.data_metric },
        { label: 'Ministry or agency', value: summary?.revision_targets?.nodal_body },
        { label: 'Law or rule', value: summary?.revision_targets?.statutory_legal },
    ].filter(target => target.value);
    useEffect(() => {
        const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        closeRef.current?.focus({ preventScroll: true });
        const handleKey = (event) => {
            const dialog = dialogRef.current;
            // Source popovers and the grounding explainer have their own focus scope.
            if (!dialog || !dialog.contains(document.activeElement))
                return;
            if (event.key === 'Escape') {
                event.preventDefault();
                closeCallback.current();
            }
            if (event.key !== 'Tab')
                return;
            const focusable = Array.from(dialog.querySelectorAll('a[href], button:not([disabled]), summary, [tabindex="0"]')).filter(element => element.getClientRects().length > 0);
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last?.focus();
            }
            else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first?.focus();
            }
        };
        document.addEventListener('keydown', handleKey);
        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener('keydown', handleKey);
            if (previousFocus?.isConnected)
                previousFocus.focus({ preventScroll: true });
        };
    }, []);
    // With five sections the row is wider than a phone, so keep the current one in sight.
    useEffect(() => {
        const nav = navRef.current;
        const current = nav?.querySelector('[aria-current]');
        if (!nav || !current || nav.scrollWidth <= nav.clientWidth)
            return;
        nav.scrollTo({ left: current.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2, behavior: reducedMotion ? 'instant' : 'smooth' });
    }, [activeSection, reducedMotion]);
    const updateActiveSection = () => {
        const reader = readerRef.current;
        if (!reader)
            return;
        const threshold = reader.getBoundingClientRect().top + (navRef.current?.offsetHeight || 0) + 48;
        let current = 'revision';
        for (const section of sections) {
            const element = reader.querySelector(`#brief-${section.id}`);
            if (element && element.getBoundingClientRect().top <= threshold)
                current = section.id;
        }
        if (reader.scrollTop + reader.clientHeight >= reader.scrollHeight - 2)
            current = 'evidence';
        setActiveSection(current);
    };
    const jumpTo = (id) => {
        const reader = readerRef.current;
        const section = reader?.querySelector(`#brief-${id}`);
        if (!reader || !section)
            return;
        const top = section.getBoundingClientRect().top - reader.getBoundingClientRect().top
            + reader.scrollTop - (navRef.current?.offsetHeight || 0) - 24;
        section.querySelector('h3')?.focus({ preventScroll: true });
        reader.scrollTo({ top, behavior: reducedMotion ? 'instant' : 'smooth' });
        setActiveSection(id);
    };
    return createPortal(React.createElement(motion.div, { className: "brief-backdrop", initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, onClick: event => { if (event.target === event.currentTarget)
            onClose(); } },
        React.createElement(motion.div, { ref: dialogRef, role: "dialog", "aria-modal": "true", "aria-labelledby": "brief-title", className: "policy-brief", initial: reducedMotion ? { opacity: 0 } : { x: '100%' }, animate: { x: 0, opacity: 1 }, exit: reducedMotion ? { opacity: 0 } : { x: '100%' }, transition: { type: 'spring', stiffness: 320, damping: 36 } },
            React.createElement("div", { className: "brief-toolbar" },
                React.createElement("span", { className: "brief-toolbar-title" }, "Brief"),
                React.createElement("div", { className: "brief-toolbar-actions" },
                    React.createElement("button", { type: "button", className: "brief-action", onClick: onShare },
                        React.createElement(Link2, { size: 16, "aria-hidden": "true" }),
                        React.createElement("span", null, "Copy link")),
                    React.createElement("button", { ref: closeRef, type: "button", className: "brief-icon-action", onClick: onClose, "aria-label": "Close brief" },
                        React.createElement(X, { size: 20, "aria-hidden": "true" })))),
            React.createElement("div", { ref: readerRef, className: "brief-reader", onScroll: updateActiveSection },
                React.createElement("header", { className: "brief-header" },
                    React.createElement("div", { className: "brief-byline" },
                        item.source?.toUpperCase().includes('HINDU') ? (React.createElement("span", { title: "The Hindu" },
                            React.createElement(TheHinduLogo, { height: 15, color: "var(--text-primary)" }))) : item.source?.toUpperCase().includes('PIB') ? (React.createElement("span", { className: "brief-source" },
                            React.createElement(PibLogo, { size: 18 }),
                            " PIB")) : React.createElement("span", { className: "brief-source" }, item.source),
                        validDate && React.createElement("time", { dateTime: validDate.toISOString() }, validDate.toLocaleDateString('en-GB', {
                            day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
                        }))),
                    React.createElement("h2", { id: "brief-title" }, item.headline),
                    articleIssuerLabel(item) && React.createElement("p", { className: "brief-ministry" }, articleIssuerLabel(item)),
                    React.createElement("div", { className: "brief-study-meta" },
                        (summary?.prelims_relevance || summary?.mains_relevance) && React.createElement("dl", { className: "brief-relevance", "aria-label": "Exam relevance" },
                            summary.prelims_relevance && React.createElement("div", null,
                                React.createElement("dt", null, "Prelims"),
                                React.createElement("dd", null, summary.prelims_relevance.toLowerCase())),
                            summary.mains_relevance && React.createElement("div", null,
                                React.createElement("dt", null, "Mains"),
                                React.createElement("dd", null, summary.mains_relevance.toLowerCase()))),
                        React.createElement("button", { type: "button", className: "brief-evidence-access", onClick: onInspectGrounding },
                            React.createElement(ShieldCheck, { size: 15, strokeWidth: 1.6, "aria-hidden": "true" }),
                            React.createElement("span", null, "How this was checked"),
                            React.createElement(ArrowUpRight, { size: 14, strokeWidth: 1.6, "aria-hidden": "true" }))),
                    syllabusTags.length > 0 && (React.createElement("details", { className: "brief-disclosure brief-syllabus" },
                        React.createElement("summary", null,
                            React.createElement("span", { className: "brief-disclosure-label" }, "Syllabus"),
                            React.createElement("span", { className: "brief-disclosure-preview" }, syllabusOverview),
                            React.createElement(ChevronDown, { size: 16, strokeWidth: 1.6, "aria-hidden": "true" })),
                        React.createElement("div", { className: "brief-syllabus-full" },
                            React.createElement("ul", null, syllabusTags.map((tag, index) => React.createElement("li", { key: index }, tag.full)))))),
                    React.createElement("details", { className: "brief-disclosure brief-study-connections" },
                        React.createElement("summary", null,
                            React.createElement("span", { className: "brief-disclosure-label" }, "Study notes"),
                            React.createElement("span", { className: "brief-disclosure-preview" }, examInsights.status === 'ready'
                                ? 'What to remember'
                                : item.primary_operator
                                    ? 'Exam focus'
                                    : 'Nothing yet'),
                            React.createElement(ChevronDown, { size: 16, strokeWidth: 1.6, "aria-hidden": "true" })),
                        React.createElement("dl", { className: "brief-connection-list" }, examInsights.status === 'ready' && examInsights.facts.length > 0 ? (React.createElement("div", null,
                            React.createElement("dt", null, "What to remember"),
                            React.createElement("dd", null,
                                React.createElement("ul", { className: "brief-insights-list" }, examInsights.facts.map((fact) => (React.createElement("li", { key: fact.id },
                                    fact.label && React.createElement("strong", null,
                                        fact.label,
                                        ": "),
                                    React.createElement("span", null, fact.statement))))),
                                examInsights.distinction && (React.createElement("p", { className: "brief-distinction-note" },
                                    React.createElement("strong", null, "Read carefully:"),
                                    " ",
                                    examInsights.distinction.statement))))) : item.primary_operator ? (React.createElement("div", null,
                            React.createElement("dt", null, "Exam focus"),
                            React.createElement("dd", null,
                                React.createElement("strong", null, EXAMINER_OPERATORS[item.primary_operator]?.shortLabel || item.primary_operator),
                                React.createElement("p", null, EXAMINER_OPERATORS[item.primary_operator]?.description)))) : null))),
                React.createElement("nav", { ref: navRef, className: "brief-navigation", "aria-label": "Jump to brief section" }, sections.map(section => React.createElement("button", { key: section.id, type: "button", "aria-current": activeSection === section.id ? 'location' : undefined, onClick: () => jumpTo(section.id) }, section.label))),
                React.createElement("article", { className: "brief-content" },
                    React.createElement(NoteSection, { id: "revision", title: "Exam notes" },
                        React.createElement(Note, { title: "What happened" }, summary?.bullets?.length ? (React.createElement("ul", { className: "brief-takeaways" }, summary.bullets.map((bullet, index) => React.createElement("li", { key: index }, bullet)))) : React.createElement("p", { className: "brief-secondary" }, "There is no summary for this one yet. The original is linked at the end.")),
                        targets.length > 0 && React.createElement(Note, { title: "Facts to remember" },
                            React.createElement("dl", { className: "brief-facts" }, targets.map(target => React.createElement("div", { key: target.label },
                                React.createElement("dt", null, target.label),
                                React.createElement("dd", null,
                                    target.value,
                                    target.label === 'Ministry or agency' && nodalRisk && target.value?.trim().toLowerCase() === nodalRisk.agency.trim().toLowerCase() && React.createElement("span", { className: "brief-agency-check" },
                                        React.createElement("strong", null, "You mix these up"),
                                        "Across ",
                                        nodalRisk.attemptedCount,
                                        " questions about who does what, you are at ",
                                        nodalRisk.netMarks.toFixed(2),
                                        " marks.",
                                        React.createElement("button", { type: "button", className: "brief-fact-source", onClick: () => jumpTo('evidence') },
                                            "See the source ",
                                            React.createElement(ArrowUpRight, { size: 14, "aria-hidden": "true" })))))))),
                        summary?.prelims && React.createElement(Note, { title: "For Prelims" },
                            React.createElement("p", null, summary.prelims)),
                        (summary?.prelims_trap_radar || historicalTwin) && React.createElement("aside", { className: "brief-pitfall", "aria-labelledby": "brief-pitfall-title" },
                            React.createElement("h4", { id: "brief-pitfall-title" }, "Where the examiner could catch you"),
                            summary?.prelims_trap_radar && React.createElement("p", null, summary.prelims_trap_radar),
                            historicalTwin && React.createElement("div", { className: "brief-historical-example" },
                                React.createElement("h5", null,
                                    "Asked like this in ",
                                    historicalTwin.year),
                                React.createElement("blockquote", null, historicalTwin.stem),
                                historicalTwin.statutory_anchor && React.createElement("p", { className: "brief-historical-anchor" },
                                    React.createElement("strong", null, "Based on:"),
                                    " ",
                                    historicalTwin.statutory_anchor)))),
                    policyFile && React.createElement(NoteSection, { id: "story", title: "The story so far" },
                        React.createElement(PolicyStory, { file: policyFile })),
                    React.createElement(NoteSection, { id: "analysis", title: "Mains analysis" },
                        summary?.mains_analysis ? React.createElement(React.Fragment, null,
                            summary.mains_analysis.context && React.createElement(Note, { title: "Background" },
                                React.createElement("p", null, summary.mains_analysis.context)),
                            summary.mains_analysis.core_implications && React.createElement(Note, { title: "What it changes" },
                                React.createElement("p", null, summary.mains_analysis.core_implications)),
                            summary.mains_analysis.way_forward && React.createElement(Note, { title: "Way forward" },
                                React.createElement("p", null, summary.mains_analysis.way_forward))) : summary?.mains ? React.createElement(Note, { title: "For Mains" },
                            React.createElement("p", null, summary.mains)) : (React.createElement("p", { className: "brief-secondary" }, "There is no Mains analysis for this one yet.")),
                        summary?.mains && summary?.mains_analysis && React.createElement(Note, { title: "A line you could argue" },
                            React.createElement("p", { className: "brief-thesis" }, summary.mains))),
                    React.createElement(NoteSection, { id: "connections", title: "Connections" },
                        React.createElement("p", { className: "brief-section-context" }, "Where this meets what you already study in NCERT and Laxmikanth."),
                        summary?.static_linkages?.length ? summary.static_linkages.map((link, index) => (React.createElement(Note, { key: index, title: link.concept },
                            React.createElement("p", null, link.textbook_context)))) : React.createElement(Note, { title: "Start here" },
                            React.createElement("p", null, classification.primary ? `${classification.primary.paper}, ${classification.primary.topic}.` : 'We have not matched this to the syllabus yet.')),
                        !!summary?.thematic_pillars?.length && React.createElement("div", { className: "brief-themes" },
                            React.createElement("h4", null, "Themes"),
                            summary.thematic_pillars.map((pillar, index) => React.createElement(Note, { key: index, title: pillar.title },
                                React.createElement("p", null, pillar.description))))),
                    React.createElement(NoteSection, { id: "evidence", title: "Evidence" },
                        React.createElement("div", { className: "brief-evidence-intro" },
                            React.createElement("p", { className: "brief-section-context" }, "Each line, with the sentence it came from."),
                            typeof summary?.grounding === 'number' && React.createElement("span", { className: "brief-verified" },
                                summary.grounding,
                                "% of the draft held up")),
                        React.createElement("ol", { className: "brief-evidence-list" }, summary?.bullets?.map((bullet, index) => {
                            const claim = (summary.claims || []).find(candidate => candidate.text?.trim() === bullet?.trim()) || summary.claims?.[index];
                            return React.createElement("li", { key: index },
                                React.createElement("p", null,
                                    bullet,
                                    claim && React.createElement(SourceAnchor, { claim: claim })));
                        })),
                        React.createElement(ContestedCard, { contested: summary?.contested }),
                        React.createElement("dl", { className: "brief-source-record" },
                            React.createElement("div", null,
                                React.createElement("dt", null, "Source"),
                                React.createElement("dd", null, item.source)),
                            React.createElement("div", null,
                                React.createElement("dt", null, "Coverage"),
                                React.createElement("dd", null,
                                    classification.coverage.label,
                                    ". ",
                                    classification.coverage.reason)),
                            React.createElement("div", null,
                                React.createElement("dt", null, "Filed under"),
                                React.createElement("dd", null, classification.primary ? `${classification.primary.paper}, ${classification.primary.topic}` : 'Not matched yet')),
                            summary?.india_posture && (React.createElement("div", null,
                                React.createElement("dt", null, "India\u2019s position"),
                                React.createElement("dd", null, summary.india_posture.replace(/_/g, ' '))))),
                        item.url && React.createElement("a", { className: "brief-source-link", href: item.url, target: "_blank", rel: "noopener noreferrer" },
                            "Read the original ",
                            React.createElement(ExternalLink, { size: 16, "aria-hidden": "true" })),
                        React.createElement("div", { className: "brief-share-links", "aria-label": "Share this brief" },
                            React.createElement("span", null, "Share this brief"),
                            React.createElement("a", { href: `https://t.me/share/url?url=${encodeURIComponent(canonicalUrl)}&text=${encodeURIComponent(item.headline + ' — UPSC Policy Analysis on Tark')}`, target: "_blank", rel: "noopener noreferrer" },
                                "Telegram ",
                                React.createElement(ExternalLink, { size: 13, "aria-hidden": "true" })),
                            React.createElement("a", { href: `https://api.whatsapp.com/send?text=${encodeURIComponent(item.headline + '\n\n' + canonicalUrl)}`, target: "_blank", rel: "noopener noreferrer" },
                                "WhatsApp ",
                                React.createElement(ExternalLink, { size: 13, "aria-hidden": "true" })))))),
            React.createElement("footer", { className: "brief-footer" },
                React.createElement("button", { type: "button", className: `brief-save ${saved ? 'is-saved' : ''}`, onClick: onSave, disabled: saving, "aria-pressed": saved },
                    React.createElement(Bookmark, { size: 17, fill: saved ? 'currentColor' : 'none', "aria-hidden": "true" }),
                    saving ? 'Saving…' : saved ? 'Saved' : 'Save'),
                React.createElement("div", { className: "brief-practice-actions" },
                    onPractice && React.createElement("button", { type: "button", className: `brief-practice${onLaunchConveyor ? ' brief-practice--secondary' : ''}`, onClick: onPractice }, "Practise this topic"),
                    onLaunchConveyor && React.createElement("button", { type: "button", className: "brief-practice", title: "Correct answer: +2 marks. Incorrect answer: \u22120.66 marks.", onClick: onLaunchConveyor }, "Eight-minute trap drill"))))), document.body);
}
