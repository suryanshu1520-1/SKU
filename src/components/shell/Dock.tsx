import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CircleQuestionMark, LifeBuoy, LogIn, PanelTop, Pin, PinOff } from 'lucide-react';
import { TarkSigil, TarkWordmark } from '../BrandLogo';
import { BRIEF_TOOLS, NAV_GROUPS, runBriefTool, type NavItem, type NavTab } from '../../lib/navItems';
import { calculateExamCountdown } from '../../lib/candidatePreferences';
import { getOptionalSubject } from '../../data/optional-subjects';
import type { CandidatePreferences } from '../../types';

/**
 * The dock.
 *
 * Closed, it is a 64px column of icons. Resting the pointer on it, or tabbing into it, opens it
 * over the page with names and shortcuts, so nothing underneath moves. Pinning keeps it open and
 * gives it its own column. Icons hold the same position in every state.
 *
 * During a test it goes quiet: it dims and no longer opens on hover.
 */

const OPEN_DELAY = 110;
const CLOSE_DELAY = 260;

interface DockProps {
  activeId: NavItem['id'] | null;
  signedIn: boolean;
  pinned: boolean;
  quiet: boolean;
  preferences: CandidatePreferences;
  onTogglePin: () => void;
  onNavigate: (id: NavItem['id']) => void;
  onIntent: (tab: NavTab) => void;
  onSignIn: () => void;
  onUseTopBar: () => void;
  onEditTrack: () => void;
  onStartTour: () => void;
  onOpenHelp?: () => void;
}

type RowIcon = React.ComponentType<{ className?: string; strokeWidth?: number }>;

interface RowProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: RowIcon;
  label: string;
  hint?: string;
  open: boolean;
  active?: boolean;
  tone?: 'nav' | 'tool' | 'primary';
}

function Row({ icon: Icon, label, hint, open, active, tone = 'nav', className = '', ...rest }: RowProps) {
  const surface =
    tone === 'primary'
      ? 'bg-gold font-semibold text-on-gold hover:bg-ink'
      : active
      ? 'bg-gold/10 font-medium text-ink'
      : 'text-ink-2 hover:bg-raised/60 hover:text-ink';
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={active && tone === 'nav' ? 'page' : undefined}
      title={open ? undefined : label}
      className={`group/row flex w-full items-center overflow-hidden rounded-md text-left text-sm transition-colors duration-150 cursor-pointer focus-visible:outline-offset-[-2px] ${
        tone === 'tool' ? 'h-9' : 'h-10'
      } ${surface} ${className}`}
      {...rest}
    >
      <span className="flex w-12 shrink-0 items-center justify-center">
        <Icon className={`size-[18px] ${active ? 'text-gold' : ''}`} strokeWidth={1.75} />
      </span>
      <span
        aria-hidden="true"
        className={`flex min-w-0 flex-1 items-center justify-between gap-2 pr-3 whitespace-nowrap transition-opacity duration-150 ${
          open ? 'opacity-100 delay-75' : 'opacity-0'
        }`}
      >
        <span className="truncate">{label}</span>
        {hint && <span className="text-xs tabular-nums text-ink-3 opacity-0 transition-opacity duration-150 group-hover/row:opacity-100 group-focus-visible/row:opacity-100">{hint}</span>}
      </span>
    </button>
  );
}

/** A group's caption. Closed, the same space holds a short rule, so icons never shift. */
function Caption({ label, open }: { label: string; open: boolean }) {
  return (
    <div className="relative h-8">
      <span className={`absolute left-4 top-1/2 h-px w-4 bg-line-strong transition-opacity duration-150 ${open ? 'opacity-0' : 'opacity-100'}`} />
      <span className={`absolute inset-x-3.5 bottom-1.5 whitespace-nowrap text-xs text-ink-3 transition-opacity duration-150 ${open ? 'opacity-100 delay-75' : 'opacity-0'}`}>
        {label}
      </span>
    </div>
  );
}

export default function Dock({
  activeId,
  signedIn,
  pinned,
  quiet,
  preferences,
  onTogglePin,
  onNavigate,
  onIntent,
  onSignIn,
  onUseTopBar,
  onEditTrack,
  onStartTour,
  onOpenHelp,
}: DockProps) {
  const [peek, setPeek] = useState(false);
  const [briefTool, setBriefTool] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const ref = useRef<HTMLElement>(null);
  const open = pinned || (peek && !quiet);

  const schedule = useCallback((next: boolean, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPeek(next), delay);
  }, []);
  const closeNow = useCallback(() => {
    window.clearTimeout(timer.current);
    setPeek(false);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // The tour can ask the dock to open and close.
  useEffect(() => {
    const onPeek = (event: Event) => setPeek(Boolean((event as CustomEvent<{ id?: string | null }>).detail?.id));
    window.addEventListener('tark:rail-peek', onPeek);
    return () => window.removeEventListener('tark:rail-peek', onPeek);
  }, []);

  // The Daily Brief reports which of its views is showing.
  useEffect(() => {
    const onState = (event: Event) => setBriefTool((event as CustomEvent<string | null>).detail);
    window.addEventListener('tark:brief-state', onState);
    return () => window.removeEventListener('tark:brief-state', onState);
  }, []);

  const go = (id: NavItem['id']) => {
    closeNow();
    onNavigate(id);
  };

  const countdown = calculateExamCountdown(preferences.targetYear);
  const optional = getOptionalSubject(preferences.optionalSubject)?.shortName;
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => signedIn || !item.requiresAuth),
  }));

  return (
    <aside
      ref={ref}
      aria-label="Main navigation"
      data-open={open}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && !quiet) schedule(true, OPEN_DELAY);
      }}
      onPointerLeave={() => {
        if (!ref.current?.contains(document.activeElement) || !document.activeElement?.matches(':focus-visible')) {
          schedule(false, CLOSE_DELAY);
        }
      }}
      onFocus={(event) => {
        if (event.target.matches(':focus-visible') && !quiet) schedule(true, 0);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) schedule(false, 0);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && peek) {
          closeNow();
          (document.activeElement as HTMLElement | null)?.blur();
        }
      }}
      className={`fixed inset-y-0 left-0 z-40 hidden select-none flex-col overflow-hidden border-r border-line bg-well font-sans transition-[width,opacity,box-shadow] duration-200 ease-out-quint motion-reduce:transition-none md:flex ${
        open ? 'w-56' : 'w-16'
      } ${open && !pinned ? 'shadow-pop' : ''} ${quiet ? 'opacity-55 hover:opacity-100 focus-within:opacity-100' : ''}`}
    >
      <button
        type="button"
        data-tour="nav-brand"
        aria-label="Tark home"
        onClick={() => go('home')}
        className="flex h-16 shrink-0 items-center cursor-pointer focus-visible:outline-offset-[-2px]"
      >
        <span className="flex w-16 shrink-0 justify-center">
          <TarkSigil size={22} />
        </span>
        <span className={`-ml-1 transition-opacity duration-150 ${open ? 'opacity-100 delay-75' : 'opacity-0'}`}>
          <TarkWordmark height={14} />
        </span>
      </button>

      <div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-2">
        <button
          type="button"
          data-tour="candidate-track"
          onClick={() => {
            closeNow();
            onEditTrack();
          }}
          aria-label={`${countdown.daysRemaining} days to ${countdown.label}. Edit your exam year and optional subject.`}
          title={open ? undefined : `${countdown.daysRemaining} days to ${countdown.label}`}
          className="group/row mb-2 flex h-12 w-full shrink-0 items-center overflow-hidden rounded-md border border-line text-left transition-colors duration-150 hover:border-line-strong hover:bg-raised/60 cursor-pointer focus-visible:outline-offset-[-2px]"
        >
          <span className="flex w-[46px] shrink-0 flex-col items-center leading-none">
            <span className="text-sm font-semibold tabular-nums text-gold">{countdown.daysRemaining}</span>
            <span className="mt-1 text-xs leading-none text-ink-3">days</span>
          </span>
          <span className={`min-w-0 flex-1 pr-3 whitespace-nowrap leading-tight transition-opacity duration-150 ${open ? 'opacity-100 delay-75' : 'opacity-0'}`}>
            <span className="block truncate text-ui text-ink">to {countdown.label}</span>
            <span className="mt-0.5 block truncate text-xs text-ink-3">{optional || 'General Studies'}</span>
          </span>
        </button>

        <nav aria-label="Pages" className="shrink-0">
          {groups.map((group) => (
            <React.Fragment key={group.id}>
              {group.label && <Caption label={group.label} open={open} />}
              <ul className="space-y-0.5">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <Row
                      icon={item.icon}
                      label={item.label}
                      hint={`Alt ${item.hotkey}`}
                      open={open}
                      active={activeId === item.id}
                      data-tour={`nav-${item.id}`}
                      onPointerEnter={() => item.id !== 'home' && onIntent(item.id)}
                      onClick={() => go(item.id)}
                    />
                  </li>
                ))}
              </ul>
            </React.Fragment>
          ))}
        </nav>

        {activeId === 'tracker' && (
          <div role="group" aria-label="Daily Brief views" className="page-enter shrink-0 pb-2">
            <Caption label="In the Daily Brief" open={open} />
            <ul className="space-y-0.5">
              {BRIEF_TOOLS.map((tool) => (
                <li key={tool.id}>
                  <Row
                    icon={tool.icon}
                    label={tool.label}
                    open={open}
                    tone="tool"
                    active={briefTool === tool.id}
                    onClick={() => runBriefTool(tool.id)}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="shrink-0 space-y-0.5 border-t border-line p-2">
        {!signedIn && <Row icon={LogIn} label="Sign in" open={open} tone="primary" className="mb-1.5" onClick={() => { closeNow(); onSignIn(); }} />}
        <Row icon={CircleQuestionMark} label="Take the tour" open={open} tone="tool" onClick={() => { closeNow(); onStartTour(); }} />
        <Row icon={LifeBuoy} label="Help & support" open={open} tone="tool" onClick={() => { closeNow(); onOpenHelp?.(); }} />
        <Row icon={PanelTop} label="Move to the top" open={open} tone="tool" hint="Alt [" onClick={onUseTopBar} />
        {!quiet && (
          <Row
            icon={pinned ? PinOff : Pin}
            label={pinned ? 'Unpin' : 'Keep open'}
            open={open}
            tone="tool"
            aria-pressed={pinned}
            onClick={() => {
              if (pinned) closeNow();
              onTogglePin();
            }}
          />
        )}
      </div>
    </aside>
  );
}
