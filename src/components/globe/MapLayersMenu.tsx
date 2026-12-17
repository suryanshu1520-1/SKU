import { useEffect, useId, useRef, useState } from 'react';
import { Layers, Check, X } from 'lucide-react';
import { MAP_LAYERS, type MapLayerKey } from './globeAtlas';
import { LAYER_META } from './globeLenses';
import type { EarthSystemLayer } from '../../types/earthSystems';

interface MapLayersMenuProps {
  value: Record<MapLayerKey, boolean>;
  onChange: (key: MapLayerKey, on: boolean) => void;
  /** The planet's systems (winds, plates, currents…), the same switches the lens cards offer. */
  systems: Record<EarthSystemLayer, boolean>;
  onToggleSystem: (layer: EarthSystemLayer) => void;
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';

/** What switching each system on adds to the globe, in the user's words. */
const SYSTEM_ROWS: { key: EarthSystemLayer; label: string; hint: string }[] = [
  { key: 'relief_bathymetry', label: 'Mountains & sea floor', hint: 'Named ranges, plateaus and ocean trenches' },
  { key: 'tectonics', label: 'Plates & volcanoes', hint: 'Where plates meet, and the volcanoes and quakes along them' },
  { key: 'wind_belts', label: 'Winds', hint: 'Moving arrows: trade winds, westerlies, the monsoon' },
  { key: 'ocean_currents', label: 'Ocean currents', hint: 'Warm and cold currents, drifting slowly' },
  { key: 'orographic', label: 'Rain shadows', hint: 'Mountains with a wet side and a dry side; tap for a cross-section' },
  { key: 'rivers_basins', label: 'Great river systems', hint: 'Indus, Ganga, Nile, Amazon and more; trace one to the sea' },
  { key: 'historical_chokepoints', label: 'Passes & straits', hint: 'Crossroads of history: passes, straits and canals' },
];

const GROUPS: { title: string; keys: MapLayerKey[] }[] = [
  { title: 'What covers the land', keys: ['biomes', 'soils', 'clouds', 'nightLights'] },
  { title: 'Names and lines', keys: ['borders', 'countries', 'states', 'cities', 'physical', 'water', 'rivers', 'graticule'] },
];

/** Swatches that match what each map layer draws, so the list doubles as a key. */
const MAP_SWATCH: Partial<Record<MapLayerKey, string>> = {
  biomes: 'linear-gradient(135deg,#2f8a4c 0 33%,#d6b84a 33% 66%,#e8c98f 66%)',
  soils: 'linear-gradient(135deg,#b5651d 0 50%,#e0c27a 50%)',
  clouds: '#dfe6ef',
  nightLights: '#ffd27a',
  borders: '#e0d0ab',
  countries: '#f4ecd8',
  states: '#e0d0ab',
  cities: '#eef2f7',
  physical: '#e6c98f',
  water: '#9cc2e4',
  rivers: '#8fd0f0',
  graticule: '#f0c987',
};

function Row({
  on,
  label,
  hint,
  swatch,
  testId,
  onClick,
}: {
  on: boolean;
  label: string;
  hint: string;
  swatch?: string;
  testId: string;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        data-testid={testId}
        onClick={onClick}
        className={`w-full min-h-11 px-2 py-1 rounded-[7px] flex items-center gap-3 text-left hover:bg-[rgba(224,208,171,0.06)] cursor-pointer ${focusRing}`}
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
          <span className={`flex items-center gap-2 font-sans text-[14px] ${on ? 'text-[#f4ecd8]' : 'text-[#b5c1d1]'}`}>
            {swatch && <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: swatch }} />}
            {label}
          </span>
          <span className="block font-sans text-[12px] leading-snug text-[#8fa0b8]">{hint}</span>
        </span>
      </button>
    </li>
  );
}

/**
 * Every switch for what the globe and map draw, in one place, each saying what it adds.
 * The lenses along the bottom are shortcuts that turn on a ready-made set for one question.
 */
export default function MapLayersMenu({ value, onChange, systems, onToggleSystem }: MapLayersMenuProps) {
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

  const total = MAP_LAYERS.length + SYSTEM_ROWS.length;
  const onCount = MAP_LAYERS.filter((l) => value[l.key]).length + SYSTEM_ROWS.filter((r) => systems[r.key]).length;
  const byKey = Object.fromEntries(MAP_LAYERS.map((l) => [l.key, l]));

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
        <span className="max-md:hidden text-[12px] text-[#8fa0b8]">{onCount}</span>
      </button>

      {open && (
        <div
          id={panelId}
          role="group"
          aria-label="Everything the map can show"
          data-testid="map-layers-panel"
          className="absolute right-0 top-[calc(100%+8px)] w-[340px] max-w-[calc(100vw-24px)] max-h-[min(72vh,640px)] overflow-y-auto overscroll-contain p-2 rounded-[10px] bg-[#071630] border border-[rgba(224,208,171,0.22)] shadow-[0_16px_40px_rgba(0,0,0,0.45)] motion-safe:animate-[tark-fade-in_140ms_ease-out]"
        >
          <div className="px-2 pt-1 pb-2 flex items-start justify-between gap-2">
            <div>
              <p className="font-serif text-[17px] text-[#f4ecd8]">What the map shows</p>
              <p className="font-sans text-[12px] leading-snug text-[#8fa0b8]">
                {onCount} of {total} on. The lenses along the bottom switch on a ready-made set for one question.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close layers"
              onClick={() => setOpen(false)}
              className={`w-8 h-8 shrink-0 rounded-[6px] inline-flex items-center justify-center text-[#8fa0b8] hover:text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.06)] cursor-pointer ${focusRing}`}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <p className="px-2 pt-2 pb-1 font-sans text-[12px] font-semibold uppercase tracking-[0.08em] text-[#e0d0ab]">How the planet works</p>
          <ul>
            {SYSTEM_ROWS.map((r) => (
              <Row
                key={r.key}
                on={systems[r.key]}
                label={r.label}
                hint={r.hint}
                swatch={LAYER_META[r.key].swatch}
                testId={`map-system-${r.key}`}
                onClick={() => onToggleSystem(r.key)}
              />
            ))}
          </ul>

          {GROUPS.map((g) => (
            <div key={g.title}>
              <p className="px-2 pt-3 pb-1 font-sans text-[12px] font-semibold uppercase tracking-[0.08em] text-[#e0d0ab]">{g.title}</p>
              <ul>
                {g.keys
                  .filter((k) => byKey[k])
                  .map((k) => (
                    <Row
                      key={k}
                      on={value[k]}
                      label={byKey[k].label}
                      hint={byKey[k].hint}
                      swatch={MAP_SWATCH[k]}
                      testId={`map-layer-${k}`}
                      onClick={() => onChange(k, !value[k])}
                    />
                  ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
