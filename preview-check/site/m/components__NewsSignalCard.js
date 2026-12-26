import './react.js';
import React, { useId, useLayoutEffect, useRef } from './react.js';
import { useReducedMotion } from './motion.js';
import { ArrowRight, Bookmark, Check, ChevronDown, Share2 } from './lucide.js';
import { PolicyStoryLink } from './components__policy-story__PolicyStory.js';
import { ContestedCard, GroundingBadge, SourceAnchor } from './components__TrustUI.js';
import { articleIssuerLabel, classifyArticle } from './lib__article-classification.js';

const DISCLOSURE_DURATION = { open: 320, close: 260 };
/** A reading-first dispatch. Examination detail is available when the reader needs it. */
export default function NewsSignalCard({ item, articleId, lead = false, saved, saving, contextOpen, onToggleContext, onOpen, onSave, onShare, onGrounding, examContext, }) {
    const instanceId = useId();
    const cardRef = useRef(null);
    const frameRef = useRef(null);
    const contentRef = useRef(null);
    const toggleRef = useRef(null);
    const mountedRef = useRef(false);
    const animationsRef = useRef(null);
    const reducedMotion = useReducedMotion();
    const contextId = `news-context-${instanceId}`;
    const headlineId = `news-headline-${instanceId}`;
    const Heading = lead ? 'h2' : 'h3';
    const date = item.created_at ? new Date(item.created_at) : null;
    const validDate = date && Number.isFinite(date.getTime()) ? date : null;
    const bullets = item.summary?.bullets?.slice(0, lead ? 2 : 1) || [];
    const classification = classifyArticle(item);
    useLayoutEffect(() => {
        const card = cardRef.current;
        const frame = frameRef.current;
        const content = contentRef.current;
        if (!card || !frame || !content)
            return;
        let targetHeight = 0;
        const settle = () => {
            frame.style.height = contextOpen ? 'auto' : '0px';
            frame.hidden = !contextOpen;
            content.style.opacity = '1';
            card.dispatchEvent(new CustomEvent('news-signal-resize-end', { bubbles: true }));
        };
        const resize = () => {
            const fromHeight = frame.hidden ? 0 : frame.getBoundingClientRect().height;
            const fromOpacity = Number.parseFloat(getComputedStyle(content).opacity);
            frame.hidden = false;
            targetHeight = contextOpen ? content.getBoundingClientRect().height : 0;
            const baseHeight = card.getBoundingClientRect().height - fromHeight;
            const previous = animationsRef.current;
            const shouldAnimate = mountedRef.current && !reducedMotion
                && typeof frame.animate === 'function' && Math.abs(fromHeight - targetHeight) > 0.5;
            const duration = contextOpen ? DISCLOSURE_DURATION.open : DISCLOSURE_DURATION.close;
            if (!contextOpen && frame.contains(document.activeElement))
                toggleRef.current?.focus({ preventScroll: true });
            // Reserve the final masonry space once. Neighbours can then move on the compositor
            // while only this disclosure's clipped height changes during the reveal.
            frame.style.height = `${fromHeight}px`;
            if (shouldAnimate) {
                card.dispatchEvent(new CustomEvent('news-signal-resize', {
                    bubbles: true,
                    detail: { height: baseHeight + targetHeight, duration },
                }));
            }
            if (previous) {
                previous.height.onfinish = null;
                previous.height.cancel();
                previous.opacity.cancel();
                animationsRef.current = null;
            }
            if (!shouldAnimate) {
                settle();
                return;
            }
            const easing = 'cubic-bezier(0.16, 1, 0.3, 1)';
            frame.style.height = `${targetHeight}px`;
            const height = frame.animate([
                { height: `${fromHeight}px` }, { height: `${targetHeight}px` },
            ], { duration, easing });
            const opacity = content.animate([
                { opacity: fromHeight < 1 ? 0 : fromOpacity }, { opacity: contextOpen ? 1 : 0 },
            ], { duration: contextOpen ? 200 : 160, easing, fill: 'forwards' });
            animationsRef.current = { height, opacity };
            height.onfinish = () => {
                if (animationsRef.current?.height !== height)
                    return;
                animationsRef.current = null;
                opacity.cancel();
                settle();
            };
        };
        resize();
        mountedRef.current = true;
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
            if (contextOpen && Math.abs(content.getBoundingClientRect().height - targetHeight) > 0.5)
                resize();
        });
        observer?.observe(content);
        return () => observer?.disconnect();
    }, [contextOpen, reducedMotion]);
    useLayoutEffect(() => () => {
        const current = animationsRef.current;
        if (current) {
            current.height.onfinish = null;
            current.height.cancel();
            current.opacity.cancel();
        }
    }, []);
    return (React.createElement("article", { ref: cardRef, className: `news-signal${lead ? ' news-signal--lead' : ''}`, "aria-labelledby": headlineId, "data-article-id": articleId },
        React.createElement("div", { className: "news-signal__byline-row" },
            React.createElement("div", { className: "news-signal__byline" },
                React.createElement("a", { className: "news-signal__source tap", href: item.url, target: "_blank", rel: "noopener noreferrer", "aria-label": `${item.source || 'Original source'} (opens in a new tab)` }, item.source || 'Original source'),
                validDate && (React.createElement("time", { className: "news-signal__date", dateTime: validDate.toISOString() }, validDate.toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    timeZone: 'Asia/Kolkata',
                })))),
            React.createElement("button", { type: "button", className: `news-signal__save${saved ? ' news-signal__save--saved' : ''}`, "aria-label": saving ? 'Saving article' : saved ? 'Remove saved article' : 'Save article', "aria-pressed": saved, "aria-busy": saving, title: saved ? 'Remove saved article' : 'Save article', disabled: saving, onClick: onSave },
                React.createElement(Bookmark, { size: 18, strokeWidth: 1.6, fill: saved ? 'currentColor' : 'none', "aria-hidden": "true" }))),
        (classification.primary || classification.coverage.scope === 'cross_border' || classification.coverage.scope === 'international') && (React.createElement("p", { className: "news-signal__classification", "aria-label": "Article subject and coverage" },
            classification.primary && React.createElement("span", null, classification.primary.topic),
            (classification.coverage.scope === 'cross_border' || classification.coverage.scope === 'international') && React.createElement("span", null, classification.coverage.label))),
        React.createElement(Heading, { className: "news-signal__headline", id: headlineId },
            React.createElement("button", { className: "news-signal__headline-link", type: "button", onClick: onOpen }, item.headline)),
        bullets.length > 0 && (React.createElement("ul", { className: "news-signal__summary" }, bullets.map((bullet, index) => {
            const claim = (item.summary?.claims || []).find((candidate) => candidate.text?.trim() === bullet?.trim())
                || item.summary?.claims?.[index];
            return (React.createElement("li", { key: index },
                React.createElement("span", null, bullet),
                claim && React.createElement(SourceAnchor, { claim: claim })));
        }))),
        React.createElement(ContestedCard, { contested: item.summary?.contested }),
        React.createElement("div", { className: "news-signal__story" },
            React.createElement(PolicyStoryLink, { item: item })),
        React.createElement("div", { className: "news-signal__footer" },
            React.createElement("button", { className: "news-signal__read", type: "button", onClick: onOpen },
                "Read brief",
                React.createElement(ArrowRight, { size: 16, strokeWidth: 1.6, "aria-hidden": "true" })),
            React.createElement("button", { ref: toggleRef, className: "news-signal__context-toggle", type: "button", "aria-expanded": contextOpen, "aria-controls": contextId, onClick: onToggleContext },
                "For the exam",
                React.createElement(ChevronDown, { size: 16, strokeWidth: 1.6, "aria-hidden": "true" }))),
        React.createElement("div", { ref: frameRef, className: "news-signal__disclosure", id: contextId, "aria-hidden": !contextOpen, inert: !contextOpen },
            React.createElement("div", { ref: contentRef, className: "news-signal__context" },
                React.createElement("div", { className: "news-signal__provenance" },
                    articleIssuerLabel(item) && React.createElement("p", { className: "news-signal__ministry" }, articleIssuerLabel(item)),
                    React.createElement("div", { className: "news-signal__grounding" },
                        React.createElement(GroundingBadge, { grounding: item.summary?.grounding, verificationMethod: item.summary?.verification_method, headline: item.headline, source: item.source, sourceUrl: item.url, claims: item.summary?.claims, onClick: onGrounding }))),
                React.createElement("div", { className: "news-signal__exam-content" }, examContext),
                React.createElement("section", { className: "news-signal__tag-explanation", "aria-label": "Article classification" },
                    React.createElement("h4", null, "How this brief is filed"),
                    React.createElement("dl", null,
                        React.createElement("div", null,
                            React.createElement("dt", null, "Coverage"),
                            React.createElement("dd", null,
                                classification.coverage.label,
                                React.createElement("p", null, classification.coverage.reason))),
                        React.createElement("div", null,
                            React.createElement("dt", null, "Main subject"),
                            React.createElement("dd", null,
                                classification.primary ? `${classification.primary.paper}, ${classification.primary.topic}` : 'Not matched yet',
                                classification.primary && React.createElement("p", null,
                                    "Identified in the ",
                                    classification.primary.evidence[0].basis,
                                    ": \u201C",
                                    classification.primary.evidence[0].quote,
                                    "\u201D."))),
                        classification.secondary.length > 0 && React.createElement("div", null,
                            React.createElement("dt", null, "Also connects to"),
                            React.createElement("dd", null, classification.secondary.map(subject => `${subject.paper}, ${subject.topic}`).join('; '))),
                        item.summary?.india_posture && React.createElement("div", null,
                            React.createElement("dt", null, "India\u2019s role"),
                            React.createElement("dd", null, item.summary.india_posture.replace(/_/g, ' ')))),
                    classification.needsReview && React.createElement("p", { className: "news-signal__classification-review" }, classification.reviewReasons.join(' '))),
                React.createElement("div", { className: "news-signal__context-actions" },
                    saved && (React.createElement("span", { className: "news-signal__saved-note" },
                        React.createElement(Check, { size: 14, "aria-hidden": "true" }),
                        " Saved for revision")),
                    React.createElement("button", { className: "news-signal__share", type: "button", onClick: onShare },
                        React.createElement(Share2, { size: 15, strokeWidth: 1.6, "aria-hidden": "true" }),
                        "Share article"))))));
}
