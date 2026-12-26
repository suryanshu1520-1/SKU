import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShieldCheck,
  Check,
  X,
  ArrowRight,
  ArrowLeft,
  Search,
  CheckCircle2,
  AlertOctagon,
  Award,
  Sparkles,
  FileText,
  RotateCcw,
} from 'lucide-react';
import type { VerifiedClaim } from './TrustUI';

interface GroundingExplainerModalProps {
  isOpen: boolean;
  onClose: () => void;
  grounding?: number;
  headline?: string;
  source?: string;
  claims?: VerifiedClaim[];
}

export function GroundingExplainerModal({
  isOpen,
  onClose,
  grounding = 0.67,
}: GroundingExplainerModalProps) {
  // Step in the animated explanation: 1 -> 2 -> 3 -> 4
  const [step, setStep] = useState<number>(1);
  const [viewMode, setViewMode] = useState<'animated' | 'summary'>('animated');

  if (!isOpen) return null;

  const totalSteps = 4;

  const handleNext = () => {
    if (step < totalSteps) {
      setStep(step + 1);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[650] flex items-center justify-center p-4 sm:p-6 font-sans">
        {/* Luminous Tark Chamber Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-panel"
        />

        {/* Tark Chamber Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 14 }}
          transition={{ type: 'spring', stiffness: 350, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-2xl bg-gradient-to-b from-raised via-panel to-panel border border-line rounded-md shadow-pop overflow-hidden font-sans z-10 flex flex-col"
        >
          {/* ── 1. Header Bar ── */}
          <div className="px-6 py-4.5 border-b border-line flex items-center justify-between bg-panel">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-gold/10 border border-line-strong flex items-center justify-center text-gold">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-sans font-semibold text-ink leading-tight">
                  How Grounding Works
                </h3>
                <p className="text-xs text-ink-2">
                  Zero-hallucination factual proof for civil services exam prep.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setViewMode(viewMode === 'animated' ? 'summary' : 'animated')}
                className="px-3 py-1 text-xs tabular-nums text-gold hover:text-ink bg-raised hover:bg-raised rounded-md border border-line transition-colors cursor-pointer"
              >
                {viewMode === 'animated' ? 'View Summary' : 'Watch Story'}
              </button>
              <button
                onClick={onClose}
                className="p-1.5 text-ink-2 hover:text-ink transition-colors rounded-md hover:bg-raised cursor-pointer"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* ── 2. Progress Stepper Bar ── */}
          {viewMode === 'animated' && (
            <div className="px-6 pt-4 pb-2.5 border-b border-line bg-panel/60">
              <div className="grid grid-cols-4 gap-2.5">
                {[
                  { num: 1, label: '1. Raw Draft' },
                  { num: 2, label: '2. Source Scan' },
                  { num: 3, label: '3. Filter Gate' },
                  { num: 4, label: '4. 67% Score' },
                ].map((s) => (
                  <button
                    key={s.num}
                    onClick={() => setStep(s.num)}
                    className="flex flex-col gap-1.5 text-left cursor-pointer group"
                  >
                    <div className="w-full h-1.5 rounded-full bg-panel border border-line overflow-hidden">
                      <motion.div
                        className="h-full bg-gold"
                        initial={{ width: 0 }}
                        animate={{ width: step >= s.num ? '100%' : '0%' }}
                        transition={{ duration: 0.3 }}
                      />
                    </div>
                    <span
                      className={`text-xs tabular-nums transition-colors ${
                        step === s.num
                          ? 'text-gold font-semibold'
                          : step > s.num
                          ? 'text-ink'
                          : 'text-ink-3'
                      }`}
                    >
                      {s.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── 3. Step Content Area (Luminous & Legible) ── */}
          <div className="p-6 sm:p-7 overflow-y-auto max-h-[62vh] space-y-5 flex-1">
            {viewMode === 'summary' ? (
              /* ── Direct Full Summary View ── */
              <div className="space-y-4">
                <div className="p-4 rounded-md bg-panel border border-line space-y-2">
                  <span className="text-xs tabular-nums font-semibold text-gold block">
                    Mathematical Proof Formula:
                  </span>
                  <div className="text-sm text-ink">
                    <strong className="text-good tabular-nums text-base">2 Verified Sentences</strong> ÷{' '}
                    <strong className="text-ink tabular-nums text-base">3 Proposed Claims</strong> ={' '}
                    <strong className="text-gold tabular-nums text-lg font-semibold">67% Grounding Score</strong>
                  </div>
                  <p className="text-xs text-ink-2 leading-relaxed">
                    2 claims matched verbatim in the government gazette. 1 claim with an unbacked figure was purged.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <span className="text-xs tabular-nums text-ink-2 block">
                    Audited Propositions:
                  </span>

                  <div className="p-3.5 rounded-md bg-cyan/10 border border-good/40 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs tabular-nums text-good font-semibold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Claim 1: VERIFIED VERBATIM (Span s2)</span>
                    </div>
                    <p className="text-sm text-ink font-medium">
                      Financing Facility under AIF expanded with ₹1 lakh crore outlay.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-md bg-bad/10 border border-bad/40 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs tabular-nums text-bad font-semibold">
                      <AlertOctagon className="w-4 h-4" />
                      <span>Claim 2: DROPPED &amp; QUARANTINED</span>
                    </div>
                    <p className="text-sm text-ink line-through">
                      Projected to increase farmer incomes by 35% by 2027.
                    </p>
                    <span className="text-xs tabular-nums text-bad block">
                      Reason: The &ldquo;35%&rdquo; statistic was absent from the official PIB press release text.
                    </span>
                  </div>

                  <div className="p-3.5 rounded-md bg-cyan/10 border border-good/40 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs tabular-nums text-good font-semibold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Claim 3: VERIFIED VERBATIM (Span s6)</span>
                    </div>
                    <p className="text-sm text-ink font-medium">
                      Convergence permitted with existing Central Sector schemes.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              /* ── Animated Step-by-Step Walkthrough ── */
              <AnimatePresence mode="wait">
                {/* ── STEP 1: The Raw Draft ── */}
                {step === 1 && (
                  <motion.div
                    key="step-1"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-4"
                  >
                    <div>
                      <span className="text-xs tabular-nums text-gold font-semibold block mb-1">
                        Step 1: The Raw Draft
                      </span>
                      <h4 className="text-lg font-sans font-semibold text-ink">
                        An AI model drafts 3 bullet points from today&apos;s news
                      </h4>
                      <p className="text-sm text-ink-2 mt-1 leading-relaxed">
                        Generic coaching apps publish AI output immediately without verification. But can you trust every number when preparing for UPSC?
                      </p>
                    </div>

                    <div className="space-y-2.5 pt-1">
                      {[
                        { num: 1, text: 'AIF financing facility expanded with ₹1 lakh crore outlay.' },
                        { num: 2, text: 'Projected to increase farmer incomes by 35% across rural zones by 2027.' },
                        { num: 3, text: 'Convergence permitted with existing Central Sector schemes.' },
                      ].map((item) => (
                        <div
                          key={item.num}
                          className="p-3.5 rounded-md bg-panel border border-line flex items-start gap-3"
                        >
                          <span className="w-6 h-6 rounded-md bg-raised text-gold tabular-nums text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 border border-line">
                            {item.num}
                          </span>
                          <p className="text-sm text-ink font-medium leading-relaxed">
                            {item.text}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="p-3 rounded-md bg-raised border border-line-strong text-xs text-gold flex items-center gap-2">
                      <Search className="w-4 h-4 shrink-0 text-gold" />
                      <span>Tark never publishes this draft until each bullet is tested against the official gazette.</span>
                    </div>
                  </motion.div>
                )}

                {/* ── STEP 2: The Source Scan ── */}
                {step === 2 && (
                  <motion.div
                    key="step-2"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-4"
                  >
                    <div>
                      <span className="text-xs tabular-nums text-cyan font-semibold block mb-1">
                        Step 2: The Source Scan
                      </span>
                      <h4 className="text-lg font-sans font-semibold text-ink">
                        Every single sentence is scanned against the official release
                      </h4>
                      <p className="text-sm text-ink-2 mt-1 leading-relaxed">
                        Tark breaks the official PIB document into numbered sentences and runs an exact token match on all figures, schemes, and quotas.
                      </p>
                    </div>

                    <div className="p-4 rounded-md bg-panel border border-line space-y-3">
                      <div className="flex items-center justify-between text-xs tabular-nums text-ink-2">
                        <span className="flex items-center gap-1.5 text-gold font-semibold">
                          <FileText className="w-4 h-4 text-gold" />
                          Primary Government Release (Span s2)
                        </span>
                        <span className="text-good font-semibold">100% Match Found</span>
                      </div>

                      <div className="p-3.5 rounded-md bg-cyan/10 border border-good/40 text-sm font-serif italic text-good leading-relaxed">
                        &ldquo;...approved progressive expansion in the Central Sector Scheme under AIF with an{' '}
                        <mark className="bg-good text-on-gold px-1.5 py-0.5 rounded-md font-semibold not-italic">
                          outlay of Rs. 1 lakh crore
                        </mark>
                        .&rdquo;
                      </div>

                      <div className="flex items-center justify-between text-xs text-ink-2 pt-1">
                        <span>Draft Claim: Outlay of ₹1 lakh crore</span>
                        <span className="tabular-nums text-good font-semibold">✓ Confirmed in Gazette</span>
                      </div>
                    </div>

                    <p className="text-xs text-ink-2 leading-relaxed">
                      Now watch what happens when we scan Claim 2 in the next step...
                    </p>
                  </motion.div>
                )}

                {/* ── STEP 3: The Filter Gate ── */}
                {step === 3 && (
                  <motion.div
                    key="step-3"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-4"
                  >
                    <div>
                      <span className="text-xs tabular-nums text-gold font-semibold block mb-1">
                        Step 3: The Cite-or-Drop Filter
                      </span>
                      <h4 className="text-lg font-sans font-semibold text-ink">
                        Verifying true facts &amp; purging hallucinated statistics
                      </h4>
                      <p className="text-sm text-ink-2 mt-1 leading-relaxed">
                        Notice how Claim 2 contained a fake &ldquo;35%&rdquo; figure. Tark intercepts it so you never write incorrect data in UPSC.
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {/* Claim 1: Verified */}
                      <div className="p-3.5 rounded-md bg-cyan/10 border border-good/40 flex items-start gap-3">
                        <div className="w-6 h-6 rounded-md bg-good/25 text-good flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs tabular-nums text-good font-semibold">
                              Claim 1 — Verified
                            </span>
                            <span className="text-xs tabular-nums text-ink-3">PIB Span s2</span>
                          </div>
                          <p className="text-sm text-ink font-medium">
                            AIF financing facility expanded with ₹1 lakh crore outlay.
                          </p>
                        </div>
                      </div>

                      {/* Claim 2: Hallucination Intercepted */}
                      <div className="p-3.5 rounded-md bg-bad/10 border border-bad/40 flex items-start gap-3">
                        <div className="w-6 h-6 rounded-md bg-bad/25 text-bad flex items-center justify-center shrink-0 mt-0.5">
                          <X className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs tabular-nums text-bad font-semibold">
                              Claim 2 — Hallucination Intercepted &amp; Dropped
                            </span>
                          </div>
                          <p className="text-sm text-ink line-through opacity-80">
                            Projected to increase farmer incomes by 35% by 2027.
                          </p>
                          <div className="p-2 rounded-md bg-panel border border-bad/40 text-xs tabular-nums text-bad">
                            <strong>Interception Reason:</strong> The figure &ldquo;35%&rdquo; was invented by the AI and does not appear in the government text.
                          </div>
                        </div>
                      </div>

                      {/* Claim 3: Verified */}
                      <div className="p-3.5 rounded-md bg-cyan/10 border border-good/40 flex items-start gap-3">
                        <div className="w-6 h-6 rounded-md bg-good/25 text-good flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs tabular-nums text-good font-semibold">
                              Claim 3 — Verified
                            </span>
                            <span className="text-xs tabular-nums text-ink-3">PIB Span s6</span>
                          </div>
                          <p className="text-sm text-ink font-medium">
                            Convergence permitted with existing Central Sector schemes.
                          </p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* ── STEP 4: The 67% Score & Exam Protection ── */}
                {step === 4 && (
                  <motion.div
                    key="step-4"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-5"
                  >
                    <div>
                      <span className="text-xs tabular-nums text-good font-semibold block mb-1">
                        Step 4: The Mathematical Result
                      </span>
                      <h4 className="text-lg font-sans font-semibold text-ink">
                        2 out of 3 claims passed verification = 67% Grounded
                      </h4>
                      <p className="text-sm text-ink-2 mt-1 leading-relaxed">
                        This is why you see the <strong className="text-cyan tabular-nums">67% Grounded</strong> badge on this news card.
                      </p>
                    </div>

                    {/* Clean Score Card */}
                    <div className="p-5 rounded-md bg-panel border border-line flex items-center justify-between">
                      <div className="space-y-1">
                        <span className="text-xs tabular-nums text-gold font-semibold">
                          Mathematical Grounding Index
                        </span>
                        <div className="text-base text-ink">
                          <strong className="text-good tabular-nums text-xl font-semibold">2 Verified</strong> ÷{' '}
                          <strong className="text-ink tabular-nums text-xl font-semibold">3 Total</strong> ={' '}
                          <strong className="text-gold tabular-nums text-2xl font-semibold">67%</strong>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="px-3 py-1 rounded-md text-xs tabular-nums font-semibold bg-raised text-gold border border-line">
                          High Factual Density
                        </span>
                      </div>
                    </div>

                    {/* UPSC Exam Guarantee */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="p-3.5 rounded-md bg-bad/10 border border-bad/40 space-y-1">
                        <span className="text-xs tabular-nums font-semibold text-bad block">
                          Without Grounding
                        </span>
                        <p className="text-xs text-ink-2 leading-relaxed">
                          Swapping ₹15,000 Cr with ₹1,500 Cr leads to <strong className="text-bad">-0.66 Prelims negative marks</strong>.
                        </p>
                      </div>

                      <div className="p-3.5 rounded-md bg-cyan/10 border border-good/40 space-y-1">
                        <span className="text-xs tabular-nums font-semibold text-good block">
                          With Tark Grounding
                        </span>
                        <p className="text-xs text-ink leading-relaxed">
                          Every fact has a verbatim sentence citation. <strong className="text-good">Safe to quote in Mains GS papers</strong>.
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>

          {/* ── 4. Footer Actions ── */}
          <div className="px-6 py-4 border-t border-line flex items-center justify-between bg-panel">
            {viewMode === 'animated' ? (
              <>
                <button
                  onClick={handlePrev}
                  disabled={step === 1}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    step === 1
                      ? 'text-ink-3 cursor-not-allowed'
                      : 'text-ink-2 hover:text-ink hover:bg-raised cursor-pointer'
                  }`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>

                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4].map((i) => (
                    <button
                      key={i}
                      onClick={() => setStep(i)}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        step === i ? 'w-5 bg-gold' : 'w-2 bg-raised hover:bg-raised'
                      }`}
                    />
                  ))}
                </div>

                <button
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-gold hover:bg-ink text-on-gold text-xs font-semibold rounded-md transition-colors cursor-pointer"
                >
                  <span>{step === totalSteps ? 'Understood' : 'Next Step'}</span>
                  {step < totalSteps && <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              </>
            ) : (
              <div className="w-full flex items-center justify-between">
                <span className="text-xs tabular-nums text-ink-2">
                  Protocol: <strong className="text-gold">live_cite_or_drop_v2</strong>
                </span>
                <button
                  onClick={onClose}
                  className="px-5 py-2 bg-gold hover:bg-ink text-on-gold text-xs font-semibold rounded-md transition-colors cursor-pointer"
                >
                  Understood
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
