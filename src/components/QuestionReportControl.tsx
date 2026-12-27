import { useState } from 'react';
import { Check, CircleAlert, Copy } from 'lucide-react';
import { buildQuestionReport, copyTextSafely, type QuestionReportInput } from '../lib/support';

export interface QuestionReportControlProps extends QuestionReportInput {
  variant?: 'app' | 'exam';
  className?: string;
}

export function QuestionReportControl({
  questionId,
  subjectCategory,
  examOriginTag,
  variant = 'app',
  className = '',
}: QuestionReportControlProps) {
  const [copied, setCopied] = useState(false);
  const [showPlainText, setShowPlainText] = useState(false);
  const report = buildQuestionReport({ questionId, subjectCategory, examOriginTag });

  const handleCopy = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const ok = await copyTextSafely(report.text);
    if (ok) {
      setCopied(true);
      setShowPlainText(false);
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      setShowPlainText((prev) => !prev);
    }
  };

  if (variant === 'exam') {
    return (
      <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
        <a
          href={report.mailtoHref}
          onClick={(event) => event.stopPropagation()}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--eh-paper-edge)] px-2 py-1 text-xs text-[var(--eh-ink-soft)] transition-colors hover:bg-[var(--eh-hover)] hover:text-[var(--eh-ink)]"
        >
          <CircleAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Report issue</span>
        </a>
        <button
          type="button"
          onClick={(event) => void handleCopy(event)}
          aria-label={`Copy report details for question ${questionId}`}
          title="Copy question report details"
          className="inline-flex items-center gap-1 rounded-full border border-[var(--eh-paper-edge)] px-2 py-1 text-xs text-[var(--eh-ink-soft)] transition-colors hover:bg-[var(--eh-hover)] hover:text-[var(--eh-ink)]"
        >
          {copied ? <Check className="h-3 w-3 shrink-0" aria-hidden="true" /> : <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />}
          <span>{copied ? 'Copied' : 'Copy details'}</span>
        </button>
        {showPlainText && (
          <span className="w-full rounded border border-[var(--eh-paper-edge)] bg-[var(--eh-sheet)] px-2 py-1 text-[11px] text-[var(--eh-ink)] select-all">
            {report.text.replace(/\n/g, ' · ')}
          </span>
        )}
      </span>
    );
  }

  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      <a
        href={report.mailtoHref}
        className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-ui font-medium text-ink-3 transition-colors hover:bg-raised/60 hover:text-ink"
      >
        <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
        <span>Report issue</span>
      </a>
      <button
        type="button"
        onClick={(event) => void handleCopy(event)}
        aria-label={`Copy report details for question ${questionId}`}
        title="Copy question report details"
        className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-ui font-medium text-ink-3 transition-colors hover:bg-raised/60 hover:text-ink cursor-pointer"
      >
        {copied ? <Check className="size-3.5 shrink-0 text-good" aria-hidden="true" /> : <Copy className="size-3.5 shrink-0" aria-hidden="true" />}
        <span>{copied ? 'Copied' : 'Copy details'}</span>
      </button>
      {showPlainText && (
        <span className="w-full rounded-md border border-line bg-well px-2.5 py-1.5 text-xs text-ink-2 select-all">
          {report.text.replace(/\n/g, ' · ')}
        </span>
      )}
    </span>
  );
}
