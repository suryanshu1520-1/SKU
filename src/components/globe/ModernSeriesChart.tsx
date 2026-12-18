import { useEffect, useState } from 'react';
import { loadModernSeries, MODERN_SERIES_META, type ModernSeriesData } from '../../data/earth-systems/timeLadderSeries';

const ENSO_FILL: Record<string, string> = { el_nino: '#eca058', la_nina: '#5fc4d4', neutral: '#8fa0b8', unknown: '#4b5a70' };

/**
 * 1950 to now in one picture: each year's global temperature against the 1951–1980 average,
 * coloured by that year's El Niño or La Niña, with the CO₂ measured at Mauna Loa as a line.
 */
export default function ModernSeriesChart({ year, onPickYear }: { year?: number; onPickYear?: (y: number) => void }) {
  const [data, setData] = useState<ModernSeriesData | null>(null);
  useEffect(() => {
    let alive = true;
    loadModernSeries()
      .then((d) => alive && setData(d))
      .catch((e) => console.warn('[globe] modern series load warning:', e));
    return () => {
      alive = false;
    };
  }, []);
  if (!data) return <p className="font-sans text-[13px] text-[#8fa0b8]">Loading the record…</p>;

  const rows = data.annual.filter((r) => r.gistemp_jd_c !== null);
  const w = 336;
  const h = 132;
  const top = 8;
  const bottom = 16;
  const zeroY = top + (h - top - bottom) * (1.4 / 1.8);
  const tScale = (h - top - bottom) / 1.8; // −0.4 … +1.4 °C
  const slot = (w - 4) / rows.length;
  const co2 = rows.filter((r) => r.co2_ppm !== null);
  const cMin = 300;
  const cMax = 440;
  const yC = (v: number) => top + (h - top - bottom) * (1 - (v - cMin) / (cMax - cMin));
  const co2Path = co2.map((r, i) => `${i ? 'L' : 'M'}${2 + slot * rows.indexOf(r) + slot / 2},${yC(r.co2_ppm as number)}`).join(' ');
  const last = rows[rows.length - 1];
  const lastCo2 = co2[co2.length - 1];
  const picked = year ? rows.find((r) => r.year === year) : undefined;

  return (
    <figure data-testid="modern-series-chart">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto block" role="img" aria-label="Global temperature and CO2 since 1950">
        <line x1={2} x2={w - 2} y1={zeroY} y2={zeroY} stroke="#4b5a70" strokeWidth={1} />
        {rows.map((r, i) => {
          const v = r.gistemp_jd_c as number;
          const y = v >= 0 ? zeroY - v * tScale : zeroY;
          return (
            <rect
              key={r.year}
              x={2 + slot * i + 0.5}
              y={y}
              width={Math.max(1, slot - 1)}
              height={Math.max(1, Math.abs(v) * tScale)}
              rx={1}
              fill={ENSO_FILL[r.enso_state]}
              opacity={picked ? (r.year === picked.year ? 1 : 0.4) : 0.85}
              className={onPickYear ? 'cursor-pointer' : undefined}
              onClick={onPickYear ? () => onPickYear(r.year) : undefined}
            />
          );
        })}
        <path d={co2Path} fill="none" stroke="#f4ecd8" strokeWidth={1.6} strokeLinejoin="round" opacity={0.9} />
        {[1950, 1980, 2010].map((yr) => {
          const i = rows.findIndex((r) => r.year === yr);
          return i < 0 ? null : (
            <text key={yr} x={2 + slot * i} y={h - 3} fontSize={10} fill="#8fa0b8" className="font-sans">
              {yr}
            </text>
          );
        })}
      </svg>
      <figcaption className="mt-1.5 font-sans text-[12px] leading-snug text-[#b5c1d1] space-y-0.5">
        <span className="block">
          Bars: how much warmer each year was than 1951–1980, coloured <span className="text-[#eca058]">El Niño</span>,{' '}
          <span className="text-[#5fc4d4]">La Niña</span> or neutral. {last.year}: +{(last.gistemp_jd_c as number).toFixed(2)} °C.
        </span>
        <span className="block">
          Line: CO₂ in the air at Mauna Loa{lastCo2 ? `, ${Math.round(lastCo2.co2_ppm as number)} ppm in ${lastCo2.year}` : ''}.
        </span>
        {picked && (
          <span className="block text-[#f4ecd8]">
            {picked.year}: {picked.enso_state === 'el_nino' ? 'El Niño' : picked.enso_state === 'la_nina' ? 'La Niña' : 'neutral'} year,{' '}
            {(picked.gistemp_jd_c as number) >= 0 ? '+' : ''}
            {(picked.gistemp_jd_c as number).toFixed(2)} °C
            {picked.co2_ppm ? `, ${Math.round(picked.co2_ppm)} ppm` : ''}.
          </span>
        )}
        <span className="block text-[#8fa0b8]">{MODERN_SERIES_META.sources.map((s) => s.publisher).join(' · ')}</span>
      </figcaption>
    </figure>
  );
}
