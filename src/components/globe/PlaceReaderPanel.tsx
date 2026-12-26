import { lazy, Suspense, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { COUNTRY_DOSSIER_REGISTRY } from '../../data/earth-systems';
import { COUNTRY_ATLAS_BY_ISO } from '../../data/earth-systems/country-atlas';
import { findNearestCoreSample } from '../../data/earth-systems/coreSampleIndia';
import { findDistrict } from '../../data/earth-systems/districts';
import { INDIAN_RIVERS_META_BY_NAME } from '../../data/earth-systems/indianRiversMeta';
import { lessonsNear } from '../../data/earth-systems/lessons';
import { LinkedText } from './conceptLinks';
import type { PlaceFact, PlaceReport } from './globeAtlas';
import { koppenPlain, type PlaceExtras } from './globeClimate';
import { formatLatLon, type LensKey } from './globeLenses';
import { riverEnds } from './globeRivers';
import { FoldRow, OpenRow, PanelShell, focusRing, mainButton, plainButton } from './globeUi';
import type { PlaceQuestions } from './PlaceDepth';
import PlaceTimeline from './PlaceTimeline';
import SoilProfilePanel from './SoilProfilePanel';

const YearOfWeather = lazy(() => import('./PlaceDepth').then((m) => ({ default: m.YearOfWeather })));
const CountryEconomy = lazy(() => import('./PlaceDepth').then((m) => ({ default: m.CountryEconomy })));
const DistrictProfile = lazy(() => import('./DistrictProfile'));

interface PlaceReaderPanelProps {
  /** The topic on the globe: its row opens first. */
  topic: LensKey;
  /** The open row. Undefined until the student chooses, null once they have closed them all. */
  row?: string | null;
  onRow: (row: string | null) => void;
  /** The globe is showing another age, and this reading is not. */
  notNow: boolean;
  /** Closes the reading: a question about this place. */
  question?: ReactNode;
  report: PlaceReport | null;
  /** What the student asked for by name. An area is not the one district under its label. */
  called?: { name: string; area: boolean } | null;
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
  /** Turn the globe to a look-alike district without leaving this reading. */
  onFly?: (lat: number, lon: number) => void;
  /** Whether the soil layer is on the globe, and how to switch it on from the soil section. */
  soilsOn?: boolean;
  onShowSoils?: () => void;
}

type RowKey = LensKey | 'stories' | 'exam';

interface Row {
  key: RowKey;
  label: string;
  /** One fact already to hand, shown while the row is closed. */
  note?: string;
  body: ReactNode;
}

const BOUNDARY_WORD = { convergent: 'colliding', divergent: 'pulling apart', transform: 'sliding past each other' } as const;

/** Drop the threshold formulas (P_wdry < P_swet/10 and the like): the letters above say it in words. */
function plainMechanism(text: string) {
  return text.replace(/\s*\([^)]*(?:P_|T_|P_th|MAP)[^)]*\)/g, '').replace(/\s+([.,;])/g, '$1');
}

const heading = 'font-sans text-[13px] font-semibold text-[#e0d0ab]';
const reading = 'font-serif text-[16px] leading-[1.5]';
const inlineLink = `inline text-[#7fd6e4] hover:text-[#b5eef6] underline decoration-[#5fc4d4]/40 underline-offset-[3px] hover:decoration-[#5fc4d4] cursor-pointer rounded-[3px] ${focusRing}`;

/** The row to open for a topic: its own if this place has one, otherwise the first. */
export function rowForTopic(topic: LensKey, rows: string[]): string | null {
  return rows.includes(topic) ? topic : rows[0] ?? null;
}

const kmAway = (km: number) => (km < 25 ? 'here' : `${Math.round(km / 10) * 10} km`);

/** The row each fact of a report belongs in. A lake with no river beside it is read as part of the land. */
function rowForFact(label: string, isOcean: boolean, hasRiver: boolean): RowKey {
  switch (label) {
    case 'Country':
      return 'people';
    case 'Nearest city':
      return isOcean ? 'ocean' : 'people';
    case 'Latitude':
    case 'Winds':
      return 'rain';
    case 'Current':
      return 'ocean';
    case 'Height':
      return isOcean ? 'ocean' : 'land';
    case 'River':
      return 'rivers';
    case 'Lake':
      return isOcean ? 'ocean' : hasRiver ? 'rivers' : 'land';
    default:
      return 'land';
  }
}

function rowForAbsence(text: string, hasRiver: boolean): RowKey {
  if (/monsoon/.test(text)) return 'rain';
  if (/causal chains/.test(text)) return 'stories';
  return /river/.test(text) && hasRiver ? 'rivers' : 'land';
}

function Facts({ facts, onSelectNode }: { facts: PlaceFact[]; onSelectNode: (nodeId: string) => void }) {
  if (!facts.length) return null;
  return (
    <dl className="space-y-3">
      {facts.map((f) => (
        <div key={f.label} className="grid grid-cols-[92px_1fr] gap-x-3">
          <dt className="font-sans text-[13px] text-[#a3b1c4] pt-[3px]">{f.label}</dt>
          <dd className={reading}>
            {f.text}
            {f.nodeId && (
              <>
                {' '}
                <button type="button" onClick={() => onSelectNode(f.nodeId!)} className={`font-sans text-[14px] ${inlineLink}`}>
                  Why?
                </button>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** What plainly does not apply here. */
function Absences({ lines }: { lines: string[] }) {
  return lines.map((n) => (
    <p key={n} className="font-serif text-[15px] leading-[1.45] text-[#b5c1d1]">
      {n}
    </p>
  ));
}

function Chains({ chains, onSelectNode }: { chains: PlaceReport['chains']; onSelectNode: (nodeId: string) => void }) {
  return chains.map((c) => <OpenRow key={c.nodeId} label={c.name} note={kmAway(c.km)} onClick={() => onSelectNode(c.nodeId)} />);
}

function useDistrictName(report: PlaceReport | null): string | null {
  const [found, setFound] = useState<{ at: string; name: string } | null>(null);
  const at = report?.countryIso3 === 'IND' ? `${report.lat},${report.lon}` : null;
  useEffect(() => {
    if (!at) return;
    let alive = true;
    const [lat, lon] = at.split(',').map(Number);
    findDistrict(lat, lon)
      .then((f) => alive && setFound(f && { at, name: f.d.name }))
      .catch((e) => console.warn('[globe] districts load warning:', e));
    return () => {
      alive = false;
    };
  }, [at]);
  return found && found.at === at ? found.name : null;
}

function useQuestions(lat: number | undefined, lon: number | undefined): PlaceQuestions {
  const [questions, setQuestions] = useState<PlaceQuestions>([]);
  useEffect(() => {
    if (lat === undefined || lon === undefined) return;
    let alive = true;
    setQuestions([]);
    import('./PlaceDepth')
      .then((m) => alive && setQuestions(m.questionsNear(lat, lon)))
      .catch((e) => console.warn('[globe] exam questions load warning:', e));
    return () => {
      alive = false;
    };
  }, [lat, lon]);
  return questions;
}

/**
 * Reads any point a student taps, as questions with one open at a time. A question this place has
 * nothing to say about is left out.
 */
export default function PlaceReaderPanel({
  topic,
  row,
  onRow,
  notNow,
  question,
  report,
  called,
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
  onFly,
  soilsOn,
  onShowSoils,
}: PlaceReaderPanelProps) {
  const under = useDistrictName(report);
  const district = called?.area ? null : under;
  const title = called?.name ?? district ?? report?.title;
  const questions = useQuestions(report?.lat, report?.lon);

  const rows = report ? placeRows(report) : [];
  const keys: string[] = rows.map((r) => r.key);
  const open = row === null ? null : row !== undefined && keys.includes(row) ? row : rowForTopic(topic, keys);

  // The row above folding away can carry the one just opened out of sight
  useLayoutEffect(() => {
    const head = open && document.getElementById(`place-row-${open}`)?.previousElementSibling;
    const box = head && head.closest('.overflow-y-auto');
    if (!box) return;
    const y = head.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (y < 0 || y > box.clientHeight / 2) box.scrollTop += y;
  }, [open, report?.lat, report?.lon]);

  function placeRows(place: PlaceReport): Row[] {
    const { lat, lon, isOcean, countryIso3 } = place;
    const link = (id: string, text: string) =>
      onOpenConcept ? (
        <button type="button" data-testid={`place-concept-${id}`} onClick={() => onOpenConcept(id)} className={inlineLink}>
          {text}
        </button>
      ) : (
        <span>{text}</span>
      );

    const allFacts = place.sections.flatMap((s) => s.facts);
    const river = extras?.river?.river ?? null;
    const ends = river && riverEnds(river);
    const riverMeta = river?.name ? INDIAN_RIVERS_META_BY_NAME[river.name.toLowerCase()] : undefined;
    const hasRiver = Boolean(river) || allFacts.some((f) => f.label === 'River');
    const factsIn = (key: RowKey) => allFacts.filter((f) => rowForFact(f.label, isOcean, hasRiver) === key);
    const factText = (label: string) => allFacts.find((f) => f.label === label)?.text;
    const absentIn = (key: RowKey) => place.notHere.filter((n) => rowForAbsence(n, hasRiver) === key);

    const kp = extras?.koppen ? koppenPlain(extras.koppen.code) : null;
    const plate = extras?.plate ?? null;
    const biome = extras?.biome ?? null;
    const dossierIso = countryIso3 && COUNTRY_DOSSIER_REGISTRY[countryIso3] ? countryIso3 : null;
    const atlasIso = countryIso3 && COUNTRY_ATLAS_BY_ISO[countryIso3] ? countryIso3 : null;
    const nearestCity = factText('Nearest city');

    const anchors = place.chains.filter((c) => c.layer === 'historical_chokepoints');
    const causal = place.chains.filter((c) => c.layer !== 'historical_chokepoints');
    const coreSample = findNearestCoreSample(lat, lon, countryIso3);
    // Lessons whose places lie near this point: the place leads into the lesson
    const nearLessons = onOpenLesson && !isOcean ? lessonsNear(lat, lon) : [];
    // The four-subject reading has its own button into the nearest one
    const listedLessons = coreSample ? nearLessons.slice(1) : nearLessons;

    const rows: Row[] = [];

    if (countryIso3 || factsIn('people').length > 0)
      rows.push({
        key: 'people',
        label: 'Who lives here, and how do they earn?',
        note: nearestCity && `Nearest city: ${nearestCity}`,
        body: (
          <>
            {countryIso3 === 'IND' && !called?.area && (
              <Suspense fallback={null}>
                <DistrictProfile key={`${lat},${lon}`} lat={lat} lon={lon} onFly={onFly} />
              </Suspense>
            )}
            <Facts facts={factsIn('people')} onSelectNode={onSelectNode} />
            {countryIso3 && (
              <Suspense fallback={null}>
                <CountryEconomy key={countryIso3} iso3={countryIso3} />
              </Suspense>
            )}
            {atlasIso && onOpenAtlas && (
              <button type="button" data-testid="place-open-atlas" onClick={() => onOpenAtlas(atlasIso)} className={`w-full py-2 ${mainButton}`}>
                {COUNTRY_ATLAS_BY_ISO[atlasIso].name}: what it grows, mines and trades
              </button>
            )}
            {dossierIso && (
              <button type="button" onClick={() => onSelectCountry(dossierIso)} className={`w-full py-2 ${plainButton}`}>
                Open the {COUNTRY_DOSSIER_REGISTRY[dossierIso].name} dossier
              </button>
            )}
          </>
        ),
      });

    rows.push({
      key: 'rain',
      label: 'What does the weather do?',
      note: kp?.year,
      body: (
        <>
          {extras && (
            <section data-testid="place-climate" className="space-y-4">
              {kp?.year && (
                <p data-testid="place-climate-year" className="font-serif text-[17px] leading-[1.45]">
                  {kp.year}
                </p>
              )}
              {extras.factors.length > 0 && (
                <div>
                  <h4 className={heading}>What makes it so</h4>
                  <ol className="mt-2 pl-5 list-decimal space-y-2.5 marker:font-sans marker:text-[13px] marker:text-[#a3b1c4]">
                    {extras.factors.map((f, i) => (
                      <li key={`${f.concept}-${i}`} className="pl-1 font-serif text-[15px] leading-[1.5] text-[#dfe6ef]">
                        <LinkedText text={f.text} onOpen={onOpenConcept} skip={f.concept} /> {link(f.concept, 'Why?')}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              <div>
                {extras.koppen && (
                  <details data-testid="place-koppen-card" className="group mt-4 rounded-[8px] border border-[rgba(95,196,212,0.28)] bg-[#050b1a]">
                    <summary className="list-none cursor-pointer min-h-11 px-3 py-2.5 flex items-center justify-between gap-2 font-sans text-[13px] text-[#dfe6ef] [&::-webkit-details-marker]:hidden">
                      <span>
                        Climate type <span className="font-semibold text-[#7fd6e4]">{extras.koppen.code}</span>
                        <span className="text-[#a3b1c4]"> · {extras.koppen.label}</span>
                      </span>
                      <span className="shrink-0 text-[13px] text-[#a3b1c4] group-open:hidden">What the letters mean</span>
                      <span className="shrink-0 text-[13px] text-[#a3b1c4] hidden group-open:inline">Hide</span>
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
                      {extras.koppen.ncertNote && <p className="font-sans text-[13px] leading-snug text-[#fbbf24]">{extras.koppen.ncertNote}</p>}
                      <p className="font-sans text-[12px] leading-snug text-[#8fa0b8]">
                        Köppen–Geiger classes, letters as defined by Peel et al. (2007) and Beck et al. (2023).
                      </p>
                    </div>
                  </details>
                )}
                <p className="mt-2 font-sans text-[12px] leading-snug text-[#8fa0b8]">
                  Worked out from latitude, height, distance to the sea, the season and the vegetation here: an estimate, not a measured climate record.
                </p>
              </div>
            </section>
          )}
          <Facts facts={factsIn('rain')} onSelectNode={onSelectNode} />
          <Absences lines={absentIn('rain')} />
          {!isOcean && (
            <Suspense fallback={null}>
              <YearOfWeather lat={lat} lon={lon} />
            </Suspense>
          )}
        </>
      ),
    });

    if (!isOcean || biome)
      rows.push({
        key: 'biomes',
        label: 'What is the ground like, and what grows?',
        note: biome?.biome.short,
        body: (
          <>
            {biome && (
              <div>
                <p className={reading}>
                  Natural cover: {link(`biome-${biome.biome.num}`, biome.biome.short.toLowerCase())}
                  {biome.ecoregion && <span className="text-[#b5c1d1]"> ({biome.ecoregion})</span>}.
                </p>
                <p className="mt-1.5 font-serif text-[15px] leading-[1.5] text-[#b5c1d1]">What grows: {biome.biome.grows}</p>
              </div>
            )}
            {!isOcean && <SoilProfilePanel lat={lat} lon={lon} onOpenConcept={onOpenConcept} soilsOn={soilsOn} onShowSoils={onShowSoils} />}
          </>
        ),
      });

    if (plate || factsIn('land').length > 0 || absentIn('land').length > 0)
      rows.push({
        key: 'land',
        label: isOcean ? 'How was the sea floor made?' : 'How was the land made?',
        note: isOcean ? plate?.name : factText('Height'),
        body: (
          <>
            {plate && (
              <p data-testid="place-plate" className={reading}>
                On the {link(`plate-${plate.code}`, plate.name)}.
                {plate.boundary && (
                  <>
                    {' '}
                    It meets the {link(`plate-${plate.boundary.other}`, plate.boundary.otherName)}{' '}
                    {plate.boundary.km < 25 ? 'right here' : `about ${Math.round(plate.boundary.km / 10) * 10} km away`}, where the plates are{' '}
                    {link(plate.boundary.type, BOUNDARY_WORD[plate.boundary.type])}.
                  </>
                )}
              </p>
            )}
            <Facts facts={factsIn('land')} onSelectNode={onSelectNode} />
            <Absences lines={absentIn('land')} />
          </>
        ),
      });

    if (hasRiver)
      rows.push({
        key: 'rivers',
        label: 'Where does its water go?',
        note: river ? `The ${river.name}` : factText('River'),
        body: (
          <>
            {river && ends && (
              <section data-testid="place-river">
                <h4 className="font-serif text-[21px] leading-tight">
                  {onSelectRiver ? (
                    <button type="button" onClick={() => onSelectRiver(river.id)} className={`text-left hover:text-[#7fd6e4] cursor-pointer rounded-[3px] ${focusRing}`}>
                      The {river.name}
                    </button>
                  ) : (
                    <>The {river.name}</>
                  )}
                  {river.alt && <span className="ml-2 font-sans text-[13px] text-[#a3b1c4]">also {river.alt}</span>}
                </h4>
                <p className="mt-1 font-sans text-[13px] text-[#a3b1c4]">About {river.km.toLocaleString()} km along its main channel</p>
                <dl className="mt-3 space-y-2">
                  <div className="grid grid-cols-[74px_1fr] gap-x-3">
                    <dt className="font-sans text-[13px] text-[#a3b1c4] pt-[3px]">Source</dt>
                    <dd className={reading}>{ends.rises}.</dd>
                  </div>
                  <div className="grid grid-cols-[74px_1fr] gap-x-3">
                    <dt className="font-sans text-[13px] text-[#a3b1c4] pt-[3px]">Mouth</dt>
                    <dd className={reading}>
                      {river.into?.kind === 'river' && river.into.id && onSelectRiver ? (
                        <>
                          Joins the{' '}
                          <button type="button" onClick={() => onSelectRiver(river.into!.id as string)} className={inlineLink}>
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
                      <dt className="font-sans text-[13px] text-[#a3b1c4] pt-3">Joined by</dt>
                      <dd className="flex flex-wrap gap-1.5">
                        {river.tribs.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => onSelectRiverName?.(t)}
                            className={`min-h-11 px-3 rounded-[8px] border border-[rgba(224,208,171,0.22)] hover:border-[#e0d0ab] font-sans text-[14px] text-[#dfe6ef] cursor-pointer ${focusRing}`}
                          >
                            {t}
                          </button>
                        ))}
                      </dd>
                    </div>
                  )}
                </dl>
                {riverMeta && (
                  <div className="mt-3 font-sans text-[13px] leading-snug text-[#b5c1d1] space-y-1">
                    <p>
                      <span className="text-[#f4ecd8] font-semibold">{riverMeta.lengthKmNcert.toLocaleString('en-IN')} km</span> long (NCERT)
                      {riverMeta.cwc2024Bcm !== null && ` · ${riverMeta.cwc2024Bcm} BCM of water a year (CWC 2024, ${riverMeta.cwcRow ?? 'basin'})`}
                    </p>
                    <p>{riverMeta.treatyOrTribunalStatus}</p>
                  </div>
                )}
              </section>
            )}
            <Facts facts={factsIn('rivers')} onSelectNode={onSelectNode} />
            <Absences lines={absentIn('rivers')} />
          </>
        ),
      });

    if (isOcean || factsIn('ocean').length > 0)
      rows.push({
        key: 'ocean',
        label: 'What does the sea do here?',
        note: factText(isOcean ? 'Height' : 'Current'),
        body: <Facts facts={factsIn('ocean')} onSelectNode={onSelectNode} />,
      });

    if (!isOcean || anchors.length > 0)
      rows.push({
        key: 'history',
        label: isOcean ? 'What happened near here?' : 'Who ruled here?',
        body: (
          <>
            {!isOcean && <PlaceTimeline lat={lat} lon={lon} />}
            {anchors.length > 0 && (
              <div>
                {!isOcean && <h4 className={heading}>Places nearby that shaped history</h4>}
                <Chains chains={anchors} onSelectNode={onSelectNode} />
              </div>
            )}
          </>
        ),
      });

    if (coreSample || nearLessons.length > 0 || causal.length > 0)
      rows.push({
        key: 'stories',
        label: 'What stories pass through here?',
        note: nearLessons[0]?.lesson.short_name ?? causal[0]?.name,
        body: (
          <>
            {coreSample && (
              <section data-testid="place-core-sample">
                <details className="group">
                  <summary className={`min-h-11 cursor-pointer list-none rounded-[6px] ${focusRing}`}>
                    <h4 className={heading}>Read this place across four subjects</h4>
                    <p className="mt-1 font-sans text-[13px] text-[#a3b1c4]">
                      {coreSample.title}: land, history, polity and economy. <span className="text-[#7fd6e4] group-open:hidden">Open</span>
                    </p>
                  </summary>
                  <div className="mt-3 space-y-2.5">
                    <div className="rounded-[8px] bg-[#050b1a] border border-[rgba(95,196,212,0.2)] p-3">
                      <p className="font-sans text-[13px] font-semibold text-[#7fd6e4]">
                        1 · Land & Climate ({coreSample.strata.land_climate.koppen_code})
                      </p>
                      <p className="mt-1 font-serif text-[15px] text-[#dfe6ef]"><LinkedText text={coreSample.strata.land_climate.summary} onOpen={onOpenConcept} /></p>
                      <p className="mt-1 font-sans text-[13px] text-[#a3b1c4]">{coreSample.strata.land_climate.points[0]}</p>
                    </div>
                    <div className="rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.2)] p-3">
                      <p className="font-sans text-[13px] font-semibold text-[#e0d0ab]">
                        2 · History & Evidence ({coreSample.strata.history_evidence.year_range})
                      </p>
                      <p className="mt-1 font-serif text-[15px] text-[#dfe6ef]">{coreSample.strata.history_evidence.summary}</p>
                      <p className="mt-1 font-sans text-[13px] text-[#a3b1c4]">{coreSample.strata.history_evidence.points[0]}</p>
                    </div>
                    <div className="rounded-[8px] bg-[#050b1a] border border-[#a78bfa]/30 p-3">
                      <p className="font-sans text-[13px] font-semibold text-[#c4b5fd]">
                        3 · Governance & Polity
                      </p>
                      <p className="mt-1 font-serif text-[15px] text-[#dfe6ef]">{coreSample.strata.polity_governance.summary}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {coreSample.strata.polity_governance.constitutional_provisions.map((prov) => (
                          <span key={prov} className="px-2 py-0.5 rounded bg-[#0a2148] font-sans text-[13px] text-[#c4b5fd]">
                            {prov}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-[8px] bg-[#050b1a] border border-[#34d399]/30 p-3">
                      <p className="font-sans text-[13px] font-semibold text-[#6ee7b7]">
                        4 · Economy & Trade Corridor
                      </p>
                      <p className="mt-1 font-serif text-[15px] text-[#dfe6ef]">{coreSample.strata.economy_livelihood.summary}</p>
                      <p className="mt-1 font-sans text-[13px] text-[#a3b1c4]">{coreSample.strata.economy_livelihood.key_assets.join(' · ')}</p>
                    </div>
                  </div>
                </details>
                {onOpenLesson && nearLessons[0] && (
                  <button type="button" data-testid="core-sample-open-lesson" onClick={() => onOpenLesson(nearLessons[0].lesson.id)} className={`mt-3 w-full py-2 ${mainButton}`}>
                    Start the {nearLessons[0].lesson.short_name} lesson
                  </button>
                )}
              </section>
            )}
            {onOpenLesson && listedLessons.length > 0 && (
              <section data-testid="place-lessons">
                <h4 className={heading}>Lessons</h4>
                {listedLessons.map(({ lesson, nodeLabel }) => (
                  <OpenRow
                    key={lesson.id}
                    testId={`place-lesson-${lesson.id}`}
                    onClick={() => onOpenLesson(lesson.id)}
                    label={
                      <>
                        {lesson.short_name}
                        <span className="block font-sans text-[13px] text-[#a3b1c4]">Near here: {nodeLabel}</span>
                      </>
                    }
                    note={`${lesson.minutes} min`}
                  />
                ))}
              </section>
            )}
            {causal.length > 0 && (
              <section>
                <h4 className={heading}>Causes and effects</h4>
                <Chains chains={causal} onSelectNode={onSelectNode} />
              </section>
            )}
            <Absences lines={absentIn('stories')} />
          </>
        ),
      });

    // Last, because the questions arrive after the rest: nothing above them moves
    if (questions.length > 0)
      rows.push({
        key: 'exam',
        label: 'What has the exam asked?',
        note: `${questions.length} question${questions.length === 1 ? '' : 's'} about this area`,
        body: (
          <ul data-testid="place-pyqs" className="space-y-3">
            {questions.map((q) => (
              <li key={q.canonical_id} className="font-sans text-[13px] leading-snug">
                <span className="text-[15px] text-[#dfe6ef]">{q.topic_label}</span>
                <span className={`block mt-0.5 ${q.verification_status === 'official_verified' ? 'text-[#6ee7b7]' : 'text-[#fbbf24]'}`}>
                  {q.verification_status === 'official_verified'
                    ? `UPSC ${q.year} ${q.paper}${q.qnum ? `, Q${q.qnum}` : ''}, checked against UPSC’s own paper`
                    : `${q.year} ${q.paper}, from a coaching compilation, not yet checked against UPSC’s paper`}
                </span>
              </li>
            ))}
          </ul>
        ),
      });

    return rows;
  }

  return (
    <PanelShell
      testId="place-reader-panel"
      closeLabel="Close place reader"
      onClose={onClose}
      title={report ? title : 'Reading this place…'}
      sub={
        report && (
          <>
            {[...new Set([district ?? '', called?.area ? '' : report.title, ...report.subtitle.split(' · ')])].filter((s) => s && s !== title).concat(formatLatLon([report.lat, report.lon])).join(' · ')}
            {notNow && (
              <span data-testid="place-not-now" className="mt-1 block text-[#fbbf24]">
                This describes the place as it is now.
              </span>
            )}
          </>
        )
      }
    >
      {loading && !report && <p className="font-serif text-[16px] text-[#b5c1d1]">Loading the map data…</p>}
      {report && (
        <>
          {rows.map((r) => (
            <FoldRow
              key={r.key}
              id={`place-row-${r.key}`}
              testId={`place-row-toggle-${r.key}`}
              label={r.label}
              note={r.key === open ? undefined : r.note}
              open={r.key === open}
              onToggle={() => onRow(r.key === open ? null : r.key)}
            >
              <div className="pt-1 space-y-5">{r.body}</div>
            </FoldRow>
          ))}
          <p className="mt-6 font-sans text-[12px] text-[#8fa0b8] leading-relaxed">
            Read from the globe’s own map data: Natural Earth boundaries and places, plate boundaries (Bird 2003), volcanoes and the 1° relief grid. Heights are
            bands, not surveyed values.
          </p>
          {question}
        </>
      )}
    </PanelShell>
  );
}
