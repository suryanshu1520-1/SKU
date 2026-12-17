import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { latLonToVector3 } from './geoMath';
import { morphLatLon } from './globeFlat';
import { loadWinds, windAt, type WindField } from './sailing';
import { sailStore, useSailMission } from './sailSession';

const D2R = Math.PI / 180;
const R_TRAIL = 1.007;
const R_ARROW = 1.005;

function toVec(lat: number, lon: number, r: number) {
  const [x, y, z] = latLonToVector3(lat, lon, r);
  return new THREE.Vector3(x, y, z);
}

/** Wind arrows over the voyage's sea, for one month, from the real monthly means. */
function buildArrows(f: WindField, month: number, box: [number, number, number, number]): THREE.BufferGeometry {
  const [latMin, latMax, lonMin, lonMax] = box;
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  for (let lat = latMin; lat <= latMax; lat += 5) {
    for (let lon = lonMin; lon <= lonMax; lon += 5) {
      const { u, v } = windAt(f, month, lat, lon);
      const sp = Math.hypot(u, v);
      if (sp < 0.4) continue;
      const len = Math.min(4.2, 0.9 + sp * 0.38); // degrees
      const ex = (u / sp) * len;
      const ny = (v / sp) * len;
      const cos = Math.max(0.2, Math.cos(lat * D2R));
      const tail: [number, number] = [lat - ny / 2, lon - ex / 2 / cos];
      const head: [number, number] = [lat + ny / 2, lon + ex / 2 / cos];
      // Arrowhead: two short strokes swept back from the tip
      const back = 0.32 * len;
      const ang = Math.atan2(ny, ex);
      const wing = (s: number): [number, number] => [
        head[0] - back * Math.sin(ang + s * 0.5),
        head[1] - (back * Math.cos(ang + s * 0.5)) / cos,
      ];
      const segs: [number, number][][] = [[tail, head], [head, wing(1)], [head, wing(-1)]];
      // Stronger winds read warmer
      c.set(sp > 7 ? '#f4ecd8' : sp > 4 ? '#cfd8e3' : '#8fa0b8');
      for (const [a, b] of segs) {
        const va = toVec(a[0], a[1], R_ARROW);
        const vb = toVec(b[0], b[1], R_ARROW);
        pos.push(va.x, va.y, va.z, vb.x, vb.y, vb.z);
        col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

function ringGeometry(lat: number, lon: number, radiusKm: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const dDeg = radiusKm / 111.2;
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    pts.push(toVec(lat + dDeg * Math.cos(a), lon + (dDeg * Math.sin(a)) / Math.max(0.2, Math.cos(lat * D2R)), R_TRAIL));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

/**
 * The voyage on the globe: wind arrows for the month under the ship, the wake behind it,
 * the harbour to reach, and the ship itself. Lines follow the globe-to-map morph by the
 * scene-wide patch; the ship is placed with morphLatLon and opts out of that patch.
 */
export default function SailLayer() {
  const mission = useSailMission();
  const [winds, setWinds] = useState<WindField | null>(null);
  const [month, setMonth] = useState(1);
  const trailLen = useRef(-1);
  const shipRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const nrm = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    if (!mission || winds) return;
    let alive = true;
    loadWinds()
      .then((w) => alive && setWinds(w))
      .catch((e) => console.warn('[globe] winds load warning:', e));
    return () => {
      alive = false;
    };
  }, [mission, winds]);

  // Redraw the arrows only when the calendar month under the ship changes
  useEffect(() => {
    setMonth(sailStore.get().month);
    return sailStore.subscribe(() => {
      const m = sailStore.get().month;
      setMonth((prev) => (prev === m ? prev : m));
    });
  }, []);

  const arrows = useMemo(() => (mission && winds ? buildArrows(winds, month, mission.windBox) : null), [mission, winds, month]);
  const target = useMemo(() => (mission ? ringGeometry(mission.target.lat, mission.target.lon, mission.target.radiusKm) : null), [mission]);
  const trailLine = useMemo(() => {
    const l = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.95, depthWrite: false }));
    l.renderOrder = 5;
    return l;
  }, []);
  useEffect(() => () => {
    trailLine.geometry.dispose();
    (trailLine.material as THREE.Material).dispose();
  }, [trailLine]);
  useEffect(() => () => arrows?.dispose(), [arrows]);
  useEffect(() => () => target?.dispose(), [target]);

  useFrame(({ clock, camera }) => {
    const s = sailStore.get().state;
    if (!mission || !s) return;
    if (s.trail.length !== trailLen.current) {
      trailLen.current = s.trail.length;
      const pts = [[mission.start.lat, mission.start.lon] as [number, number], ...s.trail, [s.lat, s.lon] as [number, number]].map(([a, b]) => toVec(a, b, R_TRAIL));
      // A buffer cannot grow in place, so each new stretch of wake gets a fresh geometry
      const old = trailLine.geometry;
      trailLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
      old.dispose();
    }
    const ship = shipRef.current;
    if (ship) {
      morphLatLon(tmp, s.lat * D2R, s.lon * D2R, 1.009, nrm);
      ship.position.copy(tmp);
      ship.lookAt(tmp.clone().add(nrm));
      const facing = nrm.dot(camera.position.clone().sub(tmp).normalize());
      ship.visible = facing > -0.05;
    }
    if (haloRef.current) {
      const k = 1 + 0.25 * Math.sin(clock.elapsedTime * 2.2);
      haloRef.current.scale.setScalar(k);
    }
  });

  if (!mission) return null;
  return (
    <group name="sail-layer">
      {arrows && (
        <lineSegments geometry={arrows} renderOrder={4}>
          <lineBasicMaterial vertexColors transparent opacity={0.7} depthWrite={false} />
        </lineSegments>
      )}
      {target && (
        <line>
          <primitive object={target} attach="geometry" />
          <lineBasicMaterial color="#5fc4d4" transparent opacity={0.95} />
        </line>
      )}
      <primitive object={trailLine} />
      <group ref={shipRef} userData={{ tarkNoFlat: true }}>
        <mesh renderOrder={6}>
          <circleGeometry args={[0.011, 24]} />
          <meshBasicMaterial color="#fbbf24" depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={haloRef} renderOrder={5}>
          <ringGeometry args={[0.014, 0.02, 32]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.45} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}
