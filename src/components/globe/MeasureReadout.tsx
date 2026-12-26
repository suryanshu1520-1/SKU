import type { ReactNode } from 'react';
import { compassPoint, formatKm, formatMinutes, measure, type LatLon } from './globeMeasure';

function Row({ name, line, value, children }: { name: string; line?: string; value: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-[#b5c1d1]">
        {line && <span aria-hidden="true" className={`inline-block w-3 mr-1.5 align-middle border-t-2 ${line}`} />}
        {name}
      </dt>
      <dd className="text-[#b5c1d1]">
        <span className="font-semibold text-[#f4ecd8]">{value}</span>, {children}
      </dd>
    </>
  );
}

/** What the measured line says. It has no box of its own: whoever shows it supplies one. */
export default function MeasureReadout({ points, brief = false }: { points: LatLon[]; /** One line, where the strip already explains it and the route needs the room. */ brief?: boolean }) {
  const stats = points.length === 2 ? measure(points[0], points[1]) : null;
  const longer = stats ? Math.round((stats.rhumbKm / stats.greatCircleKm - 1) * 100) : 0;
  return (
    <div data-testid="measure-readout" className="font-sans text-[13px] leading-snug text-[#dfe6ef]">
      {!stats ? (
        <p>{points.length === 0 ? 'Tap two places to measure.' : 'Now tap the second place.'}</p>
      ) : brief ? (
        <p>
          <span className="font-semibold text-[#f4ecd8]">{formatKm(stats.greatCircleKm)}</span> by the shortest route, <span className="font-semibold text-[#f4ecd8]">{formatKm(stats.rhumbKm)}</span> on one bearing
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <Row name="Shortest" line="border-[#f4ecd8]" value={formatKm(stats.greatCircleKm)}>
              great circle, setting off {Math.round(stats.bearingDeg)}° {compassPoint(stats.bearingDeg)}
            </Row>
            <Row name="One bearing" line="border-dashed border-[#5fc4d4]" value={formatKm(stats.rhumbKm)}>
              rhumb line, {Math.round(stats.rhumbBearingDeg)}° {compassPoint(stats.rhumbBearingDeg)} all the way
              {longer >= 1 && `, ${longer}% longer`}
            </Row>
            <Row name="Sun time" value={`${formatMinutes(stats.solarMinutes)} apart`}>
              {Math.abs(stats.dLonDeg).toFixed(1)}° of longitude × 4 minutes a degree
            </Row>
          </dl>
          <p className="mt-1.5">On a flat map the shortest route looks curved. On the globe it straightens out.</p>
        </>
      )}
    </div>
  );
}
