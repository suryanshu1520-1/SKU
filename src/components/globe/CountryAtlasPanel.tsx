import { useState } from 'react';
import { ArrowUpRight, MapPin, X } from 'lucide-react';
import { ATLAS_DRAFT_NOTE, type AtlasPlace, type CountryAtlas } from '../../data/earth-systems/country-atlas';
import { TRADE_SOURCE_ID, fmtBillions, fmtShare, type CountryEconomy } from '../../data/earth-systems/countryEconomy';
import { SOURCES } from '../../data/earth-systems/sources';

type Tab = 'glance' | 'land' | 'grows' | 'mines' | 'trade' | 'india' | 'exam';

export interface CountryAtlasPanelProps {
  dossier: CountryAtlas;
  /** Published trade figures. Until they load, the atlas's own list of partners stands in. */
  economy?: CountryEconomy;
  tradeYear?: number;
  nameOf: (iso3: string) => string;
  activePinKey: string | null;
  onShowPlaces: (key: string, places: AtlasPlace[]) => void;
  onClearPlaces: () => void;
  trade: 'sells' | 'buys' | null;
  onTrade: (kind: 'sells' | 'buys' | null) => void;
  /** The deeper causal "systems" dossier, when one exists for this country. */
  onOpenSystems?: () => void;
  onClose: () => void;
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';
const heading = 'font-sans text-[13px] font-semibold text-[#e0d0ab]';

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="mt-2 space-y-2">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5 font-serif text-[16px] leading-[1.45] text-[#f4ecd8]">
          <span aria-hidden="true" className="mt-[10px] w-1 h-1 rounded-full bg-[#e0d0ab] shrink-0" />
          {t}
        </li>
      ))}
    </ul>
  );
}

/**
 * One country, read the way a geography student needs it: what the land is like, what it
 * grows and digs up and why there, and what it trades with whom. Every place-bound fact can be
 * put on the map with a click.
 */
export default function CountryAtlasPanel(props: CountryAtlasPanelProps) {
  const d = props.dossier;
  const isIndia = d.iso3 === 'IND';
  const [tab, setTab] = useState<Tab>('glance');

  const tabs: { key: Tab; label: string }[] = [
    { key: 'glance', label: 'At a glance' },
    { key: 'land', label: 'Land & climate' },
    { key: 'grows', label: 'Grows' },
    { key: 'mines', label: 'Mines & energy' },
    { key: 'trade', label: 'Trade' },
    { key: 'india', label: isIndia ? 'In the region' : 'India link' },
    { key: 'exam', label: 'Exam hooks' },
  ];

  const choose = (t: Tab) => {
    setTab(t);
    if (t === 'trade') props.onTrade(props.trade ?? 'sells');
    else if (props.trade) props.onTrade(null);
    if (t !== 'grows' && t !== 'mines') props.onClearPlaces();
  };

  const placeButton = (key: string, title: string, places: AtlasPlace[], children: React.ReactNode) => {
    const on = props.activePinKey === key;
    return (
      <button
        type="button"
        aria-pressed={on}
        data-testid={`atlas-item-${key}`}
        onClick={() => (on ? props.onClearPlaces() : props.onShowPlaces(key, places))}
        className={`w-full text-left rounded-[8px] px-3 py-2.5 border cursor-pointer motion-safe:transition-colors ${focusRing} ${
          on ? 'bg-[#0a2148] border-[#5fc4d4]/70' : 'bg-transparent border-[rgba(224,208,171,0.12)] hover:border-[rgba(224,208,171,0.3)]'
        }`}
      >
        <span className="flex items-start justify-between gap-2">
          <span className="font-sans text-[15px] font-semibold text-[#f4ecd8]">{title}</span>
          <span className={`shrink-0 inline-flex items-center gap-1 font-sans text-[12px] ${on ? 'text-[#5fc4d4]' : 'text-[#8fa0b8]'}`}>
            <MapPin className="w-3 h-3" aria-hidden="true" />
            {on ? 'On the map' : 'Show'}
          </span>
        </span>
        <span className="block mt-0.5 font-sans text-[12px] text-[#8fa0b8]">{places.map((p) => p.name).join(' · ')}</span>
        {children}
      </button>
    );
  };

  const side = props.trade ?? 'sells';
  const figures = props.economy?.[side];
  const partners: [string, number | null][] = figures?.with ?? (side === 'buys' ? d.buysFrom : d.sellsTo).map((iso) => [iso, null]);
  const tradeSource = SOURCES[TRADE_SOURCE_ID];

  return (
    <aside
      data-testid="country-atlas-panel"
      aria-label={`${d.name} atlas`}
      className="h-full flex flex-col bg-[#071630] border-t md:border border-[rgba(224,208,171,0.18)] text-[#f4ecd8] motion-safe:animate-[tark-fade-in_200ms_ease-out]"
    >
      <header className="shrink-0 px-5 pt-4 border-b border-[rgba(224,208,171,0.1)]">
        <div className="flex items-center justify-between gap-3">
          <p className="font-sans text-[13px] text-[#8fa0b8]">
            {d.group === 'ASEAN' ? `ASEAN · ${/^\d/.test(d.glance.joined ?? '') ? `joined ${d.glance.joined}` : (d.glance.joined ?? '').toLowerCase()}` : 'Country atlas'}
          </p>
          <button
            type="button"
            onClick={props.onClose}
            aria-label="Close country atlas"
            className={`w-9 h-9 -mr-2 rounded-[7px] text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.06)] inline-flex items-center justify-center cursor-pointer ${focusRing}`}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <h2 className="font-serif text-[28px] leading-[1.1] mt-1">{d.name}</h2>
        <p className="mt-1 font-sans text-[13px] text-[#8fa0b8]">Capital: {d.capital.name}</p>
        <div role="tablist" aria-label={`${d.name} sections`} className="mt-3 flex flex-wrap gap-1 pb-3">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              data-testid={`atlas-tab-${t.key}`}
              onClick={() => choose(t.key)}
              className={`shrink-0 h-8 px-3 rounded-full font-sans text-[13px] cursor-pointer motion-safe:transition-colors ${focusRing} ${
                tab === t.key ? 'bg-[#e0d0ab] text-[#050b1a] font-semibold' : 'text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[#0a2148]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <div role="tabpanel" className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain px-5 py-5">
        {tab === 'glance' && (
          <>
            <p className="font-serif text-[18px] leading-[1.45] text-[#f4ecd8]">{d.glance.oneLine}</p>
            <dl className="mt-5 space-y-3">
              {[
                ['Government', d.glance.government],
                ['Currency', d.glance.currency],
                ['Languages', d.glance.languages],
              ].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[96px_1fr] gap-x-3">
                  <dt className="font-sans text-[13px] text-[#8fa0b8] pt-[3px]">{k}</dt>
                  <dd className="font-serif text-[16px] leading-[1.45]">{v}</dd>
                </div>
              ))}
            </dl>
            {props.onOpenSystems && (
              <button
                type="button"
                onClick={props.onOpenSystems}
                className={`mt-6 w-full h-11 rounded-[7px] border border-[rgba(224,208,171,0.3)] text-[#e0d0ab] hover:bg-[rgba(224,208,171,0.06)] font-sans text-[14px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${focusRing}`}
              >
                The systems behind {d.name}: winds, plates, history
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </>
        )}

        {tab === 'land' && (
          <div className="space-y-6">
            {(
              [
                ['Relief', d.land.relief],
                ['Rivers & lakes', d.land.rivers],
                ['Climate', d.land.climate],
                ['Hazards', d.land.hazards],
              ] as const
            ).map(([k, v]) => (
              <section key={k}>
                <h3 className={heading}>{k}</h3>
                <Bullets items={v} />
              </section>
            ))}
          </div>
        )}

        {tab === 'grows' && (
          <>
            <p className="font-sans text-[13px] text-[#8fa0b8] mb-3">Tap a crop to mark where it grows.</p>
            <ul className="space-y-2">
              {d.grows.map((g) => (
                <li key={g.item}>
                  {placeButton(
                    `g-${g.item}`,
                    g.item,
                    g.where,
                    <>
                      {g.standing && <span className="block mt-1.5 font-sans text-[12px] font-semibold text-[#e0d0ab]">{g.standing}</span>}
                      <span className="block mt-1 font-serif text-[15px] leading-[1.45] text-[#dfe6ef]">{g.why}</span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}

        {tab === 'mines' && (
          <>
            <p className="font-sans text-[13px] text-[#8fa0b8] mb-3">Tap a resource to mark where it is found.</p>
            <ul className="space-y-2">
              {d.resources.map((r) => (
                <li key={r.item}>
                  {placeButton(
                    `r-${r.item}`,
                    r.item,
                    r.where,
                    r.note ? <span className="block mt-1 font-serif text-[15px] leading-[1.45] text-[#dfe6ef]">{r.note}</span> : null
                  )}
                </li>
              ))}
            </ul>
          </>
        )}

        {tab === 'trade' && (
          <>
            <div role="group" aria-label="Trade direction" className="grid grid-cols-2 gap-1 p-1 rounded-[8px] bg-[#050b1a]">
              {(
                [
                  ['sells', 'Sells to', '#5fc4d4'],
                  ['buys', 'Buys from', '#e27d60'],
                ] as const
              ).map(([k, label, c]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={props.trade === k}
                  data-testid={`atlas-trade-${k}`}
                  onClick={() => props.onTrade(k)}
                  className={`h-9 rounded-[6px] font-sans text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer ${focusRing} ${
                    props.trade === k ? 'bg-[#0a2148] text-[#f4ecd8] font-semibold' : 'text-[#b5c1d1] hover:text-[#f4ecd8]'
                  }`}
                >
                  <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-3 font-sans text-[13px] text-[#8fa0b8]">
              {partners.length
                ? `Arcs on the map run to the biggest ${props.trade === 'buys' ? 'suppliers' : 'buyers'}, biggest first.`
                : 'Partners not yet listed for this country.'}
            </p>
            {partners.length > 0 && (
              <ol className="mt-2 flex flex-wrap gap-1.5">
                {partners.map(([iso, share]) => (
                  <li key={iso} className="h-7 px-2.5 rounded-full bg-[#0a2148] font-sans text-[13px] text-[#f4ecd8] inline-flex items-center gap-1.5">
                    {props.nameOf(iso)}
                    {share !== null && <span className="text-[#8fa0b8] tabular-nums">{fmtShare(share)}</span>}
                  </li>
                ))}
              </ol>
            )}
            <section className="mt-6">
              <h3 className={heading}>{props.trade === 'buys' ? 'What it buys' : 'What it sells'}</h3>
              {figures && (
                <div data-testid="atlas-trade-figures" className="mt-2 pb-3 mb-3 border-b border-[rgba(224,208,171,0.1)]">
                  <p className="font-serif text-[16px] leading-[1.45]">
                    {fmtBillions(figures.bn)} of goods in {props.tradeYear}. Biggest: {figures.goods.slice(0, 5).map(([k, v]) => `${k} ${fmtShare(v)}`).join(', ')}.
                  </p>
                  <p className="mt-1 font-sans text-[12px] leading-snug text-[#8fa0b8]">
                    <a href={tradeSource.url} target="_blank" rel="noopener noreferrer" className={`text-[#7fd6e4] hover:underline ${focusRing}`}>
                      {tradeSource.publisher}
                    </a>
                    . Services are not counted. The list below is our own reading of what stands out.
                  </p>
                </div>
              )}
              <ul className="mt-2 space-y-2.5">
                {(props.trade === 'buys' ? d.imports : d.exports).map((t) => (
                  <li key={t.item} className="font-serif text-[16px] leading-[1.4]">
                    {t.item}
                    {t.note && <span className="block font-sans text-[12px] text-[#8fa0b8] mt-0.5">{t.note}</span>}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        {tab === 'india' && <Bullets items={d.indiaLink} />}

        {tab === 'exam' && (
          <>
            <p className="font-sans text-[13px] text-[#8fa0b8]">Angles an examiner can take on {d.name}:</p>
            <Bullets items={d.examHooks} />
          </>
        )}

        <p className="mt-8 font-sans text-[12px] text-[#8fa0b8] leading-relaxed">{ATLAS_DRAFT_NOTE}</p>
      </div>
    </aside>
  );
}
