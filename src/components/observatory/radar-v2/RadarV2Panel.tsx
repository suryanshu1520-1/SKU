/**
 * src/components/observatory/radar-v2/RadarV2Panel.tsx
 *
 * Main Radar API v2 panel component:
 * - Fetches /api/policy-radar/v2 with abort controller
 * - Handles honest states (loading, paused, unavailable, ok-empty, stale)
 * - Program list with URL deep-linking (?tab=ripple&program=<slug>)
 * - Renders ProgramLineage, BossMcq, and SignalsQuadrant
 * TASK_085Q
 */

import React, { useEffect, useState, useMemo } from "react";
import type { RadarV2, Program } from "../../../lib/policy-radar-v2-types.ts";
import { ProgramLineage } from "./ProgramLineage.tsx";
import { BossMcq } from "./BossMcq.tsx";
import { SignalsQuadrant } from "./SignalsQuadrant.tsx";

function formatRelativeTime(isoString?: string | null): string {
  if (!isoString) return "recently";
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffMin = Math.floor(diffMs / (60 * 1000));
    if (diffMin < 1) return "just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  } catch {
    return isoString;
  }
}

export function RadarV2Panel({ initialData }: { initialData?: RadarV2 | null }) {
  const [data, setData] = useState<RadarV2 | null>(initialData ?? null);
  const [loading, setLoading] = useState<boolean>(!initialData);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  // 1. Fetch Radar v2 payload
  useEffect(() => {
    if (initialData) {
      setData(initialData);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    fetch("/api/policy-radar/v2", { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error("HTTP error " + res.status);
        }
        return res.json();
      })
      .then((json: RadarV2) => {
        setData(json);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          console.warn("[radar-v2] Failed to fetch payload:", err);
          setData({
            status: "unavailable",
            programs: [],
            node_signals: [],
            coverage: {
              events: 0,
              programs: 0,
              since: null,
              generated_at: new Date().toISOString(),
              last_event_at: null,
            },
            version: "v2",
          });
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [initialData]);

  // 2. Deep linking query param handling
  useEffect(() => {
    if (!data || !data.programs || data.programs.length === 0) return;

    const params = new URLSearchParams(window.location.search);
    const paramProgram = params.get("program") || params.get("chain");

    if (paramProgram) {
      const match = data.programs.find((p) => p.slug === paramProgram);
      if (match) {
        setSelectedSlug(match.slug);
        return;
      }
    }

    // Default to first program
    setSelectedSlug(data.programs[0].slug);
  }, [data]);

  const handleSelectProgram = (slug: string) => {
    setSelectedSlug(slug);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", "ripple");
      url.searchParams.set("program", slug);
      url.searchParams.delete("chain");
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Ignored in non-browser envs
    }
  };

  const selectedProgram: Program | null = useMemo(() => {
    if (!data || !data.programs || data.programs.length === 0) return null;
    return (
      data.programs.find((p) => p.slug === selectedSlug) || data.programs[0]
    );
  }, [data, selectedSlug]);

  // ─── STATE 1: LOADING SKELETON ─────────────────────────────────────
  if (loading) {
    return (
      <div
        data-testid="radar-loading"
        className="space-y-4 p-6 rounded-lg bg-well border border-line animate-pulse"
      >
        <div className="h-4 w-48 rounded-md bg-gold/15" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-4">
          <div className="space-y-3">
            <div className="h-10 rounded-md bg-gold/10" />
            <div className="h-10 rounded-md bg-gold/10" />
            <div className="h-10 rounded-md bg-gold/10" />
          </div>
          <div className="md:col-span-3 space-y-3">
            <div className="h-32 rounded-md bg-gold/10" />
            <div className="h-24 rounded-md bg-gold/10" />
          </div>
        </div>
      </div>
    );
  }

  // ─── STATE 2: PAUSED ───────────────────────────────────────────────
  if (data?.status === "paused") {
    return (
      <div
        data-testid="radar-paused"
        className="p-8 rounded-lg bg-well border border-line-strong text-center space-y-3"
      >
        <div className="w-8 h-8 mx-auto rounded-full border border-warn/40 flex items-center justify-center text-warn tabular-nums text-sm">
          !
        </div>
        <p className="text-sm font-medium text-ink max-w-lg mx-auto">
          Policy Radar is being rebuilt on verified sources. It returns when it
          passes its accuracy checks.
        </p>
      </div>
    );
  }

  // ─── STATE 3: UNAVAILABLE ──────────────────────────────────────────
  if (data?.status === "unavailable") {
    return (
      <div
        data-testid="radar-unavailable"
        className="p-8 rounded-lg bg-well border border-bad/25 text-center space-y-3"
      >
        <div className="w-8 h-8 mx-auto rounded-full border border-bad/40 flex items-center justify-center text-bad tabular-nums text-sm">
          ✕
        </div>
        <p className="text-sm font-medium text-ink max-w-lg mx-auto">
          Policy Radar could not load. Nothing is shown rather than old data.
        </p>
      </div>
    );
  }

  // ─── STATE 4: OK WITH 0 PROGRAMS ───────────────────────────────────
  if (!data?.programs || data.programs.length === 0) {
    return (
      <div
        data-testid="radar-empty"
        className="p-8 rounded-lg bg-well border border-line-strong text-center space-y-3"
      >
        <p className="text-sm font-medium text-ink-3">
          No verified policy events yet.
        </p>
      </div>
    );
  }

  const cov = data.coverage;
  const isStale = data.status === "stale";

  return (
    <div data-testid="radar-v2-panel" className="space-y-6">
      {/* ─── STALE BANNER ─────────────────────────────────────────── */}
      {isStale && cov.last_event_at && (
        <div
          data-testid="radar-stale-banner"
          className="p-3 rounded-lg bg-warn/10 border border-warn/40 text-warn text-xs tabular-nums flex items-center gap-2"
        >
          <span className="w-2 h-2 rounded-full bg-warn shrink-0" aria-hidden="true" />
          <span>
            Stale since {new Date(cov.last_event_at).toLocaleDateString()}
          </span>
        </div>
      )}

      {/* ─── COVERAGE LINE ────────────────────────────────────────── */}
      <div className="text-xs tabular-nums text-ink-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <span>
          Built from {cov.events} verified events across {cov.programs} programs
          since {cov.since ?? "earliest record"}. Updated{" "}
          {formatRelativeTime(cov.generated_at)}.
        </span>
        <span className="text-xs text-cyan">
          Radar v2 Verified
        </span>
      </div>

      {/* ─── MAIN CONTENT: PROGRAM LIST + DETAILS ─────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Left Program List (4 cols) */}
        <aside className="md:col-span-4 space-y-2">
          <h3 className="text-xs tabular-nums text-gold pb-1">
            Tracked Programs ({data.programs.length})
          </h3>
          <div className="space-y-1.5 max-h-[640px] overflow-y-auto pr-1">
            {data.programs.map((prog) => {
              const isSelected = selectedProgram?.slug === prog.slug;
              const lastStep =
                prog.nodes && prog.nodes.length > 0
                  ? prog.nodes[prog.nodes.length - 1]
                  : null;

              return (
                <button
                  key={prog.slug}
                  type="button"
                  onClick={() => handleSelectProgram(prog.slug)}
                  className={`w-full text-left p-3 rounded-lg border text-xs transition-all cursor-pointer ${
                    isSelected
                      ? "border-cyan bg-teal/15"
                      : "border-line bg-well hover:bg-well hover:border-line-strong"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-ink line-clamp-1">
                      {prog.name}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums px-1.5 py-0.5 rounded-md bg-gold/10 text-gold">
                      {prog.kind}
                    </span>
                  </div>
                  {lastStep && (
                    <div className="mt-1 text-xs tabular-nums text-ink-3">
                      Last update: {lastStep.event_date}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Program Detail Area (8 cols) */}
        <main className="md:col-span-8 space-y-6 min-w-0">
          {selectedProgram && (
            <>
              {/* Program Header */}
              <div className="p-4 rounded-lg bg-well border border-line-strong space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-serif font-normal text-ink">
                    {selectedProgram.name}
                  </h2>
                  <span className="text-xs tabular-nums px-2 py-0.5 rounded-md bg-teal/25 text-cyan border border-cyan/40">
                    {selectedProgram.kind}
                  </span>
                </div>
                {selectedProgram.nodal && (
                  <div className="text-xs text-ink-3 tabular-nums">
                    Nodal Authority: {selectedProgram.nodal}
                  </div>
                )}
              </div>

              {/* Lineage Lanes */}
              <ProgramLineage program={selectedProgram} />

              {/* Boss MCQ (if present) */}
              {selectedProgram.boss_mcq && (
                <BossMcq mcq={selectedProgram.boss_mcq} />
              )}
            </>
          )}

          {/* Syllabus Node Signals Scatter Plot */}
          {data.node_signals && data.node_signals.length > 0 && (
            <SignalsQuadrant signals={data.node_signals} />
          )}
        </main>
      </div>
    </div>
  );
}

export default RadarV2Panel;
