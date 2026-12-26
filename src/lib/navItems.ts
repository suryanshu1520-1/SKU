import React from 'react';
import {
  BookOpenText,
  Bookmark,
  CircleUser,
  Earth,
  Feather,
  Globe,
  House,
  Landmark,
  ListChecks,
  Newspaper,
  Rss,
  Scale,
  SlidersHorizontal,
  Swords,
  Telescope,
  Trophy,
} from 'lucide-react';

export type NavTab = 'arena' | 'tracker' | 'library' | 'humanities' | 'observatory' | 'globe' | 'leaderboard' | 'profile';

type NavIcon = React.ComponentType<{ className?: string; strokeWidth?: number }>;

export interface NavItem {
  id: NavTab | 'home';
  label: string;
  shortLabel: string;
  icon: NavIcon;
  /** Alt + this key. Numbers run in the same order as the dock. */
  hotkey: string;
  requiresAuth?: boolean;
}

export interface NavGroup {
  id: string;
  /** Shown when the dock is open. */
  label?: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'daily',
    items: [
      { id: 'home', label: 'Home', shortLabel: 'Home', icon: House, hotkey: '1' },
      { id: 'tracker', label: 'Daily Brief', shortLabel: 'Brief', icon: Newspaper, hotkey: '2' },
      { id: 'arena', label: 'Test Arena', shortLabel: 'Arena', icon: Swords, hotkey: '3' },
    ],
  },
  {
    id: 'study',
    label: 'Study',
    items: [
      { id: 'library', label: 'Study Library', shortLabel: 'Library', icon: BookOpenText, hotkey: '4' },
      { id: 'humanities', label: 'Primary Thinkers', shortLabel: 'Thinkers', icon: Feather, hotkey: '5' },
      { id: 'observatory', label: 'Observatory', shortLabel: 'Observatory', icon: Telescope, hotkey: '6' },
      { id: 'globe', label: 'Earth Systems', shortLabel: 'Earth', icon: Earth, hotkey: '7' },
    ],
  },
  {
    id: 'progress',
    label: 'Progress',
    items: [
      { id: 'leaderboard', label: 'Leaderboard', shortLabel: 'Ranks', icon: Trophy, hotkey: '8' },
      { id: 'profile', label: 'Profile', shortLabel: 'Profile', icon: CircleUser, hotkey: '9', requiresAuth: true },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

/** Letter shortcuts kept from the first version of the dock. */
export const NAV_LETTER_KEYS: Record<string, NavTab> = { o: 'observatory', p: 'profile', g: 'globe' };

/** Tools for the Daily Brief. Each one dispatches `tark:brief-action` with its id. */
export const BRIEF_TOOLS: Array<{ id: string; label: string; icon: NavIcon }> = [
  { id: 'signals', label: 'All briefs', icon: Rss },
  { id: 'edition', label: "Today's edition", icon: ListChecks },
  { id: 'international', label: 'International', icon: Globe },
  { id: 'prs', label: 'Bills and Acts', icon: Scale },
  { id: 'pib', label: 'PIB digest', icon: Landmark },
  { id: 'saved', label: 'Saved', icon: Bookmark },
  { id: 'filters', label: 'Filters', icon: SlidersHorizontal },
];

export const runBriefTool = (id: string) => window.dispatchEvent(new CustomEvent('tark:brief-action', { detail: id }));
