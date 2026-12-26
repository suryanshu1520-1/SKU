import { useEffect, useMemo, useState } from 'react';
import { Line } from '@react-three/drei';
import { findDistrict } from '../../data/earth-systems/districts';
import { getTerrainDelta, latLonToVector3, type ElevGrid } from './geoMath';

/** A quiet line round the Indian district being read. Draws nothing elsewhere. */
export default function DistrictOutline({ at, morphInfluence, elevGrid }: { at: [number, number] | null; morphInfluence: number; elevGrid: ElevGrid | null }) {
  const [shape, setShape] = useState<number[][] | null>(null);
  const lat = at?.[0];
  const lon = at?.[1];

  useEffect(() => {
    let alive = true;
    setShape(null);
    if (lat === undefined || lon === undefined) return;
    findDistrict(lat, lon)
      .then((f) => alive && setShape(f?.rings ?? null))
      .catch((e) => console.warn('[globe] districts load warning:', e));
    return () => {
      alive = false;
    };
  }, [lat, lon]);

  const rings = useMemo(() => {
    if (!shape) return null;
    return shape.map((r) => {
      const pts: [number, number, number][] = [];
      for (let i = 0; i < r.length; i += 2) {
        pts.push(latLonToVector3(r[i + 1], r[i], 1.0 + Math.max(0, getTerrainDelta(r[i + 1], r[i], morphInfluence, elevGrid)) + 0.003));
      }
      pts.push(pts[0]);
      return pts;
    });
  }, [shape, morphInfluence, elevGrid]);

  if (!rings) return null;
  return (
    <>
      {rings.map((pts, i) => (
        <Line key={i} points={pts} color="#e0d0ab" lineWidth={2.2} transparent opacity={0.9} raycast={() => null} />
      ))}
    </>
  );
}
