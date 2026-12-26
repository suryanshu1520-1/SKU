import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Check, ChevronDown, ChevronRight, X } from 'lucide-react';

/** The few pieces every globe panel is made of, so they look and behave the same. */

export const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';
const insetRing = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#e0d0ab]';

export const plainButton = `min-h-11 px-4 rounded-[8px] border border-[rgba(224,208,171,0.22)] bg-[#0a2148] text-[#f4ecd8] font-sans text-[15px] font-medium cursor-pointer hover:border-[#e0d0ab] motion-safe:transition-colors ${focusRing}`;
export const mainButton = `min-h-11 px-4 rounded-[8px] bg-[#e0d0ab] hover:bg-[#f4ecd8] text-[#050b1a] font-sans text-[15px] font-semibold cursor-pointer motion-safe:transition-colors ${focusRing}`;
export const linkButton = `min-h-11 font-sans text-[14px] font-semibold text-[#e0d0ab] hover:text-[#f4ecd8] cursor-pointer rounded-[6px] ${focusRing}`;

/** A reading panel's body: title, close, then whatever scrolls. Lives inside a ReadingDrawer. */
export function PanelShell({ title, sub, onClose, closeLabel = 'Close', closeTestId, testId, children }: { title: ReactNode; sub?: ReactNode; onClose: () => void; closeLabel?: string; closeTestId?: string; testId?: string; children: ReactNode }) {
  return (
    <aside data-testid={testId} className="h-full flex flex-col bg-[#071630] md:border border-[rgba(224,208,171,0.18)] md:rounded-[12px] text-[#f4ecd8] overflow-hidden motion-safe:animate-[tark-fade-in_200ms_ease-out]">
      <header className="shrink-0 pl-5 pr-2.5 pt-3.5 pb-2 flex items-start justify-between gap-3">
        <div className="min-w-0 pt-1">
          <h2 className="font-serif text-[25px] max-md:text-[22px] leading-tight text-balance">{title}</h2>
          {sub && <p className="mt-1 font-sans text-[13px] leading-snug text-[#a3b1c4]">{sub}</p>}
        </div>
        <button type="button" data-testid={closeTestId} aria-label={closeLabel} onClick={onClose} className={`w-11 h-11 shrink-0 rounded-[7px] text-[#b5c1d1] hover:text-[#f4ecd8] inline-flex items-center justify-center cursor-pointer ${focusRing}`}>
          <X className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      </header>
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar px-5 pb-6">{children}</div>
    </aside>
  );
}

export function SectionHead({ children }: { children: ReactNode }) {
  return <h3 className="mt-5 mb-0.5 font-sans text-[14px] font-semibold text-[#e0d0ab]">{children}</h3>;
}

/** Something to open: its name, and at most a few words on the right. */
export function OpenRow({ label, note, onClick, testId }: { label: ReactNode; note?: ReactNode; onClick: () => void; testId?: string }) {
  return (
    <button type="button" data-testid={testId} onClick={onClick} className={`w-full min-h-12 py-2 flex items-center justify-between gap-3 text-left border-b border-[rgba(224,208,171,0.14)] font-serif text-[17px] leading-snug text-[#f4ecd8] hover:text-[#7fd6e4] cursor-pointer motion-safe:transition-colors ${insetRing}`}>
      <span className="min-w-0">{label}</span>
      <span className="shrink-0 inline-flex items-center gap-1.5 font-sans text-[13px] text-[#a3b1c4]">
        {note}
        <ChevronRight className="w-4 h-4" aria-hidden="true" />
      </span>
    </button>
  );
}

/** A heading that opens in place. Controlled, so a panel can keep one open at a time. */
export function FoldRow({ label, note, open, onToggle, testId, id, children }: { label: ReactNode; note?: ReactNode; open: boolean; onToggle: () => void; testId?: string; id: string; children: ReactNode }) {
  // Another fold closing above must not carry this heading away from the finger that tapped it
  const head = useRef<HTMLButtonElement | null>(null);
  const was = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (was.current === null || !head.current) return;
    const moved = head.current.getBoundingClientRect().top - was.current;
    was.current = null;
    const box = head.current.closest('.overflow-y-auto');
    if (box && moved) box.scrollTop += moved;
  }, [open]);
  return (
    <section className="border-b border-[rgba(224,208,171,0.14)]">
      <h3>
        <button
          ref={head}
          type="button"
          data-testid={testId}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => {
            was.current = head.current?.getBoundingClientRect().top ?? null;
            onToggle();
          }}
          className={`w-full min-h-12 py-2 flex items-center justify-between gap-3 text-left cursor-pointer ${insetRing}`}>
          <span className="min-w-0">
            <span className="block font-serif text-[18px] leading-snug text-[#f4ecd8]">{label}</span>
            {note && <span className="block mt-0.5 font-sans text-[13px] leading-snug text-[#a3b1c4]">{note}</span>}
          </span>
          <ChevronDown className={`w-[18px] h-[18px] shrink-0 text-[#e0d0ab] motion-safe:transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </h3>
      <div id={id} hidden={!open} className="pb-4">
        {open && children}
      </div>
    </section>
  );
}

export interface SegOption<K extends string> {
  key: K;
  label: string;
  /** Said aloud when the label is shortened. */
  full?: string;
  testId?: string;
}

/** One choice out of a few, in a row. On a narrow screen it slides sideways and fades at the edge. */
export function SegRow<K extends string>({ label, options, value, onChange }: { label: string; options: readonly SegOption<K>[]; value: K | null; onChange: (k: K) => void }) {
  const row = useRef<HTMLDivElement | null>(null);
  // Whatever is chosen is in sight, including when something else chose it
  useEffect(() => {
    const el = row.current;
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && on && el.scrollWidth > el.clientWidth) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [value]);
  return (
    <div ref={row} role="group" aria-label={label} className="relative flex gap-1 p-1 rounded-[9px] bg-[#050b1a] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {options.map((o) => {
        const on = o.key === value;
        return (
          <button
            key={o.key}
            type="button"
            data-testid={o.testId}
            aria-pressed={on}
            aria-label={o.full}
            onClick={() => onChange(o.key)}
            className={`min-h-11 px-3 max-md:px-2.5 flex-[1_0_auto] whitespace-nowrap rounded-[6px] font-sans text-[14px] font-semibold cursor-pointer motion-safe:transition-colors ${insetRing} ${on ? 'bg-[#e0d0ab] text-[#050b1a]' : 'text-[#b5c1d1] hover:text-[#f4ecd8]'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** An on/off choice with a tick. */
export function CheckRow({ label, hint, on, onToggle, swatch, testId }: { label: string; hint?: string; on: boolean; onToggle: () => void; swatch?: string; testId?: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} data-testid={testId} onClick={onToggle} className={`w-full min-h-11 py-1.5 flex items-center gap-3 text-left cursor-pointer ${insetRing}`}>
      <span aria-hidden="true" className={`w-5 h-5 shrink-0 rounded-[5px] border inline-flex items-center justify-center motion-safe:transition-colors ${on ? 'bg-[#e0d0ab] border-[#e0d0ab]' : 'border-[rgba(224,208,171,0.45)]'}`}>
        {on && <Check className="w-3.5 h-3.5 text-[#050b1a]" strokeWidth={3} />}
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-2 font-sans text-[15px] leading-snug text-[#dfe6ef]">
          {label}
          {swatch && <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ background: swatch }} />}
        </span>
        {hint && <span className="block font-sans text-[13px] leading-snug text-[#a3b1c4]">{hint}</span>}
      </span>
    </button>
  );
}
