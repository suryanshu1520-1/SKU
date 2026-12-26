/**
 * src/components/radar/RadarCardExtras.tsx
 *
 * Lineage and surge information component for feed cards (CurrentAffairs & DailyEdition).
 * Reads data safely via hooks and renders lineage & topic resurgence lines.
 * TASK_085Q2
 */

import React from "react";
import { Badge } from "../ui/index.tsx";
import { useDispatchLineage, useNodeSignal } from "./useRadarV2.ts";
import { RING_LABEL, INSTRUMENT_LABEL } from "../observatory/radar-v2/labels.ts";
import { sourceHref, sourceLabel } from "../observatory/radar-v2/sourceLink.ts";

interface RadarCardExtrasProps {
  dispatchId?: string;
  nodeId?: string;
  variant: "signal" | "edition";
}

export function RadarCardExtras({
  dispatchId,
  nodeId,
  variant,
}: RadarCardExtrasProps) {
  const lineage = useDispatchLineage(dispatchId);
  const signal = useNodeSignal(nodeId);

  const hasLineage = Boolean(lineage);
  const hasSurge = Boolean(signal && signal.surging);

  if (!hasLineage && !hasSurge) {
    return null;
  }

  const navigateToRadar = (e: React.MouseEvent<HTMLAnchorElement>, slug: string) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    const targetUrl = `/observatory?tab=ripple&program=${encodeURIComponent(slug)}`;
    window.history.pushState(null, "", targetUrl);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  if (variant === "edition") {
    return (
      <>
        {hasSurge && signal && (
          <Badge tone="warn"><span title={`${signal.x_recent} stories in two weeks, against the usual ${signal.expected.toFixed(1)}`}>In the news a lot</span></Badge>
        )}
        {hasLineage && lineage && (
          <a
            href={`/observatory?tab=ripple&program=${encodeURIComponent(lineage.program_slug)}`}
            onClick={(e) => navigateToRadar(e, lineage.program_slug)}
          >
            Part of {lineage.program_name}
          </a>
        )}
      </>
    );
  }

  const instrument = lineage
    ? (INSTRUMENT_LABEL as Record<string, string>)[lineage.instrument] || lineage.instrument
    : "";
  const stage = lineage ? RING_LABEL[lineage.ring] : "";
  const source = lineage ? sourceHref(lineage.evidence) : "";

  return (
    <div className="space-y-4 border-t border-line pt-4 text-sm">
      {hasSurge && signal && (
        <div>
          <p className="font-semibold text-ink">In the news more than usual</p>
          <p className="mt-0.5 text-ink-2">
            {signal.x_recent} stories on this topic in two weeks, against the usual {signal.expected.toFixed(1)}.
          </p>
        </div>
      )}
      {hasLineage && lineage && (
        <div>
          <p className="font-semibold text-ink">The policy behind it</p>
          <p className="mt-0.5 text-ink-2">
            {lineage.program_name}: {instrument}{stage ? `, ${stage.toLowerCase()}` : ""}.{lineage.gap_sentence ? ` ${lineage.gap_sentence}` : ""}
          </p>
          <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-ui">
            <a
              href={`/observatory?tab=ripple&program=${encodeURIComponent(lineage.program_slug)}`}
              onClick={(e) => navigateToRadar(e, lineage.program_slug)}
            >
              Open in Policy Radar
            </a>
            {source && (
              <a href={source} target="_blank" rel="noopener noreferrer">
                Source: {sourceLabel(lineage.evidence.source_url)}
              </a>
            )}
          </p>
        </div>
      )}
    </div>
  );
}

export default RadarCardExtras;
