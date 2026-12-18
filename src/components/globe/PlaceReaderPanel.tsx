import { lessonsNear } from '../../data/earth-systems/lessons';
import { X, MapPin, ArrowUpRight, CircleSlash, Layers, Landmark, Coins, History } from 'lucide-react';
import { COUNTRY_DOSSIER_REGISTRY } from '../../data/earth-systems';
import { findNearestCoreSample } from '../../data/earth-systems/coreSampleIndia';
import { INDIAN_RIVERS_META_BY_NAME } from '../../data/earth-systems/indianRiversMeta';
import { koppenPlain, type PlaceExtras } from './globeClimate';
import { riverEnds } from './globeRivers';
import { COUNTRY_ATLAS_BY_ISO } from '../../data/earth-systems/country-atlas';
import type { PlaceReport } from './globeAtlas';
import { layerSwatch } from './globeAtlas';
import { formatLatLon } from './globeLenses';
import { LinkedText } from './conceptLinks';
import PlaceTimeline from './PlaceTimeline';
import SoilProfilePanel from './SoilProfilePanel';
import { lazy, Suspense } from 'react';

const PlaceDepth = lazy(() => import('./PlaceDepth'));

interface PlaceReaderPanelProps {
  report: PlaceReport | null;
  loading: boolean;
  onClose: () => void;
  onSelectNode: (nodeId: string) => void;
  onSelectCountry: (iso3: string) => void;
  onOpenAtlas?: (iso3: string) => void;
  /** Biome, climate systems, plate, river and Köppen class at this point (see globeClimate.ts). */
  extras?: PlaceExtras | null;
  onOpenConcept?: (id: string) => void;
  onSelectRiver?: (id: string) => void;
  onSelectRiverName?: (name: string) => void;
  onOpenLesson?: (lessonId: string) => void;
  /** Whether the soil layer is on the globe, and how to switch it on from the soil section. */
  soilsOn?: boolean;
  onShowSoils?: () => void;
}

const BOUNDARY_WORD = { convergent: 'colliding', divergent: 'pulling apart', transform: 'sliding past each other' } as const;

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';
/** Drop the threshold formulas (P_wdry < P_swet/10 and the like): the letters above say it in words. */
function plainMechanism(text: string) {
  return text.replace(/\s*\([^)]*(?:P_|T_|P_th|MAP)[^)]*\)/g, '').replace(/\s+([.,;])/g, '$1');
}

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
  onOpenLesson,
  soilsOn,
  onShowSoils,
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
  const kp = extras?.koppen ? koppenPlain(extras.koppen.code) : null;
  const ends = river ? riverEnds(river) : null;
  const riverMeta = river?.name ? INDIAN_RIVERS_META_BY_NAME[river.name.toLowerCase()] : undefined;
  const coreSample = report ? findNearestCoreSample(report.lat, report.lon, report.countryIso3) : null;
  // Lessons whose places lie near this point: the place leads into the lesson
  const nearLessons = report && !report.isOcean ? lessonsNear(report.lat, report.lon) : [];
  const coreLessonId = coreSample ? nearLessons[0]?.lesson.id ?? null : null;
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
                  {riverMeta && (
                    <div className="pt-2 border-t border-[rgba(95,196,212,0.18)] text-[12px] font-sans text-[#b5c1d1] space-y-1">
                      <p>
                        <span className="text-[#7fd6e4] font-semibold">{riverMeta.lengthKmNcert.toLocaleString('en-IN')} km</span> long (NCERT)
                        {riverMeta.cwc2024Bcm !== null &&
                          ` · ${riverMeta.cwc2024Bcm} BCM of water a year (CWC 2024, ${riverMeta.cwcRow ?? 'basin'})`}
                      </p>
                      <p>{riverMeta.treatyOrTribunalStatus}</p>
                    </div>
                  )}
                </dl>
              </section>
            )}

            {!report.isOcean && <PlaceTimeline lat={report.lat} lon={report.lon} />}

            {extras && (extras.factors.length > 0 || extras.biome || extras.koppen) && (
              <section data-testid="place-climate" className="mb-6">
                <h3 className={heading}>Why the climate is like this</h3>
                {kp?.year && (
                  <p data-testid="place-climate-year" className="mt-2.5 font-serif text-[17px] leading-[1.45] text-[#f4ecd8]">
                    {kp.year}
                  </p>
                )}

                {extras.factors.length > 0 && (
                  <>
                    <p className="mt-4 font-sans text-[12px] font-semibold uppercase tracking-[0.08em] text-[#8fa0b8]">What makes it so</p>
                    <ol className="mt-2 space-y-2.5">
                      {extras.factors.map((f, i) => (
                        <li key={`${f.concept}-${i}`} className="grid grid-cols-[20px_1fr] gap-2 font-serif text-[15px] leading-[1.5] text-[#dfe6ef]">
                          <span
                            aria-hidden="true"
                            className="mt-[3px] w-5 h-5 rounded-full bg-[rgba(95,196,212,0.14)] text-[#7fd6e4] font-sans text-[11px] font-semibold inline-flex items-center justify-center"
                          >
                            {i + 1}
                          </span>
                          <span>
                            <LinkedText text={f.text} onOpen={onOpenConcept} skip={f.concept} /> {link(f.concept, 'Why?')}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </>
                )}

                {extras.biome && (
                  <div className="mt-4 rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.16)] px-3 py-2.5">
                    <p className="flex items-start gap-2.5 font-serif text-[15px] leading-[1.45]">
                      <span aria-hidden="true" className="mt-[5px] w-3 h-3 rounded-[3px] shrink-0" style={{ background: extras.biome.biome.colour }} />
                      <span>
                        The land shows it: {link(`biome-${extras.biome.biome.num}`, extras.biome.biome.short.toLowerCase())}
                        {extras.biome.ecoregion && <span className="text-[#b5c1d1]"> ({extras.biome.ecoregion})</span>}.
                      </span>
                    </p>
                    <p className="mt-1.5 font-serif text-[14px] leading-[1.5] text-[#b5c1d1]">
                      <span className="font-sans text-[12px] text-[#8fa0b8]">What grows: </span>
                      {extras.biome.biome.grows}
                    </p>
                  </div>
                )}

                {extras.koppen && (
                  <details data-testid="place-koppen-card" className="group mt-4 rounded-[8px] border border-[rgba(95,196,212,0.28)] bg-[#050b1a]">
                    <summary className="list-none cursor-pointer px-3 py-2.5 flex items-center justify-between gap-2 font-sans text-[13px] text-[#dfe6ef] [&::-webkit-details-marker]:hidden">
                      <span>
                        Climate type <span className="font-semibold text-[#7fd6e4]">{extras.koppen.code}</span>
                        <span className="text-[#8fa0b8]"> · {extras.koppen.label}</span>
                      </span>
                      <span className="shrink-0 text-[12px] text-[#8fa0b8] group-open:hidden">What the letters mean</span>
                      <span className="shrink-0 text-[12px] text-[#8fa0b8] hidden group-open:inline">Hide</span>
                    </summary>
                    <div className="px-3 pb-3 space-y-2">
                      {kp && (
                        <dl className="space-y-1.5">
                          {kp.letters.map((l) => (
                            <div key={l.letter} className="grid grid-cols-[22px_1fr] gap-2 items-baseline">
                              <dt className="font-serif text-[18px] font-semibold text-[#7fd6e4] text-center">{l.letter}</dt>
                              <dd className="font-sans text-[13px] leading-snug text-[#dfe6ef]">{l.meaning}</dd>
                            </div>
                          ))}
                        </dl>
                      )}
                      <p className="font-sans text-[13px] leading-snug text-[#b5c1d1]">
                        <LinkedText text={plainMechanism(extras.koppen.mechanism)} onOpen={onOpenConcept} />
                      </p>
                      {extras.koppen.ncertNote && <p className="font-sans text-[12px] leading-snug text-[#fbbf24]">{extras.koppen.ncertNote}</p>}
                      <p className="font-sans text-[12px] leading-snug text-[#8fa0b8]">
                        Köppen–Geiger classes, letters as defined by Peel et al. (2007) and Beck et al. (2023).
                      </p>
                    </div>
                  </details>
                )}
                <p className="mt-2 font-sans text-[12px] text-[#6e7d94]">
                  Worked out from latitude, height, distance to the sea, the season and the vegetation here: an estimate, not a measured climate record.
                </p>
              </section>
            )}

            {!report.isOcean && (
              <SoilProfilePanel lat={report.lat} lon={report.lon} onOpenConcept={onOpenConcept} soilsOn={soilsOn} onShowSoils={onShowSoils} />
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

            {coreSample && (
              <section data-testid="place-core-sample" className={section}>
                <details className="group">
                <summary className={`cursor-pointer list-none rounded-[6px] ${focusRing}`}>
                  <h3 className={`${heading} flex items-center gap-1.5`}>
                    <Layers className="w-3.5 h-3.5 text-[#5fc4d4]" aria-hidden="true" />
                    Read this place across four subjects
                  </h3>
                  <p className="mt-1 font-sans text-[13px] text-[#8fa0b8]">
                    {coreSample.title}: land, history, polity and economy.{' '}
                    <span className="text-[#7fd6e4] group-open:hidden">Open</span>
                  </p>
                </summary>
                <div className="mt-3 space-y-2.5">
                  <div className="rounded-[8px] bg-[#050b1a] border border-[rgba(95,196,212,0.2)] p-3">
                    <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7fd6e4]">
                      1 · Land & Climate ({coreSample.strata.land_climate.koppen_code})
                    </p>
                    <p className="mt-1 font-serif text-[14.5px] text-[#dfe6ef]"><LinkedText text={coreSample.strata.land_climate.summary} onOpen={onOpenConcept} /></p>
                    <p className="mt-1 font-sans text-[11.5px] text-[#94a3b8]">{coreSample.strata.land_climate.points[0]}</p>
                  </div>
                  <div className="rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.2)] p-3">
                    <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.08em] text-[#e0d0ab] flex items-center gap-1">
                      <History className="w-3 h-3" aria-hidden="true" />
                      2 · History & Evidence ({coreSample.strata.history_evidence.year_range})
                    </p>
                    <p className="mt-1 font-serif text-[14.5px] text-[#dfe6ef]">{coreSample.strata.history_evidence.summary}</p>
                    <p className="mt-1 font-sans text-[11.5px] text-[#94a3b8]">{coreSample.strata.history_evidence.points[0]}</p>
                  </div>
                  <div className="rounded-[8px] bg-[#050b1a] border border-[#a78bfa]/30 p-3">
                    <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.08em] text-[#c4b5fd] flex items-center gap-1">
                      <Landmark className="w-3 h-3" aria-hidden="true" />
                      3 · Governance & Polity
                    </p>
                    <p className="mt-1 font-serif text-[14.5px] text-[#dfe6ef]">{coreSample.strata.polity_governance.summary}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {coreSample.strata.polity_governance.constitutional_provisions.map((prov) => (
                        <span key={prov} className="px-2 py-0.5 rounded bg-[#0a2148] font-sans text-[12px] text-[#c4b5fd]">
                          {prov}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-[8px] bg-[#050b1a] border border-[#34d399]/30 p-3">
                    <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6ee7b7] flex items-center gap-1">
                      <Coins className="w-3 h-3" aria-hidden="true" />
                      4 · Economy & Trade Corridor
                    </p>
                    <p className="mt-1 font-serif text-[14.5px] text-[#dfe6ef]">{coreSample.strata.economy_livelihood.summary}</p>
                    <p className="mt-1 font-sans text-[11.5px] text-[#94a3b8]">{coreSample.strata.economy_livelihood.key_assets.join(' · ')}</p>
                  </div>
                </div>
                </details>
                {onOpenLesson && coreLessonId && (
                  <button
                    type="button"
                    data-testid="core-sample-open-lesson"
                    onClick={() => onOpenLesson(coreLessonId)}
                    className={`mt-3 w-full h-10 rounded-[7px] bg-[#0194a8]/20 border border-[#5fc4d4]/45 text-[#7fd6e4] hover:bg-[#0194a8]/30 font-sans text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${focusRing}`}
                  >
                    Start the {nearLessons[0]?.lesson.short_name} lesson
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </section>
            )}

            {onOpenLesson && nearLessons.length > 0 && !coreSample && (
              <section data-testid="place-lessons" className={section}>
                <h3 className={heading}>Lessons that pass through here</h3>
                <ul className="mt-2 space-y-1.5">
                  {nearLessons.map(({ lesson, nodeLabel }) => (
                    <li key={lesson.id}>
                      <button
                        type="button"
                        data-testid={`place-lesson-${lesson.id}`}
                        onClick={() => onOpenLesson(lesson.id)}
                        className={`w-full min-h-11 px-3 py-2 rounded-[7px] bg-[#0194a8]/15 border border-[#5fc4d4]/35 hover:bg-[#0194a8]/25 text-left cursor-pointer ${focusRing}`}
                      >
                        <span className="flex items-center justify-between gap-2 font-sans text-[14px] font-semibold text-[#7fd6e4]">
                          {lesson.short_name} · {lesson.minutes} min
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </span>
                        <span className="mt-0.5 block font-sans text-[12px] leading-snug text-[#b5c1d1]">Near here: {nodeLabel}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <Suspense fallback={null}>
              <PlaceDepth lat={report.lat} lon={report.lon} iso3={report.countryIso3} isOcean={report.isOcean} />
            </Suspense>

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
