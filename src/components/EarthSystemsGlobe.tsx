import SailPanel from './globe/SailPanel';
import { showMeKind } from './globe/phenomenonTools';
import { DEEP_TIME_STOPS } from '../data/earth-systems/timeLadderSeries';
import type { PhenomenonRecord } from '../data/earth-systems/phenomenaCatalogue';
import type { Scene } from '../types/earthSystems';
import { useSailMission } from './globe/sailSession';
import { OSC_REGIONS, regionTone, type IodPhase } from '../data/earth-systems/oscillations';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, AlertTriangle, X, Globe2, RotateCcw, MousePointerClick, Map as MapIcon, Compass, Clock, MapPin } from 'lucide-react';
import type {
  CausalEdge,
  EarthSystemLayer,
  TarkGlobeDebugState,
  TimeStopKey,
} from '../types/earthSystems';
import {
  COUNTRY_DOSSIER_REGISTRY,
  FEATURE_REGISTRY,
  HISTORICAL_ANCHOR_REGISTRY,
  getCausalSubgraph,
} from '../data/earth-systems';
import EarthGlobeCanvas, { type ViewMode } from './globe/EarthGlobeCanvas';
import MapToolsPanel from './globe/MapToolsPanel';
import type { MapProjection } from './globe/globeFlat';
import type { LatLon } from './globe/globeMeasure';
import GlobeLensDeck, {
  RIVER_TRACE_CONFIG,
  type EnsoPhase,
  type RiverTraceKey,
} from './globe/GlobeControlDock';
import OrographicCrossSection, {
  BARRIER_FEATURE_IDS,
  type OrographicBarrierKey,
} from './globe/OrographicCrossSection';
import SoilLegend from './globe/SoilLegend';
import CausalDossierPanel from './globe/CausalDossierPanel';
import PlaceReaderPanel from './globe/PlaceReaderPanel';
import CountryAtlasPanel from './globe/CountryAtlasPanel';
import CountryMenu from './globe/CountryMenu';
import { COUNTRY_ATLAS_BY_ISO, type AtlasPlace } from '../data/earth-systems/country-atlas';
import type { MapStyle, PoliticalColourBy } from './globe/globePolitical';
import { BLOC_BY_KEY } from './globe/globeBlocs';
import type { CountryHighlight, TradeArc } from './globe/EarthGlobeCanvas';
import type { GlobeLabel } from './globe/globeLenses';
import MapLayersMenu from './globe/MapLayersMenu';
import GlobeSearch, { buildSearchIndex, type SearchHit } from './globe/GlobeSearch';
import ConceptPanel from './globe/ConceptPanel';
import { getConcept, setPlateNames, storyConcepts } from './globe/globeConcepts';
import LessonReasoningDrawer from './globe/LessonReasoningDrawer';
import { ALL_LESSONS, LESSON_BY_ID } from '../data/earth-systems/lessons';
import { selectHistoricalEvidenceForYear } from '../data/earth-systems/historicalEvidence';
import { loadMasteryLedger, recordMasteryResult, type MasteryLedger } from './globe/reasoningEngine';
import { HISTORY_YEAR_STOPS, TIME_LADDER_STOPS } from './globe/reasoningHelpers';
import { buildRiverLabels, loadRivers, riverRings, type RiverData } from './globe/globeRivers';
import { BIOME_BY_NUM, BIOME_REGIONS, loadBiomes, type BiomeData } from './globe/globeBiomes';
import { explainPlace, loadPlates, type PlateData } from './globe/globeClimate';
import {
  buildAtlasLabels,
  loadAtlas,
  readMapLayers,
  readPlace,
  writeMapLayers,
  type Atlas,
  type MapLayerKey,
} from './globe/globeAtlas';
import CurriculumBrowserModal from './globe/CurriculumBrowserModal';
import ChainWalkOverlay, { WALK_STEPS } from './globe/ChainWalkOverlay';
import { getMorphInfluence, sampleElevNorm, type GlobeGeodata } from './globe/geoMath';
import {
  BASE_LABELS,
  LENS_BY_KEY,
  buildFeatureLabels,
  lensForLayer,
  nodeLayer,
  nodeName,
  type LensKey,
} from './globe/globeLenses';

const DEFAULT_LENS: LensKey = 'rain';

function visibilityForLens(lens: LensKey): Record<EarthSystemLayer, boolean> {
  const on = new Set(LENS_BY_KEY[lens].layers);
  return {
    relief_bathymetry: on.has('relief_bathymetry'),
    tectonics: on.has('tectonics'),
    wind_belts: on.has('wind_belts'),
    ocean_currents: on.has('ocean_currents'),
    orographic: on.has('orographic'),
    rivers_basins: on.has('rivers_basins'),
    historical_chokepoints: on.has('historical_chokepoints'),
  };
}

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
}


// Panels a student opens on demand load on demand, so the globe's first paint stays light
const PhenomenaPanel = React.lazy(() => import('./globe/PhenomenaPanel'));
const TodayPanel = React.lazy(() => import('./globe/TodayPanel'));
const ModernSeriesChart = React.lazy(() => import('./globe/ModernSeriesChart'));

export default function EarthSystemsGlobe({
  navOrientation = 'vertical',
}: EarthSystemsGlobeProps) {
  const [geodata, setGeodata] = useState<GlobeGeodata | null>(null);
  const [lens, setLens] = useState<LensKey>(DEFAULT_LENS);
  const [layerVisibility, setLayerVisibility] = useState<Record<EarthSystemLayer, boolean>>(() =>
    visibilityForLens(DEFAULT_LENS)
  );
  const [zExaggeration, setZExaggeration] = useState<number>(6);
  const [activeMonth, setActiveMonth] = useState<number>(7);
  const [ensoPhase, setEnsoPhase] = useState<EnsoPhase>('neutral');
  const [iodPhase, setIodPhase] = useState<IodPhase>('neutral');
  const [sailOpen, setSailOpen] = useState(false);
  const [sailVoyageId, setSailVoyageId] = useState<string | null>(null);
  // Phenomena: null = closed, '' = the list, an id = that card
  const [phenomenonOpen, setPhenomenonOpen] = useState<string | null>(null);
  const [todayOpen, setTodayOpen] = useState(false);
  const [deepTimeMa, setDeepTimeMa] = useState(200);
  const [mysteryGuess, setMysteryGuess] = useState<[number, number] | null>(null);
  const mysteryPin = useMemo(() => (mysteryGuess ? { drawn: [mysteryGuess], truth: null } : null), [mysteryGuess]);
  const sailMission = useSailMission();
  const [activeOrographicBarrier, setActiveOrographicBarrier] =
    useState<OrographicBarrierKey | null>(null);
  const [activeRiverKey, setActiveRiverKey] = useState<RiverTraceKey | null>(null);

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
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [lessonSceneIdx, setLessonSceneIdx] = useState(0);
  const lessonPromptKind = activeLessonId ? LESSON_BY_ID[activeLessonId]?.scenes[lessonSceneIdx]?.prompt?.kind : undefined;
  const [brokenNodeIds, setBrokenNodeIds] = useState<string[]>([]);
  const [timeStop, setTimeStop] = useState<TimeStopKey>('this_month');
  const [seaLevelM, setSeaLevelM] = useState<number>(0);
  const [historicalYear, setHistoricalYear] = useState<number>(2026);
  const [showTimeLadder, setShowTimeLadder] = useState(false);
  const [lensFoldNonce, setLensFoldNonce] = useState(0);
  const [masteryLedger, setMasteryLedger] = useState<MasteryLedger>(() => loadMasteryLedger());

  // Reference map: borders, names, cities, and the place a student has tapped
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [mapLayers, setMapLayers] = useState<Record<MapLayerKey, boolean>>(() => readMapLayers());
  const [placePick, setPlacePick] = useState<[number, number] | null>(null);
  const [lessonLine, setLessonLine] = useState<{ drawn: [number, number][]; truth: [number, number][] | null } | null>(null);
  // Every river, plate and biome, the river being read, and the glossary the student is browsing
  const [rivers, setRivers] = useState<RiverData | null>(null);
  const [plates, setPlates] = useState<PlateData | null>(null);
  const [biomeData, setBiomeData] = useState<BiomeData | null>(null);
  const [riverFocusId, setRiverFocusId] = useState<string | null>(null);
  const [biomeFocus, setBiomeFocus] = useState(0);
  const [conceptStack, setConceptStack] = useState<string[]>([]);
  // Globe or flat map, deep-linkable as ?view=map&proj=mercator
  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'map' ? 'map' : 'globe'
  );
  const [mapProjection, setMapProjection] = useState<MapProjection>(() => {
    const p = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('proj') : null;
    return p === 'mercator' || p === 'equalArea' ? p : 'equirect';
  });
  const [dayNight, setDayNight] = useState(() => {
    const d = new Date();
    return { on: false, hourUtc: Math.round((d.getUTCHours() + d.getUTCMinutes() / 60) * 4) / 4 };
  });
  const [measureActive, setMeasureActive] = useState(false);
  // Political map (?style=political&colour=groupings&bloc=asean) and country atlas (?atlas=VNM)
  const urlParam = (k: string) => (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get(k) : null);
  const [mapStyle, setMapStyle] = useState<MapStyle>(() => (urlParam('style') === 'political' ? 'political' : 'physical'));
  // The political map shows neutral countries and, when one is chosen, a grouping's members lit
  const colourBy: PoliticalColourBy = 'groupings';
  const [bloc, setBloc] = useState<string>(() => {
    const b = urlParam('bloc');
    return b && BLOC_BY_KEY[b] ? b : '';
  });
  const [atlasIso, setAtlasIso] = useState<string | null>(() => {
    const a = urlParam('atlas')?.toUpperCase();
    return a && COUNTRY_ATLAS_BY_ISO[a] ? a : null;
  });
  const [atlasPins, setAtlasPins] = useState<{ key: string; places: AtlasPlace[] } | null>(null);
  const [atlasTrade, setAtlasTrade] = useState<'sells' | 'buys' | null>(null);
  const [measurePoints, setMeasurePoints] = useState<LatLon[]>([]);

  const morphInfluence = useMemo(() => getMorphInfluence(zExaggeration), [zExaggeration]);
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

  const handleChangeMapLayer = useCallback((key: MapLayerKey, on: boolean) => {
    setMapLayers((prev) => {
      const next = { ...prev, [key]: on };
      writeMapLayers(next);
      return next;
    });
  }, []);

  const placeReport = useMemo(
    () => (placePick ? readPlace(placePick[0], placePick[1], activeMonth, atlas, geodata) : null),
    [placePick, activeMonth, atlas, geodata]
  );
  const biomesOn = lens === 'biomes' || mapLayers.biomes;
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

  const activeLesson = activeLessonId ? LESSON_BY_ID[activeLessonId] ?? ALL_LESSONS[0] : null;
  const activeHistoricalEvidence = useMemo(() => {
    // Evidence-shaded history belongs to the history stops only (never on the Ice Age shelf)
    if (timeStop !== 'history' && timeStop !== 'modern') return null;
    // The evidence layers (Ashoka, Radcliffe, Farakka) belong to the Ganga story: keep them out of other lessons
    if (activeLessonId && activeLessonId !== 'lesson_farakka') return null;
    return selectHistoricalEvidenceForYear(historicalYear);
  }, [timeStop, historicalYear, activeLessonId]);



  const applyScene = useCallback((scene: Scene) => {
    setCameraTargetLatLon([scene.camera.lat, scene.camera.lon]);
    setCameraDistance(scene.camera.distance);
    setFlyNonce((n) => n + 1);
    if (scene.time.month) setActiveMonth(scene.time.month);
    if (scene.time.enso) setEnsoPhase(scene.time.enso);
    if (scene.time.stop) setTimeStop(scene.time.stop);
    if (typeof scene.time.sea_level_m === 'number') setSeaLevelM(scene.time.sea_level_m);
    if (typeof scene.time.year === 'number') setHistoricalYear(scene.time.year);
    setLayerVisibility({
      relief_bathymetry: scene.layers.includes('relief_bathymetry'),
      tectonics: scene.layers.includes('tectonics'),
      wind_belts: scene.layers.includes('wind_belts'),
      ocean_currents: scene.layers.includes('ocean_currents'),
      orographic: scene.layers.includes('orographic'),
      rivers_basins: scene.layers.includes('rivers_basins'),
      historical_chokepoints: scene.layers.includes('historical_chokepoints'),
    });
    if (scene.highlight.length > 0) setIlluminatedNodeIds(scene.highlight);
  }, []);

  const syncSceneToGlobe = useCallback(
    (lessonId: string, sceneIdx: number) => {
      const lesson = LESSON_BY_ID[lessonId];
      if (!lesson) return;
      const scene = lesson.scenes[Math.max(0, Math.min(sceneIdx, lesson.scenes.length - 1))];
      if (scene) applyScene(scene);
    },
    [applyScene]
  );

  const handleOpenLesson = useCallback(
    (lessonId = 'lesson_farakka') => {
      setSelectedNodeId(null);
      setSelectedCountryIso3(null);
      setAtlasIso(null);
      setPlacePick(null);
      setActiveLessonId(lessonId);
      setLessonSceneIdx(0);
      setBrokenNodeIds([]);
      setShowTimeLadder(false);
      setLensFoldNonce((n) => n + 1);
      syncSceneToGlobe(lessonId, 0);
    },
    [syncSceneToGlobe]
  );

  const handleSelectTimeStop = useCallback((stop: TimeStopKey) => {
    const spec = TIME_LADDER_STOPS.find((s) => s.key === stop);
    setTimeStop(stop);
    setSeaLevelM(spec?.defaultSeaLevelM ?? 0);
    if (spec?.defaultYear !== undefined) setHistoricalYear(spec.defaultYear);
    if (stop === 'deep_time') {
      setLayerVisibility((prev) => ({ ...prev, tectonics: true, relief_bathymetry: true }));
    } else if (stop === 'history') {
      setLayerVisibility((prev) => ({ ...prev, historical_chokepoints: true }));
      setCameraTargetLatLon([24.5, 81.0]);
      setCameraDistance(2.3);
      setFlyNonce((n) => n + 1);
    } else if (stop === 'ice_age') {
      setCameraTargetLatLon([5.0, 98.0]);
      setCameraDistance(2.6);
      setFlyNonce((n) => n + 1);
    }
  }, []);

  const syncUrlParams = useCallback((featureId: string | null, countryIso3: string | null) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (featureId) url.searchParams.set('feature', featureId);
    else url.searchParams.delete('feature');
    if (countryIso3) url.searchParams.set('country', countryIso3);
    else url.searchParams.delete('country');
    window.history.replaceState(null, '', url.pathname + url.search);
  }, []);

  const handleSelectNode = useCallback(
    (nodeId: string) => {
      const sub = getCausalSubgraph(nodeId, 2);
      const layer = nodeLayer(nodeId);
      if (layer) {
        setLens((current) => {
          if (current === 'all' || LENS_BY_KEY[current].layers.includes(layer)) {
            setLayerVisibility((prev) => (prev[layer] ? prev : { ...prev, [layer]: true }));
            return current;
          }
          const next = lensForLayer(layer);
          setLayerVisibility(visibilityForLens(next));
          return next;
        });
      }
      setChainWalk(null);
      setCameraDistance(null);
      setPlacePick(null);
      setSelectedNodeId(nodeId);
      setIlluminatedNodeIds(sub.nodeIds);
      setIlluminatedEdges(sub.edges);

      const target = getNodeTargetLatLon(nodeId);
      if (target) {
        setCameraTargetLatLon(target);
        setFlyNonce((n) => n + 1);
      }

      const anchor = HISTORICAL_ANCHOR_REGISTRY[nodeId];
      const feat = FEATURE_REGISTRY[nodeId];
      const linked = anchor?.linked_countries || feat?.linked_countries || [];
      const firstDossierIso = linked.find((c) => Boolean(COUNTRY_DOSSIER_REGISTRY[c])) || null;
      setSelectedCountryIso3(firstDossierIso);

      syncUrlParams(nodeId, firstDossierIso);
    },
    [syncUrlParams]
  );

  const handleSelectCountry = useCallback(
    (iso3: string) => {
      const code = iso3.toUpperCase();
      const dossier = COUNTRY_DOSSIER_REGISTRY[code];
      if (!dossier) return;
      setSelectedCountryIso3(code);
      setPlacePick(null);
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
      syncUrlParams(selectedNodeId, code);
    },
    [selectedNodeId, syncUrlParams]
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

  const handleClearSelection = useCallback(() => {
    setRiverFocusId(null);
    setConceptStack([]);
    setAtlasIso(null);
    setAtlasPins(null);
    setAtlasTrade(null);
    setChainWalk(null);
    setCameraDistance(null);
    setSelectedNodeId(null);
    setSelectedCountryIso3(null);
    setIlluminatedNodeIds([]);
    setIlluminatedEdges([]);
    syncUrlParams(null, null);
  }, [syncUrlParams]);

  const handleResetView = useCallback(() => {
    handleClearSelection();
    setPlacePick(null);
    setActiveOrographicBarrier(null);
    setActiveRiverKey(null);
    setLens(DEFAULT_LENS);
    setLayerVisibility(visibilityForLens(DEFAULT_LENS));
    setZExaggeration(6);
    setActiveMonth(7);
    setEnsoPhase('neutral');
    setIodPhase('neutral');
    setMeasureActive(false);
    setMeasurePoints([]);
    setCameraTargetLatLon([20, 78]);
    setFlyNonce((n) => n + 1);
  }, [handleClearSelection]);

  const handlePickPlace = useCallback(
    (lat: number, lon: number) => {
      if (chainWalk) return;
      if (todayOpen) {
        // The mystery place: a click is a guess, and reading the place would give it away
        setMysteryGuess([lat, lon]);
        return;
      }
      if (measureActive) {
        // Distance tool: two clicks make a line; a third starts a new one
        setMeasurePoints((pts) => (pts.length >= 2 ? [[lat, lon]] : [...pts, [lat, lon]]));
        return;
      }
      handleClearSelection();
      setPlacePick([lat, lon]);
    },
    [chainWalk, handleClearSelection, measureActive, todayOpen]
  );

  // Rivers: read one, fly to its whole course
  const handleSelectRiver = useCallback(
    (id: string) => {
      const r = rivers?.byId.get(id);
      if (!r) return;
      handleClearSelection();
      setRiverFocusId(id);
      setPlacePick(r.label);
      setMapLayers((prev) => (prev.rivers ? prev : { ...prev, rivers: true }));
      const midLat = (r.source[0] + r.mouth[0]) / 2;
      const midLon = (r.source[1] + r.mouth[1]) / 2;
      setCameraTargetLatLon([midLat, midLon]);
      setCameraDistance(r.km > 3000 ? 2.9 : r.km > 1500 ? 2.4 : r.km > 600 ? 1.95 : 1.65);
      setFlyNonce((n) => n + 1);
    },
    [rivers, handleClearSelection]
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
  const handleOpenConcept = useCallback((id: string) => {
    setConceptStack((st) => (st[st.length - 1] === id ? st : [...st.slice(-11), id]));
    // The camera glides to whatever you are reading about, so browsing the glossary is a tour
    const fly = getConcept(id)?.flyTo;
    if (fly) {
      setCameraTargetLatLon([fly[0], fly[1]]);
      setCameraDistance(fly[2] ?? 2.4);
      setFlyNonce((n) => n + 1);
    }
  }, []);
  const handleShowLayers = useCallback((layers: EarthSystemLayer[]) => {
    setLayerVisibility((prev) => {
      const next = { ...prev };
      for (const l of layers) next[l] = true;
      return next;
    });
  }, []);
  const handleFlyTo = useCallback((lat: number, lon: number, dist?: number) => {
    setCameraTargetLatLon([lat, lon]);
    setCameraDistance(dist ?? 2.2);
    setFlyNonce((n) => n + 1);
  }, []);


  // Country atlas: open, mark places, show trade
  const handleOpenAtlas = useCallback(
    (iso3: string) => {
      const d = COUNTRY_ATLAS_BY_ISO[iso3];
      if (!d) return;
      handleClearSelection();
      setPlacePick(null);
      setAtlasIso(iso3);
      const c = atlas?.countries.find((x) => x.iso3 === iso3);
      setCameraTargetLatLon(c ? c.label : [d.capital.lat, d.capital.lon]);
      setCameraDistance(iso3 === 'IND' || iso3 === 'IDN' ? 2.5 : 2.0);
      setFlyNonce((n) => n + 1);
    },
    [atlas, handleClearSelection]
  );

  // Universal search: every result lands somewhere the student can read
  const handleSearchPick = useCallback(
    (h: SearchHit) => {
      if (h.kind === 'river' && h.id) return handleSelectRiver(h.id);
      if (h.kind === 'dossier' && h.id) return handleOpenAtlas(h.id);
      if (h.kind === 'system' && h.id) return handleSelectNode(h.id);
      if (h.kind === 'phenomenon' && h.id) return setPhenomenonOpen(h.id);
      if (h.kind === 'concept' && h.id) {
        handleOpenConcept(h.id);
        if (h.id.startsWith('biome-')) {
          setBiomeFocus(Number(h.id.slice(6)));
          setMapLayers((prev) => (prev.biomes ? prev : { ...prev, biomes: true }));
        }
        return;
      }
      if (h.lat === undefined || h.lon === undefined) return;
      handleClearSelection();
      setPlacePick([h.lat, h.lon]);
      setCameraTargetLatLon([h.lat, h.lon]);
      setCameraDistance(h.kind === 'country' ? 2.4 : h.kind === 'sea' || h.kind === 'state' ? 2.0 : 1.7);
      setFlyNonce((n) => n + 1);
    },
    [handleSelectRiver, handleOpenAtlas, handleSelectNode, handleOpenConcept, handleClearSelection]
  );

  const handleShowPlaces = useCallback((key: string, places: AtlasPlace[]) => {
    setAtlasPins({ key, places });
    if (!places.length) return;
    const lat = places.reduce((s, p) => s + p.lat, 0) / places.length;
    const lon = places.reduce((s, p) => s + p.lon, 0) / places.length;
    const spread = Math.max(...places.map((p) => Math.hypot(p.lat - lat, p.lon - lon)));
    setCameraTargetLatLon([lat, lon]);
    setCameraDistance(spread > 12 ? 2.3 : spread > 4 ? 1.9 : 1.65);
    setFlyNonce((n) => n + 1);
  }, []);

  const handleAtlasTrade = useCallback(
    (kind: 'sells' | 'buys' | null) => {
      setAtlasTrade(kind);
      if (!kind || !atlasIso) return;
      // Pull back so the arcs to far-off partners fit
      const d = COUNTRY_ATLAS_BY_ISO[atlasIso];
      setCameraTargetLatLon([d.capital.lat, d.capital.lon]);
      setCameraDistance(3.6);
      setFlyNonce((n) => n + 1);
    },
    [atlasIso]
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

  const handleToggleMeasure = useCallback(() => {
    setMeasureActive((on) => {
      if (!on) setPlacePick(null);
      else setMeasurePoints([]);
      return !on;
    });
  }, []);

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
    url.searchParams.delete('colour');
    if (political && bloc) url.searchParams.set('bloc', bloc);
    else url.searchParams.delete('bloc');
    if (atlasIso) url.searchParams.set('atlas', atlasIso);
    else url.searchParams.delete('atlas');
    window.history.replaceState(null, '', url.pathname + url.search);
  }, [viewMode, mapProjection, mapStyle, bloc, atlasIso]);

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

    if (lookAt) setCameraTargetLatLon(lookAt);
    setCameraDistance(WALK_DISTANCES[clamped]);
    setFlyNonce((n) => n + 1);
    setChainWalk({ nodeId, step: clamped });
  }, []);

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

  const handleChangeLens = useCallback(
    (next: LensKey) => {
      setLens(next);
      setLayerVisibility(visibilityForLens(next));
      if (next !== 'rain') setActiveOrographicBarrier(null);
      if (next !== 'rivers') setActiveRiverKey(null);
      if (next !== 'biomes') setBiomeFocus(0);
      // Open each question on a view that already demonstrates it, unless something is selected
      if (!selectedNodeId && !selectedCountryIso3) {
        setCameraDistance(null);
        setCameraTargetLatLon(LENS_BY_KEY[next].focus);
        setFlyNonce((n) => n + 1);
      }
    },
    [selectedNodeId, selectedCountryIso3]
  );

  const handleToggleLayer = useCallback((layer: EarthSystemLayer) => {
    setLayerVisibility((prev) => ({
      ...prev,
      [layer]: !prev[layer],
    }));
  }, []);

  const handleTriggerOrographic = useCallback(
    (barrier: OrographicBarrierKey) => {
      setLayerVisibility((prev) => ({ ...prev, orographic: true }));
      setActiveOrographicBarrier(barrier);
      const featId = BARRIER_FEATURE_IDS[barrier];
      if (featId) {
        handleSelectNode(featId);
      }
    },
    [handleSelectNode]
  );

  const handleTriggerRiverTrace = useCallback(
    (riverKey: RiverTraceKey) => {
      setLayerVisibility((prev) => ({ ...prev, rivers_basins: true }));
      setActiveRiverKey(riverKey);
      const cfg = RIVER_TRACE_CONFIG[riverKey];
      if (cfg) {
        handleSelectNode(cfg.featureId);
      }
    },
    [handleSelectNode]
  );

  const handleGlbLoaded = useCallback((meshes: number) => {
    setMeshCount(meshes);
    setGlbLoaded(meshes > 0);
  }, []);

  const handleWebGLError = useCallback((msg: string) => {
    setWebGLError(msg);
  }, []);

  // Sail it yourself: the sea test uses the same relief grid as the globe
  const isSea = useCallback((lat: number, lon: number) => sampleElevNorm(lat, lon, geodata?.elev_grid) < 0, [geodata]);
  const handleSailFly = useCallback((lat: number, lon: number) => {
    setCameraTargetLatLon([lat, lon]);
    setFlyNonce((n) => n + 1);
  }, []);

  // Phase dial: turning an ocean's dial brings that ocean round to face you
  const handleDialEnso = useCallback((p: EnsoPhase) => {
    setEnsoPhase(p);
    setCameraTargetLatLon([0, -150]);
    setFlyNonce((n) => n + 1);
  }, []);
  const handleDialIod = useCallback((p: IodPhase) => {
    setIodPhase(p);
    setCameraTargetLatLon([-2, 80]);
    setFlyNonce((n) => n + 1);
  }, []);

  // A phenomenon's Show me: the real tool where one exists, otherwise its place and season
  const handlePhenomenonShowMe = useCallback(
    (p: PhenomenonRecord) => {
      const params = p.show_me_preset.tool_params;
      if (p.tool === 'sail_it_yourself') {
        setPhenomenonOpen(null);
        setSailVoyageId(typeof params.voyage_id === 'string' ? params.voyage_id : null);
        setSailOpen(true);
        return;
      }
      if (showMeKind(p) === 'tool') {
        setPhenomenonOpen(null);
        handleChangeLens('ocean');
        if (params.dial === 'iod') handleDialIod(typeof params.iod_phase === 'string' ? (params.iod_phase as IodPhase) : 'positive');
        else handleDialEnso(typeof params.enso_phase === 'string' ? (params.enso_phase as EnsoPhase) : 'el_nino');
        return;
      }
      applyScene(p.show_me_preset.scene);
    },
    [applyScene, handleChangeLens, handleDialEnso, handleDialIod]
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
      biomesOn,
      soilsOn: mapLayers.soils,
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
    riverFocusId,
    biomesOn,
    mapLayers.soils,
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
  const isPlaceVisible = !isWalking && !isLessonVisible && !isDossierVisible && !isAtlasVisible && Boolean(placePick);
  const activeConcept = useMemo(
    () => (conceptStack.length ? getConcept(conceptStack[conceptStack.length - 1], geodata?.tectonic_boundaries) : null),
    // plates gate the plate entries' names
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conceptStack, geodata, plates]
  );
  const isConceptVisible = !isWalking && Boolean(activeConcept);
  const isDrawerOpen = isLessonVisible || isDossierVisible || isPlaceVisible || isAtlasVisible || isConceptVisible;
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
  const searchIndex = useMemo(() => buildSearchIndex(atlas, rivers, Boolean(plates), phenomena), [atlas, rivers, plates, phenomena]);
  const riverNet = useMemo(() => riverRings(rivers), [rivers]);

  const countryName = useCallback(
    (iso3: string) => atlas?.countries.find((c) => c.iso3 === iso3)?.name ?? COUNTRY_ATLAS_BY_ISO[iso3]?.name ?? iso3,
    [atlas]
  );
  const atlasHighlight = useMemo<CountryHighlight>(() => {
    if (!atlasDossier) return { focusIso: null, partners: [], kind: null };
    return {
      focusIso: atlasDossier.iso3,
      partners: atlasTrade === 'sells' ? atlasDossier.sellsTo : atlasTrade === 'buys' ? atlasDossier.buysFrom : [],
      kind: atlasTrade,
    };
  }, [atlasDossier, atlasTrade]);
  const atlasArcs = useMemo<TradeArc[]>(() => {
    if (!atlasDossier || !atlasTrade || !atlas) return [];
    const list = atlasTrade === 'sells' ? atlasDossier.sellsTo : atlasDossier.buysFrom;
    const from: [number, number] = [atlasDossier.capital.lat, atlasDossier.capital.lon];
    return list.flatMap((iso) => {
      const c = atlas.countries.find((x) => x.iso3 === iso);
      return c ? [{ key: `${atlasTrade}-${iso}`, from, to: c.label, tone: atlasTrade }] : [];
    });
  }, [atlasDossier, atlasTrade, atlas]);

  // Map labels: geography always, plus the features of the visible layers, best first
  // "Why here?" pins: places whose climate breaks the simple rules, and crops tied to a climate
  const openConceptId = conceptStack[conceptStack.length - 1] ?? null;
  const storyPins = useMemo(() => {
    if (lens !== 'rain' && lens !== 'biomes' && lens !== 'all') return [];
    return storyConcepts().map((c) => ({
      id: c.id,
      title: c.pin,
      lat: c.flyTo![0],
      lon: c.flyTo![1],
      color: c.kind === 'crop' ? '#9bd36a' : '#f4a261',
      active: c.id === openConceptId,
    }));
  }, [lens, openConceptId]);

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
      ? BIOME_REGIONS.filter((r) => biomeFocus === 0 || r.biome === biomeFocus).map((r) => ({
          key: `biome-${r.name}`,
          text: r.name,
          lat: r.lat,
          lon: r.lon,
          kind: 'feature',
          conceptId: `biome-${r.biome}`,
          swatch: BIOME_BY_NUM[r.biome]?.colour,
          state: biomeFocus ? 'lit' : 'normal',
          priority: biomeFocus ? 870 : 58,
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
    return [...sailPins, ...pins, ...evidencePins, ...oscPins, ...riverEnds, ...BASE_LABELS, ...reference, ...riverLabels, ...stories, ...biomeLabels, ...features].sort((a, b) => b.priority - a.priority);
  }, [layerVisibility, selectedNodeId, illuminatedSet, atlas, mapLayers, atlasPins, rivers, riverFocusId, riverFocus, isPlaceVisible, storyPins, biomesOn, biomeFocus, activeHistoricalEvidence, ensoPhase, iodPhase, sailMission]);

  // Reading a biome (from a label, the place reader or search) lights it on the map
  useEffect(() => {
    if (!biomesOn || !openConceptId?.startsWith('biome-')) return;
    const n = Number(openConceptId.slice(6));
    if (BIOME_BY_NUM[n]) setBiomeFocus(n);
  }, [openConceptId, biomesOn]);

  const webGLFallbackUI = (
    <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-[#050b1a] text-[#f4ecd8] overflow-y-auto">
      <div className="max-w-xl w-full rounded-xl bg-[#071630] border border-[rgba(224,208,171,0.22)] p-6 space-y-4 shadow-2xl">
        <div className="flex items-center gap-2 text-[#e0d0ab]">
          <AlertTriangle className="w-5 h-5 text-[#f59e0b]" />
          <h2 className="font-sans text-base font-bold">
            WebGL 3D Context Unavailable — Curriculum & Dossier Mode Active
          </h2>
        </div>
        <p className="font-serif text-xs text-[#b5c1d1] leading-relaxed">
          {webGLError ||
            'Your browser environment could not initialize hardware WebGL rendering. All 7 Earth-Systems manifests, Orographic Cross-Sections, and 10 Sovereign Country Causal Dossiers remain fully interactive below.'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setIsCurriculumOpen(true)}
            className="px-3 py-2 rounded bg-[#e0d0ab] text-[#050b1a] font-sans text-xs font-bold cursor-pointer flex items-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Open Phase 0–4 Curriculum
          </button>
          <button
            type="button"
            onClick={() => handleSelectCountry('IND')}
            className="px-3 py-2 rounded bg-[#0a2148] text-[#e0d0ab] border border-[rgba(224,208,171,0.25)] font-sans text-xs cursor-pointer"
          >
            Inspect India Causal Dossier
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={`relative w-full h-[calc(100dvh-108px)] ${
        navOrientation === 'horizontal' ? 'md:h-[calc(100dvh-96px)]' : 'md:h-screen'
      } overflow-hidden bg-[#050b1a]`}
    >
      {/* Full-Bleed 3D WebGL Globe */}
      <EarthGlobeCanvas
        geodata={geodata}
        layerVisibility={layerVisibility}
        morphInfluence={morphInfluence}
        activeMonth={activeMonth}
        ensoPhase={ensoPhase}
        iodPhase={iodPhase}
        activeOrographicBarrier={activeOrographicBarrier}
        activeRiverKey={activeRiverKey}
        selectedNodeId={selectedNodeId}
        illuminatedIds={illuminatedSet}
        cameraTargetLatLon={cameraTargetLatLon}
        cameraDistance={cameraDistance}
        flyNonce={flyNonce}
        onSelectNode={handleSelectNode}
        onSelectOrographic={handleTriggerOrographic}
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
        lessonLine={activeLessonId ? lessonLine : todayOpen ? mysteryPin : null}
        deepTimeMa={timeStop === 'deep_time' ? deepTimeMa : null}
        pickEveryClick={todayOpen || lessonPromptKind === 'draw-line' || lessonPromptKind === 'drop-pin'}
        mapStyle={mapStyle}
        colourBy={colourBy}
        bloc={bloc}
        highlight={atlasHighlight}
        arcs={atlasArcs}
        onSelectRiver={handleSelectRiver}
        riverNet={riverNet}
        riverFocus={isPlaceVisible ? riverFocus : null}
        biomesOn={biomesOn}
        soilsOn={mapLayers.soils}
        biomeFocus={biomeFocus}
        storyPins={storyPins}
        onOpenConcept={handleOpenConcept}
        seaLevelM={seaLevelM}
        historicalEvidence={activeHistoricalEvidence}
      />

      {/* Top bar: what this is, and the three ways out of the current view */}
      <div className="pointer-events-none absolute top-0 inset-x-0 z-30 flex items-start justify-between gap-3 p-3 md:p-4">
        <div className="min-w-0 [text-shadow:0_0_8px_#050b1a]">
          <h1 className="max-md:sr-only font-sans text-[15px] md:text-[16px] font-semibold text-[#f4ecd8] leading-tight whitespace-nowrap">
            Earth-Systems Globe
          </h1>
          <p className={`hidden font-serif text-[14px] italic text-[#b5c1d1] mt-0.5 ${isDrawerOpen ? '' : 'lg:block'}`}>
            {measureActive
              ? 'Click two places to measure the route between them.'
              : viewMode === 'map'
              ? 'Drag to pan, scroll to zoom, click anywhere to read that place.'
              : 'Drag to turn, scroll to zoom, click anywhere to read that place.'}
          </p>
        </div>
        <div
          className={`pointer-events-auto flex items-center gap-1.5 shrink-0 ${
            isDrawerOpen ? 'md:mr-[420px]' : ''
          }`}
        >
          <div
            role="group"
            aria-label="View"
            data-testid="view-mode-toggle"
            className="h-9 max-md:h-10 p-0.5 rounded-[7px] bg-[#071630] border border-[rgba(224,208,171,0.2)] inline-flex items-center"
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
                  onClick={() => setViewMode(key)}
                  className={`h-full px-2.5 rounded-[5px] text-[13px] inline-flex items-center gap-1.5 cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab] ${
                    on ? 'bg-[#e0d0ab] text-[#050b1a] font-semibold' : 'text-[#b5c1d1] hover:text-[#f4ecd8]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="max-sm:hidden">{label}</span>
                </button>
              );
            })}
          </div>
          <GlobeSearch index={searchIndex} onPick={handleSearchPick} />
          <MapLayersMenu value={mapLayers} onChange={handleChangeMapLayer} systems={layerVisibility} onToggleSystem={handleToggleLayer} />
          <button
            type="button"
            data-testid="open-today-btn"
            aria-pressed={todayOpen}
            onClick={() => {
              setMysteryGuess(null);
              setTodayOpen((o) => !o);
            }}
            className={`h-9 max-md:h-10 px-3 rounded-[7px] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab] ${
              todayOpen ? 'bg-[#e0d0ab] text-[#050b1a]' : 'bg-[#071630] border border-[rgba(224,208,171,0.3)] text-[#e0d0ab] hover:bg-[#0a2148]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="max-sm:hidden">Where on Earth?</span>
          </button>
          <button
            type="button"
            data-testid="open-lesson-btn"
            onClick={() => (activeLessonId ? setActiveLessonId(null) : handleOpenLesson('lesson_farakka'))}
            className={`h-9 max-md:h-10 px-3 rounded-[7px] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab] ${
              activeLessonId
                ? 'bg-[#0194a8] text-[#050b1a]'
                : 'bg-[#071630] border border-[#5fc4d4]/45 text-[#7fd6e4] hover:bg-[#0a2148]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            Lessons
          </button>
          <div className="relative">
          <button
            type="button"
            data-testid="time-ladder-toggle-btn"
            aria-expanded={showTimeLadder}
            onClick={() => setShowTimeLadder((v) => !v)}
            className={`h-9 max-md:h-10 px-2.5 rounded-[7px] text-[13px] inline-flex items-center gap-1.5 border cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab] ${
              showTimeLadder || timeStop !== 'this_month'
                ? 'bg-[#0a2148] border-[#e0d0ab]/60 text-[#e0d0ab]'
                : 'bg-[#071630] border-[rgba(224,208,171,0.2)] text-[#b5c1d1] hover:text-[#f4ecd8]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="max-sm:hidden">
              {timeStop === 'this_month' ? 'Time' : TIME_LADDER_STOPS.find((s) => s.key === timeStop)?.short ?? 'Time'}
            </span>
          </button>
          {showTimeLadder && (
            <div
              data-testid="time-ladder-bar"
              className="absolute z-40 top-full right-0 mt-2 w-[min(360px,92vw)] p-3 rounded-[10px] bg-[#071630]/97 backdrop-blur-sm border border-[rgba(224,208,171,0.24)] shadow-xl text-left space-y-2.5 motion-safe:animate-[tark-fade-in_160ms_ease-out]"
            >
              <p className="font-sans text-[13px] text-[#b5c1d1]">When are you looking at the Earth?</p>
              <div className="flex flex-wrap gap-1.5">
                {TIME_LADDER_STOPS.map((st) => {
                  const on = timeStop === st.key;
                  return (
                    <button
                      key={st.key}
                      type="button"
                      data-testid={`time-stop-${st.key}`}
                      aria-pressed={on}
                      onClick={() => handleSelectTimeStop(st.key)}
                      className={`h-8 px-2.5 rounded-[7px] font-sans text-[13px] border cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab] ${
                        on
                          ? 'bg-[#e0d0ab] text-[#050b1a] border-[#e0d0ab] font-semibold'
                          : 'border-[rgba(224,208,171,0.18)] text-[#b5c1d1] hover:text-[#f4ecd8]'
                      }`}
                    >
                      {st.short}
                    </button>
                  );
                })}
              </div>
              <p className="font-serif text-[14px] leading-snug text-[#dfe6ef]">
                {TIME_LADDER_STOPS.find((s) => s.key === timeStop)?.caption}
              </p>
              {timeStop === 'ice_age' && (
                <label className="block font-sans text-[13px] text-[#7fd6e4]">
                  Sea level {seaLevelM} m <span className="text-[#8fa0b8]">(about −120 m at the last glacial maximum)</span>
                  <input
                    type="range"
                    min={-120}
                    max={0}
                    step={5}
                    value={seaLevelM}
                    data-testid="sea-level-slider"
                    onChange={(e) => setSeaLevelM(Number(e.target.value))}
                    className="mt-1 w-full accent-[#5fc4d4] cursor-pointer"
                  />
                </label>
              )}
              {timeStop === 'deep_time' && (
                <div data-testid="deep-time-controls" className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {DEEP_TIME_STOPS.map((d) => (
                      <button
                        key={d.ma}
                        type="button"
                        data-testid={`deep-time-${d.ma}`}
                        aria-pressed={deepTimeMa === d.ma}
                        onClick={() => {
                          setDeepTimeMa(d.ma);
                          setCameraTargetLatLon(d.india_lat_lon_approx);
                          setFlyNonce((n) => n + 1);
                        }}
                        className={`h-7 px-2 rounded-[6px] font-sans text-[13px] border cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab] ${
                          deepTimeMa === d.ma ? 'bg-[#fbbf24] text-[#050b1a] border-[#fbbf24] font-semibold' : 'border-white/15 text-[#b5c1d1]'
                        }`}
                      >
                        {d.ma === 0 ? 'Now' : `${d.ma} Ma`}
                      </button>
                    ))}
                  </div>
                  {(() => {
                    const d = DEEP_TIME_STOPS.find((x) => x.ma === deepTimeMa);
                    return d ? (
                      <p className="font-sans text-[13px] leading-snug text-[#dfe6ef]">
                        <span className="font-semibold text-[#fbbf24]">{d.label.replace(/^\d+ Ma · /, '')}.</span> {d.plate_notes} The glow marks where Nagpur, in central India, sat then.
                      </p>
                    ) : null;
                  })()}
                </div>
              )}
              {timeStop === 'modern' && (
                <React.Suspense fallback={null}>
                  <ModernSeriesChart year={historicalYear >= 1950 ? historicalYear : undefined} onPickYear={setHistoricalYear} />
                </React.Suspense>
              )}
              {timeStop === 'history' && (
                <div className="flex flex-wrap gap-1.5">
                  {HISTORY_YEAR_STOPS.map((hy) => (
                    <button
                      key={hy.year}
                      type="button"
                      data-testid={`history-year-${hy.year}`}
                      aria-pressed={historicalYear === hy.year}
                      onClick={() => setHistoricalYear(hy.year)}
                      className={`h-7 px-2 rounded-[6px] font-sans text-[13px] border cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab] ${
                        historicalYear === hy.year
                          ? 'bg-[#5fc4d4] text-[#050b1a] border-[#5fc4d4] font-semibold'
                          : 'border-white/15 text-[#b5c1d1]'
                      }`}
                    >
                      {hy.label}
                    </button>
                  ))}
                </div>
              )}
              {activeHistoricalEvidence && (
                <p className="font-sans text-[13px] leading-snug text-[#e0d0ab]/90 border-t border-white/10 pt-2">
                  {activeHistoricalEvidence.era_label}: {activeHistoricalEvidence.boundary_disclaimer}
                </p>
              )}
            </div>
          )}
          </div>
          <button
            type="button"
            onClick={() => setIsCurriculumOpen(true)}
            className="h-9 max-md:h-10 px-3 rounded-[7px] bg-[#e0d0ab] hover:bg-[#f4ecd8] text-[#050b1a] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            Curriculum
          </button>
          <CountryMenu onOpenAtlas={handleOpenAtlas} onOpenSystems={handleSelectCountry} />
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset view"
            title="Reset view"
            className="h-9 w-9 max-md:h-10 max-md:w-10 rounded-[7px] bg-[#071630] hover:bg-[#0a2148] border border-[rgba(224,208,171,0.2)] text-[#b5c1d1] hover:text-[#f4ecd8] inline-flex items-center justify-center cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Map tools: projections, day and night, distance (an open measurement also shows on the globe) */}
      {(measureActive || (viewMode === 'map' && !isDrawerOpen)) && !isWalking && (
        <div
          className={`pointer-events-auto absolute z-20 max-md:left-3 max-md:right-3 max-md:top-[104px] max-md:flex max-md:justify-center md:top-[64px] ${
            isDrawerOpen ? 'md:right-[432px]' : 'md:right-4'
          } max-md:[&>div]:max-h-[42vh] max-md:[&>div]:overflow-y-auto`}
        >
          <MapToolsPanel
            mode={viewMode}
            projection={mapProjection}
            onChangeProjection={setMapProjection}
            activeMonth={activeMonth}
            dayNight={dayNight}
            onChangeDayNight={setDayNight}
            measureActive={measureActive}
            measurePoints={measurePoints}
            onToggleMeasure={handleToggleMeasure}
            onClearMeasure={() => setMeasurePoints([])}
            mapStyle={mapStyle}
            onChangeMapStyle={setMapStyle}
            bloc={bloc}
            onChangeBloc={setBloc}
            onNow={() => {
              const d = new Date();
              setActiveMonth(d.getUTCMonth() + 1);
              setDayNight({ on: true, hourUtc: Math.round((d.getUTCHours() + d.getUTCMinutes() / 60) * 4) / 4 });
            }}
          />
        </div>
      )}

      {/* Top centre: what the highlighting means right now, then any cross-section */}
      <div
        className={`pointer-events-none absolute z-20 top-[60px] md:top-[72px] left-3 right-3 flex flex-col items-center gap-2 ${
          // With a drawer open, keep the banner clear of the lens column on the left as well
          isDrawerOpen ? 'md:right-[428px] md:left-[340px]' : 'md:right-3 md:left-3'
        }`}
      >
        <div
          data-testid="causal-illumination-banner"
          role="status"
          className="pointer-events-auto max-w-full inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-3.5 py-1.5 rounded-full bg-[rgba(7,22,48,0.92)] border border-[rgba(224,208,171,0.16)] text-[13px]"
        >
          {illuminatedNodeIds.length > 0 ? (
            <>
              <span className="inline-flex items-center gap-2 text-[#f4ecd8]">
                <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#e0d0ab]" />
                {selectedNodeId ? (
                  <span>
                    Lit: everything that connects to{' '}
                    <span className="font-semibold">{nodeName(selectedNodeId)}</span>
                  </span>
                ) : selectedCountry ? (
                  <span>
                    Lit: the systems that shape <span className="font-semibold">{selectedCountry.name}</span>
                  </span>
                ) : (
                  <span>Lit: a connected chain</span>
                )}
                <span className="max-md:hidden text-[#8fa0b8]">· {illuminatedNodeIds.length} linked, the rest dimmed</span>
              </span>
              <button
                type="button"
                onClick={handleClearSelection}
                className="h-7 px-2 rounded-[6px] text-[#e0d0ab] hover:bg-[rgba(224,208,171,0.08)] text-[13px] inline-flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e0d0ab]"
              >
                <X className="w-3 h-3" aria-hidden="true" />
                Clear
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-2 text-[#b5c1d1]">
              <MousePointerClick className="w-4 h-4 text-[#5fc4d4]" aria-hidden="true" />
              {glbLoaded ? (
                <>
                  <span className="max-md:hidden">Click a label for its story, or anywhere on the map to read that place</span>
                  <span className="md:hidden">Tap a label, or any spot to read it</span>
                </>
              ) : (
                'Loading the globe…'
              )}
            </span>
          )}
        </div>
        {mapLayers.soils && (
          <SoilLegend onOpenConcept={handleOpenConcept} onClose={() => setMapLayers((prev) => ({ ...prev, soils: false }))} />
        )}

        {activeOrographicBarrier && (
          <div className="pointer-events-auto w-full max-w-[680px]">
            <OrographicCrossSection
              activeBarrier={activeOrographicBarrier}
              profiles={geodata?.orographic_profiles}
              feature={FEATURE_REGISTRY[BARRIER_FEATURE_IDS[activeOrographicBarrier]]}
              onSelectBarrier={handleTriggerOrographic}
              onClose={() => setActiveOrographicBarrier(null)}
              onOpenConcept={handleOpenConcept}
            />
          </div>
        )}
      </div>

      {/* Bottom centre: the guided walk, or the question deck */}
      <div
        className={`pointer-events-none absolute z-20 bottom-0 left-0 right-0 md:top-[84px] md:bottom-4 md:left-4 ${
          isDrawerOpen ? 'md:right-[432px] max-md:hidden' : 'md:right-4'
        } flex justify-center items-end`}
      >
        <div className={`w-full max-md:px-2 max-md:pb-2 ${isWalking ? 'md:max-w-[680px]' : ''}`}>
          {isWalking && chainWalk && walkSubject ? (
            <div className="pointer-events-auto">
              <ChainWalkOverlay
                title={walkSubject.title}
                chain={walkSubject.chain}
                step={chainWalk.step}
                onStep={(step) => applyWalkStep(chainWalk.nodeId, step)}
                onExit={handleExitWalk}
              />
            </div>
          ) : sailOpen ? (
            <div className="relative md:static w-full">
              <SailPanel
                isSea={isSea}
                onFly={handleSailFly}
                onClose={() => {
                  setSailOpen(false);
                  setSailVoyageId(null);
                }}
                onOpenConcept={handleOpenConcept}
                initialVoyageId={sailVoyageId}
              />
            </div>
          ) : todayOpen ? (
            <div className="relative md:static w-full">
              <React.Suspense fallback={null}>
              <TodayPanel
                guess={mysteryGuess}
                onFly={handleSailFly}
                onOpenLesson={(id) => {
                  setTodayOpen(false);
                  handleOpenLesson(id);
                }}
                onClose={() => {
                  setTodayOpen(false);
                  setMysteryGuess(null);
                }}
              />
              </React.Suspense>
            </div>
          ) : phenomenonOpen !== null ? (
            <div className="relative md:static w-full">
              <React.Suspense fallback={null}>
              <PhenomenaPanel
                key={phenomenonOpen}
                initialId={phenomenonOpen || null}
                onShowMe={handlePhenomenonShowMe}
                onOpenLesson={(id) => {
                  setPhenomenonOpen(null);
                  handleOpenLesson(id);
                }}
                onOpenConcept={handleOpenConcept}
                onClose={() => setPhenomenonOpen(null)}
              />
              </React.Suspense>
            </div>
          ) : (
            <GlobeLensDeck
              lens={lens}
              onChangeLens={handleChangeLens}
              layerVisibility={layerVisibility}
              onToggleLayer={handleToggleLayer}
              zExaggeration={zExaggeration}
              onChangeZExaggeration={setZExaggeration}
              activeMonth={activeMonth}
              onChangeMonth={setActiveMonth}
              ensoPhase={ensoPhase}
              onChangeEnsoPhase={handleDialEnso}
              iodPhase={iodPhase}
              onChangeIodPhase={handleDialIod}
              onOpenSail={() => setSailOpen(true)}
              onOpenPhenomena={() => setPhenomenonOpen('')}
              activeOrographicBarrier={activeOrographicBarrier}
              onTriggerOrographic={handleTriggerOrographic}
              activeRiverKey={activeRiverKey}
              onTriggerRiverTrace={handleTriggerRiverTrace}
              selectedNodeId={selectedNodeId}
              onSelectAnchor={handleSelectNode}
              onStartWalk={handleStartWalk}
              volcanoCount={geodata?.volcanoes?.length ?? 0}
              biomeFocus={biomeFocus}
              onBiomeFocus={setBiomeFocus}
              onOpenConcept={handleOpenConcept}
              foldNonce={lensFoldNonce}
            />
          )}
        </div>
      </div>

      {/* Right causal dossier: desktop drawer / mobile bottom sheet */}
      {isDossierVisible && (
        <div className="pointer-events-auto absolute z-30 left-0 right-0 bottom-0 h-[58%] md:h-auto md:left-auto md:top-4 md:right-4 md:bottom-4 md:w-[404px] flex flex-col">
          <CausalDossierPanel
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
        </div>
      )}

      {/* Place reader: whatever point the student tapped */}
      {isPlaceVisible && (
        <div className="pointer-events-auto absolute z-30 left-0 right-0 bottom-0 h-[58%] md:h-auto md:left-auto md:top-4 md:right-4 md:bottom-4 md:w-[404px] flex flex-col">
          <PlaceReaderPanel
            report={placeReport}
            loading={!atlas}
            onClose={() => setPlacePick(null)}
            onSelectNode={handleSelectNode}
            onSelectCountry={handleSelectCountry}
            onOpenAtlas={handleOpenAtlas}
            extras={placeExtras}
            onOpenConcept={handleOpenConcept}
            onSelectRiver={handleSelectRiver}
            onSelectRiverName={handleSelectRiverName}
            onOpenLesson={handleOpenLesson}
            soilsOn={mapLayers.soils}
            onShowSoils={() => setMapLayers((prev) => ({ ...prev, soils: true }))}
          />
        </div>
      )}

      {/* Cross-subject lesson drawer: every lesson in the library */}
      {isLessonVisible && activeLesson && (
        <div className="pointer-events-auto absolute z-35 left-0 right-0 bottom-0 h-[62%] md:h-auto md:left-auto md:top-4 md:right-4 md:bottom-4 md:w-[404px] flex flex-col">
          <LessonReasoningDrawer
            lesson={activeLesson}
            sceneIndex={lessonSceneIdx}
            onSelectLesson={(id) => {
              setActiveLessonId(id);
              setLessonSceneIdx(0);
              setBrokenNodeIds([]);
              syncSceneToGlobe(id, 0);
            }}
            onSelectScene={(idx) => {
              setLessonSceneIdx(idx);
              syncSceneToGlobe(activeLesson.id, idx);
            }}
            onClose={() => {
              setActiveLessonId(null);
              setBrokenNodeIds([]);
              // The lesson's scene highlight leaves with it
              setIlluminatedNodeIds([]);
            }}
            brokenNodeIds={brokenNodeIds}
            onToggleBreakNode={(nid) =>
              setBrokenNodeIds((prev) => (prev.includes(nid) ? prev.filter((x) => x !== nid) : [...prev, nid]))
            }
            onResetBreaks={() => setBrokenNodeIds([])}
            lastPickedCoords={placePick}
            onLessonLine={setLessonLine}
            onFlyTo={handleSailFly}
            masteryLedger={masteryLedger}
            onRecordProgress={(update) => setMasteryLedger((prev) => recordMasteryResult(prev, update))}
            onOpenConcept={handleOpenConcept}
          />
        </div>
      )}

      {/* Glossary: opens over whatever drawer is showing, browsable like an encyclopaedia */}
      {isConceptVisible && activeConcept && (
        <div className="pointer-events-auto absolute z-40 left-0 right-0 bottom-0 h-[58%] md:h-auto md:left-auto md:top-4 md:right-4 md:bottom-4 md:w-[404px] flex flex-col">
          <ConceptPanel
            key={activeConcept.id}
            concept={activeConcept}
            canGoBack={conceptStack.length > 1}
            onBack={() => setConceptStack((st) => st.slice(0, -1))}
            onClose={() => setConceptStack([])}
            onOpen={handleOpenConcept}
            onShowLayers={handleShowLayers}
            onShowBloc={(key) => {
              // Light the grouping's members on the political map, the same view as Map tools → Groupings
              setViewMode('map');
              setMapStyle('political');
              setBloc(key);
            }}
            onFly={handleFlyTo}
            onSelectNode={(id) => {
              setConceptStack([]);
              handleSelectNode(id);
            }}
          />
        </div>
      )}

      {/* Country atlas: India + ASEAN, grows / mines / trade, live on the map */}
      {isAtlasVisible && atlasDossier && (
        <div className="pointer-events-auto absolute z-30 left-0 right-0 bottom-0 h-[58%] md:h-auto md:left-auto md:top-4 md:right-4 md:bottom-4 md:w-[404px] flex flex-col">
          <CountryAtlasPanel
            key={atlasDossier.iso3}
            dossier={atlasDossier}
            nameOf={countryName}
            activePinKey={atlasPins?.key ?? null}
            onShowPlaces={handleShowPlaces}
            onClearPlaces={() => setAtlasPins(null)}
            trade={atlasTrade}
            onTrade={handleAtlasTrade}
            onOpenSystems={COUNTRY_DOSSIER_REGISTRY[atlasDossier.iso3] ? () => handleSelectCountry(atlasDossier.iso3) : undefined}
            onClose={() => {
              setAtlasIso(null);
              setAtlasPins(null);
              setAtlasTrade(null);
            }}
          />
        </div>
      )}

      {/* Curriculum & Manifest Explorer Modal */}
      <CurriculumBrowserModal
        isOpen={isCurriculumOpen}
        onClose={() => setIsCurriculumOpen(false)}
        onSelectNode={handleSelectNode}
        onSelectCountry={handleSelectCountry}
      />
    </div>
  );
}
