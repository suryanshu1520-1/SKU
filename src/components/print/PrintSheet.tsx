import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { formatPrintDate } from './printUtils';
import './PrintSheet.css';

export interface PrintSheetProps {
  /** Mounts the print document into `document.body` only while active. */
  active: boolean;
  /** Document type label shown in the top-right masthead (e.g. "Policy Brief"). */
  kind: string;
  /** Main document title. */
  title: string;
  /** Optional secondary line under the title (date, count, issuer, etc.). */
  subtitle?: string;
  /** Optional metadata chips rendered under the subtitle. */
  meta?: Array<string | null | undefined>;
  /** Optional footer note on the left side. */
  footerNote?: string;
  children: ReactNode;
}

/**
 * Shared light-mode, print-only portal mounted directly into `document.body`.
 * Hidden on screen and revealed exclusively during `@media print` when triggered
 * via `usePrintSheet()`.
 */
export function PrintSheet({
  active,
  kind,
  title,
  subtitle,
  meta,
  footerNote = 'Tark — UPSC Current Affairs & Policy Intelligence',
  children,
}: PrintSheetProps) {
  if (!active || typeof document === 'undefined') return null;

  const visibleMeta = (meta || []).filter((item): item is string => Boolean(item && item.trim()));
  const printedOn = formatPrintDate(new Date());

  return createPortal(
    <div className="tark-print-sheet" aria-hidden="true">
      <div className="tark-print-masthead">
        <span className="tark-print-brand">Tark | तर्क</span>
        <span>{kind}</span>
      </div>

      <header className="tark-print-doc-header">
        <h1 className="tark-print-doc-title">{title}</h1>
        {subtitle && <p className="tark-print-doc-subtitle">{subtitle}</p>}
        {visibleMeta.length > 0 && (
          <div className="tark-print-meta-row">
            {visibleMeta.map((entry, idx) => (
              <span key={idx}>{entry}</span>
            ))}
          </div>
        )}
      </header>

      <main>{children}</main>

      <footer className="tark-print-footer">
        <span>{footerNote}</span>
        <span>Printed {printedOn}</span>
      </footer>
    </div>,
    document.body,
  );
}
