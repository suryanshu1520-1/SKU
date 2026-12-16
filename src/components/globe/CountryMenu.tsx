import { useEffect, useId, useRef, useState } from 'react';
import { Globe2 } from 'lucide-react';
import { COUNTRY_ATLAS } from '../../data/earth-systems/country-atlas';
import { COUNTRY_DOSSIER_REGISTRY } from '../../data/earth-systems';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';

/** Countries: atlas dossiers (India + ASEAN) and the deeper South-Asian "systems" dossiers. */
export default function CountryMenu({
  onOpenAtlas,
  onOpenSystems,
}: {
  onOpenAtlas: (iso3: string) => void;
  onOpenSystems: (iso3: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelId = useId();
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const asean = COUNTRY_ATLAS.filter((c) => c.group === 'ASEAN').sort((a, b) => a.name.localeCompare(b.name));
  const systemsOnly = Object.values(COUNTRY_DOSSIER_REGISTRY).filter((d) => d.iso3 !== 'IND');

  const item = (key: string, label: string, onClick: () => void, testId: string) => (
    <li key={key}>
      <button
        type="button"
        data-testid={testId}
        onClick={() => {
          setOpen(false);
          onClick();
        }}
        className={`w-full min-h-9 px-2 rounded-[6px] text-left font-sans text-[14px] text-[#dfe6ef] hover:bg-[rgba(224,208,171,0.06)] hover:text-[#f4ecd8] cursor-pointer ${focusRing}`}
      >
        {label}
      </button>
    </li>
  );

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="Country dossiers"
        aria-expanded={open}
        aria-controls={panelId}
        data-testid="country-menu-toggle"
        onClick={() => setOpen((o) => !o)}
        className={`h-9 max-md:h-10 px-3 max-md:px-2.5 rounded-[7px] border text-[13px] inline-flex items-center gap-1.5 cursor-pointer motion-safe:transition-colors ${focusRing} ${
          open
            ? 'bg-[#0a2148] border-[rgba(224,208,171,0.45)] text-[#f4ecd8]'
            : 'bg-[#071630] hover:bg-[#0a2148] border-[rgba(224,208,171,0.2)] text-[#e0d0ab]'
        }`}
      >
        <Globe2 className="w-3.5 h-3.5 text-[#5fc4d4]" aria-hidden="true" />
        <span className="max-md:hidden">Countries</span>
      </button>
      {open && (
        <div
          id={panelId}
          role="group"
          aria-label="Country dossiers"
          className="absolute right-0 top-[calc(100%+8px)] w-[300px] max-w-[calc(100vw-24px)] max-h-[70vh] overflow-y-auto custom-scrollbar p-2 rounded-[10px] bg-[#071630] border border-[rgba(224,208,171,0.22)] shadow-[0_16px_40px_rgba(0,0,0,0.45)] z-40"
        >
          <p className="px-2 pt-1 pb-1 font-sans text-[12px] font-semibold text-[#e0d0ab]">India</p>
          <ul>{item('IND', 'India: grows, mines, trade', () => onOpenAtlas('IND'), 'country-atlas-IND')}</ul>
          <p className="px-2 pt-3 pb-1 font-sans text-[12px] font-semibold text-[#e0d0ab]">ASEAN · 11 members</p>
          <ul className="grid grid-cols-2">{asean.map((c) => item(c.iso3, c.name, () => onOpenAtlas(c.iso3), `country-atlas-${c.iso3}`))}</ul>
          <p className="px-2 pt-3 pb-1 font-sans text-[12px] font-semibold text-[#e0d0ab]">Neighbours · the systems behind them</p>
          <ul className="grid grid-cols-2">
            {item('IND-sys', 'India', () => onOpenSystems('IND'), 'country-systems-IND')}
            {systemsOnly.map((d) => item(`${d.iso3}-sys`, d.name, () => onOpenSystems(d.iso3), `country-systems-${d.iso3}`))}
          </ul>
        </div>
      )}
    </div>
  );
}
