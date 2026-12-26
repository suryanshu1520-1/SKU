import { Crosshair, Minus, Plus } from 'lucide-react';

const btn =
  'w-11 h-11 inline-flex items-center justify-center text-[#f4ecd8] hover:bg-[#0a2148] cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#e0d0ab]';

/** Zoom as buttons. Reading the middle of the view shows itself only to a keyboard, which has no other way to point. */
export default function ViewCluster({ onZoom, onReadCentre, readLabel }: { onZoom: (factor: number) => void; onReadCentre: () => void; readLabel: string }) {
  return (
    <div role="group" aria-label="Move the view" data-testid="view-cluster" className="pointer-events-auto flex flex-col rounded-[9px] overflow-hidden bg-[#071630] border border-[rgba(224,208,171,0.2)]">
      <button type="button" data-testid="view-zoom-in" aria-label="Zoom in" title="Zoom in" onClick={() => onZoom(0.7)} className={btn}>
        <Plus className="w-4 h-4" aria-hidden="true" />
      </button>
      <button type="button" data-testid="view-zoom-out" aria-label="Zoom out" title="Zoom out" onClick={() => onZoom(1.43)} className={`${btn} border-t border-[rgba(224,208,171,0.12)]`}>
        <Minus className="w-4 h-4" aria-hidden="true" />
      </button>
      <button type="button" data-testid="view-read-centre" aria-label={readLabel} title={readLabel} onClick={onReadCentre} className={`${btn} not-focus:sr-only border-t border-[rgba(224,208,171,0.12)]`}>
        <Crosshair className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
