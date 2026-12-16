import { X, MapPin, ArrowUpRight, CircleSlash } from 'lucide-react';
import { COUNTRY_DOSSIER_REGISTRY } from '../../data/earth-systems';
import type { PlaceExtras } from './globeClimate';
import { riverEnds } from './globeRivers';
import { COUNTRY_ATLAS_BY_ISO } from '../../data/earth-systems/country-atlas';
import type { PlaceReport } from './globeAtlas';
import { layerSwatch } from './globeAtlas';
import { formatLatLon } from './globeLenses';

interface PlaceReaderPanelProps {
  report: PlaceReport | null;
  loading: boolean;
  onClose: () => void;
  onSelectNode: (nodeId: string) => void;
  onSelectCountry: (iso3: string) => void;
  onOpenAtlas?: (iso3: string) => void;
  /** Biome, climate systems, plate and river at this point (see globeClimate.ts). */
  extras?: PlaceExtras | null;
  onOpenConcept?: (id: string) => void;
  onSelectRiver?: (id: string) => void;
  onSelectRiverName?: (name: string) => void;
}

const BOUNDARY_WORD = { convergent: 'colliding', divergent: 'pulling apart', transform: 'sliding past each other' } as const;

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';
const heading = 'font-sans text-[13px] font-semibold text-[#e0d0ab]';
const section = 'pt-6 mt-6 border-t border-[rgba(224,208,171,0.1)]';

/**
 * Reads any point a student taps: where it is, what the ground, air and water are doing there,
 * which of the globe's causal chains pass through, and what plainly does not apply.
 */
export default function PlaceReaderPanel({
  report,
  loading,
  onClose,
  onSelectNode,
  onSelectCountry,
  onOpenAtlas,
  extras,
  onOpenConcept,
  onSelectRiver,
  onSelectRiverName,
}: PlaceReaderPanelProps) {
  const link = (id: string, text: string) =>
    onOpenConcept ? (
      <button
        type="button"
        data-testid={`place-concept-${id}`}
        onClick={() => onOpenConcept(id)}
        className={`inline font-sans text-[14px] text-[#7fd6e4] hover:text-[#b5eef6] underline decoration-[#5fc4d4]/40 underline-offset-[3px] hover:decoration-[#5fc4d4] cursor-pointer rounded-[3px] ${focusRing}`}
      >
        {text}
      </button>
    ) : (
      <span>{text}</span>
    );
  const river = extras?.river?.river ?? null;
  const ends = river ? riverEnds(river) : null;
  const dossierIso = report?.countryIso3 && COUNTRY_DOSSIER_REGISTRY[report.countryIso3] ? report.countryIso3 : null;
  const atlasIso = report?.countryIso3 && COUNTRY_ATLAS_BY_ISO[report.countryIso3] ? report.countryIso3 : null;

  return (
    <aside
      data-testid="place-reader-panel"
      aria-label={report ? `About ${report.title}` : 'Place reader'}
      className="h-full flex flex-col bg-[#071630] border-t md:border border-[rgba(224,208,171,0.18)] text-[#f4ecd8] motion-safe:animate-[tark-fade-in_200ms_ease-out]"
    >
      <header className="shrink-0 px-5 pt-4 pb-4 border-b border-[rgba(224,208,171,0.1)]">
        <div className="flex items-center justify-between gap-3">
          <p className="font-sans text-[13px] text-[#8fa0b8] truncate">
            {report?.isOcean ? 'A point at sea' : 'A point on the map'}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close place reader"
            className={`w-9 h-9 -mr-2 shrink-0 rounded-[7px] text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.06)] inline-flex items-center justify-center cursor-pointer ${focusRing}`}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <h2 className="font-serif text-[26px] leading-[1.15] mt-1">{report ? report.title : 'Reading this place…'}</h2>
        {report && (
          <p className="mt-2 font-sans text-[13px] text-[#8fa0b8] inline-flex flex-wrap items-center gap-x-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#5fc4d4]" aria-hidden="true" />
            {report.subtitle && <span>{report.subtitle} ·</span>}
            <span>{formatLatLon([report.lat, report.lon])}</span>
          </p>
        )}
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain px-5 py-5">
        {loading && !report && <p className="font-serif text-[16px] text-[#b5c1d1]">Loading the map data…</p>}

        {report && (
          <>
            {river && ends && (
              <section data-testid="place-river" className="-mx-1 mb-6 px-4 py-3.5 rounded-[9px] bg-[rgba(95,196,212,0.07)] border border-[rgba(95,196,212,0.22)]">
                <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#7fd6e4]">River</p>
                <h3 className="mt-0.5 font-serif text-[22px] leading-tight">
                  {onSelectRiver ? (
                    <button type="button" onClick={() => onSelectRiver(river.id)} className={`text-left hover:text-[#d8f1ff] cursor-pointer rounded-[3px] ${focusRing}`}>
                      The {river.name}
                    </button>
                  ) : (
                    <>The {river.name}</>
                  )}
                  {river.alt && <span className="ml-2 font-sans text-[13px] text-[#8fa0b8]">also {river.alt}</span>}
                </h3>
                <p className="mt-1 font-sans text-[13px] text-[#8fa0b8]">About {river.km.toLocaleString()} km along its main channel</p>
                <dl className="mt-3 space-y-2">
                  <div className="grid grid-cols-[74px_1fr] gap-x-3">
                    <dt className="font-sans text-[13px] text-[#8fa0b8] pt-[3px]">Source</dt>
                    <dd className="font-serif text-[16px] leading-[1.45]">{ends.rises}.</dd>
                  </div>
                  <div className="grid grid-cols-[74px_1fr] gap-x-3">
                    <dt className="font-sans text-[13px] text-[#8fa0b8] pt-[3px]">Mouth</dt>
                    <dd className="font-serif text-[16px] leading-[1.45]">
                      {river.into?.kind === 'river' && river.into.id && onSelectRiver ? (
                        <>
                          Joins the{' '}
                          <button type="button" onClick={() => onSelectRiver(river.into!.id as string)} className={`text-[#7fd6e4] hover:text-[#b5eef6] underline decoration-[#5fc4d4]/40 underline-offset-[3px] cursor-pointer ${focusRing}`}>
                            {river.into.name}
                          </button>
                          .
                        </>
                      ) : (
                        <>{ends.ends}.</>
                      )}
                    </dd>
                  </div>
                  {river.tribs && river.tribs.length > 0 && (
                    <div className="grid grid-cols-[74px_1fr] gap-x-3">
                      <dt className="font-sans text-[13px] text-[#8fa0b8] pt-[3px]">Joined by</dt>
                      <dd className="flex flex-wrap gap-1">
                        {river.tribs.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => onSelectRiverName?.(t)}
                            className={`h-7 px-2.5 rounded-full border border-[rgba(95,196,212,0.3)] hover:border-[#5fc4d4] font-sans text-[13px] text-[#a6e3ee] cursor-pointer ${focusRing}`}
                          >
                            {t}
                          </button>
                        ))}
                      </dd>
                    </div>
                  )}
                </dl>
              </section>
            )}

            {extras && (extras.factors.length > 0 || extras.biome) && (
              <section data-testid="place-climate" className="mb-6">
                <h3 className={heading}>Why the climate is like this</h3>
                {extras.biome && (
                  <p className="mt-2.5 flex items-start gap-2.5 font-serif text-[16px] leading-[1.45]">
                    <span aria-hidden="true" className="mt-[5px] w-3 h-3 rounded-[3px] shrink-0" style={{ background: extras.biome.biome.colour }} />
                    <span>
                      {link(`biome-${extras.biome.biome.num}`, extras.biome.biome.short)}
                      {extras.biome.ecoregion && <span className="text-[#b5c1d1]">: {extras.biome.ecoregion}</span>}
                    </span>
                  </p>
                )}
                <ul className="mt-3 space-y-2.5">
                  {extras.factors.map((f, i) => (
                    <li key={`${f.concept}-${i}`} className="font-serif text-[15px] leading-[1.5] text-[#dfe6ef]">
                      {f.text} {link(f.concept, 'Why?')}
                    </li>
                  ))}
                </ul>
                {extras.biome && (
                  <p className="mt-3 font-serif text-[15px] leading-[1.5] text-[#b5c1d1]">
                    <span className="font-sans text-[13px] text-[#8fa0b8]">What grows: </span>
                    {extras.biome.biome.grows}
                  </p>
                )}
                <p className="mt-2 font-sans text-[12px] text-[#6e7d94]">Rules of thumb from latitude, height, the coast and the season, not measured weather.</p>
              </section>
            )}

            {extras?.plate && (
              <section data-testid="place-plate" className="mb-6">
                <h3 className={heading}>Under your feet</h3>
                <p className="mt-2.5 font-serif text-[16px] leading-[1.5]">
                  On the {link(`plate-${extras.plate.code}`, extras.plate.name)}.
                  {extras.plate.boundary && (
                    <>
                      {' '}
                      It meets the {link(`plate-${extras.plate.boundary.other}`, extras.plate.boundary.otherName)}{' '}
                      {extras.plate.boundary.km < 25 ? 'right here' : `about ${Math.round(extras.plate.boundary.km / 10) * 10} km away`}, where the plates are{' '}
                      {link(extras.plate.boundary.type, BOUNDARY_WORD[extras.plate.boundary.type])}.
                    </>
                  )}
                </p>
              </section>
            )}

            {report.sections.map((sec, i) => (
              <section key={sec.title} className={i === 0 && !extras ? '' : section}>
                <h3 className={heading}>{sec.title}</h3>
                <dl className="mt-3 space-y-3">
                  {sec.facts.map((f) => (
                    <div key={f.label} className="grid grid-cols-[92px_1fr] gap-x-3">
                      <dt className="font-sans text-[13px] text-[#8fa0b8] pt-[3px]">{f.label}</dt>
                      <dd className="font-serif text-[16px] leading-[1.45] text-[#f4ecd8]">
                        {f.text}
                        {f.nodeId && (
                          <button
                            type="button"
                            onClick={() => onSelectNode(f.nodeId as string)}
                            className={`ml-1.5 inline-flex items-center gap-0.5 font-sans text-[13px] text-[#5fc4d4] hover:text-[#8fe0ec] underline-offset-2 hover:underline cursor-pointer rounded-[4px] ${focusRing}`}
                          >
                            Why
                            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          </button>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}

            {report.chains.length > 0 && (
              <section className={section}>
                <h3 className={heading}>Chains that run through here</h3>
                <p className="mt-1 font-serif text-[15px] text-[#b5c1d1]">Open one to see the cause and effect it belongs to.</p>
                <ul className="mt-3 space-y-1">
                  {report.chains.map((c) => (
                    <li key={c.nodeId}>
                      <button
                        type="button"
                        onClick={() => onSelectNode(c.nodeId)}
                        className={`w-full min-h-10 px-2 -mx-2 rounded-[6px] flex items-center gap-2.5 text-left hover:bg-[rgba(224,208,171,0.06)] cursor-pointer ${focusRing}`}
                      >
                        <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ background: layerSwatch(c.layer) }} />
                        <span className="flex-1 font-sans text-[14px] text-[#f4ecd8]">{c.name}</span>
                        <span className="font-sans text-[12px] text-[#8fa0b8]">
                          {c.km < 25 ? 'here' : `${Math.round(c.km / 10) * 10} km`}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {report.notHere.length > 0 && (
              <section className={section}>
                <h3 className={heading}>What does not apply here</h3>
                <ul className="mt-3 space-y-2">
                  {report.notHere.map((n) => (
                    <li key={n} className="flex gap-2.5 font-serif text-[15px] leading-[1.45] text-[#b5c1d1]">
                      <CircleSlash className="w-3.5 h-3.5 mt-[5px] shrink-0 text-[#8fa0b8]" aria-hidden="true" />
                      {n}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {(dossierIso || (atlasIso && onOpenAtlas)) && (
              <section className={`${section} space-y-2`}>
                {atlasIso && onOpenAtlas && (
                  <button
                    type="button"
                    data-testid="place-open-atlas"
                    onClick={() => onOpenAtlas(atlasIso)}
                    className={`w-full h-11 rounded-[7px] bg-[#e0d0ab] hover:bg-[#f4ecd8] text-[#050b1a] font-sans text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${focusRing}`}
                  >
                    {COUNTRY_ATLAS_BY_ISO[atlasIso].name}: what it grows, mines and trades
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
                {dossierIso && (
                <button
                  type="button"
                  onClick={() => onSelectCountry(dossierIso)}
                  className={`w-full h-11 rounded-[7px] border border-[rgba(224,208,171,0.3)] text-[#e0d0ab] hover:bg-[rgba(224,208,171,0.06)] font-sans text-[14px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${focusRing}`}
                >
                  Open the {COUNTRY_DOSSIER_REGISTRY[dossierIso].name} dossier
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                )}
              </section>
            )}

            <p className="mt-6 font-sans text-[12px] text-[#8fa0b8] leading-relaxed">
              Read from the globe’s own map data: Natural Earth boundaries and places, plate boundaries (Bird 2003),
              volcanoes and the 1° relief grid. Heights are bands, not surveyed values.
            </p>
          </>
        )}
      </div>
    </aside>
  );
}
