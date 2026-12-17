import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { loadSoil, type SoilLegend as Legend } from './globeSoil';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';

/** The key to the soil colours on the globe: twelve texture classes, from clay to sand. */
export default function SoilLegend({ onOpenConcept, onClose }: { onOpenConcept?: (id: string) => void; onClose: () => void }) {
  const [legend, setLegend] = useState<Legend | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadSoil()
      .then((d) => {
        if (!cancelled) setLegend(d.legend);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  if (!legend) return null;
  return (
    <div
      data-testid="soil-legend"
      className="pointer-events-auto max-w-[min(560px,100%)] px-3.5 py-2.5 rounded-[12px] bg-[rgba(7,22,48,0.92)] border border-[rgba(224,208,171,0.16)] motion-safe:animate-[tark-fade-in_200ms_ease-out]"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-sans text-[13px] text-[#f4ecd8]">
          {onOpenConcept ? (
            <button
              type="button"
              onClick={() => onOpenConcept('soil-texture')}
              className={`underline decoration-dotted decoration-[#5fc4d4]/70 underline-offset-[3px] hover:text-[#d8f4f8] cursor-help rounded-[2px] ${focusRing}`}
            >
              Soil texture
            </button>
          ) : (
            'Soil texture'
          )}
          <span className="text-[#8fa0b8]"> of the top 30 cm · tap the land for its profile</span>
        </p>
        <button
          type="button"
          aria-label="Hide soils"
          onClick={onClose}
          className={`w-7 h-7 -mr-1.5 shrink-0 rounded-full inline-flex items-center justify-center text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.08)] cursor-pointer ${focusRing}`}
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
      <ul className="mt-1.5 grid grid-cols-3 sm:grid-cols-4 gap-x-3 gap-y-1">
        {legend.usda.map((u) => (
          <li key={u.id} className="flex items-center gap-1.5 font-sans text-[12px] text-[#c9d3e0] whitespace-nowrap">
            <span aria-hidden="true" className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ background: u.color }} />
            {u.name}
          </li>
        ))}
      </ul>
      <p className="mt-1.5 font-sans text-[11px] text-[#6e7d94]">
        <a href={legend.source.url} target="_blank" rel="noopener noreferrer" className={`underline underline-offset-2 hover:text-[#b5c1d1] ${focusRing}`}>
          SoilGrids 2.0
        </a>{' '}
        model estimates (ISRIC, CC BY 4.0), about 25 km per cell.
      </p>
    </div>
  );
}
