/**
 * src/components/observatory/radar-v2/BossMcq.tsx
 *
 * Interactive Boss MCQ card evaluated strictly server-side.
 * Shows question statements, options, evaluation result, and dissection with evidence chips.
 * TASK_085Q
 */

import React, { useState } from "react";
import type { ProgramBossMcq } from "../../../lib/policy-radar-v2-types.ts";
import { sourceHref, sourceLabel } from "./sourceLink.ts";

interface BossMcqProps {
  mcq: ProgramBossMcq;
}

interface DissectionItem {
  n: number;
  is_true: boolean;
  operator: string | null;
  original?: string;
  replaced?: string;
  evidence: {
    quote: string;
    url: string;
  };
}

interface CheckResult {
  correct: boolean;
  correct_index: number;
  dissection: DissectionItem[];
}

export function BossMcq({ mcq }: BossMcqProps) {
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleCheck(e: React.FormEvent) {
    e.preventDefault();
    if (selectedChoice === null) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch(`/api/policy-radar/v2/boss-mcq/${mcq.id}/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice: selectedChoice }),
      });

      if (!res.ok) {
        throw new Error("Unable to check answer at this time");
      }

      const data = await res.json();
      setResult(data);
    } catch (err: any) {
      setSubmitError(err.message || "Evaluation error");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="p-5 rounded-lg bg-well border border-line-strong space-y-4">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-2.5">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-cyan" aria-hidden="true" />
          <h3 className="text-xs tabular-nums text-gold">
            Boss MCQ Evaluation
          </h3>
        </div>
        <span className="text-xs tabular-nums text-ink-3">
          Edition {mcq.edition_date}
        </span>
      </div>

      {/* Question stem & statements */}
      <div className="space-y-2 text-sm text-ink leading-relaxed whitespace-pre-line">
        {mcq.question}
      </div>

      {/* Options form */}
      <form onSubmit={handleCheck} className="space-y-3">
        <fieldset disabled={result !== null || isSubmitting} className="space-y-2">
          <legend className="sr-only">Answer Options</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {mcq.options.map((opt, idx) => {
              const isSelected = selectedChoice === idx;
              const isCorrectOpt = result && result.correct_index === idx;
              const isWrongSelected =
                result && !result.correct && isSelected;

              let borderCls = "border-line-strong";
              let bgCls = "bg-well hover:bg-well";

              if (result) {
                if (isCorrectOpt) {
                  borderCls = "border-good/60 bg-good/10";
                } else if (isWrongSelected) {
                  borderCls = "border-bad/60 bg-bad/10";
                }
              } else if (isSelected) {
                borderCls = "border-cyan bg-teal/25";
              }

              return (
                <label
                  key={idx}
                  className={`flex items-center gap-3 p-3 rounded-md border text-xs tabular-nums cursor-pointer transition-colors ${borderCls} ${bgCls}`}
                >
                  <input
                    type="radio"
                    name={`mcq-${mcq.id}`}
                    value={idx}
                    checked={isSelected}
                    onChange={() => setSelectedChoice(idx)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`w-4 h-4 rounded-full border flex items-center justify-center text-xs ${
                      isSelected
                        ? "border-cyan text-cyan"
                        : "border-line-strong text-ink-3"
                    }`}
                  >
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="text-ink">{opt}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {!result && (
          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={selectedChoice === null || isSubmitting}
              className="py-1.5 px-4 rounded-md bg-teal hover:bg-teal/80 disabled:opacity-40 disabled:cursor-not-allowed text-xs tabular-nums text-on-gold font-semibold transition-all cursor-pointer"
            >
              {isSubmitting ? "Checking..." : "Submit Answer"}
            </button>
            {submitError && (
              <span className="text-xs text-bad tabular-nums">
                {submitError}
              </span>
            )}
          </div>
        )}
      </form>

      {/* Dissection & Verification Result */}
      {result && (
        <div className="pt-3 border-t border-line space-y-3">
          <div className="flex items-center gap-2 text-xs tabular-nums">
            {result.correct ? (
              <span className="px-2 py-0.5 rounded-md bg-good/10 border border-good/60 text-good font-semibold">
                Correct
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-md bg-bad/10 border border-bad/60 text-bad font-semibold">
                Incorrect
              </span>
            )}
            <span className="text-ink-3">
              Correct option: {String.fromCharCode(65 + result.correct_index)} (
              {mcq.options[result.correct_index]})
            </span>
          </div>

          {result.dissection && result.dissection.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs tabular-nums text-gold">
                Statement Dissection
              </h4>
              <div className="space-y-2">
                {result.dissection.map((item) => {
                  const ev = item.evidence
                    ? { quote: item.evidence.quote, source_url: item.evidence.url }
                    : null;
                  const href = ev ? sourceHref(ev) : "";
                  const host = ev ? sourceLabel(ev.source_url) : "";

                  return (
                    <div
                      key={item.n}
                      className="p-2.5 rounded-md bg-well border border-line text-xs space-y-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`tabular-nums font-semibold text-xs px-1.5 py-0.5 rounded-md ${
                            item.is_true
                              ? "bg-good/10 text-good border border-good/40"
                              : "bg-warn/10 text-warn border border-warn/40"
                          }`}
                        >
                          Statement {item.n}: {item.is_true ? "True" : "False"}
                        </span>
                        {item.operator && (
                          <span className="tabular-nums text-xs text-cyan bg-teal/10 px-1.5 py-0.5 rounded-md">
                            {item.operator}
                          </span>
                        )}
                      </div>

                      {item.evidence?.quote && (
                        <blockquote className="text-xs text-ink-3 italic pl-2 border-l border-line-strong">
                          "{item.evidence.quote}"
                        </blockquote>
                      )}

                      {href && (
                        <div className="pt-0.5">
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open source: ${host}`}
                            className="inline-flex items-center gap-1 text-xs tabular-nums text-cyan hover:underline"
                          >
                            <span>Source: {host}</span>
                            <span aria-hidden="true">↗</span>
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default BossMcq;
