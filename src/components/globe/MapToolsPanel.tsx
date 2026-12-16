import { useMemo, useState } from 'react';
import { ChevronDown, Ruler, SunMoon, X } from 'lucide-react';
import { MAP_PROJECTIONS, type MapProjection } from './globeFlat';
import { BLOCS, BLOC_BY_KEY, UNSHADED_MEMBERS } from './globeBlocs';
import type { MapStyle, PoliticalColourBy } from './globePolitical';
import { compassPoint, formatKm, formatMinutes, measure, type LatLon } from './globeMeasure';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';

function clock(h: number) {
  const m = Math.round((((h % 24) + 24) % 24) * 60);
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function Switch({
  on,
  onToggle,
  testId,
  icon,
  label,
  hint,
}: {
  on: boolean;
  onToggle: () => void;
  testId: string;
  icon: React.ReactNode;
  label: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      data-testid={testId}
      onClick={onToggle}
      className={`w-full min-h-11 px-2 -mx-2 rounded-[7px] flex items-center gap-3 text-left hover:bg-[rgba(224,208,171,0.06)] cursor-pointer ${focusRing}`}
    >
      <span
        aria-hidden="true"
        className={`w-8 h-8 shrink-0 rounded-[7px] inline-flex items-center justify-center motion-safe:transition-colors ${
          on ? 'bg-[#e0d0ab] text-[#050b1a]' : 'bg-[#0a2148] text-[#5fc4d4]'
        }`}
      >
        {icon}
      </span>
      <span className="flex-1 min-w-0">
        <span className={`block font-sans text-[14px] ${on ? 'text-[#f4ecd8] font-semibold' : 'text-[#dfe6ef]'}`}>{label}</span>
        <span className="block font-sans text-[12px] text-[#8fa0b8]">{hint}</span>
      </span>
    </button>
  );
}

export interface MapToolsPanelProps {
  mode: 'globe' | 'map';
  projection: MapProjection;
  onChangeProjection: (p: MapProjection) => void;
  activeMonth: number;
  dayNight: { on: boolean; hourUtc: number };
  onChangeDayNight: (next: { on: boolean; hourUtc: number }) => void;
  measureActive: boolean;
  measurePoints: LatLon[];
  onToggleMeasure: () => void;
  onClearMeasure: () => void;
  mapStyle: MapStyle;
  onChangeMapStyle: (s: MapStyle) => void;
  colourBy: PoliticalColourBy;
  onChangeColourBy: (c: PoliticalColourBy) => void;
  bloc: string;
  onChangeBloc: (key: string) => void;
  /** Snap the day-and-night line to this moment (real month and UTC time). */
  onNow: () => void;
}

/**
 * Tools that only a flat map can teach: how projections bend the world, where the sun is up
 * right now, and why the shortest route looks curved. On the globe only an open measurement
 * is shown, so the student can compare the same line on both.
 */
export default function MapToolsPanel(props: MapToolsPanelProps) {
  const { mode, projection, dayNight, measurePoints, measureActive } = props;
  // Open on desktop; on a phone it starts folded so the map stays visible
  const [open, setOpen] = useState(
    () => typeof window === 'undefined' || typeof window.matchMedia !== 'function' || window.matchMedia('(min-width: 768px)').matches
  );
  const proj = MAP_PROJECTIONS.find((p) => p.key === projection) ?? MAP_PROJECTIONS[0];
  const stats = useMemo(
    () => (measurePoints.length === 2 ? measure(measurePoints[0], measurePoints[1]) : null),
    [measurePoints]
  );

  const measureBody = measureActive && (
    <div data-testid="measure-readout" className="mt-1 mb-1 rounded-[8px] bg-[#050b1a] border border-[rgba(95,196,212,0.25)] p-3">
      {!stats ? (
        <p className="font-sans text-[13px] text-[#b5c1d1]">
          {measurePoints.length === 0 ? 'Click a place to start the line.' : 'Now click a second place.'}
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 font-sans text-[13px]">
            <dt className="text-[#8fa0b8] pt-px">
              <span aria-hidden="true" className="inline-block w-3 h-[2px] align-middle mr-1.5 bg-[#f4ecd8]" />
              Shortest
            </dt>
            <dd className="text-[#f4ecd8]">
              <span className="font-semibold">{formatKm(stats.greatCircleKm)}</span>
              <span className="block text-[12px] text-[#8fa0b8]">
                Great circle, setting off {Math.round(stats.bearingDeg)}° {compassPoint(stats.bearingDeg)}
              </span>
            </dd>
            <dt className="text-[#8fa0b8] pt-px">
              <span aria-hidden="true" className="inline-block w-3 h-0 align-middle mr-1.5 border-t-2 border-dashed border-[#5fc4d4]" />
              One bearing
            </dt>
            <dd className="text-[#f4ecd8]">
              <span className="font-semibold">{formatKm(stats.rhumbKm)}</span>
              <span className="block text-[12px] text-[#8fa0b8]">
                Rhumb line, {Math.round(stats.rhumbBearingDeg)}° {compassPoint(stats.rhumbBearingDeg)} all the way
                {stats.rhumbKm > stats.greatCircleKm * 1.005
                  ? ` · ${Math.round((stats.rhumbKm / stats.greatCircleKm - 1) * 100)}% longer`
                  : ''}
              </span>
            </dd>
            <dt className="text-[#8fa0b8]">Sun time</dt>
            <dd className="text-[#f4ecd8]">
              <span className="font-semibold">{formatMinutes(stats.solarMinutes)} apart</span>
              <span className="block text-[12px] text-[#8fa0b8]">
                {Math.abs(stats.dLonDeg).toFixed(1)}° of longitude × 4 minutes a degree
              </span>
            </dd>
          </dl>
          <p className="mt-2.5 font-serif text-[14px] leading-snug text-[#dfe6ef]">
            {mode === 'globe'
              ? 'On the globe the solid line is the straight one: it is the shortest way over a sphere.'
              : projection === 'mercator'
              ? 'On Mercator the dashed line is straight, so a single compass course works; the true shortest route bows towards the pole.'
              : 'On a flat map the shortest route looks curved. Switch to the globe and it straightens out.'}
          </p>
        </>
      )}
      {measurePoints.length > 0 && (
        <button
          type="button"
          onClick={props.onClearMeasure}
          className={`mt-2 h-8 px-2 -ml-2 rounded-[6px] text-[13px] text-[#e0d0ab] hover:bg-[rgba(224,208,171,0.08)] inline-flex items-center gap-1 cursor-pointer ${focusRing}`}
        >
          <X className="w-3 h-3" aria-hidden="true" />
          Clear the line
        </button>
      )}
    </div>
  );

  if (mode === 'globe') {
    if (!measureActive) return null;
    return (
      <div data-testid="map-tools-panel" className="w-[300px] max-w-full rounded-[10px] bg-[#071630] border border-[rgba(224,208,171,0.2)] p-3 shadow-[0_16px_40px_rgba(0,0,0,0.4)]">
        <div className="flex items-center justify-between gap-2">
          <p className="font-sans text-[13px] font-semibold text-[#f4ecd8] inline-flex items-center gap-2">
            <Ruler className="w-4 h-4 text-[#5fc4d4]" aria-hidden="true" />
            Measuring
          </p>
          <button
            type="button"
            onClick={props.onToggleMeasure}
            className={`h-8 px-2 rounded-[6px] text-[13px] text-[#e0d0ab] hover:bg-[rgba(224,208,171,0.08)] cursor-pointer ${focusRing}`}
          >
            Done
          </button>
        </div>
        {measureBody}
      </div>
    );
  }

  return (
    <div
      data-testid="map-tools-panel"
      className="w-[316px] max-w-full rounded-[10px] bg-[#071630] border border-[rgba(224,208,171,0.2)] shadow-[0_16px_40px_rgba(0,0,0,0.4)]"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`w-full h-11 px-3 flex items-center justify-between gap-2 rounded-[10px] cursor-pointer ${focusRing}`}
      >
        <span className="font-sans text-[13px] font-semibold text-[#f4ecd8]">
          Map tools
          {!open && (
            <span className="font-normal text-[#8fa0b8]">
              {' '}
              · {props.mapStyle === 'political' ? 'Political' : 'Physical'} · {proj.label}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#8fa0b8] motion-safe:transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="px-3 pb-3">
          <p className="font-sans text-[12px] text-[#8fa0b8] mb-1.5">Map style</p>
          <div role="group" aria-label="Map style" className="grid grid-cols-2 gap-1 p-1 rounded-[8px] bg-[#050b1a]">
            {(
              [
                ['physical', 'Geographical'],
                ['political', 'Political'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={props.mapStyle === k}
                data-testid={`map-style-${k}`}
                onClick={() => props.onChangeMapStyle(k)}
                className={`h-9 rounded-[6px] font-sans text-[13px] cursor-pointer motion-safe:transition-colors ${focusRing} ${
                  props.mapStyle === k ? 'bg-[#e0d0ab] text-[#050b1a] font-semibold' : 'text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[#0a2148]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {props.mapStyle === 'political' && (
            <div className="mt-2.5">
              <div role="group" aria-label="Colour countries by" className="flex items-center gap-1.5 font-sans text-[13px]">
                <span className="text-[#8fa0b8] mr-1">Colour by</span>
                {(
                  [
                    ['countries', 'Countries'],
                    ['groupings', 'Groupings'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={props.colourBy === k}
                    data-testid={`map-colour-${k}`}
                    onClick={() => props.onChangeColourBy(k)}
                    className={`h-8 px-2.5 rounded-full cursor-pointer ${focusRing} ${
                      props.colourBy === k ? 'bg-[#0a2148] text-[#f4ecd8] font-semibold ring-1 ring-[#e0d0ab]/50' : 'text-[#b5c1d1] hover:text-[#f4ecd8]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {props.colourBy === 'countries' ? (
                <p className="mt-2 font-sans text-[12px] text-[#8fa0b8]">
                  Neighbours never share a colour. India’s states and UTs are coloured one by one.
                </p>
              ) : (
                <>
                  <div role="group" aria-label="Grouping" className="mt-2 flex flex-wrap gap-1">
                    {BLOCS.map((b) => (
                      <button
                        key={b.key}
                        type="button"
                        aria-pressed={props.bloc === b.key}
                        data-testid={`map-bloc-${b.key}`}
                        onClick={() => props.onChangeBloc(b.key)}
                        className={`h-7 px-2.5 rounded-full font-sans text-[12px] cursor-pointer ${focusRing} ${
                          props.bloc === b.key ? 'bg-[#e0d0ab] text-[#050b1a] font-semibold' : 'bg-[#050b1a] text-[#b5c1d1] hover:text-[#f4ecd8]'
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                  {BLOC_BY_KEY[props.bloc] && (
                    <div data-testid="map-bloc-note" className="mt-2.5 rounded-[8px] bg-[#050b1a] p-2.5">
                      <p className="font-sans text-[13px] font-semibold text-[#f4ecd8]">
                        {BLOC_BY_KEY[props.bloc].full} · {BLOC_BY_KEY[props.bloc].members.length} members
                      </p>
                      <p className="mt-1 font-sans text-[12px] text-[#8fa0b8]">
                        {BLOC_BY_KEY[props.bloc].founded} · {BLOC_BY_KEY[props.bloc].seat}
                      </p>
                      {BLOC_BY_KEY[props.bloc].members.some((m) => UNSHADED_MEMBERS[m]) && (
                        <p className="mt-1 font-sans text-[12px] text-[#8fa0b8]">
                          Too small to shade at this scale:{' '}
                          {BLOC_BY_KEY[props.bloc].members
                            .filter((m) => UNSHADED_MEMBERS[m])
                            .map((m) => UNSHADED_MEMBERS[m])
                            .join(', ')}
                        </p>
                      )}
                      <p className="mt-1.5 font-serif text-[14px] leading-snug text-[#dfe6ef]">
                        <span className="font-sans text-[12px] font-semibold text-[#eca058]">India · </span>
                        {BLOC_BY_KEY[props.bloc].india}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          <div className="my-3 h-px bg-[rgba(224,208,171,0.12)]" />
          <p className="font-sans text-[12px] text-[#8fa0b8] mb-1.5">Flatten the world as</p>
          <div role="group" aria-label="Map projection" className="grid grid-cols-3 gap-1 p-1 rounded-[8px] bg-[#050b1a]">
            {MAP_PROJECTIONS.map((p) => {
              const on = p.key === projection;
              return (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={on}
                  data-testid={`map-projection-${p.key}`}
                  onClick={() => props.onChangeProjection(p.key)}
                  className={`h-9 rounded-[6px] font-sans text-[13px] cursor-pointer motion-safe:transition-colors ${focusRing} ${
                    on ? 'bg-[#e0d0ab] text-[#050b1a] font-semibold' : 'text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[#0a2148]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <dl className="mt-2.5 space-y-1.5 font-sans text-[13px] leading-snug">
            <div>
              <dt className="inline text-[#e0d0ab] font-semibold">Keeps </dt>
              <dd className="inline text-[#dfe6ef]">{proj.keeps}</dd>
            </div>
            <div>
              <dt className="inline text-[#8fa0b8] font-semibold">Bends </dt>
              <dd className="inline text-[#b5c1d1]">{proj.bends}</dd>
            </div>
          </dl>

          <div className="my-3 h-px bg-[rgba(224,208,171,0.12)]" />

          <Switch
            on={dayNight.on}
            testId="map-tool-daynight"
            onToggle={() => props.onChangeDayNight({ ...dayNight, on: !dayNight.on })}
            icon={<SunMoon className="w-4 h-4" aria-hidden="true" />}
            label="Day and night"
            hint={`Where the sun is up, mid-${MONTHS[(props.activeMonth - 1 + 12) % 12]}`}
          />
          {dayNight.on && (
            <div className="mt-1 mb-2 pl-11">
              <label htmlFor="map-daynight-hour" className="flex items-baseline justify-between font-sans text-[13px]">
                <span className="text-[#f4ecd8] font-semibold">{clock(dayNight.hourUtc)} UTC</span>
                <span className="text-[#8fa0b8]">{clock(dayNight.hourUtc + 5.5)} in India</span>
              </label>
              <button
                type="button"
                data-testid="map-daynight-now"
                onClick={props.onNow}
                className={`mt-1 h-7 px-2.5 rounded-full bg-[#050b1a] font-sans text-[12px] text-[#e0d0ab] hover:text-[#f4ecd8] cursor-pointer ${focusRing}`}
              >
                Now
              </button>
              <input
                id="map-daynight-hour"
                data-testid="map-daynight-hour"
                type="range"
                min={0}
                max={24}
                step={0.25}
                value={dayNight.hourUtc}
                onChange={(e) => props.onChangeDayNight({ on: true, hourUtc: Number(e.target.value) })}
                className="w-full mt-1.5 accent-[#e0d0ab] cursor-pointer"
              />
              <p className="font-sans text-[12px] text-[#8fa0b8]">
                {props.activeMonth >= 5 && props.activeMonth <= 8
                  ? 'Northern summer: the Arctic stays lit all day, Antarctica stays dark.'
                  : props.activeMonth >= 11 || props.activeMonth <= 2
                  ? 'Northern winter: the Arctic stays dark, Antarctica gets the midnight sun.'
                  : 'Near an equinox: day and night are close to equal everywhere.'}
              </p>
            </div>
          )}

          <Switch
            on={measureActive}
            testId="map-tool-measure"
            onToggle={props.onToggleMeasure}
            icon={<Ruler className="w-4 h-4" aria-hidden="true" />}
            label="Measure a route"
            hint="Shortest path, compass course and time difference"
          />
          {measureBody}
        </div>
      )}
    </div>
  );
}
