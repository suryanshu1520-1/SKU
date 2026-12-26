import { useEffect, useState } from 'react';
import { SOURCES } from '../../data/earth-systems/sources';
import { loadClimateStations, nearestClimateStation, type MonthlyClimateStation } from '../../data/earth-systems/placeReaderEnrichment';
import { PYQ_GLOBE_MAPPINGS } from '../../data/earth-systems/pyqMappings';
import {
  COUNTRY_NUMBERS,
  TRADE_SOURCE_ID,
  WORLD_BANK_SOURCE_ID,
  fmtBillions,
  fmtNumber,
  fmtShare,
  loadCountryEconomy,
  type CountryEconomyData,
  type CountryTrade,
} from '../../data/earth-systems/countryEconomy';
import { MONTH_NAMES } from './geoMath';
import { focusRing } from './globeUi';

/** The parts of a place reading that need their own data: each sits in its own row and loads when that row opens. */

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
      <figcaption className="mt-1 font-sans text-[13px] leading-snug text-[#b5c1d1]">
        <span className="text-[#7fd6e4]">Bars</span>: rain, {total.toLocaleString()} mm a year, most in {MONTH_NAMES[wettest]}.{' '}
        <span className="text-[#eca058]">Line</span>: average temperature, {Math.min(...st.temp_c).toFixed(0)} to {Math.max(...st.temp_c).toFixed(0)} °C.
      </figcaption>
    </figure>
  );
}

function SourceLink({ id, extra }: { id: string; extra: string }) {
  const s = SOURCES[id];
  return s ? (
    <p className="mt-1.5 font-sans text-[12px] leading-snug text-[#8fa0b8]">
      <a href={s.url} target="_blank" rel="noopener noreferrer" className={`text-[#7fd6e4] hover:underline ${focusRing}`}>
        {s.publisher}
      </a>
      {extra}
    </p>
  ) : null;
}

function TradeLines({ verb, to, t, nameOf }: { verb: string; to: string; t: CountryTrade; nameOf: (iso: string) => string }) {
  const top = (list: [string, number][], n: number, name = (k: string) => k) => list.slice(0, n).map(([k, v]) => `${name(k)} ${fmtShare(v)}`).join(', ');
  return (
    <div>
      <dt className="font-sans text-[13px] text-[#8fa0b8]">
        {verb} {fmtBillions(t.bn)} of goods
      </dt>
      <dd className="font-serif text-[16px] leading-[1.45]">{top(t.goods, 4)}</dd>
      <dd className="font-sans text-[13px] leading-snug text-[#b5c1d1]">
        {to} {top(t.with, 4, nameOf)}
      </dd>
    </div>
  );
}

/** The year's rain and heat, from the nearest reading. */
export function YearOfWeather({ lat, lon }: { lat: number; lon: number }) {
  const [stations, setStations] = useState<MonthlyClimateStation[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    loadClimateStations()
      .then((s) => alive && setStations(s))
      .catch((e) => {
        console.warn('[globe] climate stations load warning:', e);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const near = stations && nearestClimateStation(stations, lat, lon, STATION_MAX_KM);

  return (
    <div>
      <h4 className={heading}>Rain and heat through the year</h4>
      {!stations && <p className="mt-1 font-sans text-[13px] text-[#a3b1c4]">{failed ? 'The climate readings did not load.' : 'Loading…'}</p>}
      {stations && !near && <p className="mt-1 font-sans text-[13px] text-[#a3b1c4]">No climate reading within {STATION_MAX_KM} km of this point yet.</p>}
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
  );
}

export type PlaceQuestions = typeof PYQ_GLOBE_MAPPINGS;

/** Exam questions anchored within reach of a point. Unreviewed tags are not shown at all. */
export function questionsNear(lat: number, lon: number): PlaceQuestions {
  return (
    PYQ_GLOBE_MAPPINGS.filter((p) => p.verification_status !== 'unverified_needs_human_review' && p.place_refs.some((r) => km(lat, lon, r.lat, r.lon) <= PYQ_MAX_KM))
      .sort((a, b) => (a.verification_status === 'official_verified' ? 0 : 1) - (b.verification_status === 'official_verified' ? 0 : 1) || b.year - a.year)
      // One line per topic: the same theme asked in several years shows once, newest first
      .filter((q, i, all) => all.findIndex((x) => x.topic_label === q.topic_label) === i)
      .slice(0, 5)
  );
}

/** What a country sells and buys, and its headline numbers. Nothing where neither is on record. */
export function CountryEconomy({ iso3 }: { iso3: string }) {
  const [economy, setEconomy] = useState<CountryEconomyData | null>(null);

  useEffect(() => {
    let alive = true;
    loadCountryEconomy()
      .then((e) => alive && setEconomy(e))
      .catch((e) => console.warn('[globe] country numbers load warning:', e));
    return () => {
      alive = false;
    };
  }, []);

  const country = economy?.countries[iso3];
  if (!economy || !country) return null;
  const partner = (iso: string) => economy.meta.names[iso] ?? iso;

  return (
    <>
      {(country.sells || country.buys) && (
        <div data-testid="place-country-trade">
          <h4 className={heading}>What {country.name} trades</h4>
          <dl className="mt-1.5 space-y-2.5">
            {country.sells && <TradeLines verb="Sells" to="Mostly to" t={country.sells} nameOf={partner} />}
            {country.buys && <TradeLines verb="Buys" to="Mostly from" t={country.buys} nameOf={partner} />}
          </dl>
          <SourceLink id={TRADE_SOURCE_ID} extra={`, ${economy.meta.trade_year}. Goods only: services such as software and tourism are not counted.`} />
        </div>
      )}
      {country.wb && (
        <div data-testid="place-country-numbers">
          <h4 className={heading}>{country.name} in numbers</h4>
          <dl className="mt-1.5 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 font-sans text-[13px]">
            {COUNTRY_NUMBERS.map(({ code, label, unit }) => {
              const v = country.wb![code];
              return v ? (
                <div key={code} className="contents">
                  <dt className="text-[#b5c1d1]">{label}</dt>
                  <dd className="text-right text-[#f4ecd8] tabular-nums">
                    {fmtNumber(v[0], unit)} <span className="text-[13px] text-[#a3b1c4]">{v[1]}</span>
                  </dd>
                </div>
              ) : null;
            })}
          </dl>
          <SourceLink
            id={WORLD_BANK_SOURCE_ID}
            extra={`, latest year for each.${country.wb['SI.POV.GINI'] ? ' Some countries measure inequality by income and others, like India, by spending, which reads lower. Compare with care.' : ''}`}
          />
        </div>
      )}
    </>
  );
}
