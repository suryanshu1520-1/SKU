import React, { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import type { CausalChainStep } from '../../types/earthSystems';

/**
 * Guided "walk the chain": each of the four causal steps is paired with a camera scale
 * (planet → region → local → human consequence) so the globe itself narrates the chain.
 */
export const WALK_STEPS: {
  key: keyof CausalChainStep;
  label: string;
  scale: string;
}[] = [
  { key: 'primary_planetary_driver', label: 'Planetary driver', scale: 'Planetary scale' },
  { key: 'regional_mechanism', label: 'Regional mechanism', scale: 'Regional scale' },
  { key: 'local_derivative_feature', label: 'Local feature', scale: 'Local scale' },
  { key: 'consequence', label: 'Consequence', scale: 'Human scale' },
];

interface ChainWalkOverlayProps {
  title: string;
  chain: CausalChainStep;
  step: number;
  onStep: (step: number) => void;
  onExit: () => void;
}

export default function ChainWalkOverlay({ title, chain, step, onStep, onExit }: ChainWalkOverlayProps) {
  const current = WALK_STEPS[step];
  // The button that started the walk has gone: the walk takes the focus, and its arrow keys with it
  const box = useRef<HTMLElement | null>(null);
  useEffect(() => box.current?.focus({ preventScroll: true }), []);
  const isFirst = step === 0;
  const isLast = step === WALK_STEPS.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (e.key === 'ArrowRight' && !isLast) {
        e.preventDefault();
        onStep(step + 1);
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        e.preventDefault();
        onStep(step - 1);
      } else if (e.key === 'Escape') {
        onExit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, isFirst, isLast, onStep, onExit]);

  return (
    <section
      ref={box}
      tabIndex={-1}
      aria-label={`Walking the causal chain: ${title}`}
      className="w-full outline-none bg-[#071630] border border-[rgba(224,208,171,0.2)] text-[#f4ecd8] motion-safe:animate-[tark-fade-in_240ms_ease-out]"
    >
      <header className="flex items-center gap-3 px-4 md:px-5 pt-3">
        <p className="flex-1 min-w-0 font-sans text-[12px] text-[#8fa0b8] truncate">
          Walking the chain · {title}
        </p>
        <button
          type="button"
          onClick={onExit}
          aria-label="Exit guided walk"
          className="w-9 h-9 -mr-2 shrink-0 rounded-[7px] text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.06)] inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e0d0ab]"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </header>

      {/* Four-scale progress: each segment is a jump target */}
      <ol className="grid grid-cols-4 gap-1.5 px-4 md:px-5 mt-2" aria-label="Chain steps">
        {WALK_STEPS.map((s, i) => {
          const done = i < step;
          const active = i === step;
          return (
            <li key={s.key}>
              <button
                type="button"
                onClick={() => onStep(i)}
                aria-current={active ? 'step' : undefined}
                className="w-full text-left pt-2 pb-1 cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]"
              >
                <span
                  aria-hidden="true"
                  className={`block h-[2px] motion-safe:transition-colors ${
                    active ? 'bg-[#e0d0ab]' : done ? 'bg-[#5fc4d4]' : 'bg-[rgba(224,208,171,0.16)] group-hover:bg-[rgba(224,208,171,0.4)]'
                  }`}
                />
                <span
                  className={`hidden sm:block font-sans text-[11px] mt-1.5 truncate ${
                    active ? 'text-[#f4ecd8]' : 'text-[#6e7d94] group-hover:text-[#b5c1d1]'
                  }`}
                >
                  {String(i + 1).padStart(2, '0')} {s.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="px-4 md:px-5 pt-3 pb-4" aria-live="polite">
        <p className="font-sans text-[12px] text-[#5fc4d4]">
          {current.scale} · {current.label}
        </p>
        <p
          key={step}
          className="font-serif text-[18px] md:text-[20px] leading-[1.45] mt-1.5 max-w-[62ch] motion-safe:animate-[tark-fade-in_320ms_ease-out]"
        >
          {chain[current.key]}
        </p>
      </div>

      <footer className="flex items-center gap-2 px-4 md:px-5 pb-3.5">
        <span className="hidden md:inline font-sans text-[11px] text-[#6e7d94] flex-1">← → to step · Esc to exit</span>
        <span className="md:hidden flex-1" />
        <button
          type="button"
          onClick={() => onStep(step - 1)}
          disabled={isFirst}
          className="h-10 max-md:h-11 px-3 rounded-[7px] border border-[rgba(224,208,171,0.2)] text-[#e0d0ab] text-[13px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back
        </button>
        <button
          type="button"
          onClick={() => (isLast ? onExit() : onStep(step + 1))}
          className="h-10 max-md:h-11 px-4 rounded-[7px] bg-[#e0d0ab] hover:bg-[#f4ecd8] text-[#050b1a] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]"
        >
          {isLast ? 'Back to dossier' : 'Next scale'}
          {!isLast && <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
        </button>
      </footer>
    </section>
  );
}
