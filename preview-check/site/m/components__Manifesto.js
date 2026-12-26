import './react.js';
import { X } from './lucide.js';
import SupportTark from './components__SupportTark.js';
import { SUPPORT_OPEN } from './lib__support.js';
import { IconButton, PageHeader } from './components__ui__index.js';
export default function Manifesto({ onClose }) {
    const text = 'mt-3 text-base leading-relaxed text-ink-2 md:text-lg md:leading-relaxed';
    return (React.createElement("div", { className: "mx-auto w-full max-w-3xl px-5 pb-16 pt-6 md:pt-10" },
        React.createElement("div", { className: "flex justify-end" },
            React.createElement(IconButton, { label: "Close", icon: X, onClick: onClose })),
        React.createElement(PageHeader, { title: "Why Tark", className: "mt-2" }),
        React.createElement("article", { className: "space-y-10" },
            React.createElement("section", null,
                React.createElement("h2", { className: "font-serif text-2xl font-medium leading-snug text-gold md:text-3xl" }, "\u201CI lost Prelims by 1.32 marks because I read the PIB release on Green Hydrogen, and still fell for the ministry swap.\u201D"),
                React.createElement("p", { className: text }, "Like every serious repeater, I spent two hours each morning highlighting 120-page monthly compilations. I knew the SIGHT programme inside out. I knew the outlays."),
                React.createElement("p", { className: text }, "Then, in the hall, two 50:50 guesses went the wrong way. The examiner had swapped the Ministry of New and Renewable Energy for the Ministry of Petroleum and Natural Gas, and slipped in an absolute mandate. Two wrong bubbles on an OMR sheet, and another year was gone.")),
            React.createElement("section", null,
                React.createElement("h2", { className: "font-serif text-2xl font-medium leading-snug text-ink" }, "Reading the news and spotting a trap are different skills"),
                React.createElement("p", { className: text }, "A 100-page booklet feels like progress. So we went through 25 years of Prelims papers, from 2000 to 2025, to see what the exam rewards."),
                React.createElement("ul", { className: "mt-4 list-disc space-y-2 pl-5 text-base leading-relaxed text-ink-2 marker:text-gold md:text-lg" },
                    React.createElement("li", null,
                        React.createElement("strong", { className: "font-semibold text-ink" }, "70%"),
                        " of what the magazines print never maps to a testable part of the syllabus."),
                    React.createElement("li", null,
                        React.createElement("strong", { className: "font-semibold text-ink" }, "78.4%"),
                        " of statements built on \u201Conly\u201D, \u201Call\u201D, \u201Cnever\u201D or \u201Csolely\u201D are traps."),
                    React.createElement("li", null,
                        React.createElement("strong", { className: "font-semibold text-ink" }, "64%"),
                        " of lost marks come from swapped ministries and unchecked thresholds.")),
                React.createElement("p", { className: text }, "Marks are rarely lost because you didn\u2019t read enough. They are lost because nobody trained you against the trap.")),
            React.createElement("section", null,
                React.createElement("h2", { className: "font-serif text-2xl font-medium leading-snug text-ink" }, "So Tark trains you against it"),
                React.createElement("p", { className: text }, "Read a story from an official source, and a timed question on it follows, marked +2 and \u22120.66 as in the exam. Get it wrong, and you see exactly which words were changed. It takes eight minutes a day.")),
            React.createElement("section", null,
                React.createElement("h2", { className: "font-serif text-2xl font-medium leading-snug text-ink" }, "No ads, and free for everyone"),
                React.createElement("p", { className: text },
                    "We don\u2019t sell your attention or your data. Everything on Tark is open to anyone preparing for the exam, whether or not they can pay.",
                    SUPPORT_OPEN && ' If it helps you, you can help keep it running with any amount you like.'))),
        SUPPORT_OPEN && React.createElement(SupportTark, { className: "mt-10" })));
}
