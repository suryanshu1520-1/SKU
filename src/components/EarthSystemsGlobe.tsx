import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, AlertTriangle, X, Globe2, RotateCcw, MousePointerClick } from 'lucide-react';
import type {
  CausalEdge,
  EarthSystemLayer,
  TarkGlobeDebugState,
} from '../types/earthSystems';
import {
  COUNTRY_DOSSIER_REGISTRY,
  FEATURE_REGISTRY,
  HISTORICAL_ANCHOR_REGISTRY,
  getCausalSubgraph,
} from '../data/earth-systems';
import EarthGlobeCanvas from './globe/EarthGlobeCanvas';
import GlobeLensDeck, {
  RIVER_TRACE_CONFIG,
  type EnsoPhase,
  type RiverTraceKey,
} from './globe/GlobeControlDock';
import OrographicCrossSection, {
  BARRIER_FEATURE_IDS,
  type OrographicBarrierKey,
} from './globe/OrographicCrossSection';
import CausalDossierPanel from './globe/CausalDossierPanel';
import PlaceReaderPanel from './globe/PlaceReaderPanel';
import MapLayersMenu from './globe/MapLayersMenu';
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
import { getMorphInfluence, type GlobeGeodata } from './globe/geoMath';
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

  // Reference map: borders, names, cities, and the place a student has tapped
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [mapLayers, setMapLayers] = useState<Record<MapLayerKey, boolean>>(() => readMapLayers());
  const [placePick, setPlacePick] = useState<[number, number] | null>(null);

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
    setCameraTargetLatLon([20, 78]);
    setFlyNonce((n) => n + 1);
  }, [handleClearSelection]);

  const handlePickPlace = useCallback(
    (lat: number, lon: number) => {
      if (chainWalk) return;
      handleClearSelection();
      setPlacePick([lat, lon]);
    },
    [chainWalk, handleClearSelection]
  );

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
    };
    window.__TARK_GLOBE_DEBUG__ = debugState;
  }, [
    glbLoaded,
    webGLError,
    meshCount,
    morphInfluence,
    activeMonth,
    ensoPhase,
    illuminatedNodeIds,
    cameraTargetLatLon,
    layerVisibility,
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
  const isDossierVisible = !isWalking && Boolean(selectedFeature || selectedAnchor || selectedCountry);
  const isPlaceVisible = !isWalking && !isDossierVisible && Boolean(placePick);
  const isDrawerOpen = isDossierVisible || isPlaceVisible;

  // Map labels: geography always, plus the features of the visible layers, best first
  const globeLabels = useMemo(() => {
    const visible = new Set(
      (Object.keys(layerVisibility) as EarthSystemLayer[]).filter((k) => layerVisibility[k])
    );
    const features = buildFeatureLabels(visible, selectedNodeId, illuminatedSet);
    const reference = buildAtlasLabels(atlas, mapLayers);
    return [...BASE_LABELS, ...reference, ...features].sort((a, b) => b.priority - a.priority);
  }, [layerVisibility, selectedNodeId, illuminatedSet, atlas, mapLayers]);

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
        placePin={isPlaceVisible ? placePick : null}
        onPickPlace={handlePickPlace}
      />

      {/* Top bar: what this is, and the three ways out of the current view */}
      <div className="pointer-events-none absolute top-0 inset-x-0 z-30 flex items-start justify-between gap-3 p-3 md:p-4">
        <div className="min-w-0 [text-shadow:0_0_8px_#050b1a]">
          <h1 className="max-md:sr-only font-sans text-[15px] md:text-[16px] font-semibold text-[#f4ecd8] leading-tight whitespace-nowrap">
            Earth-Systems Globe
          </h1>
          <p className={`hidden font-serif text-[14px] italic text-[#b5c1d1] mt-0.5 ${isDrawerOpen ? 'xl:block' : 'lg:block'}`}>
            Drag to turn, scroll to zoom, click anywhere to read that place.
          </p>
        </div>
        <div
          className={`pointer-events-auto flex items-center gap-1.5 shrink-0 ${
            isDrawerOpen ? 'md:mr-[420px]' : ''
          }`}
        >
          <MapLayersMenu value={mapLayers} onChange={handleChangeMapLayer} />
          <button
            type="button"
            onClick={() => setIsCurriculumOpen(true)}
            className="h-9 max-md:h-10 px-3 rounded-[7px] bg-[#e0d0ab] hover:bg-[#f4ecd8] text-[#050b1a] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            Curriculum
          </button>
          <button
            type="button"
            onClick={() => handleSelectCountry('IND')}
            aria-label="Country dossiers"
            className="h-9 max-md:h-10 px-3 max-md:px-2.5 rounded-[7px] bg-[#071630] hover:bg-[#0a2148] border border-[rgba(224,208,171,0.2)] text-[#e0d0ab] text-[13px] inline-flex items-center gap-1.5 cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]"
          >
            <Globe2 className="w-3.5 h-3.5 text-[#5fc4d4]" aria-hidden="true" />
            <span className="max-md:hidden">Countries</span>
          </button>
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

      {/* Top centre: what the highlighting means right now, then any cross-section */}
      <div
        className={`pointer-events-none absolute z-20 top-[60px] md:top-[72px] left-3 right-3 flex flex-col items-center gap-2 ${
          isDrawerOpen ? 'md:right-[428px]' : 'md:right-3'
        } md:left-3`}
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

        {activeOrographicBarrier && (
          <div className="pointer-events-auto w-full max-w-[680px]">
            <OrographicCrossSection
              activeBarrier={activeOrographicBarrier}
              profiles={geodata?.orographic_profiles}
              feature={FEATURE_REGISTRY[BARRIER_FEATURE_IDS[activeOrographicBarrier]]}
              onSelectBarrier={handleTriggerOrographic}
              onClose={() => setActiveOrographicBarrier(null)}
            />
          </div>
        )}
      </div>

      {/* Bottom centre: the guided walk, or the question deck */}
      <div
        className={`pointer-events-none absolute z-20 bottom-0 left-0 right-0 md:bottom-4 md:left-4 ${
          isDrawerOpen ? 'md:right-[432px] max-md:hidden' : 'md:right-4'
        } flex justify-center`}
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
              onChangeEnsoPhase={setEnsoPhase}
              activeOrographicBarrier={activeOrographicBarrier}
              onTriggerOrographic={handleTriggerOrographic}
              activeRiverKey={activeRiverKey}
              onTriggerRiverTrace={handleTriggerRiverTrace}
              selectedNodeId={selectedNodeId}
              onSelectAnchor={handleSelectNode}
              onStartWalk={handleStartWalk}
              volcanoCount={geodata?.volcanoes?.length ?? 0}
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
