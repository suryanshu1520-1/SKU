import { useRef } from 'react';
import { ExternalLink } from 'lucide-react';
import { SOURCES } from '../../data/earth-systems/sources';
import {
  ENSO_INFO,
  ENSO_ORDER,
  IOD_INFO,
  IOD_ORDER,
  OSCILLATION_NOW,
  indiaMonsoonFor,
  type IodPhase,
} from '../../data/earth-systems/oscillations';
import type { EnsoPhase } from './GlobeControlDock';
import { LinkedText } from './conceptLinks';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';

/** Arc angles (degrees, 0 = right, counter-clockwise) for the three stops: cool, neutral, warm. */
const STOP_ANGLES = [150, 90, 30];
const W = 150;
const H = 92;
const CX = W / 2;
const CY = 80;
const R = 58;

function polar(angleDeg: number, r = R): [number, number] {
  const a = (angleDeg * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
}

interface DialProps<P extends string> {
  title: string;
  order: readonly P[];
  value: P;
  onChange: (p: P) => void;
  labels: Record<P, string>;
  testIdPrefix: string;
  ariaLabel: string;
}

/**
 * One half-moon dial with three stops: cool on the left, neutral at the top, warm on the right.
 * Click a stop, drag the knob, or use the labelled buttons under it (the buttons carry the test ids).
 */
function Dial<P extends string>({ title, order, value, onChange, labels, testIdPrefix, ariaLabel }: DialProps<P>) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const idx = Math.max(0, order.indexOf(value));
  const angle = STOP_ANGLES[idx];
  const [kx, ky] = polar(angle);
  const gradId = `${testIdPrefix}-arc`;

  const pickFromPointer = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const box = svg.getBoundingClientRect();
    const x = ((clientX - box.left) / box.width) * W - CX;
    const y = CY - ((clientY - box.top) / box.height) * H;
    const deg = (Math.atan2(Math.max(0, y), x) * 180) / Math.PI;
    let best = 0;
    for (let i = 1; i < STOP_ANGLES.length; i++) if (Math.abs(STOP_ANGLES[i] - deg) < Math.abs(STOP_ANGLES[best] - deg)) best = i;
    if (order[best] !== value) onChange(order[best]);
  };

  const [ax, ay] = polar(170);
  const [bx, by] = polar(10);

  return (
    <div className="flex items-center gap-3">
      <div className="w-[128px] shrink-0">
      <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.08em] text-[#e0d0ab] text-center">{title}</p>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto block touch-none cursor-pointer select-none"
        role="img"
        aria-label={`${ariaLabel}: ${labels[value]}`}
        onPointerDown={(e) => {
          (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          pickFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.buttons & 1) pickFromPointer(e.clientX, e.clientY);
        }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="50%" stopColor="#8fa0b8" />
            <stop offset="100%" stopColor="#f87171" />
          </linearGradient>
        </defs>
        <path d={`M ${ax} ${ay} A ${R} ${R} 0 0 1 ${bx} ${by}`} fill="none" stroke={`url(#${gradId})`} strokeWidth={9} strokeLinecap="round" opacity={0.85} />
        {STOP_ANGLES.map((a, i) => {
          const [sx, sy] = polar(a);
          return <circle key={a} cx={sx} cy={sy} r={i === idx ? 0 : 2.4} fill="#050b1a" opacity={0.9} />;
        })}
        {/* The needle swings to the chosen stop */}
        <g style={{ transformOrigin: `${CX}px ${CY}px`, transform: `rotate(${90 - angle}deg)`, transition: 'transform 420ms cubic-bezier(.2,.8,.2,1)' }}>
          <line x1={CX} y1={CY} x2={CX} y2={CY - R + 12} stroke="#f4ecd8" strokeWidth={2.2} strokeLinecap="round" />
        </g>
        <circle cx={CX} cy={CY} r={4.5} fill="#f4ecd8" />
        <circle cx={kx} cy={ky} r={8} fill="#f4ecd8" stroke="#050b1a" strokeWidth={2.5} style={{ transition: 'cx 420ms cubic-bezier(.2,.8,.2,1), cy 420ms cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      </div>
      <div role="group" aria-label={ariaLabel} className="flex-1 grid grid-cols-1 gap-1">
        {order.map((p) => {
          const active = p === value;
          return (
            <button
              key={p}
              type="button"
              data-testid={`${testIdPrefix}-${p}`}
              aria-pressed={active}
              onClick={() => onChange(p)}
              className={`min-h-8 max-md:min-h-11 px-2.5 rounded-[6px] font-sans text-[13px] text-left leading-tight cursor-pointer motion-safe:transition-colors ${focusRing} ${
                active ? 'bg-[#e0d0ab] text-[#050b1a] font-semibold' : 'bg-[#050b1a] text-[#b5c1d1] hover:text-[#f4ecd8]'
              }`}
            >
              {labels[p]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SourceLinks({ ids }: { ids: string[] }) {
  const rows = ids.map((id) => SOURCES[id]).filter(Boolean);
  if (!rows.length) return null;
  return (
    <ul className="mt-1.5 space-y-0.5">
      {rows.map((s) => (
        <li key={s.id} className="font-sans text-[12px] leading-snug text-[#8fa0b8]">
          {s.url ? (
            <a href={s.url} target="_blank" rel="noreferrer" className={`inline-flex items-start gap-1 hover:text-[#dfe6ef] underline-offset-2 hover:underline ${focusRing}`}>
              <ExternalLink className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
              {s.publisher}
            </a>
          ) : (
            s.publisher
          )}
        </li>
      ))}
    </ul>
  );
}

interface PhaseDialProps {
  ensoPhase: EnsoPhase;
  onChangeEnsoPhase: (p: EnsoPhase) => void;
  iodPhase: IodPhase;
  onChangeIodPhase: (p: IodPhase) => void;
  onOpenConcept?: (id: string) => void;
}

/**
 * Two dials, the Pacific (ENSO) and the Indian Ocean (IOD), because India's monsoon answers to the
 * pair, not to either alone. The globe shades each index region warm or cool as the dials turn.
 */
export default function PhaseDial({ ensoPhase, onChangeEnsoPhase, iodPhase, onChangeIodPhase, onOpenConcept }: PhaseDialProps) {
  const enso = ENSO_INFO[ensoPhase];
  const iod = IOD_INFO[iodPhase];
  const india = indiaMonsoonFor(ensoPhase, iodPhase);
  const ensoLabels = Object.fromEntries(ENSO_ORDER.map((p) => [p, ENSO_INFO[p].label])) as Record<EnsoPhase, string>;
  const iodLabels = Object.fromEntries(IOD_ORDER.map((p) => [p, IOD_INFO[p].label])) as Record<IodPhase, string>;
  const isNow = OSCILLATION_NOW.enso === ensoPhase && OSCILLATION_NOW.iod === iodPhase;

  return (
    <div data-testid="phase-dial" className="space-y-3">
      <div className="space-y-2.5">
        <Dial title="Pacific" order={ENSO_ORDER} value={ensoPhase} onChange={onChangeEnsoPhase} labels={ensoLabels} testIdPrefix="control-enso" ariaLabel="Pacific state" />
        <Dial title="Indian Ocean" order={IOD_ORDER} value={iodPhase} onChange={onChangeIodPhase} labels={iodLabels} testIdPrefix="control-iod" ariaLabel="Indian Ocean Dipole" />
      </div>

      <button
        type="button"
        data-testid="phase-dial-now"
        aria-pressed={isNow}
        onClick={() => {
          onChangeEnsoPhase(OSCILLATION_NOW.enso);
          onChangeIodPhase(OSCILLATION_NOW.iod);
        }}
        className={`w-full min-h-9 px-3 rounded-[7px] border font-sans text-[13px] text-left cursor-pointer ${focusRing} ${
          isNow ? 'border-[#5fc4d4]/60 bg-[#0194a8]/15 text-[#7fd6e4]' : 'border-[rgba(224,208,171,0.2)] text-[#b5c1d1] hover:text-[#f4ecd8]'
        }`}
      >
        <span className="font-semibold">Now ({OSCILLATION_NOW.asOf}):</span> {OSCILLATION_NOW.summary}
      </button>

      <div data-testid="phase-dial-india" className="rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.16)] p-3">
        <p className="font-sans text-[12px] font-semibold text-[#eca058]">India’s summer monsoon</p>
        <p className="mt-1 font-serif text-[16px] leading-snug text-[#f4ecd8]">
          <LinkedText text={india.text} onOpen={onOpenConcept} />
        </p>
        {india.years && <p className="mt-1.5 font-sans text-[12px] leading-snug text-[#b5c1d1]">{india.years}</p>}
        <SourceLinks ids={india.sources} />
      </div>

      <details className="group rounded-[8px] border border-[rgba(224,208,171,0.14)] px-3 py-2">
        <summary className={`cursor-pointer list-none font-sans text-[13px] font-semibold text-[#e0d0ab] ${focusRing}`}>
          How each ocean does it, and who else feels it
        </summary>
        <div className="mt-2 space-y-3">
          {[
            { key: 'enso', name: enso.label, info: enso },
            { key: 'iod', name: iod.label, info: iod },
          ].map(({ key, name, info }) => (
            <div key={key}>
              <p className="font-sans text-[12px] font-semibold text-[#e0d0ab]">{name}</p>
              <p className="mt-0.5 font-serif text-[14px] leading-snug text-[#dfe6ef]">
                <LinkedText text={info.mechanism} onOpen={onOpenConcept} />
              </p>
              {info.world.length > 0 && (
                <ul className="mt-1 list-disc pl-4 space-y-0.5 font-sans text-[12px] leading-snug text-[#b5c1d1]">
                  {info.world.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              )}
              <SourceLinks ids={info.sources} />
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
