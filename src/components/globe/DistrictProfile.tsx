import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, MapPin } from 'lucide-react';
import { SOURCES } from '../../data/earth-systems/sources';
import {
  DISTRICT_SOURCE_IDS,
  TWIN_MEASURES,
  aboutCount,
  districtByCode,
  findDistrict,
  governance,
  listOf,
  sharedWith,
  splitNote,
  stateMiddle,
  twinDifference,
  type District,
  type DistrictData,
  type FoundDistrict,
  type MiddleKey,
} from '../../data/earth-systems/districts';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';
const heading = 'font-sans text-[13px] font-semibold text-[#e0d0ab]';
const pct = (v: number) => `${Math.round(v)}%`;

/** Above this distance the nearest district is still a loose match, and the student should know. */
const LOOSE_MATCH = 0.7;

function Line({ label, children, note }: { label: string; children: ReactNode; note?: string | null }) {
  return (
    <div className="grid grid-cols-[92px_1fr] gap-x-3">
      <dt className="font-sans text-[13px] text-[#8fa0b8] pt-[3px]">{label}</dt>
      <dd className="font-serif text-[16px] leading-[1.45]">
        {children}
        {note && <span className="block font-sans text-[12px] text-[#8fa0b8]">{note}</span>}
      </dd>
    </div>
  );
}

function waterText(w: NonNullable<District['water']>) {
  if (w.over_exploited === w.total) return `Groundwater is over-drawn in all ${w.total} blocks.`;
  if (w.over_exploited > 0) return `Groundwater is over-drawn in ${w.over_exploited} of ${w.total} blocks.`;
  if (w.safe === w.total) return `All ${w.total} blocks are rated safe for groundwater.`;
  if (w.saline === w.total) return `Groundwater is saline in ${w.total === 1 ? 'its only block' : `all ${w.total} blocks`}.`;
  if (w.saline > 0) return `Groundwater is saline in ${w.saline} of ${w.total} blocks. None is over-drawn.`;
  return `${w.safe} of ${w.total} blocks are rated safe for groundwater. None is over-drawn.`;
}

function Fold({ id, title, hint, children }: { id: string; title: string; hint: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-4 pt-4 border-t border-[rgba(224,208,171,0.1)]">
      <button
        type="button"
        data-testid={id}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`w-full min-h-11 flex items-center justify-between gap-2 text-left cursor-pointer rounded-[6px] ${focusRing}`}
      >
        <span>
          <span className={heading}>{title}</span>
          <span className="block mt-0.5 font-sans text-[13px] text-[#8fa0b8]">{hint}</span>
        </span>
        <ChevronDown className={`w-4 h-4 shrink-0 text-[#8fa0b8] transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && <div className="mt-3 motion-safe:animate-[tark-fade-in_160ms_ease-out]">{children}</div>}
    </div>
  );
}

function Twins({ data, d, onFly }: { data: DistrictData; d: District; onFly?: (lat: number, lon: number) => void }) {
  const loose = d.twins[0].gap > LOOSE_MATCH;
  return (
    <>
      {loose && <p className="mb-2 font-sans text-[13px] text-[#fbbf24]">Even the closest match is a loose one. {d.name} is unusual.</p>}
      <ul className="space-y-2">
        {d.twins.map(({ code }) => {
          const t = districtByCode(data, code);
          if (!t) return null;
          const diff = twinDifference(data, d, t);
          return (
            <li key={t.code}>
              <button
                type="button"
                data-testid={`district-twin-${t.code}`}
                disabled={!onFly}
                onClick={() => onFly?.(t.at[0], t.at[1])}
                className={`w-full min-h-11 px-3 py-2 rounded-[7px] bg-[#0194a8]/15 border border-[#5fc4d4]/35 hover:bg-[#0194a8]/25 text-left cursor-pointer ${focusRing}`}
              >
                <span className="flex items-center justify-between gap-2 font-sans text-[14px] font-semibold text-[#7fd6e4]">
                  {t.name}, {t.state}
                  <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </span>
                {diff && (
                  <span className="block mt-0.5 font-sans text-[13px] text-[#b5c1d1]">
                    Differs most in {diff.measure}: {pct(diff.there)} there, {pct(diff.here)} here
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 font-sans text-[12px] leading-snug text-[#8fa0b8]">
        Compared on {TWIN_MEASURES.length} measures: {listOf(TWIN_MEASURES)}. Searched {data.meta.twin_pool} districts whose names and borders we could match safely, outside {d.state}.
        Alike on these does not mean alike in everything.
      </p>
    </>
  );
}

/** What the district makes and earns outside its fields: small businesses, its listed product, and its lights at night. */
function Livelihood({ data, d }: { data: DistrictData; d: District }) {
  const f = d.firms;
  const j = d.jobs;
  const { from, to, india } = data.meta.lights;
  const change = (x: number) => (Math.abs(x - 1) < 0.05 ? 'about as bright' : `${x.toFixed(1)} times as bright`);
  return (
    <dl className="space-y-3">
      {j && (j.women !== null || j.neet !== null) && (
        <Line label="Who works" note={['2025', sharedWith(data, d)].filter(Boolean).join(' · ')}>
          {j.women !== null && `${pct(j.women)} of women aged 15 and over work or are looking for work. `}
          {j.neet !== null && `${pct(j.neet)} of people aged 15–29 are in neither work, study nor training.`}
        </Line>
      )}
      {f && (f.count !== null || f.per_worker !== null) && (
        <Line label="Small firms" note="2025 · shops, workshops and services that are not companies. Farming and construction not counted.">
          {f.count !== null && `${aboutCount(f.count).replace(/^a/, 'A')} small businesses${f.workers !== null ? `, with ${aboutCount(f.workers)} workers. ${pct(f.women)} of the workers are women` : ''}. `}
          {f.per_worker !== null && `Each worker adds about ₹${(Math.round(f.per_worker / 1000) * 1000).toLocaleString('en-IN')} of value a year.`}
        </Line>
      )}
      {d.products && (
        <Line label="Promoted for" note="One District One Product list, December 2025. Chosen by government, not ranked by size.">
          {d.products.join(' · ')}
        </Line>
      )}
      {d.lights !== null && (
        <Line label="Night lights" note="Seen from space. More light often follows power, roads and towns, but it is not a measure of income.">
          In {to} it was {change(d.lights)} as in {from}. India as a whole: {india.toFixed(1)} times.
        </Line>
      )}
    </dl>
  );
}

/**
 * The tapped Indian district in a few lines, each with its year and the middle district of its state,
 * with look-alikes and sources folded underneath. Renders nothing outside India.
 */
export default function DistrictProfile({ lat, lon, onFly }: { lat: number; lon: number; onFly?: (lat: number, lon: number) => void }) {
  const [found, setFound] = useState<FoundDistrict | null>(null);

  useEffect(() => {
    let alive = true;
    findDistrict(lat, lon)
      .then((f) => alive && setFound(f))
      .catch((e) => console.warn('[globe] districts load warning:', e));
    return () => {
      alive = false;
    };
  }, [lat, lon]);

  if (!found) return null;
  const { data, d } = found;

  const mid = (label: string, key: MiddleKey, year: string, unit: 'pct' | 'days' = 'pct') => {
    const v = stateMiddle(data, d.state, key);
    return `${year}${v === null ? '' : ` · ${label}: ${unit === 'pct' ? pct(v) : `${Math.round(v)} days`}`}`;
  };
  const twin = d.twins.length ? districtByCode(data, d.twins[0].code) : null;
  const middle = `middle of ${d.state}’s districts`;
  const h = d.health;
  const j = d.jobs;
  const inside = [d.firms && 'small businesses', d.products && 'its listed product', d.lights !== null && 'lights at night'].filter((x): x is string => Boolean(x));
  const period = (d.survey_period ?? '2019–21').replace('-', '–');
  const gov = governance(d);
  const note = splitNote(data, d);
  const more: [string, keyof NonNullable<District['health']>][] = [
    ['Homes with a proper toilet', 'improved_sanitation'],
    ['Births in a health facility', 'institutional_births'],
    ['Children too thin for their height', 'wasted'],
    ['Children underweight', 'underweight'],
    ['Women with anaemia', 'women_anaemic'],
  ];
  const sources = [...DISTRICT_SOURCE_IDS, gov.source_id].map((id) => SOURCES[id]).filter(Boolean);

  return (
    <section data-testid="district-profile" >
      <h4 className="font-serif text-[21px] leading-tight">{d.name} district</h4>
      {note && <p data-testid="district-split-note" className="mt-1.5 font-sans text-[13px] leading-snug text-[#fbbf24]">{note}</p>}
      <dl className="mt-3 space-y-3">
        {h && h.women_literate !== null && (
          <Line label="People" note={mid(middle, 'women_literate', period)}>
            {pct(h.women_literate)} of women aged 15–49 can read.
          </Line>
        )}
        {h && h.stunted !== null && (
          <Line label="Health" note={mid(middle, 'stunted', period)}>
            {pct(h.stunted)} of children under five are too short for their age.
          </Line>
        )}
        {j && j.lfpr !== null && (
          <Line
            label="Jobs"
            note={[sharedWith(data, d) ? `2025 · ${sharedWith(data, d)}` : mid(middle, 'lfpr', '2025'), j.small ? 'small sample, so treat as rough' : null].filter(Boolean).join(' · ')}
          >
            {pct(j.lfpr)} of people aged 15 and over work or are looking for work.{j.ur !== null && ` ${j.ur.toFixed(1)}% of those have no job.`}
          </Line>
        )}
        {d.work && (
          <Line label={j && j.lfpr !== null ? 'Rural work' : 'Work'} note={mid(middle, 'days', '2025–26', 'days')}>
            Homes given MGNREGA work got {Math.round(d.work.days)} days of it on average, at about ₹{d.work.wage} a day.
          </Line>
        )}
        {Boolean(d.crops?.length || d.water?.total) && (
          <Line label="Land, water" note={[d.crops?.length ? 'Crops 2022–23' : null, d.water ? (d.crops?.length ? 'groundwater 2025' : 'Groundwater 2025') : null].filter(Boolean).join(', ')}>
            {d.crops?.length ? `Mostly ${listOf(d.crops.filter((c) => c.share >= 5).map((c) => `${c.name.toLowerCase()} (${c.share}%)`))} by cropped area. ` : ''}
            {Boolean(d.water?.total) && waterText(d.water!)}
          </Line>
        )}
        <Line label="Government">{gov.text}</Line>
      </dl>

      {inside.length > 0 && (
        <Fold id="district-livelihood-toggle" title="How people earn" hint={listOf(inside).replace(/^./, (c) => c.toUpperCase())}>
          <Livelihood data={data} d={d} />
        </Fold>
      )}

      {twin && (
        <Fold id="district-twins-toggle" title="Places like this" hint={`Closest look-alike: ${twin.name}, ${twin.state}`}>
          <Twins data={data} d={d} onFly={onFly} />
        </Fold>
      )}

      <Fold id="district-more-toggle" title={h ? 'More numbers and sources' : 'Sources'} hint="Every figure, and where it comes from">
        {h && (
          <table className="w-full font-sans text-[13px]">
            <thead>
              <tr className="text-[12px] text-[#8fa0b8]">
                <th scope="col" className="text-left font-normal pb-1">{period}</th>
                <th scope="col" className="text-right font-normal pb-1">Here</th>
                <th scope="col" className="text-right font-normal pb-1 pl-3">State’s middle</th>
              </tr>
            </thead>
            <tbody>
              {more.map(([label, key]) => {
                const v = h[key];
                const m = stateMiddle(data, d.state, key);
                return v === null ? null : (
                  <tr key={key}>
                    <th scope="row" className="text-left font-normal text-[#b5c1d1] py-0.5">{label}</th>
                    <td className="text-right tabular-nums text-[#f4ecd8]">{pct(v)}</td>
                    <td className="text-right tabular-nums text-[#8fa0b8]">{m === null ? '' : pct(m)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <p className="mt-2 font-sans text-[12px] leading-snug text-[#8fa0b8]">
          “Middle” is our own calculation: line up the state’s districts and take the one in the middle. It is not the state average.
        </p>
        <ul className="mt-2 space-y-1">
          {sources.map((s) => (
            <li key={s.id} className="font-sans text-[12px] leading-snug">
              <a href={s.url} target="_blank" rel="noopener noreferrer" className={`text-[#7fd6e4] hover:underline ${focusRing}`}>
                {s.title}
              </a>
              <span className="text-[#8fa0b8]"> · {s.publisher}</span>
            </li>
          ))}
        </ul>
      </Fold>
    </section>
  );
}
