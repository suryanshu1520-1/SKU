import SailPanel from './globe/SailPanel';
import { showMeKind } from './globe/phenomenonTools';
import type { PhenomenonRecord } from '../data/earth-systems/phenomenaCatalogue';
import { useSailMission } from './globe/sailSession';
import { OSCILLATION_NOW, OSC_REGIONS, regionTone, type IodPhase } from '../data/earth-systems/oscillations';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Globe2, Map as MapIcon } from 'lucide-react';
import type { CausalEdge, EarthSystemLayer, TarkGlobeDebugState } from '../types/earthSystems';
import {
  COUNTRY_DOSSIER_REGISTRY,
  FEATURE_REGISTRY,
  HISTORICAL_ANCHOR_REGISTRY,
  getCausalSubgraph,
} from '../data/earth-systems';
import EarthGlobeCanvas, { type CountryHighlight, type GlobeApi, type TradeArc, type ViewMode } from './globe/EarthGlobeCanvas';
import type { MapProjection } from './globe/globeFlat';
import type { LatLon } from './globe/globeMeasure';
import MapToolsSheet from './globe/MapToolsSheet';
import MeasureReadout from './globe/MeasureReadout';
import MoreSheet from './globe/MoreSheet';
import TopicStrip, { TopicControl, type Ask } from './globe/TopicStrip';
import OrographicCrossSection, { BARRIER_FEATURE_IDS, type OrographicBarrierKey } from './globe/OrographicCrossSection';
import CausalDossierPanel from './globe/CausalDossierPanel';
import PlaceReaderPanel from './globe/PlaceReaderPanel';
import CountryAtlasPanel from './globe/CountryAtlasPanel';
import ViewCluster from './globe/ViewCluster';
import ReadingDrawer from './globe/ReadingDrawer';
import { PlaceQuestion } from './globe/GuessFirst';
import { GUESSES, nextQuestion, saveGuess, type GuessAct, type GuessQuestion } from './globe/globeGuesses';
import { COUNTRY_ATLAS_BY_ISO, type AtlasPlace } from '../data/earth-systems/country-atlas';
import { loadCountryEconomy, type CountryEconomyData } from '../data/earth-systems/countryEconomy';
import { loadDistrictNames, loadDistricts } from '../data/earth-systems/districts';
import { loadClimateStations, nearestClimateStation, type MonthlyClimateStation } from '../data/earth-systems/placeReaderEnrichment';
import type { MapStyle } from './globe/globePolitical';
import { BLOC_BY_KEY } from './globe/globeBlocs';
import GlobeSearch, { buildSearchIndex, type SearchHit } from './globe/GlobeSearch';
import ConceptPanel from './globe/ConceptPanel';
import { getConcept, setPlateNames, storyConcepts } from './globe/globeConcepts';
import LessonReasoningDrawer from './globe/LessonReasoningDrawer';
import { ALL_LESSONS, LESSON_BY_ID } from '../data/earth-systems/lessons';
import { ROUTE_META_DEFAULTS, updateDocumentMeta } from '../lib/seo';
import { selectHistoricalEvidenceForYear } from '../data/earth-systems/historicalEvidence';
import { LGM_LAND_BRIDGES, loadMasteryLedger, recordMasteryResult, type MasteryLedger } from './globe/reasoningEngine';
import { buildRiverLabels, loadRivers, riverRings, type RiverData } from './globe/globeRivers';
import { BIOME_BY_NUM, BIOME_REGIONS, loadBiomes, type BiomeData } from './globe/globeBiomes';
import { explainPlace, loadPlates, type PlateData } from './globe/globeClimate';
import { buildAtlasLabels, loadAtlas, readNames, readPlace, saveNames, type Atlas, type MapLayerKey, type NameKey } from './globe/globeAtlas';
import CurriculumBrowserModal from './globe/CurriculumBrowserModal';
import ChainWalkOverlay, { WALK_STEPS } from './globe/ChainWalkOverlay';
import { getMorphInfluence, sampleElevNorm, type GlobeGeodata } from './globe/geoMath';
import { BASE_LABELS, LENS_BY_KEY, buildFeatureLabels, nodeLayer, nodeName, type GlobeLabel, type LensKey } from './globe/globeLenses';
import { JUMPS, LESSON_TOPIC, flyFor, topicOf, tradeNote } from './globe/globeTopics';
import { cropPins } from './globe/cropPins';
import { focusRing } from './globe/globeUi';
import {
  DEFAULT_LENS,
  PIN_MONTH,
  ageOf,
  ageView,
  readStory,
  readTopic,
  saveStory,
  saveTopic,
  viewFor,
  viewForGuess,
  viewForScene,
  type EnsoPhase,
  type GlobeView,
  type StoryPlace,
} from './globe/globeView';

/** Camera distance per walk step: planet → region → local → human consequence. */
const WALK_DISTANCES = [3.7, 2.7, 1.62, 2.2];

function getNodeTargetLatLon(nodeId: string): [number, number] | null {
  const anchor = HISTORICAL_ANCHOR_REGISTRY[nodeId];
  if (anchor) return anchor.coords;
  const feat = FEATURE_REGISTRY[nodeId];
  if (feat && feat.anchor_coords.length > 0) {
    const mid = feat.anchor_coords[Math.floor(feat.anchor_coords.length / 2)];
    return mid;
  }
  return null;
}

interface EarthSystemsGlobeProps {
  navOrientation?: 'horizontal' | 'vertical';
  onNavigateLibrary?: () => void;
  onNavigateObservatory?: () => void;
  onNavigateArena?: () => void;
}

const LIVE_LESSON_IDS = new Set(ALL_LESSONS.map((l) => l.id));

function lessonIdFromPathname(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/(?:globe|earth-systems)\/([^/?#]+)/i);
  if (!match?.[1]) return null;
  try {
    const id = decodeURIComponent(match[1]).trim();
    return LIVE_LESSON_IDS.has(id) ? id : null;
  } catch {
    const id = match[1].trim();
    return LIVE_LESSON_IDS.has(id) ? id : null;
  }
}

// Panels a student opens on demand load on demand, so the globe's first paint stays light
const PhenomenaPanel = React.lazy(() => import('./globe/PhenomenaPanel'));
const TodayPanel = React.lazy(() => import('./globe/TodayPanel'));

/** How far from a place its rain bars may be measured, in km. */
const BARS_MAX_KM = 120;
const FIRST_QUESTION = GUESSES[0];

/** Short names for the land an ice age uncovers. */
const BRIDGE_NAMES: Record<string, string> = { lgm_palk_bridge: 'India joined to Sri Lanka', lgm_sundaland: 'Sundaland', lgm_beringia: 'Beringia, Asia to America', lgm_persian_gulf: 'The Gulf, dry land' };

const urlParam = (k: string) => (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get(k) : null);

/** Someone sent here by a link came to see that thing, not to be asked a question. */
const cameByLink = () => Boolean(lessonIdFromPathname()) || ['feature', 'country', 'atlas', 'view'].some((k) => urlParam(k));

const nowUtc = () => {
  const d = new Date();
  return Math.round((d.getUTCHours() + d.getUTCMinutes() / 60) * 4) / 4;
};

export default function EarthSystemsGlobe({
  navOrientation = 'vertical',
  onNavigateLibrary,
  onNavigateObservatory,
  onNavigateArena,
}: EarthSystemsGlobeProps) {
  const [geodata, setGeodata] = useState<GlobeGeodata | null>(null);

  /* What a topic, a question or a story sets: always changed whole, so nothing is left over from the last one */
  const [firstVisit] = useState(() => readTopic() === null && !cameByLink());
  const [view, setView] = useState<GlobeView>(() => viewFor(readTopic() ?? DEFAULT_LENS));
  const { lens, month: activeMonth, enso: ensoPhase, iod: iodPhase, timeStop, seaLevelM, year: historicalYear } = view;
  // What "Back to my view" returns to, offered until the next thing the student does
  const [prev, setPrev] = useState<{ view: GlobeView; at: [number, number] | null; dist: number | null } | null>(null);
  const [ask, setAsk] = useState<Ask | null>(() => (firstVisit ? { q: FIRST_QUESTION, pick: null } : null));
  // The offers of a return visit, until the first thing the student does
  const [welcome, setWelcome] = useState(() => !firstVisit && !cameByLink());
  const [story, setStory] = useState<StoryPlace | null>(() => readStory());
  const [announce, setAnnounce] = useState('');
  const [stripFolded, setStripFolded] = useState(false);
  const justAsked = useRef(false);

  /* What is open to read, one at a time */
  const [panel, setPanel] = useState<'more' | 'tools' | null>(null);
  const [moreAt, setMoreAt] = useState<string | null>(null);
  // What was asked for by name, when that is not simply the spot under its label
  const [called, setCalled] = useState<{ name: string; area: boolean } | null>(null);
  const [sailOpen, setSailOpen] = useState(false);
  const [sailVoyageId, setSailVoyageId] = useState<string | null>(null);
  const [phenomenonId, setPhenomenonId] = useState<string | null>(null);
  const [todayOpen, setTodayOpen] = useState(false);
  // Which row of a place is open: undefined leaves it to the topic
  const [placeRow, setPlaceRow] = useState<string | null | undefined>(undefined);
  const [mysteryGuess, setMysteryGuess] = useState<[number, number] | null>(null);
  const [puzzleSpot, setPuzzleSpot] = useState<[number, number] | null>(null);
  const mysteryPin = useMemo(() => (mysteryGuess ? { drawn: [mysteryGuess], truth: null } : null), [mysteryGuess]);
  const sailMission = useSailMission();

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedCountryIso3, setSelectedCountryIso3] = useState<string | null>(null);
  const [illuminatedNodeIds, setIlluminatedNodeIds] = useState<string[]>([]);
  const [illuminatedEdges, setIlluminatedEdges] = useState<CausalEdge[]>([]);

  const [cameraTargetLatLon, setCameraTargetLatLon] = useState<[number, number] | null>([20, 78]);
  const [cameraDistance, setCameraDistance] = useState<number | null>(null);
  const [chainWalk, setChainWalk] = useState<{ nodeId: string; step: number } | null>(null);
  const [flyNonce, setFlyNonce] = useState(0);

  const [glbLoaded, setGlbLoaded] = useState(false);
  const [meshCount, setMeshCount] = useState(0);
  const [webGLError, setWebGLError] = useState<string | null>(null);
  const [isCurriculumOpen, setIsCurriculumOpen] = useState(false);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(() => lessonIdFromPathname());
  const [lessonSceneIdx, setLessonSceneIdx] = useState(0);
  const lessonPromptKind = activeLessonId ? LESSON_BY_ID[activeLessonId]?.scenes[lessonSceneIdx]?.prompt?.kind : undefined;
  const [brokenNodeIds, setBrokenNodeIds] = useState<string[]>([]);
  const globeApi = useRef<GlobeApi | null>(null);
  const [masteryLedger, setMasteryLedger] = useState<MasteryLedger>(() => loadMasteryLedger());

  // Phenomena join search once their catalogue has loaded in the background
  const [phenomena, setPhenomena] = useState<readonly PhenomenonRecord[]>([]);
  useEffect(() => {
    let alive = true;
    import('../data/earth-systems/phenomenaCatalogue')
      .then((m) => alive && setPhenomena(m.PHENOMENA_CATALOGUE))
      .catch((e) => console.warn('[globe] phenomena load warning:', e));
    return () => {
      alive = false;
    };
  }, []);

  // Reference map: borders, names, cities, and the place a student has tapped
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [names, setNames] = useState<Record<NameKey, boolean>>(() => readNames());
  const [placePick, setPlacePick] = useState<[number, number] | null>(null);
  const [lessonLine, setLessonLine] = useState<{ drawn: [number, number][]; truth: [number, number][] | null } | null>(null);
  // Every river, plate and biome, the river being read, and the glossary the student is browsing
  const [rivers, setRivers] = useState<RiverData | null>(null);
  const [plates, setPlates] = useState<PlateData | null>(null);
  const [biomeData, setBiomeData] = useState<BiomeData | null>(null);
  const [riverFocusId, setRiverFocusId] = useState<string | null>(null);
  const [conceptStack, setConceptStack] = useState<string[]>([]);
  // Globe or flat map, deep-linkable as ?view=map&proj=mercator
  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'map' ? 'map' : 'globe'
  );
  const [mapProjection, setMapProjection] = useState<MapProjection>(() => {
    const p = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('proj') : null;
    return p === 'mercator' || p === 'equalArea' ? p : 'equirect';
  });
  const [dayNight, setDayNight] = useState(() => ({ on: false, hourUtc: nowUtc() }));
  const [measureActive, setMeasureActive] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<LatLon[]>([]);
  // Outline map (?style=political), a grouping lit on it (?bloc=asean) and the country atlas (?atlas=VNM)
  const [outline, setOutline] = useState(() => urlParam('style') === 'political');
  useEffect(() => {
    const b = urlParam('bloc');
    if (b && BLOC_BY_KEY[b]) setView((v) => ({ ...v, bloc: b }));
  }, []);
  const mapStyle: MapStyle = outline || view.bloc ? 'political' : 'physical';
  const [atlasIso, setAtlasIso] = useState<string | null>(() => {
    const a = urlParam('atlas')?.toUpperCase();
    return a && COUNTRY_ATLAS_BY_ISO[a] ? a : null;
  });
  const [atlasPins, setAtlasPins] = useState<{ key: string; places: AtlasPlace[] } | null>(null);
  const [atlasTrade, setAtlasTrade] = useState<'sells' | 'buys' | null>(null);

  const morphInfluence = useMemo(() => getMorphInfluence(view.height), [view.height]);
  const illuminatedSet = useMemo(() => new Set(illuminatedNodeIds), [illuminatedNodeIds]);

  // Fetch deterministic geodata JSON once
  useEffect(() => {
    let cancelled = false;
    fetch('/assets/globe/globe_geodata.json')
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to fetch globe_geodata.json (${res.status})`);
        return res.json() as Promise<GlobeGeodata>;
      })
      .then((data) => {
        if (!cancelled) setGeodata(data);
      })
      .catch((err) => {
        console.warn('[EarthSystemsGlobe] geodata load warning:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadAtlas()
      .then((a) => {
        if (!cancelled) setAtlas(a);
      })
      .catch((err) => console.warn('[EarthSystemsGlobe] atlas load warning:', err));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadPlates()
      .then((p) => {
        if (cancelled) return;
        setPlateNames(Object.fromEntries(p.plates.map((x) => [x.code, x.name])));
        setPlates(p);
      })
      .catch((err) => console.warn('[EarthSystemsGlobe] plates load warning:', err));
    // Rivers are the heaviest reference file: fetch them once the globe itself is up
    const h = window.setTimeout(() => {
      loadRivers()
        .then((r) => {
          if (!cancelled) setRivers(r);
        })
        .catch((err) => console.warn('[EarthSystemsGlobe] rivers load warning:', err));
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(h);
    };
  }, []);

  const handleName = useCallback((key: NameKey, on: boolean) => {
    setNames((was) => {
      const next = { ...was, [key]: on };
      saveNames(next);
      return next;
    });
  }, []);

  const placeReport = useMemo(
    () => (placePick ? readPlace(placePick[0], placePick[1], activeMonth, atlas, geodata) : null),
    [placePick, activeMonth, atlas, geodata]
  );
  const biomesOn = lens === 'biomes' && view.cover === 'plants';
  const soilsOn = lens === 'biomes' && view.cover === 'soil';
  // Biome lookups power the place reader too, so load them when a place is read
  useEffect(() => {
    if (biomeData || (!placePick && !biomesOn)) return;
    let cancelled = false;
    loadBiomes()
      .then((b) => {
        if (!cancelled) setBiomeData(b);
      })
      .catch((err) => console.warn('[EarthSystemsGlobe] biomes load warning:', err));
    return () => {
      cancelled = true;
    };
  }, [placePick, biomesOn, biomeData]);
  const riverFocus = riverFocusId ? rivers?.byId.get(riverFocusId) ?? null : null;
  const placeExtras = useMemo(() => {
    if (!placePick) return null;
    const onLandPolygon = Boolean(placeReport && !placeReport.isOcean);
    const ex = explainPlace(placePick[0], placePick[1], activeMonth, {
      geodata,
      biomes: biomeData,
      plates,
      rivers,
      onLandPolygon,
    });
    if (riverFocus) ex.river = { river: riverFocus, km: 0 };
    return ex;
  }, [placePick, placeReport, activeMonth, geodata, biomeData, plates, rivers, riverFocus]);
  const mapLayers = useMemo<Record<MapLayerKey, boolean>>(
    () => ({ ...names, rivers: names.rivers || lens === 'rivers' || Boolean(riverFocus), biomes: biomesOn, soils: soilsOn, clouds: view.clouds, nightLights: view.nightLights }),
    [names, lens, riverFocus, biomesOn, soilsOn, view.clouds, view.nightLights]
  );
  // Reading about a thing draws its layer for as long as it is being read, and changes nothing else
  const layerVisibility = useMemo(() => {
    const own = selectedNodeId ? nodeLayer(selectedNodeId) : null;
    return own && !view.layers[own] ? { ...view.layers, [own]: true } : view.layers;
  }, [view.layers, selectedNodeId]);

  const activeLesson = activeLessonId ? LESSON_BY_ID[activeLessonId] ?? ALL_LESSONS[0] : null;
  const activeHistoricalEvidence = useMemo(() => {
    // Evidence belongs to the years in History, and to the Ganga's own story, which also has modern scenes
    if (activeLessonId ? activeLessonId !== 'lesson_farakka' || (timeStop !== 'history' && timeStop !== 'modern') : timeStop !== 'history') return null;
    return selectHistoricalEvidenceForYear(historicalYear);
  }, [timeStop, historicalYear, activeLessonId]);

  const flyTo = useCallback((lat: number, lon: number, dist?: number | null) => {
    setCameraTargetLatLon([lat, lon]);
    if (dist !== undefined) setCameraDistance(dist);
    setFlyNonce((n) => n + 1);
  }, []);

  /* ── Changing what is on screen ─────────────────────────────────────────── */

  const syncUrlParams = useCallback((featureId: string | null, countryIso3: string | null) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (featureId) url.searchParams.set('feature', featureId);
    else url.searchParams.delete('feature');
    if (countryIso3) url.searchParams.set('country', countryIso3);
    else url.searchParams.delete('country');
    window.history.replaceState(null, '', url.pathname + url.search);
  }, []);

  const handleClearSelection = useCallback(() => {
    setRiverFocusId(null);
    setConceptStack([]);
    setAtlasIso(null);
    setAtlasPins(null);
    setAtlasTrade(null);
    setChainWalk(null);
    setSelectedNodeId(null);
    setSelectedCountryIso3(null);
    setIlluminatedNodeIds([]);
    setIlluminatedEdges([]);
    syncUrlParams(null, null);
  }, [syncUrlParams]);

  /** A story's scene is its own: however the story is left, the topic goes back to its clean start. */
  const leaveStory = useCallback(() => {
    if (!activeLessonId) return;
    setActiveLessonId(null);
    setBrokenNodeIds([]);
    setView((v) => viewFor(v.lens));
  }, [activeLessonId]);

  /** Everything open to read, put away. */
  const closeReading = useCallback(() => {
    handleClearSelection();
    leaveStory();
    setPlacePick(null);
    setPlaceRow(undefined);
    setCalled(null);
    setMoreAt(null);
    setPhenomenonId(null);
    setSailOpen(false);
    setSailVoyageId(null);
    setTodayOpen(false);
    setMysteryGuess(null);
    setPuzzleSpot(null);
    setPanel(null);
  }, [handleClearSelection, leaveStory]);

  // The outline, a lit group and day and night are drawn on the flat map. Turning one off returns
  // to the globe only if that is where it was turned on.
  const cameFromGlobe = useRef(false);
  const showMap = useCallback(() => {
    if (viewMode === 'globe') cameFromGlobe.current = true;
    setViewMode('map');
  }, [viewMode]);
  const leaveMap = useCallback(() => {
    if (cameFromGlobe.current) setViewMode('globe');
    cameFromGlobe.current = false;
  }, []);
  const chooseView = (key: ViewMode) => {
    cameFromGlobe.current = false;
    setViewMode(key);
    if (key === 'globe') setView((v) => (v.bloc ? { ...v, bloc: '' } : v));
  };

  /** One change by hand: a topic's control, a switch behind "More on …", or an "Also show". */
  const handleView = useCallback(
    (patch: Partial<GlobeView>) => {
      // Trade and a lit group are two readings of the same map, so choosing one puts the other away
      const next = { ...view, ...(patch.country || patch.side ? { bloc: '' } : null), ...patch, touched: true };
      setView(next);
      setPrev(null);
      setWelcome(false);
      if (patch.bloc) showMap();
      if ((patch.country || patch.side) && atlasIso) {
        // Another country's trade was asked for: the atlas being read is not that country's
        setAtlasIso(null);
        setAtlasPins(null);
        setAtlasTrade(null);
        setPanel(null);
      }
      const fly = patch.barrier ? getNodeTargetLatLon(BARRIER_FEATURE_IDS[patch.barrier]) : null;
      const country = (patch.country || patch.side) && atlas?.countries.find((c) => c.iso3 === next.country);
      // A place being read stays where it is
      if (placePick && !activeLessonId) return;
      if (fly) flyTo(fly[0], fly[1], 1.8);
      else if (country) flyTo(country.label[0], country.label[1], 3.6);
      else {
        const to = flyFor(next, patch);
        if (to) flyTo(...to);
      }
    },
    [view, atlas, atlasIso, placePick, activeLessonId, flyTo, showMap]
  );

  /** A topic always starts clean, even when it is the one already open. */
  const handleTopic = useCallback(
    (next: LensKey) => {
      const seen = globeApi.current?.settled();
      setPrev(view.touched ? { view, at: seen?.at ?? cameraTargetLatLon, dist: seen?.dist ?? cameraDistance } : null);
      setView(viewFor(next));
      saveTopic(next);
      setAsk(null);
      setWelcome(false);
      setAnnounce(`${LENS_BY_KEY[next].label}. ${LENS_BY_KEY[next].question}`);
      if (placePick && !activeLessonId) {
        // Reading a place: stay there and open what this topic says about it
        setPlaceRow(undefined);
        return;
      }
      closeReading();
      flyTo(...LENS_BY_KEY[next].focus);
    },
    [view, cameraTargetLatLon, cameraDistance, placePick, activeLessonId, closeReading, flyTo]
  );

  /** Cut a slice through a mountain wall, to see which side stays dry. */
  const showBarrier = useCallback(
    (barrier: OrographicBarrierKey) => handleView({ barrier, layers: { ...view.layers, orographic: true, wind_belts: true } }),
    [handleView, view.layers]
  );

  const handleBack = useCallback(() => {
    if (!prev) return;
    setView(prev.view);
    saveTopic(prev.view.lens);
    if (prev.at) flyTo(prev.at[0], prev.at[1], prev.dist);
    setPrev(null);
  }, [prev, flyTo]);

  const togglePanel = (which: 'more' | 'tools') => {
    const open = shownPanel === which;
    closeReading();
    setPrev(null);
    setWelcome(false);
    if (!open) setPanel(which);
  };

  const startMeasure = useCallback(() => {
    closeReading();
    setMeasurePoints([]);
    setMeasureActive(true);
  }, [closeReading]);
  const stopMeasure = useCallback(() => {
    setMeasureActive(false);
    setMeasurePoints([]);
  }, []);
  // A story and the puzzle both ask for taps of their own, so a measurement ends first
  const openToday = useCallback(() => {
    closeReading();
    stopMeasure();
    setWelcome(false);
    setPrev(null);
    setTodayOpen(true);
  }, [closeReading, stopMeasure]);

  const handleOutline = useCallback((on: boolean) => {
    setOutline(on);
    if (on) showMap();
    else leaveMap();
  }, [showMap, leaveMap]);
  // Soil and plants are colours on the ground, which the outline hides: choosing them brings the ground back
  const needsGround = lens === 'biomes' && view.cover !== 'crops' ? `${view.cover}-${view.biome}` : '';
  const lastGround = useRef(needsGround);
  useEffect(() => {
    if (needsGround && needsGround !== lastGround.current) setOutline(false);
    lastGround.current = needsGround;
  }, [needsGround]);
  /** Day and night is drawn on the flat map, where the whole edge shows at once. */
  const handleDayNight = useCallback((d: { on: boolean; hourUtc: number }) => {
    setDayNight(d);
    if (d.on) showMap();
  }, [showMap]);
  const handleProjection = useCallback((p: MapProjection) => {
    setMapProjection(p);
    setViewMode('map');
  }, []);

  /* ── Questions ──────────────────────────────────────────────────────────── */

  const askQuestion = useCallback(
    (q: GuessQuestion) => {
      closeReading();
      stopMeasure();
      setPrev(null);
      setWelcome(false);
      setAsk({ q, pick: null });
      setStripFolded(false);
      justAsked.current = true;
      if (q.lens === 'map') return;
      // From a clean start, so nothing already on screen gives the answer away
      setView(viewFor(q.lens));
      if (q.lens !== lens) flyTo(...LENS_BY_KEY[q.lens].focus);
    },
    [closeReading, stopMeasure, lens, flyTo]
  );

  // A checked guess: the globe turns to the answer
  const handleGuess = useCallback(
    (act: GuessAct, q: GuessQuestion) => {
      const next = viewForGuess(q, lens);
      setView(next);
      setPrev(null);
      saveTopic(next.lens);
      if (act.projection) setMapProjection(act.projection);
      // Some answers only show on the flat map
      if (act.projection || act.measure) setViewMode('map');
      if (act.measure) {
        setPlacePick(null);
        setMeasureActive(true);
        setMeasurePoints(act.measure);
      }
      const to = act.fly ?? flyFor(next, { enso: act.enso });
      if (to) flyTo(...to);
    },
    [lens, flyTo]
  );
  const handlePick = (i: number) => {
    if (!ask) return;
    saveGuess(ask.q.id, i);
    setAsk({ ...ask, pick: i });
    handleGuess(ask.q.act, ask.q);
  };

  /* ── Stories ────────────────────────────────────────────────────────────── */

  /** A scene is the topic's clean start plus every scene so far, so it looks the same however it is reached. */
  const showScene = useCallback(
    (lessonId: string, idx: number) => {
      const scenes = LESSON_BY_ID[lessonId]?.scenes.slice(0, idx + 1) ?? [];
      const scene = scenes[scenes.length - 1];
      if (!scene) return;
      setView(scenes.reduce(viewForScene, viewFor(LESSON_TOPIC[lessonId] ?? DEFAULT_LENS)));
      setIlluminatedNodeIds([...scenes].reverse().find((x) => x.highlight.length > 0)?.highlight ?? []);
      flyTo(scene.camera.lat, scene.camera.lon, scene.camera.distance);
      setLessonSceneIdx(scenes.length - 1);
      // A tap made in an earlier scene is not an answer to this one
      setPlacePick(null);
      const at = { lesson: lessonId, scene: scenes.length - 1 };
      saveStory(at);
      setStory(at);
    },
    [flyTo]
  );

  const handleOpenLesson = useCallback(
    (lessonId: string, scene = 0) => {
      closeReading();
      stopMeasure();
      setAsk(null);
      setPrev(null);
      setWelcome(false);
      setActiveLessonId(lessonId);
      showScene(lessonId, scene);
      if (typeof window !== 'undefined' && LIVE_LESSON_IDS.has(lessonId)) {
        const target = `/globe/${encodeURIComponent(lessonId)}`;
        if (window.location.pathname !== target) {
          window.history.pushState(null, '', target + window.location.search);
        }
      }
    },
    [closeReading, stopMeasure, showScene]
  );

  // If opened directly on /globe/:lessonId, initialize scene 0 camera & overlays once.
  const initialLessonBooted = useRef(false);
  useEffect(() => {
    if (initialLessonBooted.current) return;
    initialLessonBooted.current = true;
    const initialId = lessonIdFromPathname();
    if (initialId) {
      showScene(initialId, 0);
    }
  }, [showScene]);

  // Sync browser back/forward navigation between /globe and /globe/:lessonId
  useEffect(() => {
    const onPop = () => {
      const id = lessonIdFromPathname();
      if (id) {
        setActiveLessonId(id);
        showScene(id, 0);
      } else {
        setActiveLessonId(null);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [showScene]);

  // Mirror SSR title, description, canonical URL, and pathname for live /globe/:lessonId routes
  useEffect(() => {
    const liveLesson = activeLessonId && LIVE_LESSON_IDS.has(activeLessonId)
      ? ALL_LESSONS.find((l) => l.id === activeLessonId) ?? null
      : null;

    if (liveLesson) {
      updateDocumentMeta({
        title: `${liveLesson.title} — Earth-Systems Globe Lesson | Tark`,
        description: `${liveLesson.subtitle} ${liveLesson.region}. Interactive UPSC Geography causal lesson on Tark.`,
        canonicalPath: `/globe/${encodeURIComponent(liveLesson.id)}`,
      });
      if (typeof window !== 'undefined') {
        const target = `/globe/${encodeURIComponent(liveLesson.id)}`;
        if (window.location.pathname !== target) {
          window.history.replaceState(null, '', target + window.location.search);
        }
      }
    } else {
      updateDocumentMeta(ROUTE_META_DEFAULTS.globe);
      if (typeof window !== 'undefined' && /^\/(?:globe|earth-systems)\/.+/i.test(window.location.pathname)) {
        window.history.replaceState(null, '', '/globe' + window.location.search);
      }
    }
  }, [activeLessonId]);

  const closeLesson = () => {
    // A story read to its end has nothing to carry on with
    if (activeLesson && lessonSceneIdx === activeLesson.scenes.length - 1) {
      saveStory(null);
      setStory(null);
    }
    closeReading();
  };

  /* ── Things to read ─────────────────────────────────────────────────────── */

  const handleSelectNode = useCallback(
    (nodeId: string) => {
      const sub = getCausalSubgraph(nodeId, 2);
      setChainWalk(null);
      setPlacePick(null);
      setCalled(null);
      leaveStory();
      setConceptStack([]);
      setAsk(null);
      setPrev(null);
      setWelcome(false);
      setSelectedNodeId(nodeId);
      setIlluminatedNodeIds(sub.nodeIds);
      setIlluminatedEdges(sub.edges);

      const target = getNodeTargetLatLon(nodeId);
      if (target) flyTo(target[0], target[1], null);

      const anchor = HISTORICAL_ANCHOR_REGISTRY[nodeId];
      const feat = FEATURE_REGISTRY[nodeId];
      const linked = anchor?.linked_countries || feat?.linked_countries || [];
      const firstDossierIso = linked.find((c) => Boolean(COUNTRY_DOSSIER_REGISTRY[c])) || null;
      setSelectedCountryIso3(firstDossierIso);

      syncUrlParams(nodeId, firstDossierIso);
    },
    [syncUrlParams, leaveStory, flyTo]
  );

  const handleSelectCountry = useCallback(
    (iso3: string) => {
      const code = iso3.toUpperCase();
      const dossier = COUNTRY_DOSSIER_REGISTRY[code];
      if (!dossier) return;
      // A feature or a story still open would keep the country's page out of sight
      setSelectedNodeId(null);
      setConceptStack([]);
      leaveStory();
      setSelectedCountryIso3(code);
      setPlacePick(null);
      setCalled(null);
      setChainWalk(null);
      setCameraDistance(null);
      setCameraTargetLatLon(dossier.centroid);
      setFlyNonce((n) => n + 1);

      if (dossier.linked_feature_ids.length > 0) {
        const primaryFeat = dossier.linked_feature_ids[0];
        const sub = getCausalSubgraph(primaryFeat, 1);
        const merged = Array.from(new Set([...dossier.linked_feature_ids, ...sub.nodeIds]));
        setIlluminatedNodeIds(merged);
        setIlluminatedEdges(sub.edges);
      }
      syncUrlParams(null, code);
    },
    [syncUrlParams, leaveStory]
  );

  // Hydrate deep-link query params (?feature=... / ?country=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const featParam = params.get('feature');
    const countryParam = params.get('country');
    if (featParam && (FEATURE_REGISTRY[featParam] || HISTORICAL_ANCHOR_REGISTRY[featParam])) {
      handleSelectNode(featParam);
    } else if (countryParam && COUNTRY_DOSSIER_REGISTRY[countryParam.toUpperCase()]) {
      handleSelectCountry(countryParam.toUpperCase());
    }
    // Run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePickPlace = useCallback(
    (lat: number, lon: number) => {
      if (chainWalk || sailOpen) return;
      if (todayOpen) {
        // The mystery place: a click is a guess, and reading the place would give it away
        setMysteryGuess([lat, lon]);
        return;
      }
      if (measureActive) {
        // Two clicks make a line; a third starts a new one
        setMeasurePoints((pts) => (pts.length >= 2 ? [[lat, lon]] : [...pts, [lat, lon]]));
        return;
      }
      if (activeLessonId) {
        // The lesson reads the click itself, and stays open
        setPlacePick([lat, lon]);
        return;
      }
      closeReading();
      setAsk(null);
      setPrev(null);
      setWelcome(false);
      setPlacePick([lat, lon]);
      // The sheet covers the lower half of a phone: bring the spot into what is left
      if (window.innerWidth < 768) flyTo(lat, lon, globeApi.current?.settled()?.dist);
    },
    [chainWalk, sailOpen, closeReading, activeLessonId, measureActive, todayOpen, flyTo]
  );

  // Rivers: read one, fly to its whole course
  const handleSelectRiver = useCallback(
    (id: string) => {
      const r = rivers?.byId.get(id);
      if (!r) return;
      closeReading();
      setAsk(null);
      setRiverFocusId(id);
      setPlacePick(r.label);
      setCalled({ name: r.name, area: true });
      setPlaceRow('rivers');
      flyTo((r.source[0] + r.mouth[0]) / 2, (r.source[1] + r.mouth[1]) / 2, r.km > 3000 ? 2.9 : r.km > 1500 ? 2.4 : r.km > 600 ? 1.95 : 1.65);
    },
    [rivers, closeReading, flyTo]
  );
  const handleSelectRiverName = useCallback(
    (name: string) => {
      const list = rivers?.byName.get(name);
      if (!list?.length) return;
      // Same-name rivers exist worldwide: prefer the one nearest the river being read
      const ref = riverFocus?.label ?? placePick;
      const best = ref
        ? [...list].sort((a, b) => (a.label[0] - ref[0]) ** 2 + (a.label[1] - ref[1]) ** 2 - ((b.label[0] - ref[0]) ** 2 + (b.label[1] - ref[1]) ** 2))[0]
        : list[0];
      handleSelectRiver(best.id);
    },
    [rivers, riverFocus, placePick, handleSelectRiver]
  );
  const handleOpenConcept = useCallback(
    (id: string) => {
      setConceptStack((st) => (st[st.length - 1] === id ? st : [...st.slice(-11), id]));
      // A pin about a season is a question about it: the winds must match the words
      if (PIN_MONTH[id]) setView((v) => (v.lens === 'rain' ? { ...v, month: PIN_MONTH[id] } : v));
      // The camera glides to whatever you are reading about, so browsing the glossary is a tour
      const fly = getConcept(id)?.flyTo;
      if (fly) flyTo(fly[0], fly[1], fly[2] ?? 2.4);
    },
    [flyTo]
  );
  const openPhenomenon = useCallback(
    (id: string) => {
      setPhenomenonId(id);
      const month = phenomena.find((p) => p.id === id)?.show_me_preset.scene.time.month;
      if (month && topicOf(id) === 'rain') setView((v) => (v.lens === 'rain' ? { ...v, month } : v));
    },
    [phenomena]
  );
  const openIdea = useCallback((id: string) => (id.startsWith('ph_') ? openPhenomenon(id) : handleOpenConcept(id)), [openPhenomenon, handleOpenConcept]);
  const handleShowLayers = useCallback((layers: EarthSystemLayer[]) => {
    setView((v) => ({ ...v, touched: true, layers: { ...v.layers, ...Object.fromEntries(layers.map((l) => [l, true])) } }));
  }, []);

  // Country atlas: open, mark places, show trade
  const handleOpenAtlas = useCallback(
    (iso3: string) => {
      const d = COUNTRY_ATLAS_BY_ISO[iso3];
      if (!d) return;
      handleClearSelection();
      setPlacePick(null);
      setCalled(null);
      leaveStory();
      setAsk(null);
      setWelcome(false);
      setAtlasIso(iso3);
      const at = atlas?.countries.find((x) => x.iso3 === iso3)?.label ?? [d.capital.lat, d.capital.lon];
      flyTo(at[0], at[1], iso3 === 'IND' || iso3 === 'IDN' ? 2.5 : 2.0);
    },
    [atlas, handleClearSelection, leaveStory, flyTo]
  );

  /** Straight to a view, asked for in everyday words. */
  const handleJump = (id: string) => {
    const j = JUMPS.find((x) => x.id === id);
    if (!j) return;
    closeReading();
    setAsk(null);
    setPrev(null);
    setWelcome(false);
    if (j.lens) {
      const next = { ...viewFor(j.lens), ...j.view };
      setView(next);
      saveTopic(j.lens);
      flyTo(...(j.fly ?? flyFor(next, j.view ?? {}) ?? LENS_BY_KEY[j.lens].focus));
      setAnnounce(j.title);
      if (j.fold) {
        setMoreAt(j.fold);
        setPanel('more');
      }
    } else if (j.tool === 'outline') handleOutline(true);
    else if (j.tool === 'measure') startMeasure();
    else if (j.tool === 'true_area') handleProjection('equalArea');
    else if (j.tool === 'mercator') handleProjection('mercator');
    else if (j.tool === 'day_night') handleDayNight({ on: true, hourUtc: nowUtc() });
    else if (j.tool === 'names') setPanel('tools');
    else openToday();
  };

  // One search: every result lands somewhere the student can read
  const handleSearchPick = (h: SearchHit) => {
    stopMeasure();
    if (h.kind === 'view' && h.id) return handleJump(h.id);
    if (h.kind === 'river' && h.id) return handleSelectRiver(h.id);
    closeReading();
    setAsk(null);
    setPrev(null);
    setWelcome(false);
    if (h.kind === 'dossier' && h.id) return handleOpenAtlas(h.id);
    if (h.kind === 'system' && h.id) return handleSelectNode(h.id);
    if (h.kind === 'phenomenon' && h.id) return openPhenomenon(h.id);
    if (h.kind === 'concept' && h.id) {
      // Asking for a biome or a season by name is asking to see it
      if (h.id.startsWith('biome-')) setView({ ...viewFor('biomes'), cover: 'plants', biome: Number(h.id.slice(6)) });
      else if (PIN_MONTH[h.id]) setView({ ...viewFor('rain'), month: PIN_MONTH[h.id] });
      return handleOpenConcept(h.id);
    }
    if (h.lat === undefined || h.lon === undefined) return;
    setPlacePick([h.lat, h.lon]);
    if (h.kind !== 'district') setCalled({ name: h.title, area: h.kind === 'country' || h.kind === 'state' || h.kind === 'sea' || h.kind === 'landform' || h.kind === 'lake' });
    flyTo(h.lat, h.lon, h.kind === 'country' ? 2.4 : h.kind === 'sea' || h.kind === 'state' ? 2.0 : h.kind === 'district' ? 1.5 : 1.7);
  };

  const handleShowPlaces = useCallback(
    (key: string, places: AtlasPlace[]) => {
      setAtlasPins({ key, places });
      if (!places.length) return;
      const lat = places.reduce((s, p) => s + p.lat, 0) / places.length;
      const lon = places.reduce((s, p) => s + p.lon, 0) / places.length;
      const spread = Math.max(...places.map((p) => Math.hypot(p.lat - lat, p.lon - lon)));
      flyTo(lat, lon, spread > 12 ? 2.3 : spread > 4 ? 1.9 : 1.65);
    },
    [flyTo]
  );

  const handleAtlasTrade = useCallback(
    (kind: 'sells' | 'buys' | null) => {
      setAtlasTrade(kind);
      if (!kind || !atlasIso) return;
      // Pull back so the arcs to far-off partners fit
      const d = COUNTRY_ATLAS_BY_ISO[atlasIso];
      flyTo(d.capital.lat, d.capital.lon, 3.6);
    },
    [atlasIso, flyTo]
  );

  // A causal selection (feature, anchor or systems dossier) replaces the atlas
  useEffect(() => {
    if (selectedNodeId || selectedCountryIso3) {
      setAtlasIso(null);
      setAtlasPins(null);
      setAtlasTrade(null);
    }
  }, [selectedNodeId, selectedCountryIso3]);

  // Deep link ?atlas=XXX: fly there once the atlas data has loaded
  const [atlasDeepLinked, setAtlasDeepLinked] = useState(false);
  useEffect(() => {
    if (atlasDeepLinked || !atlas || !atlasIso) return;
    setAtlasDeepLinked(true);
    handleOpenAtlas(atlasIso);
  }, [atlas, atlasIso, atlasDeepLinked, handleOpenAtlas]);

  // Keep the view in the address bar so a map link opens as a map
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (viewMode === 'map') url.searchParams.set('view', 'map');
    else url.searchParams.delete('view');
    if (viewMode === 'map' && mapProjection !== 'equirect') url.searchParams.set('proj', mapProjection);
    else url.searchParams.delete('proj');
    const political = viewMode === 'map' && mapStyle === 'political';
    if (political) url.searchParams.set('style', 'political');
    else url.searchParams.delete('style');
    if (political && view.bloc) url.searchParams.set('bloc', view.bloc);
    else url.searchParams.delete('bloc');
    if (atlasIso) url.searchParams.set('atlas', atlasIso);
    else url.searchParams.delete('atlas');
    window.history.replaceState(null, '', url.pathname + url.search);
  }, [viewMode, mapProjection, mapStyle, view.bloc, atlasIso]);

  const applyWalkStep = useCallback((nodeId: string, step: number) => {
    const clamped = Math.max(0, Math.min(WALK_STEPS.length - 1, step));
    const target = getNodeTargetLatLon(nodeId);
    let lookAt = target;

    if (clamped === 0) {
      const sub = getCausalSubgraph(nodeId, 2);
      setIlluminatedNodeIds(sub.nodeIds);
      setIlluminatedEdges(sub.edges);
    } else if (clamped === 1 || clamped === 3) {
      const sub = getCausalSubgraph(nodeId, 1);
      setIlluminatedNodeIds(sub.nodeIds);
      setIlluminatedEdges(sub.edges);
    } else {
      setIlluminatedNodeIds([nodeId]);
      setIlluminatedEdges([]);
    }

    if (clamped === 3) {
      const anchor = HISTORICAL_ANCHOR_REGISTRY[nodeId];
      const feat = FEATURE_REGISTRY[nodeId];
      const linked = anchor?.linked_countries || feat?.linked_countries || [];
      const iso = linked.find((c) => Boolean(COUNTRY_DOSSIER_REGISTRY[c]));
      if (iso) lookAt = COUNTRY_DOSSIER_REGISTRY[iso].centroid;
    }

    if (lookAt) flyTo(lookAt[0], lookAt[1], WALK_DISTANCES[clamped]);
    setChainWalk({ nodeId, step: clamped });
  }, [flyTo]);

  const handleStartWalk = useCallback(
    (nodeId: string) => {
      if (!FEATURE_REGISTRY[nodeId] && !HISTORICAL_ANCHOR_REGISTRY[nodeId]) return;
      if (selectedNodeId !== nodeId) {
        setSelectedNodeId(nodeId);
        const anchor = HISTORICAL_ANCHOR_REGISTRY[nodeId];
        const feat = FEATURE_REGISTRY[nodeId];
        const linked = anchor?.linked_countries || feat?.linked_countries || [];
        const iso = linked.find((c) => Boolean(COUNTRY_DOSSIER_REGISTRY[c])) || null;
        setSelectedCountryIso3(iso);
        syncUrlParams(nodeId, iso);
      }
      applyWalkStep(nodeId, 0);
    },
    [applyWalkStep, selectedNodeId, syncUrlParams]
  );

  const handleExitWalk = useCallback(() => {
    setChainWalk((walk) => {
      if (walk) {
        const sub = getCausalSubgraph(walk.nodeId, 2);
        setIlluminatedNodeIds(sub.nodeIds);
        setIlluminatedEdges(sub.edges);
        const target = getNodeTargetLatLon(walk.nodeId);
        if (target) setCameraTargetLatLon(target);
        setCameraDistance(2.15);
        setFlyNonce((n) => n + 1);
      }
      return null;
    });
  }, []);

  // Reading the middle of the view: the keyboard's version of a click
  const handleReadCentre = useCallback(() => {
    const c = globeApi.current?.centre();
    if (c) handlePickPlace(c[0], c[1]);
  }, [handlePickPlace]);

  const handleGlbLoaded = useCallback((meshes: number) => {
    setMeshCount(meshes);
    setGlbLoaded(meshes > 0);
  }, []);

  const handleWebGLError = useCallback((msg: string) => {
    setWebGLError(msg);
  }, []);

  // Sail it yourself: the sea test uses the same relief grid as the globe
  const isSea = useCallback((lat: number, lon: number) => sampleElevNorm(lat, lon, geodata?.elev_grid) < 0, [geodata]);
  // A district is small: come in close enough to see its outline
  const handleDistrictFly = useCallback((lat: number, lon: number) => flyTo(lat, lon, 1.5), [flyTo]);

  // A phenomenon's Show me: the real tool where one exists, otherwise its place and season
  const handlePhenomenonShowMe = useCallback(
    (p: PhenomenonRecord) => {
      const params = p.show_me_preset.tool_params;
      setAsk(null);
      if (p.tool === 'sail_it_yourself') {
        setPhenomenonId(null);
        setSailVoyageId(typeof params.voyage_id === 'string' ? params.voyage_id : null);
        setSailOpen(true);
        return;
      }
      if (showMeKind(p) === 'tool') {
        const patch =
          params.dial === 'iod'
            ? { iod: typeof params.iod_phase === 'string' ? (params.iod_phase as IodPhase) : ('positive' as const) }
            : { enso: typeof params.enso_phase === 'string' ? (params.enso_phase as EnsoPhase) : ('el_nino' as const) };
        const next = { ...viewFor('ocean'), ...patch };
        setView(next);
        const to = flyFor(next, patch);
        if (to) flyTo(...to);
        return;
      }
      const { scene } = p.show_me_preset;
      setView(viewForScene(viewFor(topicOf(p.id) ?? lens), scene));
      if (scene.highlight.length > 0) setIlluminatedNodeIds(scene.highlight);
      flyTo(scene.camera.lat, scene.camera.lon, scene.camera.distance);
    },
    [flyTo, lens]
  );

  // Expose deterministic debug state for Playwright & telemetry
  useEffect(() => {
    const debugState: TarkGlobeDebugState = {
      ready: glbLoaded && !webGLError,
      glbLoaded,
      meshCount,
      morphInfluence,
      activeMonth,
      ensoPhase,
      illuminatedFeatureIds: illuminatedNodeIds,
      cameraTargetLatLon,
      activeLayerVisibility: layerVisibility,
      viewMode,
      mapProjection,
      mapStyle,
      atlasIso3: atlasIso,
      riverFocusId,
      biomesOn,      soilsOn,
      conceptId: conceptStack[conceptStack.length - 1] ?? null,
      lessonId: activeLessonId,
      sceneId: activeLesson?.scenes[lessonSceneIdx]?.id ?? null,
      timeStop,
      seaLevelM,
      historicalYear,
      brokenNodeIds,
      windParticlesOn: layerVisibility.wind_belts,
      iodPhase,
    };
    window.__TARK_GLOBE_DEBUG__ = debugState;
  }, [
    glbLoaded,
    webGLError,
    meshCount,
    morphInfluence,
    activeMonth,
    ensoPhase,
    iodPhase,
    illuminatedNodeIds,
    cameraTargetLatLon,
    layerVisibility,
    viewMode,
    mapProjection,
    mapStyle,
    atlasIso,
    riverFocusId,    biomesOn,
    soilsOn,
    conceptStack,
    activeLessonId,
    activeLesson,
    lessonSceneIdx,
    timeStop,
    seaLevelM,
    historicalYear,
    brokenNodeIds,
  ]);

  useEffect(() => {
    return () => {
      delete window.__TARK_GLOBE_DEBUG__;
    };
  }, []);

  const selectedFeature = selectedNodeId ? FEATURE_REGISTRY[selectedNodeId] ?? null : null;
  const selectedAnchor = selectedNodeId ? HISTORICAL_ANCHOR_REGISTRY[selectedNodeId] ?? null : null;
  const selectedCountry = selectedCountryIso3
    ? COUNTRY_DOSSIER_REGISTRY[selectedCountryIso3] ?? null
    : null;
  const walkSubject = chainWalk
    ? HISTORICAL_ANCHOR_REGISTRY[chainWalk.nodeId]
      ? {
          title: HISTORICAL_ANCHOR_REGISTRY[chainWalk.nodeId].title,
          chain: HISTORICAL_ANCHOR_REGISTRY[chainWalk.nodeId].causal_chain,
        }
      : FEATURE_REGISTRY[chainWalk.nodeId]
      ? { title: FEATURE_REGISTRY[chainWalk.nodeId].name, chain: FEATURE_REGISTRY[chainWalk.nodeId].causal_chain }
      : null
    : null;
  const isWalking = Boolean(chainWalk && walkSubject);
  const isLessonVisible = !isWalking && Boolean(activeLesson);
  const isDossierVisible = !isWalking && !isLessonVisible && Boolean(selectedFeature || selectedAnchor || selectedCountry);
  const atlasDossier = atlasIso ? COUNTRY_ATLAS_BY_ISO[atlasIso] ?? null : null;
  const isAtlasVisible = !isWalking && !isLessonVisible && !isDossierVisible && Boolean(atlasDossier);
  // Published trade figures, loaded the first time trade is on screen
  const [economy, setEconomy] = useState<CountryEconomyData | null>(null);
  const wantsTrade = lens === 'people' || Boolean(atlasIso);
  useEffect(() => {
    if (!wantsTrade) return;
    let alive = true;
    loadCountryEconomy()
      .then((e) => alive && setEconomy(e))
      .catch((e) => console.warn('[globe] country numbers load warning:', e));
    return () => {
      alive = false;
    };
  }, [wantsTrade]);
  // Whose trade is drawn: the atlas being read, or the country chosen in People & trade
  const tradeIso = atlasDossier?.iso3 ?? (lens === 'people' && !view.bloc ? view.country : null);
  const tradeSide = atlasDossier ? atlasTrade : lens === 'people' ? view.side : null;
  const tradePartners = useMemo(() => {
    if (!tradeIso || !tradeSide) return [];
    const published = economy?.countries[tradeIso]?.[tradeSide]?.with.map(([iso]) => iso);
    return published ?? (tradeSide === 'sells' ? atlasDossier?.sellsTo : atlasDossier?.buysFrom) ?? [];
  }, [tradeIso, tradeSide, economy, atlasDossier]);
  const isPlaceVisible = !isWalking && !isLessonVisible && !isDossierVisible && !isAtlasVisible && Boolean(placePick);
  const activeConcept = useMemo(
    () => (conceptStack.length ? getConcept(conceptStack[conceptStack.length - 1], geodata?.tectonic_boundaries) : null),
    // plates gate the plate entries' names
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conceptStack, geodata, plates]
  );
  const isConceptVisible = !isWalking && Boolean(activeConcept);
  // One panel at a time: something opened from a panel sits over it, and closing it comes back
  const somethingRead = isWalking || isLessonVisible || isDossierVisible || isAtlasVisible || isPlaceVisible;
  const isPhenomenonVisible = !somethingRead && phenomenonId !== null;
  const isSailVisible = !somethingRead && !isPhenomenonVisible && sailOpen;
  const isTodayVisible = !somethingRead && !isPhenomenonVisible && !isSailVisible && todayOpen;
  // The sheet or the voyage it was opened from is kept as it was, out of sight
  const shownPanel = somethingRead || isPhenomenonVisible || isSailVisible || isTodayVisible ? null : panel;
  const isDrawerOpen = (somethingRead && !isWalking) || isConceptVisible || isPhenomenonVisible || isSailVisible || isTodayVisible || shownPanel !== null;

  // District names are fetched the first time the search box opens
  const [districtNames, setDistrictNames] = useState<Awaited<ReturnType<typeof loadDistrictNames>>>([]);
  const handleSearchOpen = useCallback(() => {
    loadDistrictNames()
      .then(setDistrictNames)
      .catch((e) => console.warn('[globe] district names load warning:', e));
  }, []);
  const searchIndex = useMemo(
    () => buildSearchIndex(atlas, rivers, Boolean(plates), phenomena, districtNames),
    [atlas, rivers, plates, phenomena, districtNames]
  );
  const riverNet = useMemo(() => riverRings(rivers), [rivers]);

  const countryName = useCallback(
    (iso3: string) => economy?.meta.names[iso3] ?? atlas?.countries.find((c) => c.iso3 === iso3)?.name ?? COUNTRY_ATLAS_BY_ISO[iso3]?.name ?? iso3,
    [atlas, economy]
  );
  const countries = useMemo(
    () => (atlas?.countries ?? []).map((c) => ({ iso3: c.iso3, name: c.name })).sort((a, b) => a.name.localeCompare(b.name)),
    [atlas]
  );
  const tradeHighlight = useMemo<CountryHighlight>(
    () => (tradeIso ? { focusIso: tradeIso, partners: tradePartners, kind: tradeSide } : { focusIso: null, partners: [], kind: null }),
    [tradeIso, tradeSide, tradePartners]
  );
  const tradeArcs = useMemo<TradeArc[]>(() => {
    if (!tradeIso || !tradeSide || !atlas) return [];
    const labelOf = (iso: string) => atlas.countries.find((x) => x.iso3 === iso)?.label;
    const from = atlasDossier ? ([atlasDossier.capital.lat, atlasDossier.capital.lon] as [number, number]) : labelOf(tradeIso);
    if (!from) return [];
    return tradePartners.flatMap((iso) => {
      const to = labelOf(iso);
      return to ? [{ key: `${tradeIso}-${tradeSide}-${iso}`, from, to, tone: tradeSide }] : [];
    });
  }, [tradeIso, tradeSide, atlasDossier, tradePartners, atlas]);

  // Rain bars: the place being read, or Chennai once its question has been answered
  const chennaiAnswered = ask?.q.id === FIRST_QUESTION.id && ask.pick !== null;
  const barsAt = lens !== 'rain' ? null : isPlaceVisible ? placePick : chennaiAnswered ? FIRST_QUESTION.near![0] : null;
  const wantsBars = lens === 'rain' && (Boolean(placePick) || ask?.q.id === FIRST_QUESTION.id);
  const [stations, setStations] = useState<MonthlyClimateStation[]>([]);
  useEffect(() => {
    if (!wantsBars) return;
    let alive = true;
    loadClimateStations()
      .then((s) => alive && setStations(s))
      .catch((e) => console.warn('[globe] climate stations load warning:', e));
    return () => {
      alive = false;
    };
  }, [wantsBars]);
  const station = barsAt ? nearestClimateStation(stations, barsAt[0], barsAt[1], BARS_MAX_KM)?.station : null;
  const bars = station ? { place: station.name, mm: station.precip_mm } : null;

  // Crops: each one named where India grows most of it
  const showCrops = lens === 'biomes' && view.cover === 'crops';
  const [crops, setCrops] = useState<GlobeLabel[]>([]);
  useEffect(() => {
    if (!showCrops) return;
    let alive = true;
    loadDistricts()
      .then((d) => alive && setCrops(cropPins(d)))
      .catch((e) => console.warn('[globe] crops load warning:', e));
    return () => {
      alive = false;
    };
  }, [showCrops]);

  // Map labels: geography always, plus the features of the visible layers, best first
  // "Why here?" pins: places whose climate breaks the simple rules, and crops tied to a climate
  const openConceptId = conceptStack[conceptStack.length - 1] ?? null;
  const asking = isTodayVisible || (ask !== null && ask.pick === null);
  const storyPins = useMemo(() => {
    // While a question or the puzzle waits, its answer must not be written on the globe
    if (asking || (lens !== 'rain' && !showCrops)) return [];
    return storyConcepts()
      .filter((c) => (c.kind === 'crop') === showCrops)
      .map((c) => ({
        id: c.id,
        title: c.pin,
        lat: c.flyTo![0],
        lon: c.flyTo![1],
        color: showCrops ? '#9bd36a' : '#f4a261',
        active: c.id === openConceptId,
      }));
  }, [asking, lens, showCrops, openConceptId]);

  // Reading about a biome lights it on the map for as long as it is being read
  const readBiome = biomesOn && openConceptId?.startsWith('biome-') ? Number(openConceptId.slice(6)) : 0;
  const litBiome = BIOME_BY_NUM[readBiome] ? readBiome : view.biome;

  const globeLabels = useMemo(() => {
    const visible = new Set(
      (Object.keys(layerVisibility) as EarthSystemLayer[]).filter((k) => layerVisibility[k])
    );
    const features = buildFeatureLabels(visible, selectedNodeId, illuminatedSet);
    const reference = buildAtlasLabels(atlas, mapLayers);
    const riverLabels = buildRiverLabels(rivers, mapLayers.rivers).map((l) =>
      l.riverId === riverFocusId && isPlaceVisible ? { ...l, state: 'selected' as const, priority: 900, maxDist: undefined } : l
    );
    const riverEnds: GlobeLabel[] = riverFocus && isPlaceVisible
      ? [
          { key: 'rv-src', text: `Source · ${riverFocus.risesIn?.split(',')[0] ?? riverFocus.name}`, lat: riverFocus.source[0], lon: riverFocus.source[1], kind: 'pin', priority: 990 },
          { key: 'rv-mouth', text: riverFocus.into?.kind === 'river' ? `Joins the ${riverFocus.into.name}` : riverFocus.into?.name ? `Mouth · ${riverFocus.into.name}` : 'Mouth', lat: riverFocus.mouth[0], lon: riverFocus.mouth[1], kind: 'pin', priority: 989 },
        ]
      : [];
    const pins: GlobeLabel[] = (atlasPins?.places ?? []).map((p, i) => ({
      key: `pin-${atlasPins?.key}-${i}`,
      text: p.name,
      lat: p.lat,
      lon: p.lon,
      kind: 'pin',
      priority: 1000 - i,
    }));
    const stories: GlobeLabel[] = storyPins.map((p) => ({
      key: `story-${p.id}`,
      text: p.title,
      lat: p.lat,
      lon: p.lon,
      kind: 'feature',
      conceptId: p.id,
      swatch: p.color,
      state: p.active ? 'selected' : 'normal',
      priority: p.active ? 880 : 64,
    }));
    // Biomes: name an example of each; with one biome chosen, name only where it grows
    const biomeLabels: GlobeLabel[] = biomesOn
      ? BIOME_REGIONS.filter((r) => litBiome === 0 || r.biome === litBiome).map((r) => ({
          key: `biome-${r.name}`,
          text: r.name,
          lat: r.lat,
          lon: r.lon,
          kind: 'feature',
          conceptId: `biome-${r.biome}`,
          swatch: BIOME_BY_NUM[r.biome]?.colour,
          state: litBiome ? 'lit' : 'normal',
          priority: litBiome ? 870 : 58,
        }))
      : [];
    // History evidence: each cited site as a named pin that stays the same size at every zoom
    const evidencePins: GlobeLabel[] = (activeHistoricalEvidence?.evidence_sites ?? []).map((site, i) => ({
      key: `ev-${site.id}`,
      text: site.name,
      lat: site.lat,
      lon: site.lon,
      kind: 'pin',
      swatch: activeHistoricalEvidence?.precision === 'fixed_by_law' ? '#5fc4d4' : '#fbbf24',
      priority: 960 - i,
    }));
    // Phase dial: name each shaded index region and say which way it has swung
    const oscPins: GlobeLabel[] = OSC_REGIONS.flatMap((r, i) => {
      const tone = regionTone(r.id, ensoPhase, iodPhase);
      if (!tone) return [];
      return [
        {
          key: `osc-${r.id}`,
          text: `${r.name}: ${tone === 'warm' ? 'warmer' : 'cooler'} than normal`,
          lat: (r.latMin + r.latMax) / 2,
          lon: (r.lonMin + r.lonMax) / 2,
          kind: 'pin' as const,
          swatch: tone === 'warm' ? '#f87171' : '#38bdf8',
          priority: 950 - i,
        },
      ];
    });
    // Sail it yourself: name the harbours
    const sailPins: GlobeLabel[] = sailMission
      ? [
          { key: 'sail-start', text: `From ${sailMission.start.name}`, lat: sailMission.start.lat, lon: sailMission.start.lon, kind: 'pin' as const, swatch: '#eca058', priority: 990 },
          { key: 'sail-target', text: `To ${sailMission.target.name.replace(/^the /, '')}`, lat: sailMission.target.lat, lon: sailMission.target.lon, kind: 'pin' as const, swatch: '#5fc4d4', priority: 991 },
        ]
      : [];
    // The land the lower sea uncovered, named where it lay
    const bridges: GlobeLabel[] = LGM_LAND_BRIDGES.filter((b) => seaLevelM < 0 && seaLevelM <= b.exposeAtM).map((b, i) => ({
      key: b.id,
      text: BRIDGE_NAMES[b.id] ?? b.name,
      lat: b.lat,
      lon: b.lon,
      kind: 'pin' as const,
      swatch: '#e0d0ab',
      priority: 970 - i,
    }));
    return [...sailPins, ...bridges, ...pins, ...evidencePins, ...oscPins, ...riverEnds, ...(showCrops ? crops : []), ...BASE_LABELS, ...reference, ...riverLabels, ...stories, ...biomeLabels, ...features].sort((a, b) => b.priority - a.priority);
  }, [layerVisibility, selectedNodeId, illuminatedSet, atlas, mapLayers, atlasPins, rivers, riverFocusId, riverFocus, isPlaceVisible, storyPins, biomesOn, litBiome, seaLevelM, activeHistoricalEvidence, ensoPhase, iodPhase, sailMission, showCrops, crops]);

  const closeAtlas = () => {
    setAtlasIso(null);
    setAtlasPins(null);
    setAtlasTrade(null);
  };
  const dossierAt = selectedNodeId ? getNodeTargetLatLon(selectedNodeId) : null;

  /* ── The strip, and the room it leaves ──────────────────────────────────── */

  const rootRef = useRef<HTMLDivElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const [room, setRoom] = useState({ w: 1280, h: 800, stripW: 0, stripH: 0 });
  useEffect(() => {
    const measure = () => {
      const root = rootRef.current;
      const strip = stripRef.current;
      if (!root) return;
      setRoom({ w: root.clientWidth, h: root.clientHeight, stripW: strip?.firstElementChild?.clientWidth ?? 0, stripH: strip?.offsetHeight ?? 0 });
    };
    const seen = new ResizeObserver(measure);
    if (rootRef.current) seen.observe(rootRef.current);
    if (stripRef.current) seen.observe(stripRef.current);
    return () => seen.disconnect();
  }, []);
  const isPhone = typeof window !== 'undefined' && window.innerWidth < 768;
  const sheet = isLessonVisible ? 0.62 : 0.58;
  // On a phone the open sheet replaces the strip, except the one control a place or "More on …" still needs
  const compact = isPhone && isDrawerOpen;
  const compactControl = compact && !isConceptVisible && (isPlaceVisible || shownPanel === 'more');
  const covered = compact ? sheet + (room.stripH / room.h) : Math.min(0.5, room.stripH / room.h);
  const coveredRight = !isPhone && isDrawerOpen ? Math.min(0.5, 420 / room.w) : 0;
  // Zoom sits beside the strip where there is room, and above it where there is not
  const zoomBeside = !isPhone && room.w - (isDrawerOpen ? 432 : 0) - room.stripW > 150;

  const oceanNow = OSCILLATION_NOW.enso === 'neutral' ? '' : `Not so this month: ${OSCILLATION_NOW.asOf} is ${OSCILLATION_NOW.enso === 'el_nino' ? 'an El Niño' : 'a La Niña'}.`;
  const age = ageOf(view);

  const onMap = viewMode === 'map';
  /** Said at the top only when something unusual is on, always with one way out. */
  const pill: { text: React.ReactNode; undo?: string; run?: () => void } | null = !glbLoaded
    ? { text: 'Loading the globe…' }
    : isTodayVisible && !mysteryGuess
    ? { text: 'Tap the spot you think it is' }
    : measureActive
    ? { text: <MeasureReadout points={measurePoints} brief={ask !== null && ask.pick !== null && measurePoints.length === 2} />, undo: 'Done', run: stopMeasure }
    : illuminatedNodeIds.length > 0 && !isLessonVisible
    ? {
        text: selectedNodeId ? `Lit: what connects to ${nodeName(selectedNodeId)}` : selectedCountry ? `Lit: what shapes ${selectedCountry.name}` : 'Lit: a connected chain',
        undo: 'Clear',
        run: handleClearSelection,
      }
    : isLessonVisible
    ? null
    : view.bloc && onMap
    ? { text: `${BLOC_BY_KEY[view.bloc].label}, on the outline map`, undo: 'Clear', run: () => (setView((v) => ({ ...v, bloc: '' })), handleOutline(false)) }
    : outline && onMap
    ? { text: 'Outline map', undo: 'Turn off', run: () => handleOutline(false) }
    : age !== 'now'
    ? { text: age === 'ice' ? `Ice Age, with the sea ${-seaLevelM} m lower` : `${age} million years ago`, undo: 'Back to now', run: () => handleView(ageView('now')) }
    : view.enso !== 'neutral' && view.atIndia
    ? { text: `${view.enso === 'el_nino' ? 'El Niño' : 'La Niña'} is on`, undo: 'Clear', run: () => handleView({ enso: 'neutral', atIndia: false }) }
    : view.iod !== 'neutral'
    ? { text: `The Indian Ocean Dipole is ${view.iod}`, undo: 'Clear', run: () => handleView({ iod: 'neutral' }) }
    : dayNight.on && onMap
    ? { text: 'Day and night', undo: 'Turn off', run: () => setDayNight((d) => ({ ...d, on: false })) }
    : prev && !isDrawerOpen
    ? { text: `Fresh start on ${LENS_BY_KEY[lens].low}`, undo: 'Back to my view', run: handleBack }
    : null;

  /** The pill goes with the thing it turned off, and must not take a keyboard's place on the page with it. */
  const undoPill = (p: NonNullable<typeof pill>) => {
    p.run?.();
    setAnnounce(p.undo === 'Back to my view' ? 'Your view is back' : 'Turned off');
    requestAnimationFrame(() => {
      if (document.activeElement === document.body || !document.activeElement) document.getElementById('globe-view')?.focus({ preventScroll: true });
    });
  };

  const storyLesson = story ? LESSON_BY_ID[story.lesson] : null;
  const carryOn = story && storyLesson
    ? { title: storyLesson.short_name, note: `scene ${story.scene + 1} of ${storyLesson.scenes.length}`, onGo: () => handleOpenLesson(story.lesson, story.scene) }
    : null;
  const greeting =
    welcome && !ask ? (
      <div data-testid="strip-welcome" className="mt-1.5 flex flex-wrap gap-x-5 border-t border-[rgba(224,208,171,0.14)]">
        {carryOn && (
          <button type="button" data-testid="carry-on" onClick={carryOn.onGo} className={`min-h-11 font-sans text-[14px] text-[#dfe6ef] cursor-pointer rounded-[6px] hover:text-[#f4ecd8] ${focusRing}`}>
            <span className="font-semibold text-[#e0d0ab]">Carry on: {carryOn.title}</span>, {carryOn.note}
          </button>
        )}
        <button type="button" onClick={openToday} className={`md:hidden min-h-11 font-sans text-[14px] font-semibold text-[#e0d0ab] cursor-pointer rounded-[6px] ${focusRing}`}>
          Daily puzzle
        </button>
      </div>
    ) : firstVisit && chennaiAnswered ? (
      <p className="mt-1.5 font-sans text-[14px] leading-snug text-[#b5c1d1]">Then tap any place on the globe to read about it.</p>
    ) : null;

  const topButton = `h-11 px-3.5 max-md:px-2.5 rounded-[8px] bg-[#071630] border border-[rgba(224,208,171,0.2)] hover:border-[rgba(224,208,171,0.5)] text-[#f4ecd8] font-sans text-[14px] font-medium whitespace-nowrap cursor-pointer motion-safe:transition-colors ${focusRing}`;

  const webGLFallbackUI = (
    <div className="w-full h-full flex items-center justify-center p-6 bg-[#050b1a] text-[#f4ecd8]">
      <div role="alert" className="max-w-[460px] space-y-4">
        <h2 className="font-serif text-[24px] leading-tight">The globe can’t be drawn in this browser</h2>
        <p className="font-serif text-[17px] leading-relaxed text-[#dfe6ef]">
          It needs 3D graphics, which are switched off or missing here. Everything there is to read still works.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setIsCurriculumOpen(true)}
            className="h-11 px-4 rounded-[8px] bg-[#e0d0ab] text-[#050b1a] font-sans text-[14px] font-semibold cursor-pointer inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]"
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            Open the topics
          </button>
          <button
            type="button"
            onClick={() => handleSelectCountry('IND')}
            className="h-11 px-4 rounded-[8px] border border-[rgba(224,208,171,0.4)] text-[#f4ecd8] font-sans text-[14px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]"
          >
            Read about India
          </button>
        </div>
        {webGLError && <p className="font-sans text-[13px] text-[#8fa0b8]">{webGLError}</p>}
      </div>
    </div>
  );

  return (
    <div
      ref={rootRef}
      className={`relative w-full h-[calc(100dvh-108px)] ${
        navOrientation === 'horizontal' ? 'md:h-[calc(100dvh-96px)]' : 'md:h-screen'
      } overflow-hidden bg-[#050b1a]`}
    >
      <h1 className="sr-only">Earth-Systems Globe</h1>
      <a
        href="#globe-view"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('globe-view')?.focus();
        }}
        className="absolute left-4 top-4 z-50 h-11 px-4 rounded-[8px] bg-[#f4ecd8] text-[#050b1a] font-sans text-[14px] font-semibold inline-flex items-center not-focus:sr-only"
      >
        Go to the {viewMode === 'map' ? 'map' : 'globe'}
      </a>
      <p role="status" className="sr-only">
        {isPlaceVisible && placeReport ? `Place opened: ${called?.name ?? placeReport.title}. ${placeReport.subtitle}` : announce}
      </p>

      {/* Top: find something and choose globe or map on the left; the puzzle and the map tools on the right */}
      <div data-globe-menu className={`pointer-events-none absolute top-0 inset-x-0 z-30 p-2 md:p-4 ${isDrawerOpen ? 'md:right-[420px]' : ''}`}>
        <div className="@container/bar flex items-start justify-between gap-2">
        <div className="pointer-events-auto min-w-0 @max-[700px]/bar:flex-1 flex items-center gap-1.5 md:gap-2">
          <GlobeSearch index={searchIndex} onPick={handleSearchPick} onOpen={handleSearchOpen} carryOn={carryOn} onTopic={handleTopic} onPuzzle={openToday} />
          <div
            role="group"
            aria-label="View"
            data-testid="view-mode-toggle"
            className="shrink-0 h-11 p-1 rounded-[8px] bg-[#071630] border border-[rgba(224,208,171,0.2)] inline-flex items-center"
          >
            {(
              [
                { key: 'globe', label: 'Globe', Icon: Globe2 },
                { key: 'map', label: 'Map', Icon: MapIcon },
              ] as const
            ).map(({ key, label, Icon }) => {
              const on = viewMode === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${label} view`}
                  data-testid={`view-mode-${key}`}
                  onClick={() => chooseView(key)}
                  className={`relative after:absolute after:inset-x-0 after:-inset-y-1.5 h-full min-w-10 px-3 max-sm:px-2.5 rounded-[6px] text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab] ${
                    on ? 'bg-[#f4ecd8] text-[#050b1a] font-semibold' : 'text-[#b5c1d1] hover:text-[#f4ecd8]'
                  }`}
                >
                  <Icon className="w-4 h-4 @max-[420px]/bar:hidden" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="pointer-events-auto flex items-center gap-1.5 md:gap-2 shrink-0">
          <button type="button" data-testid="open-today-btn" onClick={openToday} className={`${topButton} @max-[700px]/bar:hidden`}>
            Daily puzzle
          </button>
          <button type="button" data-testid="map-tools-toggle" aria-label="Map tools" aria-expanded={shownPanel === 'tools'} onClick={() => togglePanel('tools')} className={topButton}>
            <span className="@max-[700px]/bar:hidden">Map tools</span>
            <span className="@min-[700px]/bar:hidden">Tools</span>
          </button>
        </div>
        </div>
      </div>

      {/* Top centre: only when something unusual is on */}
      <div className={`pointer-events-none absolute z-20 top-[60px] md:top-[72px] left-3 right-3 flex flex-col items-center gap-2 ${isDrawerOpen ? 'md:right-[432px]' : ''}`}>
        <div role="status" className="max-w-full flex justify-center">
        {pill && !isWalking && (
          <div
            data-testid="causal-illumination-banner"
            className="pointer-events-auto max-w-full min-h-11 pl-4 pr-1.5 flex items-center gap-1.5 rounded-[9px] bg-[#071630] border border-[rgba(224,208,171,0.2)] font-sans text-[14px] text-[#f4ecd8] motion-safe:animate-[tark-fade-in_160ms_ease-out]"
          >
            <span className="min-w-0 py-1.5 pr-2.5">{pill.text}</span>
            {pill.undo && (
              <button type="button" data-testid="pill-undo" onClick={() => undoPill(pill)} className={`min-h-11 px-2.5 shrink-0 rounded-[7px] font-semibold text-[#e0d0ab] hover:text-[#f4ecd8] cursor-pointer ${focusRing}`}>
                {pill.undo}
              </button>
            )}
          </div>
        )}
        </div>
        {view.barrier && !compact && (
          // It has the room between the pill and the strip, and scrolls inside that where it needs more
          <div className="pointer-events-auto w-full max-w-[680px] min-h-0 rounded-[12px] overflow-y-auto custom-scrollbar" style={{ maxHeight: Math.max(150, room.h - room.stripH - (isPhone ? 68 : 84) - (pill ? 54 : 0)) }}>
            <OrographicCrossSection
              activeBarrier={view.barrier}
              profiles={geodata?.orographic_profiles}
              onSelectBarrier={showBarrier}
              onClose={() => handleView({ barrier: null, layers: { ...view.layers, orographic: false } })}
              onOpenConcept={handleOpenConcept}
            />
          </div>
        )}
      </div>

      {/* Bottom: the strip, a guided walk in its place, or on a phone the one control above an open sheet */}
      <div
        ref={stripRef}
        className={`pointer-events-none absolute inset-x-0 z-20 md:px-4 md:pb-4 ${isDrawerOpen ? 'md:right-[420px]' : ''} ${compact ? '' : 'max-md:p-2'}`}
        style={{ bottom: compact ? `${sheet * 100}%` : 0 }}
      >
        {isWalking && chainWalk && walkSubject ? (
          <div className="pointer-events-auto w-full max-w-[680px] mx-auto">
            <ChainWalkOverlay
              title={walkSubject.title}
              chain={walkSubject.chain}
              step={chainWalk.step}
              onStep={(step) => applyWalkStep(chainWalk.nodeId, step)}
              onExit={handleExitWalk}
            />
          </div>
        ) : compact ? (
          compactControl && (
            <div data-testid="control-line" className="@container pointer-events-auto w-full px-3 py-2 rounded-t-[12px] bg-[#0a2148] border-t border-[rgba(224,208,171,0.2)]">
              <TopicControl view={view} onView={handleView} bars={null} countries={countries} />
            </div>
          )
        ) : (
          <TopicStrip
            view={view}
            onView={handleView}
            onTopic={handleTopic}
            onMore={() => togglePanel('more')}
            ask={ask}
            onAsk={() => {
              const q = nextQuestion(ask?.q.lens ?? lens, ask?.q.id);
              if (q) askQuestion(q);
            }}
            onPick={handlePick}
            onSkip={() => {
              setAsk(null);
              saveTopic(lens);
            }}
            note={lens === 'people' && view.bloc ? `${BLOC_BY_KEY[view.bloc].full}, ${BLOC_BY_KEY[view.bloc].members.length} members, lit on the outline map.` : lens === 'people' ? tradeNote(economy, view.country, view.side, countryName(view.country)) : lens === 'biomes' && onMap && mapStyle === 'political' ? 'The outline map hides these colours. Turn it off to see them.' : undefined}
            real={oceanNow}
            bars={bars}
            countries={countries}
            welcome={greeting}
            folded={stripFolded}
            onFold={setStripFolded}
            justAsked={justAsked}
          />
        )}
      </div>

      {panel === 'more' && (
        <ReadingDrawer label={`More on ${LENS_BY_KEY[lens].low}`} covered={isConceptVisible} away={shownPanel !== 'more'} onClose={() => setPanel(null)}>
          <MoreSheet
            key={`${lens}-${moreAt}`}
            startAt={moreAt}
            view={view}
            onView={(patch) => {
              if (!patch.barrier) return handleView(patch);
              showBarrier(patch.barrier);
              // On a phone the slice has nowhere to show while the sheet is up
              if (isPhone) setPanel(null);
            }}
            phenomena={phenomena}
            volcanoCount={geodata?.volcanoes?.length ?? 0}
            story={story}
            onAsk={askQuestion}
            onOpenLesson={handleOpenLesson}
            onStartWalk={handleStartWalk}
            onSail={() => setSailOpen(true)}
            onOpenIdea={openIdea}
            onSelectNode={handleSelectNode}
            onOpenAtlas={handleOpenAtlas}
            onSelectCountry={handleSelectCountry}
            onClose={() => setPanel(null)}
          />
        </ReadingDrawer>
      )}
      {shownPanel === 'tools' && (
        <ReadingDrawer label="Map tools" covered={isConceptVisible} onClose={() => setPanel(null)}>
          <MapToolsSheet
            mode={viewMode}
            projection={mapProjection}
            onProjection={handleProjection}
            outline={outline}
            onOutline={handleOutline}
            measuring={measureActive}
            onMeasure={measureActive ? stopMeasure : startMeasure}
            dayNight={dayNight}
            onDayNight={handleDayNight}
            onNow={() => {
              setView((v) => ({ ...v, month: new Date().getUTCMonth() + 1, touched: true }));
              handleDayNight({ on: true, hourUtc: nowUtc() });
            }}
            names={names}
            onName={handleName}
            view={view}
            onView={handleView}
            onAsk={askQuestion}
            onClose={() => setPanel(null)}
          />
        </ReadingDrawer>
      )}
      {isTodayVisible && (
        <ReadingDrawer label="Daily puzzle" covered={isConceptVisible} onClose={closeReading}>
          <React.Suspense fallback={null}>
            <TodayPanel
              guess={mysteryGuess}
              onFly={flyTo}
              onOpenLesson={handleOpenLesson}
              onShowDistrict={(at) => {
                setPuzzleSpot(at);
                handleDistrictFly(at[0], at[1]);
              }}
              onReadDistrict={(at) => {
                closeReading();
                setPlacePick(at);
                handleDistrictFly(at[0], at[1]);
              }}
              onClose={closeReading}
            />
          </React.Suspense>
        </ReadingDrawer>
      )}
      {sailOpen && (
        <ReadingDrawer
          label="Sail it yourself"
          covered={isConceptVisible}
          away={!isSailVisible}
          onClose={() => {
            setSailOpen(false);
            setSailVoyageId(null);
          }}
        >
          <SailPanel
            isSea={isSea}
            onFly={flyTo}
            onClose={() => {
              setSailOpen(false);
              setSailVoyageId(null);
            }}
            onOpenConcept={handleOpenConcept}
            initialVoyageId={sailVoyageId}
            away={!isSailVisible || isConceptVisible}
          />
        </ReadingDrawer>
      )}
      {isPhenomenonVisible && (
        <ReadingDrawer label="Phenomenon" covered={isConceptVisible} onClose={() => setPhenomenonId(null)}>
          <React.Suspense fallback={null}>
            <PhenomenaPanel key={phenomenonId} id={phenomenonId!} onShowMe={handlePhenomenonShowMe} onOpenLesson={handleOpenLesson} onOpenConcept={handleOpenConcept} onClose={() => setPhenomenonId(null)} />
          </React.Suspense>
        </ReadingDrawer>
      )}

      {/* Right causal dossier: desktop drawer / mobile bottom sheet */}
      {isDossierVisible && (
        <ReadingDrawer label="Causal story" covered={isConceptVisible} onClose={handleClearSelection}>
          <CausalDossierPanel
            question={dossierAt && <PlaceQuestion key={selectedNodeId} lat={dossierAt[0]} lon={dossierAt[1]} onAct={handleGuess} />}
            selectedFeature={selectedFeature}
            selectedAnchor={selectedAnchor}
            selectedCountry={selectedCountry}
            illuminatedEdges={illuminatedEdges}
            illuminatedNodeIds={illuminatedNodeIds}
            onSelectNode={handleSelectNode}
            onSelectCountry={handleSelectCountry}
            onClearSelection={handleClearSelection}
            onStartWalk={handleStartWalk}
            onOpenConcept={handleOpenConcept}
          />
        </ReadingDrawer>
      )}

      {/* Place reader: whatever point the student tapped */}
      {isPlaceVisible && (
        <ReadingDrawer label="This place" covered={isConceptVisible} onClose={closeReading}>
          <PlaceReaderPanel
            key={placePick?.join()}
            topic={lens}
            row={placeRow}
            onRow={setPlaceRow}
            notNow={timeStop !== 'this_month' && timeStop !== 'modern'}
            question={placePick && <PlaceQuestion key={placePick.join()} lat={placePick[0]} lon={placePick[1]} onAct={handleGuess} />}
            report={placeReport}
            called={called}
            loading={!atlas}
            onClose={closeReading}
            onSelectNode={handleSelectNode}
            onSelectCountry={handleSelectCountry}
            onOpenAtlas={handleOpenAtlas}
            extras={placeExtras}
            onOpenConcept={handleOpenConcept}
            onSelectRiver={handleSelectRiver}
            onSelectRiverName={handleSelectRiverName}
            onOpenLesson={handleOpenLesson}
            onFly={handleDistrictFly}
            soilsOn={soilsOn}
            onShowSoils={() => handleTopic('biomes')}
          />
        </ReadingDrawer>
      )}

      {/* Cross-subject lesson drawer: every lesson in the library */}
      {isLessonVisible && activeLesson && (
        <ReadingDrawer label={`Lesson: ${activeLesson.title}`} tall z="z-35" covered={isConceptVisible} onClose={closeLesson}>
          <LessonReasoningDrawer
            lesson={activeLesson}
            sceneIndex={lessonSceneIdx}
            onSelectLesson={(id) => handleOpenLesson(id)}
            onSelectScene={(idx) => showScene(activeLesson.id, idx)}
            onClose={closeLesson}
            brokenNodeIds={brokenNodeIds}
            onToggleBreakNode={(nid) =>
              setBrokenNodeIds((prev) => (prev.includes(nid) ? prev.filter((x) => x !== nid) : [...prev, nid]))
            }
            onResetBreaks={() => setBrokenNodeIds([])}
            lastPickedCoords={placePick}
            onLessonLine={setLessonLine}
            onFlyTo={flyTo}
            masteryLedger={masteryLedger}
            onRecordProgress={(update) => setMasteryLedger((prev) => recordMasteryResult(prev, update))}
            onOpenConcept={handleOpenConcept}
            onNavigateLibrary={onNavigateLibrary}
            onNavigateObservatory={onNavigateObservatory}
            onNavigateArena={onNavigateArena}
          />
        </ReadingDrawer>
      )}

      {/* Glossary: opens over whatever drawer is showing, browsable like an encyclopaedia */}
      {isConceptVisible && activeConcept && (
        <ReadingDrawer label="Glossary" z="z-40" onClose={() => setConceptStack([])}>
          <ConceptPanel
            key={activeConcept.id}
            concept={activeConcept}
            canGoBack={conceptStack.length > 1}
            onBack={() => setConceptStack((st) => st.slice(0, -1))}
            onClose={() => setConceptStack([])}
            onOpen={handleOpenConcept}
            onShowLayers={handleShowLayers}
            onShowBloc={(key) => {
              // Light the grouping's members on the outline map, the same view as "More on people and trade"
              setConceptStack([]);
              handleView({ bloc: key });
            }}
            onFly={(lat, lon, dist) => flyTo(lat, lon, dist ?? 2.2)}
            onSelectNode={(id) => {
              setConceptStack([]);
              handleSelectNode(id);
            }}
          />
        </ReadingDrawer>
      )}

      {/* Country atlas: India + ASEAN, grows / mines / trade, live on the map */}
      {isAtlasVisible && atlasDossier && (
        <ReadingDrawer label={atlasDossier.name} covered={isConceptVisible} onClose={closeAtlas}>
          <CountryAtlasPanel
            key={atlasDossier.iso3}
            dossier={atlasDossier}
            economy={economy?.countries[atlasDossier.iso3]}
            tradeYear={economy?.meta.trade_year}
            nameOf={countryName}
            activePinKey={atlasPins?.key ?? null}
            onShowPlaces={handleShowPlaces}
            onClearPlaces={() => setAtlasPins(null)}
            trade={atlasTrade}
            onTrade={handleAtlasTrade}
            onOpenSystems={COUNTRY_DOSSIER_REGISTRY[atlasDossier.iso3] ? () => handleSelectCountry(atlasDossier.iso3) : undefined}
            onClose={closeAtlas}
          />
        </ReadingDrawer>
      )}

      {!webGLError && !compact && !(isPhone && view.barrier) && (
        <div className={`absolute z-20 right-2 ${isDrawerOpen ? 'md:right-[432px]' : 'md:right-4'}`} style={{ bottom: zoomBeside ? 16 : room.stripH + 4 }}>
          <ViewCluster
            onZoom={(f) => globeApi.current?.zoom(f)}
            onReadCentre={handleReadCentre}
            readLabel={isTodayVisible ? 'Guess the middle of the view' : measureActive ? 'Measure from the middle of the view' : 'Read the middle of the view'}
          />
        </div>
      )}

      {/* The globe itself: last in the page order, so its dozens of labels come after the controls */}
      <EarthGlobeCanvas
        apiRef={globeApi}
        coveredBelow={covered}
        coveredRight={coveredRight}
        geodata={geodata}
        layerVisibility={layerVisibility}
        morphInfluence={morphInfluence}
        activeMonth={activeMonth}
        ensoPhase={ensoPhase}
        iodPhase={iodPhase}
        activeOrographicBarrier={view.barrier}
        activeRiverKey={view.river}
        selectedNodeId={selectedNodeId}
        illuminatedIds={illuminatedSet}
        cameraTargetLatLon={cameraTargetLatLon}
        cameraDistance={cameraDistance}
        flyNonce={flyNonce}
        onSelectNode={(id) => {
          if (!activeLessonId) handleSelectNode(id);
        }}
        onSelectOrographic={showBarrier}
        onGlbLoaded={handleGlbLoaded}
        onWebGLError={handleWebGLError}
        fallbackUI={webGLFallbackUI}
        labels={globeLabels}
        atlas={atlas}
        mapLayers={mapLayers}
        placePin={isPlaceVisible && !measureActive ? placePick : null}
        onPickPlace={handlePickPlace}
        viewMode={viewMode}
        mapProjection={mapProjection}
        dayNight={dayNight}
        measurePoints={measureActive ? measurePoints : []}
        lessonLine={activeLessonId ? lessonLine : isTodayVisible ? mysteryPin : null}
        districtSpot={isTodayVisible ? puzzleSpot : isPlaceVisible && !measureActive ? placePick : null}
        deepTimeMa={typeof age === 'number' ? age : null}
        pickEveryClick={isTodayVisible || measureActive || lessonPromptKind === 'draw-line' || lessonPromptKind === 'drop-pin'}
        mapStyle={mapStyle}
        colourBy="groupings"
        bloc={view.bloc}
        highlight={tradeHighlight}
        arcs={tradeArcs}
        onSelectRiver={(id) => {
          if (!activeLessonId && !sailOpen) handleSelectRiver(id);
        }}
        riverNet={riverNet}
        riverFocus={isPlaceVisible ? riverFocus : null}
        biomesOn={biomesOn}
        soilsOn={soilsOn}
        biomeFocus={litBiome}
        storyPins={storyPins}
        onOpenConcept={handleOpenConcept}
        seaLevelM={seaLevelM}
        historicalEvidence={activeHistoricalEvidence}
      />

      {/* The same topics as a list, for a device that cannot draw the globe */}
      <CurriculumBrowserModal
        isOpen={isCurriculumOpen}
        onClose={() => setIsCurriculumOpen(false)}
        onSelectNode={handleSelectNode}
        onSelectCountry={handleSelectCountry}
        onOpenLesson={handleOpenLesson}
        onOpenIdea={(id) => {
          // Here a page already open would hide the one just chosen
          if (id.startsWith('ph_')) closeReading();
          openIdea(id);
        }}
        phenomena={phenomena}
      />
    </div>
  );
}
