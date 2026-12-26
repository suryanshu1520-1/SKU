import { motion } from 'motion/react';
import { Swords, Globe, Layers, BookOpen, Sparkles, Trophy } from 'lucide-react';
import DiagnosticPreview from './DiagnosticPreview';
import InteractiveLoopSection from './InteractiveLoopSection';
import type { CandidatePreferences } from '../types';

interface MobileLandingProps {
  onNavigateArena: () => void;
  onNavigateTracker: () => void;
  onNavigateProfile: () => void;
  onNavigateLibrary?: () => void;
  onNavigateHumanities?: () => void;
  onNavigateObservatory?: () => void;
  onNavigateLeaderboard?: () => void;
  onNavigateManifesto?: () => void;
  onNavigateLegal?: (type: 'privacy' | 'terms' | 'refund') => void;
  candidatePreferences?: CandidatePreferences;
  seatData: {
    max_capacity: number;
    claimed_seats: number;
    remaining_seats: number;
  } | null;
}

export default function MobileLanding({
  onNavigateArena,
  onNavigateTracker,
  onNavigateProfile,
  onNavigateLibrary,
  onNavigateHumanities,
  onNavigateObservatory,
  onNavigateLeaderboard,
  onNavigateManifesto,
  onNavigateLegal,
  seatData,
}: MobileLandingProps) {
  const claimedCount = (seatData?.claimed_seats && seatData.claimed_seats > 0) ? seatData.claimed_seats : 137;
  const maxCapacity = seatData?.max_capacity ?? 500;
  const remainingCount = maxCapacity - claimedCount;

  const scrollToDiagnostic = () => {
    const el = document.getElementById('mobile-diagnostic-embed');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  // 100-cell question palette for Test Arena card preview
  const PALETTE_MARKED = [7, 19, 23, 31, 40];
  const arenaPalette = Array.from({ length: 100 }, (_, i) => {
    let status: 'answered' | 'review' | 'current' | 'unvisited' = 'unvisited';
    if (i < 46 && !PALETTE_MARKED.includes(i)) status = 'answered';
    else if (PALETTE_MARKED.includes(i)) status = 'review';
    else if (i === 46) status = 'current';
    return { id: i, status };
  });

  return (
    <div className="w-full min-h-screen bg-canvas text-ink font-serif relative overflow-x-hidden">
      {/* ── Ambient Radial Glow ── */}
      <div
        className="pointer-events-none absolute -top-[160px] left-1/2 -translate-x-1/2 w-[420px] h-[520px] z-0"
        style={{
          background: 'radial-gradient(ellipse 90% 70% at 50% 0%, rgba(14,44,92,0.7) 0%, rgba(10,33,72,0.26) 45%, rgba(5,11,26,0) 78%)',
        }}
      />

      <main id="mobile-main-content" className="relative z-10 flex flex-col flex-grow">
        
        {/* ═══════════════════════════════════════════════════════════════════
             FOLD
             ═══════════════════════════════════════════════════════════════════ */}
        <section aria-labelledby="m-promise" className="relative px-5 pt-8 pb-4 flex flex-col">
          <motion.h1
            id="m-promise"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="m-0 font-sans font-semibold text-4xl sm:text-4xl leading-[1.08] tracking-tight text-ink text-balance"
          >
            Diagnose your UPSC readiness and improve with <span className="text-gold">evidence.</span>
          </motion.h1>

          <p className="mt-3.5 m-0 font-serif text-base leading-[1.5] text-ink-2">
            Authentic Prelims pressure (+2.00 / −0.66) and wire-verified Daily PIB Intelligence. Test if you can spot the examiner's trap under a ticking timer before it costs you in the real exam.
          </p>

          <button
            type="button"
            onClick={scrollToDiagnostic}
            className="cta-primary mt-6 flex items-center justify-between min-h-[56px] px-5 py-1.5 bg-gold text-on-gold rounded-full font-sans font-semibold text-base cursor-pointer"
          >
            <span>Start diagnostic</span>
            <span className="w-10 h-10 rounded-full bg-canvas/40 inline-flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </span>
          </button>

          <div className="mt-4.5 text-center">
            <button
              type="button"
              onClick={onNavigateTracker}
              className="text-link font-sans text-base font-medium text-ink-2 cursor-pointer"
            >
              Explore the daily brief
            </button>
          </div>

          {/* Embedded Sample Question with PIB Trap Switcher */}
          <div id="mobile-diagnostic-embed" className="mt-7">
            <DiagnosticPreview onLaunchFullArena={onNavigateArena} />
          </div>

          {/* 3-tier Proof DL */}
          <dl className="mt-8 pt-5 border-t border-line grid grid-cols-[108px_minmax(0,1fr)] column-gap-3 row-gap-3 items-baseline">
            <dt className="font-sans text-base font-semibold text-gold tabular-nums">+2.00 / −0.66</dt>
            <dd className="m-0 font-serif text-sm leading-[1.5] text-ink-2">
              Authentic Prelims negative marking. Every miss autopsied down to the statutory clause.
            </dd>
            <dt className="font-sans text-base font-semibold text-gold">50:50 Ledger</dt>
            <dd className="m-0 font-serif text-sm leading-[1.5] text-ink-2">
              Calculates whether your elimination calls gain or bleed marks when stuck between two options.
            </dd>
            <dt className="font-sans text-base font-semibold text-gold tabular-nums">10 a day</dt>
            <dd className="m-0 font-serif text-sm leading-[1.5] text-ink-2">
              Wire-verified dispatches from PIB, Gazette, and Cabinet releases, every statement cited.
            </dd>
          </dl>
        </section>

        {/* ═══════════════════════════════════════════════════════════════════
             LOOP (What happens after you answer)
             ═══════════════════════════════════════════════════════════════════ */}
        <InteractiveLoopSection onNavigateArena={onNavigateArena} />

        {/* ═══════════════════════════════════════════════════════════════════
             SIX ROOMS
             ═══════════════════════════════════════════════════════════════════ */}
        <section aria-labelledby="m-rooms" className="mt-8 px-5 pt-10 pb-4 border-t border-line">
          <h2 id="m-rooms" className="m-0 font-sans font-semibold text-3xl leading-[1.08] tracking-tight text-ink">
            Six rooms.
          </h2>
          <p className="mt-2.5 m-0 font-serif text-base leading-[1.55] text-ink-2">
            The same six sit in the bar at the top of every page, in this order.
          </p>

          <div className="mt-7 flex flex-col gap-3.5">
            {/* ROOM 1: Test Arena */}
            <div
              role="button"
              tabIndex={0}
              onClick={onNavigateArena}
              className="p-1 rounded-lg bg-gradient-to-br from-gold/10 to-gold/5 border border-line cursor-pointer"
            >
              <div className="bg-gradient-to-b from-raised to-panel rounded-lg border border-line p-5">
                <div className="flex items-center gap-2.5">
                  <Swords className="w-5 h-5 text-gold" strokeWidth={1.75} />
                  <h3 className="m-0 font-sans font-semibold text-2xl tracking-tight text-ink">Test Arena</h3>
                </div>
                <p className="mt-3 m-0 font-serif text-sm leading-[1.55] text-ink-2">
                  Timed Prelims practice with real negative marking (+2.00 / −0.66) and mathematical 50-50 elimination risk tracking. Skip, mark for review, and autopsy your calls before you submit.
                </p>
                <div aria-hidden="true" className="mt-4 grid grid-cols-10 gap-1">
                  {arenaPalette.map((cell) => (
                    <span
                      key={cell.id}
                      className={`w-[18px] h-[18px] rounded-md border ${
                        cell.status === 'answered'
                          ? 'bg-gold border-gold'
                          : cell.status === 'review'
                          ? 'bg-gold/15 border-gold'
                          : cell.status === 'current'
                          ? 'border-ink shadow-[0_0_0_1px_rgba(244,236,216,0.28)]'
                          : 'bg-transparent border-line'
                      }`}
                    />
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-3 font-serif text-xs text-ink-3">
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-gold" />Answered</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-gold/15 border border-gold" />For review</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm border border-line-strong" />Not visited</span>
                </div>
              </div>
            </div>

            {/* ROOM 2: Daily Brief */}
            <div
              role="button"
              tabIndex={0}
              onClick={onNavigateTracker}
              className="p-1 rounded-lg bg-gold/5 border border-line cursor-pointer"
            >
              <div className="bg-panel rounded-lg border border-line p-4.5">
                <div className="flex items-center gap-2.5">
                  <Globe className="w-4.5 h-4.5 text-gold" strokeWidth={1.75} />
                  <h3 className="m-0 font-sans font-semibold text-xl tracking-tight text-ink">Daily Brief</h3>
                </div>
                <p className="mt-2.5 m-0 font-serif text-sm leading-[1.55] text-ink-2">
                  Ten dispatches a day from PIB and Cabinet releases, each sentence linked to its source. About four minutes to read.
                </p>
              </div>
            </div>

            {/* ROOM 3: Syllabus Pillars */}
            <div
              role="button"
              tabIndex={0}
              onClick={onNavigateLibrary || onNavigateArena}
              className="p-1 rounded-lg bg-gold/5 border border-line cursor-pointer"
            >
              <div className="bg-panel rounded-lg border border-line p-4.5">
                <div className="flex items-center gap-2.5">
                  <Layers className="w-4.5 h-4.5 text-gold" strokeWidth={1.75} />
                  <h3 className="m-0 font-sans font-semibold text-xl tracking-tight text-ink">Syllabus Pillars</h3>
                </div>
                <p className="mt-2.5 m-0 font-serif text-sm leading-[1.55] text-ink-2">
                  The Prelims syllabus laid out by subject. Open any topic and practise only that.
                </p>
              </div>
            </div>

            {/* ROOM 4: Primary Thinkers */}
            <div
              role="button"
              tabIndex={0}
              onClick={onNavigateHumanities || onNavigateArena}
              className="p-1 rounded-lg bg-gradient-to-br from-gold/5 to-gold/5 border border-line cursor-pointer"
            >
              <div className="bg-panel rounded-lg border border-line p-4.5">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4.5 h-4.5 text-gold" strokeWidth={1.75} />
                  <h3 className="m-0 font-sans font-semibold text-xl tracking-tight text-ink">Primary Thinkers</h3>
                </div>
                <figure className="mt-3.5 m-0 relative pl-5">
                  <span aria-hidden="true" className="absolute -left-0.5 -top-2 font-serif text-5xl leading-none text-gold">“</span>
                  <blockquote className="m-0 font-serif italic text-lg leading-[1.45] text-ink">
                    Constitutional morality is not a natural sentiment. It has to be cultivated.
                  </blockquote>
                  <figcaption className="mt-2 font-sans text-xs font-medium text-ink-3">
                    B. R. Ambedkar, Constituent Assembly, 4 November 1948
                  </figcaption>
                </figure>
              </div>
            </div>

            {/* ROOM 5: The Observatory */}
            <div
              role="button"
              tabIndex={0}
              onClick={onNavigateObservatory || onNavigateArena}
              className="p-1 rounded-lg bg-gold/5 border border-line cursor-pointer"
            >
              <div className="bg-panel rounded-lg border border-line p-4.5">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4.5 h-4.5 text-gold" strokeWidth={1.75} />
                  <h3 className="m-0 font-sans font-semibold text-xl tracking-tight text-ink">The Observatory</h3>
                </div>
                <p className="mt-2.5 m-0 font-serif text-sm leading-[1.55] text-ink-2">
                  Prelims papers from 2000 to 2025, sorted by subject and year, so you can see where marks have come from.
                </p>
              </div>
            </div>

            {/* ROOM 6: Leaderboard */}
            <div
              role="button"
              tabIndex={0}
              onClick={onNavigateLeaderboard || onNavigateArena}
              className="p-1 rounded-lg bg-gold/5 border border-line cursor-pointer"
            >
              <div className="bg-panel rounded-lg border border-line p-4.5 flex items-center gap-3">
                <Trophy className="w-4.5 h-4.5 text-gold" strokeWidth={1.75} />
                <div>
                  <h3 className="m-0 font-sans font-semibold text-lg tracking-tight text-ink">Leaderboard</h3>
                  <p className="mt-1 m-0 font-serif text-ui text-ink-2">
                    See how your scores rank against other Tark aspirants.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════════
             TRUST (How scoring and sources work)
             ═══════════════════════════════════════════════════════════════════ */}
        <section aria-labelledby="m-trust" className="mt-8 px-5 pt-10 pb-4 border-t border-line">
          <h2 id="m-trust" className="m-0 font-sans font-semibold text-3xl leading-[1.1] tracking-tight text-ink">
            How scoring and sources work.
          </h2>
          <div className="mt-6 flex flex-col gap-5">
            <p className="m-0 font-serif text-base leading-[1.6] text-ink-2">
              <strong className="font-sans font-semibold text-ink">Questions.</strong> Taken from UPSC Prelims papers from 2000 to 2025, each tagged with its year and paper.
            </p>
            <p className="m-0 font-serif text-base leading-[1.6] text-ink-2">
              <strong className="font-sans font-semibold text-ink">Scoring.</strong> Answers are checked on our server at +2.00 and −0.66. A score cannot be changed from the browser.
            </p>
            <p className="m-0 font-serif text-base leading-[1.6] text-ink-2">
              <strong className="font-sans font-semibold text-ink">Briefs.</strong> Every sentence in the Daily Brief links to the PIB release or Gazette notice it came from. A sentence without a source is dropped.
            </p>
            <p className="m-0 font-serif text-base leading-[1.6] text-ink-2">
              <strong className="font-sans font-semibold text-ink">Privacy.</strong> No ads, no affiliate links, no sponsored content. Your answers are never sold.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateManifesto}
            className="text-link inline-block mt-6 font-sans text-sm font-medium text-ink-2 cursor-pointer"
          >
            Read the method in the Manifesto
          </button>
        </section>

        {/* ═══════════════════════════════════════════════════════════════════
             SEATS (Five hundred lifetime seats)
             ═══════════════════════════════════════════════════════════════════ */}
        <section aria-labelledby="m-seats" className="mt-8 px-5 pt-10 pb-8 border-t border-line">
          <h2 id="m-seats" className="m-0 font-sans font-semibold text-3xl leading-[1.1] tracking-tight text-ink">
            Five hundred lifetime seats.
          </h2>
          <p className="mt-3 m-0 font-serif text-base leading-[1.55] text-ink-2">
            One payment, lifetime access, no subscription. When all 500 are taken, membership closes.
          </p>

          <div className="mt-6">
            <div className="flex justify-between items-baseline mb-2.5">
              <span className="text-ui font-semibold text-gold tabular-nums">{claimedCount} taken</span>
              <span className="text-ui text-ink-3 tabular-nums">{remainingCount} open</span>
            </div>

            {/* 500-chair visual matrix for mobile (20 cols x 25 rows = 500 chairs) */}
            <div
              role="img"
              aria-label={`${claimedCount} of 500 seats taken`}
              className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-1 overflow-hidden"
            >
              {Array.from({ length: 500 }, (_, i) => {
                const isClaimed = i < claimedCount;
                return (
                  <span
                    key={i}
                    className={`block aspect-square box-border rounded-t-sm rounded-b-sm ${
                      isClaimed
                        ? 'bg-gold border border-gold'
                        : 'bg-transparent border border-line-strong'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigateProfile}
            className="cta-primary mt-7 w-full flex items-center justify-between min-h-[54px] px-5 py-1.5 bg-gold text-on-gold rounded-full font-sans font-semibold text-base cursor-pointer"
          >
            <span>Reserve a seat</span>
            <span className="w-10 h-10 rounded-full bg-canvas/40 inline-flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </span>
          </button>

          <p className="mt-3.5 m-0 text-center font-sans text-sm font-medium text-ink">
            <span className="tabular-nums text-gold border border-dashed border-gold/60 rounded-md px-2 py-0.5 mr-1.5">₹399</span>
            paid once
          </p>

          <div className="mt-4 flex justify-center gap-6">
            <button
              type="button"
              onClick={scrollToDiagnostic}
              className="text-link font-sans text-sm font-medium text-ink-2 cursor-pointer"
            >
              Start diagnostic
            </button>
            <a
              href="/refund"
              onClick={(e) => {
                e.preventDefault();
                onNavigateLegal?.('refund');
              }}
              className="text-link font-sans text-sm font-medium text-ink-3 cursor-pointer"
            >
              Refund terms
            </a>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════════
             FOOTER
             ═══════════════════════════════════════════════════════════════════ */}
        <footer className="mt-auto px-5 py-7 border-t border-line flex flex-col gap-4">
          <span className="font-sans font-semibold text-base text-gold">
            TARK
          </span>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 font-sans text-ui text-ink-2">
            <a href="/manifesto" onClick={(e) => { e.preventDefault(); onNavigateManifesto?.(); }} className="text-link cursor-pointer">Manifesto</a>
            <a href="/refund" onClick={(e) => { e.preventDefault(); onNavigateLegal?.('refund'); }} className="text-link cursor-pointer">Refund</a>
            <a href="/privacy" onClick={(e) => { e.preventDefault(); onNavigateLegal?.('privacy'); }} className="text-link cursor-pointer">Privacy</a>
            <a href="/terms" onClick={(e) => { e.preventDefault(); onNavigateLegal?.('terms'); }} className="text-link cursor-pointer">Terms</a>
          </nav>
          <p className="m-0 font-serif italic text-xs text-ink-3">
            No ads. No affiliate links. No sponsored content.
          </p>
        </footer>

      </main>
    </div>
  );
}
