import React from 'react';
import { Info } from 'lucide-react';

interface InfoTooltipProps {
  text: string;
}

export default function InfoTooltip({ text }: InfoTooltipProps) {
  return (
    <div
      tabIndex={0}
      role="tooltip"
      aria-label={text}
      className="relative group inline-flex items-center outline-none focus-visible:ring-1 focus-visible:ring-teal rounded-md cursor-help"
    >
      <Info className="w-3.5 h-3.5 text-ink-2 group-hover:text-gold group-focus-visible:text-gold transition-colors" />
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-all duration-200 z-50 pointer-events-none">
        <div className="bg-panel border border-line rounded-md px-3 py-2 shadow-pop max-w-[260px]">
          <p className="text-xs leading-relaxed text-ink font-sans whitespace-normal">
            {text}
          </p>
        </div>
        <div className="absolute top-full left-1/2 -translate-x-1/2 w-2 h-2 bg-panel border-r border-b border-line rotate-45 -mt-1" />
      </div>
    </div>
  );
}