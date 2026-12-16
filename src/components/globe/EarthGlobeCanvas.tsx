import React, {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Line, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type {
  EarthSystemLayer,
  HistoricalAnchor,
  SpatialFeature,
} from '../../types/earthSystems';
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
  type GlobeGeodata,
} from './geoMath';
import type { EnsoPhase, RiverTraceKey } from './GlobeControlDock';
import { RIVER_TRACE_CONFIG } from './GlobeControlDock';
import type { OrographicBarrierKey } from './OrographicCrossSection';
import { BARRIER_FEATURE_IDS } from './OrographicCrossSection';
import type { GlobeLabel } from './globeLenses';
import type { Atlas, MapLayerKey } from './globeAtlas';
import { DEFAULT_MAP_LAYERS } from './globeAtlas';
import { DetailPatchLoader,
  Atmosphere,
  CloudLayer,
  PlacePin,
  ReferenceLines,
  applyPlanetShading,
  planetUniforms,
  useSurfaceMask,
} from './globeSurface';

// Configure local-first Draco decoder before loading any GLB
useGLTF.setDecoderPath('/assets/draco/');
useGLTF.preload('/assets/globe/earth_relief.glb');
useGLTF.preload('/assets/globe/earth_layers.glb');

export interface HoverInfo {
  title: string;
  subtitle: string;
  coords?: [number, number];
}

interface EarthGlobeCanvasProps {
  geodata: GlobeGeodata | null;
  layerVisibility: Record<EarthSystemLayer, boolean>;
  morphInfluence: number;
  activeMonth: number;
  ensoPhase: EnsoPhase;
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
  mapLayers?: Record<MapLayerKey, boolean>;
  /** Pinned place being read, if any. */
  placePin?: [number, number] | null;
  /** Click on bare ground or sea: read that place. */
  onPickPlace?: (lat: number, lon: number) => void;
}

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
 * Projects map labels onto the screen every other frame, hides the ones on the far side or
 * outside their zoom band, and drops lower-priority labels that would collide. Writes straight
 * to the DOM so the React tree never re-renders while the globe turns.
 */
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
        return new THREE.Vector3(x, y, z);
      }),
    [labels]
  );
  const widths = useRef<Map<string, [number, number]>>(new Map());
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), c: new THREE.Vector3(), placed: [] as number[] }), []);
  const tick = useRef(0);

  useEffect(() => {
    widths.current.clear();
  }, [labels]);

  useFrame(() => {
    tick.current += 1;
    if (tick.current % 2 === 1) return;
    const root = layerRef.current;
    if (!root) return;
    const dist = camera.position.length();
    const placed = tmp.placed;
    placed.length = 0;

    for (let i = 0; i < labels.length; i++) {
      const el = root.children[i] as HTMLElement | undefined;
      if (!el) continue;
      const l = labels[i];
      const p = points[i];
      let visible = !(l.maxDist && dist > l.maxDist) && !(l.minDist && dist < l.minDist);
      let facing = 0;

      if (visible) {
        tmp.c.copy(camera.position).sub(p).normalize();
        facing = tmp.c.dot(tmp.v.copy(p).normalize());
        if (facing < 0.2) visible = false;
      }

      if (visible) {
        tmp.v.copy(p).project(camera);
        const x = (tmp.v.x * 0.5 + 0.5) * size.width;
        const y = (-tmp.v.y * 0.5 + 0.5) * size.height;
        let wh = widths.current.get(l.key);
        if (!wh) {
          wh = [el.offsetWidth || l.text.length * 7 + 16, el.offsetHeight || 20];
          widths.current.set(l.key, wh);
        }
        const x0 = l.kind === 'city' ? x - 4 : x - wh[0] / 2;
        const y0 = y - wh[1] / 2;
        const x1 = x0 + wh[0];
        const y1 = y0 + wh[1];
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
          el.style.transform = `translate3d(${x0.toFixed(1)}px, ${y0.toFixed(1)}px, 0)`;
          const fade = Math.min(1, (facing - 0.2) * 5);
          el.style.opacity = String(l.state === 'dimmed' ? fade * 0.3 : fade);
        }
      }

      const want = visible ? 'visible' : 'hidden';
      if (el.style.visibility !== want) el.style.visibility = want;
    }
  });

  return null;
}

const LABEL_CLASS: Record<GlobeLabel['kind'], string> = {
  ocean: 'font-serif italic text-[15px] tracking-[0.04em] text-[#8fb3d9]/75',
  sea: 'font-serif italic text-[13px] text-[#9cc2e4]/75',
  lake: 'font-serif italic text-[12px] text-[#9cd0ee]/80',
  continent: 'font-sans text-[12px] font-medium tracking-[0.32em] text-[#e0d0ab]/50',
  country: 'font-sans text-[12px] font-semibold uppercase tracking-[0.14em] text-[#f4ecd8]/85',
  state: 'font-sans text-[11px] font-medium uppercase tracking-[0.1em] text-[#e0d0ab]/70',
  region: 'font-serif italic text-[13px] tracking-[0.03em] text-[#e6c98f]/85',
  city: 'font-sans text-[12px] text-[#eef2f7]',
  graticule: 'font-sans text-[11px] font-medium text-[#f0c987]/80',
  feature: '',
};

function GlobeLabelLayer({
  labels,
  layerRef,
  onSelectNode,
}: {
  labels: GlobeLabel[];
  layerRef: React.RefObject<HTMLDivElement | null>;
  onSelectNode: (nodeId: string) => void;
}) {
  return (
    <div ref={layerRef} className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-label="Map labels">
      {labels.map((l) => {
        const base = 'absolute left-0 top-0 whitespace-nowrap will-change-transform [visibility:hidden]';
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
        if (l.kind !== 'feature' || !l.nodeId) {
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
            onClick={() => onSelectNode(l.nodeId as string)}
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
}

interface GlobeSceneProps {
  geodata: GlobeGeodata | null;
  layerVisibility: Record<EarthSystemLayer, boolean>;
  morphInfluence: number;
  activeMonth: number;
  ensoPhase: EnsoPhase;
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
}

function GlobeScene({
  geodata,
  layerVisibility,
  morphInfluence,
  activeMonth,
  ensoPhase,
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
}: GlobeSceneProps) {
  const reliefGltf = useGLTF('/assets/globe/earth_relief.glb');
  const layersGltf = useGLTF('/assets/globe/earth_layers.glb');
  const { camera, size, gl, raycaster } = useThree();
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

  // Trigger fly-to whenever cameraTargetLatLon or flyNonce changes
  useEffect(() => {
    if (!cameraTargetLatLon) return;
    const [lat, lon] = cameraTargetLatLon;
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
  const volcanoes = useMemo(() => (geodata?.volcanoes ?? []).slice(0, 650), [geodata]);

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
      scratch.color.set(isDimmed ? '#475569' : '#f87171');
      inst.setColorAt(i, scratch.color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }, [volcanoes, morphInfluence, elevGrid, isCausalIsolated, illuminatedIds, layerVisibility.tectonics, scratch]);

  // ── Layer 3: Coriolis, ITCZ Ribbon & Monsoon Winds ─────────────────────────
  const itczPoints = useMemo(() => {
    const pts: [number, number, number][] = [];
    for (let lon = -180; lon <= 180; lon += 6) {
      const lat = getItczLatitude(lon, activeMonth);
      pts.push(latLonToVector3(lat, lon, 1.0 + LAYER_OFFSETS.wind_belts));
    }
    return pts;
  }, [activeMonth]);

  const windSamples = useMemo(() => generateWindFieldSamples(activeMonth), [activeMonth]);
  const windInstRef = useRef<THREE.InstancedMesh | null>(null);
  const [zoomScale, setZoomScale] = useState(1);
  useFrame(() => {
    const z = Math.round(THREE.MathUtils.clamp((camera.position.length() - 1) / 1.2, 0.3, 1.2) * 10) / 10;
    if (z !== zoomScale) setZoomScale(z);
  });

  useEffect(() => {
    const inst = windInstRef.current;
    if (!inst) return;
    const windIlluminated =
      !isCausalIsolated ||
      illuminatedIds.has('feat_itcz') ||
      illuminatedIds.has('feat_hadley_cell') ||
      illuminatedIds.has('feat_sw_monsoon') ||
      illuminatedIds.has('feat_ne_monsoon');

    for (let i = 0; i < windSamples.length; i++) {
      const w = windSamples[i];
      const r = 1.0 + LAYER_OFFSETS.wind_belts;
      const [px, py, pz] = latLonToVector3(w.lat, w.lon, r);
      const bearingRad = (w.bearingDeg * Math.PI) / 180;
      const dLat = Math.cos(bearingRad) * 1.5;
      const dLon = (Math.sin(bearingRad) * 1.5) / Math.max(0.25, Math.cos((w.lat * Math.PI) / 180));
      const [nx, ny, nz] = latLonToVector3(w.lat + dLat, w.lon + dLon, r);

      scratch.pos.set(px, py, pz);
      scratch.tangent.set(nx - px, ny - py, nz - pz).normalize();
      scratch.quat.setFromUnitVectors(scratch.up, scratch.tangent);
      const scaleMul = (windIlluminated ? 1.0 : 0.45) * w.strength * zoomScale;
      scratch.scale.set(scaleMul, scaleMul, scaleMul);
      scratch.mat4.compose(scratch.pos, scratch.quat, scratch.scale);
      inst.setMatrixAt(i, scratch.mat4);

      if (!windIlluminated) {
        scratch.color.set('#334155');
      } else if (w.belt === 'monsoon_sw') {
        scratch.color.set('#34d399');
      } else if (w.belt === 'monsoon_ne') {
        scratch.color.set('#38bdf8');
      } else if (w.belt === 'westerly') {
        scratch.color.set('#e0d0ab');
      } else if (w.belt === 'polar') {
        scratch.color.set('#a78bfa');
      } else {
        scratch.color.set('#0194a8');
      }
      inst.setColorAt(i, scratch.color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }, [windSamples, isCausalIsolated, illuminatedIds, layerVisibility.wind_belts, scratch, zoomScale]);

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
      const linePts = vecs.map((v) => [v.x, v.y, v.z] as [number, number, number]);
      return { feat, curve, linePts };
    });
  }, [morphInfluence]);

  const PULSES_PER_CURRENT = 5;
  const totalCurrentPulses = oceanCurrentCurves.length * PULSES_PER_CURRENT;
  const currentPulseInstRef = useRef<THREE.InstancedMesh | null>(null);
  const warmPoolRef = useRef<THREE.Mesh | null>(null);

  const monsoonPhase = getMonsoonPhase(activeMonth);
  const isSomaliReversed = monsoonPhase === 'NE Winter Monsoon';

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
  const riverPulseInstRef = useRef<THREE.InstancedMesh | null>(null);
  const RIVER_PULSES_PER_BRANCH = 4;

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

  // ── Zero-Allocation 60 FPS Animation Loop ──────────────────────────────────
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;

    // 1. Non-fighting camera fly-to
    if (flyStateRef.current.active && controlsRef.current) {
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
      if (prefersReducedMotion) sun.position.copy(scratch.tangent);
      else sun.position.lerp(scratch.tangent, Math.min(1, dt * 2.5));
      planetUniforms.uSunDir.value.copy(sun.position).normalize();
    }

    // 1c. Focus lantern: the pinned place, else where the pointer rests on the globe,
    // else the centre of the view. Its pool widens as the camera pulls back.
    {
      const camDist = camera.position.length();
      let strength = 0.55;
      if (placePinDir) {
        scratch.focusTarget.copy(placePinDir);
        strength = 1;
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

    // 2. Ocean Current InstancedMesh Flow Pulses
    const cInst = currentPulseInstRef.current;
    if (cInst && layerVisibility.ocean_currents) {
      let idx = 0;
      for (let c = 0; c < oceanCurrentCurves.length; c++) {
        const { feat, curve } = oceanCurrentCurves[c];
        const thermal = feat.physical_metrics?.thermal_class ?? 'neutral';
        const isSomali = feat.id === 'feat_somali_current';
        const isHumboldt = feat.id === 'feat_humboldt_current';
        const dirSign = isSomali && isSomaliReversed ? -1 : 1;
        const speedMul =
          isHumboldt && ensoPhase === 'la_nina'
            ? 1.45
            : isHumboldt && ensoPhase === 'el_nino'
            ? 0.55
            : 1.0;

        const illuminated = !isCausalIsolated || illuminatedIds.has(feat.id);
        const pulseScale = illuminated ? (isHumboldt && ensoPhase === 'la_nina' ? 1.25 : 1.0) : 0.45;

        if (!illuminated) {
          scratch.color.set('#334155');
        } else if (isSomali) {
          scratch.color.set(isSomaliReversed ? '#38bdf8' : '#34d399');
        } else if (thermal === 'warm') {
          scratch.color.set('#f59e0b');
        } else if (thermal === 'cold') {
          scratch.color.set('#38bdf8');
        } else if (thermal === 'deep') {
          scratch.color.set('#a78bfa');
        } else {
          scratch.color.set('#e0d0ab');
        }

        for (let p = 0; p < PULSES_PER_CURRENT; p++) {
          const base = p / PULSES_PER_CURRENT;
          const rawT = base + elapsed * 0.14 * speedMul * dirSign;
          const u = ((rawT % 1) + 1) % 1;
          curve.getPointAt(u, scratch.pos);
          curve.getTangentAt(u, scratch.tangent);
          if (dirSign < 0) scratch.tangent.negate();
          scratch.quat.setFromUnitVectors(scratch.up, scratch.tangent);
          scratch.scale.set(pulseScale, pulseScale, pulseScale);
          scratch.mat4.compose(scratch.pos, scratch.quat, scratch.scale);
          cInst.setMatrixAt(idx, scratch.mat4);
          cInst.setColorAt(idx, scratch.color);
          idx++;
        }
      }
      cInst.instanceMatrix.needsUpdate = true;
      if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
    }

    // 3. ENSO Warm Pool Smooth Shift
    if (warmPoolRef.current && layerVisibility.ocean_currents) {
      warmPoolRef.current.position.lerp(warmPoolTargetVec, Math.min(1, dt * 4.0));
      warmPoolRef.current.position.normalize().multiplyScalar(1.011);
    }

    // 4. River Upstream Tracer Pulses (Mouth -> Stem -> Tributaries -> Headwaters)
    const rInst = riverPulseInstRef.current;
    if (rInst && layerVisibility.rivers_basins && tracedRiverCurves.length > 0) {
      let rIdx = 0;
      const maxSlots = tracedRiverCurves.length * RIVER_PULSES_PER_BRANCH;
      for (let b = 0; b < tracedRiverCurves.length; b++) {
        const { curve } = tracedRiverCurves[b];
        for (let p = 0; p < RIVER_PULSES_PER_BRANCH; p++) {
          const u = ((p / RIVER_PULSES_PER_BRANCH + elapsed * 0.28) % 1 + 1) % 1;
          curve.getPointAt(u, scratch.pos);
          scratch.quat.identity();
          const pulse = 0.85 + 0.35 * Math.sin(elapsed * 6 + p);
          scratch.scale.set(pulse, pulse, pulse);
          scratch.mat4.compose(scratch.pos, scratch.quat, scratch.scale);
          rInst.setMatrixAt(rIdx, scratch.mat4);
          rIdx++;
        }
      }
      rInst.count = maxSlots;
      rInst.instanceMatrix.needsUpdate = true;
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
        dampingFactor={0.06}
        minDistance={1.35}
        maxDistance={4.8}
        enablePan={false}
        rotateSpeed={0.65}
        onStart={() => {
          flyStateRef.current.active = false;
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
      />
      <PlacePin latLon={placePin} morphInfluence={morphInfluence} elevGrid={elevGrid} />
      <DetailPatchLoader />
      <Atmosphere />

      {/* Layer 2: Interactive Tectonic Boundaries & Volcanoes */}
      <group visible={layerVisibility.tectonics}>
        {tectonicLines.map(({ feat, points }) => {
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
              lineWidth={selected ? 3.2 : illuminated ? 2.0 : 1.0}
              transparent
              opacity={illuminated ? 0.92 : 0.18}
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
            <coneGeometry args={[0.006, 0.015, 5]} />
            <meshStandardMaterial roughness={0.4} metalness={0.1} />
          </instancedMesh>
        )}
      </group>

      {/* Layer 3: Coriolis Wind Belts + Dynamic ITCZ Ribbon */}
      <group visible={layerVisibility.wind_belts}>
        <Line
          points={itczPoints}
          color={
            !isCausalIsolated || illuminatedIds.has('feat_itcz') ? '#34d399' : '#334155'
          }
          lineWidth={2.5}
          transparent
          opacity={!isCausalIsolated || illuminatedIds.has('feat_itcz') ? 0.9 : 0.18}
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
          {/* Slim, unlit arrows read as wind direction instead of scattered solid shapes */}
          <coneGeometry args={[0.0055, 0.034, 6]} />
          <meshBasicMaterial transparent opacity={0.82} toneMapped={false} />
        </instancedMesh>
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
              lineWidth={selected ? 3.2 : illuminated ? 1.8 : 0.9}
              transparent
              opacity={illuminated ? 0.85 : 0.18}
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

        {totalCurrentPulses > 0 && (
          <instancedMesh
            ref={currentPulseInstRef}
            args={[undefined, undefined, totalCurrentPulses]}
            raycast={() => null}
          >
            <coneGeometry args={[0.008, 0.022, 5]} />
            <meshBasicMaterial />
          </instancedMesh>
        )}

        {/* ENSO Warm Pool Glow Sphere */}
        <mesh
          ref={warmPoolRef}
          position={latLonToVector3(0, 152, 1.011)}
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
          <sphereGeometry args={[0.048, 16, 12]} />
          <meshBasicMaterial
            color={ensoPhase === 'el_nino' ? '#f87171' : ensoPhase === 'la_nina' ? '#f59e0b' : '#fbbf24'}
            transparent
            opacity={!isCausalIsolated || illuminatedIds.has('feat_enso_warm_pool') ? 0.42 : 0.12}
          />
        </mesh>

        {/* Walker Circulation 3D Overhead Loop */}
        <Line
          points={walkerPoints}
          color={ensoPhase === 'el_nino' ? '#f87171' : '#e0d0ab'}
          lineWidth={2.0}
          dashed
          dashSize={0.03}
          gapSize={0.02}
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
                <octahedronGeometry args={[active ? 0.022 : 0.015, 0]} />
                <meshStandardMaterial
                  color={!illuminated ? '#475569' : active ? '#34d399' : '#e0d0ab'}
                  emissive={!illuminated ? '#000000' : active ? '#34d399' : '#e0d0ab'}
                  emissiveIntensity={active ? 0.8 : 0.35}
                />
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

        {tracedRiverCurves.length > 0 && (
          <instancedMesh
            key={`river-pulses-${activeRiverKey ?? 'none'}`}
            ref={riverPulseInstRef}
            args={[undefined, undefined, tracedRiverCurves.length * RIVER_PULSES_PER_BRANCH]}
            raycast={() => null}
          >
            <sphereGeometry args={[0.011, 10, 10]} />
            <meshBasicMaterial color="#7dd3fc" />
          </instancedMesh>
        )}
      </group>

      {/* Layer 7: Mountain Passes, Straits & Historical Anchors */}
      <group visible={layerVisibility.historical_chokepoints}>
        {anchorPositions.map(({ anchor, pos, routePts }) => {
          const illuminated = !isCausalIsolated || illuminatedIds.has(anchor.id);
          const selected = selectedNodeId === anchor.id;
          const isPass = anchor.anchor_type === 'mountain_pass';
          const pinColor = !illuminated
            ? '#475569'
            : selected
            ? '#34d399'
            : isPass
            ? '#e0d0ab'
            : '#0194a8';
          return (
            <group key={anchor.id}>
              {routePts && (
                <Line
                  points={routePts}
                  color={!illuminated ? '#334155' : selected ? '#34d399' : '#e0d0ab'}
                  lineWidth={selected ? 2.6 : 1.4}
                  dashed={!selected}
                  dashSize={0.025}
                  gapSize={0.015}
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
                <sphereGeometry args={[selected ? 0.021 : 0.014, 14, 12]} />
                <meshStandardMaterial
                  color={pinColor}
                  emissive={pinColor}
                  emissiveIntensity={selected ? 0.95 : illuminated ? 0.45 : 0.05}
                  roughness={0.25}
                  metalness={0.2}
                />
              </mesh>
            </group>
          );
        })}
      </group>
    </>
  );
}

export default function EarthGlobeCanvas(props: EarthGlobeCanvasProps) {
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const labelLayerRef = useRef<HTMLDivElement | null>(null);
  const pickRef = useRef<((ndcX: number, ndcY: number) => [number, number] | null) | null>(null);
  const labels = props.labels ?? [];
  const { onPickPlace } = props;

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

  // Move the tooltip with the pointer without re-rendering the scene
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const tip = tooltipRef.current;
    const wrap = wrapperRef.current;
    if (!tip || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const flipX = x > rect.width - 260;
    tip.style.transform = `translate(${flipX ? x - 16 : x + 16}px, ${y + 16}px) translateX(${flipX ? '-100%' : '0'})`;
  };

  return (
    <div
      ref={wrapperRef}
      data-testid="earth-globe-canvas"
      onPointerMove={handlePointerMove}
      className="relative w-full h-full overflow-hidden select-none bg-[radial-gradient(ellipse_at_50%_45%,#0b1d3d_0%,#071630_38%,#050b1a_72%)]"
    >
      <WebGLErrorBoundary onError={props.onWebGLError} fallback={props.fallbackUI}>
        <Canvas
          dpr={[1, 2]}
          camera={{ position: initialCameraPosition, fov: 42, near: 0.05, far: 50 }}
          gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
          onPointerMissed={(e) => {
            // A click that hit no interactive line or marker: read the ground under it
            if (!onPickPlace || !pickRef.current || !wrapperRef.current) return;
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
              mapLayers={props.mapLayers ?? DEFAULT_MAP_LAYERS}
              placePin={props.placePin ?? null}
              pickRef={pickRef}
            />
          </Suspense>
          <LabelProjector labels={labels} layerRef={labelLayerRef} />
        </Canvas>
      </WebGLErrorBoundary>

      <GlobeLabelLayer labels={labels} layerRef={labelLayerRef} onSelectNode={props.onSelectNode} />

      {/* Edge vignette keeps HUD panels legible without glass */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(5,11,26,0.55)_100%)]"
      />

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
