import React, { useState, useEffect, useCallback, useRef } from 'react';
import { X } from 'lucide-react';
import { Button, IconButton } from './ui';
import { NAV_ITEMS, type NavTab } from '../lib/navItems';

interface TourStep {
  id: string;
  targetSelector: string;
  fallbackSelector?: string;
  title: string;
  body: string;
  /** Said on a phone, where the page is laid out differently. */
  phoneBody?: string;
  targetTab?: NavTab;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'brand',
    targetSelector: '[data-tour="nav-brand"]',
    fallbackSelector: 'header',
    title: 'Everything is one step away',
    body: 'This is where you move around Tark. On a computer it opens when you point at it, and you can pin it open or move it to the top of the page.',
    phoneBody: 'The pages you use most are along the bottom. Everything else is under More.',
  },
  {
    id: 'tracker',
    targetSelector: '[data-tour="nav-tracker"]',
    title: 'Start with the Daily Brief',
    body: 'New policy from PIB, RBI, PRS and The Hindu, cut down to what the exam asks about. The daily edition is ten stories, about five minutes of reading.',
    targetTab: 'tracker',
  },
  {
    id: 'grounding',
    targetSelector: '[data-tour="grounding-info"]',
    fallbackSelector: '[data-tour="nav-tracker"]',
    title: 'Check where a fact came from',
    body: 'Every figure in a brief is compared with the original release. Open the source on any story to read the exact sentence before you use it in an answer.',
    targetTab: 'tracker',
  },
  {
    id: 'arena',
    targetSelector: '[data-tour="nav-arena"]',
    title: 'Test yourself in the arena',
    body: 'Sit a full paper on one clock, race through 25 questions, or practise one subject at your own pace. Marking follows UPSC: 2 for right, 0.66 off for wrong.',
    targetTab: 'arena',
  },
  {
    id: 'observatory',
    targetSelector: '[data-tour="nav-observatory"]',
    fallbackSelector: '[data-tour="nav-library"]',
    title: 'See what gets asked',
    body: 'The Observatory sorts past papers by topic, so you can see which ones keep coming back before you plan your week.',
    targetTab: 'observatory',
  },
  {
    id: 'track',
    targetSelector: '[data-tour="candidate-track"]',
    fallbackSelector: 'header',
    title: 'Tell us what you are preparing for',
    body: 'Set your exam year and optional subject here. The Daily Brief then points out the stories that matter for your papers.',
  },
];

const CARD_WIDTH = 352;
const CARD_HEIGHT = 230;
const GAP = 14;
const EDGE = 16;

/** Desktop and phone navigation are both in the page, so take the one that is on screen. */
function visibleElement(selector: string): HTMLElement | null {
  return Array.from(document.querySelectorAll<HTMLElement>(selector)).find((node) => {
    const { width, height } = node.getBoundingClientRect();
    return width > 0 && height > 0;
  }) ?? null;
}

function place(rect: DOMRect | null, width: number) {
  const { innerWidth: w, innerHeight: h } = window;
  const clampX = (x: number) => Math.max(EDGE, Math.min(x, w - width - EDGE));
  const clampY = (y: number) => Math.max(EDGE, Math.min(y, h - CARD_HEIGHT - EDGE));
  if (!rect) return { left: clampX((w - width) / 2), top: clampY((h - CARD_HEIGHT) / 2) };
  const middle = clampY(rect.top + rect.height / 2 - CARD_HEIGHT / 2);
  if (rect.right + GAP + width <= w - EDGE && rect.left < w / 2) return { left: rect.right + GAP, top: middle };
  const left = clampX(rect.left + rect.width / 2 - width / 2);
  if (rect.bottom + GAP + CARD_HEIGHT <= h - EDGE) return { left, top: rect.bottom + GAP };
  return { left, top: clampY(rect.top - CARD_HEIGHT - GAP) };
}

interface WebsiteTourProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab?: (tab: NavTab) => void;
}

export function WebsiteTour({
  isOpen,
  onClose,
  onNavigateTab,
}: WebsiteTourProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const step = TOUR_STEPS[currentStepIndex];
  const goToTab = useRef(onNavigateTab);
  goToTab.current = onNavigateTab;

  const updateTargetRect = useCallback(() => {
    if (!step) return;
    const target = visibleElement(step.targetSelector) ?? (step.fallbackSelector ? visibleElement(step.fallbackSelector) : null);
    setTargetRect(target ? target.getBoundingClientRect() : null);
  }, [step]);

  // Navigate tabs if step requires it
  useEffect(() => {
    if (!isOpen || !step) return;

    if (step.targetTab) goToTab.current?.(step.targetTab);

    // Allow time for DOM updates
    const timer = setTimeout(() => {
      updateTargetRect();
    }, 150);

    return () => clearTimeout(timer);
  }, [isOpen, currentStepIndex, step, updateTargetRect]);

  // Listen to window scroll & resize to update spotlight geometry
  useEffect(() => {
    if (!isOpen) return;

    window.addEventListener('resize', updateTargetRect);
    window.addEventListener('scroll', updateTargetRect, true);

    return () => {
      window.removeEventListener('resize', updateTargetRect);
      window.removeEventListener('scroll', updateTargetRect, true);
    };
  }, [isOpen, updateTargetRect]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleFinish();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, currentStepIndex]);

  const handleNext = () => {
    if (currentStepIndex < TOUR_STEPS.length - 1) {
      setCurrentStepIndex((prev) => prev + 1);
    } else {
      handleFinish();
    }
  };

  const handlePrev = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  };

  const handleFinish = () => {
    try {
      localStorage.setItem('tark_website_tour_completed', 'true');
    } catch {
      // ignore local storage restrictions
    }
    onClose();
  };

  if (!isOpen || !step) return null;

  const width = Math.min(CARD_WIDTH, window.innerWidth - EDGE * 2);
  const shortcut = NAV_ITEMS.find((item) => item.id === step.targetTab)?.hotkey;
  const pad = 6;

  return (
    <div className="fixed inset-0 z-[800] font-sans" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <div className="absolute inset-0" onClick={handleFinish} />
      {/* One element draws both the frame and the dimmed page around it. */}
      <div
        className={`pointer-events-none fixed rounded-lg transition-[top,left,width,height] duration-200 ease-out-quint motion-reduce:transition-none ${targetRect ? 'border-2 border-gold' : ''}`}
        style={{
          top: targetRect ? targetRect.top - pad : 0,
          left: targetRect ? targetRect.left - pad : 0,
          width: targetRect ? targetRect.width + pad * 2 : 0,
          height: targetRect ? targetRect.height + pad * 2 : 0,
          boxShadow: '0 0 0 200vmax rgba(5, 11, 26, 0.8)',
        }}
      />
      <div className="fixed rounded-lg border border-line-strong bg-panel p-5 text-ink shadow-pop transition-[top,left] duration-200 ease-out-quint motion-reduce:transition-none" style={{ ...place(targetRect, width), width }}>
        <div className="flex items-start justify-between gap-3">
          <h2 id="tour-title" className="text-lg font-semibold leading-snug">{step.title}</h2>
          <IconButton label="Close the tour" icon={X} onClick={handleFinish} className="-mr-2 -mt-1.5" />
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-2" aria-live="polite">{(window.innerWidth < 768 && step.phoneBody) || step.body}</p>
        {shortcut && <p className="mt-2 hidden text-ui text-ink-3 md:block">Shortcut: {shortcut}</p>}
        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="text-ui tabular-nums text-ink-3">{currentStepIndex + 1} of {TOUR_STEPS.length}</span>
          <div className="flex gap-2">
            {currentStepIndex > 0 && <Button size="sm" variant="quiet" onClick={handlePrev}>Back</Button>}
            <Button autoFocus size="sm" variant="primary" onClick={handleNext}>{currentStepIndex === TOUR_STEPS.length - 1 ? 'Done' : 'Next'}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
