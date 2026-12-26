import { Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ALL_EARTH_MODULES, COUNTRY_DOSSIER_REGISTRY, FEATURE_REGISTRY, HISTORICAL_ANCHOR_REGISTRY, getBasinRivers, getRiverTributaries } from '../../data/earth-systems';
import { COUNTRY_ATLAS } from '../../data/earth-systems/country-atlas';
import { ALL_LESSONS } from '../../data/earth-systems/lessons';
import { IOD_INFO, IOD_ORDER } from '../../data/earth-systems/oscillations';
import type { PhenomenonRecord } from '../../data/earth-systems/phenomenaCatalogue';
import type { HistoricalAnchor } from '../../types/earthSystems';
import type { OrographicBarrierKey } from './OrographicCrossSection';
import { PhaseDetail } from './PhaseDial';
import SoilLegend from './SoilLegend';
import { LinkedText } from './conceptLinks';
import { BIOMES } from './globeBiomes';
import { BLOCS, BLOC_BY_KEY, UNSHADED_MEMBERS } from './globeBlocs';
import { questionsFor, readGuesses, type GuessQuestion } from './globeGuesses';
import { LENS_BY_KEY, describeFeatureKind, lensForLayer, nodeLayer, nodeName, type LensKey } from './globeLenses';
import { LESSON_TOPIC, SECTION_TOPIC, THEME_LAYERS, ideasFor } from './globeTopics';
import { CheckRow, FoldRow, OpenRow, PanelShell, SectionHead, SegRow, focusRing, type SegOption } from './globeUi';
import { RIVER_TRACE_CONFIG, ageOf, toggleLayer, yearView, type GlobeView, type RiverTraceKey, type StoryPlace } from './globeView';

const ModernSeriesChart = lazy(() => import('./ModernSeriesChart'));

/** More ideas than this under one heading and they fold away. */
const IDEAS_IN_SIGHT = 8;

const BARRIER_OPTIONS: readonly SegOption<OrographicBarrierKey>[] = [
  { key: 'himalayas', label: 'Himalayas', testId: 'orographic-trigger-himalayas' },
  { key: 'western_ghats', label: 'Western Ghats', testId: 'orographic-trigger-western_ghats' },
  { key: 'andes', label: 'Andes', testId: 'orographic-trigger-andes' },
  { key: 'cascades', label: 'Cascades', testId: 'orographic-trigger-cascades' },
];
const IOD_OPTIONS = IOD_ORDER.map((key) => ({ key, label: IOD_INFO[key].label, testId: `control-iod-${key}` }));

const ANCHOR_KINDS: { type: HistoricalAnchor['anchor_type']; label: string }[] = [
  { type: 'strait', label: 'Straits and canals' },
  { type: 'mountain_pass', label: 'Mountain passes and routes' },
  { type: 'maritime_lane', label: 'Ports and sea lanes' },
  { type: 'civilization_node', label: 'Towns and gateways' },
];
const ANCHORS = Object.values(HISTORICAL_ANCHOR_REGISTRY);

const SECTIONS = ALL_EARTH_MODULES.flatMap((m) => m.sections);
const DOSSIERS = Object.values(COUNTRY_DOSSIER_REGISTRY).sort((a, b) => a.name.localeCompare(b.name));

const ATLAS_COUNTRIES = [...COUNTRY_ATLAS].sort((a, b) => Number(b.group === 'India') - Number(a.group === 'India') || a.name.localeCompare(b.name));

/** The rivers that join a traced one. The Ganga's take in its whole basin, so the Brahmaputra and Meghna count. */
function tributariesOf(river: RiverTraceKey) {
  const { featureId } = RIVER_TRACE_CONFIG[river];
  const basin = FEATURE_REGISTRY[featureId]?.physical_metrics?.basin_id;
  return river === 'ganga' && basin ? getBasinRivers(basin).filter((f) => f.id !== featureId) : getRiverTributaries(featureId);
}

/** The rest of a topic's places. Rivers on the strip and their tributaries, and history's own list, are already in sight. */
function featuresOf(lens: LensKey) {
  if (lens === 'history') return [];
  const listed = new Set(
    lens === 'rivers' ? (Object.keys(RIVER_TRACE_CONFIG) as RiverTraceKey[]).flatMap((k) => [RIVER_TRACE_CONFIG[k].featureId, ...tributariesOf(k).map((t) => t.id)]) : []
  );
  return Object.values(FEATURE_REGISTRY)
    .filter((f) => lensForLayer(f.layer) === lens && !listed.has(f.id))
    .sort((a, b) => nodeName(a.id).localeCompare(nodeName(b.id)));
}

/** A control that is always in sight, under its own name. */
function Control({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="py-3 border-b border-[rgba(224,208,171,0.14)]">
      <p className="mb-2 font-serif text-[18px] leading-snug text-[#f4ecd8]">{label}</p>
      {children}
    </div>
  );
}

function SubHead({ children }: { children: ReactNode }) {
  return <h4 className="mt-3 font-sans text-[13px] font-semibold text-[#b5c1d1]">{children}</h4>;
}

function SliderControl({ label, readout, readoutTestId, testId, min, max, step, value, onChange }: { label: string; readout: string; readoutTestId?: string; testId: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block pt-3 border-b border-[rgba(224,208,171,0.14)]">
      <span className="flex items-baseline justify-between gap-3">
        <span className="font-serif text-[18px] leading-snug text-[#f4ecd8]">{label}</span>
        <span data-testid={readoutTestId} className="font-sans text-[14px] font-semibold text-[#e0d0ab] tabular-nums">
          {readout}
        </span>
      </span>
      <input
        type="range"
        data-testid={testId}
        aria-label={label}
        aria-valuetext={readout}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`block w-full h-11 cursor-pointer [color-scheme:dark] accent-[#e0d0ab] rounded-[6px] ${focusRing}`}
      />
    </label>
  );
}

/** Each link of a chain, from the planet's own machinery down to what it does to people. */
function Chains({ sections }: { sections: typeof SECTIONS }) {
  return sections.map((sec) => (
    <section key={sec.id} className="pt-2 pb-3">
      <SubHead>{sec.title}</SubHead>
      <p className="mt-1 font-serif text-[16px] leading-[1.45] text-[#c9d3e0]">{sec.summary}</p>
      {sec.causal_chains.map((c) => (
        <div key={c.title} className="mt-3">
          <h5 className="font-serif text-[17px] leading-snug text-[#f4ecd8]">{c.title}</h5>
          <ol className="mt-1.5 ml-5 list-decimal space-y-1.5 font-serif text-[16px] leading-[1.45] text-[#c9d3e0] marker:font-sans marker:text-[13px] marker:text-[#a3b1c4]">
            <li>{c.chain.primary_planetary_driver}</li>
            <li>{c.chain.regional_mechanism}</li>
            <li>{c.chain.local_derivative_feature}</li>
            <li className="text-[#f4ecd8]">{c.chain.consequence}</li>
          </ol>
        </div>
      ))}
    </section>
  ));
}

/** One of many to light up. */
function Chip({ label, swatch, on, onClick, testId }: { label: string; swatch?: string; on: boolean; onClick: () => void; testId: string }) {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 px-2.5 py-1.5 rounded-[7px] flex items-center gap-2 text-left font-sans text-[14px] leading-tight cursor-pointer motion-safe:transition-colors ${focusRing} ${on ? 'bg-[#e0d0ab] text-[#050b1a] font-semibold' : 'bg-[#0a2148] text-[#dfe6ef] hover:text-[#f4ecd8]'}`}
    >
      {swatch && <span aria-hidden="true" className="w-3 h-3 rounded-[3px] shrink-0" style={{ background: swatch }} />}
      {label}
    </button>
  );
}

function BlocNote({ bloc }: { bloc: string }) {
  const b = BLOC_BY_KEY[bloc];
  if (!b) return null;
  const unshaded = b.members.filter((m) => UNSHADED_MEMBERS[m]).map((m) => UNSHADED_MEMBERS[m]);
  return (
    <div data-testid="map-bloc-note" className="mt-3">
      <p className="font-sans text-[14px] font-semibold text-[#f4ecd8]">
        {b.full}, {b.members.length} members
      </p>
      <p className="mt-1 font-sans text-[13px] leading-snug text-[#a3b1c4]">
        {b.founded} · {b.seat}
      </p>
      {unshaded.length > 0 && <p className="mt-1 font-sans text-[13px] leading-snug text-[#a3b1c4]">Too small to shade at this scale: {unshaded.join(', ')}</p>}
      <p className="mt-1.5 font-serif text-[16px] leading-snug text-[#dfe6ef]">
        <span className="font-sans text-[14px] font-semibold text-[#fbbf24]">India: </span>
        {b.india}
      </p>
    </div>
  );
}

interface MoreSheetProps {
  view: GlobeView;
  onView: (patch: Partial<GlobeView>) => void;
  phenomena: readonly PhenomenonRecord[];
  volcanoCount: number;
  story: StoryPlace | null;
  onAsk: (q: GuessQuestion) => void;
  onOpenLesson: (id: string, scene?: number) => void;
  onStartWalk: (nodeId: string) => void;
  onSail: () => void;
  /** A phenomenon ('ph_…') or an explainer. */
  onOpenIdea: (id: string) => void;
  onSelectNode: (id: string) => void;
  onOpenAtlas: (iso3: string) => void;
  onSelectCountry: (iso3: string) => void;
  onClose: () => void;
  /** Open at this fold. */
  startAt?: string | null;
}

/** Everything else a topic holds, always in the same order: questions, stories, controls, ideas. */
export default function MoreSheet({ view, onView, phenomena, volcanoCount, story, onAsk, onOpenLesson, onStartWalk, onSail, onOpenIdea, onSelectNode, onOpenAtlas, onSelectCountry, onClose, startAt = null }: MoreSheetProps) {
  const { lens } = view;
  const { low, walkId } = LENS_BY_KEY[lens];
  const [openFold, setOpenFold] = useState<string | null>(startAt);
  // Sent to one part of the sheet: bring it into sight, and again once its chart has loaded
  useEffect(() => {
    if (!startAt) return;
    const show = () => document.getElementById(startAt)?.closest('section')?.scrollIntoView({ block: 'start' });
    show();
    const later = window.setTimeout(show, 350);
    return () => window.clearTimeout(later);
  }, [startAt]);
  // Reading a bar of the chart changes nothing on the globe
  const [seriesYear, setSeriesYear] = useState<number | undefined>(undefined);
  /** One fold open at a time in the whole sheet. */
  const fold = (id: string) => ({ id, open: openFold === id, onToggle: () => setOpenFold((o) => (o === id ? null : id)) });

  const questions = questionsFor(lens);
  const guesses = readGuesses();
  const lessons = ALL_LESSONS.filter((l) => LESSON_TOPIC[l.id] === lens);
  const sections = SECTIONS.filter((s) => SECTION_TOPIC[s.id] === lens);
  const chainCount = sections.reduce((n, s) => n + s.causal_chains.length, 0);
  const hasWalk = nodeLayer(walkId) !== null;
  const ideas = useMemo(() => ideasFor(lens, phenomena), [lens, phenomena]);
  const features = useMemo(() => featuresOf(lens), [lens]);
  const ownLayers = THEME_LAYERS.filter((t) => t.lens === lens);
  const ideaRows = (list: (typeof ideas)[number]['ideas']) => list.map((i) => <OpenRow key={i.id} testId={`idea-${i.id}`} label={i.title} onClick={() => onOpenIdea(i.id)} />);

  const controls = (): ReactNode => {
    switch (lens) {
      case 'land':
        return (
          <>
            <SliderControl label="Mountain height" readout={`${view.height.toFixed(1)}× real`} readoutTestId="readout-z-exaggeration" testId="control-z-exaggeration" min={1} max={25} step={0.5} value={view.height} onChange={(height) => onView({ height })} />
            {ageOf(view) === 'ice' && (
              <SliderControl label="Sea level" readout={`${view.seaLevelM < 0 ? '−' : ''}${Math.abs(view.seaLevelM)} m`} testId="sea-level-slider" min={-120} max={0} step={5} value={view.seaLevelM} onChange={(seaLevelM) => onView({ seaLevelM })} />
            )}
          </>
        );
      case 'rain':
        return (
          <>
            <Control label="Slice through a rain shadow">
              <SegRow
                label="Slice through a rain shadow"
                options={BARRIER_OPTIONS}
                value={view.barrier}
                onChange={(barrier) =>
                  onView(barrier === view.barrier ? { barrier: null, layers: { ...view.layers, orographic: false } } : { barrier, layers: { ...view.layers, orographic: true, wind_belts: true } })
                }
              />
            </Control>
            <FoldRow {...fold('more-modern')} testId="modern-series" label="Climate since 1950">
              <Suspense fallback={<p className="font-sans text-[14px] text-[#b5c1d1]">Loading the chart…</p>}>
                <ModernSeriesChart year={seriesYear} onPickYear={setSeriesYear} />
              </Suspense>
            </FoldRow>
          </>
        );
      case 'ocean':
        return (
          <>
            <Control label={<LinkedText text="Indian Ocean Dipole" onOpen={onOpenIdea} />}>
              <SegRow label="Indian Ocean Dipole" options={IOD_OPTIONS} value={view.iod} onChange={(iod) => onView({ iod })} />
            </Control>
            <FoldRow {...fold('more-phase')} testId="more-phase" label="What this does to India’s rain, and past years">
              <PhaseDetail ensoPhase={view.enso} iodPhase={view.iod} onView={onView} onOpenConcept={onOpenIdea} />
            </FoldRow>
          </>
        );
      case 'rivers': {
        if (!view.river) return null;
        const stemId = RIVER_TRACE_CONFIG[view.river].featureId;
        const tributaries = tributariesOf(view.river);
        return (
          <>
            <OpenRow testId="river-stem" label={`Read about the ${nodeName(stemId)}`} onClick={() => onSelectNode(stemId)} />
            {tributaries.length > 0 && <SubHead>Tributaries of the {nodeName(stemId)}</SubHead>}
            {tributaries.map((t) => (
              <OpenRow key={t.id} testId={`tributary-${t.id}`} label={nodeName(t.id)} onClick={() => onSelectNode(t.id)} />
            ))}
          </>
        );
      }
      case 'biomes':
        return (
          <>
            <FoldRow {...fold('more-biomes')} label="Light up one biome">
              <div role="group" aria-label="Light up one biome" className="grid grid-cols-2 gap-1.5">
                {BIOMES.map((b) => {
                  const on = view.biome === b.num;
                  return <Chip key={b.num} testId={`biome-chip-${b.num}`} label={b.short} swatch={b.colour} on={on} onClick={() => onView(on ? { biome: 0 } : { cover: 'plants', biome: b.num })} />;
                })}
              </div>
            </FoldRow>
            <FoldRow {...fold('more-soil-key')} label="What the soil colours mean">
              <SoilLegend onOpenConcept={onOpenIdea} />
            </FoldRow>
          </>
        );
      case 'people':
        return (
          <>
            <FoldRow {...fold('more-atlas')} label="Country atlas" note={`Look up what ${ATLAS_COUNTRIES.length} countries grow, mine and trade`}>
              {ATLAS_COUNTRIES.map((c) => (
                <OpenRow key={c.iso3} testId={`country-atlas-${c.iso3}`} label={c.name} onClick={() => onOpenAtlas(c.iso3)} />
              ))}
            </FoldRow>
            <FoldRow {...fold('more-dossiers')} testId="more-dossiers" label="How land and water shape a country" note={`${DOSSIERS.length} countries`}>
              {DOSSIERS.map((c) => (
                <OpenRow key={c.iso3} testId={`country-systems-${c.iso3}`} label={c.name} onClick={() => onSelectCountry(c.iso3)} />
              ))}
            </FoldRow>
            <FoldRow {...fold('more-blocs')} testId="more-blocs" label="Light up a group of countries">
              <div role="group" aria-label="Light up a group of countries" className="grid grid-cols-2 gap-1.5">
                {BLOCS.map((b) => {
                  const on = view.bloc === b.key;
                  return <Chip key={b.key} testId={`map-bloc-${b.key}`} label={b.label} on={on} onClick={() => onView({ bloc: on ? '' : b.key })} />;
                })}
              </div>
              <BlocNote bloc={view.bloc} />
            </FoldRow>
          </>
        );
      case 'history':
        return (
          <>
            <FoldRow {...fold('more-anchors')} testId="more-anchors" label="Straits, passes and trade towns" note={`${ANCHORS.length} places`}>
              {ANCHOR_KINDS.map(({ type, label }) => (
                <div key={type}>
                  <SubHead>{label}</SubHead>
                  {ANCHORS.filter((a) => a.anchor_type === type).map((a) => (
                    <OpenRow key={a.id} testId={`anchor-pin-${a.id}`} label={nodeName(a.id)} onClick={() => onSelectNode(a.id)} />
                  ))}
                </div>
              ))}
            </FoldRow>
            <OpenRow testId="history-year-1996" label="1996, the Ganga water treaty" onClick={() => onView(yearView(1996))} />
          </>
        );
    }
  };
  const otherControls = controls();

  return (
    <PanelShell title={`More on ${low}`} testId="more-sheet" closeTestId="more-close" onClose={onClose}>
      {questions.length > 0 && (
        <>
          <SectionHead>Try a question</SectionHead>
          {questions.map((q) => (
            <OpenRow key={q.id} testId={`ask-${q.id}`} label={q.ask} note={guesses[q.id] === undefined ? undefined : 'Answered'} onClick={() => onAsk(q)} />
          ))}
        </>
      )}

      {(lessons.length > 0 || hasWalk || lens === 'ocean' || chainCount > 0) && (
        <>
          <SectionHead>Read a story</SectionHead>
          {lessons.map((l) => {
            const scene = story?.lesson === l.id && story.scene < l.scenes.length ? story.scene : undefined;
            return <OpenRow key={l.id} testId={`open-lesson-${l.id}`} label={l.title} note={scene === undefined ? `${l.minutes} min` : `Scene ${scene + 1} of ${l.scenes.length}`} onClick={() => onOpenLesson(l.id, scene)} />;
          })}
          {hasWalk && <OpenRow testId="start-walk" label={`Walk through: ${nodeName(walkId)}`} note="4 steps" onClick={() => onStartWalk(walkId)} />}
          {lens === 'ocean' && <OpenRow testId="learn-sail" label="Sail it yourself" onClick={onSail} />}
          {chainCount > 0 && (
            <FoldRow {...fold('more-chains')} testId="more-chains" label="Cause and effect, step by step" note={`${chainCount} short chain${chainCount === 1 ? '' : 's'}`}>
              <Chains sections={sections} />
            </FoldRow>
          )}
        </>
      )}

      {(otherControls || ownLayers.length > 0) && (
        <>
          <SectionHead>Other controls</SectionHead>
          {otherControls}
          {ownLayers.length > 0 && (
            <div className="py-1.5 border-b border-[rgba(224,208,171,0.14)]">
              {ownLayers.map((t) => (
                <CheckRow key={t.key} label={t.label} testId={`layer-toggle-${t.key}`} on={view.layers[t.key]} onToggle={() => onView(toggleLayer(view, t.key))} />
              ))}
              {lens === 'land' && (
                <p data-testid="status-tectonics" className="pl-8 pb-1.5 font-sans text-[13px] text-[#a3b1c4]">
                  {view.layers.tectonics ? `Plate boundaries active, with ${volcanoCount.toLocaleString()} volcanoes plotted` : 'Plate boundaries hidden'}
                </p>
              )}
            </div>
          )}
        </>
      )}

      {ideas.length > 0 && (
        <>
          <SectionHead>Ideas in this topic</SectionHead>
          {ideas.length === 1 && ideas[0].ideas.length <= IDEAS_IN_SIGHT
            ? ideaRows(ideas[0].ideas)
            : ideas.map((g, i) => (
                <FoldRow key={g.heading} {...fold(`more-ideas-${lens}-${i}`)} label={ideas.length === 1 ? 'All of them, A to Z' : g.heading} note={`${g.ideas.length} ideas`}>
                  {ideaRows(g.ideas)}
                </FoldRow>
              ))}
        </>
      )}

      {features.length > 0 && (
        <>
          <SectionHead>On the globe</SectionHead>
          <FoldRow {...fold('more-features')} testId="more-features" label="Places and features" note={`${features.length} to read about`}>
            {features.map((f) => (
              <OpenRow key={f.id} testId={`feature-${f.id}`} label={nodeName(f.id)} note={describeFeatureKind(f)} onClick={() => onSelectNode(f.id)} />
            ))}
          </FoldRow>
        </>
      )}
    </PanelShell>
  );
}
