import type { IntegrityCoverageView } from '../../lib/examiner-psyche-view';
import { Badge } from '../ui';

function coverageTone(pct: number): 'good' | 'warn' | 'neutral' {
  if (pct >= 80) return 'good';
  if (pct > 0) return 'warn';
  return 'neutral';
}

export function CoverageBadges({
  audit,
  className = '',
}: {
  audit: IntegrityCoverageView | null;
  className?: string;
}) {
  if (!audit) return null;

  const metrics = [
    { label: 'Syllabus node', pct: audit.nodeIdCoveragePct },
    { label: 'Trap operator', pct: audit.primaryOperatorCoveragePct },
    { label: 'Statutory anchor', pct: audit.statutoryAnchorCoveragePct },
    { label: 'Statement dissection', pct: audit.statementDissectionCoveragePct },
    { label: 'Qualifiers', pct: audit.qualifiersCoveragePct },
  ];

  return (
    <div
      aria-label="Live database coverage"
      className={`flex flex-wrap items-center gap-2 rounded-lg border border-line bg-raised/60 px-3.5 py-2.5 text-ui ${className}`}
    >
      <span className="font-medium text-ink-2">
        Live DB coverage ({audit.totalRows.toLocaleString('en-IN')} Prelims rows):
      </span>
      {metrics.map((metric) => (
        <Badge key={metric.label} tone={coverageTone(metric.pct)} className="tabular-nums">
          {metric.label} {metric.pct}%
        </Badge>
      ))}
    </div>
  );
}
