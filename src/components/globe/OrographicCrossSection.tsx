import React from 'react';
import { X } from 'lucide-react';
import type { OrographicProfile } from './geoMath';
import type { SpatialFeature } from '../../types/earthSystems';
import { LinkedText } from './conceptLinks';

export type OrographicBarrierKey = 'himalayas' | 'western_ghats' | 'andes' | 'cascades';

export const BARRIER_FEATURE_IDS: Record<OrographicBarrierKey, string> = {
  himalayas: 'feat_himalayas_barrier',
  western_ghats: 'feat_western_ghats_barrier',
  andes: 'feat_andes_barrier',
  cascades: 'feat_cascades_barrier',
};

interface OrographicCrossSectionProps {
  activeBarrier: OrographicBarrierKey;
  profiles: Record<string, OrographicProfile> | undefined;
  feature?: SpatialFeature;
  onSelectBarrier: (key: OrographicBarrierKey) => void;
  onClose: () => void;
  /** Opens a glossary explainer (adiabatic, rain shadow…) from the text below the chart. */
  onOpenConcept?: (id: string) => void;
}

const BARRIER_LABELS: Record<OrographicBarrierKey, { short: string; wind: string; shadow: string }> = {
  himalayas: {
    short: 'Himalayas',
    wind: 'Bay of Bengal SW Monsoon',
    shadow: 'Tibetan Plateau / Taklamakan',
  },
  western_ghats: {
    short: 'Western Ghats',
    wind: 'Arabian Sea SW Monsoon',
    shadow: 'Deccan Rain Shadow',
  },
  andes: {
    short: 'Andes',
    wind: 'E · Gran Chaco / SALLJ',
    shadow: 'W · Atacama / Pacific',
  },
  cascades: {
    short: 'Cascades',
    wind: 'Pacific Westerlies',
    shadow: 'Columbia Basin / Great Basin',
  },
};

export default function OrographicCrossSection({
  activeBarrier,
  profiles,
  feature,
  onSelectBarrier,
  onClose,
  onOpenConcept,
}: OrographicCrossSectionProps) {
  const profile = profiles?.[activeBarrier];
  const samples = profile?.samples ?? [];
  const meta = BARRIER_LABELS[activeBarrier];

  // SVG coordinate space
  const width = 460;
  const height = 164;
  const padL = 42;
  const padR = 16;
  const padT = 24;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxDist = samples.length > 0 ? Math.max(...samples.map((s) => s.dist_km), 1) : 100;
  const rawMinElev = samples.length > 0 ? Math.min(...samples.map((s) => s.elev_m), 0) : 0;
  const minElev = Math.min(0, rawMinElev);
  const maxElev = samples.length > 0 ? Math.max(...samples.map((s) => s.elev_m), 1000) : 5000;
  const elevSpan = Math.max(500, maxElev - minElev);

  const toX = (distKm: number) => padL + (distKm / maxDist) * plotW;
  const toY = (elevM: number) => padT + plotH - ((elevM - minElev) / elevSpan) * plotH;

  let peakSample = samples[0];
  for (const s of samples) {
    if (!peakSample || s.elev_m > peakSample.elev_m) peakSample = s;
  }

  const linePoints = samples.map((s) => `${toX(s.dist_km).toFixed(1)},${toY(s.elev_m).toFixed(1)}`).join(' ');
  const areaPath =
    samples.length > 1
      ? `M ${toX(samples[0].dist_km).toFixed(1)} ${(padT + plotH).toFixed(1)} ` +
        samples.map((s) => `L ${toX(s.dist_km).toFixed(1)} ${toY(s.elev_m).toFixed(1)}`).join(' ') +
        ` L ${toX(samples[samples.length - 1].dist_km).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const seaLevelY = toY(0);
  const peakX = peakSample ? toX(peakSample.dist_km) : padL + plotW * 0.5;
  const peakY = peakSample ? toY(peakSample.elev_m) : padT + 20;

  return (
    <section
      data-testid="orographic-cross-section"
      aria-label="Orographic cross-section"
      className="w-full bg-[#071630] border border-[rgba(224,208,171,0.18)] px-4 md:px-5 pt-3.5 pb-3.5 text-[#f4ecd8]"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-3">
        <div className="min-w-0">
          <h3 className="font-serif font-medium text-[19px] leading-tight">
            {profile?.name || meta.short} cross-section
          </h3>
          <p className="font-sans text-[11px] text-[#8fa0b8] mt-0.5">
            {meta.wind} → {meta.shadow}
          </p>
        </div>
        <span className="flex-1" />
        <div role="tablist" aria-label="Mountain barrier" className="flex border-b border-[rgba(224,208,171,0.14)] overflow-x-auto">
          {(Object.keys(BARRIER_LABELS) as OrographicBarrierKey[]).map((key) => {
            const active = key === activeBarrier;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectBarrier(key)}
                className={`shrink-0 h-9 max-md:h-11 px-2.5 text-[13px] cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-[#e0d0ab] ${
                  active
                    ? 'text-[#f4ecd8] shadow-[inset_0_-2px_0_#e0d0ab]'
                    : 'text-[#8fa0b8] hover:text-[#f4ecd8]'
                }`}
              >
                {BARRIER_LABELS[key].short}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close cross-section"
          className="w-9 h-9 -mr-1.5 shrink-0 rounded-[7px] text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.06)] inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e0d0ab]"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* SVG Elevation Profile */}
      <div className="relative bg-[#050b1a] border border-[rgba(224,208,171,0.1)] overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto max-h-[180px] block" role="img" aria-label={`Elevation cross section for ${profile?.name || meta.short}`}>
          <defs>
            <linearGradient id="oro-terrain-grad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0194a8" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#e0d0ab" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#f87171" stopOpacity="0.28" />
            </linearGradient>
          </defs>

          {/* Horizontal reference gridlines */}
          {[0, 0.5, 1].map((frac) => {
            const gy = padT + plotH * frac;
            const elevVal = Math.round(maxElev - frac * elevSpan);
            return (
              <g key={frac}>
                <line x1={padL} y1={gy} x2={width - padR} y2={gy} stroke="rgba(224,208,171,0.1)" strokeDasharray="3 3" />
                <text x={padL - 5} y={gy + 3} textAnchor="end" fill="#6e7d94" fontSize="9">
                  {elevVal}m
                </text>
              </g>
            );
          })}

          {/* Sea level line */}
          {seaLevelY >= padT && seaLevelY <= padT + plotH && (
            <line x1={padL} y1={seaLevelY} x2={width - padR} y2={seaLevelY} stroke="#0194a8" strokeOpacity="0.35" strokeWidth="1" />
          )}

          {/* Terrain fill and ridge line */}
          {areaPath && <path d={areaPath} fill="url(#oro-terrain-grad)" />}
          {linePoints && <polyline fill="none" stroke="#e0d0ab" strokeWidth="2" points={linePoints} />}

          {/* Windward ascent arrow + condensation label */}
          <path
            d={`M ${padL + 10} ${padT + plotH - 18} Q ${(padL + peakX) * 0.5} ${peakY + 12} ${peakX - 10} ${Math.max(padT + 8, peakY - 10)}`}
            fill="none"
            stroke="#34d399"
            strokeWidth="1.6"
            strokeDasharray="4 2"
          />
          <text x={padL + 10} y={padT + 12} fill="#34d399" fontSize="9">
            WINDWARD LIFT (~6.0°C/km)
          </text>

          {/* Leeward dry descent arrow + rain shadow label */}
          <path
            d={`M ${peakX + 10} ${Math.max(padT + 8, peakY - 8)} Q ${(peakX + width - padR) * 0.5} ${peakY + 16} ${width - padR - 10} ${padT + plotH - 22}`}
            fill="none"
            stroke="#f87171"
            strokeWidth="1.6"
            strokeDasharray="4 2"
          />
          <text x={width - padR - 4} y={padT + 12} textAnchor="end" fill="#f87171" fontSize="9">
            LEEWARD DESCENT (~9.8°C/km)
          </text>

          {/* Crest Peak Marker */}
          {peakSample && (
            <g>
              <circle cx={peakX} cy={peakY} r="3.5" fill="#e0d0ab" stroke="#050b1a" strokeWidth="1.5" />
              <text x={peakX} y={Math.max(padT + 12, peakY - 7)} textAnchor="middle" fill="#e0d0ab" fontSize="9" fontWeight="bold">
                {peakSample.elev_m}m
              </text>
            </g>
          )}

          {/* Bottom distance axis */}
          <text x={padL} y={height - 7} fill="#6e7d94" fontSize="9">
            0 km ({meta.wind})
          </text>
          <text x={width - padR} y={height - 7} textAnchor="end" fill="#6e7d94" fontSize="9">
            {Math.round(maxDist)} km ({meta.shadow})
          </text>
        </svg>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 mt-3">
        <div>
          <div className="font-sans text-[12px] text-[#34d399]">Windward condensation</div>
          <p className="font-serif text-[14px] leading-[1.45] text-[#b5c1d1] mt-0.5">
            <LinkedText
              text={`Moist adiabatic cooling (~6.0°C/km) reaches dew point on the ${meta.wind} slope, releasing heavy orographic rain.`}
              onOpen={onOpenConcept}
            />
          </p>
        </div>
        <div>
          <div className="font-sans text-[12px] text-[#f87171]">Leeward rain shadow</div>
          <p className="font-serif text-[14px] leading-[1.45] text-[#b5c1d1] mt-0.5">
            <LinkedText
              text={`Dried air subsides and warms at the dry adiabatic rate (~9.8°C/km), leaving ${meta.shadow} in rain shadow.`}
              onOpen={onOpenConcept}
            />
          </p>
        </div>
      </div>

      {feature && (
        <p className="max-md:hidden mt-3 pt-3 border-t border-[rgba(224,208,171,0.1)] font-serif text-[14px] leading-[1.45] text-[#b5c1d1]">
          <span className="font-sans text-[12px] text-[#e0d0ab] mr-2">Consequence</span>
          <LinkedText text={feature.causal_chain.consequence} onOpen={onOpenConcept} />
        </p>
      )}
    </section>
  );
}
