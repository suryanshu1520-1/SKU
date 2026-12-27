import { useCallback, useEffect, useRef, useState } from 'react';

export const PRINTING_BODY_CLASS = 'tark-printing-sheet';

/**
 * Coordinates mounting a print-only portal into `document.body`, setting a
 * descriptive `document.title` for the browser's suggested PDF filename,
 * invoking `window.print()`, and restoring `document.title` + unmounting
 * immediately on `afterprint`.
 */
export function usePrintSheet() {
  const [isPrinting, setIsPrinting] = useState(false);
  const activeRef = useRef(false);
  const originalTitleRef = useRef<string | null>(null);

  const triggerPrint = useCallback((documentTitle: string) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (activeRef.current) return;
    activeRef.current = true;
    originalTitleRef.current = document.title;
    if (documentTitle) {
      document.title = documentTitle;
    }
    document.body.classList.add(PRINTING_BODY_CLASS);
    setIsPrinting(true);
  }, []);

  useEffect(() => {
    if (!isPrinting || typeof window === 'undefined' || typeof document === 'undefined') return;

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      activeRef.current = false;
      if (originalTitleRef.current !== null) {
        document.title = originalTitleRef.current;
        originalTitleRef.current = null;
      }
      document.body.classList.remove(PRINTING_BODY_CLASS);
      setIsPrinting(false);
    };

    window.addEventListener('afterprint', cleanup);

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        try {
          window.print();
        } catch {
          cleanup();
        }
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.removeEventListener('afterprint', cleanup);
      if (!cleaned) {
        cleaned = true;
        activeRef.current = false;
        if (originalTitleRef.current !== null) {
          document.title = originalTitleRef.current;
          originalTitleRef.current = null;
        }
        document.body.classList.remove(PRINTING_BODY_CLASS);
      }
    };
  }, [isPrinting]);

  return { isPrinting, triggerPrint };
}
