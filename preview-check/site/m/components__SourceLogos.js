import './react.js';
import React from './react.js';
import { motion } from './motion.js';
/**
 * The Hindu — Authentic 1878 National Masthead
 * Features the complete iconic serif wordmark and the central elephant crest emblem,
 * matching the authentic visual identity of India's National Newspaper of Record.
 */
export function TheHinduLogo({ height = 14, className = '', animated = false, color = '#ffffff', }) {
    // Select color-matched authentic vector asset
    const isGold = color === '#e0d0ab' || color.toLowerCase().includes('gold') || color.toLowerCase().includes('amber');
    const isDark = color === '#072e63' || color === '#161615' || color === '#030f21' || color.toLowerCase().includes('dark') || color === 'black';
    const assetSrc = isGold
        ? '/logos/the-hindu-gold.svg'
        : isDark
            ? '/logos/the-hindu.svg'
            : '/logos/the-hindu-light.svg';
    const content = (React.createElement("img", { src: assetSrc, alt: "The Hindu \u2014 National Newspaper of Record", title: "The Hindu", style: { height, width: 'auto' }, className: `shrink-0 select-none object-contain inline-block transition-transform duration-200 ${className}`, loading: "eager", draggable: false }));
    if (animated) {
        return (React.createElement(motion.div, { whileHover: { scale: 1.04, y: -0.5 }, whileTap: { scale: 0.98 }, className: "inline-flex items-center shrink-0" }, content));
    }
    return content;
}
/**
 * Press Information Bureau (PIB) — Official Sovereign Insignia
 * Authentic Government of India wire identity:
 * - Ashoka Chakra in deep navy with 24 radial spokes
 * - Dynamic Saffron & Green tricolor brushstroke arcs
 * - Iconic Devanagari-English fusion 'pib' lettermark with continuous shirorekha top bar
 * - Official bilingual lettering: पत्र सूचना कार्यालय / PRESS INFORMATION BUREAU / भारत सरकार
 */
export function PibLogo({ size = 20, className = '', variant = 'seal', animated = false, }) {
    const sealImage = (React.createElement("img", { src: "/logos/pib-india.svg", alt: "Press Information Bureau \u2014 Government of India", title: "Press Information Bureau (PIB)", width: size, height: size, style: { width: size, height: size }, className: `shrink-0 rounded-full select-none object-contain transition-transform duration-200 ${className}`, loading: "eager", draggable: false }));
    if (variant === 'lockup') {
        return (React.createElement("div", { className: `inline-flex items-center gap-2.5 ${className}` },
            animated ? (React.createElement(motion.div, { whileHover: { rotate: 6, scale: 1.06 }, transition: { type: 'spring', stiffness: 400, damping: 25 }, className: "shrink-0" }, sealImage)) : (sealImage),
            React.createElement("div", { className: "flex flex-col text-left leading-none font-sans" },
                React.createElement("div", { className: "flex items-center gap-1.5" },
                    React.createElement("span", { className: "font-sans text-xs sm:text-sm font-semibold text-ink" }, "PIB"),
                    React.createElement("span", { className: "w-1.5 h-1.5 rounded-full bg-good animate-pulse" })),
                React.createElement("span", { className: "text-xs tabular-nums text-gold mt-0.5" }, "Press Information Bureau"),
                React.createElement("span", { className: "text-xs tabular-nums text-ink-2" }, "Government of India"))));
    }
    if (variant === 'badge') {
        return (React.createElement("div", { className: `inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-raised border border-line text-gold ${className}` },
            sealImage,
            React.createElement("span", { className: "text-xs tabular-nums font-semibold" }, "PIB OFFICIAL"),
            React.createElement("span", { className: "w-1 h-1 rounded-full bg-good animate-pulse" })));
    }
    if (animated) {
        return (React.createElement(motion.div, { whileHover: { scale: 1.08, rotate: 3 }, whileTap: { scale: 0.95 }, transition: { type: 'spring', stiffness: 350, damping: 20 }, className: "inline-flex items-center justify-center shrink-0" }, sealImage));
    }
    return sealImage;
}
/**
 * Universal SourceBadge with authentic official emblems
 * for PIB, The Hindu, RBI, and PRS.
 */
export function SourceBadge({ source, size = 'sm', onClick, active = false, className = '', }) {
    const norm = source?.toUpperCase() || '';
    const isTheHindu = norm.includes('HINDU');
    const isPib = norm.includes('PIB');
    const isRbi = norm.includes('RBI');
    const isPrs = norm.includes('PRS');
    const baseStyle = `inline-flex items-center gap-2 px-2.5 py-1 rounded-md border transition-all cursor-pointer font-sans select-none ${active
        ? 'border-gold bg-gold/15 text-gold'
        : 'border-line bg-raised text-ink hover:border-gold/60 hover:text-ink hover:bg-raised'} ${className}`;
    if (isTheHindu) {
        return (React.createElement(motion.button, { type: "button", whileHover: { scale: 1.02, y: -0.5 }, whileTap: { scale: 0.98 }, onClick: onClick, className: baseStyle, title: "The Hindu \u2014 National Newspaper of Record" },
            React.createElement("span", { className: "w-1.5 h-1.5 rounded-full bg-good animate-pulse shrink-0" }),
            React.createElement(TheHinduLogo, { height: size === 'xs' ? 10 : size === 'sm' ? 12 : 14, color: active ? '#e0d0ab' : '#ffffff' })));
    }
    if (isPib) {
        return (React.createElement(motion.button, { type: "button", whileHover: { scale: 1.02, y: -0.5 }, whileTap: { scale: 0.98 }, onClick: onClick, className: baseStyle, title: "Press Information Bureau \u2014 Sovereign Wire of Government of India" },
            React.createElement(PibLogo, { size: size === 'xs' ? 15 : size === 'sm' ? 18 : 22, animated: false }),
            React.createElement("span", { className: "text-xs font-semibold tabular-nums" }, "PIB OFFICIAL"),
            React.createElement("span", { className: "w-1.5 h-1.5 rounded-full bg-good animate-pulse shrink-0" })));
    }
    if (isRbi) {
        return (React.createElement("button", { type: "button", onClick: onClick, className: baseStyle, title: "Reserve Bank of India" },
            React.createElement("span", { className: "w-1.5 h-1.5 rounded-full bg-warn shrink-0" }),
            React.createElement("span", { className: "text-xs font-semibold tabular-nums text-warn" }, "RBI WIRE")));
    }
    if (isPrs) {
        return (React.createElement("button", { type: "button", onClick: onClick, className: baseStyle, title: "PRS Legislative Research" },
            React.createElement("span", { className: "w-1.5 h-1.5 rounded-full bg-cyan shrink-0" }),
            React.createElement("span", { className: "text-xs font-semibold tabular-nums text-cyan" }, "\u2696\uFE0F PRS LEGISLATIVE")));
    }
    return (React.createElement("button", { type: "button", onClick: onClick, className: baseStyle },
        React.createElement("span", { className: "text-xs tabular-nums" }, source)));
}
