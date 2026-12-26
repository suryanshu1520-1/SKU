import './react.js';
import React, { useMemo } from './react.js';
import Markdown from './markdown.js';
import remarkGfm from './nothing.js';
import rehypeSanitize from './nothing.js';
import { AlertTriangle, Target, Lightbulb, CheckCircle2 } from './lucide.js';
/**
 * Normalizes any explanation/insight data structure (object, JSON string, markdown, plain text)
 * into a clean, deterministic structured representation and markdown text.
 */
export function parseInsightContent(raw, fallbackText) {
    if (!raw && !fallbackText) {
        return { structured: null, displayText: '', hasStructure: false };
    }
    let data = raw;
    // If string, check if it's stringified JSON
    if (typeof data === 'string') {
        const trimmed = data.trim();
        if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
            try {
                data = JSON.parse(trimmed);
            }
            catch {
                // Leave as plain string
            }
        }
    }
    // If data is an object, extract structured fields
    if (data && typeof data === 'object' && !Array.isArray(data)) {
        const conceptualExplanation = data.conceptual_explanation ||
            data.conceptualExplanation ||
            data.explanation ||
            data.core ||
            data.overview ||
            data.why_correct ||
            (typeof data.overallInsights === 'string' ? data.overallInsights : '') ||
            fallbackText ||
            '';
        const examinerTrap = data.examiner_trap ||
            data.examinerTrap ||
            data.trap ||
            data.trap_analysis ||
            data.trapAnalysis ||
            '';
        const eliminationTip = data.elimination_tip ||
            data.eliminationTip ||
            data.elimination ||
            data.heuristic ||
            '';
        const highYieldNotes = Array.isArray(data.high_yield_notes)
            ? data.high_yield_notes
            : Array.isArray(data.highYieldNotes)
                ? data.highYieldNotes
                : Array.isArray(data.notes)
                    ? data.notes
                    : typeof data.high_yield_notes === 'string'
                        ? [data.high_yield_notes]
                        : [];
        const syllabusNode = data.syllabus_node ||
            data.syllabusNode ||
            data.syllabus ||
            data.topic ||
            '';
        const hasStructure = Boolean(examinerTrap || eliminationTip || highYieldNotes.length > 0 || syllabusNode);
        // Build unified text representation for markdown / text consumers
        let combinedText = conceptualExplanation ? `${conceptualExplanation}\n\n` : '';
        if (examinerTrap) {
            combinedText += `> ⚠️ **Examiner Trap:** ${examinerTrap}\n\n`;
        }
        if (eliminationTip) {
            combinedText += `> 🎯 **Elimination Angle:** ${eliminationTip}\n\n`;
        }
        if (highYieldNotes.length > 0) {
            combinedText += `**High-Yield Takeaways:**\n${highYieldNotes.map((n) => `- ${n}`).join('\n')}\n\n`;
        }
        return {
            structured: {
                conceptualExplanation,
                examinerTrap,
                eliminationTip,
                highYieldNotes,
                syllabusNode,
                overview: data.overview,
                rawText: combinedText.trim(),
            },
            displayText: combinedText.trim() || fallbackText || '',
            hasStructure,
        };
    }
    // If data is a plain string
    const str = String(data || fallbackText || '').trim();
    return {
        structured: fallbackText ? { conceptualExplanation: fallbackText, rawText: str } : null,
        displayText: str,
        hasStructure: false,
    };
}
/**
 * Format any insight payload into clean plaintext/markdown for bookmarking or clipboard
 */
export function formatInsightToText(raw, fallbackText) {
    const { displayText } = parseInsightContent(raw, fallbackText);
    return displayText;
}
export const ConceptInsightRenderer = ({ content, fallbackText, className = '', showBadges = true, }) => {
    const parsed = useMemo(() => parseInsightContent(content, fallbackText), [content, fallbackText]);
    if (!parsed.displayText && !parsed.structured) {
        return (React.createElement("div", { className: "p-4 bg-panel border border-line rounded-md text-xs font-sans text-ink-3 italic" }, "No conceptual explanation available for this question."));
    }
    const { structured, displayText, hasStructure } = parsed;
    if (hasStructure && structured && showBadges) {
        return (React.createElement("div", { className: `space-y-3.5 ${className}` },
            structured.syllabusNode && (React.createElement("div", { className: "flex items-center gap-2" },
                React.createElement("span", { className: "px-2 py-0.5 rounded-md bg-teal/10 border border-cyan/40 text-cyan tabular-nums text-xs font-semibold" }, structured.syllabusNode))),
            structured.conceptualExplanation && (React.createElement("div", { className: "prose prose-invert prose-p:text-base prose-p:leading-relaxed max-w-none text-ink font-serif" },
                React.createElement(Markdown, { remarkPlugins: [remarkGfm], rehypePlugins: [rehypeSanitize] }, structured.conceptualExplanation))),
            structured.examinerTrap && (React.createElement("div", { className: "p-3.5 rounded-md bg-bad/10 border border-bad/40 text-xs text-bad font-sans space-y-1" },
                React.createElement("div", { className: "flex items-center gap-1.5 font-semibold text-xs text-bad tabular-nums" },
                    React.createElement(AlertTriangle, { className: "w-3.5 h-3.5 text-bad shrink-0" }),
                    React.createElement("span", null, "Examiner Trap & Cognitive Pitfall")),
                React.createElement("p", { className: "m-0 text-ink leading-relaxed text-sm" }, structured.examinerTrap))),
            structured.eliminationTip && (React.createElement("div", { className: "p-3.5 rounded-md bg-teal/10 border border-cyan/40 text-xs text-cyan font-sans space-y-1" },
                React.createElement("div", { className: "flex items-center gap-1.5 font-semibold text-xs text-cyan tabular-nums" },
                    React.createElement(Target, { className: "w-3.5 h-3.5 text-cyan shrink-0" }),
                    React.createElement("span", null, "Elimination Angle & Heuristic")),
                React.createElement("p", { className: "m-0 text-ink leading-relaxed text-sm" }, structured.eliminationTip))),
            structured.highYieldNotes && structured.highYieldNotes.length > 0 && (React.createElement("div", { className: "p-3.5 rounded-md bg-raised border border-line space-y-2" },
                React.createElement("div", { className: "flex items-center gap-1.5 text-xs tabular-nums font-semibold text-gold" },
                    React.createElement(Lightbulb, { className: "w-3.5 h-3.5 text-gold shrink-0" }),
                    React.createElement("span", null, "High-Yield Retention Notes")),
                React.createElement("ul", { className: "m-0 p-0 list-none space-y-1.5" }, structured.highYieldNotes.map((note, idx) => (React.createElement("li", { key: idx, className: "flex items-start gap-2 text-xs text-ink font-sans leading-relaxed" },
                    React.createElement(CheckCircle2, { className: "w-3.5 h-3.5 text-gold shrink-0 mt-0.5 opacity-80" }),
                    React.createElement("span", null, note)))))))));
    }
    // Standard Markdown rendering with GFM + Sanitize
    return (React.createElement("div", { className: `prose prose-invert prose-p:text-base prose-p:leading-relaxed prose-li:text-base prose-strong:text-ink max-w-none text-ink font-serif leading-relaxed ${className}` },
        React.createElement(Markdown, { remarkPlugins: [remarkGfm], rehypePlugins: [rehypeSanitize] }, displayText)));
};
