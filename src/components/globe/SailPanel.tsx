import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Pause, Play, RotateCcw, RotateCw } from 'lucide-react';
import { SOURCES } from '../../data/earth-systems/sources';
import { VOYAGES, type VoyageMission } from '../../data/earth-systems/voyages';
import {
  NO_GO_DEG,
  bearingTo,
  compassName,
  distanceKm,
  loadWinds,
  pointOfSailName,
  stepVoyage,
  windAt,
  windFrom,
  type WindField,
} from './sailing';
import { monthForDay, sailStore, useSailSession } from './sailSession';
import { LinkedText } from './conceptLinks';
import { focusRing, linkButton, mainButton, PanelShell, plainButton } from './globeUi';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function SourceLinks({ ids }: { ids: string[] }) {
  const rows = ids.map((id) => SOURCES[id]).filter(Boolean);
  if (!rows.length) return null;
  return (
    <ul className="mt-2">
      {rows.map((s) => (
        <li key={s.id} className="font-sans text-[12px] leading-snug text-[#a3b1c4]">
          {s.url ? (
            <a href={s.url} target="_blank" rel="noreferrer" className={`min-h-11 inline-flex items-center gap-1 hover:text-[#dfe6ef] hover:underline underline-offset-2 ${focusRing}`}>
              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
              {s.publisher}
            </a>
          ) : (
            <span className="min-h-11 inline-flex items-center">{s.publisher}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Compass: the wind's no-go wedge in red, the wind arrow, and the ship's heading. Drag to steer. */
function Compass({ heading, windFromDeg, windSpeed, onSteer }: { heading: number; windFromDeg: number | null; windSpeed: number; onSteer: (deg: number) => void }) {
  const ref = useRef<SVGSVGElement | null>(null);
  const S = 168;
  const C = S / 2;
  const R = 70;
  const pt = (deg: number, r: number): [number, number] => [C + r * Math.sin((deg * Math.PI) / 180), C - r * Math.cos((deg * Math.PI) / 180)];
  const pick = (x: number, y: number) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const dx = ((x - box.left) / box.width) * S - C;
    const dy = ((y - box.top) / box.height) * S - C;
    const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    onSteer(Math.round(((deg + 360) % 360) / 5) * 5);
  };
  const wedge = (() => {
    if (windFromDeg === null) return null;
    const [ax, ay] = pt(windFromDeg - NO_GO_DEG, R);
    const [bx, by] = pt(windFromDeg + NO_GO_DEG, R);
    return `M ${C} ${C} L ${ax} ${ay} A ${R} ${R} 0 0 1 ${bx} ${by} Z`;
  })();
  const [hx, hy] = pt(heading, R - 8);
  const [tx, ty] = pt(heading + 180, 18);
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${S} ${S}`}
      data-testid="sail-compass"
      role="img"
      aria-label={`Heading ${compassName(heading)} (${heading}°). Drag to steer.`}
      className="w-[168px] h-[168px] shrink-0 touch-none cursor-pointer select-none"
      onPointerDown={(e) => {
        (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
        pick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (e.buttons & 1) pick(e.clientX, e.clientY);
      }}
    >
      <circle cx={C} cy={C} r={R} fill="#050b1a" stroke="rgba(224,208,171,0.25)" strokeWidth={1.5} />
      {wedge && <path d={wedge} fill="#f87171" opacity={0.22} />}
      {['N', 'E', 'S', 'W'].map((n, i) => {
        const [x, y] = pt(i * 90, R + 9);
        return (
          <text key={n} x={x} y={y + 4} textAnchor="middle" className="font-sans" fontSize={13} fill="#b5c1d1">
            {n}
          </text>
        );
      })}
      {windFromDeg !== null && windSpeed > 0.2 && (
        <g opacity={0.9}>
          {/* Wind arrow: enters from where it blows from */}
          {(() => {
            const [ax, ay] = pt(windFromDeg, R - 4);
            const [bx, by] = pt(windFromDeg, R - 30);
            const [l1x, l1y] = pt(windFromDeg + 9, R - 22);
            const [l2x, l2y] = pt(windFromDeg - 9, R - 22);
            return (
              <>
                <line x1={ax} y1={ay} x2={bx} y2={by} stroke="#cfd8e3" strokeWidth={2.5} strokeLinecap="round" />
                <path d={`M ${l1x} ${l1y} L ${bx} ${by} L ${l2x} ${l2y}`} fill="none" stroke="#cfd8e3" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
              </>
            );
          })()}
        </g>
      )}
      <line x1={tx} y1={ty} x2={hx} y2={hy} stroke="#fbbf24" strokeWidth={3} strokeLinecap="round" style={{ transition: 'all 160ms ease-out' }} />
      <circle cx={hx} cy={hy} r={6} fill="#fbbf24" stroke="#050b1a" strokeWidth={2} />
      <circle cx={C} cy={C} r={4} fill="#f4ecd8" />
    </svg>
  );
}

interface SailPanelProps {
  isSea: (lat: number, lon: number) => boolean;
  onFly: (lat: number, lon: number) => void;
  onClose: () => void;
  onOpenConcept?: (id: string) => void;
  /** Start straight into this voyage (from a phenomenon's Show me). */
  initialVoyageId?: string | null;
  /** Something is being read over the voyage: the ship waits. */
  away?: boolean;
}

/**
 * "Sail it yourself": pick a voyage, steer with the compass, and let the real monthly winds
 * decide how far you get. The lesson (the volta do mar) is discovered, then explained.
 */
export default function SailPanel({ isSea, onFly, onClose, onOpenConcept, initialVoyageId, away = false }: SailPanelProps) {
  const session = useSailSession();
  const { mission, state, readout } = session;
  const [winds, setWinds] = useState<WindField | null>(null);
  const [speed, setSpeed] = useState<1 | 3>(1);
  const [showHint, setShowHint] = useState(false);
  const lastFly = useRef<[number, number] | null>(null);
  const top = useRef<HTMLDivElement | null>(null);

  // Choosing, sailing and arriving each start from their own top. The button that led there has
  // gone, so focus would be lost with it.
  const stage = state?.status === 'arrived' ? 'arrived' : (mission?.id ?? 'choose');
  const lastStage = useRef(stage);
  useEffect(() => {
    if (lastStage.current === stage) return;
    lastStage.current = stage;
    if (document.activeElement === document.body) top.current?.focus({ preventScroll: true });
    if (top.current?.parentElement) top.current.parentElement.scrollTop = 0;
  }, [stage]);

  useEffect(() => {
    let alive = true;
    loadWinds()
      .then((w) => alive && setWinds(w))
      .catch((e) => console.warn('[globe] winds load warning:', e));
    return () => {
      alive = false;
    };
  }, []);

  // Leaving the panel ends the voyage
  useEffect(() => () => sailStore.set({ mission: null, state: null, readout: null }), []);

  const begin = useCallback(
    (m: VoyageMission) => {
      setShowHint(false);
      sailStore.set({
        mission: m,
        month: m.startMonth,
        readout: null,
        state: { lat: m.start.lat, lon: m.start.lon, heading: m.startHeading, day: 0, km: 0, trail: [], status: 'paused', stuckHours: 0 },
      });
      lastFly.current = [m.view.lat, m.view.lon];
      onFly(m.view.lat, m.view.lon);
    },
    [onFly]
  );

  // Opened from a phenomenon's Show me: start that voyage straight away. Keyed on the id alone,
  // so a remount (StrictMode, or reopening) starts it afresh rather than leaving the chooser.
  useEffect(() => {
    const m = initialVoyageId ? VOYAGES.find((v) => v.id === initialVoyageId) : undefined;
    if (m) begin(m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialVoyageId]);

  const steer = useCallback((deg: number) => {
    const s = sailStore.get().state;
    if (!s || s.status === 'arrived') return;
    sailStore.set({ state: { ...s, heading: ((deg % 360) + 360) % 360 } });
  }, []);

  // Turn relative to the latest heading, so quick repeated clicks all count
  const turnBy = useCallback((delta: number) => {
    const s = sailStore.get().state;
    if (s) steer(s.heading + delta);
  }, [steer]);

  const setPlaying = useCallback((on: boolean) => {
    const s = sailStore.get().state;
    if (!s || s.status === 'arrived') return;
    sailStore.set({ state: { ...s, status: on ? 'sailing' : 'paused' } });
  }, []);

  // Reading something puts the ship on hold, and coming back finds it where it was
  const wasAway = useRef(false);
  useEffect(() => {
    if (away) setPlaying(false);
    else if (wasAway.current) {
      const s = sailStore.get().state;
      if (s) onFly(s.lat, s.lon);
    }
    wasAway.current = away;
  }, [away, setPlaying, onFly]);

  // The voyage clock: one day a second (three on fast)
  const sailing = state?.status === 'sailing';
  useEffect(() => {
    if (!sailing || !winds || !mission) return;
    const id = window.setInterval(() => {
      const cur = sailStore.get();
      if (!cur.state || cur.state.status !== 'sailing' || !cur.mission) return;
      const m = cur.mission;
      const r = stepVoyage(cur.state, speed === 1 ? 2.4 : 7.2, winds, (d) => monthForDay(m, d), isSea, m.target);
      sailStore.set({
        state: r.state,
        month: monthForDay(m, r.state.day),
        readout: { windFromDeg: r.windFromDeg, windSpeed: r.windSpeed, offWind: r.offWind, speedKmh: r.speedKmh },
      });
      // Keep the ship in view
      const lf = lastFly.current;
      if (!lf || distanceKm(lf[0], lf[1], r.state.lat, r.state.lon) > 1800) {
        lastFly.current = [r.state.lat, r.state.lon];
        onFly(r.state.lat, r.state.lon);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [sailing, winds, mission, speed, isSea, onFly]);

  // Wind under the ship even while paused, so the compass is never blank
  const live = (() => {
    if (readout && sailing) return readout;
    if (!winds || !state || !mission) return null;
    const w = windFrom(windAt(winds, monthForDay(mission, state.day), state.lat, state.lon));
    const off = Math.min(180, Math.abs((((state.heading - w.fromDeg) % 360) + 540) % 360 - 180));
    return { windFromDeg: w.fromDeg, windSpeed: w.speed, offWind: off, speedKmh: 0 };
  })();

  const toGo = state && mission ? distanceKm(state.lat, state.lon, mission.target.lat, mission.target.lon) : 0;
  const toGoBearing = state && mission ? bearingTo(state.lat, state.lon, mission.target.lat, mission.target.lon) : 0;
  // Did the wake actually make the loop the lesson is about?
  const madeLoop = (() => {
    if (!mission?.loopBox || !state) return true;
    const [a, b, c, d] = mission.loopBox;
    return state.trail.some(([la, lo]) => la >= a && la <= b && lo >= c && lo <= d);
  })();
  const crowKm = mission ? distanceKm(mission.start.lat, mission.start.lon, mission.target.lat, mission.target.lon) : 0;

  return (
    <PanelShell
      testId="sail-panel"
      title={mission ? mission.title : 'Sail it yourself'}
      sub={mission ? mission.question : 'Can you get the ship home on real winds? Pick a voyage.'}
      onClose={onClose}
      closeLabel="Stop sailing and go back to the oceans"
      closeTestId="sail-close"
    >
      <div ref={top} tabIndex={-1} className="outline-none">
        {!mission && (
          <div className="pt-1 space-y-3">
            <div className="space-y-2">
              {VOYAGES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  data-testid={`sail-mission-${v.id}`}
                  onClick={() => begin(v)}
                  className={`w-full text-left rounded-[8px] border border-[rgba(224,208,171,0.16)] bg-[#050b1a] hover:border-[#e0d0ab]/60 px-3 py-2.5 cursor-pointer ${focusRing}`}
                >
                  <span className="block font-serif text-[16px] text-[#f4ecd8]">{v.title}</span>
                  <span className="block mt-0.5 font-sans text-[13px] leading-snug text-[#b5c1d1]">{v.question}</span>
                  <span className="block mt-1 font-sans text-[13px] text-[#a3b1c4]">
                    {v.start.name} → {v.target.name} · leave in {MONTHS[v.startMonth - 1]}
                  </span>
                </button>
              ))}
            </div>
            <p className="font-sans text-[13px] leading-snug text-[#a3b1c4]">
              The winds are the average for each month, 1991–2020. In this game the ship cannot sail closer than {NO_GO_DEG}° to the wind; historians still debate how close real ships could get.
            </p>
          </div>
        )}

        {mission && state && (
          <div className="pt-1 space-y-3">
            {state.status !== 'arrived' && (
              <>
                <div className="flex items-center gap-3">
                  <Compass heading={state.heading} windFromDeg={live?.windFromDeg ?? null} windSpeed={live?.windSpeed ?? 0} onSteer={steer} />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="grid grid-cols-2 gap-1">
                      <button type="button" data-testid="sail-heading-left" onClick={() => turnBy(-15)} aria-label="Turn 15 degrees to port" className={`inline-flex items-center justify-center ${plainButton}`}>
                        <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button type="button" data-testid="sail-heading-right" onClick={() => turnBy(15)} aria-label="Turn 15 degrees to starboard" className={`inline-flex items-center justify-center ${plainButton}`}>
                        <RotateCw className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    <button
                      type="button"
                      data-testid="sail-play"
                      aria-pressed={sailing}
                      onClick={() => setPlaying(!sailing)}
                      disabled={!winds}
                      className={`w-full inline-flex items-center justify-center gap-1.5 disabled:opacity-50 ${sailing ? plainButton : mainButton}`}
                    >
                      {sailing ? <Pause className="w-4 h-4" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
                      {sailing ? 'Heave to' : state.day > 0 ? 'Sail on' : 'Set sail'}
                    </button>
                    <button
                      type="button"
                      data-testid="sail-speed"
                      aria-pressed={speed === 3}
                      onClick={() => setSpeed(speed === 1 ? 3 : 1)}
                      className={`w-full h-11 rounded-[7px] font-sans text-[13px] cursor-pointer ${focusRing} ${speed === 3 ? 'text-[#7fd6e4]' : 'text-[#b5c1d1] hover:text-[#f4ecd8]'}`}
                    >
                      {speed === 1 ? 'One day a second' : 'Three days a second'}
                    </button>
                  </div>
                </div>

                <div data-testid="sail-readout" className="rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.14)] p-3 space-y-1">
                  <p className="font-sans text-[13px] text-[#e0d0ab]">
                    Day {Math.floor(state.day)} · {MONTHS[session.month - 1]} · heading {compassName(state.heading)}
                  </p>
                  {live && (
                    <p className="font-serif text-[15px] leading-snug text-[#f4ecd8]">
                      Wind from the {compassName(live.windFromDeg)}, {live.windSpeed.toFixed(0)} m/s. {pointOfSailName(live.offWind)}
                      {sailing ? `, ${live.speedKmh.toFixed(0)} km/h.` : '.'}
                    </p>
                  )}
                  <p className="font-sans text-[13px] text-[#b5c1d1]">
                    {mission.target.name}: {Math.round(toGo).toLocaleString('en-IN')} km to the {compassName(toGoBearing)}.
                    {state.km > 0 && ` Sailed ${Math.round(state.km).toLocaleString('en-IN')} km.`}
                  </p>
                  {state.status === 'aground' && (
                    <p data-testid="sail-aground" className="font-sans text-[13px] font-semibold text-[#f87171]">
                      Land ahead. Turn away from the coast and sail on.
                    </p>
                  )}
                  {sailing && live && live.offWind < NO_GO_DEG && (
                    <p className="font-sans text-[13px] text-[#f87171]">You are pointing into the wind (the red wedge). Turn until the needle is out of it.</p>
                  )}
                </div>

                {state.day > mission.hintAfterDays && !showHint && (
                  <button type="button" data-testid="sail-hint" onClick={() => setShowHint(true)} className={linkButton}>
                    Stuck? Show me the trick sailors found
                  </button>
                )}
                {showHint && <p className="font-serif text-[15px] leading-relaxed text-[#7fd6e4]">{mission.hint}</p>}
                <p className="font-serif text-[15px] leading-relaxed text-[#dfe6ef]">
                  <LinkedText text={mission.brief} onOpen={onOpenConcept} />
                </p>
                <p className="font-sans text-[13px] leading-snug text-[#a3b1c4]">
                  Your ship is the amber dot, the blue ring is {mission.target.name}, and the pale arrows are this month’s average winds. A game, not a reconstruction: real ships also used currents, weather and stops.
                </p>
              </>
            )}

            {state.status === 'arrived' && (
              <div data-testid="sail-result" className="space-y-3">
                <p className="font-serif text-[18px] leading-snug text-[#f4ecd8]">
                  {madeLoop || !mission.hardWayTitle ? 'You reached' : `${mission.hardWayTitle}: you reached`} {mission.target.name} on day {Math.round(state.day)}, in {MONTHS[session.month - 1]}.
                </p>
                <p className="font-sans text-[13px] text-[#b5c1d1]">
                  You sailed {Math.round(state.km).toLocaleString('en-IN')} km to cover {Math.round(crowKm).toLocaleString('en-IN')} km as the crow flies.
                </p>
                {!madeLoop && mission.hardWay && (
                  <p data-testid="sail-hard-way" className="font-serif text-[15px] leading-relaxed text-[#7fd6e4]">
                    {mission.hardWay}
                  </p>
                )}
                <div className="rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.16)] p-3">
                  <p className="font-sans text-[14px] font-semibold text-[#e0d0ab]">
                    {madeLoop ? mission.revealTitle : `The trick: ${mission.revealTitle.replace(/^You found /, '')}`}
                  </p>
                  <div className="mt-1 space-y-2">
                    {mission.reveal.map((para) => (
                      <p key={para} className="font-serif text-[15px] leading-relaxed text-[#dfe6ef]">
                        <LinkedText text={para} onOpen={onOpenConcept} />
                      </p>
                    ))}
                  </div>
                  <SourceLinks ids={mission.sources} />
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button type="button" data-testid="sail-restart" onClick={() => begin(mission)} className={`flex-1 ${plainButton}`}>
                Start again
              </button>
              <button
                type="button"
                data-testid="sail-choose"
                onClick={() => sailStore.set({ mission: null, state: null, readout: null })}
                className={`flex-1 ${plainButton}`}
              >
                Another voyage
              </button>
            </div>
          </div>
        )}
      </div>
    </PanelShell>
  );
}
