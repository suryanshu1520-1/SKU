import PhaseDial from './PhaseDial';
import type { IodPhase } from '../../data/earth-systems/oscillations';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, Footprints, Search, BookOpen } from 'lucide-react';
import { LinkedText } from './conceptLinks';
import type { EarthSystemLayer } from '../../types/earthSystems';
import {
  FEATURE_REGISTRY,
  HISTORICAL_ANCHOR_REGISTRY,
  getRiverTributaries,
} from '../../data/earth-systems';
import { MONTH_NAMES, getMeanItczLatitude, getMonsoonPhase } from './geoMath';
import type { OrographicBarrierKey } from './OrographicCrossSection';
import { LAYER_META, LENSES, LENS_BY_KEY, nodeName, type LensKey } from './globeLenses';
import { BIOMES, BIOME_BY_NUM } from './globeBiomes';

export type EnsoPhase = 'neutral' | 'el_nino' | 'la_nina';

export type RiverTraceKey = 'indus' | 'ganga' | 'yangtze' | 'mekong' | 'nile' | 'amazon';

export const RIVER_TRACE_CONFIG: Record<
  RiverTraceKey,
  { featureId: string; label: string; headwaters: string; mouth: string }
> = {
  indus: {
    featureId: 'feat_river_indus',
    label: 'Indus (5 Trib.)',
    mouth: 'Arabian Sea Delta (Karachi)',
    headwaters: 'Sengge Zangbo / Mt. Kailash (Tibet)',
  },
  ganga: {
    featureId: 'feat_river_ganga',
    label: 'Ganga-GBM',
    mouth: 'Sundarbans Delta (Bay of Bengal)',
    headwaters: 'Gangotri / Devprayag & Tibetan Tsangpo',
  },
  yangtze: {
    featureId: 'feat_river_yangtze',
    label: 'Yangtze',
    mouth: 'East China Sea (Shanghai)',
    headwaters: 'Tanggula Range (Qinghai-Tibet)',
  },
  mekong: {
    featureId: 'feat_river_mekong',
    label: 'Mekong',
    mouth: 'Mekong Delta (South China Sea)',
    headwaters: 'Sanjiangyuan (Eastern Tibet)',
  },
  nile: {
    featureId: 'feat_river_nile',
    label: 'Nile (White/Blue)',
    mouth: 'Rosetta-Damietta Delta (Mediterranean)',
    headwaters: 'Lake Victoria & Lake Tana (Ethiopia)',
  },
  amazon: {
    featureId: 'feat_river_amazon',
    label: 'Amazon',
    mouth: 'Equatorial Atlantic Estuary',
    headwaters: 'Nevado Mismi / Ucayali-Maranon (Andes)',
  },
};

const ENSO_DESCRIPTIONS: Record<EnsoPhase, string> = {
  neutral:
    'Normal years: strong trade winds pile warm water in the western Pacific, and cold water wells up off Peru.',
  el_nino:
    'El Niño: trade winds slacken, the warm pool drifts east toward South America, and the cold upwelling off Peru collapses.',
  la_nina:
    'La Niña: trade winds strengthen, the western warm pool deepens, and cold water surges up along South America.',
};


const BARRIER_OPTIONS = [
  { key: 'himalayas', label: 'Himalayas' },
  { key: 'western_ghats', label: 'Western Ghats' },
  { key: 'andes', label: 'Andes' },
  { key: 'cascades', label: 'Cascades' },
] as const;

const LAYER_TOGGLE_IDS: Record<EarthSystemLayer, string> = {
  relief_bathymetry: 'layer-toggle-relief',
  tectonics: 'layer-toggle-tectonics',
  wind_belts: 'layer-toggle-winds',
  ocean_currents: 'layer-toggle-currents',
  orographic: 'layer-toggle-orographic',
  rivers_basins: 'layer-toggle-rivers',
  historical_chokepoints: 'layer-toggle-anchors',
};

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';
const choiceBase = `h-9 max-md:h-11 px-3 rounded-[7px] text-[13px] border cursor-pointer motion-safe:transition-colors ${focusRing}`;
const choiceIdle =
  'bg-transparent text-[#b5c1d1] border-[rgba(224,208,171,0.18)] hover:border-[rgba(224,208,171,0.45)] hover:text-[#f4ecd8]';
const choiceActive = 'bg-[#e0d0ab] text-[#050b1a] border-[#e0d0ab] font-semibold';

interface GlobeLensDeckProps {
  lens: LensKey;
  onChangeLens: (lens: LensKey) => void;
  layerVisibility: Record<EarthSystemLayer, boolean>;
  onToggleLayer: (layer: EarthSystemLayer) => void;
  zExaggeration: number;
  onChangeZExaggeration: (val: number) => void;
  activeMonth: number;
  onChangeMonth: (month: number) => void;
  ensoPhase: EnsoPhase;
  onChangeEnsoPhase: (phase: EnsoPhase) => void;
  iodPhase: IodPhase;
  onChangeIodPhase: (phase: IodPhase) => void;
  /** Opens “Sail it yourself”. */
  onOpenSail?: () => void;
  onOpenPhenomena?: () => void;
  activeOrographicBarrier: OrographicBarrierKey | null;
  onTriggerOrographic: (barrier: OrographicBarrierKey) => void;
  activeRiverKey: RiverTraceKey | null;
  onTriggerRiverTrace: (riverKey: RiverTraceKey) => void;
  selectedNodeId: string | null;
  onSelectAnchor: (anchorId: string) => void;
  onStartWalk: (nodeId: string) => void;
  volcanoCount: number;
  /** Biomes lens: which biome is in focus (0 = all), and opening a glossary entry. */
  biomeFocus?: number;
  onBiomeFocus?: (num: number) => void;
  onOpenConcept?: (id: string) => void;
  /** Bumped when a reading drawer (e.g. a lesson) opens: fold the card for now without remembering it. */
  foldNonce?: number;
}

const CARD_KEY = 'tark.globe.lensCardOpen';
function readCardOpen(): boolean {
  if (typeof window === 'undefined') return true;
  const saved = window.localStorage?.getItem(CARD_KEY);
  // Phones start folded so the globe is the first thing seen
  return saved === null ? window.innerWidth >= 768 : saved === '1';
}

/**
 * The lens deck: a row of questions and, above it, one card that explains what the globe is
 * showing for that question and offers a single thing to change.
 */
export default function GlobeLensDeck({
  lens,
  onChangeLens,
  layerVisibility,
  onToggleLayer,
  zExaggeration,
  onChangeZExaggeration,
  activeMonth,
  onChangeMonth,
  ensoPhase,
  onChangeEnsoPhase,
  iodPhase,
  onChangeIodPhase,
  onOpenSail,
  onOpenPhenomena,
  activeOrographicBarrier,
  onTriggerOrographic,
  activeRiverKey,
  onTriggerRiverTrace,
  selectedNodeId,
  onSelectAnchor,
  onStartWalk,
  volcanoCount,
  biomeFocus = 0,
  onBiomeFocus,
  onOpenConcept,
  foldNonce = 0,
}: GlobeLensDeckProps) {
  // The card remembers being folded: switching lens updates it but never forces it open
  const [isCardOpen, setIsCardOpenState] = useState(readCardOpen);
  // One reading surface at a time: a lesson opening folds the card (not persisted)
  useEffect(() => {
    if (foldNonce > 0) setIsCardOpenState(false);
  }, [foldNonce]);
  const setIsCardOpen = useCallback((open: boolean) => {
    setIsCardOpenState(open);
    try {
      window.localStorage?.setItem(CARD_KEY, open ? '1' : '0');
    } catch {
      /* private mode */
    }
  }, []);
  const [anchorSearch, setAnchorSearch] = useState('');
  const def = LENS_BY_KEY[lens];

  const meanItcz = useMemo(() => getMeanItczLatitude(activeMonth), [activeMonth]);
  const monsoonPhase = useMemo(() => getMonsoonPhase(activeMonth), [activeMonth]);

  const activeRiverTrace = useMemo(() => {
    if (!activeRiverKey) return null;
    const cfg = RIVER_TRACE_CONFIG[activeRiverKey];
    const stem = FEATURE_REGISTRY[cfg.featureId];
    if (!stem) return null;
    const tributaries =
      activeRiverKey === 'ganga' && stem.physical_metrics?.basin_id
        ? Object.values(FEATURE_REGISTRY).filter(
            (f) =>
              f.layer === 'rivers_basins' &&
              f.physical_metrics?.basin_id === stem.physical_metrics?.basin_id &&
              f.id !== stem.id
          )
        : getRiverTributaries(cfg.featureId);
    return { cfg, stem, tributaries };
  }, [activeRiverKey]);

  const anchors = useMemo(() => {
    const list = Object.values(HISTORICAL_ANCHOR_REGISTRY);
    const q = anchorSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((a) => a.title.toLowerCase().includes(q) || a.anchor_type.toLowerCase().includes(q));
  }, [anchorSearch]);

  const walkAvailable = Boolean(FEATURE_REGISTRY[def.walkId] || HISTORICAL_ANCHOR_REGISTRY[def.walkId]);
  const monthName = MONTH_NAMES[activeMonth - 1] ?? `Month ${activeMonth}`;
  const itczText = meanItcz >= 0 ? `${meanItcz.toFixed(1)}° N` : `${Math.abs(meanItcz).toFixed(1)}° S`;

  const renderControl = () => {
    switch (lens) {
      case 'land':
        return (
          <div className="space-y-2.5">
            <label className="block">
              <span className="flex items-baseline justify-between text-[13px] text-[#b5c1d1]">
                Stretch the mountains to read the relief
                <span data-testid="readout-z-exaggeration" className="text-[#e0d0ab] font-semibold tabular-nums">
                  {zExaggeration.toFixed(1)}×
                </span>
              </span>
              <input
                data-testid="control-z-exaggeration"
                aria-label="Relief exaggeration"
                type="range"
                min={1}
                max={25}
                step={0.5}
                value={zExaggeration}
                onChange={(e) => onChangeZExaggeration(parseFloat(e.target.value))}
                className="w-full mt-1.5 accent-[#e0d0ab] cursor-pointer"
              />
            </label>
            <p data-testid="status-tectonics" className="text-[13px] text-[#8fa0b8]">
              {layerVisibility.tectonics
                ? `Plate boundaries active, with ${volcanoCount.toLocaleString()} volcanoes plotted`
                : 'Plate boundaries hidden'}
            </p>
          </div>
        );
      case 'rain':
        return (
          <div className="space-y-3">
            <label className="block">
              <span className="text-[13px] text-[#b5c1d1]">Pick a month</span>
              <input
                data-testid="control-month-slider"
                aria-label="Month"
                type="range"
                min={1}
                max={12}
                step={1}
                value={activeMonth}
                onChange={(e) => onChangeMonth(parseInt(e.target.value, 10))}
                className="w-full mt-1.5 accent-[#0194a8] cursor-pointer"
              />
            </label>
            <p data-testid="readout-month-state" className="font-serif text-[16px] leading-snug text-[#f4ecd8]">
              <span className="font-semibold">{monthName}</span>
              <span className="text-[#b5c1d1]"> · rain belt (ITCZ) at {itczText} · </span>
              <span
                className={
                  monsoonPhase === 'SW Summer Monsoon'
                    ? 'text-[#34d399]'
                    : monsoonPhase === 'NE Winter Monsoon'
                    ? 'text-[#5fc4d4]'
                    : 'text-[#e0d0ab]'
                }
              >
                {monsoonPhase}
              </span>
            </p>
            <div>
              <p className="text-[13px] text-[#b5c1d1] mb-1.5">See a rain shadow in cross-section</p>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mountain barrier">
                {BARRIER_OPTIONS.map((b) => {
                  const active = activeOrographicBarrier === b.key;
                  return (
                    <button
                      key={b.key}
                      type="button"
                      data-testid={`orographic-trigger-${b.key}`}
                      aria-pressed={active}
                      onClick={() => onTriggerOrographic(b.key)}
                      className={`${choiceBase} ${active ? choiceActive : choiceIdle}`}
                    >
                      {b.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      case 'ocean':
        return (
          <div className="space-y-2.5">
            <p data-testid="readout-enso-state" className="font-serif text-[15px] leading-snug text-[#f4ecd8]">
              {ENSO_DESCRIPTIONS[ensoPhase]}
            </p>
            <PhaseDial
              ensoPhase={ensoPhase}
              onChangeEnsoPhase={onChangeEnsoPhase}
              iodPhase={iodPhase}
              onChangeIodPhase={onChangeIodPhase}
              onOpenConcept={onOpenConcept}
            />
            {onOpenSail && (
              <button
                type="button"
                data-testid="sail-open"
                onClick={onOpenSail}
                className={`w-full text-left rounded-[8px] border border-[#eca058]/40 bg-[#eca058]/10 hover:bg-[#eca058]/15 px-3 py-2.5 cursor-pointer ${focusRing}`}
              >
                <span className="block font-sans text-[12px] font-semibold uppercase tracking-[0.08em] text-[#eca058]">Sail it yourself</span>
                <span className="block mt-0.5 font-serif text-[15px] leading-snug text-[#f4ecd8]">Steer a caravel on the real winds. Can you get it home?</span>
              </button>
            )}
            {onOpenPhenomena && (
              <button
                type="button"
                data-testid="phenomena-open"
                onClick={onOpenPhenomena}
                className={`font-sans text-[13px] text-[#7fd6e4] hover:underline underline-offset-2 cursor-pointer ${focusRing}`}
              >
                Gyres, monsoons, solar storms: all named phenomena
              </button>
            )}
          </div>
        );
      case 'rivers':
        return (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="River basin">
              {(Object.keys(RIVER_TRACE_CONFIG) as RiverTraceKey[]).map((key) => {
                const active = activeRiverKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    data-testid={`river-trace-${key}`}
                    aria-pressed={active}
                    onClick={() => onTriggerRiverTrace(key)}
                    className={`${choiceBase} ${active ? choiceActive : choiceIdle}`}
                  >
                    {RIVER_TRACE_CONFIG[key].label.replace(/\s*\(.*\)/, '')}
                  </button>
                );
              })}
            </div>
            <div data-testid="readout-river-trace" className="font-serif text-[15px] leading-relaxed text-[#b5c1d1]">
              {activeRiverTrace ? (
                <p>
                  The <span className="text-[#f4ecd8] font-semibold">{nodeName(activeRiverTrace.stem.id)}</span>{' '}
                  reaches the sea at {activeRiverTrace.cfg.mouth}. Upstream it gathers{' '}
                  {activeRiverTrace.tributaries.length > 0
                    ? activeRiverTrace.tributaries.map((t) => nodeName(t.id)).join(', ')
                    : 'its trunk tributaries'}
                  , and it rises at {activeRiverTrace.cfg.headwaters}.
                </p>
              ) : (
                <p>Pick a river to follow it from its mouth back to its source.</p>
              )}
            </div>
          </div>
        );
      case 'biomes':
        return (
          <div className="space-y-2.5">
            <p className="text-[13px] text-[#b5c1d1]">Tap a biome to light it up and read what makes it.</p>
            <div className="grid grid-cols-2 gap-1" role="group" aria-label="Biomes">
              {BIOMES.map((b) => {
                const active = biomeFocus === b.num;
                return (
                  <button
                    key={b.num}
                    type="button"
                    data-testid={`biome-chip-${b.num}`}
                    aria-pressed={active}
                    onClick={() => {
                      onBiomeFocus?.(active ? 0 : b.num);
                      if (!active) onOpenConcept?.(`biome-${b.num}`);
                    }}
                    className={`min-h-9 max-md:min-h-11 px-2 rounded-[6px] text-left text-[13px] leading-tight inline-flex items-center gap-2 cursor-pointer motion-safe:transition-colors ${focusRing} ${
                      active ? 'bg-[rgba(224,208,171,0.14)] text-[#f4ecd8] font-semibold' : 'text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.06)]'
                    }`}
                  >
                    <span aria-hidden="true" className="w-3 h-3 rounded-[3px] shrink-0" style={{ background: b.colour }} />
                    {b.short}
                  </button>
                );
              })}
            </div>
            {biomeFocus > 0 && BIOME_BY_NUM[biomeFocus] && (
              <button
                type="button"
                onClick={() => onOpenConcept?.(`biome-${biomeFocus}`)}
                className={`w-full h-9 rounded-[7px] text-[13px] text-[#e0d0ab] border border-[rgba(224,208,171,0.3)] hover:border-[#e0d0ab] inline-flex items-center justify-center gap-1.5 cursor-pointer ${focusRing}`}
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                Why {BIOME_BY_NUM[biomeFocus].short.toLowerCase()} here?
              </button>
            )}
          </div>
        );
      case 'history':
        return (
          <div className="space-y-2">
            <label className="flex items-center gap-2 h-9 max-md:h-11 px-2.5 rounded-[7px] bg-[#050b1a] border border-[rgba(224,208,171,0.16)] focus-within:border-[#e0d0ab]">
              <Search className="w-3.5 h-3.5 text-[#8fa0b8] shrink-0" aria-hidden="true" />
              <span className="sr-only">Find a pass or strait</span>
              <input
                type="text"
                value={anchorSearch}
                onChange={(e) => setAnchorSearch(e.target.value)}
                placeholder="Find a pass or strait"
                className="flex-1 min-w-0 bg-transparent text-[13px] text-[#f4ecd8] placeholder:text-[#6e7d94] focus:outline-none"
              />
            </label>
            <div className="flex flex-wrap gap-1.5 max-h-[104px] overflow-y-auto custom-scrollbar pr-0.5">
              {anchors.map((a) => {
                const active = selectedNodeId === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    data-testid={`anchor-pin-${a.id}`}
                    aria-pressed={active}
                    onClick={() => onSelectAnchor(a.id)}
                    className={`h-8 max-md:h-10 px-2.5 rounded-[7px] text-[12px] border cursor-pointer motion-safe:transition-colors ${focusRing} ${
                      active ? choiceActive : choiceIdle
                    }`}
                  >
                    {nodeName(a.id)}
                  </button>
                );
              })}
              {anchors.length === 0 && (
                <span className="text-[13px] text-[#8fa0b8]">Nothing matches “{anchorSearch}”.</span>
              )}
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="relative md:static w-full flex flex-col items-stretch gap-2">
      {/* The lens card: what you're seeing, and one thing to try */}
      {isCardOpen ? (
        <section
          key={lens}
          aria-label={def.question}
          data-testid="globe-lens-card"
          className="pointer-events-auto w-full md:absolute md:left-0 md:top-0 md:w-[340px] md:max-h-[calc(100%-64px)] md:overflow-y-auto custom-scrollbar bg-[#071630]/95 backdrop-blur-sm border border-[rgba(224,208,171,0.18)] rounded-[10px] text-[#f4ecd8] max-md:max-h-[46vh] max-md:overflow-y-auto motion-safe:animate-[tark-fade-in_220ms_ease-out]"
        >
          <header className="flex items-start gap-3 px-4 pt-3.5">
            <div className="flex-1 min-w-0">
              <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em]" style={{ color: def.swatch }}>
                {def.short}
              </p>
              <h2 className="mt-0.5 font-serif text-[20px] leading-tight">{def.question}</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsCardOpen(false)}
              aria-label="Fold the explanation away"
              aria-expanded={true}
              title="Fold away (stays folded until you open it)"
              className={`w-8 h-8 -mr-1.5 shrink-0 rounded-[7px] text-[#8fa0b8] hover:text-[#f4ecd8] inline-flex items-center justify-center cursor-pointer ${focusRing}`}
            >
              <ChevronDown className="w-4 h-4 rotate-180" aria-hidden="true" />
            </button>
          </header>
          <p className="px-4 mt-1 font-serif text-[15px] leading-relaxed text-[#b5c1d1] max-w-[60ch]">
            <LinkedText text={def.seeing} onOpen={onOpenConcept} />
          </p>

          <div className="px-4 pt-3 pb-3">{renderControl()}</div>

          <footer className="px-4 pt-2.5 pb-3 border-t border-[rgba(224,208,171,0.1)]">
            <p className="font-sans text-[12px] text-[#8fa0b8] mb-1">On the globe</p>
            <div className="grid grid-cols-2 gap-x-1 gap-y-0.5" role="group" aria-label="Layers in this view">
              {def.layers.map((layer) => {
                const on = layerVisibility[layer];
                const meta = LAYER_META[layer];
                return (
                  <button
                    key={layer}
                    type="button"
                    data-testid={LAYER_TOGGLE_IDS[layer]}
                    aria-pressed={on}
                    onClick={() => onToggleLayer(layer)}
                    title={on ? `Hide ${meta.label}` : `Show ${meta.label}`}
                    className={`min-h-8 max-md:min-h-10 px-2 rounded-[6px] text-[13px] text-left leading-tight inline-flex items-center gap-2 cursor-pointer motion-safe:transition-colors ${focusRing} ${
                      on ? 'text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.06)]' : 'text-[#6e7d94] hover:text-[#b5c1d1]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: on ? meta.swatch : 'transparent', border: `1.5px solid ${meta.swatch}` }}
                    />
                    {meta.label}
                  </button>
                );
              })}
            </div>
            {walkAvailable && (
              <button
                type="button"
                onClick={() => onStartWalk(def.walkId)}
                className={`mt-2.5 w-full h-9 max-md:h-11 px-3 rounded-[7px] text-[13px] text-[#e0d0ab] border border-[rgba(224,208,171,0.3)] hover:border-[#e0d0ab] hover:bg-[rgba(224,208,171,0.06)] inline-flex items-center justify-center gap-1.5 cursor-pointer motion-safe:transition-colors ${focusRing}`}
              >
                <Footprints className="w-3.5 h-3.5" aria-hidden="true" />
                Walk through: {nodeName(def.walkId)}
              </button>
            )}
          </footer>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setIsCardOpen(true)}
          aria-expanded={false}
          data-testid="globe-lens-card-open"
          className={`pointer-events-auto self-center md:absolute md:left-0 md:top-0 max-w-[340px] h-10 px-3.5 rounded-[10px] bg-[#071630]/95 border border-[rgba(224,208,171,0.18)] text-[13px] text-[#f4ecd8] inline-flex items-center gap-2 cursor-pointer hover:border-[rgba(224,208,171,0.4)] ${focusRing}`}
        >
          <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ background: def.swatch }} />
          <span className="font-serif text-[15px] truncate">{def.question}</span>
          <ChevronDown className="w-4 h-4 shrink-0 text-[#8fa0b8]" aria-hidden="true" />
        </button>
      )}

      {/* The question rail */}
      <nav
        aria-label="Choose a question"
        className="pointer-events-auto self-center max-w-full flex items-center gap-1 p-1 rounded-[10px] bg-[#071630] border border-[rgba(224,208,171,0.18)] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {LENSES.map((l) => {
          const active = l.key === lens;
          return (
            <button
              key={l.key}
              type="button"
              data-testid={`globe-lens-${l.key}`}
              aria-pressed={active}
              title={l.question}
              onClick={() => onChangeLens(l.key)}
              className={`shrink-0 h-9 max-md:h-11 px-3.5 rounded-[7px] text-[13px] inline-flex items-center gap-2 cursor-pointer motion-safe:transition-colors ${focusRing} ${
                active
                  ? 'bg-[#e0d0ab] text-[#050b1a] font-semibold'
                  : 'text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.06)]'
              } ${l.key === 'all' ? 'md:ml-1' : ''}`}
            >
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full"
                style={{ background: active ? '#050b1a' : l.swatch }}
              />
              {l.short}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
