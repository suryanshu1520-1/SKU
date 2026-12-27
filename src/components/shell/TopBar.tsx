import React from 'react';
import { CircleQuestionMark, LifeBuoy, LogIn, PanelLeft } from 'lucide-react';
import BrandLogo from '../BrandLogo';
import { Button, IconButton } from '../ui';
import { NAV_ITEMS, type NavItem, type NavTab } from '../../lib/navItems';
import { calculateExamCountdown } from '../../lib/candidatePreferences';
import type { CandidatePreferences } from '../../types';

interface TopBarProps {
  activeId: NavItem['id'] | null;
  signedIn: boolean;
  preferences: CandidatePreferences;
  /** On a desktop this bar shows only when the dock has been moved to the top. */
  desktop: boolean;
  /** The exam hall lays itself out under a taller phone header with its own row of links. */
  withLinksOnMobile: boolean;
  onNavigate: (id: NavItem['id']) => void;
  onIntent: (tab: NavTab) => void;
  onSignIn: () => void;
  onUseDock: () => void;
  onEditTrack: () => void;
  onStartTour: () => void;
  onOpenHelp?: () => void;
}

export default function TopBar({
  activeId,
  signedIn,
  preferences,
  desktop,
  withLinksOnMobile,
  onNavigate,
  onIntent,
  onSignIn,
  onUseDock,
  onEditTrack,
  onStartTour,
  onOpenHelp,
}: TopBarProps) {
  const countdown = calculateExamCountdown(preferences.targetYear);
  const items = NAV_ITEMS.filter((item) => signedIn || !item.requiresAuth);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 flex flex-col border-b border-line bg-well font-sans md:h-16 md:flex-row md:items-center md:gap-4 md:px-6 ${
        withLinksOnMobile ? 'h-[108px]' : 'h-14'
      } ${desktop ? '' : 'md:hidden'}`}
    >
      <div className="flex h-14 shrink-0 items-center justify-between px-4 md:h-auto md:px-0">
        <BrandLogo size="sm" showSubtitle={false} onClick={() => onNavigate('home')} />
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            data-tour="candidate-track"
            onClick={onEditTrack}
            aria-label={`${countdown.daysRemaining} days to ${countdown.label}. Edit your exam year and optional subject.`}
            className="h-11 rounded-md px-2 text-ui text-ink-2 cursor-pointer"
          >
            <span className="font-semibold tabular-nums text-gold">{countdown.daysRemaining}</span> days
          </button>
          {!signedIn && <Button size="sm" variant="primary" onClick={onSignIn}>Sign in</Button>}
        </div>
      </div>

      <nav
        aria-label="Pages"
        className={`no-scrollbar min-w-0 flex-1 items-center gap-1 overflow-x-auto px-4 md:flex md:px-0 ${withLinksOnMobile ? 'flex' : 'hidden'}`}
      >
        {items.map((item) => {
          const active = activeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-tour={`nav-${item.id}`}
              aria-current={active ? 'page' : undefined}
              title={`${item.label} (Alt ${item.hotkey})`}
              onPointerEnter={() => item.id !== 'home' && onIntent(item.id)}
              onClick={() => onNavigate(item.id)}
              className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-md px-2.5 text-ui font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-offset-[-2px] ${
                active ? 'bg-gold/10 text-ink' : 'text-ink-3 hover:bg-raised/60 hover:text-ink'
              }`}
            >
              <item.icon className={`size-4 ${active ? 'text-gold' : ''}`} strokeWidth={1.75} />
              <span className="md:hidden xl:inline">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      <div className="hidden shrink-0 items-center gap-1 md:flex">
        <button
          type="button"
          data-tour="candidate-track"
          onClick={onEditTrack}
          title="Edit your exam year and optional subject"
          className="mr-1 h-9 rounded-md border border-line px-3 text-ui text-ink-2 transition-colors duration-150 hover:border-line-strong hover:text-ink cursor-pointer"
        >
          <span className="font-semibold tabular-nums text-gold">{countdown.daysRemaining}</span> days
          <span className="hidden lg:inline"> to {countdown.label}</span>
        </button>
        <IconButton icon={CircleQuestionMark} label="Take the tour" onClick={onStartTour} />
        <IconButton icon={LifeBuoy} label="Help & support" onClick={() => onOpenHelp?.()} />
        <IconButton icon={PanelLeft} label="Move to the side (Alt [)" onClick={onUseDock} />
        {!signedIn && <Button size="sm" variant="primary" icon={LogIn} className="ml-1 h-9" onClick={onSignIn}>Sign in</Button>}
      </div>
    </header>
  );
}
