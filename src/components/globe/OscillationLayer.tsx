import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { latLonToVector3 } from './geoMath';
import { OSC_REGIONS, regionTone, type IodPhase, type OscRegion } from '../../data/earth-systems/oscillations';
import type { EnsoPhase } from './GlobeControlDock';

const WARM = new THREE.Color('#f87171');
const COOL = new THREE.Color('#38bdf8');
/** How far past the box edge the shading fades out, in degrees: no hard frontier on the sea. */
const FADE = 7;

function smooth(e0: number, e1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** A lat/lon patch with full colour inside the index box and alpha fading to nothing around it. */
function buildPatch(r: OscRegion, color: THREE.Color): THREE.BufferGeometry {
  const lat0 = r.latMin - FADE;
  const lat1 = r.latMax + FADE;
  const lon0 = r.lonMin - FADE;
  const lon1 = r.lonMax + FADE;
  const nx = Math.max(8, Math.round((lon1 - lon0) / 1.5));
  const ny = Math.max(6, Math.round((lat1 - lat0) / 1.5));
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= ny; j++) {
    const lat = lat0 + ((lat1 - lat0) * j) / ny;
    for (let i = 0; i <= nx; i++) {
      const lon = lon0 + ((lon1 - lon0) * i) / nx;
      const [x, y, z] = latLonToVector3(lat, lon, 1.006);
      pos.push(x, y, z);
      // Distance outside the box (0 inside), softened so the corners are round
      const dx = Math.max(r.lonMin - lon, 0, lon - r.lonMax);
      const dy = Math.max(r.latMin - lat, 0, lat - r.latMax);
      const d = Math.hypot(dx, dy);
      const a = 0.5 * (1 - smooth(0, FADE, d));
      col.push(color.r, color.g, color.b, a);
    }
  }
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const c = a + nx + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  return g;
}

/**
 * Shades the ENSO and IOD index regions warm or cool for the phases on the dial. These are the
 * regions the indices are measured over, coloured by the sign of the anomaly that defines the
 * phase: a teaching diagram, not a measured temperature map (the readout says so).
 */
export default function OscillationLayer({ ensoPhase, iodPhase, on }: { ensoPhase: EnsoPhase; iodPhase: IodPhase; on: boolean }) {
  const matRef = useRef<THREE.MeshBasicMaterial[]>([]);
  const patches = useMemo(() => {
    return OSC_REGIONS.map((r) => {
      const tone = regionTone(r.id, ensoPhase, iodPhase);
      if (!tone) return null;
      return { id: r.id as string, geometry: buildPatch(r, tone === "warm" ? WARM : COOL) };
    }).filter((p): p is { id: string; geometry: THREE.BufferGeometry } => p !== null);
  }, [ensoPhase, iodPhase]);

  // A slow breath so the patches read as living water, not stickers
  useFrame(({ clock }) => {
    const k = 0.82 + 0.18 * Math.sin(clock.elapsedTime * 1.4);
    for (const m of matRef.current) if (m) m.opacity = k;
  });

  if (!on || patches.length === 0) return null;
  return (
    <group name="oscillation-regions">
      {patches.map((p, i) => (
        <mesh key={`${p.id}-${ensoPhase}-${iodPhase}`} geometry={p.geometry} renderOrder={3}>
          <meshBasicMaterial
            ref={(m) => {
              if (m) matRef.current[i] = m;
            }}
            vertexColors
            transparent
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}
