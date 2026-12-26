import { useEffect, useRef, useState, type ReactNode } from 'react';

interface ReadingDrawerProps {
  label: string;
  tall?: boolean;
  z?: string;
  /** Another drawer lies on top: nothing in this one can be reached until it goes. */
  covered?: boolean;
  /** Something opened from here has taken its place: kept, out of sight, exactly as it was left. */
  away?: boolean;
  onClose: () => void;
  children: ReactNode;
}

/**
 * The one place reading happens: a column on the right, a sheet on a phone. Opening it moves focus
 * in, Escape closes it, and closing hands focus back to whatever opened it.
 */
export default function ReadingDrawer({ label, tall = false, z = 'z-30', covered = false, away = false, onClose, children }: ReadingDrawerProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  // Read before this drawer is drawn: opening it can take the very button that was pressed off the page
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(() => {
    const lost = !opener || opener === document.body;
    // Opened by a link, with nobody's focus to move
    if (lost && !navigator.userActivation?.hasBeenActive) return;
    const el = ref.current;
    el?.focus({ preventScroll: true });
    return () => {
      const at = document.activeElement;
      // Only when closing would strand focus; never pull it out of something the reader has moved on to
      if (at && at !== document.body && !el?.contains(at)) return;
      const back = lost ? null : opener.isConnected ? opener : document.querySelector<HTMLElement>('[data-testid="lens-more-toggle"]');
      (back ?? document.getElementById('globe-view'))?.focus({ preventScroll: true });
    };
  }, [opener]);
  return (
    <div
      ref={ref}
      role="region"
      aria-label={label}
      tabIndex={-1}
      inert={covered || away}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        e.stopPropagation();
        onClose();
      }}
      className={`pointer-events-auto absolute ${z} ${away ? 'invisible' : ''} left-0 right-0 bottom-0 ${tall ? 'h-[62%]' : 'h-[58%]'} md:h-auto md:left-auto md:top-4 md:right-4 md:bottom-4 md:w-[404px] flex flex-col rounded-[10px] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]`}
    >
      {children}
    </div>
  );
}
