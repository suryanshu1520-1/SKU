import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, MapPin, ArrowRight } from 'lucide-react';
import {
  ALL_EARTH_MODULES,
  COUNTRY_DOSSIER_REGISTRY,
  FEATURE_REGISTRY,
  HISTORICAL_ANCHOR_REGISTRY,
} from '../../data/earth-systems';

interface CurriculumBrowserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectNode: (nodeId: string) => void;
  onSelectCountry: (iso3: string) => void;
}

const kicker = 'font-sans text-[12px] text-[#8fa0b8]';
const resultRow =
  'w-full text-left py-3 border-b border-[rgba(224,208,171,0.1)] cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';
const jumpChip =
  'inline-flex items-center gap-1.5 min-h-[32px] max-md:min-h-[44px] px-2.5 rounded-[7px] border border-[rgba(224,208,171,0.2)] text-[#e0d0ab] hover:border-[#e0d0ab] text-[12px] cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';

function phaseLabel(phase: number, lod: number) {
  return phase === 0 ? 'Phase 0' : `Phase ${phase} · LOD ${lod}`;
}

function stripPhasePrefix(title: string) {
  return title.replace(/^Phase \d+(\s*\(LOD \d+\))?:\s*/, '');
}

export default function CurriculumBrowserModal({
  isOpen,
  onClose,
  onSelectNode,
  onSelectCountry,
}: CurriculumBrowserModalProps) {
  const [activePhaseIdx, setActivePhaseIdx] = useState(0);
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    searchRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;

    const features = Object.values(FEATURE_REGISTRY)
      .filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.mechanism_notes.toLowerCase().includes(q) ||
          f.causal_chain.consequence.toLowerCase().includes(q)
      )
      .slice(0, 12);

    const anchors = Object.values(HISTORICAL_ANCHOR_REGISTRY)
      .filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.terrain_link.toLowerCase().includes(q) ||
          a.causal_chain.consequence.toLowerCase().includes(q)
      )
      .slice(0, 12);

    const countries = Object.values(COUNTRY_DOSSIER_REGISTRY).filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.iso3.toLowerCase().includes(q) ||
        c.economy_ecology_link.toLowerCase().includes(q)
    );

    return { features, anchors, countries };
  }, [query]);

  if (!isOpen) return null;

  const activeModule = ALL_EARTH_MODULES[activePhaseIdx] || ALL_EARTH_MODULES[0];
  const pickNode = (id: string) => {
    onSelectNode(id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[rgba(5,11,26,0.86)] flex items-stretch md:items-center justify-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="globe-curriculum-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[1080px] md:max-h-[88vh] bg-[#071630] md:border border-[rgba(224,208,171,0.2)] flex flex-col overflow-hidden text-[#f4ecd8] motion-safe:animate-[tark-fade-in_200ms_ease-out]">
        <header className="shrink-0 px-5 md:px-7 pt-5 pb-4 border-b border-[rgba(224,208,171,0.12)] flex flex-wrap items-end gap-x-6 gap-y-3">
          <div className="min-w-0 flex-1 basis-[320px]">
            <p className={kicker}>Curriculum · {ALL_EARTH_MODULES.length} phases</p>
            <h2 id="globe-curriculum-title" className="font-serif font-medium text-[26px] leading-tight mt-1">
              From planetary physics to country dossiers
            </h2>
          </div>
          <label className="flex items-center gap-2 h-10 max-md:h-11 w-full md:w-[320px] px-3 bg-[#050b1a] border border-[rgba(224,208,171,0.2)] focus-within:border-[#e0d0ab]">
            <Search className="w-4 h-4 text-[#8fa0b8] shrink-0" aria-hidden="true" />
            <span className="sr-only">Search the curriculum</span>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Monsoon, Indus, Khyber, IND…"
              className="flex-1 min-w-0 bg-transparent text-[14px] text-[#f4ecd8] placeholder:text-[#6e7d94] focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close curriculum"
            className="absolute md:static top-4 right-4 w-10 h-10 rounded-[7px] border border-[rgba(224,208,171,0.18)] text-[#b5c1d1] hover:text-[#f4ecd8] inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e0d0ab]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {!searchResults && (
            <nav
              aria-label="Phases"
              className="shrink-0 md:w-[290px] md:border-r border-b md:border-b-0 border-[rgba(224,208,171,0.12)] md:py-3 overflow-x-auto md:overflow-y-auto custom-scrollbar"
            >
              <ol className="flex md:flex-col">
                {ALL_EARTH_MODULES.map((mod, idx) => {
                  const active = idx === activePhaseIdx;
                  return (
                    <li key={mod.module_id} className="shrink-0">
                      <button
                        type="button"
                        aria-current={active ? 'true' : undefined}
                        onClick={() => setActivePhaseIdx(idx)}
                        className={`w-full text-left px-5 md:px-6 py-3 md:py-3.5 cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#e0d0ab] ${
                          active
                            ? 'bg-[rgba(224,208,171,0.08)] md:shadow-[inset_2px_0_0_#e0d0ab] max-md:shadow-[inset_0_-2px_0_#e0d0ab]'
                            : 'hover:bg-[rgba(224,208,171,0.04)]'
                        }`}
                      >
                        <span className={`block font-sans text-[11px] ${active ? 'text-[#e0d0ab]' : 'text-[#6e7d94]'}`}>
                          {phaseLabel(mod.phase, mod.lod)}
                        </span>
                        <span
                          className={`hidden md:block text-[14px] leading-snug mt-1 ${
                            active ? 'text-[#f4ecd8]' : 'text-[#b5c1d1]'
                          }`}
                        >
                          {stripPhasePrefix(mod.title)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain px-5 md:px-8 py-5">
            {searchResults ? (
              <div className="space-y-7 max-w-[760px]">
                {searchResults.countries.length > 0 && (
                  <section>
                    <h3 className={`${kicker} mb-1`}>Country dossiers · {searchResults.countries.length}</h3>
                    {searchResults.countries.map((c) => (
                      <button
                        key={c.iso3}
                        type="button"
                        onClick={() => {
                          onSelectCountry(c.iso3);
                          onClose();
                        }}
                        className={resultRow}
                      >
                        <span className="flex items-baseline gap-2">
                          <span className="font-serif text-[18px] group-hover:text-[#e0d0ab]">{c.name}</span>
                          <span className="font-sans text-[11px] text-[#8fa0b8]">{c.iso3}</span>
                        </span>
                        <span className="block font-serif text-[14px] text-[#b5c1d1] mt-1 line-clamp-2">
                          {c.economy_ecology_link}
                        </span>
                      </button>
                    ))}
                  </section>
                )}

                {searchResults.anchors.length > 0 && (
                  <section>
                    <h3 className={`${kicker} mb-1`}>Passes, straits &amp; anchors · {searchResults.anchors.length}</h3>
                    {searchResults.anchors.map((a) => (
                      <button key={a.id} type="button" onClick={() => pickNode(a.id)} className={resultRow}>
                        <span className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-[#e0d0ab] shrink-0" aria-hidden="true" />
                          <span className="font-serif text-[18px] group-hover:text-[#e0d0ab]">{a.title}</span>
                        </span>
                        <span className="block font-serif text-[14px] text-[#b5c1d1] mt-1 line-clamp-2">
                          {a.terrain_link}
                        </span>
                      </button>
                    ))}
                  </section>
                )}

                {searchResults.features.length > 0 && (
                  <section>
                    <h3 className={`${kicker} mb-1`}>Features · {searchResults.features.length}</h3>
                    {searchResults.features.map((f) => (
                      <button key={f.id} type="button" onClick={() => pickNode(f.id)} className={resultRow}>
                        <span className="flex items-baseline gap-2">
                          <span className="font-serif text-[18px] group-hover:text-[#e0d0ab]">{f.name}</span>
                          <span className="font-sans text-[11px] text-[#5fc4d4]">{f.layer.replace(/_/g, ' ')}</span>
                        </span>
                        <span className="block font-serif text-[14px] text-[#b5c1d1] mt-1 line-clamp-2">
                          {f.mechanism_notes}
                        </span>
                      </button>
                    ))}
                  </section>
                )}

                {searchResults.countries.length === 0 &&
                  searchResults.anchors.length === 0 &&
                  searchResults.features.length === 0 && (
                    <p className="py-10 text-[14px] text-[#8fa0b8]">
                      Nothing matches “{query}”. Try a river, strait, pass or a three-letter country code.
                    </p>
                  )}
              </div>
            ) : (
              <div className="max-w-[760px]">
                <p className={kicker}>{phaseLabel(activeModule.phase, activeModule.lod)}</p>
                <h3 className="font-serif font-medium text-[24px] leading-tight mt-1">
                  {stripPhasePrefix(activeModule.title)}
                </h3>
                {activeModule.subtitle && (
                  <p className="font-serif text-[16px] leading-[1.5] text-[#b5c1d1] mt-2">{activeModule.subtitle}</p>
                )}

                <div className="mt-6 space-y-8">
                  {activeModule.sections.map((sec) => (
                    <section key={sec.id} className="pt-5 border-t border-[rgba(224,208,171,0.12)]">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h4 className="text-[16px] font-semibold tracking-[-0.01em]">{sec.title}</h4>
                        <span
                          className={`font-sans text-[11px] ${
                            sec.persistence === 'permanent_geometry' ? 'text-[#e0d0ab]' : 'text-[#5fc4d4]'
                          }`}
                        >
                          {sec.persistence === 'permanent_geometry' ? 'Permanent geometry' : 'Dynamic state'}
                        </span>
                      </div>
                      <p className="font-serif text-[15px] leading-[1.55] text-[#b5c1d1] mt-2">{sec.summary}</p>
                      <div className="mt-4 space-y-5">
                        {sec.causal_chains.map((cc) => (
                          <div key={cc.title}>
                            <div className="font-serif font-medium text-[17px] text-[#f4ecd8]">{cc.title}</div>
                            <ol className="mt-2 grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-2.5">
                              {(
                                [
                                  ['Driver', cc.chain.primary_planetary_driver],
                                  ['Mechanism', cc.chain.regional_mechanism],
                                  ['Local feature', cc.chain.local_derivative_feature],
                                  ['Consequence', cc.chain.consequence],
                                ] as const
                              ).map(([label, text], i) => (
                                <li key={label} className="grid grid-cols-[22px_1fr] gap-x-2">
                                  <span
                                    className={`font-sans text-[11px] pt-0.5 ${
                                      i === 3 ? 'text-[#e0d0ab]' : 'text-[#5fc4d4]'
                                    }`}
                                  >
                                    {String(i + 1).padStart(2, '0')}
                                  </span>
                                  <div>
                                    <div className="font-sans text-[12px] text-[#8fa0b8]">
                                      {label}
                                    </div>
                                    <p className="font-serif text-[14px] leading-[1.5] text-[#f4ecd8] mt-0.5">{text}</p>
                                  </div>
                                </li>
                              ))}
                            </ol>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>

                {(activeModule.features.length > 0 || activeModule.historical_anchors.length > 0) && (
                  <section className="mt-8 pt-5 border-t border-[rgba(224,208,171,0.12)]">
                    <h4 className={`${kicker} mb-3`}>On the globe · open one to fly there</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {activeModule.features.map((f) => (
                        <button key={f.id} type="button" onClick={() => pickNode(f.id)} className={jumpChip}>
                          {f.name}
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                      ))}
                      {activeModule.historical_anchors.map((a) => (
                        <button key={a.id} type="button" onClick={() => pickNode(a.id)} className={jumpChip}>
                          <MapPin className="w-3 h-3" aria-hidden="true" />
                          {a.title}
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
