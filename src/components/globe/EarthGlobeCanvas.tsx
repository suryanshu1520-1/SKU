import DeepTimeLayer from './DeepTimeLayer';
import DistrictOutline from './DistrictOutline';
import SailLayer from './SailLayer';
import OscillationLayer from './OscillationLayer';
import type { IodPhase } from '../../data/earth-systems/oscillations';
import React, {
  Component,
  Suspense,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Line, OrbitControls, useGLTF } from '@react-three/drei';
import type { DomEvent, RootState } from '@react-three/fiber';
import * as THREE from 'three';
import type { Line2, OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type {
  EarthSystemLayer,
  HistoricalAnchor,
  HistoricalEvidenceLayer,
  SpatialFeature,
} from '../../types/earthSystems';
import { LGM_LAND_BRIDGES } from './reasoningEngine';
import { generateMonthlyClimatologyField } from './windField';
import {
  FEATURE_REGISTRY,
  HISTORICAL_ANCHOR_REGISTRY,
  getRiverTributaries,
} from '../../data/earth-systems';
import {
  LAYER_OFFSETS,
  generateCoupledCurvePoints,
  generateWindFieldSamples,
  getCoupledRadius,
  getItczLatitude,
  getTerrainDelta,
  getMonsoonPhase,
  latLonToVector3,
  vector3ToLatLon,
  type ElevGrid,
  type GlobeGeodata,
} from './geoMath';
import type { EnsoPhase, RiverTraceKey } from './globeView';
import { RIVER_TRACE_CONFIG } from './globeView';
import type { OrographicBarrierKey } from './OrographicCrossSection';
import { BARRIER_FEATURE_IDS } from './OrographicCrossSection';
import type { GlobeLabel } from './globeLenses';
import type { Atlas, MapLayerKey } from './globeAtlas';
import {
  flatState,
  flatUniforms,
  getFlat,
  latFromProjY,
  mapHalfHeight,
  morphLatLon,
  patchSceneForFlat,
  planePointFor,
  planeToLatLon,
  projectionWeights,
  projY,
  rayToLatLonFlat,
  realSunDirection,
  setFlatCenter,
  type MapProjection,
} from './globeFlat';
import { greatCirclePoints, rhumbPoints, type LatLon } from './globeMeasure';
import {
  buildPoliticalData,
  paintPolitical,
  type MapStyle,
  type PoliticalColourBy,
  type PoliticalData,
} from './globePolitical';
import { SatelliteTiles } from './globeTiles';
import { DetailPatchLoader,
  Atmosphere,
  CloudLayer,
  PlacePin,
  ReferenceLines,
  applyPlanetShading,
  planetUniforms,
  useSurfaceMask,
} from './globeSurface';
import { FLOW_SPEED, SoftMarkers, bearingTangent, cometsAlongCurve, hash01, type SoftMarker } from './globeMarkers';
import { biomeAt, loadBiomes, makeBiomeLut, paintBiomeLut, type BiomeData } from './globeBiomes';
import { loadSoil, makeSoilLut, type SoilData } from './globeSoil';
import type { RiverRec } from './globeRivers';

// Configure local-first Draco decoder before loading any GLB
useGLTF.setDecoderPath('/assets/draco/');
useGLTF.preload('/assets/globe/earth_relief.glb');
useGLTF.preload('/assets/globe/earth_layers.glb');

export interface HoverInfo {
  title: string;
  subtitle: string;
  coords?: [number, number];
}

export interface StoryPin {
  id: string;
  lat: number;
  lon: number;
  color: string;
  active: boolean;
}

/** What the zoom buttons and the arrow keys drive. */
/** Ranges raised by collisions that ended long ago. */
const OLD_BELTS = new Set(['feat_ural_mountains', 'feat_appalachians_barrier', 'feat_eastern_ghats']);

export interface GlobeApi {
  /** Turn the globe (or slide the map) by a share of what is on screen: +x east, +y north. */
  turn: (x: number, y: number) => void;
  /** Under 1 comes closer, over 1 stands back. */
  zoom: (factor: number) => void;
  /** The place in the middle of the view. */
  centre: () => [number, number] | null;
  /** Where the camera has settled, in the terms a fly-to takes; null while it is still travelling. */
  settled: () => { at: [number, number]; dist: number } | null;
}

interface EarthGlobeCanvasProps {
  apiRef?: React.MutableRefObject<GlobeApi | null>;
  /** Share of the height a panel covers from below (phones): the view centres in what is left. */
  coveredBelow?: number;
  /** The share of the view a side panel hides on the right */
  coveredRight?: number;
  geodata: GlobeGeodata | null;
  layerVisibility: Record<EarthSystemLayer, boolean>;
  morphInfluence: number;
  activeMonth: number;
  ensoPhase: EnsoPhase;
  /** Indian Ocean Dipole phase (phase dial). */
  iodPhase?: IodPhase;
  activeOrographicBarrier: OrographicBarrierKey | null;
  activeRiverKey: RiverTraceKey | null;
  selectedNodeId: string | null;
  illuminatedIds: Set<string>;
  cameraTargetLatLon: [number, number] | null;
  /** Optional camera distance for the next fly-to (guided chain walk); null keeps the current zoom. */
  cameraDistance?: number | null;
  flyNonce: number;
  onSelectNode: (nodeId: string) => void;
  onSelectOrographic: (key: OrographicBarrierKey) => void;
  onGlbLoaded: (meshCount: number) => void;
  onWebGLError: (message: string) => void;
  fallbackUI: React.ReactNode;
  /** Map labels, already sorted by priority (highest first). */
  labels?: GlobeLabel[];
  /** Reference map data (borders, cities, states...). */
  atlas?: Atlas | null;
  mapLayers: Record<MapLayerKey, boolean>;
  /** Pinned place being read, if any. */
  placePin?: [number, number] | null;
  /** Click on bare ground or sea: read that place. */
  onPickPlace?: (lat: number, lon: number) => void;
  /** Drawing or guessing: every click picks a point, even one that lands on a river or marker. */
  pickEveryClick?: boolean;
  /** Tapping a river label. */
  onSelectRiver?: (riverId: string) => void;
  /** Every river, for the reference network. */
  riverNet?: { major: number[][]; minor: number[][] } | null;
  /** The river being read: drawn bright, flowing gently towards its mouth. */
  riverFocus?: RiverRec | null;
  /** Biome colours on the land, and which biome (0 = all) is in focus. */
  biomesOn?: boolean;
  biomeFocus?: number;
  /** Topsoil texture colours on the land (SoilGrids). */
  soilsOn?: boolean;
  /** "Why here?" pins that open a glossary entry. */
  storyPins?: StoryPin[];
  onOpenConcept?: (id: string) => void;
  /** Globe, or the same planet opened out as a flat map. */
  viewMode?: ViewMode;
  mapProjection?: MapProjection;
  /** Real day-and-night shadow on the map, for a UTC hour of the chosen month. */
  dayNight?: { on: boolean; hourUtc: number };
  /** Distance tool end-points. */
  measurePoints?: LatLon[];
  /** A lesson's draw-line prompt: the student's line and, once checked, the true one. */
  lessonLine?: { drawn: LatLon[]; truth: LatLon[] | null } | null;
  /** Deep Time: which reconstruction (millions of years ago) to draw, or null for none. */
  deepTimeMa?: number | null;
  /** A point whose Indian district gets outlined. */
  districtSpot?: LatLon | null;
  /** Physical (relief) or political (country fills) map; political shows once the map is flat. */
  mapStyle?: MapStyle;
  colourBy?: PoliticalColourBy;
  bloc?: string;
  /** Country tint on globe and map: the open dossier, and its trade partners. */
  highlight?: CountryHighlight;
  /** Trade arcs from a dossier country to its partners. */
  arcs?: TradeArc[];
  /** Unified Time Ladder sea level offset (-120 m Ice Age LGM to 0 m present). */
  seaLevelM?: number;
  /** Evidence-shaded history overlay (cited Ashokan edicts vs 1947/1996 treaty lines). */
  historicalEvidence?: HistoricalEvidenceLayer | null;
}

export interface CountryHighlight {
  focusIso: string | null;
  partners: string[];
  kind: 'sells' | 'buys' | null;
}

export interface TradeArc {
  key: string;
  from: LatLon;
  to: LatLon;
  tone: 'sells' | 'buys';
}

export type ViewMode = 'globe' | 'map';

const DEG = Math.PI / 180;
const easeInOutCubic = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

class WebGLErrorBoundary extends Component<
  { onError: (msg: string) => void; fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { onError: (msg: string) => void; fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    this.props.onError(error.message || 'WebGL initialization failed');
  }

  render() {
    if (this.state.hasError) {
      return <>{this.props.fallback}</>;
    }
    return <>{this.props.children}</>;
  }
}

function StarDust() {
  const geometry = useMemo(() => {
    const count = 900;
    const positions = new Float32Array(count * 3);
    // Deterministic LCG so every visit renders the same sky
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      const u = rand() * 2 - 1;
      const theta = rand() * Math.PI * 2;
      const r = 18 + rand() * 10;
      const k = Math.sqrt(1 - u * u);
      positions[i * 3] = r * k * Math.cos(theta);
      positions[i * 3 + 1] = r * u;
      positions[i * 3 + 2] = r * k * Math.sin(theta);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <points geometry={geometry} raycast={() => null}>
      <pointsMaterial color="#c9d4e3" size={1.2} sizeAttenuation={false} transparent opacity={0.38} depthWrite={false} />
    </points>
  );
}

/**
 * Projects map labels onto the screen, hides the ones on the far side or outside their zoom
 * band, and drops lower-priority labels that would collide. Writes straight to the DOM so the
 * React tree never re-renders while the globe turns. Runs every frame while the view moves, so
 * labels stay glued to the ground, and does nothing at all while it is still; it never reads
 * back from the DOM except once per label to measure it.
 */
/** Label sizes by kind, text and state: they do not change as the globe turns. */
const LABEL_SIZE_CACHE = new Map<string, [number, number]>();

function LabelProjector({
  labels,
  layerRef,
}: {
  labels: GlobeLabel[];
  layerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { camera, size } = useThree();
  const points = useMemo(
    () =>
      labels.map((l) => {
        const [x, y, z] = latLonToVector3(l.lat, l.lon, 1.03);
        return { sphere: new THREE.Vector3(x, y, z), latR: l.lat * DEG, lonR: l.lon * DEG };
      }),
    [labels]
  );
  const state = useMemo(
    () => ({
      els: [] as HTMLElement[],
      /** Width and height per label, measured once */
      wh: new Float32Array(labels.length * 2),
      shown: new Uint8Array(labels.length),
      /** Last written x, y and opacity, to skip writes that would change nothing */
      last: new Float32Array(labels.length * 3).fill(-1),
      key: '',
    }),
    [labels]
  );
  const tmp = useMemo(
    () => ({ v: new THREE.Vector3(), c: new THREE.Vector3(), m: new THREE.Vector3(), n: new THREE.Vector3(), placed: [] as number[] }),
    []
  );

  useFrame(() => {
    const root = layerRef.current;
    if (!root) return;
    if (state.els.length !== labels.length) {
      state.els = Array.from(root.children) as HTMLElement[];
      if (state.els.length !== labels.length) return;
      state.key = '';
      // Measure every label in one go, before anything is written this frame: reading sizes
      // between style writes would force a fresh layout per label
      for (let i = 0; i < labels.length; i++) {
        const l = labels[i];
        const id = `${l.kind}|${l.text}|${l.state ?? ''}`;
        let m = LABEL_SIZE_CACHE.get(id);
        if (!m) {
          const el = state.els[i];
          m = [el.offsetWidth || l.text.length * 7 + 16, el.offsetHeight || 20];
          LABEL_SIZE_CACHE.set(id, m);
        }
        state.wh[i * 2] = m[0];
        state.wh[i * 2 + 1] = m[1];
      }
      // Carry over what each element already shows (React keeps elements whose key survives),
      // so a new label list only touches the labels that are new: 2 = new, not yet set up
      for (let i = 0; i < labels.length; i++) {
        const st = state.els[i].style;
        state.shown[i] = st.visibility !== 'visible' ? 2 : st.display === 'none' ? 0 : 1;
      }
    }
    const dist = flatState.viewDist;
    const flat = getFlat();
    // Nothing moved since the last pass: the labels are already right
    const e = camera.matrixWorld.elements;
    // How far a panel has slid the picture aside
    const slid = camera.projectionMatrix.elements;
    const key = `${slid[8].toFixed(5)},${slid[9].toFixed(5)},${e[12].toFixed(5)},${e[13].toFixed(5)},${e[14].toFixed(5)},${e[0].toFixed(5)},${e[5].toFixed(5)},${e[10].toFixed(5)},${e[1].toFixed(5)},${flat.toFixed(4)},${size.width},${size.height},${(camera as THREE.PerspectiveCamera).zoom}`;
    if (key === state.key) return;
    state.key = key;

    const placed = tmp.placed;
    placed.length = 0;
    const camPos = camera.position;

    for (let i = 0; i < labels.length; i++) {
      const el = state.els[i];
      const l = labels[i];
      let visible = !(l.maxDist && dist > l.maxDist) && !(l.minDist && dist < l.minDist);
      let facing = 0;

      if (visible) {
        const pt = points[i];
        let p = pt.sphere;
        if (flat < 1e-4) {
          tmp.n.copy(p).normalize();
        } else {
          // Follow the globe ⇄ map morph: the label rides its place wherever the surface goes
          p = morphLatLon(tmp.m, pt.latR, pt.lonR, 1.03, tmp.n);
        }
        tmp.c.copy(camPos).sub(p).normalize();
        facing = tmp.c.dot(tmp.n);
        if (facing < 0.2) visible = false;

        if (visible) {
          tmp.v.copy(p).project(camera);
          const x = (tmp.v.x * 0.5 + 0.5) * size.width;
          const y = (-tmp.v.y * 0.5 + 0.5) * size.height;
          const w = state.wh[i * 2];
          const h = state.wh[i * 2 + 1];
          // Dotted labels put their dot on the place (feature buttons: 6 px padding + 3 px dot),
          // so the dot sits on the soft pin beneath it rather than beside it
          const x0 = l.kind === 'city' || l.kind === 'pin' ? x - 6 : l.kind === 'peak' ? x - 5 : l.kind === 'feature' && (l.nodeId || l.conceptId) ? x - 9 : x - w / 2;
          const y0 = y - h / 2;
          const x1 = x0 + w;
          const y1 = y0 + h;
          // Keep clear of the screen edges and of the title bar along the top
          if (x0 < 4 || y0 < 64 || x1 > size.width - 4 || y1 > size.height - 4) visible = false;
          else {
            for (let k = 0; k < placed.length; k += 4) {
              if (x0 < placed[k + 2] + 6 && x1 > placed[k] - 6 && y0 < placed[k + 3] + 2 && y1 > placed[k + 1] - 2) {
                visible = false;
                break;
              }
            }
          }
          if (visible) {
            placed.push(x0, y0, x1, y1);
            const fade = Math.min(1, (facing - 0.2) * 5);
            const op = Math.round((l.state === 'dimmed' ? fade * 0.3 : fade) * 50) / 50;
            const j = i * 3;
            // Sub-pixel positions keep slow pans smooth; skip the write when nothing changed
            const rx = Math.round(x0 * 4) / 4;
            const ry = Math.round(y0 * 4) / 4;
            if (state.last[j] !== rx || state.last[j + 1] !== ry) {
              // A 2D move paints into the label layer; a 3D one would give every label its own
              // compositor layer, and re-layering ~100 of them each frame costs more than the paint
              el.style.transform = `translate(${rx}px, ${ry}px)`;
              state.last[j] = rx;
              state.last[j + 1] = ry;
            }
            if (state.last[j + 2] !== op) {
              el.style.opacity = String(op);
              state.last[j + 2] = op;
            }
          }
        }
      }

      const want = visible ? 1 : 0;
      if (state.shown[i] !== want) {
        if (state.shown[i] === 2) el.style.visibility = 'visible';
        state.shown[i] = want;
        // Hidden labels leave rendering entirely, so hit-testing and compositing only ever
        // see the hundred or so on screen; sizes were measured up front, before any was hidden
        el.style.display = visible ? '' : 'none';
        if (!visible) {
          state.last[i * 3] = -1;
          state.last[i * 3 + 1] = -1;
        }
      }
    }
  });

  return null;
}

const EMPTY_STORY: StoryPin[] = [];

const LABEL_CLASS: Record<GlobeLabel['kind'], string> = {
  ocean: 'font-serif italic text-[15px] tracking-[0.04em] text-[#8fb3d9]/75',
  sea: 'font-serif italic text-[13px] text-[#9cc2e4]/75',
  lake: 'font-serif italic text-[12px] text-[#9cd0ee]/80',
  continent: 'font-sans text-[12px] font-medium tracking-[0.32em] text-[#e0d0ab]/50',
  country: 'font-sans text-[12px] font-semibold uppercase tracking-[0.14em] text-[#f4ecd8]/85',
  state: 'font-sans text-[11px] font-medium uppercase tracking-[0.1em] text-[#e0d0ab]/70',
  region: 'font-serif italic text-[13px] tracking-[0.03em] text-[#e6c98f]/85',
  landform: 'font-serif italic text-[13px] tracking-[0.08em] text-[#e9cf98]/90',
  peak: 'font-sans text-[11px] text-[#f0dcb0]',
  city: 'font-sans text-[12px] text-[#eef2f7]',
  graticule: 'font-sans text-[11px] font-medium text-[#f0c987]/80',
  pin: '',
  feature: '',
  river: 'font-serif italic text-[12px] tracking-[0.02em] text-[#8fd0f0]',
};

const GlobeLabelLayer = memo(function GlobeLabelLayer({
  labels,
  layerRef,
  onSelectNode,
  onSelectRiver,
  onOpenConcept,
}: {
  labels: GlobeLabel[];
  layerRef: React.RefObject<HTMLDivElement | null>;
  onSelectNode: (nodeId: string) => void;
  onSelectRiver?: (riverId: string) => void;
  onOpenConcept?: (id: string) => void;
}) {
  return (
    <div ref={layerRef} className="pointer-events-none absolute inset-0 z-10 overflow-hidden [contain:strict]" role="group" aria-label="Map labels">
      {labels.map((l) => {
        const base = 'absolute left-0 top-0 whitespace-nowrap [visibility:hidden]';
        if (l.kind === 'city') {
          return (
            <span
              key={l.key}
              aria-hidden="true"
              className={`${base} inline-flex items-center gap-1.5 ${LABEL_CLASS.city} ${l.capital === 1 ? 'font-semibold' : ''} [text-shadow:0_0_4px_#050b1a,0_0_8px_#050b1a]`}
            >
              <span
                className={`shrink-0 rounded-full ${
                  l.capital === 1
                    ? 'w-[7px] h-[7px] bg-[#050b1a] ring-2 ring-[#f4ecd8]'
                    : l.capital === 2
                    ? 'w-[6px] h-[6px] bg-[#e0d0ab] ring-1 ring-[#050b1a]'
                    : 'w-[5px] h-[5px] bg-[#f4ecd8] ring-1 ring-[#050b1a]'
                }`}
              />
              {l.text}
            </span>
          );
        }
        if (l.kind === 'pin') {
          return (
            <span
              key={l.key}
              aria-hidden="true"
              className={`${base} inline-flex items-center gap-1.5 h-6 pl-1 pr-2 rounded-full bg-[#071630]/90 border border-[#5fc4d4]/60 font-sans text-[12px] font-medium text-[#f4ecd8]`}
            >
              <span className="w-[9px] h-[9px] shrink-0 rounded-full ring-2 ring-[#050b1a]" style={{ background: l.swatch ?? '#5fc4d4' }} />
              {l.text}
            </span>
          );
        }
        if (l.kind === 'river' && l.riverId && onSelectRiver) {
          return (
            <button
              key={l.key}
              type="button"
              onClick={() => onSelectRiver(l.riverId as string)}
              className={`${base} pointer-events-auto min-h-6 px-1 rounded-[4px] cursor-pointer ${LABEL_CLASS.river} hover:text-[#d8f1ff] hover:bg-[rgba(7,22,48,0.7)] focus-visible:outline-2 focus-visible:outline-[#8fd0f0] ${
                l.state === 'selected' ? 'text-[#e8f7ff] font-semibold bg-[rgba(7,22,48,0.85)]' : ''
              } [text-shadow:0_0_4px_#050b1a,0_0_10px_#050b1a]`}
            >
              {l.text}
            </button>
          );
        }
        if (l.kind === 'peak') {
          return (
            <span key={l.key} aria-hidden="true" className={`${base} inline-flex items-center gap-1 ${LABEL_CLASS.peak} [text-shadow:0_0_4px_#050b1a,0_0_8px_#050b1a]`}>
              <svg width="10" height="9" viewBox="0 0 10 9" className="shrink-0" aria-hidden="true">
                <path d="M5 1.2 L8.8 7.8 L1.2 7.8 Z" fill="#e0b979" stroke="#050b1a" strokeWidth="1.2" strokeLinejoin="round" />
              </svg>
              {l.text}
            </span>
          );
        }
        const conceptId = l.conceptId;
        if (l.kind !== 'feature' || (!l.nodeId && !(conceptId && onOpenConcept))) {
          return (
            <span key={l.key} aria-hidden="true" className={`${base} ${LABEL_CLASS[l.kind]} [text-shadow:0_0_4px_#050b1a,0_0_10px_#050b1a]`}>
              {l.text}
            </span>
          );
        }
        const selected = l.state === 'selected';
        const lit = l.state === 'lit';
        return (
          <button
            key={l.key}
            type="button"
            data-testid={conceptId ? `story-pin-${conceptId}` : undefined}
            onClick={() => (conceptId && onOpenConcept ? onOpenConcept(conceptId) : onSelectNode(l.nodeId as string))}
            className={`${base} pointer-events-auto inline-flex items-center gap-1.5 h-6 px-1.5 rounded-[5px] font-sans text-[12px] cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-[#e0d0ab] ${
              selected
                ? 'bg-[#e0d0ab] text-[#050b1a] font-semibold'
                : lit
                ? 'text-[#f4ecd8] font-semibold hover:bg-[rgba(7,22,48,0.85)] [text-shadow:0_0_4px_#050b1a,0_0_8px_#050b1a]'
                : 'text-[#dfe6ef] hover:bg-[rgba(7,22,48,0.85)] hover:text-[#f4ecd8] [text-shadow:0_0_4px_#050b1a,0_0_8px_#050b1a]'
            }`}
          >
            <span
              aria-hidden="true"
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ background: selected ? '#050b1a' : l.swatch }}
            />
            {l.text}
          </button>
        );
      })}
    </div>
  );
});

/**
 * Distance tool on the planet: the great circle (shortest route, solid) and the rhumb line
 * (constant bearing, dashed). Drawn on the sphere, so on the map they bend exactly as the
 * projection bends them: on Mercator the rhumb line is the straight one.
 */
/** Draw-line prompts: the student's line in amber, the true line in teal once they check. */
function LessonLineOverlay({
  line,
  morphInfluence,
  elevGrid,
}: {
  line: { drawn: LatLon[]; truth: LatLon[] | null };
  morphInfluence: number;
  elevGrid: ElevGrid | null;
}) {
  const lift = useCallback(
    ([lat, lon]: LatLon): [number, number, number] =>
      latLonToVector3(lat, lon, 1.0 + Math.max(0, getTerrainDelta(lat, lon, morphInfluence, elevGrid)) + 0.005),
    [morphInfluence, elevGrid]
  );
  // Follow the curve of the Earth between clicks, not a chord through it
  const path = useCallback(
    (pts: LatLon[]) => pts.slice(1).flatMap((p, i) => greatCirclePoints(pts[i], p).map(lift)),
    [lift]
  );
  const drawn = useMemo(() => (line.drawn.length > 1 ? path(line.drawn) : null), [line.drawn, path]);
  const truth = useMemo(() => (line.truth && line.truth.length > 1 ? path(line.truth) : null), [line.truth, path]);
  return (
    <>
      {line.drawn.map((p, i) => (
        <PlacePin key={`ll${i}`} latLon={p} morphInfluence={morphInfluence} elevGrid={elevGrid} variant="measure" />
      ))}
      {drawn && <Line points={drawn} color="#fbbf24" lineWidth={2.6} transparent opacity={0.95} raycast={() => null} />}
      {truth && <Line points={truth} color="#5fc4d4" lineWidth={2.6} dashed dashSize={0.02} gapSize={0.012} transparent opacity={0.95} raycast={() => null} />}
    </>
  );
}

function MeasureOverlay({
  points,
  morphInfluence,
  elevGrid,
}: {
  points: LatLon[];
  morphInfluence: number;
  elevGrid: ElevGrid | null;
}) {
  const lines = useMemo(() => {
    if (points.length < 2) return null;
    const lift = ([lat, lon]: LatLon): [number, number, number] =>
      latLonToVector3(lat, lon, 1.0 + Math.max(0, getTerrainDelta(lat, lon, morphInfluence, elevGrid)) + 0.004);
    return {
      gc: greatCirclePoints(points[0], points[1]).map(lift),
      rhumb: rhumbPoints(points[0], points[1]).map(lift),
    };
  }, [points, morphInfluence, elevGrid]);
  return (
    <>
      {points.map((p, i) => (
        <PlacePin key={`m${i}`} latLon={p} morphInfluence={morphInfluence} elevGrid={elevGrid} variant="measure" />
      ))}
      {lines && (
        <>
          <Line points={lines.rhumb} color="#5fc4d4" lineWidth={1.6} dashed dashSize={0.02} gapSize={0.014} transparent opacity={0.9} raycast={() => null} />
          <Line points={lines.gc} color="#f4ecd8" lineWidth={2.4} transparent opacity={0.95} raycast={() => null} />
        </>
      )}
    </>
  );
}

const ARC_TONE = { sells: '#5fc4d4', buys: '#e27d60' } as const;

/** Trade routes as lifted great-circle arcs with a dash that flows from seller to buyer. */
/**
 * Plate boundaries from PB2002, drawn as smooth lines coloured by kind (red where plates
 * collide, amber where they pull apart, lilac where they slide past), with a fine dash
 * drifting along each so the edges read as moving, not painted on.
 */
const BOUNDARY_STYLE: Record<string, { color: string; flow: string }> = {
  convergent: { color: '#f2777a', flow: '#ffd6d0' },
  divergent: { color: '#f5b04a', flow: '#ffe9c2' },
  transform: { color: '#b9a6ff', flow: '#ebe4ff' },
};
/** "Why here?" pins: a soft rippling marker on each place whose story the glossary tells. */
function StoryMarkers({ pins, morphInfluence, elevGrid }: { pins: StoryPin[]; morphInfluence: number; elevGrid: ElevGrid | null }) {
  const markers = useMemo<SoftMarker[]>(
    () =>
      pins.map((p, i) => ({
        pos: latLonToVector3(p.lat, p.lon, getCoupledRadius(p.lat, p.lon, morphInfluence, 0.012, elevGrid)),
        color: p.color,
        size: p.active ? 24 : 16,
        kind: 'pin' as const,
        phase: hash01(i, 11),
        alpha: p.active ? 1 : 0.85,
      })),
    [pins, morphInfluence, elevGrid]
  );
  if (!pins.length) return null;
  return <SoftMarkers markers={markers} renderOrder={31} />;
}

function PlateBoundaries({
  boundaries,
  morphInfluence,
  elevGrid,
  dimmed,
}: {
  boundaries: { type: string; coords: number[][] }[] | undefined;
  morphInfluence: number;
  elevGrid: GlobeGeodata['elev_grid'] | null;
  dimmed: boolean;
}) {
  const byType = useMemo(() => {
    const out: Record<string, [number, number, number][]> = { convergent: [], divergent: [], transform: [] };
    for (const b of boundaries ?? []) {
      const list = out[b.type] ?? out.transform;
      let prev: [number, number, number] | null = null;
      for (const [lat, lon] of b.coords) {
        const r = getCoupledRadius(lat, lon, morphInfluence, LAYER_OFFSETS.tectonics, elevGrid);
        const v = latLonToVector3(lat, lon, r);
        if (prev) list.push(prev, v);
        prev = v;
      }
    }
    return out;
  }, [boundaries, morphInfluence, elevGrid]);
  const flowRefs = useRef<(Line2 | null)[]>([]);
  const reduced = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    []
  );
  useFrame((_, dt) => {
    if (reduced) return;
    for (const l of flowRefs.current) {
      const m = l?.material as unknown as { dashOffset: number } | undefined;
      if (m) m.dashOffset -= Math.min(dt, 0.1) * FLOW_SPEED * 0.5;
    }
  });
  return (
    <>
      {Object.entries(byType).map(([type, pts], i) =>
        pts.length < 2 ? null : (
          <group key={type}>
            <Line
              points={pts}
              segments
              color={dimmed ? '#475569' : BOUNDARY_STYLE[type].color}
              lineWidth={1.5}
              transparent
              opacity={dimmed ? 0.2 : 0.72}
              raycast={() => null}
            />
            <Line
              ref={(r) => {
                flowRefs.current[i] = r as unknown as Line2 | null;
              }}
              points={pts}
              segments
              color={BOUNDARY_STYLE[type].flow}
              lineWidth={1.1}
              dashed
              dashSize={0.008}
              gapSize={0.06}
              transparent
              opacity={dimmed ? 0.06 : 0.5}
              raycast={() => null}
            />
          </group>
        )
      )}
    </>
  );
}

function TradeArcs({ arcs }: { arcs: TradeArc[] }) {
  const lines = useMemo(
    () =>
      arcs.map((a) => {
        const pts = greatCirclePoints(a.from, a.to, 96);
        const n = pts.length - 1;
        // Lift the middle of the arc so it reads as a route above the map
        const spanDeg = Math.min(180, Math.hypot(a.to[0] - a.from[0], a.to[1] - a.from[1]));
        const lift = 0.012 + 0.07 * (spanDeg / 180);
        // Buys: draw from the partner towards the dossier country, so the flow points home
        const seq = a.tone === 'buys' ? [...pts].reverse() : pts;
        return {
          key: a.key,
          tone: a.tone,
          points: seq.map(([lat, lon], i) => latLonToVector3(lat, lon, 1.006 + lift * Math.sin((Math.PI * i) / n))),
        };
      }),
    [arcs]
  );
  const refs = useRef<(Line2 | null)[]>([]);
  useFrame((_, dt) => {
    for (const l of refs.current) {
      const m = l?.material as unknown as { dashOffset: number } | undefined;
      if (m) m.dashOffset -= Math.min(dt, 0.1) * FLOW_SPEED * 2;
    }
  });
  return (
    <>
      {lines.map((l, i) => (
        <Line
          key={l.key}
          ref={(r) => {
            refs.current[i] = r as unknown as Line2 | null;
          }}
          points={l.points}
          color={ARC_TONE[l.tone]}
          lineWidth={2}
          dashed
          dashSize={0.03}
          gapSize={0.012}
          transparent
          opacity={0.95}
          raycast={() => null}
        />
      ))}
    </>
  );
}

/**
 * The river being read: its whole network drawn bright, with a slow, fine dash drifting
 * downstream so the eye reads which way the water goes without anything shouting.
 */
function RiverFocusLines({ river }: { river: RiverRec | null }) {
  const lines = useMemo(() => {
    if (!river) return [];
    const [mlat, mlon] = river.mouth;
    return river.lines
      .filter((ln) => ln.length >= 4)
      .map((ln) => {
        const pts: [number, number][] = [];
        for (let i = 0; i < ln.length; i += 2) pts.push([ln[i + 1], ln[i]]);
        // Point each piece downstream: its far end should be the one nearer the mouth
        const d0 = (pts[0][0] - mlat) ** 2 + (pts[0][1] - mlon) ** 2;
        const d1 = (pts[pts.length - 1][0] - mlat) ** 2 + (pts[pts.length - 1][1] - mlon) ** 2;
        if (d0 < d1) pts.reverse();
        return pts.map(([lat, lon]) => latLonToVector3(lat, lon, 1.0035));
      });
  }, [river]);
  const refs = useRef<(Line2 | null)[]>([]);
  useFrame((_, dt) => {
    for (const l of refs.current) {
      const m = l?.material as unknown as { dashOffset: number } | undefined;
      if (m) m.dashOffset -= Math.min(dt, 0.1) * FLOW_SPEED * 0.8;
    }
  });
  if (!lines.length) return null;
  return (
    <group>
      {lines.map((pts, i) => (
        <group key={i}>
          <Line points={pts} color="#9fdcff" lineWidth={3} transparent opacity={0.95} raycast={() => null} />
          <Line
            ref={(r) => {
              refs.current[i] = r as unknown as Line2 | null;
            }}
            points={pts}
            color="#e8f7ff"
            lineWidth={1.2}
            dashed
            dashSize={0.006}
            gapSize={0.03}
            transparent
            opacity={0.55}
            raycast={() => null}
          />
        </group>
      ))}
    </group>
  );
}

/** Loads the biome map the first time it is wanted, and fades the biome colours in and out. */
function BiomeLayer({ on, focus }: { on: boolean; focus: number }) {
  const [data, setData] = useState<BiomeData | null>(null);
  const lut = useMemo(() => makeBiomeLut(), []);
  useEffect(() => {
    if (!on || data) return;
    let cancelled = false;
    loadBiomes()
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err) => console.warn('[globe] biomes load warning:', err));
    return () => {
      cancelled = true;
    };
  }, [on, data]);
  useEffect(() => {
    if (!data) return;
    planetUniforms.uBiomeTex.value = data.texture;
    planetUniforms.uBiomeSize.value.set(data.width, data.height);
    planetUniforms.uBiomeLut.value = lut;
  }, [data, lut]);
  useEffect(() => {
    paintBiomeLut(lut, focus);
    planetUniforms.uBiomeFocusOn.value = focus > 0 ? 1 : 0;
  }, [lut, focus]);
  const still = useMemo(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, []);
  useFrame((state, dt) => {
    if (!still) planetUniforms.uBiomeTime.value = state.clock.elapsedTime;
    const target = on && data ? 1 : 0;
    const u = planetUniforms.uBiomeMix;
    u.value += (target - u.value) * Math.min(1, dt * 5);
    if (Math.abs(target - u.value) < 0.002) u.value = target;
  });
  return null;
}

/** Loads the soil texture-class map when the layer is first switched on, and fades it in. */
function SoilLayer({ on }: { on: boolean }) {
  const [data, setData] = useState<SoilData | null>(null);
  useEffect(() => {
    if (!on || data) return;
    let cancelled = false;
    loadSoil()
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err) => console.warn('[globe] soil load warning:', err));
    return () => {
      cancelled = true;
    };
  }, [on, data]);
  useEffect(() => {
    if (!data) return;
    planetUniforms.uSoilTex.value = data.texture;
    planetUniforms.uSoilSize.value.set(data.width, data.height);
    planetUniforms.uSoilLut.value = makeSoilLut(data.legend);
  }, [data]);
  useFrame((_, dt) => {
    const target = on && data ? 1 : 0;
    const u = planetUniforms.uSoilMix;
    u.value += (target - u.value) * Math.min(1, dt * 5);
    if (Math.abs(target - u.value) < 0.002) u.value = target;
  });
  return null;
}

/** Builds the political ID map once, repaints its colour table on change, and fades it in. */
function PoliticalLayer({
  atlas,
  mapStyle,
  colourBy,
  bloc,
  highlight,
}: {
  atlas: Atlas | null;
  mapStyle: MapStyle;
  colourBy: PoliticalColourBy;
  bloc: string;
  highlight: CountryHighlight;
}) {
  const [pd, setPd] = useState<PoliticalData | null>(null);
  const wanted = mapStyle === 'political' || Boolean(highlight.focusIso);
  useEffect(() => {
    if (!atlas || !wanted || pd) return;
    // Build off the critical path: the first frame after toggling stays smooth
    const h = window.setTimeout(() => setPd(buildPoliticalData(atlas)), 30);
    return () => window.clearTimeout(h);
  }, [atlas, wanted, pd]);
  useEffect(() => {
    if (!pd) return;
    planetUniforms.uCountryIds.value = pd.ids;
    planetUniforms.uPolLut.value = pd.lut;
    planetUniforms.uHasIds.value = 1;
    return () => {
      planetUniforms.uHasIds.value = 0;
      planetUniforms.uCountryIds.value = null;
      planetUniforms.uPolLut.value = null;
      pd.ids.dispose();
      pd.lut.dispose();
    };
  }, [pd]);
  useEffect(() => {
    if (!pd) return;
    const any = paintPolitical(pd, {
      colourBy,
      bloc,
      focusIso: highlight.focusIso,
      partners: highlight.partners,
      partnerKind: highlight.kind,
    });
    planetUniforms.uHiOn.value = any ? 1 : 0;
  }, [pd, colourBy, bloc, highlight]);
  useFrame((_, dt) => {
    const target = mapStyle === 'political' && pd ? 1 : 0;
    const u = planetUniforms.uPolMix;
    u.value += (target - u.value) * Math.min(1, dt * 5);
    if (Math.abs(target - u.value) < 1e-3) u.value = target;
  });
  return null;
}

interface GlobeSceneProps {
  geodata: GlobeGeodata | null;
  layerVisibility: Record<EarthSystemLayer, boolean>;
  morphInfluence: number;
  activeMonth: number;
  ensoPhase: EnsoPhase;
  iodPhase: IodPhase;
  activeOrographicBarrier: OrographicBarrierKey | null;
  activeRiverKey: RiverTraceKey | null;
  selectedNodeId: string | null;
  illuminatedIds: Set<string>;
  cameraTargetLatLon: [number, number] | null;
  cameraDistance: number | null;
  flyNonce: number;
  onSelectNode: (nodeId: string) => void;
  onSelectOrographic: (key: OrographicBarrierKey) => void;
  onGlbLoaded: (meshCount: number) => void;
  onHover: (info: HoverInfo | null) => void;
  atlas: Atlas | null;
  mapLayers: Record<MapLayerKey, boolean>;
  placePin: [number, number] | null;
  pickRef: React.MutableRefObject<((ndcX: number, ndcY: number) => [number, number] | null) | null>;
  coveredBelow?: number;
  /** The share of the view a side panel hides on the right */
  coveredRight?: number;
  apiRef?: React.MutableRefObject<GlobeApi | null>;
  viewMode: ViewMode;
  mapProjection: MapProjection;
  dayNight: { on: boolean; hourUtc: number };
  measurePoints: LatLon[];
  lessonLine: { drawn: LatLon[]; truth: LatLon[] | null } | null;
  deepTimeMa: number | null;
  districtSpot: LatLon | null;
  mapStyle: MapStyle;
  colourBy: PoliticalColourBy;
  bloc: string;
  highlight: CountryHighlight;
  arcs: TradeArc[];
  riverNet: { major: number[][]; minor: number[][] } | null;
  riverFocus: RiverRec | null;
  biomesOn: boolean;
  biomeFocus: number;
  soilsOn: boolean;
  storyPins: StoryPin[];
  seaLevelM: number;
  historicalEvidence: HistoricalEvidenceLayer | null;
}

function GlobeScene({
  geodata,
  layerVisibility,
  morphInfluence,
  activeMonth,
  ensoPhase,
  iodPhase,
  activeOrographicBarrier,
  activeRiverKey,
  selectedNodeId,
  illuminatedIds,
  cameraTargetLatLon,
  cameraDistance,
  flyNonce,
  onSelectNode,
  onSelectOrographic,
  onGlbLoaded,
  onHover,
  atlas,
  mapLayers,
  placePin,
  pickRef,
  apiRef,
  coveredBelow = 0,
  coveredRight = 0,
  viewMode,
  mapProjection,
  dayNight,
  measurePoints,
  lessonLine,
  deepTimeMa,
  districtSpot,
  mapStyle,
  colourBy,
  bloc,
  highlight,
  arcs,
  riverNet,
  riverFocus,
  biomesOn,
  biomeFocus,
  soilsOn,
  storyPins,
  seaLevelM,
  historicalEvidence,
}: GlobeSceneProps) {
  const reliefGltf = useGLTF('/assets/globe/earth_relief.glb');
  const layersGltf = useGLTF('/assets/globe/earth_layers.glb');
  const { camera, size, gl, raycaster, scene } = useThree();
  const r3fGet = useThree((st) => st.get);
  const setEvents = useThree((s) => s.setEvents);
  useSurfaceMask(atlas);
  // Portrait screens see a narrow slice of the globe, so default fly-tos stand further back
  const isPortrait = size.width < size.height * 0.8;
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const isCausalIsolated = illuminatedIds.size > 0;
  const elevGrid = geodata?.elev_grid ?? null;

  // Pre-allocated scratch objects for zero-allocation useFrame animations
  const scratch = useMemo(
    () => ({
      flyDir: new THREE.Vector3(),
      currDir: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      pos: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      scale: new THREE.Vector3(1, 1, 1),
      mat4: new THREE.Matrix4(),
      up: new THREE.Vector3(0, 1, 0),
      color: new THREE.Color(),
      focusTarget: new THREE.Vector3(),
      hit: new THREE.Vector3(),
    }),
    []
  );

  const flyStateRef = useRef<{ active: boolean; targetDist: number }>({
    active: false,
    targetDist: 2.15,
  });
  const viewRef = useRef({
    mode: 'globe' as ViewMode,
    moving: false,
    dir: 1,
    k: 0,
    start: 0,
    dur: 1.25,
    latR: 0,
    lonR: 0,
    dirFrom: new THREE.Vector3(),
    dirTo: new THREE.Vector3(),
    distFrom: 1.5,
    distTo: 1.5,
    maxDist: 4,
    mapFly: null as null | { target: THREE.Vector3; dist: number },
    /** A flight under way when the map was asked for: finished once the map has opened. */
    flyNext: null as null | { lat: number; lon: number; dist: number },
  });

  // Trigger fly-to whenever cameraTargetLatLon or flyNonce changes
  const lastFly = useRef<{ to: [number, number] | null; nonce: number | undefined }>({ to: null, nonce: undefined });
  useEffect(() => {
    if (!cameraTargetLatLon) return;
    // Clearing a selection also clears its distance; that alone must not fly back to an old target
    if (lastFly.current.to === cameraTargetLatLon && lastFly.current.nonce === flyNonce) return;
    lastFly.current = { to: cameraTargetLatLon, nonce: flyNonce };
    const [lat, lon] = cameraTargetLatLon;
    const v = viewRef.current;
    if (v.mode === 'map' && !v.moving && controlsRef.current) {
      // On the map a fly-to is a pan (and a zoom when the caller asks for a distance)
      const t = controlsRef.current.target;
      const tx = scratch.hit.copy(t).sub(flatUniforms.uFlatC.value).dot(flatUniforms.uFlatE.value);
      const cur = camera.position.distanceTo(t);
      v.mapFly = {
        target: planePointFor(new THREE.Vector3(), lat, lon, tx),
        dist:
          cameraDistance != null
            ? THREE.MathUtils.clamp((cameraDistance - 1) * 1.5, 0.35, v.maxDist)
            : THREE.MathUtils.clamp(cur, 0.9, 2.0),
      };
      return;
    }
    const [tx, ty, tz] = latLonToVector3(lat, lon, 1.0);
    scratch.flyDir.set(tx, ty, tz).normalize();
    flyStateRef.current.active = true;
    const [minD, maxD] = isPortrait ? [3.0, 3.6] : [1.85, 2.35];
    flyStateRef.current.targetDist =
      cameraDistance != null
        ? cameraDistance * (isPortrait ? 1.3 : 1)
        : Math.min(Math.max(camera.position.length(), minD), maxD);
  }, [cameraTargetLatLon, cameraDistance, flyNonce, camera, scratch, isPortrait]);

  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  // ── Globe ⇄ map ────────────────────────────────────────────────────────────
  // The place at the centre of the view stays pinned on screen while the planet opens out
  // (or closes up) around it; the camera swings from looking at the globe's centre to looking
  // straight down at the map.
  const [controlsMode, setControlsMode] = useState<'globe' | 'map' | 'moving'>('globe');
  const fovHalfTan = Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov ?? 42) / 2);
  const mapMaxDist = useMemo(() => {
    const aspect = size.width / Math.max(1, size.height);
    const byWidth = Math.PI / (fovHalfTan * aspect);
    const byHeight = (mapHalfHeight(mapProjection) / fovHalfTan) * 1.08;
    return Math.max(0.6, Math.min(byWidth, byHeight));
  }, [size.width, size.height, fovHalfTan, mapProjection]);

  const startMorph = useCallback(
    (toMap: boolean) => {
      const v = viewRef.current;
      const controls = controlsRef.current;
      const going = toMap && !v.moving && flyStateRef.current.active ? lastFly.current.to : null;
      v.flyNext = going ? { lat: going[0], lon: going[1], dist: (flyStateRef.current.targetDist / (isPortrait ? 1.3 : 1) - 1) * 1.5 } : null;
      flyStateRef.current.active = false;
      v.mapFly = null;
      const now = performance.now() / 1000;
      if (v.moving) {
        // Reverse in place from wherever the morph has reached
        v.dir = toMap ? 1 : -1;
        [v.dirFrom, v.dirTo] = [v.dirTo, v.dirFrom];
        [v.distFrom, v.distTo] = [v.distTo, v.distFrom];
        v.start = now - (1 - v.k) * v.dur;
        v.mode = toMap ? 'map' : 'globe';
        return;
      }
      if (toMap) {
        const { lat, lon } = vector3ToLatLon(camera.position.x, camera.position.y, camera.position.z);
        setFlatCenter(lon);
        flatUniforms.uFlatShift.value = 0;
        flatState.projection = mapProjection;
        flatUniforms.uProjW.value.set(...projectionWeights(mapProjection));
        v.latR = lat * DEG;
        v.lonR = lon * DEG;
        v.dirFrom.copy(camera.position).normalize();
        v.dirTo.copy(flatUniforms.uFlatC.value);
        v.distFrom = camera.position.length() - 1;
        v.distTo = THREE.MathUtils.clamp(v.distFrom * 1.5, 0.35, v.maxDist);
      } else {
        const tgt = controls ? controls.target : scratch.pos.set(0, 0, 0);
        const C = flatUniforms.uFlatC.value;
        const x = scratch.hit.copy(tgt).sub(C).dot(flatUniforms.uFlatE.value);
        const ll = planeToLatLon(x, tgt.y) ?? [0, flatState.centerLon];
        const dist = camera.position.distanceTo(tgt);
        // Re-aim the map at the view centre first: the picture is unchanged, but the globe will
        // now close up around the place the student is looking at
        setFlatCenter(ll[1]);
        flatUniforms.uFlatShift.value = 0;
        v.latR = ll[0] * DEG;
        v.lonR = ll[1] * DEG;
        v.dirFrom.copy(flatUniforms.uFlatC.value);
        v.dirTo.set(...latLonToVector3(ll[0], ll[1], 1)).normalize();
        v.distFrom = dist;
        v.distTo = THREE.MathUtils.clamp(dist / 1.5, 0.4, 3.6);
      }
      v.dir = toMap ? 1 : -1;
      v.k = 0;
      v.start = now;
      v.dur = prefersReducedMotion ? 0.01 : 1.25;
      v.moving = true;
      v.mode = toMap ? 'map' : 'globe';
      setControlsMode('moving');
    },
    [camera, mapProjection, prefersReducedMotion, scratch, isPortrait]
  );

  useEffect(() => {
    const v = viewRef.current;
    if (viewMode === v.mode) return;
    startMorph(viewMode === 'map');
  }, [viewMode, startMorph]);

  useEffect(() => {
    flatState.projection = mapProjection;
  }, [mapProjection]);

  useEffect(() => {
    viewRef.current.maxDist = mapMaxDist;
  }, [mapMaxDist]);

  // Pointer events: on the flat map, re-aim the raycaster at the same place on the sphere, so
  // every hover card and click target keeps working without any second set of geometry
  useEffect(() => {
    const vcam = new THREE.PerspectiveCamera();
    const centre = new THREE.Vector2(0, 0);
    setEvents({
      compute: (event: DomEvent, state: RootState) => {
        state.pointer.set((event.offsetX / state.size.width) * 2 - 1, -(event.offsetY / state.size.height) * 2 + 1);
        state.raycaster.setFromCamera(state.pointer, state.camera);
        state.raycaster.far = Infinity;
        const t = getFlat();
        if (t < 0.01) return;
        const ll = t > 0.99 ? rayToLatLonFlat(state.raycaster.ray) : null;
        if (!ll) {
          state.raycaster.far = 0;
          return;
        }
        const cam = state.camera as THREE.PerspectiveCamera;
        const d = Math.max(0.05, flatState.viewDist - 1);
        const [x, y, z] = latLonToVector3(ll[0], ll[1], 1 + d);
        vcam.fov = cam.fov;
        vcam.aspect = cam.aspect;
        vcam.near = 0.01;
        vcam.far = 20;
        vcam.position.set(x, y, z);
        vcam.up.set(0, 1, 0);
        vcam.lookAt(0, 0, 0);
        vcam.updateProjectionMatrix();
        vcam.updateMatrixWorld();
        state.raycaster.setFromCamera(centre, vcam);
        state.raycaster.far = d + 0.6;
      },
    });
  }, [setEvents]);

  // Pointer tracking for the focus lantern, and the ground picker for the Place Reader
  const pointerInside = useRef(false);
  const pickTerrain = useRef({ morph: morphInfluence, grid: elevGrid });
  pickTerrain.current = { morph: morphInfluence, grid: elevGrid };
  const unitSphere = useMemo(() => new THREE.Sphere(new THREE.Vector3(), 1.0), []);
  useEffect(() => {
    const el = gl.domElement;
    const enter = () => {
      pointerInside.current = true;
    };
    const leave = () => {
      pointerInside.current = false;
    };
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointerleave', leave);
    };
  }, [gl]);
  useEffect(() => {
    const ndc = new THREE.Vector2();
    const hit = new THREE.Vector3();
    const ray = new THREE.Raycaster();
    const shell = new THREE.Sphere(new THREE.Vector3(), 1.0);
    pickRef.current = (x: number, y: number) => {
      ndc.set(x, y);
      ray.setFromCamera(ndc, camera);
      const t = getFlat();
      if (t > 0.99) return rayToLatLonFlat(ray.ray);
      if (t > 0.01) return null; // mid-morph: nothing to pick
      if (!ray.ray.intersectSphere(unitSphere, hit)) return null;
      let { lat, lon } = vector3ToLatLon(hit.x, hit.y, hit.z);
      // Mountains are drawn raised: re-intersect at the terrain height under the hit
      for (let k = 0; k < 3; k++) {
        shell.radius = 1.0 + Math.max(0, getTerrainDelta(lat, lon, pickTerrain.current.morph, pickTerrain.current.grid));
        if (!ray.ray.intersectSphere(shell, hit)) break;
        ({ lat, lon } = vector3ToLatLon(hit.x, hit.y, hit.z));
      }
      return [lat, lon];
    };
    return () => {
      pickRef.current = null;
    };
  }, [camera, unitSphere, pickRef]);
  // Whatever a panel or the strip covers, the picture slides so its middle stays in sight
  const coveredRef = useRef({ below: 0, right: 0 });
  useFrame((_, dt) => {
    const now = coveredRef.current;
    if (now.below === coveredBelow && now.right === coveredRight) return;
    const k = 1 - Math.exp(-dt * 9);
    const toward = (from: number, to: number) => (prefersReducedMotion || Math.abs(to - from) < 0.002 ? to : from + (to - from) * k);
    now.below = toward(now.below, coveredBelow);
    now.right = toward(now.right, coveredRight);
    const cam = camera as THREE.PerspectiveCamera;
    if (now.below === 0 && now.right === 0) cam.clearViewOffset();
    else cam.setViewOffset(size.width, size.height, (now.right * size.width) / 2, (now.below * size.height) / 2, size.width, size.height);
  });

  // Buttons and arrow keys glide through the same fly-to the rest of the page uses
  useEffect(() => {
    if (!apiRef) return;
    const mapFly = () => {
      const v = viewRef.current;
      const t = controlsRef.current!.target;
      v.mapFly ??= { target: t.clone(), dist: camera.position.distanceTo(t) };
      return v.mapFly;
    };
    const globeFly = () => {
      const fly = flyStateRef.current;
      if (!fly.active) {
        scratch.flyDir.copy(camera.position).normalize();
        fly.targetDist = camera.position.length();
        fly.active = true;
      }
      return fly;
    };
    apiRef.current = {
      turn: (x, y) => {
        const v = viewRef.current;
        if (v.moving || !controlsRef.current) return;
        if (v.mode === 'map') {
          const f = mapFly();
          const step = f.dist * fovHalfTan * 2;
          f.target.addScaledVector(flatUniforms.uFlatE.value, x * step);
          f.target.y += y * step;
          return;
        }
        const fly = globeFly();
        const { lat, lon } = vector3ToLatLon(scratch.flyDir.x, scratch.flyDir.y, scratch.flyDir.z);
        const deg = Math.min(100, (fly.targetDist - 1) * fovHalfTan * 2 * (180 / Math.PI));
        const nextLat = THREE.MathUtils.clamp(lat + y * deg, -80, 80);
        const nextLon = lon + (x * deg) / Math.max(0.35, Math.cos(nextLat * DEG));
        scratch.flyDir.set(...latLonToVector3(nextLat, nextLon, 1)).normalize();
      },
      zoom: (factor) => {
        const v = viewRef.current;
        if (v.moving || !controlsRef.current) return;
        if (v.mode === 'map') {
          const f = mapFly();
          f.dist = THREE.MathUtils.clamp(f.dist * factor, 0.12, v.maxDist);
          return;
        }
        const fly = globeFly();
        fly.targetDist = THREE.MathUtils.clamp(1 + (fly.targetDist - 1) * factor, 1.35, 4.8);
      },
      centre: () => pickRef.current?.(-coveredRef.current.right, coveredRef.current.below) ?? null,
      settled: () => {
        const v = viewRef.current;
        const at = pickRef.current?.(-coveredRef.current.right, coveredRef.current.below);
        if (!at || v.moving || v.mapFly || v.flyNext || flyStateRef.current.active || !controlsRef.current) return null;
        const dist = v.mode === 'map' ? 1 + camera.position.distanceTo(controlsRef.current.target) / 1.5 : camera.position.length() / (isPortrait ? 1.3 : 1);
        return { at, dist };
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, camera, scratch, fovHalfTan, pickRef, isPortrait]);

  // Rivers of order 3 and up as a fine reference layer (the Rivers lens draws its own traced ones)
  const referenceRivers = useMemo(
    () => (geodata?.rivers ?? []).filter((r) => r.strahler_order >= 3).map((r) => r.coords_mouth_to_source),
    [geodata]
  );
  const placePinDir = useMemo(() => {
    if (!placePin) return null;
    const [x, y, z] = latLonToVector3(placePin[0], placePin[1], 1);
    return new THREE.Vector3(x, y, z).normalize();
  }, [placePin]);

  // Seasonal sun: the key light sits at the subsolar latitude for the active month
  // (Jun ≈ +23°, Dec ≈ −23°) and keeps a fixed angle to the viewer, so the lit hemisphere
  // visibly tilts north or south as the month slider moves.
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const sunDeclinationRad = useMemo(
    () => THREE.MathUtils.degToRad(23.44 * Math.sin(((activeMonth - 3.7) / 12) * Math.PI * 2)),
    [activeMonth]
  );

  // Configure relief morph target & count loaded meshes
  useEffect(() => {
    let meshes = 0;
    reliefGltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshes += 1;
        const mesh = obj as THREE.Mesh;
        mesh.visible = layerVisibility.relief_bathymetry;
        if (mesh.name === 'Earth_Relief_Mesh' && mesh.morphTargetInfluences) {
          mesh.morphTargetInfluences[0] = morphInfluence;
        }
        if (mesh.material && !Array.isArray(mesh.material)) {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat.userData._origColor === undefined) {
            mat.userData._origColor = mat.color.clone();
            // Perception pass: a matte, non-metallic surface reads as terrain rather than plastic,
            // and removes the bright sun glint that used to sit on the open ocean.
            mat.metalness = 0;
            mat.roughnessMap = null;
            mat.roughness = 0.92;
            // The GLB asks for a strong specular (KHR_materials_specular 0.7), which spreads a
            // milky haze across the lit side; the ocean sheen is handled in the shared shader
            const phys = mat as THREE.MeshPhysicalMaterial;
            if (phys.isMeshPhysicalMaterial) phys.specularIntensity = 0.08;
            // Shared lighting model: twilight band, city lights, ocean sheen, focus lantern
            applyPlanetShading(mat);
            // The GLB's packed albedo is 2K; swap in the 4K true-colour map (same UV layout)
            const maxAniso = gl.capabilities.getMaxAnisotropy();
            if (mat.map) mat.map.anisotropy = maxAniso;
            new THREE.TextureLoader().load('/assets/globe/earth_albedo_4k.jpg', (tex) => {
              tex.flipY = false;
              tex.colorSpace = THREE.SRGBColorSpace;
              tex.anisotropy = maxAniso;
              tex.wrapS = THREE.RepeatWrapping;
              const old = mat.map;
              mat.map = tex;
              mat.needsUpdate = true;
              old?.dispose();
            });
          }
          // Causal isolation darkens the planet instead of making it see-through, so lines on the
          // far side never bleed through and compete with the lit chain.
          const base = mat.userData._origColor as THREE.Color;
          if (isCausalIsolated) mat.color.copy(base).multiplyScalar(0.58);
          else mat.color.copy(base);
          mat.transparent = false;
          mat.opacity = 1;
          mat.needsUpdate = true;
        }
      }
    });

    layersGltf.scene.traverse((obj) => {
      if (obj.name === 'Layer_Tectonics') obj.visible = layerVisibility.tectonics;
      else if (obj.name === 'Layer_Rivers') obj.visible = layerVisibility.rivers_basins;
      else if (obj.name === 'Layer_Ocean_Currents') obj.visible = layerVisibility.ocean_currents;
      else if (obj.name === 'Layer_Anchors') obj.visible = layerVisibility.historical_chokepoints;

      if ((obj as THREE.Mesh).isMesh) {
        meshes += 1;
        const mesh = obj as THREE.Mesh;
        // The baked layer meshes (ribbon currents with triangle heads, saw-tooth subduction marks,
        // cone volcanoes and pins) are drawn instead as smooth lines and soft markers below. They
        // stay loaded and counted so the asset pipeline and its checks are unchanged.
        mesh.visible = false;
        if (mesh.morphTargetInfluences && mesh.morphTargetInfluences.length > 0) {
          mesh.morphTargetInfluences[0] = morphInfluence;
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!m) continue;
          const std = m as THREE.MeshStandardMaterial;
          if (std.userData._origOpacity === undefined) {
            std.userData._origOpacity = std.opacity ?? 1;
            std.userData._origTransparent = std.transparent ?? false;
          }
          if (isCausalIsolated) {
            std.transparent = true;
            std.opacity = 0.18;
          } else {
            std.transparent = Boolean(std.userData._origTransparent);
            std.opacity = std.userData._origOpacity ?? 1;
          }
          std.needsUpdate = true;
        }
      }
    });

    onGlbLoaded(meshes);
  }, [reliefGltf, layersGltf, layerVisibility, morphInfluence, isCausalIsolated, onGlbLoaded, gl]);

  // ── Layer 2: Tectonics & Volcanoes ─────────────────────────────────────────
  const tectonicFeatures = useMemo(
    () =>
      Object.values(FEATURE_REGISTRY).filter(
        (f) =>
          (f.layer === 'tectonics' || f.geometry_type === 'tectonic_line') &&
          f.anchor_coords.length >= 2
      ),
    []
  );

  const tectonicLines = useMemo(
    () =>
      tectonicFeatures.map((feat) => ({
        feat,
        points: generateCoupledCurvePoints(
          feat.anchor_coords,
          morphInfluence,
          LAYER_OFFSETS.tectonics,
          elevGrid,
          8
        ),
      })),
    [tectonicFeatures, morphInfluence, elevGrid]
  );

  const volcanoInstRef = useRef<THREE.InstancedMesh | null>(null);
  const volcanoes = useMemo(() => geodata?.volcanoes ?? [], [geodata]);

  useEffect(() => {
    const inst = volcanoInstRef.current;
    if (!inst || volcanoes.length === 0) return;
    const isDimmed = isCausalIsolated && !illuminatedIds.has('feat_pacific_ring_of_fire');
    const s = isDimmed ? 0.55 : 1.0;

    for (let i = 0; i < volcanoes.length; i++) {
      const v = volcanoes[i];
      const r = getCoupledRadius(v.lat, v.lon, morphInfluence, LAYER_OFFSETS.orographic, elevGrid);
      const [vx, vy, vz] = latLonToVector3(v.lat, v.lon, r);
      scratch.pos.set(vx, vy, vz);
      scratch.tangent.copy(scratch.pos).normalize();
      scratch.quat.setFromUnitVectors(scratch.up, scratch.tangent);
      scratch.scale.set(s, s, s);
      scratch.mat4.compose(scratch.pos, scratch.quat, scratch.scale);
      inst.setMatrixAt(i, scratch.mat4);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
  }, [volcanoes, morphInfluence, elevGrid, isCausalIsolated, illuminatedIds, layerVisibility.tectonics, scratch]);
  // What the student sees: a small breathing glow per volcano
  const volcanoMarkers = useMemo<SoftMarker[]>(() => {
    const dimmed = isCausalIsolated && !illuminatedIds.has('feat_pacific_ring_of_fire');
    return volcanoes.map((v, i) => {
      const r = getCoupledRadius(v.lat, v.lon, morphInfluence, LAYER_OFFSETS.orographic, elevGrid);
      return {
        pos: latLonToVector3(v.lat, v.lon, r),
        color: dimmed ? '#64748b' : '#ff7a66',
        size: 5,
        kind: 'dot' as const,
        phase: hash01(i, 7),
        alpha: dimmed ? 0.45 : 0.95,
      };
    });
  }, [volcanoes, morphInfluence, elevGrid, isCausalIsolated, illuminatedIds]);

  // ── Layer 3: Coriolis, ITCZ Ribbon & Monsoon Winds ─────────────────────────
  const itczPoints = useMemo(() => {
    const pts: [number, number, number][] = [];
    for (let lon = -180; lon <= 180; lon += 6) {
      const lat = getItczLatitude(lon, activeMonth);
      pts.push(latLonToVector3(lat, lon, 1.0 + LAYER_OFFSETS.wind_belts));
    }
    return pts;
  }, [activeMonth]);

  const windSamples = useMemo(
    () => generateMonthlyClimatologyField(activeMonth, ensoPhase),
    [activeMonth, ensoPhase]
  );
  const windInstRef = useRef<THREE.InstancedMesh | null>(null);

  const windIlluminated =
    !isCausalIsolated ||
    illuminatedIds.has('feat_itcz') ||
    illuminatedIds.has('feat_hadley_cell') ||
    illuminatedIds.has('feat_sw_monsoon') ||
    illuminatedIds.has('feat_ne_monsoon');
  // Invisible hover and click targets at each wind sample
  useEffect(() => {
    const inst = windInstRef.current;
    if (!inst) return;
    const r = 1.0 + LAYER_OFFSETS.wind_belts;
    for (let i = 0; i < windSamples.length; i++) {
      const w = windSamples[i];
      scratch.pos.set(...latLonToVector3(w.lat, w.lon, r));
      scratch.mat4.makeTranslation(scratch.pos.x, scratch.pos.y, scratch.pos.z);
      inst.setMatrixAt(i, scratch.mat4);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
  }, [windSamples, scratch]);
  // What the student sees: soft streaks drifting downwind, two per sample, scattered off the grid
  const windMarkers = useMemo<SoftMarker[]>(() => {
    const out: SoftMarker[] = [];
    const r = 1.0 + LAYER_OFFSETS.wind_belts;
    const p = new THREE.Vector3();
    windSamples.forEach((w, i) => {
      const colour = !windIlluminated
        ? '#475569'
        : w.regime === 'somali_jet'
        ? '#6ee7b7'
        : w.regime === 'enso_walker_anomaly'
        ? '#fbbf24'
        : w.belt === 'monsoon_sw'
        ? '#34d399'
        : w.belt === 'monsoon_ne'
        ? '#38bdf8'
        : w.belt === 'westerly'
        ? '#e8dcbc'
        : w.belt === 'polar'
        ? '#b9a6ff'
        : '#3cc6d6';
      for (let k = 0; k < 2; k++) {
        const lat = THREE.MathUtils.clamp(w.lat + (hash01(i, k + 1) - 0.5) * 9, -78, 78);
        const lon = w.lon + (hash01(i, k + 11) - 0.5) * 14;
        p.set(...latLonToVector3(lat, lon, r));
        out.push({
          pos: [p.x, p.y, p.z],
          dir: bearingTangent(p, w.bearingDeg),
          color: colour,
          size: 4.8 * Math.min(1.3, w.strength),
          kind: 'comet',
          travel: 0.14,
          speed: 0.78 + 0.45 * w.strength,
          phase: k / 2 + hash01(i, k + 21) * 0.3,
          alpha: windIlluminated ? 0.88 : 0.35,
        });
      }
    });
    return out;
  }, [windSamples, windIlluminated]);

  // ── Layer 4: Ocean Currents & ENSO Engine ──────────────────────────────────
  const oceanCurrentCurves = useMemo(() => {
    const currents = Object.values(FEATURE_REGISTRY).filter(
      (f) => f.layer === 'ocean_currents' && f.geometry_type === 'animated_spline' && f.anchor_coords.length >= 2
    );
    return currents.map((feat) => {
      const vecs = generateCoupledCurvePoints(
        feat.anchor_coords,
        morphInfluence,
        LAYER_OFFSETS.ocean_currents,
        null,
        10
      ).map(([x, y, z]) => new THREE.Vector3(x, y, z));
      const curve = new THREE.CatmullRomCurve3(vecs, false, 'catmullrom', 0.4);
      const linePts = curve.getSpacedPoints(Math.max(32, vecs.length * 2)).map((v) => [v.x, v.y, v.z] as [number, number, number]);
      return { feat, curve, linePts };
    });
  }, [morphInfluence]);

  const warmPoolRef = useRef<THREE.Group | null>(null);

  const monsoonPhase = getMonsoonPhase(activeMonth);
  const isSomaliReversed = monsoonPhase === 'NE Winter Monsoon';

  const warmPoolMarker = useMemo<SoftMarker[]>(
    () => [
      {
        pos: [0, 0, 0],
        color: ensoPhase === 'el_nino' ? '#f87171' : ensoPhase === 'la_nina' ? '#f59e0b' : '#fbbf24',
        size: 42,
        kind: 'pin',
        phase: 0.2,
        alpha: 0.7,
      },
    ],
    [ensoPhase]
  );

  // A steady stream of soft streaks along every current, at the shared flow pace
  const currentMarkers = useMemo<SoftMarker[]>(() => {
    const out: SoftMarker[] = [];
    oceanCurrentCurves.forEach(({ feat, curve }, ci) => {
      const thermal = feat.physical_metrics?.thermal_class ?? 'neutral';
      const isSomali = feat.id === 'feat_somali_current';
      const isHumboldt = feat.id === 'feat_humboldt_current';
      const illuminated = !isCausalIsolated || illuminatedIds.has(feat.id);
      const color = !illuminated
        ? '#475569'
        : isSomali
        ? isSomaliReversed
          ? '#38bdf8'
          : '#34d399'
        : thermal === 'warm'
        ? '#fbbf24'
        : thermal === 'cold'
        ? '#5cc8f5'
        : thermal === 'deep'
        ? '#b9a6ff'
        : '#e0d0ab';
      // ENSO: the Humboldt runs harder in La Niña and slackens in El Niño
      const speed = isHumboldt && ensoPhase === 'la_nina' ? 1.5 : isHumboldt && ensoPhase === 'el_nino' ? 0.5 : 1;
      out.push(
        ...cometsAlongCurve(curve, {
          color,
          size: isHumboldt && ensoPhase === 'la_nina' ? 6.6 : 5.6,
          spacing: 0.05,
          speed,
          reverse: isSomali && isSomaliReversed,
          alpha: illuminated ? 0.95 : 0.3,
          seed: ci,
        })
      );
    });
    return out;
  }, [oceanCurrentCurves, isCausalIsolated, illuminatedIds, isSomaliReversed, ensoPhase]);

  const warmPoolTargetVec = useMemo(() => {
    const targetLon = ensoPhase === 'el_nino' ? -125 : ensoPhase === 'la_nina' ? 132 : 152;
    return new THREE.Vector3(...latLonToVector3(0, targetLon, 1.011));
  }, [ensoPhase]);

  // Walker Circulation 3D overhead loop arc (140E -> 80W across Pacific)
  const walkerPoints = useMemo(() => {
    const riseLon = ensoPhase === 'el_nino' ? -135 : ensoPhase === 'la_nina' ? 132 : 148;
    const pts: [number, number, number][] = [];
    // Walk across Pacific from 125E through 180 to -80W (235..280 in 0..360)
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const lon360 = 125 + t * (280 - 125);
      const lon = lon360 > 180 ? lon360 - 360 : lon360;
      const riseLon360 = riseLon < 0 ? riseLon + 360 : riseLon;
      const distNorm = Math.abs(lon360 - riseLon360) / 155;
      const arch = 0.03 + Math.max(0, 1 - distNorm * 1.4) * 0.11;
      pts.push(latLonToVector3(0, lon, 1.015 + arch));
    }
    return pts;
  }, [ensoPhase]);

  // ── Layer 5: Orographic Barriers ───────────────────────────────────────────
  const orographicFeatures = useMemo(
    () =>
      (Object.keys(BARRIER_FEATURE_IDS) as OrographicBarrierKey[])
        .map((key) => ({
          key,
          feat: FEATURE_REGISTRY[BARRIER_FEATURE_IDS[key]],
        }))
        .filter((item): item is { key: OrographicBarrierKey; feat: SpatialFeature } => Boolean(item.feat)),
    []
  );

  // ── Layer 6: Rivers & Upstream Tracer ──────────────────────────────────────
  const riverFeatures = useMemo(
    () =>
      Object.values(FEATURE_REGISTRY).filter(
        (f) => f.layer === 'rivers_basins' && f.anchor_coords.length >= 2
      ),
    []
  );

  const activeRiverFeatureId = activeRiverKey ? RIVER_TRACE_CONFIG[activeRiverKey].featureId : null;
  const activeRiverGroupIds = useMemo(() => {
    if (!activeRiverFeatureId) return new Set<string>();
    const set = new Set<string>([activeRiverFeatureId]);
    for (const trib of getRiverTributaries(activeRiverFeatureId)) {
      set.add(trib.id);
    }
    if (activeRiverKey === 'ganga') {
      const stem = FEATURE_REGISTRY[activeRiverFeatureId];
      const basinId = stem?.physical_metrics?.basin_id;
      if (basinId) {
        for (const f of Object.values(FEATURE_REGISTRY)) {
          if (f.layer === 'rivers_basins' && f.physical_metrics?.basin_id === basinId) {
            set.add(f.id);
          }
        }
      }
    }
    return set;
  }, [activeRiverFeatureId, activeRiverKey]);

  const riverLines = useMemo(
    () =>
      riverFeatures.map((feat) => {
        const pts = generateCoupledCurvePoints(
          feat.anchor_coords,
          morphInfluence,
          LAYER_OFFSETS.rivers_basins,
          elevGrid,
          8
        );
        const curve = new THREE.CatmullRomCurve3(
          pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))
        );
        return { feat, pts, curve };
      }),
    [riverFeatures, morphInfluence, elevGrid]
  );

  const tracedRiverCurves = useMemo(
    () => riverLines.filter((r) => activeRiverGroupIds.has(r.feat.id)),
    [riverLines, activeRiverGroupIds]
  );
  // Traced rivers carry a fine dash drifting downstream (source to sea), quiet enough to read past
  const tracedFlowPoints = useMemo(
    () => tracedRiverCurves.map(({ feat, curve }) => ({ id: feat.id, pts: curve.getSpacedPoints(160).reverse() })),
    [tracedRiverCurves]
  );
  const tracedFlowRefs = useRef<(Line2 | null)[]>([]);
  // Every dashed flow on the globe moves at the shared pace
  const itczFlowRef = useRef<Line2 | null>(null);
  const walkerRef = useRef<Line2 | null>(null);
  const routeRefs = useRef<(Line2 | null)[]>([]);

  // ── Layer 7: Historical Anchors & Route Arcs ───────────────────────────────
  const allAnchors = useMemo(() => Object.values(HISTORICAL_ANCHOR_REGISTRY), []);

  const anchorPositions = useMemo(
    () =>
      allAnchors.map((anchor) => {
        const [lat, lon] = anchor.coords;
        const r = getCoupledRadius(
          lat,
          lon,
          morphInfluence,
          LAYER_OFFSETS.historical_chokepoints,
          elevGrid
        );
        const pos = latLonToVector3(lat, lon, r);
        const routePts =
          anchor.route_coords && anchor.route_coords.length >= 2
            ? generateCoupledCurvePoints(
                anchor.route_coords,
                morphInfluence,
                LAYER_OFFSETS.historical_chokepoints,
                elevGrid,
                10,
                0.025
              )
            : null;
        return { anchor, pos, routePts };
      }),
    [allAnchors, morphInfluence, elevGrid]
  );

  const anchorMarkers = useMemo<SoftMarker[]>(
    () =>
      anchorPositions.map(({ anchor, pos }, i) => {
        const illuminated = !isCausalIsolated || illuminatedIds.has(anchor.id);
        const selected = selectedNodeId === anchor.id;
        const isPass = anchor.anchor_type === 'mountain_pass';
        return {
          pos,
          color: !illuminated ? '#64748b' : selected ? '#34d399' : isPass ? '#e8dcbc' : '#3cc6d6',
          size: selected ? 20 : 15,
          kind: 'pin' as const,
          phase: hash01(i, 3),
          alpha: illuminated ? 1 : 0.4,
        };
      }),
    [anchorPositions, isCausalIsolated, illuminatedIds, selectedNodeId]
  );
  const orographicMarkers = useMemo<SoftMarker[]>(
    () =>
      orographicFeatures.map(({ key, feat }, i) => {
        const illuminated = !isCausalIsolated || illuminatedIds.has(feat.id);
        const active = activeOrographicBarrier === key || selectedNodeId === feat.id;
        const mid = feat.anchor_coords[Math.floor(feat.anchor_coords.length / 2)];
        return {
          pos: latLonToVector3(
            mid[0],
            mid[1],
            getCoupledRadius(mid[0], mid[1], morphInfluence, LAYER_OFFSETS.orographic + 0.008, elevGrid)
          ),
          color: !illuminated ? '#64748b' : active ? '#34d399' : '#e8dcbc',
          size: active ? 20 : 15,
          kind: 'pin' as const,
          phase: hash01(i, 5),
          alpha: illuminated ? 1 : 0.4,
        };
      }),
    [orographicFeatures, isCausalIsolated, illuminatedIds, activeOrographicBarrier, selectedNodeId, morphInfluence, elevGrid]
  );

  // ── Zero-Allocation 60 FPS Animation Loop ──────────────────────────────────
  useFrame((state, delta) => {
    {
      const step = prefersReducedMotion ? 0 : Math.min(delta, 0.1) * FLOW_SPEED;
      const move = (l: Line2 | null | undefined, k: number) => {
        const m = l?.material as unknown as { dashOffset: number } | undefined;
        if (m) m.dashOffset -= step * k;
      };
      for (const l of tracedFlowRefs.current) move(l, 0.8);
      move(itczFlowRef.current, 0.6);
      // Walker cell aloft: eastward in normal years and La Niña, weakened in El Niño
      move(walkerRef.current, ensoPhase === 'el_nino' ? 0.4 : 1.2);
      for (const l of routeRefs.current) move(l, 1);
    }
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const v = viewRef.current;
    const controls = controlsRef.current;

    // 0. Every drawable follows the globe ⇄ map morph (new ones are patched before first draw)
    patchSceneForFlat(scene);

    // 0a. The morph itself
    if (v.moving) {
      const now = performance.now() / 1000;
      v.k = Math.min(1, (now - v.start) / v.dur);
      const e = easeInOutCubic(v.k);
      flatUniforms.uFlat.value = v.dir > 0 ? e : 1 - e;
      morphLatLon(scratch.pos, v.latR, v.lonR, 1);
      scratch.currDir.copy(v.dirFrom).lerp(v.dirTo, e).normalize();
      const d = THREE.MathUtils.lerp(v.distFrom, v.distTo, e);
      camera.position.copy(scratch.pos).addScaledVector(scratch.currDir, d);
      camera.up.set(0, 1, 0);
      camera.lookAt(scratch.pos);
      if (controls) controls.target.copy(scratch.pos);
      flatState.viewDist = 1 + d;
      if (v.k >= 1) {
        v.moving = false;
        if (v.dir < 0) {
          flatUniforms.uFlat.value = 0;
          if (controls) controls.target.set(0, 0, 0);
          camera.lookAt(0, 0, 0);
        } else {
          flatUniforms.uFlat.value = 1;
          if (v.flyNext) {
            const { lat, lon, dist } = v.flyNext;
            v.mapFly = { target: planePointFor(new THREE.Vector3(), lat, lon, 0), dist: THREE.MathUtils.clamp(dist, 0.35, v.maxDist) };
            v.flyNext = null;
          }
        }
        setControlsMode(v.mode);
      }
    } else if (v.mode === 'map' && controls) {
      const C = flatUniforms.uFlatC.value;
      const E = flatUniforms.uFlatE.value;
      const t = controls.target;
      // Ease between projections while keeping the latitude at the view centre in place
      const w = flatUniforms.uProjW.value;
      const [wa, wb, wc] = projectionWeights(flatState.projection);
      if (Math.abs(w.x - wa) + Math.abs(w.y - wb) + Math.abs(w.z - wc) > 1e-4) {
        const lat = latFromProjY(t.y) ?? 0;
        const r = prefersReducedMotion ? 1 : Math.min(1, dt * 3.2);
        w.set(w.x + (wa - w.x) * r, w.y + (wb - w.y) * r, w.z + (wc - w.z) * r);
        if (Math.abs(w.x - wa) + Math.abs(w.y - wb) + Math.abs(w.z - wc) < 2e-3) w.set(wa, wb, wc);
        const dy = projY(lat) - t.y;
        t.y += dy;
        camera.position.y += dy;
      }
      // Pan/zoom fly-to
      if (v.mapFly) {
        const r = prefersReducedMotion ? 1 : Math.min(1, dt * 3.2);
        const cur = camera.position.distanceTo(t);
        t.lerp(v.mapFly.target, r);
        const nd = THREE.MathUtils.lerp(cur, v.mapFly.dist, r);
        camera.position.copy(t).addScaledVector(C, nd);
        if (t.distanceTo(v.mapFly.target) < 1e-3 && Math.abs(nd - v.mapFly.dist) < 1e-3) v.mapFly = null;
      }
      controls.maxDistance = v.maxDist;
      // Endless sideways scrolling: the seam always sits opposite the view centre
      let tx = scratch.hit.copy(t).sub(C).dot(E);
      if (Math.abs(tx) > Math.PI * 2) {
        const k = -Math.sign(tx) * Math.PI * 2;
        t.addScaledVector(E, k);
        camera.position.addScaledVector(E, k);
        if (v.mapFly) v.mapFly.target.addScaledVector(E, k);
        tx += k;
      }
      flatUniforms.uFlatShift.value = tx;
      // Keep the map in the frame vertically, the frame being what the strip and the top bar leave
      const dist = camera.position.distanceTo(t);
      const lim = Math.max(0, projY(Math.PI / 2) - dist * fovHalfTan * (0.92 * (1 - coveredRef.current.below) - 0.18));
      const ty = THREE.MathUtils.clamp(t.y, -lim, lim);
      if (ty !== t.y) {
        camera.position.y += ty - t.y;
        t.y = ty;
      }
      flatState.viewDist = 1 + dist;
    } else {
      flatState.viewDist = camera.position.length();
    }

    // 1. Non-fighting camera fly-to
    if (flyStateRef.current.active && controlsRef.current && v.mode === 'globe' && !v.moving) {
      const dist = camera.position.length() || 2.15;
      scratch.currDir.copy(camera.position).normalize();
      const flyRate = prefersReducedMotion ? 1 : Math.min(1, dt * 3.2);
      scratch.currDir.lerp(scratch.flyDir, flyRate).normalize();
      const nextDist = THREE.MathUtils.lerp(dist, flyStateRef.current.targetDist, flyRate);
      camera.position.copy(scratch.currDir).multiplyScalar(nextDist);
      controlsRef.current.update();
      if (
        scratch.currDir.distanceTo(scratch.flyDir) < 0.008 &&
        Math.abs(nextDist - flyStateRef.current.targetDist) < 0.01
      ) {
        flyStateRef.current.active = false;
      }
    }

    // 1b. Seasonal sun follows the viewer's azimuth at the month's subsolar latitude
    const sun = sunLightRef.current;
    if (sun) {
      scratch.pos.copy(camera.position);
      scratch.pos.y = 0;
      if (scratch.pos.lengthSq() < 1e-6) scratch.pos.set(0, 0, 1);
      scratch.pos.normalize();
      // Swing the sun ~46° east of the view: relief casts long readable shadows and the
      // terminator, with its city lights, stays visible on the western limb
      scratch.pos.applyAxisAngle(scratch.up, 0.8);
      const cosD = Math.cos(sunDeclinationRad);
      scratch.tangent.set(scratch.pos.x * cosD, Math.sin(sunDeclinationRad), scratch.pos.z * cosD).multiplyScalar(6);
      const flat = getFlat();
      if (flat > 0) {
        scratch.flyDir
          .copy(flatUniforms.uFlatC.value)
          .addScaledVector(scratch.up, 0.32)
          .addScaledVector(flatUniforms.uFlatE.value, -0.18)
          .normalize()
          .multiplyScalar(6);
        scratch.tangent.lerp(scratch.flyDir, flat);
      }
      if (prefersReducedMotion) sun.position.copy(scratch.tangent);
      else sun.position.lerp(scratch.tangent, Math.min(1, dt * 2.5));
      planetUniforms.uSunDir.value.copy(sun.position).normalize();
    }
    // Real sun for the map's day-and-night shadow
    realSunDirection(flatUniforms.uRealSunDir.value, activeMonth, dayNight.hourUtc);
    flatUniforms.uMapNight.value += ((dayNight.on ? 1 : 0) - flatUniforms.uMapNight.value) * Math.min(1, dt * 4);

    // 1c. Focus lantern: the pinned place, else where the pointer rests on the globe,
    // else the centre of the view. Its pool widens as the camera pulls back.
    {
      const camDist = flatState.viewDist;
      const flat = getFlat();
      let strength = 0.55;
      if (placePinDir) {
        scratch.focusTarget.copy(placePinDir);
        strength = 1;
      } else if (flat > 0.01) {
        // On the map: under the pointer, else the view centre
        let ll: [number, number] | null = null;
        if (flat > 0.99 && pointerInside.current) {
          raycaster.setFromCamera(state.pointer, camera);
          ll = rayToLatLonFlat(raycaster.ray);
          if (ll) strength = 0.9;
        }
        if (!ll && controls) {
          const x = scratch.hit.copy(controls.target).sub(flatUniforms.uFlatC.value).dot(flatUniforms.uFlatE.value);
          ll = flat > 0.99 ? planeToLatLon(x, controls.target.y) : [v.latR / DEG, v.lonR / DEG];
          // The map is evenly lit; a lantern at the view centre would only wash out the night shadow
          strength = 0;
        }
        if (ll) scratch.focusTarget.set(...latLonToVector3(ll[0], ll[1], 1));
      } else if (pointerInside.current) {
        raycaster.setFromCamera(state.pointer, camera);
        if (raycaster.ray.intersectSphere(unitSphere, scratch.hit)) {
          scratch.focusTarget.copy(scratch.hit).normalize();
          strength = 0.9;
        } else {
          scratch.focusTarget.copy(camera.position).normalize();
        }
      } else {
        scratch.focusTarget.copy(camera.position).normalize();
      }
      const fu = planetUniforms.uFocusDir.value;
      if (prefersReducedMotion) fu.copy(scratch.focusTarget);
      else fu.lerp(scratch.focusTarget, Math.min(1, dt * 7)).normalize();
      const fs = planetUniforms.uFocus;
      fs.value += (strength - fs.value) * Math.min(1, dt * 4);
      planetUniforms.uFocusRadius.value = THREE.MathUtils.clamp(0.1 + (camDist - 1.35) * 0.13, 0.1, 0.42);
      planetUniforms.uDim.value += ((isCausalIsolated ? 1 : 0) - planetUniforms.uDim.value) * Math.min(1, dt * 4);
      planetUniforms.uNightLights.value = mapLayers.nightLights ? 1 : 0;
    }

    // 3. ENSO Warm Pool Smooth Shift
    if (warmPoolRef.current && layerVisibility.ocean_currents) {
      warmPoolRef.current.position.lerp(warmPoolTargetVec, Math.min(1, dt * 1.2));
      warmPoolRef.current.position.normalize().multiplyScalar(1.011);
    }

  });

  return (
    <>
      {/* Low ambient lets real day and night show; the focus lantern keeps any spot readable */}
      <ambientLight intensity={0.2} color="#9fb4d6" />
      <hemisphereLight args={['#bcd4ff', '#0b1430', 0.22]} />
      <directionalLight ref={sunLightRef} position={[4.5, 3.2, 4.0]} intensity={2.25} color="#fff3dc" />
      <directionalLight position={[-4.0, -2.0, -3.5]} intensity={0.16} color="#3a7bd5" />
      <StarDust />

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={controlsMode === 'map' ? 0.1 : 0.06}
        enabled={controlsMode !== 'moving'}
        minDistance={controlsMode === 'map' ? 0.12 : 1.35}
        maxDistance={controlsMode === 'map' ? mapMaxDist : 4.8}
        enablePan={controlsMode === 'map'}
        enableRotate={controlsMode !== 'map'}
        screenSpacePanning
        zoomToCursor={controlsMode === 'map'}
        zoomSpeed={controlsMode === 'map' ? 1.4 : 1}
        mouseButtons={
          controlsMode === 'map'
            ? { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
            : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
        }
        touches={
          controlsMode === 'map'
            ? { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN }
            : { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }
        }
        rotateSpeed={0.65}
        onStart={() => {
          flyStateRef.current.active = false;
          viewRef.current.mapFly = null;
          // No hover hit-testing while the globe is being dragged: it is the costliest
          // thing a pointer move does, and nothing can be hovered mid-drag anyway
          r3fGet().events.enabled = false;
        }}
        onEnd={() => {
          r3fGet().events.enabled = true;
        }}
      />

      {/* Base Deterministic Blender GLB Scenes */}
      <primitive object={reliefGltf.scene} />
      <primitive object={layersGltf.scene} />
      <Suspense fallback={null}>
        <CloudLayer visible={mapLayers.clouds} dimmed={isCausalIsolated} />
      </Suspense>
      <ReferenceLines
        atlas={atlas}
        layers={mapLayers}
        morphInfluence={morphInfluence}
        elevGrid={elevGrid}
        dimmed={isCausalIsolated}
        rivers={referenceRivers}
        riverNet={riverNet}
      />
      <PlacePin latLon={placePin} morphInfluence={morphInfluence} elevGrid={elevGrid} />
      <MeasureOverlay points={measurePoints} morphInfluence={morphInfluence} elevGrid={elevGrid} />
      {lessonLine && <LessonLineOverlay line={lessonLine} morphInfluence={morphInfluence} elevGrid={elevGrid} />}
      <TradeArcs arcs={arcs} />
      <RiverFocusLines river={riverFocus} />
      <BiomeLayer on={biomesOn} focus={biomeFocus} />
      <SoilLayer on={soilsOn} />
      <OscillationLayer ensoPhase={ensoPhase} iodPhase={iodPhase} on />
      <SailLayer />
      <DeepTimeLayer ma={deepTimeMa} />
      <DistrictOutline at={districtSpot} morphInfluence={morphInfluence} elevGrid={elevGrid} />
      <StoryMarkers pins={storyPins} morphInfluence={morphInfluence} elevGrid={elevGrid} />
      <PoliticalLayer atlas={atlas} mapStyle={mapStyle} colourBy={colourBy} bloc={bloc} highlight={highlight} />
      <DetailPatchLoader />
      <SatelliteTiles pickRef={pickRef} enabled={!(viewMode === 'map' && mapStyle === 'political')} />
      <Atmosphere />

      {/* Layer 2: Interactive Tectonic Boundaries & Volcanoes */}
      <group visible={layerVisibility.tectonics}>
        <PlateBoundaries
          boundaries={geodata?.tectonic_boundaries}
          morphInfluence={morphInfluence}
          elevGrid={elevGrid}
          dimmed={isCausalIsolated}
        />
        {tectonicLines.map(({ feat, points }) => {
          // An old belt inside a plate is not a plate edge: drawn only while it is being read about
          if (OLD_BELTS.has(feat.id) && selectedNodeId !== feat.id && !(isCausalIsolated && illuminatedIds.has(feat.id))) return null;
          const illuminated = !isCausalIsolated || illuminatedIds.has(feat.id);
          const selected = selectedNodeId === feat.id;
          const isDiv = feat.physical_metrics?.boundary_type === 'divergent';
          const color = !illuminated
            ? '#334155'
            : selected
            ? '#ffffff'
            : isDiv
            ? '#f59e0b'
            : '#f87171';
          return (
            <Line
              key={feat.id}
              points={points}
              color={color}
              lineWidth={selected ? 2.8 : illuminated ? 1.6 : 0.9}
              transparent
              opacity={selected ? 0.95 : illuminated ? 0.6 : 0.16}
              onClick={(e) => {
                if (!layerVisibility.tectonics) return;
                e.stopPropagation();
                onSelectNode(feat.id);
              }}
              onPointerOver={(e) => {
                if (!layerVisibility.tectonics) return;
                e.stopPropagation();
                onHover({ title: feat.name, subtitle: 'Tectonic Boundary · Click to trace causal chain' });
              }}
              onPointerOut={() => {
                if (layerVisibility.tectonics) onHover(null);
              }}
            />
          );
        })}

        {volcanoes.length > 0 && (
          <instancedMesh
            ref={volcanoInstRef}
            args={[undefined, undefined, volcanoes.length]}
            onPointerOver={(e) => {
              if (!layerVisibility.tectonics) return;
              e.stopPropagation();
              if (typeof e.instanceId === 'number' && volcanoes[e.instanceId]) {
                const v = volcanoes[e.instanceId];
                onHover({
                  title: `${v.name} (${v.type})`,
                  subtitle: `${v.country} · ${v.elev_m} m`,
                  coords: [v.lat, v.lon],
                });
              }
            }}
            onPointerOut={() => {
              if (layerVisibility.tectonics) onHover(null);
            }}
            onClick={(e) => {
              if (!layerVisibility.tectonics) return;
              e.stopPropagation();
              onSelectNode('feat_pacific_ring_of_fire');
            }}
          >
            {/* Hover and click targets only; the glow is drawn by the soft markers */}
            <sphereGeometry args={[0.0075, 6, 4]} />
            <meshBasicMaterial visible={false} />
          </instancedMesh>
        )}
        <SoftMarkers markers={volcanoMarkers} />
      </group>

      {/* Layer 3: Coriolis Wind Belts + Dynamic ITCZ Ribbon */}
      <group visible={layerVisibility.wind_belts}>
        <Line
          points={itczPoints}
          color={
            !isCausalIsolated || illuminatedIds.has('feat_itcz') ? '#34d399' : '#334155'
          }
          lineWidth={2.2}
          transparent
          opacity={!isCausalIsolated || illuminatedIds.has('feat_itcz') ? 0.7 : 0.16}
          onClick={(e) => {
            if (!layerVisibility.wind_belts) return;
            e.stopPropagation();
            onSelectNode('feat_itcz');
          }}
          onPointerOver={(e) => {
            if (!layerVisibility.wind_belts) return;
            e.stopPropagation();
            onHover({
              title: 'Intertropical Convergence Zone (ITCZ)',
              subtitle: `${monsoonPhase} · Click for planetary mechanism`,
            });
          }}
          onPointerOut={() => {
            if (layerVisibility.wind_belts) onHover(null);
          }}
        />

        <instancedMesh
          ref={windInstRef}
          args={[undefined, undefined, windSamples.length]}
          onClick={(e) => {
            if (!layerVisibility.wind_belts) return;
            e.stopPropagation();
            onSelectNode(
              monsoonPhase === 'SW Summer Monsoon'
                ? 'feat_sw_monsoon'
                : monsoonPhase === 'NE Winter Monsoon'
                ? 'feat_ne_monsoon'
                : 'feat_hadley_cell'
            );
          }}
          onPointerOver={(e) => {
            if (!layerVisibility.wind_belts) return;
            e.stopPropagation();
            if (typeof e.instanceId === 'number' && windSamples[e.instanceId]) {
              const w = windSamples[e.instanceId];
              onHover({
                title: `Wind Vector (${w.belt.replace('_', ' ').toUpperCase()})`,
                subtitle: `Bearing ${w.bearingDeg}° · Click for causal mechanism`,
                coords: [w.lat, w.lon],
              });
            }
          }}
          onPointerOut={() => {
            if (layerVisibility.wind_belts) onHover(null);
          }}
        >
          {/* Hover and click targets only; the streaks are drawn by the soft markers */}
          <sphereGeometry args={[0.02, 6, 4]} />
          <meshBasicMaterial visible={false} />
        </instancedMesh>
        <SoftMarkers markers={windMarkers} />
        {/* A quiet shimmer drifting along the rain belt */}
        <Line
          ref={(r) => {
            itczFlowRef.current = r as unknown as Line2 | null;
          }}
          points={itczPoints}
          color="#d9fff0"
          lineWidth={1.2}
          dashed
          dashSize={0.012}
          gapSize={0.05}
          transparent
          opacity={!isCausalIsolated || illuminatedIds.has('feat_itcz') ? 0.55 : 0.1}
          raycast={() => null}
        />
      </group>

      {/* Layer 4: Ocean Currents, Advection Pulses, ENSO Warm Pool & Walker Cell */}
      <group visible={layerVisibility.ocean_currents}>
        {oceanCurrentCurves.map(({ feat, linePts }) => {
          const illuminated = !isCausalIsolated || illuminatedIds.has(feat.id);
          const selected = selectedNodeId === feat.id;
          const thermal = feat.physical_metrics?.thermal_class;
          const baseColor =
            thermal === 'warm'
              ? '#f59e0b'
              : thermal === 'cold'
              ? '#38bdf8'
              : thermal === 'deep'
              ? '#a78bfa'
              : '#34d399';
          return (
            <Line
              key={feat.id}
              points={linePts}
              color={!illuminated ? '#334155' : selected ? '#ffffff' : baseColor}
              lineWidth={selected ? 2.6 : illuminated ? 1.3 : 0.8}
              transparent
              opacity={selected ? 0.9 : illuminated ? 0.42 : 0.14}
              onClick={(e) => {
                if (!layerVisibility.ocean_currents) return;
                e.stopPropagation();
                onSelectNode(feat.id);
              }}
              onPointerOver={(e) => {
                if (!layerVisibility.ocean_currents) return;
                e.stopPropagation();
                onHover({
                  title: feat.name,
                  subtitle: `${thermal || 'seasonal'} current · Click to illuminate causal chain`,
                });
              }}
              onPointerOut={() => {
                if (layerVisibility.ocean_currents) onHover(null);
              }}
            />
          );
        })}

        <SoftMarkers markers={currentMarkers} />

        {/* ENSO warm pool: a soft, slowly rippling pool that slides with the phase */}
        <group ref={warmPoolRef} position={latLonToVector3(0, 152, 1.011)}>
          <SoftMarkers
            markers={warmPoolMarker}
            opacity={!isCausalIsolated || illuminatedIds.has('feat_enso_warm_pool') ? 1 : 0.3}
          />
          <mesh
            onClick={(e) => {
              if (!layerVisibility.ocean_currents) return;
              e.stopPropagation();
              onSelectNode('feat_enso_warm_pool');
            }}
            onPointerOver={(e) => {
              if (!layerVisibility.ocean_currents) return;
              e.stopPropagation();
              onHover({
                title: `Indo-Pacific Warm Pool (${ensoPhase.replace('_', ' ').toUpperCase()})`,
                subtitle: 'Click for ENSO thermocline causal dossier',
              });
            }}
            onPointerOut={() => {
              if (layerVisibility.ocean_currents) onHover(null);
            }}
          >
            <sphereGeometry args={[0.05, 12, 8]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        </group>

        {/* Walker Circulation 3D Overhead Loop */}
        <Line
          ref={(r) => {
            walkerRef.current = r as unknown as Line2 | null;
          }}
          points={walkerPoints}
          color={ensoPhase === 'el_nino' ? '#f87171' : '#e0d0ab'}
          lineWidth={1.6}
          dashed
          dashSize={0.02}
          gapSize={0.03}
          transparent
          opacity={!isCausalIsolated || illuminatedIds.has('feat_walker_circulation') ? 0.85 : 0.18}
          onClick={(e) => {
            if (!layerVisibility.ocean_currents) return;
            e.stopPropagation();
            onSelectNode('feat_walker_circulation');
          }}
        />
      </group>

      {/* Layer 5: Orographic Lift & Rain Shadow Barrier Markers */}
      <group visible={layerVisibility.orographic}>
        <SoftMarkers markers={orographicMarkers} />
        {orographicFeatures.map(({ key, feat }) => {
          const illuminated = !isCausalIsolated || illuminatedIds.has(feat.id);
          const active = activeOrographicBarrier === key || selectedNodeId === feat.id;
          const pts = generateCoupledCurvePoints(
            feat.anchor_coords,
            morphInfluence,
            LAYER_OFFSETS.orographic,
            elevGrid,
            8
          );
          const midCoord = feat.anchor_coords[Math.floor(feat.anchor_coords.length / 2)];
          const midPos = latLonToVector3(
            midCoord[0],
            midCoord[1],
            getCoupledRadius(midCoord[0], midCoord[1], morphInfluence, LAYER_OFFSETS.orographic + 0.008, elevGrid)
          );
          return (
            <group key={feat.id}>
              <Line
                points={pts}
                color={!illuminated ? '#334155' : active ? '#ffffff' : '#e0d0ab'}
                lineWidth={active ? 3.5 : 2.2}
                transparent
                opacity={illuminated ? 0.95 : 0.18}
                onClick={(e) => {
                  if (!layerVisibility.orographic) return;
                  e.stopPropagation();
                  onSelectOrographic(key);
                }}
              />
              <mesh
                position={midPos}
                onClick={(e) => {
                  if (!layerVisibility.orographic) return;
                  e.stopPropagation();
                  onSelectOrographic(key);
                }}
                onPointerOver={(e) => {
                  if (!layerVisibility.orographic) return;
                  e.stopPropagation();
                  onHover({
                    title: feat.name,
                    subtitle: 'Orographic Barrier · Click for 3D cross-section',
                    coords: midCoord,
                  });
                }}
                onPointerOut={() => {
                  if (layerVisibility.orographic) onHover(null);
                }}
              >
                {/* Click target only; the marker itself is a soft pin */}
                <sphereGeometry args={[0.022, 10, 8]} />
                <meshBasicMaterial visible={false} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Layer 6: Rivers, Tributaries & Upstream Tracer */}
      <group visible={layerVisibility.rivers_basins}>
        {riverLines.map(({ feat, pts }) => {
          const isTraced = activeRiverGroupIds.has(feat.id);
          const illuminated = !isCausalIsolated || illuminatedIds.has(feat.id) || isTraced;
          const selected = selectedNodeId === feat.id;
          const strahler = feat.physical_metrics?.strahler_order ?? 6;
          const width = isTraced ? 3.0 : strahler >= 8 ? 2.2 : 1.4;
          return (
            <Line
              key={feat.id}
              points={pts}
              color={
                !illuminated
                  ? '#334155'
                  : isTraced || selected
                  ? '#7dd3fc'
                  : '#0194a8'
              }
              lineWidth={width}
              transparent
              opacity={illuminated ? 0.92 : 0.18}
              onClick={(e) => {
                if (!layerVisibility.rivers_basins) return;
                e.stopPropagation();
                onSelectNode(feat.id);
              }}
              onPointerOver={(e) => {
                if (!layerVisibility.rivers_basins) return;
                e.stopPropagation();
                onHover({
                  title: feat.name,
                  subtitle: `Strahler Order ${strahler} · Click for watershed dossier`,
                });
              }}
              onPointerOut={() => {
                if (layerVisibility.rivers_basins) onHover(null);
              }}
            />
          );
        })}

        {tracedFlowPoints.map(({ id, pts }, i) => (
          <Line
            key={`flow-${id}`}
            ref={(r) => {
              tracedFlowRefs.current[i] = r as unknown as Line2 | null;
            }}
            points={pts}
            color="#e8f7ff"
            lineWidth={1.3}
            dashed
            dashSize={0.007}
            gapSize={0.035}
            transparent
            opacity={0.6}
            raycast={() => null}
          />
        ))}
      </group>

      {/* Layer 7: Mountain Passes, Straits & Historical Anchors */}
      <group visible={layerVisibility.historical_chokepoints}>
        <SoftMarkers markers={anchorMarkers} />
        {anchorPositions.map(({ anchor, pos, routePts }, ai) => {
          const illuminated = !isCausalIsolated || illuminatedIds.has(anchor.id);
          const selected = selectedNodeId === anchor.id;
          return (
            <group key={anchor.id}>
              {routePts && (
                <Line
                  ref={(r) => {
                    routeRefs.current[ai] = r as unknown as Line2 | null;
                  }}
                  points={routePts}
                  color={!illuminated ? '#334155' : selected ? '#34d399' : '#e0d0ab'}
                  lineWidth={selected ? 2.2 : 1.3}
                  dashed
                  dashSize={selected ? 0.03 : 0.018}
                  gapSize={selected ? 0.012 : 0.022}
                  transparent
                  opacity={illuminated ? 0.88 : 0.18}
                />
              )}
              <mesh
                position={pos}
                onClick={(e) => {
                  if (!layerVisibility.historical_chokepoints) return;
                  e.stopPropagation();
                  onSelectNode(anchor.id);
                }}
                onPointerOver={(e) => {
                  if (!layerVisibility.historical_chokepoints) return;
                  e.stopPropagation();
                  onHover({
                    title: anchor.title,
                    subtitle: `${anchor.anchor_type.replace('_', ' ')} · ${anchor.era_or_date} · Click to open its causal chain`,
                    coords: anchor.coords,
                  });
                }}
                onPointerOut={() => {
                  if (layerVisibility.historical_chokepoints) onHover(null);
                }}
              >
                {/* Click target only; the pin itself is a soft marker */}
                <sphereGeometry args={[0.02, 10, 8]} />
                <meshBasicMaterial visible={false} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Reasoning Engine Overlay: Ice Age -120 m LGM Shelf Bridges */}
      {seaLevelM <= -15 && (
        <group>
          {LGM_LAND_BRIDGES.filter((b) => seaLevelM <= b.exposeAtM).map((bridge) => {
            const bPos = latLonToVector3(bridge.lat, bridge.lon, 1.0 + LAYER_OFFSETS.relief_bathymetry + 0.014);
            return (
              <mesh
                key={bridge.id}
                position={bPos}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  onHover({
                    title: bridge.name,
                    subtitle: `Exposed at ${seaLevelM} m sea level · ${bridge.humanStory}`,
                    coords: [bridge.lat, bridge.lon],
                  });
                }}
                onPointerOut={() => onHover(null)}
              >
                <sphereGeometry args={[0.022, 12, 10]} />
                <meshBasicMaterial color="#e0d0ab" transparent opacity={0.55} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Reasoning Engine Overlay: Evidence-Shaded History (Approximate Reach vs Statutory Lines) */}
      {historicalEvidence && (
        <group>
          {historicalEvidence.soft_reach?.map((zone, zi) => {
            // A dashed ring for an approximate sphere of influence; it follows the globe ⇄ map morph
            const ring: [number, number][] = [];
            for (let a = 0; a <= 48; a++) {
              const ang = (a / 48) * Math.PI * 2;
              ring.push([zone.lat + Math.sin(ang) * zone.radius_deg, zone.lon + (Math.cos(ang) * zone.radius_deg) / Math.max(0.35, Math.cos((zone.lat * Math.PI) / 180))]);
            }
            const points = generateCoupledCurvePoints(ring, morphInfluence, LAYER_OFFSETS.historical_chokepoints + 0.004, elevGrid, 2);
            // A dark edge under the sand line, so it reads over pale land as well as over the sea
            return (
              <group key={`${historicalEvidence.id}-reach-${zi}`}>
                <Line points={points} color="#050b1a" lineWidth={4.4} dashed dashSize={0.02} gapSize={0.018} transparent opacity={0.55} renderOrder={5} />
                <Line points={points} color="#f0dfb6" lineWidth={2.2} dashed dashSize={0.02} gapSize={0.018} transparent opacity={0.95} renderOrder={6} />
              </group>
            );
          })}
          {historicalEvidence.treaty_polylines?.map((line, li) => (
            <Line
              key={`${historicalEvidence.id}-treaty-${li}`}
              points={generateCoupledCurvePoints(
                line,
                morphInfluence,
                LAYER_OFFSETS.historical_chokepoints + 0.005,
                elevGrid,
                8
              )}
              color="#5fc4d4"
              lineWidth={2.4}
              transparent
              opacity={0.92}
            />
          ))}
          {/* Evidence sites are drawn as named pins in the label layer (EarthSystemsGlobe) */}
        </group>
      )}
    </>
  );
}

const NO_DAY_NIGHT = { on: false, hourUtc: 12 };
const NO_POINTS: LatLon[] = [];
const NO_HIGHLIGHT: CountryHighlight = { focusIso: null, partners: [], kind: null };
const NO_ARCS: TradeArc[] = [];
const NO_LABELS: GlobeLabel[] = [];

export default function EarthGlobeCanvas(props: EarthGlobeCanvasProps) {
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const labelLayerRef = useRef<HTMLDivElement | null>(null);
  const pickRef = useRef<((ndcX: number, ndcY: number) => [number, number] | null) | null>(null);
  const labels = props.labels ?? NO_LABELS;
  const { onPickPlace } = props;
  const downAt = useRef<[number, number] | null>(null);
  const localApi = useRef<GlobeApi | null>(null);
  const apiRef = props.apiRef ?? localApi;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const api = apiRef.current;
    if (!api || e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.shiftKey ? 0.3 : 0.12;
    if (e.key === 'ArrowLeft') api.turn(-step, 0);
    else if (e.key === 'ArrowRight') api.turn(step, 0);
    else if (e.key === 'ArrowUp') api.turn(0, step);
    else if (e.key === 'ArrowDown') api.turn(0, -step);
    else if (e.key === '+' || e.key === '=') api.zoom(0.75);
    else if (e.key === '-' || e.key === '_') api.zoom(1.33);
    else if (e.key === 'Enter' || e.key === ' ') {
      const c = api.centre();
      if (c && onPickPlace) onPickPlace(c[0], c[1]);
    } else return;
    e.preventDefault();
  };

  // Start already facing the opening region instead of flying in from the North Atlantic
  const initialCameraPosition = useMemo<[number, number, number]>(() => {
    const [lat, lon] = props.cameraTargetLatLon ?? [20, 78];
    const v = new THREE.Vector3(...latLonToVector3(lat, lon, 1)).normalize();
    const portrait = typeof window !== 'undefined' && window.innerWidth < window.innerHeight * 0.8;
    v.multiplyScalar(portrait ? 3.3 : 2.55);
    return [v.x, v.y, v.z];
    // Only the first target matters for the initial camera
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Biomes: name the biome under the pointer and brighten it, without re-rendering the scene
  const biomeChipRef = useRef<HTMLDivElement | null>(null);
  const biomeDataRef = useRef<BiomeData | null>(null);
  const biomeRaf = useRef(0);
  const biomesOn = props.biomesOn ?? false;
  useEffect(() => {
    if (!biomesOn) {
      planetUniforms.uBiomeHover.value = 0;
      if (biomeChipRef.current) biomeChipRef.current.style.opacity = '0';
      return;
    }
    let cancelled = false;
    loadBiomes()
      .then((d) => {
        if (!cancelled) biomeDataRef.current = d;
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [biomesOn]);
  const hideBiomeChip = () => {
    planetUniforms.uBiomeHover.value = 0;
    if (biomeChipRef.current) biomeChipRef.current.style.opacity = '0';
  };
  useEffect(() => () => cancelAnimationFrame(biomeRaf.current), []);

  // Move the tooltip with the pointer without re-rendering the scene
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const tip = tooltipRef.current;
    const wrap = wrapperRef.current;
    if (!tip || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const flipX = x > rect.width - 260;
    const place = `translate(${flipX ? x - 16 : x + 16}px, ${y + 16}px) translateX(${flipX ? '-100%' : '0'})`;
    tip.style.transform = place;
    if (!biomesOn) return;
    // Over a panel, or dragging the globe: no readout
    const overCanvas = (e.target as HTMLElement).tagName === 'CANVAS';
    if (!overCanvas || e.buttons !== 0 || hoverInfo) {
      hideBiomeChip();
      return;
    }
    const nx = (x / rect.width) * 2 - 1;
    const ny = -(y / rect.height) * 2 + 1;
    cancelAnimationFrame(biomeRaf.current);
    biomeRaf.current = requestAnimationFrame(() => {
      const chip = biomeChipRef.current;
      const hit = pickRef.current?.(nx, ny);
      const b = hit ? biomeAt(biomeDataRef.current, hit[0], hit[1]) : null;
      if (!chip || !b) {
        hideBiomeChip();
        return;
      }
      planetUniforms.uBiomeHover.value = b.biome.num;
      const [sw, name, eco] = Array.from(chip.children) as HTMLElement[];
      sw.style.background = b.biome.colour;
      name.textContent = b.biome.short;
      eco.textContent = b.ecoregion;
      chip.style.transform = place;
      chip.style.opacity = '1';
    });
  };

  return (
    <div
      ref={wrapperRef}
      data-testid="earth-globe-canvas"
      onPointerMove={handlePointerMove}
      onPointerLeave={hideBiomeChip}
      onPointerDown={(e) => {
        downAt.current = [e.clientX, e.clientY];
      }}
      onClickCapture={(e) => {
        // Drawing or guessing: any click that was not a drag picks the ground under it
        if (!props.pickEveryClick || !onPickPlace || !pickRef.current || !wrapperRef.current) return;
        const d = downAt.current;
        if (d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 5) return;
        const rect = wrapperRef.current.getBoundingClientRect();
        const hit = pickRef.current(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
        if (!hit) return;
        e.stopPropagation();
        onPickPlace(hit[0], hit[1]);
      }}
      className="relative w-full h-full overflow-hidden select-none bg-[radial-gradient(ellipse_at_50%_45%,#0b1d3d_0%,#071630_38%,#050b1a_72%)]"
    >
      <div
        id="globe-view"
        data-testid="globe-view"
        role="application"
        tabIndex={0}
        aria-label={props.viewMode === 'map' ? 'World map' : 'Globe'}
        aria-describedby="globe-view-keys"
        onKeyDown={handleKeyDown}
        className="group absolute inset-0 outline-none"
      >
        <WebGLErrorBoundary onError={props.onWebGLError} fallback={props.fallbackUI}>
          <Canvas
            dpr={[1, 2]}
            camera={{ position: initialCameraPosition, fov: 42, near: 0.05, far: 50 }}
            gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
            onPointerMissed={(e) => {
              // A click that hit no interactive line or marker: read the ground under it
              if (props.pickEveryClick || !onPickPlace || !pickRef.current || !wrapperRef.current) return;
              const rect = wrapperRef.current.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
              const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
              const hit = pickRef.current(x, y);
              if (hit) onPickPlace(hit[0], hit[1]);
            }}
            onCreated={({ gl }) => {
              gl.setClearColor(0x000000, 0);
              if (!gl.getContext()) {
                props.onWebGLError('WebGL rendering context could not be initialized.');
              }
            }}
          >
            <Suspense fallback={null}>
              <GlobeScene
                geodata={props.geodata}
                layerVisibility={props.layerVisibility}
                morphInfluence={props.morphInfluence}
                activeMonth={props.activeMonth}
                ensoPhase={props.ensoPhase}
                iodPhase={props.iodPhase ?? 'neutral'}
                activeOrographicBarrier={props.activeOrographicBarrier}
                activeRiverKey={props.activeRiverKey}
                selectedNodeId={props.selectedNodeId}
                illuminatedIds={props.illuminatedIds}
                cameraTargetLatLon={props.cameraTargetLatLon}
                cameraDistance={props.cameraDistance ?? null}
                flyNonce={props.flyNonce}
                onSelectNode={props.onSelectNode}
                onSelectOrographic={props.onSelectOrographic}
                onGlbLoaded={props.onGlbLoaded}
                onHover={setHoverInfo}
                atlas={props.atlas ?? null}
                mapLayers={props.mapLayers}
                placePin={props.placePin ?? null}
                pickRef={pickRef}
              apiRef={apiRef}
              coveredBelow={props.coveredBelow}
              coveredRight={props.coveredRight}
                viewMode={props.viewMode ?? 'globe'}
                mapProjection={props.mapProjection ?? 'equirect'}
                dayNight={props.dayNight ?? NO_DAY_NIGHT}
                measurePoints={props.measurePoints ?? NO_POINTS}
                lessonLine={props.lessonLine ?? null}
                deepTimeMa={props.deepTimeMa ?? null}
                districtSpot={props.districtSpot ?? null}
                mapStyle={props.mapStyle ?? 'physical'}
                colourBy={props.colourBy ?? 'countries'}
                bloc={props.bloc ?? 'asean'}
                highlight={props.highlight ?? NO_HIGHLIGHT}
                arcs={props.arcs ?? NO_ARCS}
                riverNet={props.riverNet ?? null}
                riverFocus={props.riverFocus ?? null}
                biomesOn={props.biomesOn ?? false}
                biomeFocus={props.biomeFocus ?? 0}
                soilsOn={props.soilsOn ?? false}
                storyPins={props.storyPins ?? EMPTY_STORY}
                seaLevelM={props.seaLevelM ?? 0}
                historicalEvidence={props.historicalEvidence ?? null}
              />
            </Suspense>
            <LabelProjector labels={labels} layerRef={labelLayerRef} />
          </Canvas>
        </WebGLErrorBoundary>
        {/* Keyboard use: a ring round the view, and a cross on the spot Enter will read */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden group-focus-visible:block">
          <div className="absolute inset-[3px] rounded-[10px] border-2 border-[#e0d0ab]" />
          <svg viewBox="0 0 40 40" style={{ top: `${50 - (props.coveredBelow ?? 0) * 50}%`, left: `${50 - (props.coveredRight ?? 0) * 50}%` }} className="absolute w-10 h-10 -translate-x-1/2 -translate-y-1/2" fill="none">
            <path d="M20 3v11M20 26v11M3 20h11M26 20h11" stroke="#050b1a" strokeWidth="5" strokeLinecap="round" />
            <path d="M20 3v11M20 26v11M3 20h11M26 20h11" stroke="#e0d0ab" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      </div>
      <p id="globe-view-keys" className="sr-only">
        Arrow keys turn it, plus and minus zoom, and Enter reads the place under the cross in the middle.
      </p>

      <GlobeLabelLayer labels={labels} layerRef={labelLayerRef} onSelectNode={props.onSelectNode} onSelectRiver={props.onSelectRiver} onOpenConcept={props.onOpenConcept} />

      {/* Edge vignette keeps HUD panels legible without glass */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(5,11,26,0.55)_100%)]"
      />

      {/* Biomes: what grows under the pointer */}
      <div
        ref={biomeChipRef}
        aria-hidden="true"
        data-testid="biome-hover-readout"
        style={{ opacity: 0 }}
        className="pointer-events-none absolute left-0 top-0 z-30 w-max max-w-[260px] grid grid-cols-[12px_1fr] gap-x-2 items-center px-3 py-2 rounded-[8px] bg-[#071630]/92 border border-[rgba(224,208,171,0.25)] shadow-[0_8px_24px_rgba(0,0,0,0.35)] motion-safe:transition-opacity motion-safe:duration-200"
      >
        <span className="w-3 h-3 rounded-[3px]" />
        <span className="font-sans text-[13px] font-semibold text-[#f4ecd8]" />
        <span className="col-start-2 font-serif text-[13px] leading-snug text-[#b5c1d1]" />
      </div>

      {/* Cursor-anchored hover card */}
      <div
        ref={tooltipRef}
        role="tooltip"
        aria-hidden={!hoverInfo}
        className={`pointer-events-none absolute left-0 top-0 z-30 w-max max-w-[240px] px-3 py-2 bg-[#071630] border border-[rgba(224,208,171,0.3)] ${
          hoverInfo ? 'opacity-100' : 'opacity-0'
        } motion-safe:transition-opacity motion-safe:duration-150`}
      >
        {hoverInfo &&
          (() => {
            const parts = hoverInfo.subtitle.split(' · ');
            const action = parts.find((part) => /^Click/i.test(part));
            const meta = parts.filter((part) => part !== action).join(' · ');
            return (
              <>
                {meta && (
                  <div className="font-sans text-[12px] text-[#8fa0b8] truncate">
                    {meta}
                  </div>
                )}
                <div className="font-serif text-[16px] leading-snug text-[#f4ecd8] mt-0.5">{hoverInfo.title}</div>
                {(action || hoverInfo.coords) && (
                  <div className="text-[12px] text-[#b5c1d1] mt-1">
                    {hoverInfo.coords
                      ? `${hoverInfo.coords[0].toFixed(1)}°, ${hoverInfo.coords[1].toFixed(1)}°`
                      : ''}
                    {hoverInfo.coords && action ? ' · ' : ''}
                    {action}
                  </div>
                )}
              </>
            );
          })()}
      </div>
    </div>
  );
}
