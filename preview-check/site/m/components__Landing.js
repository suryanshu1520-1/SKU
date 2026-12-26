import './react.js';
import IntelligencePreview from './components__landing__IntelligencePreview.js';
import LandingTrial from './components__landing__LandingTrial.js';
import SupportTark from './components__SupportTark.js';
import { SUPPORT_OPEN } from './lib__support.js';
import { buttonClass } from './components__ui__index.js';
/** Real addresses, so new tabs, link previews and the browser's own navigation keep working. */
function local(navigate) {
    return (event) => {
        if (!navigate || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
            return;
        event.preventDefault();
        navigate();
    };
}
const shell = 'mx-auto w-full max-w-6xl px-5 md:px-10';
const heading = 'font-serif text-4xl font-medium leading-tight tracking-tight text-ink text-balance md:text-5xl';
const copy = 'text-base leading-relaxed text-ink-2 md:text-lg md:leading-relaxed';
export default function Landing({ onNavigateArena, onNavigateTracker, onNavigateLibrary, onNavigateHumanities, onNavigateObservatory, onNavigateManifesto, onNavigateLegal, onLaunchConveyor, }) {
    const places = [
        { href: '/intelligence', go: onNavigateTracker, title: 'Daily Brief', text: 'The day’s news from official sources, cut down to what matters for the exam and tied to the syllabus.' },
        { href: '/library', go: onNavigateLibrary, title: 'Study Library', text: 'Notes, comparison tables and answer outlines for every paper, with a way to test yourself on each.' },
        { href: '/observatory', go: onNavigateObservatory, title: 'Observatory', text: 'Past papers since 2000, the topics that keep coming back, and the traps behind the wrong options.' },
        { href: '/humanities', go: onNavigateHumanities, title: 'Primary Thinkers', text: 'Ambedkar, Gandhi, Kant and seven others in their own words, for ethics answers and essays.' },
    ];
    return (React.createElement("div", null,
        React.createElement("section", { className: `${shell} grid items-center gap-10 pb-16 pt-10 md:pb-24 md:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-16` },
            React.createElement("div", null,
                React.createElement("h1", { className: "font-serif text-6xl font-medium leading-[1.02] tracking-tight text-ink sm:text-7xl" },
                    "Less noise. ",
                    React.createElement("span", { className: "block whitespace-nowrap text-gold" },
                        "More ",
                        React.createElement("em", null, "insight."))),
                React.createElement("p", { className: `mt-6 max-w-[42ch] ${copy}` }, "Current affairs for UPSC. Understand the story, find its place in the syllabus, then answer a question on it."),
                React.createElement("div", { className: "mt-8 flex flex-wrap gap-3" },
                    React.createElement("a", { href: "/intelligence", onClick: local(onNavigateTracker), className: buttonClass('primary', 'lg') }, "Read today\u2019s brief"),
                    React.createElement("a", { href: "#try-a-question", className: buttonClass('secondary', 'lg') }, "Try a question"))),
            React.createElement(IntelligencePreview, null)),
        React.createElement("section", { id: "try-a-question", className: "scroll-mt-14 border-y border-line bg-panel md:scroll-mt-0" },
            React.createElement("div", { className: `${shell} grid items-center gap-10 py-14 md:py-24 lg:grid-cols-[1fr_1.15fr] lg:gap-16` },
                React.createElement("div", null,
                    React.createElement("h2", { className: heading }, "Reading is a start. Make it stick."),
                    React.createElement("p", { className: `mt-5 max-w-[44ch] ${copy}` }, "Here is one from the 2024 paper. The Test Arena has many more, marked the way UPSC marks them."),
                    React.createElement("div", { className: "mt-7 flex flex-wrap gap-3" },
                        React.createElement("a", { href: "/arena", onClick: local(onNavigateArena), className: buttonClass('secondary') }, "Go to the Test Arena"),
                        onLaunchConveyor && React.createElement("button", { type: "button", onClick: onLaunchConveyor, className: buttonClass('quiet') }, "Take the 8-minute challenge"))),
                React.createElement(LandingTrial, { onNavigateArena: onNavigateArena }))),
        React.createElement("section", { className: `${shell} py-14 md:py-24` },
            React.createElement("h2", { className: heading }, "The rest of your preparation"),
            React.createElement("ul", { className: "mt-8 grid gap-x-16 md:mt-12 md:grid-cols-2" }, places.map((place) => (React.createElement("li", { key: place.href, className: "border-t border-line" },
                React.createElement("a", { href: place.href, onClick: local(place.go), className: "group block py-6" },
                    React.createElement("span", { className: "font-serif text-2xl font-medium text-ink transition-colors group-hover:text-gold" }, place.title),
                    React.createElement("span", { className: "mt-1.5 block max-w-[48ch] text-base leading-relaxed text-ink-2" }, place.text))))))),
        React.createElement("section", { className: "border-t border-line" },
            React.createElement("div", { className: `${shell} grid items-center gap-8 py-14 md:py-20 lg:grid-cols-[1fr_26rem] lg:gap-16` },
                React.createElement("div", null,
                    React.createElement("h2", { className: heading }, "Free for everyone."),
                    React.createElement("p", { className: `mt-4 max-w-[46ch] ${copy}` },
                        "Every part of Tark is open to anyone preparing for UPSC. No ads, no paid tier.",
                        SUPPORT_OPEN && ' If it helps you, you can help keep it running.')),
                SUPPORT_OPEN && React.createElement(SupportTark, null))),
        React.createElement("footer", { className: "border-t border-line" },
            React.createElement("div", { className: `${shell} flex flex-wrap items-center justify-between gap-x-8 gap-y-4 py-8` },
                React.createElement("img", { src: "/logos/tark-wordmark-gold.svg", alt: "Tark", width: "82", height: "28", loading: "lazy" }),
                React.createElement("nav", { "aria-label": "Footer", className: "flex flex-wrap gap-x-6 text-sm text-ink-2" },
                    React.createElement("a", { href: "/manifesto", onClick: local(onNavigateManifesto), className: "py-2.5 hover:text-ink hover:underline" }, "Why Tark"),
                    ['privacy', 'terms', 'refund'].map((type) => (React.createElement("a", { key: type, href: `/${type}`, onClick: local(onNavigateLegal && (() => onNavigateLegal(type))), className: "py-2.5 capitalize hover:text-ink hover:underline" }, type))))))));
}
