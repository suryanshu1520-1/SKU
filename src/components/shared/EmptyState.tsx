import React from 'react';
import { LucideIcon, Inbox } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  actionText?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionText,
  onAction,
  className = '',
}: EmptyStateProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      initial={prefersReduced ? undefined : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex flex-col items-center justify-center p-12 sm:p-16 border border-dashed border-line rounded-md bg-raised/30 text-center ${className}`}
    >
      <div className="p-3 bg-raised border border-line rounded-full mb-3.5">
        <Icon className="w-6 h-6 text-ink-3" />
      </div>
      <h4 className="font-sans text-sm font-semibold tracking-tight text-ink mb-1.5">
        {title}
      </h4>
      {description && (
        <p className="text-ink-3 text-xs max-w-sm mx-auto leading-relaxed mb-4">
          {description}
        </p>
      )}
      {actionText && onAction && (
        <button
          onClick={onAction}
          className="px-4 py-2 bg-raised hover:bg-raised border border-line hover:border-cyan text-gold text-xs font-sans font-semibold rounded-md transition-all cursor-pointer"
        >
          {actionText}
        </button>
      )}
    </motion.div>
  );
}

export default EmptyState;
