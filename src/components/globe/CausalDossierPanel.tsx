import React, { useMemo, useState } from 'react';
import { X, MapPin, Footprints, ArrowUpRight } from 'lucide-react';
import type {
  CausalChainStep,
  CausalEdge,
  CountryCausalDossier,
  HistoricalAnchor,
  SpatialFeature,
} from '../../types/earthSystems';
import { COUNTRY_DOSSIER_REGISTRY } from '../../data/earth-systems';
import { LinkedText } from './conceptLinks';
import {
  LAYER_META,
  countryName,
  describeAnchorKind,
  describeFeatureKind,
  formatLatLon,
  nodeLayer,
  nodeName,
  shortName,
  stateLabel,
} from './globeLenses';

interface CausalDossierPanelProps {
  /** Closes the reading: a question about this place. */
  question?: React.ReactNode;
  selectedFeature: SpatialFeature | null;
  selectedAnchor: HistoricalAnchor | null;
  selectedCountry: CountryCausalDossier | null;
  illuminatedEdges: CausalEdge[];
  illuminatedNodeIds: string[];
  onSelectNode: (nodeId: string) => void;
  onSelectCountry: (iso3: string) => void;
  onClearSelection: () => void;
  onStartWalk?: (nodeId: string) => void;
  /** Opens a glossary explainer for a linked term in the chain text. */
  onOpenConcept?: (id: string) => void;
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';
const heading = 'font-sans text-[13px] font-semibold text-[#e0d0ab]';
const section = 'pt-6 mt-6 border-t border-[rgba(224,208,171,0.1)]';

/** The four causal steps, zooming from the whole planet down to the people living with it. */
const STORY: { key: keyof CausalChainStep; scale: string }[] = [
  { key: 'primary_planetary_driver', scale: 'It starts on the planet' },
  { key: 'regional_mechanism', scale: 'Across the region' },
  { key: 'local_derivative_feature', scale: 'At this place' },
  { key: 'consequence', scale: 'What it means for people' },
];

function CausalStory({ chain, onOpenConcept }: { chain: CausalChainStep; onOpenConcept?: (id: string) => void }) {
  return (
    <ol className="relative">
      {STORY.map((step, i) => {
        const isLast = i === STORY.length - 1;
        return (
          <li key={step.key} className="relative grid grid-cols-[18px_1fr] gap-x-3 pb-5 last:pb-0">
            {!isLast && (
              <span aria-hidden="true" className="absolute left-[8px] top-4 bottom-0 w-px bg-[rgba(224,208,171,0.22)]" />
            )}
            <span
              aria-hidden="true"
              className={`relative mt-[7px] w-[9px] h-[9px] rounded-full justify-self-center ${
                isLast ? 'bg-[#e0d0ab]' : 'bg-[#071630] border border-[#5fc4d4]'
              }`}
            />
            <div>
              <p className={`font-sans text-[12px] ${isLast ? 'text-[#e0d0ab]' : 'text-[#8fa0b8]'}`}>{step.scale}</p>
              <p className="font-serif text-[16px] leading-[1.55] text-[#f4ecd8] mt-0.5">
                <LinkedText text={chain[step.key]} onOpen={onOpenConcept} />
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function SeasonSwitch({ states }: { states: Record<string, string> }) {
  const keys = Object.keys(states);
  const [active, setActive] = useState(keys[0]);
  if (keys.length === 0) return null;
  const current = states[active] ?? states[keys[0]];
  return (
    <div>
      {keys.length > 1 && (
        <div className="inline-flex flex-wrap p-0.5 rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.14)]" role="tablist">
          {keys.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={k === active}
              onClick={() => setActive(k)}
              className={`h-8 max-md:h-10 px-3 rounded-[6px] font-sans text-[13px] cursor-pointer motion-safe:transition-colors ${focusRing} ${
                k === active ? 'bg-[#e0d0ab] text-[#050b1a] font-semibold' : 'text-[#b5c1d1] hover:text-[#f4ecd8]'
              }`}
            >
              {stateLabel(k)}
            </button>
          ))}
        </div>
      )}
      <p key={active} className="font-serif text-[16px] leading-[1.55] text-[#f4ecd8] mt-3 motion-safe:animate-[tark-fade-in_200ms_ease-out]">
        {current}
      </p>
    </div>
  );
}

function ConnectedList({ ids, onSelectNode }: { ids: string[]; onSelectNode: (id: string) => void }) {
  const [showAll, setShowAll] = useState(false);
  if (ids.length === 0) return null;
  const shown = showAll ? ids : ids.slice(0, 6);
  return (
    <div>
      <ul className="-mx-2">
        {shown.map((id) => {
          const layer = nodeLayer(id);
          const meta = layer ? LAYER_META[layer] : null;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onSelectNode(id)}
                className={`group w-full flex items-center gap-3 min-h-10 px-2 py-1.5 rounded-[7px] text-left cursor-pointer hover:bg-[rgba(224,208,171,0.06)] ${focusRing}`}
              >
                <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ background: meta?.swatch ?? '#b5c1d1' }} />
                <span className="flex-1 min-w-0">
                  <span className="block font-serif text-[16px] leading-snug text-[#f4ecd8] truncate">{nodeName(id)}</span>
                  {meta && <span className="block font-sans text-[12px] text-[#8fa0b8]">{meta.noun}</span>}
                </span>
                <ArrowUpRight className="w-4 h-4 text-[#6e7d94] group-hover:text-[#e0d0ab] shrink-0" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      {ids.length > 6 && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className={`mt-1 h-8 px-2 -mx-2 rounded-[7px] font-sans text-[13px] text-[#e0d0ab] hover:underline cursor-pointer ${focusRing}`}
        >
          {showAll ? 'Show fewer' : `Show all ${ids.length}`}
        </button>
      )}
    </div>
  );
}

function CountryLinks({ codes, onSelectCountry }: { codes: string[]; onSelectCountry: (iso3: string) => void }) {
  if (codes.length === 0) return null;
  return (
    <p className="font-serif text-[16px] leading-[1.7] text-[#b5c1d1]">
      {codes.map((code, i) => {
        const hasDossier = Boolean(COUNTRY_DOSSIER_REGISTRY[code]);
        const sep = i < codes.length - 1 ? ', ' : '';
        return (
          <React.Fragment key={code}>
            {hasDossier ? (
              <button
                type="button"
                onClick={() => onSelectCountry(code)}
                className={`text-[#f4ecd8] underline decoration-[rgba(224,208,171,0.4)] underline-offset-[3px] hover:decoration-[#e0d0ab] cursor-pointer ${focusRing}`}
              >
                {countryName(code)}
              </button>
            ) : (
              <span>{countryName(code)}</span>
            )}
            {sep}
          </React.Fragment>
        );
      })}
    </p>
  );
}

function FactGrid({ rows }: { rows: { label: string; items: string[] }[] }) {
  const filled = rows.filter((r) => r.items.length > 0);
  return (
    <dl className="grid grid-cols-[96px_1fr] gap-x-4 gap-y-3">
      {filled.map((r) => (
        <React.Fragment key={r.label}>
          <dt className="font-sans text-[13px] text-[#8fa0b8] pt-0.5">{r.label}</dt>
          <dd className="font-serif text-[15px] leading-[1.5] text-[#f4ecd8]">{r.items.join(', ')}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

export default function CausalDossierPanel({
  question,
  selectedFeature,
  selectedAnchor,
  selectedCountry,
  illuminatedNodeIds,
  onSelectNode,
  onSelectCountry,
  onClearSelection,
  onStartWalk,
  onOpenConcept,
}: CausalDossierPanelProps) {
  const activeNodeId = selectedAnchor?.id ?? selectedFeature?.id ?? null;

  const connectedIds = useMemo(
    () => illuminatedNodeIds.filter((id) => id !== activeNodeId),
    [illuminatedNodeIds, activeNodeId]
  );

  let kind = '';
  let title = '';
  let place: string | null = null;
  if (selectedAnchor) {
    kind = describeAnchorKind(selectedAnchor);
    title = shortName(selectedAnchor.title);
    place = formatLatLon(selectedAnchor.coords);
  } else if (selectedFeature) {
    kind = describeFeatureKind(selectedFeature);
    title = shortName(selectedFeature.name);
    const pt = selectedFeature.anchor_coords[Math.floor(selectedFeature.anchor_coords.length / 2)];
    place = pt ? formatLatLon(pt) : 'A planet-wide system';
    if (selectedFeature.persistence !== 'permanent_geometry') place += ' · changes with the seasons';
  } else if (selectedCountry) {
    kind = `Country · ${selectedCountry.macro_realm}`;
    title = selectedCountry.name;
    place = formatLatLon(selectedCountry.centroid);
  }

  const lede =
    selectedAnchor?.terrain_link ?? selectedFeature?.mechanism_notes ?? selectedCountry?.economy_ecology_link ?? '';
  const chain = selectedAnchor?.causal_chain ?? selectedFeature?.causal_chain ?? null;
  const linkedCountries = selectedAnchor?.linked_countries ?? selectedFeature?.linked_countries ?? [];

  return (
    <aside
      data-testid="causal-dossier-panel"
      aria-label={`${title} dossier`}
      className="h-full flex flex-col bg-[#071630] border-t md:border border-[rgba(224,208,171,0.18)] text-[#f4ecd8] motion-safe:animate-[tark-fade-in_200ms_ease-out]"
    >
      <header className="shrink-0 px-5 pt-4 pb-4 border-b border-[rgba(224,208,171,0.1)]">
        <div className="flex items-center justify-between gap-3">
          <p className="font-sans text-[13px] text-[#8fa0b8] truncate">{kind}</p>
          <button
            type="button"
            onClick={onClearSelection}
            aria-label="Close dossier"
            className={`w-9 h-9 -mr-2 shrink-0 rounded-[7px] text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.06)] inline-flex items-center justify-center cursor-pointer ${focusRing}`}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <h2 className="font-serif text-[26px] leading-[1.15] mt-1">{title}</h2>
        {place && (
          <p className="mt-2 font-sans text-[13px] text-[#8fa0b8] inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#5fc4d4]" aria-hidden="true" />
            {place}
          </p>
        )}
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain px-5 py-5">
        {lede && <p className="font-serif text-[18px] leading-[1.5] text-[#f4ecd8]"><LinkedText text={lede} onOpen={onOpenConcept} /></p>}

        {activeNodeId && onStartWalk && (
          <button
            type="button"
            onClick={() => onStartWalk(activeNodeId)}
            className={`mt-4 h-10 max-md:h-11 px-3.5 rounded-[7px] border border-[rgba(224,208,171,0.35)] hover:border-[#e0d0ab] hover:bg-[rgba(224,208,171,0.06)] text-[#e0d0ab] font-sans text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer motion-safe:transition-colors ${focusRing}`}
          >
            <Footprints className="w-4 h-4" aria-hidden="true" />
            Walk it on the globe, step by step
          </button>
        )}

        {chain && (
          <section className={section}>
            <h3 className={`${heading} mb-4`}>Why it's here</h3>
            <CausalStory chain={chain} onOpenConcept={onOpenConcept} />
          </section>
        )}

        {selectedFeature?.dynamic_states && Object.keys(selectedFeature.dynamic_states).length > 0 && (
          <section className={section}>
            <h3 className={`${heading} mb-3`}>How it changes</h3>
            <SeasonSwitch key={selectedFeature.id} states={selectedFeature.dynamic_states} />
          </section>
        )}

        {connectedIds.length > 0 && (
          <section className={section}>
            <h3 className={`${heading} mb-1`}>Lit up with it on the globe</h3>
            <p className="font-sans text-[13px] text-[#8fa0b8] mb-2">Open any of these to follow the chain further.</p>
            <ConnectedList ids={connectedIds} onSelectNode={onSelectNode} />
          </section>
        )}

        {linkedCountries.length > 0 && (
          <section className={section}>
            <h3 className={`${heading} mb-2`}>Where it matters</h3>
            <CountryLinks codes={linkedCountries} onSelectCountry={onSelectCountry} />
          </section>
        )}

        {activeNodeId && question}

        {selectedCountry && !activeNodeId && (
          <>
            <section className={section}>
              <h3 className={`${heading} mb-3`}>What shapes it from outside</h3>
              <FactGrid
                rows={[
                  { label: 'Winds', items: selectedCountry.macro_inputs.wind_belts },
                  { label: 'Currents', items: selectedCountry.macro_inputs.ocean_currents },
                  { label: 'Pressure', items: selectedCountry.macro_inputs.pressure_cells },
                  { label: 'Plates', items: selectedCountry.macro_inputs.tectonic_plates },
                ]}
              />
            </section>

            <section className={section}>
              <h3 className={`${heading} mb-3`}>The land inside</h3>
              <FactGrid
                rows={[
                  { label: 'Ranges', items: selectedCountry.internal_relief_drainage.ranges },
                  { label: 'Passes', items: selectedCountry.internal_relief_drainage.passes },
                  { label: 'Rivers', items: selectedCountry.internal_relief_drainage.rivers_tributaries },
                  { label: 'Plains & coasts', items: selectedCountry.internal_relief_drainage.plains_deserts_islands },
                ]}
              />
            </section>

            {selectedCountry.localized_micro_phenomena.length > 0 && (
              <section className={section}>
                <h3 className={`${heading} mb-3`}>Local weather and hazards</h3>
                <ul className="space-y-2">
                  {selectedCountry.localized_micro_phenomena.map((item) => (
                    <li key={item} className="font-serif text-[15px] leading-[1.5] text-[#f4ecd8] pl-4 relative">
                      <span aria-hidden="true" className="absolute left-0 top-[0.65em] w-1.5 h-1.5 rounded-full bg-[#5fc4d4]" />
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {selectedCountry.historical_memory_anchors.map((hma) => (
              <section key={hma.title} className={section}>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <p className="font-sans text-[12px] text-[#8fa0b8]">History it explains · {hma.era_or_date}</p>
                    <h3 className="font-serif text-[19px] leading-snug mt-0.5">{hma.title}</h3>
                  </div>
                  {hma.linked_anchor_id && (
                    <button
                      type="button"
                      onClick={() => onSelectNode(hma.linked_anchor_id!)}
                      className={`shrink-0 h-8 px-2.5 rounded-[7px] border border-[rgba(224,208,171,0.25)] hover:border-[#e0d0ab] text-[#e0d0ab] font-sans text-[12px] inline-flex items-center gap-1 cursor-pointer ${focusRing}`}
                    >
                      <MapPin className="w-3 h-3" aria-hidden="true" />
                      Show on globe
                    </button>
                  )}
                </div>
                <CausalStory chain={hma.causal_chain} onOpenConcept={onOpenConcept} />
              </section>
            ))}

            <section className={section}>
              <h3 className={`${heading} mb-2`}>Other country dossiers</h3>
              <div className="flex flex-wrap gap-1.5">
                {Object.values(COUNTRY_DOSSIER_REGISTRY)
                  .filter((c) => c.iso3 !== selectedCountry.iso3)
                  .map((c) => (
                    <button
                      key={c.iso3}
                      type="button"
                      onClick={() => onSelectCountry(c.iso3)}
                      className={`h-8 max-md:h-10 px-2.5 rounded-[7px] border border-[rgba(224,208,171,0.18)] hover:border-[#e0d0ab] text-[#b5c1d1] hover:text-[#f4ecd8] font-sans text-[13px] cursor-pointer ${focusRing}`}
                    >
                      {c.name}
                    </button>
                  ))}
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
