import { ExternalLink } from 'lucide-react';
import { SOURCES } from '../../data/earth-systems/sources';
import { ENSO_INFO, IOD_INFO, OSCILLATION_NOW, indiaMonsoonFor, type IodPhase } from '../../data/earth-systems/oscillations';
import type { EnsoPhase, GlobeView } from './globeView';
import { LinkedText } from './conceptLinks';
import { focusRing } from './globeUi';

const ENSO_DESCRIPTIONS: Record<EnsoPhase, string> = {
  neutral:
    'Normal years: strong trade winds pile warm water in the western Pacific, and cold water wells up off Peru.',
  el_nino:
    'El Niño: trade winds slacken, the warm pool drifts east toward South America, and the cold upwelling off Peru collapses.',
  la_nina:
    'La Niña: trade winds strengthen, the western warm pool deepens, and cold water surges up along South America.',
};

function SourceLinks({ ids }: { ids: string[] }) {
  const rows = ids.map((id) => SOURCES[id]).filter(Boolean);
  if (!rows.length) return null;
  return (
    <ul className="flex flex-wrap gap-x-4">
      {rows.map((s) => (
        <li key={s.id} className="min-h-11 inline-flex items-center font-sans text-[12px] leading-snug text-[#a3b1c4]">
          {s.url ? (
            <a href={s.url} target="_blank" rel="noreferrer" className={`min-h-11 inline-flex items-center gap-1 hover:text-[#dfe6ef] underline-offset-2 hover:underline rounded-[4px] ${focusRing}`}>
              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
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

interface PhaseDetailProps {
  ensoPhase: EnsoPhase;
  iodPhase: IodPhase;
  onView: (patch: Partial<GlobeView>) => void;
  onOpenConcept: (id: string) => void;
}

/**
 * What the Pacific (ENSO) and the Indian Ocean (IOD) do to India's monsoon together, because it
 * answers to the pair, not to either alone: today's state, past years, and how each ocean does it.
 */
export function PhaseDetail({ ensoPhase, iodPhase, onView, onOpenConcept }: PhaseDetailProps) {
  const india = indiaMonsoonFor(ensoPhase, iodPhase);
  const isNow = OSCILLATION_NOW.enso === ensoPhase && OSCILLATION_NOW.iod === iodPhase;
  return (
    <div className="space-y-3">
      <button
        type="button"
        data-testid="phase-dial-now"
        aria-pressed={isNow}
        onClick={() => onView({ enso: OSCILLATION_NOW.enso, iod: OSCILLATION_NOW.iod })}
        className={`w-full min-h-11 px-3 py-2 rounded-[8px] border font-sans text-[14px] leading-snug text-left cursor-pointer ${focusRing} ${
          isNow ? 'border-[#7fd6e4]/60 bg-[#0194a8]/15 text-[#7fd6e4]' : 'border-[rgba(224,208,171,0.22)] text-[#b5c1d1] hover:text-[#f4ecd8]'
        }`}
      >
        <span className="font-semibold">Now ({OSCILLATION_NOW.asOf}):</span> {OSCILLATION_NOW.summary}
      </button>

      <p data-testid="readout-enso-state" className="font-serif text-[16px] leading-snug text-[#dfe6ef]">
        {ENSO_DESCRIPTIONS[ensoPhase]}
      </p>

      <div>
        <p data-testid="phase-dial-india" className="font-serif text-[16px] leading-snug text-[#f4ecd8]">
          <span className="font-sans text-[14px] font-semibold text-[#fbbf24]">India’s monsoon: </span>
          <LinkedText text={india.text} onOpen={onOpenConcept} />
        </p>
        {india.years && <p className="mt-1.5 font-sans text-[13px] leading-snug text-[#b5c1d1]">{india.years}</p>}
        <SourceLinks ids={india.sources} />
      </div>
      {[
        { ocean: 'Pacific', info: ENSO_INFO[ensoPhase] },
        { ocean: 'Indian Ocean', info: IOD_INFO[iodPhase] },
      ].map(({ ocean, info }) => (
        <div key={ocean}>
          <p className="font-sans text-[14px] font-semibold text-[#e0d0ab]">
            {ocean}: {info.label}
          </p>
          <p className="mt-0.5 font-serif text-[16px] leading-snug text-[#dfe6ef]">
            <LinkedText text={info.mechanism} onOpen={onOpenConcept} />
          </p>
          {info.world.length > 0 && (
            <ul className="mt-1 list-disc pl-4 space-y-0.5 font-sans text-[13px] leading-snug text-[#b5c1d1]">
              {info.world.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          <SourceLinks ids={info.sources} />
        </div>
      ))}
    </div>
  );
}
