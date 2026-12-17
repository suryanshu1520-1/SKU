import React, { Suspense, lazy } from 'react';
import { LinkedText } from './conceptLinks';
import { ArrowLeft, ArrowUpRight, Eye, Navigation, X } from 'lucide-react';
import type { Concept } from './globeConcepts';
import { conceptTitle } from './globeConcepts';
import { LAYER_META } from './globeLenses';
import { BIOME_BY_NUM } from './globeBiomes';
import { BLOC_BY_KEY } from './globeBlocs';
import type { EarthSystemLayer } from '../../types/earthSystems';

const ExplainerModel = lazy(() => import('./ExplainerModel'));

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';

const KIND_LABEL: Record<Concept['kind'], string> = {
  system: 'How the planet works',
  plate: 'Tectonic plate',
  biome: 'Biome',
  boundary: 'Plate boundary',
  hazard: 'Hazard',
  place: 'Why it is like this here',
  bloc: 'Grouping of countries',
  crop: 'What grows where, and why',
};

/** Each block slides in a beat after the one before, so a new entry reads as a sequence. */
const rise = (i: number): React.CSSProperties => ({ animationDelay: `${60 + i * 55}ms` });
const riseClass = 'motion-safe:animate-[tark-fade-in_360ms_cubic-bezier(0.22,1,0.36,1)_both]';

interface ConceptPanelProps {
  concept: Concept;
  canGoBack: boolean;
  onBack: () => void;
  onClose: () => void;
  onOpen: (id: string) => void;
  onShowLayers: (layers: EarthSystemLayer[]) => void;
  /** Groupings: colour the member countries on the political map. */
  onShowBloc?: (key: string) => void;
  onFly?: (lat: number, lon: number, dist?: number) => void;
  onSelectNode?: (nodeId: string) => void;
}

/**
 * A glossary entry the student can browse like an encyclopaedia: every related idea is a link,
 * and every entry can switch on the layer that shows it on the globe.
 */
export default function ConceptPanel({ concept: c, canGoBack, onBack, onClose, onOpen, onShowLayers, onShowBloc, onFly, onSelectNode }: ConceptPanelProps) {
  const blocKey = c.kind === 'bloc' && BLOC_BY_KEY[c.id.slice(5)] ? c.id.slice(5) : null;
  const swatch = c.kind === 'biome' ? BIOME_BY_NUM[Number(c.id.slice(6))]?.colour : undefined;
  return (
    <aside
      data-testid="concept-panel"
      aria-label={c.title}
      className="h-full flex flex-col bg-[#071630] border-t md:border border-[rgba(224,208,171,0.18)] text-[#f4ecd8] motion-safe:animate-[tark-fade-in_180ms_ease-out]"
    >
      <header className="shrink-0 px-5 pt-4 pb-4 border-b border-[rgba(224,208,171,0.1)]">
        <div className="flex items-center justify-between gap-3">
          {canGoBack ? (
            <button
              type="button"
              onClick={onBack}
              className={`h-9 -ml-2 px-2 rounded-[7px] font-sans text-[13px] text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.06)] inline-flex items-center gap-1.5 cursor-pointer ${focusRing}`}
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Back
            </button>
          ) : (
            <p className="font-sans text-[13px] text-[#8fa0b8]">{KIND_LABEL[c.kind]}</p>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`w-9 h-9 -mr-2 shrink-0 rounded-[7px] text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.06)] inline-flex items-center justify-center cursor-pointer ${focusRing}`}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <h2 className="mt-1 font-serif text-[26px] leading-[1.15] flex items-start gap-2.5">
          {swatch && <span aria-hidden="true" className="mt-2 w-3.5 h-3.5 rounded-[3px] shrink-0" style={{ background: swatch }} />}
          {c.title}
        </h2>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain px-5 py-5">
        <p key={`b-${c.id}`} className={`font-serif text-[17px] leading-[1.55] text-[#f4ecd8] ${riseClass}`} style={rise(0)}>
          <LinkedText text={c.body} onOpen={onOpen} skip={c.id} />
        </p>

        <Suspense fallback={null}>
          <ExplainerModel key={`x-${c.id}`} conceptId={c.id} />
        </Suspense>

        {c.points && c.points.length > 0 && (
          <ul key={`p-${c.id}`} className="mt-4 space-y-2">
            {c.points.map((p, i) => (
              <li key={p} className={`flex gap-2.5 font-serif text-[15px] leading-[1.5] text-[#c9d3e0] ${riseClass}`} style={rise(i + 1)}>
                <span aria-hidden="true" className="mt-[9px] w-1.5 h-1.5 rounded-full bg-[#e0d0ab]/60 shrink-0" />
                <span>
                  <LinkedText text={p} onOpen={onOpen} skip={c.id} />
                </span>
              </li>
            ))}
          </ul>
        )}

        {(c.layers?.length || c.flyTo || c.nodeId || blocKey) && (
          <div className="mt-5 flex flex-wrap gap-2">
            {blocKey && onShowBloc && (
              <button
                type="button"
                data-testid="concept-show-bloc"
                onClick={() => onShowBloc(blocKey)}
                className={`h-10 px-3.5 rounded-[7px] bg-[#e0d0ab] hover:bg-[#f4ecd8] text-[#050b1a] font-sans text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${focusRing}`}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                Light up the members
              </button>
            )}
            {c.layers && c.layers.length > 0 && (
              <button
                type="button"
                data-testid="concept-show-layers"
                onClick={() => onShowLayers(c.layers as EarthSystemLayer[])}
                className={`h-10 px-3.5 rounded-[7px] bg-[#e0d0ab] hover:bg-[#f4ecd8] text-[#050b1a] font-sans text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${focusRing}`}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                Show {c.layers.map((l) => LAYER_META[l].label.toLowerCase()).join(' and ')}
              </button>
            )}
            {c.flyTo && onFly && (
              <button
                type="button"
                onClick={() => onFly(c.flyTo![0], c.flyTo![1], c.flyTo![2])}
                className={`h-10 px-3.5 rounded-[7px] border border-[rgba(224,208,171,0.3)] hover:border-[#e0d0ab] text-[#e0d0ab] font-sans text-[13px] inline-flex items-center gap-1.5 cursor-pointer ${focusRing}`}
              >
                <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                Go there
              </button>
            )}
            {c.nodeId && onSelectNode && (
              <button
                type="button"
                onClick={() => onSelectNode(c.nodeId as string)}
                className={`h-10 px-3.5 rounded-[7px] border border-[rgba(224,208,171,0.3)] hover:border-[#e0d0ab] text-[#e0d0ab] font-sans text-[13px] inline-flex items-center gap-1.5 cursor-pointer ${focusRing}`}
              >
                See the cause and effect
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {c.examAngle && (
          <section key={`e-${c.id}`} data-testid="concept-exam-angle" className={`mt-5 rounded-[8px] border-l-2 border-[#e0d0ab] bg-[rgba(224,208,171,0.06)] px-3.5 py-3 ${riseClass}`} style={rise((c.points?.length ?? 0) + 1)}>
            <h3 className="font-sans text-[13px] font-semibold text-[#e0d0ab]">How the exam asks it</h3>
            <p className="mt-1 font-serif text-[15px] leading-[1.5] text-[#dfe6ef]">{c.examAngle}</p>
          </section>
        )}

        {c.related.length > 0 && (
          <section className="pt-6 mt-6 border-t border-[rgba(224,208,171,0.1)]">
            <h3 className="font-sans text-[13px] font-semibold text-[#e0d0ab]">{c.kind === 'biome' ? 'The systems that make it' : 'Read next'}</h3>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {c.related.map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    data-testid={`concept-link-${id}`}
                    onClick={() => onOpen(id)}
                    className={`min-h-9 px-3 rounded-full border border-[rgba(95,196,212,0.35)] hover:border-[#5fc4d4] hover:bg-[rgba(95,196,212,0.08)] font-sans text-[13px] text-[#a6e3ee] inline-flex items-center cursor-pointer ${focusRing}`}
                  >
                    {conceptTitle(id)}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {c.sources && c.sources.length > 0 && (
          <section className="pt-5 mt-6 border-t border-[rgba(224,208,171,0.1)]">
            <h3 className="font-sans text-[13px] font-semibold text-[#8fa0b8]">Sources</h3>
            <ul className="mt-1.5 space-y-1">
              {c.sources.map((src) => (
                <li key={src.title} className="font-sans text-[13px] leading-[1.45] text-[#8fa0b8]">
                  {src.url ? (
                    <a href={src.url} target="_blank" rel="noopener noreferrer" className={`underline decoration-[rgba(143,160,184,0.4)] underline-offset-2 hover:text-[#f4ecd8] ${focusRing}`}>
                      {src.title}
                    </a>
                  ) : (
                    src.title
                  )}
                  {src.year ? ` (${src.year})` : ''}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </aside>
  );
}
