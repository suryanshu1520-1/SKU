import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface AccuracyBarProps {
  label: string;
  accuracy: number;
  correctCount?: number;
  totalCount?: number;
  delay?: number;
  className?: string;
}

export function AccuracyBar({
  label,
  accuracy,
  correctCount,
  totalCount,
  delay = 0,
  className = '',
}: AccuracyBarProps) {
  const prefersReduced = useReducedMotion();
  const clampedAccuracy = Math.max(0, Math.min(100, Math.round(accuracy)));

  const getBarColor = (acc: number) => {
    if (acc >= 70) return 'bg-good';
    if (acc >= 40) return 'bg-teal';
    return 'bg-bad';
  };

  return (
    <div className={`space-y-1.5 ${className} font-sans`}>
      <div className="flex items-center justify-between text-xs">
        <span className="text-ink font-medium truncate max-w-[220px]" title={label}>
          {label}
        </span>
        <div className="flex items-center gap-2">
          {totalCount !== undefined && correctCount !== undefined && (
            <span className="text-xs tabular-nums text-ink-3">
              ({correctCount}/{totalCount})
            </span>
          )}
          <span className={`tabular-nums font-semibold ${clampedAccuracy >= 70 ? 'text-good' : clampedAccuracy >= 40 ? 'text-cyan' : 'text-bad'}`}>
            {clampedAccuracy}%
          </span>
        </div>
      </div>

      {/* Progress Track */}
      <div className="w-full h-2 bg-raised border border-line rounded-md overflow-hidden p-0.5">
        <motion.div
          initial={prefersReduced ? { width: `${clampedAccuracy}%` } : { width: 0 }}
          animate={{ width: `${clampedAccuracy}%` }}
          transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}
          className={`h-full rounded-md ${getBarColor(clampedAccuracy)}`}
        />
      </div>
    </div>
  );
}

export default AccuracyBar;
