import './react.js';
import React, { useState, useRef, useEffect } from './react.js';
import { createPortal } from './react-dom.js';
import { motion, AnimatePresence } from './motion.js';
import { ArrowUpRight, Quote, ShieldCheck, X } from './lucide.js';
import { IconButton } from './components__ui__index.js';
import { resolveTrustStatus, parseHost, isVerifiedPrimaryHost } from './lib__trust-resolver.js';
/**
 * SourceAnchor — Interactive trust surface for verified claims.
 * Uses createPortal to attach directly to document.body, completely preventing any
 * clipping from parent overflow-hidden or transform bounds on desktop and mobile.
 */
export function SourceAnchor({ claim }) {
    const [open, setOpen] = useState(false);
    const anchorRef = useRef(null);
    const [coords, setCoords] = useState(null);
    const updatePosition = () => {
        if (!anchorRef.current)
            return;
        const rect = anchorRef.current.getBoundingClientRect();
        const popoverWidth = Math.min(360, window.innerWidth - 32);
        let left = rect.left;
        if (left + popoverWidth > window.innerWidth - 16) {
            left = window.innerWidth - popoverWidth - 16;
        }
        if (left < 16)
            left = 16;
        const spaceAbove = rect.top;
        const isAbove = spaceAbove > 220;
        const top = isAbove ? rect.top - 8 : rect.bottom + 8;
        setCoords({ top, left, isAbove });
    };
    useEffect(() => {
        if (!open)
            return;
        updatePosition();
        const handleScrollOrResize = () => updatePosition();
        window.addEventListener('scroll', handleScrollOrResize, true);
        window.addEventListener('resize', handleScrollOrResize);
        return () => {
            window.removeEventListener('scroll', handleScrollOrResize, true);
            window.removeEventListener('resize', handleScrollOrResize);
        };
    }, [open]);
    useEffect(() => {
        if (!open)
            return;
        const handleClickOutside = (e) => {
            if (anchorRef.current && !anchorRef.current.contains(e.target)) {
                const portalEl = document.getElementById('source-anchor-portal-content');
                if (portalEl && portalEl.contains(e.target))
                    return;
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('touchstart', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
        };
    }, [open]);
    // Fail closed. Legacy rows were once stamped with synthetic quotes by a
    // backfill script; only live cite-or-drop claims may display a trust anchor.
    if (!claim?.verified ||
        claim.verification_method !== 'live_cite_or_drop_v1' ||
        !claim.quotes?.length)
        return null;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
    return (React.createElement("span", { ref: anchorRef, className: "relative inline-flex items-center align-middle select-none mx-1", onMouseEnter: () => !isMobile && setOpen(true), onMouseLeave: () => !isMobile && setOpen(false) },
        React.createElement("button", { type: "button", onClick: (e) => {
                e.stopPropagation();
                setOpen((prev) => !prev);
            }, "aria-label": `Verified source: ${claim.source}`, "aria-expanded": open, title: `See what ${claim.source} says`, className: `inline-flex items-center justify-center w-4 h-4 rounded-full transition-all cursor-pointer ${open
                ? 'bg-gold text-on-gold'
                : 'bg-raised text-ink-2 hover:text-ink'}` },
            React.createElement(Quote, { className: "size-2.5" })),
        typeof document !== 'undefined' &&
            createPortal(React.createElement(AnimatePresence, null, open && (React.createElement(React.Fragment, null,
                isMobile && (React.createElement(motion.div, { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, onClick: () => setOpen(false), className: "fixed inset-0 bg-canvas/60 z-[9998]" })),
                React.createElement(motion.div, { id: "source-anchor-portal-content", initial: { opacity: 0, scale: 0.96, y: coords?.isAbove ? 6 : -6 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 0.96, y: coords?.isAbove ? 6 : -6 }, transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] }, onClick: (e) => e.stopPropagation(), style: isMobile
                        ? {
                            position: 'fixed',
                            bottom: '16px',
                            left: '16px',
                            right: '16px',
                            zIndex: 9999,
                            maxWidth: 'calc(100vw - 32px)',
                        }
                        : {
                            position: 'fixed',
                            top: coords?.isAbove ? undefined : `${coords?.top}px`,
                            bottom: coords?.isAbove ? `${window.innerHeight - (coords?.top || 0)}px` : undefined,
                            left: `${coords?.left}px`,
                            zIndex: 9999,
                            width: '350px',
                            maxWidth: 'calc(100vw - 32px)',
                        } },
                    React.createElement("div", { className: "rounded-lg border border-line-strong bg-panel p-4 font-sans text-ink shadow-pop" },
                        React.createElement("div", { className: "mb-3 flex items-center justify-between gap-2" },
                            React.createElement("p", { className: "text-sm font-semibold" },
                                "What ",
                                claim.source,
                                " says"),
                            React.createElement(IconButton, { label: "Close", icon: X, onClick: () => setOpen(false), className: "-my-2 -mr-2" })),
                        React.createElement("div", { className: "custom-scrollbar max-h-44 space-y-3 overflow-y-auto pr-1" }, claim.quotes.map((quote, i) => (React.createElement("blockquote", { key: i, className: "font-serif text-base italic leading-relaxed text-ink-2" },
                            "\u201C",
                            quote,
                            "\u201D")))),
                        claim.facts?.length > 0 && (React.createElement("p", { className: "mt-3 text-ui text-ink-3" },
                            "Checked: ",
                            React.createElement("span", { className: "tabular-nums text-ink-2" }, claim.facts.join(', ')))),
                        claim.url && (React.createElement("a", { href: claim.url, target: "_blank", rel: "noopener noreferrer", className: "mt-3 inline-flex items-center gap-1 text-ui" },
                            "Read the original ",
                            React.createElement(ArrowUpRight, { className: "size-3.5" })))))))), document.body)));
}
export function isVerifiedPrimarySource(source, sourceUrl) {
    const host = parseHost(sourceUrl);
    if (host && isVerifiedPrimaryHost(host))
        return true;
    // Fallback to strict source ID match for historical records lacking a full URL
    if (source) {
        const s = source.trim().toUpperCase();
        return s === 'PIB' || s === 'RBI' || s === 'PRS' || s === 'MEA';
    }
    return false;
}
const BADGE_TEXT = {
    primary_record: 'Checked against the release',
    evidence_backed: 'Checked against the source',
    official_unverified: 'Official source',
};
/**
 * GroundingBadge — Displays the deterministic provenance badge for a synthesized story.
 * Clicking it triggers the interactive Grounding Verification Ledger.
 */
export function GroundingBadge({ grounding, verificationMethod, onClick, headline, source, sourceUrl, claims, }) {
    const trust = resolveTrustStatus({
        source,
        sourceUrl,
        grounding,
        verificationMethod,
        claims,
    });
    if (trust.badgeLevel === 'none' || !trust.badgeLabel)
        return null;
    const content = React.createElement(React.Fragment, null,
        React.createElement(ShieldCheck, { className: "size-3.5" }),
        BADGE_TEXT[trust.badgeLevel]);
    const look = 'inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-md border border-good/25 bg-good/10 px-2 text-xs font-medium tabular-nums text-good';
    if (!onClick)
        return React.createElement("span", { className: look }, content);
    return (React.createElement("button", { type: "button", onClick: (event) => { event.stopPropagation(); onClick(); }, className: `${look} transition-colors hover:border-good/60 cursor-pointer`, title: "How we check the facts" }, content));
}
/**
 * ContestedCard — Analytical two-column comparison when primary sources disagree.
 */
export function ContestedCard({ contested }) {
    // The existing detector is not yet cite-or-drop grounded. Hide both legacy
    // showcase data and raw-span disagreements until the backend emits provenance.
    if (contested?.verificationMethod !== 'live_contested_v1' ||
        !contested.sides ||
        contested.sides.length < 2)
        return null;
    return (React.createElement("div", { className: "my-4 rounded-md border border-warn/25 bg-warn/10 p-4" },
        React.createElement("p", { className: "text-sm font-semibold text-ink" },
            "Sources disagree on ",
            contested.metric.replace(/_/g, ' '),
            " for ",
            contested.entity,
            contested.period && contested.period !== 'CURRENT_PERIOD' && React.createElement("span", { className: "font-normal text-ink-3" },
                ", ",
                contested.period)),
        React.createElement("div", { className: "mt-3 grid gap-4 sm:grid-cols-2" }, contested.sides.slice(0, 2).map((side) => (React.createElement("div", { key: side.source + side.value },
            React.createElement("p", { className: "text-sm text-ink-2" },
                side.source,
                ": ",
                React.createElement("strong", { className: "font-semibold tabular-nums text-ink" }, side.value)),
            React.createElement("p", { className: "mt-1 line-clamp-3 font-serif text-sm italic leading-relaxed text-ink-2" },
                "\u201C",
                side.quote,
                "\u201D"),
            side.url && (React.createElement("a", { href: side.url, target: "_blank", rel: "noopener noreferrer", className: "mt-1 inline-flex items-center gap-1 text-ui" },
                "Read it ",
                React.createElement(ArrowUpRight, { className: "size-3.5" }))))))),
        React.createElement("p", { className: "mt-3 text-ui text-ink-2" }, "In an answer, quote the government figure and name the other as a second estimate.")));
}
