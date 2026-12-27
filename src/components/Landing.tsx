import type { MouseEvent } from 'react';
import type { CandidatePreferences } from '../types';
import IntelligencePreview from './landing/IntelligencePreview';
import LandingTrial from './landing/LandingTrial';
import SupportTark from './SupportTark';
import { SUPPORT_OPEN } from '../lib/support';
import { buttonClass } from './ui';

interface LandingProps {
  onNavigateArena: () => void;
  onNavigateTracker: () => void;
  onNavigateLibrary?: () => void;
  onNavigateHumanities?: () => void;
  onNavigateObservatory?: () => void;
  onNavigateGlobe?: () => void;
  onNavigateLeaderboard?: () => void;
  onNavigateManifesto?: () => void;
  onNavigateLegal?: (type: 'privacy' | 'terms' | 'refund') => void;
  onOpenHelp?: () => void;
  onLaunchConveyor?: () => void;
  candidatePreferences?: CandidatePreferences;
}

/** Real addresses, so new tabs, link previews and the browser's own navigation keep working. */
function local(navigate?: () => void) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (!navigate || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate();
  };
}

const shell = 'mx-auto w-full max-w-6xl px-5 md:px-10';
const heading = 'font-serif text-4xl font-medium leading-tight tracking-tight text-ink text-balance md:text-5xl';
const copy = 'text-base leading-relaxed text-ink-2 md:text-lg md:leading-relaxed';

export default function Landing({
  onNavigateArena, onNavigateTracker, onNavigateLibrary, onNavigateHumanities, onNavigateObservatory, onNavigateGlobe, onNavigateManifesto, onNavigateLegal, onOpenHelp, onLaunchConveyor,
}: LandingProps) {
  const places = [
    { href: '/intelligence', go: onNavigateTracker, title: 'Daily Brief', text: 'The day’s news from official sources, cut down to what matters for the exam and tied to the syllabus.' },
    { href: '/library', go: onNavigateLibrary, title: 'Study Library', text: 'Notes, comparison tables and answer outlines for every paper, with a way to test yourself on each.' },
    { href: '/observatory', go: onNavigateObservatory, title: 'Observatory', text: 'Past papers since 2000, the topics that keep coming back, and the traps behind the wrong options.' },
    { href: '/globe', go: onNavigateGlobe, title: 'Earth Systems', text: 'Rivers, monsoons, cyclones and borders on an Earth you can turn, with ten short lessons.' },
    { href: '/humanities', go: onNavigateHumanities, title: 'Primary Thinkers', text: 'Ambedkar, Gandhi, Kant and seven others in their own words, for ethics answers and essays.' },
  ];
  return (
    <div>
      <section className={`${shell} grid items-center gap-10 pb-16 pt-10 md:pb-24 md:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-16`}>
        <div>
          <h1 className="font-serif text-6xl font-medium leading-[1.02] tracking-tight text-ink sm:text-7xl">
            Less noise. <span className="block whitespace-nowrap text-gold">More <em>insight.</em></span>
          </h1>
          <p className={`mt-6 max-w-[42ch] ${copy}`}>
            Current affairs for UPSC. Understand the story, find its place in the syllabus, then answer a question on it.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="/intelligence" onClick={local(onNavigateTracker)} className={buttonClass('primary', 'lg')}>Read today’s brief</a>
            <a href="#try-a-question" className={buttonClass('secondary', 'lg')}>Try a question</a>
          </div>
        </div>
        <IntelligencePreview />
      </section>

      <section id="try-a-question" className="scroll-mt-14 border-y border-line bg-panel md:scroll-mt-0">
        <div className={`${shell} grid items-center gap-10 py-14 md:py-24 lg:grid-cols-[1fr_1.15fr] lg:gap-16`}>
          <div>
            <h2 className={heading}>Reading is a start. Make it stick.</h2>
            <p className={`mt-5 max-w-[44ch] ${copy}`}>Here is one from the 2024 paper. The Test Arena has many more, marked the way UPSC marks them.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="/arena" onClick={local(onNavigateArena)} className={buttonClass('secondary')}>Go to the Test Arena</a>
              {onLaunchConveyor && <button type="button" onClick={onLaunchConveyor} className={buttonClass('quiet')}>Take the 8-minute challenge</button>}
            </div>
          </div>
          <LandingTrial onNavigateArena={onNavigateArena} />
        </div>
      </section>

      <section className={`${shell} py-14 md:py-24`}>
        <h2 className={heading}>The rest of your preparation</h2>
        <ul className="mt-8 grid gap-x-16 md:mt-12 md:grid-cols-2">
          {places.map((place) => (
            <li key={place.href} className="border-t border-line">
              <a href={place.href} onClick={local(place.go)} className="group block py-6">
                <span className="font-serif text-2xl font-medium text-ink transition-colors group-hover:text-gold">{place.title}</span>
                <span className="mt-1.5 block max-w-[48ch] text-base leading-relaxed text-ink-2">{place.text}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-line">
        <div className={`${shell} grid items-center gap-8 py-14 md:py-20 lg:grid-cols-[1fr_26rem] lg:gap-16`}>
          <div>
            <h2 className={heading}>Free for everyone.</h2>
            <p className={`mt-4 max-w-[46ch] ${copy}`}>Every part of Tark is open to anyone preparing for UPSC. No ads, no paid tier.{SUPPORT_OPEN && ' If it helps you, you can help keep it running.'}</p>
          </div>
          {SUPPORT_OPEN && <SupportTark />}
        </div>
      </section>

      <footer className="border-t border-line">
        <div className={`${shell} flex flex-wrap items-center justify-between gap-x-8 gap-y-4 py-8`}>
          <img src="/logos/tark-wordmark-gold.svg" alt="Tark" width="82" height="28" loading="lazy" />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 text-sm text-ink-2">
            <a href="/manifesto" onClick={local(onNavigateManifesto)} className="py-2.5 hover:text-ink hover:underline">Why Tark</a>
            <button type="button" onClick={() => onOpenHelp?.()} className="py-2.5 hover:text-ink hover:underline cursor-pointer">Help &amp; support</button>
            {(['privacy', 'terms', 'refund'] as const).map((type) => (
              <a key={type} href={`/${type}`} onClick={local(onNavigateLegal && (() => onNavigateLegal(type)))} className="py-2.5 capitalize hover:text-ink hover:underline">{type}</a>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
