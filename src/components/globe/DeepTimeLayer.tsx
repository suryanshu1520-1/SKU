import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { latLonToVector3 } from './geoMath';
import { loadDeepTimePlates, type DeepTimePlatesData } from '../../data/earth-systems/timeLadderSeries';

// Above the tallest exaggerated relief, so old coastlines never sink into today's mountains
const R = 1.022;

function coastGeometry(rings: number[][]): THREE.BufferGeometry {
  const pos: number[] = [];
  for (const ring of rings) {
    for (let i = 0; i + 3 < ring.length; i += 2) {
      const [ax, ay, az] = latLonToVector3(ring[i + 1], ring[i], R);
      const [bx, by, bz] = latLonToVector3(ring[i + 3], ring[i + 2], R);
      pos.push(ax, ay, az, bx, by, bz);
    }
    // Close the ring
    if (ring.length >= 6) {
      const n = ring.length;
      const [ax, ay, az] = latLonToVector3(ring[n - 1], ring[n - 2], R);
      const [bx, by, bz] = latLonToVector3(ring[1], ring[0], R);
      pos.push(ax, ay, az, bx, by, bz);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

/**
 * Deep Time: the coastlines of a chosen age, reconstructed by GPlates (Müller et al. 2022),
 * drawn over today's globe, with a soft glow where India was then.
 */
export default function DeepTimeLayer({ ma }: { ma: number | null }) {
  const [data, setData] = useState<DeepTimePlatesData | null>(null);
  const mat = useRef<THREE.LineBasicMaterial>(null);
  const glow = useRef<THREE.Mesh>(null);

  useEffect(() => {
    if (ma === null || data) return;
    let alive = true;
    loadDeepTimePlates()
      .then((d) => alive && setData(d))
      .catch((e) => console.warn('[globe] deep time load warning:', e));
    return () => {
      alive = false;
    };
  }, [ma, data]);

  const stop = data && ma !== null ? data.stops.find((s) => s.ma === ma) ?? null : null;
  const geom = useMemo(() => (stop ? coastGeometry(stop.coastline_rings) : null), [stop]);
  useEffect(() => () => geom?.dispose(), [geom]);

  const india = useMemo(() => {
    if (!stop) return null;
    const [lat, lon] = stop.india_lat_lon_approx;
    const p = new THREE.Vector3(...latLonToVector3(lat, lon, R + 0.002));
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.clone().normalize());
    return { p, q };
  }, [stop]);

  // A slow breath, so the old world reads as a layer apart from today's map
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (mat.current) mat.current.opacity = 0.78 + 0.14 * Math.sin(t * 1.1);
    if (glow.current) glow.current.scale.setScalar(1 + 0.12 * Math.sin(t * 1.6));
  });

  if (!geom || !india) return null;
  return (
    <group userData={{ tarkNoFlat: true }}>
      <lineSegments geometry={geom} raycast={() => null}>
        <lineBasicMaterial ref={mat} color="#fbbf24" transparent opacity={0.85} depthWrite={false} />
      </lineSegments>
      <mesh ref={glow} position={india.p} quaternion={india.q} raycast={() => null}>
        <circleGeometry args={[0.035, 40]} />
        <meshBasicMaterial color="#eca058" transparent opacity={0.45} depthWrite={false} />
      </mesh>
    </group>
  );
}
