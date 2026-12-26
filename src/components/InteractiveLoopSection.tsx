import React, { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Play, Pause, ArrowRight, Shield, Target, Crosshair, Terminal, Zap } from 'lucide-react';

interface InteractiveLoopSectionProps {
  onNavigateArena: () => void;
}

export default function InteractiveLoopSection({ onNavigateArena }: InteractiveLoopSectionProps) {
  const [activeBay, setActiveBay] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [cycleStep, setCycleStep] = useState<number>(0);
  const [clockSeconds, setClockSeconds] = useState<number>(48);
  const prefersReduced = useReducedMotion();

  // Ambient 60fps clock countdown & bus cycle
  useEffect(() => {
    if (isPaused || prefersReduced) return;

    const cycleInterval = setInterval(() => {
      setCycleStep((prev) => (prev + 1) % 4);
    }, 4500);

    const clockInterval = setInterval(() => {
      setClockSeconds((prev) => (prev <= 12 ? 59 : prev - 1));
    }, 1000);

    return () => {
      clearInterval(cycleInterval);
      clearInterval(clockInterval);
    };
  }, [isPaused, prefersReduced]);

  const currentHighlight = activeBay !== null ? activeBay : cycleStep;

  return (
    <section
      aria-labelledby="h-loop"
      className="relative px-6 sm:px-10 lg:px-16 py-20 lg:py-28 border-t border-line bg-canvas text-ink tabular-nums overflow-hidden selection:bg-gold selection:text-on-gold"
    >
      {/* ── Background Subtle Telemetry Dot-Grid ── */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            'radial-gradient(circle, #e0d0ab 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* ── Ambient Radial Glows (Low opacity, pure atmospheric depth) ── */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1200px] h-[600px] rounded-full opacity-20 blur-[140px]"
        style={{
          background: 'radial-gradient(circle, #0194a8 0%, #071630 60%, transparent 80%)',
        }}
      />

      <div className="relative max-w-7xl mx-auto z-10 space-y-12">
        {/* ── Section Title & HUD Stream Status Bar ── */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-line">
          <div>
            <div className="flex items-center gap-2.5 mb-3 text-xs text-gold">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan animate-ping" />
              <span>SYS_MONITOR // KINETIC EVALUATION PIPELINE</span>
              <span className="text-ink-3">:: [FPS_60.0_STABLE]</span>
            </div>

            <h2
              id="h-loop"
              className="m-0 font-sans font-semibold text-4xl sm:text-5xl lg:text-5xl leading-[1.04] tracking-tight text-ink"
            >
              What happens after you answer.
            </h2>
            <p className="mt-3 m-0 max-w-[620px] font-serif text-lg text-ink-2 leading-[1.55]">
              The same four-stage telemetry loop executes on our server the millisecond your answer bubble registers.
            </p>
          </div>

          {/* System Control Widget */}
          <div className="flex items-center gap-3 shrink-0 text-xs">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-panel border border-line rounded-md text-xs text-ink-2">
              <span className="text-ink-3">BUS_CYCLE:</span>
              <span className="text-gold font-semibold">0{currentHighlight + 1} / 04</span>
            </div>

            <button
              onClick={() => setIsPaused((prev) => !prev)}
              aria-label={isPaused ? 'Resume cycle animation' : 'Pause cycle animation'}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md border border-line-strong bg-raised hover:bg-raised hover:border-gold text-gold transition-all cursor-pointer text-xs"
            >
              {isPaused ? (
                <>
                  <Play className="w-3 h-3 fill-gold" />
                  <span>RESUME_BUS</span>
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3 fill-gold" />
                  <span>PAUSE_STREAM</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* ── Active Optical Bus Flow Line ── */}
        <div className="relative w-full h-[2px] bg-panel overflow-hidden rounded-full border-t border-line">
          <motion.div
            className="absolute top-0 bottom-0 w-36 bg-gradient-to-r from-transparent via-gold to-transparent"
            animate={
              prefersReduced
                ? {}
                : {
                    x: ['-10%', '1100%'],
                  }
            }
            transition={{
              duration: 3.8,
              repeat: Infinity,
              ease: 'linear',
            }}
          />
        </div>

        {/* ── 4-BAY MINIMALIST HUD CONSOLE ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
          {/* ══════════════════════════════════════════════════════════════
              BAY 01: PRACTICE (Chrono Reticle & Input Capture)
              ══════════════════════════════════════════════════════════════ */}
          <div
            onMouseEnter={() => setActiveBay(0)}
            onMouseLeave={() => setActiveBay(null)}
            className={`relative p-5 rounded-md border transition-all duration-300 flex flex-col justify-between min-h-[360px] ${
              currentHighlight === 0
                ? 'bg-panel border-gold ring-1 ring-gold/40'
                : 'bg-panel/60 border-line hover:border-line-strong'
            }`}
          >
            {/* Corner Crosshair Markers */}
            <span className="absolute top-1 left-1 text-xs text-ink-3 leading-none">+</span>
            <span className="absolute top-1 right-1 text-xs text-ink-3 leading-none">+</span>
            <span className="absolute bottom-1 left-1 text-xs text-ink-3 leading-none">+</span>
            <span className="absolute bottom-1 right-1 text-xs text-ink-3 leading-none">+</span>

            {/* Bay Header */}
            <div>
              <div className="flex items-center justify-between text-xs text-ink-3 border-b border-line pb-2 mb-3">
                <span className="text-gold font-semibold">BAY_01 // INGESTION</span>
                <span>CLK_TICKS: 60Hz</span>
              </div>
              <h3 className="m-0 font-sans font-semibold text-xl text-ink tracking-tight">
                Practice
              </h3>
              <p className="mt-1 m-0 font-serif text-xs text-ink-2 leading-relaxed">
                You answer under the clock, with real negative marking enforced on server.
              </p>
            </div>

            {/* Kinetic Vector Instrument: Chrono Reticle */}
            <div className="my-5 p-4 rounded-md bg-well border border-line flex flex-col items-center justify-center relative overflow-hidden">
              {/* Rotating Reticle Ring SVG */}
              <div className="relative w-28 h-28 flex items-center justify-center">
                <svg
                  className="w-full h-full animate-[spin_16s_linear_infinite]"
                  viewBox="0 0 100 100"
                >
                  <circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="none"
                    stroke="#e0d0ab"
                    strokeWidth="1"
                    strokeOpacity="0.25"
                    strokeDasharray="2 4"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke="#0194a8"
                    strokeWidth="1.5"
                    strokeOpacity="0.4"
                    strokeDasharray="18 6"
                  />
                </svg>

                {/* Center Digital Clock Pulse */}
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xs text-ink-3">REMAINING</span>
                  <span className="text-xl font-semibold text-gold tabular-nums">
                    00:{clockSeconds < 10 ? `0${clockSeconds}` : clockSeconds}
                  </span>
                </div>
              </div>

              {/* Monospace Bubble Lock Line */}
              <div className="mt-3 w-full pt-2 border-t border-line flex items-center justify-between text-xs">
                <span className="text-ink-3">CAPTURE:</span>
                <span className="px-1.5 py-0.5 rounded-md bg-gold/10 border border-gold/40 text-gold font-semibold">
                  OPT-B LOCKED
                </span>
              </div>
            </div>

            {/* Bay Footer Diagnostic Strip */}
            <div className="text-xs text-ink-3 flex items-center justify-between pt-2 border-t border-line">
              <span>PENALTY_INDEX</span>
              <span className="text-bad font-semibold">-0.66 / MISMATCH</span>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════════
              BAY 02: DIAGNOSE (Spectroscopic Comparator & Delta Drop)
              ══════════════════════════════════════════════════════════════ */}
          <div
            onMouseEnter={() => setActiveBay(1)}
            onMouseLeave={() => setActiveBay(null)}
            className={`relative p-5 rounded-md border transition-all duration-300 flex flex-col justify-between min-h-[360px] ${
              currentHighlight === 1
                ? 'bg-panel border-bad ring-1 ring-bad/40'
                : 'bg-panel/60 border-line hover:border-line-strong'
            }`}
          >
            {/* Corner Crosshair Markers */}
            <span className="absolute top-1 left-1 text-xs text-ink-3 leading-none">+</span>
            <span className="absolute top-1 right-1 text-xs text-ink-3 leading-none">+</span>
            <span className="absolute bottom-1 left-1 text-xs text-ink-3 leading-none">+</span>
            <span className="absolute bottom-1 right-1 text-xs text-ink-3 leading-none">+</span>

            {/* Bay Header */}
            <div>
              <div className="flex items-center justify-between text-xs text-ink-3 border-b border-line pb-2 mb-3">
                <span className="text-bad font-semibold">BAY_02 // DISSECTION</span>
                <span>SRV_EVAL: 18ms</span>
              </div>
              <h3 className="m-0 font-sans font-semibold text-xl text-ink tracking-tight">
                Diagnose
              </h3>
              <p className="mt-1 m-0 font-serif text-xs text-ink-2 leading-relaxed">
                Answers scored immediately. Every miss dissected to the source document.
              </p>
            </div>

            {/* Kinetic Vector Instrument: Spectrometer & Delta Readout */}
            <div className="my-5 p-4 rounded-md bg-well border border-line space-y-3">
              {/* Score Drop Readout */}
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-xs text-ink-3 block">CALCULATED YIELD</span>
                  <span className="text-3xl font-semibold text-bad tracking-tight tabular-nums">
                    −0.66
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-bad/15 text-bad border border-bad/40">
                  VERIFIED MISMATCH
                </span>
              </div>

              {/* Kinetic Spectrometer Wave Comparison */}
              <div className="space-y-1.5 text-xs tabular-nums">
                <div className="flex items-center justify-between py-1 px-2 rounded-md bg-bad/10 border border-bad/25">
                  <span className="text-bad">MARKED: (b) 2nd Sched</span>
                  <span className="text-ink-3">FAIL</span>
                </div>
                <div className="flex items-center justify-between py-1 px-2 rounded-md bg-good/10 border border-good/40">
                  <span className="text-good font-semibold">KEY: (a) 1st Sched</span>
                  <span className="text-good font-semibold">TRUTH</span>
                </div>
              </div>

              {/* Oscillating Frequency Wave Vector */}
              <svg className="w-full h-5 stroke-current text-bad" viewBox="0 0 100 20">
                <path
                  d="M0 10 Q 15 0, 30 10 T 60 10 T 90 10 T 120 10"
                  fill="none"
                  strokeWidth="1.5"
                />
              </svg>
            </div>

            {/* Bay Footer Diagnostic Strip */}
            <div className="text-xs text-ink-3 flex items-center justify-between pt-2 border-t border-line">
              <span>STATUTORY ANCHOR</span>
              <span className="text-gold font-semibold">ART. 1 & 4</span>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════════
              BAY 03: REVIEW (Longitudinal Matrix & Pattern Beacon)
              ══════════════════════════════════════════════════════════════ */}
          <div
            onMouseEnter={() => setActiveBay(2)}
            onMouseLeave={() => setActiveBay(null)}
            className={`relative p-5 rounded-md border transition-all duration-300 flex flex-col justify-between min-h-[360px] ${
              currentHighlight === 2
                ? 'bg-panel border-cyan ring-1 ring-teal/40'
                : 'bg-panel/60 border-line hover:border-line-strong'
            }`}
          >
            {/* Corner Crosshair Markers */}
            <span className="absolute top-1 left-1 text-xs text-ink-3 leading-none">+</span>
            <span className="absolute top-1 right-1 text-xs text-ink-3 leading-none">+</span>
            <span className="absolute bottom-1 left-1 text-xs text-ink-3 leading-none">+</span>
            <span className="absolute bottom-1 right-1 text-xs text-ink-3 leading-none">+</span>

            {/* Bay Header */}
            <div>
              <div className="flex items-center justify-between text-xs text-ink-3 border-b border-line pb-2 mb-3">
                <span className="text-cyan font-semibold">BAY_03 // SYNTHESIS</span>
                <span>AGGREGATE: WEEKLY</span>
              </div>
              <h3 className="m-0 font-sans font-semibold text-xl text-ink tracking-tight">
                Review
              </h3>
              <p className="mt-1 m-0 font-serif text-xs text-ink-2 leading-relaxed">
                The miss joins your subject record, so patterns show across sessions.
              </p>
            </div>

            {/* Kinetic Vector Instrument: Equalizer Matrix & Leakage Tag */}
            <div className="my-5 p-4 rounded-md bg-well border border-line space-y-3">
              <div className="flex justify-between items-baseline text-xs">
                <span className="text-ink-3">SUBJECT ACCURACY:</span>
                <span className="text-gold font-semibold">POLITY [6 OF 10]</span>
              </div>

              {/* Kinetic Vertical Equalizer Spectrum Bars */}
              <div className="flex items-end justify-between gap-2 h-14 pt-2">
                {[
                  { name: 'POL', val: 60, col: 'bg-teal' },
                  { name: 'ECO', val: 78, col: 'bg-cyan' },
                  { name: 'HIS', val: 52, col: 'bg-gold' },
                  { name: 'GEO', val: 68, col: 'bg-teal' },
                  { name: 'ENV', val: 84, col: 'bg-cyan' },
                ].map((bar) => (
                  <div key={bar.name} className="flex-1 flex flex-col items-center gap-1">
                    <div className="w-full bg-panel h-10 rounded-md flex items-end overflow-hidden">
                      <motion.div
                        className={`w-full ${bar.col}`}
                        initial={{ height: 0 }}
                        animate={{ height: `${bar.val}%` }}
                        transition={{ duration: 0.8, ease: 'easeOut' }}
                      />
                    </div>
                    <span className="text-xs text-ink-3">{bar.name}</span>
                  </div>
                ))}
              </div>

              {/* Machine Habit Detection Pill */}
              <div className="p-1.5 rounded-md bg-warn/10 border border-warn/25 text-xs tracking-tight text-warn flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-warn shrink-0" />
                <span className="truncate">VULNERABILITY: CONST_SCHED_01</span>
              </div>
            </div>

            {/* Bay Footer Diagnostic Strip */}
            <div className="text-xs text-ink-3 flex items-center justify-between pt-2 border-t border-line">
              <span>ACCURACY YIELD</span>
              <span className="text-cyan font-semibold">60.0% COHORT</span>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════════
              BAY 04: IMPROVE (Collimator Reticle & Direct Action)
              ══════════════════════════════════════════════════════════════ */}
          <div
            onMouseEnter={() => setActiveBay(3)}
            onMouseLeave={() => setActiveBay(null)}
            className={`relative p-5 rounded-md border transition-all duration-300 flex flex-col justify-between min-h-[360px] ${
              currentHighlight === 3
                ? 'bg-panel border-cyan ring-1 ring-cyan/40'
                : 'bg-panel/60 border-line hover:border-line-strong'
            }`}
          >
            {/* Corner Crosshair Markers */}
            <span className="absolute top-1 left-1 text-xs text-ink-3 leading-none">+</span>
            <span className="absolute top-1 right-1 text-xs text-ink-3 leading-none">+</span>
            <span className="absolute bottom-1 left-1 text-xs text-ink-3 leading-none">+</span>
            <span className="absolute bottom-1 right-1 text-xs text-ink-3 leading-none">+</span>

            {/* Bay Header */}
            <div>
              <div className="flex items-center justify-between text-xs text-ink-3 border-b border-line pb-2 mb-3">
                <span className="text-cyan font-semibold">BAY_04 // RESOLUTION</span>
                <span>ACTION_READY</span>
              </div>
              <h3 className="m-0 font-sans font-semibold text-xl text-ink tracking-tight">
                Improve
              </h3>
              <p className="mt-1 m-0 font-serif text-xs text-ink-2 leading-relaxed">
                You leave with one next set to practise, not a wall of charts.
              </p>
            </div>

            {/* Kinetic Vector Instrument: Collimator Lock & Direct CTA */}
            <div className="my-5 p-4 rounded-md bg-well border border-line space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-ink-3">PRESCRIPTION:</span>
                <span className="text-cyan font-semibold">DRILL #PL-SCHED</span>
              </div>

              {/* Collimator Crosshair Graphic */}
              <div className="relative py-2 flex items-center justify-center">
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <Crosshair className="w-12 h-12 text-cyan animate-[spin_24s_linear_infinite]" />
                  <div className="absolute w-2 h-2 rounded-full bg-cyan animate-ping" />
                </div>
              </div>

              {/* Direct 1-Click Operational Trigger */}
              <button
                type="button"
                onClick={onNavigateArena}
                className="w-full py-2.5 px-3 bg-gold hover:bg-ink text-on-gold rounded-md tabular-nums text-xs font-semibold transition-all duration-200 cursor-pointer shadow-pop flex items-center justify-center gap-1.5 hover:gap-2.5"
              >
                <span>Practise Polity</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Bay Footer Diagnostic Strip */}
            <div className="text-xs text-ink-3 flex items-center justify-between pt-2 border-t border-line">
              <span>TARGETED TIME</span>
              <span className="text-gold font-semibold">6 MIN // 10 MCQS</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
