import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '../ui';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  actionText?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, actionText, onAction, className = '' }: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center rounded-lg border border-dashed border-line-strong px-6 py-12 text-center ${className}`}>
      {Icon && <Icon className="mb-3 size-5 text-ink-3" strokeWidth={1.75} />}
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm leading-relaxed text-ink-2">{description}</p>}
      {actionText && onAction && <Button className="mt-5" onClick={onAction}>{actionText}</Button>}
    </div>
  );
}

export default EmptyState;
