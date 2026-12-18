import { useEffect, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SOURCES } from '../../data/earth-systems/sources';
import { loadClimateStations, nearestClimateStation, type MonthlyClimateStation } from '../../data/earth-systems/placeReaderEnrichment';
import { PYQ_GLOBE_MAPPINGS } from '../../data/earth-systems/pyqMappings';
import { getCountryIndicators, WORLD_BANK_META } from '../../data/earth-systems/countryIndicators';
import { MONTH_NAMES } from './geoMath';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';
const heading = 'font-sans text-[13px] font-semibold text-[#e0d0ab]';

/** A climate reading further than this from the tap describes somewhere else. */
const STATION_MAX_KM = 300;
const PYQ_MAX_KM = 300;

function km(lat1: number, lon1: number, lat2: number, lon2: number) {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Rain as bars, mean temperature as a line, one year at a glance. */
function ClimateChart({ st }: { st: MonthlyClimateStation }) {
  const w = 340;
  const h = 140;
  const top = 10;
  const bottom = 18;
  const innerH = h - top - bottom;
  const slot = (w - 8) / 12;
  const rainMax = Math.max(50, ...st.precip_mm) * 1.08;
  const tMin = Math.min(...st.temp_c) - 3;
  const tMax = Math.max(...st.temp_c) + 3;
  const yRain = (v: number) => top + innerH * (1 - v / rainMax);
  const yT = (v: number) => top + innerH * (1 - (v - tMin) / (tMax - tMin));
  const line = st.temp_c.map((t, i) => `${i ? 'L' : 'M'}${4 + slot * i + slot / 2},${yT(t)}`).join(' ');
  const total = Math.round(st.precip_mm.reduce((s, v) => s + v, 0));
  const wettest = st.precip_mm.indexOf(Math.max(...st.precip_mm));
  return (
    <figure data-testid="place-climate-chart" className="mt-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto block" role="img" aria-label={`Rain and temperature by month near ${st.name}`}>
        {st.precip_mm.map((v, i) => (
          <rect key={i} x={4 + slot * i + 3} y={yRain(v)} width={slot - 6} height={top + innerH - yRain(v)} rx={3} fill="#5fc4d4" opacity={i === wettest ? 0.85 : 0.45} />
        ))}
        <path d={line} fill="none" stroke="#eca058" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
        {MONTH_NAMES.map((m, i) => (
          <text key={m} x={4 + slot * i + slot / 2} y={h - 4} textAnchor="middle" fontSize={10} fill="#8fa0b8" className="font-sans">
            {m[0]}
          </text>
        ))}
      </svg>
      <figcaption className="mt-1 font-sans text-[12px] leading-snug text-[#b5c1d1]">
        <span className="text-[#7fd6e4]">Bars</span>: rain, {total.toLocaleString()} mm a year, most in {MONTH_NAMES[wettest]}.{' '}
        <span className="text-[#eca058]">Line</span>: average temperature, {Math.min(...st.temp_c).toFixed(0)} to {Math.max(...st.temp_c).toFixed(0)} °C.
      </figcaption>
    </figure>
  );
}

function fmtIndicator(v: number, unit: string) {
  if (unit === 'current US$') {
    if (v >= 1e12) return `US$${(v / 1e12).toFixed(2)} trillion`;
    if (v >= 1e9) return `US$${(v / 1e9).toFixed(1)} billion`;
    return `US$${Math.round(v).toLocaleString()}`;
  }
  if (unit === 'persons') return v >= 1e9 ? `${(v / 1e9).toFixed(2)} billion` : v >= 1e6 ? `${(v / 1e6).toFixed(1)} million` : Math.round(v).toLocaleString();
  return `${v.toFixed(1)}%`;
}

const SHOWN_INDICATORS = ['SP.POP.TOTL', 'NY.GDP.PCAP.CD', 'SP.URB.TOTL.IN.ZS', 'AG.LND.FRST.ZS', 'EG.FEC.RNEW.ZS', 'NE.TRD.GNFS.ZS'];

/**
 * The extra depth for a tapped point, folded away until asked for: a climate chart from the
 * nearest reading, the exam questions set on this ground, and the country's headline numbers.
 */
export default function PlaceDepth({ lat, lon, iso3, isOcean }: { lat: number; lon: number; iso3: string | null; isOcean: boolean }) {
  const [stations, setStations] = useState<MonthlyClimateStation[] | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open || stations) return;
    let alive = true;
    loadClimateStations()
      .then((s) => alive && setStations(s))
      .catch((e) => console.warn('[globe] climate stations load warning:', e));
    return () => {
      alive = false;
    };
  }, [open, stations]);

  const near = useMemo(() => (stations && !isOcean ? nearestClimateStation(stations, lat, lon, STATION_MAX_KM) : null), [stations, lat, lon, isOcean]);

  // Questions anchored within reach of this point. Unreviewed tags are not shown at all.
  const pyqs = useMemo(
    () =>
      PYQ_GLOBE_MAPPINGS.filter(
        (p) => p.verification_status !== 'unverified_needs_human_review' && p.place_refs.some((r) => km(lat, lon, r.lat, r.lon) <= PYQ_MAX_KM)
      )
        .sort((a, b) => (a.verification_status === 'official_verified' ? 0 : 1) - (b.verification_status === 'official_verified' ? 0 : 1) || b.year - a.year)
        // One line per topic: the same theme asked in several years shows once, newest first
        .filter((q, i, all) => all.findIndex((x) => x.topic_label === q.topic_label) === i)
        .slice(0, 5),
    [lat, lon]
  );

  const country = iso3 ? getCountryIndicators(iso3) : undefined;
  const wb = SOURCES[WORLD_BANK_META.source_id];

  return (
    <section data-testid="place-depth" className="pt-6 mt-6 border-t border-[rgba(224,208,171,0.1)]">
      <button
        type="button"
        aria-expanded={open}
        data-testid="place-depth-toggle"
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center justify-between gap-2 text-left cursor-pointer rounded-[6px] ${focusRing}`}
      >
        <span>
          <span className={heading}>Go deeper here</span>
          <span className="block mt-0.5 font-sans text-[13px] text-[#8fa0b8]">
            The year’s rain and heat{pyqs.length ? `, ${pyqs.length} exam question${pyqs.length === 1 ? '' : 's'}` : ''}
            {country ? `, ${country.name} in numbers` : ''}
          </span>
        </span>
        <ChevronDown className={`w-4 h-4 shrink-0 text-[#8fa0b8] transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div className="mt-3 space-y-5 motion-safe:animate-[tark-fade-in_160ms_ease-out]">
          {!isOcean && (
            <div>
              <h4 className={heading}>Rain and heat through the year</h4>
              {!stations && <p className="mt-1 font-sans text-[13px] text-[#8fa0b8]">Loading…</p>}
              {stations && !near && (
                <p className="mt-1 font-sans text-[13px] text-[#8fa0b8]">No climate reading within {STATION_MAX_KM} km of this point yet.</p>
              )}
              {near && (
                <>
                  <p className="mt-1 font-sans text-[13px] text-[#b5c1d1]">
                    {near.station.name}
                    {near.km >= 10 ? `, ${Math.round(near.km)} km from your point` : ''}
                  </p>
                  <ClimateChart st={near.station} />
                  <p className="mt-1.5 font-sans text-[12px] leading-snug text-[#8fa0b8]">
                    A 25-year average (2001–2025) from NASA POWER, which blends satellite readings with a weather model over a roughly 50 km square. It is not a rain-gauge record.
                  </p>
                </>
              )}
            </div>
          )}

          {pyqs.length > 0 && (
            <div data-testid="place-pyqs">
              <h4 className={heading}>Asked about this ground</h4>
              <ul className="mt-1.5 space-y-2">
                {pyqs.map((q) => (
                  <li key={q.canonical_id} className="font-sans text-[13px] leading-snug">
                    <span className="text-[#dfe6ef]">{q.topic_label}</span>
                    <span className={`block text-[12px] ${q.verification_status === 'official_verified' ? 'text-[#6ee7b7]' : 'text-[#fbbf24]'}`}>
                      {q.verification_status === 'official_verified'
                        ? `UPSC ${q.year} ${q.paper}${q.qnum ? `, Q${q.qnum}` : ''}, checked against UPSC’s own paper`
                        : `${q.year} ${q.paper}, from a coaching compilation, not yet checked against UPSC’s paper`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {country && (
            <div data-testid="place-country-numbers">
              <h4 className={heading}>{country.name} in numbers</h4>
              <dl className="mt-1.5 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 font-sans text-[13px]">
                {SHOWN_INDICATORS.map((code) => {
                  const ind = country.indicators[code];
                  if (!ind || ind.value === null) return null;
                  return (
                    <div key={code} className="contents">
                      <dt className="text-[#b5c1d1]">{ind.label.replace(/\s*\(.*\)$/, '')}</dt>
                      <dd className="text-right text-[#f4ecd8] tabular-nums">
                        {fmtIndicator(ind.value, ind.unit)} <span className="text-[12px] text-[#8fa0b8]">{ind.year}</span>
                      </dd>
                    </div>
                  );
                })}
              </dl>
              <p className="mt-1.5 font-sans text-[12px] text-[#8fa0b8]">{wb?.publisher ?? 'World Bank Open Data'}, CC BY 4.0.</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
