import { Fragment, type ReactNode } from 'react';

/**
 * Turns the glossary's key terms into links wherever the globe explains something, the way a
 * wiki links its words: "adiabatically" opens the adiabatic explainer, "subtropical high" opens
 * that entry, and each explainer lists the sources a student can check it against.
 *
 * Each pattern maps one way of writing a term to a concept id that getConcept() resolves
 * (checked in scripts/globe/globe-knowledge.test.ts). Longer phrases come first so they win.
 */
export const CONCEPT_TERMS: [string, string][] = [
  ['adiabatic subsidence', 'subsidence'],
  ['subsidence inversion', 'subsidence'],
  ['sinking air', 'subsidence'],
  ['air sinks', 'subsidence'],
  ['subsides', 'subsidence'],
  ['subsiding', 'subsidence'],
  ['adiabatically', 'adiabatic'],
  ['adiabatic', 'adiabatic'],
  ['normal lapse rate', 'lapse-rate'],
  ['lapse rate', 'lapse-rate'],
  ['inter-tropical convergence zone', 'itcz'],
  ['intertropical convergence zone', 'itcz'],
  ['ITCZ', 'itcz'],
  ['Hadley cells?', 'hadley-cell'],
  ['sub-?tropical high(?:s| pressure)?', 'subtropical-high'],
  ['trade winds', 'trade-winds'],
  ['polar easterlies', 'polar-easterlies'],
  ['westerlies', 'westerlies'],
  ['polar front', 'polar-front'],
  ['jet streams?', 'jet-stream'],
  ['Coriolis', 'coriolis'],
  ['convectional rain(?:fall)?', 'convectional-rain'],
  ['orographic(?: rain(?:fall)?| lift)?', 'orographic-rain'],
  ['rain[- ]shadow', 'rain-shadow'],
  ['continentality', 'continentality'],
  ['cold (?:ocean )?currents?', 'cold-current'],
  ['warm (?:ocean )?currents?', 'warm-current'],
  ['(?:ocean )?gyres?', 'ocean-gyre'],
  ['El Ni[ñn]o', 'el-nino'],
  ['La Ni[ñn]a', 'el-nino'],
  ['temperate cyclones?', 'temperate-cyclones'],
  ['tropical cyclones?', 'tropical-cyclone'],
  ['permafrost', 'permafrost'],
  ['flood ?plains?', 'river-floodplain'],
  ['plate tectonics', 'plate-tectonics'],
  ['subduct(?:ion|s|ing|ed)', 'subduction'],
  ['Ring of Fire', 'ring-of-fire'],
  ['tsunamis?', 'tsunami'],
  ['monsoons?', 'monsoon'],
  ['Indian Ocean Dipole', 'mode-iod'],
  ['Madden[- ]Julian Oscillation', 'mode-mjo'],
  ['soil texture', 'soil-texture'],
  ['texture class', 'soil-texture'],
  ['soil profiles?', 'soil-profile'],
  ['soil horizons?', 'soil-profile'],
  ['Reference Soil Groups?', 'soil-groups'],
];

const TERM_RE = new RegExp(`\\b(?:${CONCEPT_TERMS.map(([p]) => `(${p})`).join('|')})\\b`, 'gi');

export interface TermMatch {
  start: number;
  end: number;
  id: string;
}

/** Every linkable term in the text, first mention of each concept only, skipping `skip`. */
export function findConceptTerms(text: string, skip?: string): TermMatch[] {
  const out: TermMatch[] = [];
  const seen = new Set<string>(skip ? [skip] : []);
  TERM_RE.lastIndex = 0;
  for (let m = TERM_RE.exec(text); m; m = TERM_RE.exec(text)) {
    const group = m.slice(1).findIndex((g) => g !== undefined);
    const id = CONCEPT_TERMS[group]?.[1];
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({ start: m.index, end: m.index + m[0].length, id });
  }
  return out;
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';

/** Text with its glossary terms turned into explainer links. Plain text when there is nowhere to open them. */
export function LinkedText({ text, onOpen, skip }: { text: string; onOpen?: (id: string) => void; skip?: string }) {
  if (!onOpen) return <>{text}</>;
  const matches = findConceptTerms(text, skip);
  if (matches.length === 0) return <>{text}</>;
  const parts: ReactNode[] = [];
  let at = 0;
  matches.forEach((m, i) => {
    if (m.start > at) parts.push(<Fragment key={`t${i}`}>{text.slice(at, m.start)}</Fragment>);
    parts.push(
      <button
        key={`l${i}`}
        type="button"
        data-testid={`concept-link-${m.id}`}
        onClick={(e) => {
          e.stopPropagation();
          onOpen(m.id);
        }}
        className={`inline p-0 m-0 bg-transparent border-0 text-left [font:inherit] text-[#9fdbe6] hover:text-[#d8f4f8] underline decoration-dotted decoration-[#5fc4d4]/70 hover:decoration-solid underline-offset-[3px] cursor-help rounded-[2px] transition-colors duration-150 ${focusRing}`}
      >
        {text.slice(m.start, m.end)}
      </button>
    );
    at = m.end;
  });
  if (at < text.length) parts.push(<Fragment key="tail">{text.slice(at)}</Fragment>);
  return <>{parts}</>;
}
