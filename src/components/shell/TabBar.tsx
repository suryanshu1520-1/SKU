import React, { useState } from 'react';
import { ChevronRight, CircleQuestionMark, Ellipsis, LifeBuoy, LogIn } from 'lucide-react';
import { Dialog } from '../ui';
import { BRIEF_TOOLS, NAV_ITEMS, runBriefTool, type NavItem } from '../../lib/navItems';

/** Phone navigation: the four most-used pages in reach of a thumb, everything else one tap away. */

const PRIMARY: Array<NavItem['id']> = ['home', 'tracker', 'arena', 'library'];

interface TabBarProps {
  activeId: NavItem['id'] | null;
  signedIn: boolean;
  onNavigate: (id: NavItem['id']) => void;
  onSignIn: () => void;
  onStartTour: () => void;
  onOpenHelp?: () => void;
}

function SheetRow({ icon: Icon, label, active, onClick }: { icon: NavItem['icon']; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex h-12 w-full items-center gap-3 rounded-md px-3 text-left text-base cursor-pointer ${active ? 'bg-gold/10 text-ink' : 'text-ink-2 active:bg-raised'}`}
    >
      <Icon className={`size-5 ${active ? 'text-gold' : 'text-ink-3'}`} strokeWidth={1.75} />
      <span className="flex-1">{label}</span>
      <ChevronRight className="size-4 text-ink-3" />
    </button>
  );
}

export default function TabBar({ activeId, signedIn, onNavigate, onSignIn, onStartTour, onOpenHelp }: TabBarProps) {
  const [open, setOpen] = useState(false);
  const visible = NAV_ITEMS.filter((item) => signedIn || !item.requiresAuth);
  const primary = PRIMARY.map((id) => visible.find((item) => item.id === id)!);
  const rest = visible.filter((item) => !PRIMARY.includes(item.id));
  const inMore = rest.some((item) => item.id === activeId);
  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  const tab = (active: boolean) =>
    `flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer focus-visible:outline-offset-[-2px] ${active ? 'text-ink' : 'text-ink-3'}`;

  return (
    <>
      <nav
        aria-label="Pages"
        data-tour="nav-brand"
        className="fixed inset-x-0 bottom-0 z-40 flex h-[calc(3.75rem+env(safe-area-inset-bottom))] border-t border-line bg-well pb-[env(safe-area-inset-bottom)] font-sans md:hidden"
      >
        {primary.map((item) => {
          const active = activeId === item.id;
          return (
            <button key={item.id} type="button" data-tour={`nav-${item.id}`} aria-current={active ? 'page' : undefined} onClick={() => onNavigate(item.id)} className={tab(active)}>
              <item.icon className={`size-5 ${active ? 'text-gold' : ''}`} strokeWidth={1.75} />
              {item.shortLabel}
            </button>
          );
        })}
        <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} className={tab(inMore)}>
          <Ellipsis className={`size-5 ${inMore ? 'text-gold' : ''}`} strokeWidth={1.75} />
          More
        </button>
      </nav>

      <Dialog isOpen={open} onClose={() => setOpen(false)} title="More">
        <div className="-mx-3 space-y-0.5 pb-3">
          {rest.map((item) => (
            <SheetRow key={item.id} icon={item.icon} label={item.label} active={activeId === item.id} onClick={run(() => onNavigate(item.id))} />
          ))}
          {!signedIn && <SheetRow icon={LogIn} label="Sign in" onClick={run(onSignIn)} />}
          <SheetRow icon={CircleQuestionMark} label="Take the tour" onClick={run(onStartTour)} />
          <SheetRow icon={LifeBuoy} label="Help & support" onClick={run(() => onOpenHelp?.())} />
          {activeId === 'tracker' && (
            <>
              <p className="px-3 pb-1 pt-4 text-ui text-ink-3">In the Daily Brief</p>
              {BRIEF_TOOLS.map((tool) => (
                <SheetRow key={tool.id} icon={tool.icon} label={tool.label} onClick={run(() => runBriefTool(tool.id))} />
              ))}
            </>
          )}
        </div>
      </Dialog>
    </>
  );
}
