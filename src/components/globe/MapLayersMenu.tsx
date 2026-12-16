import { useEffect, useId, useRef, useState } from 'react';
import { Layers, Check } from 'lucide-react';
import { MAP_LAYERS, type MapLayerKey } from './globeAtlas';

interface MapLayersMenuProps {
  value: Record<MapLayerKey, boolean>;
  onChange: (key: MapLayerKey, on: boolean) => void;
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';

/** The reference-map switches: what is drawn on the globe, independent of the question being asked. */
export default function MapLayersMenu({ value, onChange }: MapLayersMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const onCount = MAP_LAYERS.filter((l) => value[l.key]).length;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        data-testid="map-layers-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={`h-9 max-md:h-10 px-3 max-md:px-2.5 rounded-[7px] border text-[13px] inline-flex items-center gap-1.5 cursor-pointer motion-safe:transition-colors ${focusRing} ${
          open
            ? 'bg-[#0a2148] border-[rgba(224,208,171,0.45)] text-[#f4ecd8]'
            : 'bg-[#071630] hover:bg-[#0a2148] border-[rgba(224,208,171,0.2)] text-[#e0d0ab]'
        }`}
      >
        <Layers className="w-3.5 h-3.5 text-[#5fc4d4]" aria-hidden="true" />
        <span className="max-md:hidden">Layers</span>
      </button>

      {open && (
        <div
          id={panelId}
          role="group"
          aria-label="Map layers"
          className="absolute right-0 top-[calc(100%+8px)] w-[272px] max-w-[calc(100vw-24px)] p-2 rounded-[10px] bg-[#071630] border border-[rgba(224,208,171,0.22)] shadow-[0_16px_40px_rgba(0,0,0,0.45)] motion-safe:animate-[tark-fade-in_140ms_ease-out]"
        >
          <p className="px-2 pt-1 pb-2 font-sans text-[12px] text-[#8fa0b8]">
            What the map shows · {onCount} of {MAP_LAYERS.length} on
          </p>
          <ul>
            {MAP_LAYERS.map((l) => {
              const on = value[l.key];
              return (
                <li key={l.key}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    data-testid={`map-layer-${l.key}`}
                    onClick={() => onChange(l.key, !on)}
                    className={`w-full min-h-11 px-2 rounded-[7px] flex items-center gap-3 text-left hover:bg-[rgba(224,208,171,0.06)] cursor-pointer ${focusRing}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-[18px] h-[18px] shrink-0 rounded-[5px] border inline-flex items-center justify-center motion-safe:transition-colors ${
                        on ? 'bg-[#e0d0ab] border-[#e0d0ab]' : 'border-[rgba(224,208,171,0.4)]'
                      }`}
                    >
                      {on && <Check className="w-3 h-3 text-[#050b1a]" strokeWidth={3} />}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className={`block font-sans text-[14px] ${on ? 'text-[#f4ecd8]' : 'text-[#b5c1d1]'}`}>{l.label}</span>
                      <span className="block font-sans text-[12px] text-[#8fa0b8]">{l.hint}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
