import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy, Mail } from 'lucide-react';
import {
  SUPPORT_EMAIL,
  copyTextSafely,
  formatRupees,
  readSupportReceipt,
  type SupportReceipt,
} from '../lib/support';
import { Button, Dialog, Notice, Panel } from './ui';

export interface HelpDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenRefunds: () => void;
}

const FAQ_ITEMS = [
  {
    question: 'Is Tark really free for everyone?',
    answer:
      'Yes. Every drill, exam paper, Daily Brief, and Study Library note is open without a paid tier or ads. Voluntary contributions help cover server costs and unlock nothing extra.',
  },
  {
    question: 'How are tests marked?',
    answer:
      'Prelims drills and full papers follow UPSC marking: +2.00 for a right answer, −0.66 for a wrong answer, and 0 for unattempted questions. Answers are checked on the server.',
  },
  {
    question: 'How do I report a wrong answer key or typo?',
    answer:
      'Use the Report issue link inside any drill or exam question. It pre-fills the question ID, subject category, and exam origin tag for support@tark.live, or lets you copy those details.',
  },
  {
    question: 'How do I request a refund for a contribution?',
    answer:
      'Email support@tark.live within 7 calendar days with your Razorpay payment ID. You receive the full amount back with zero deductions and no questions asked.',
  },
] as const;

export function HelpDialogContent({
  onOpenRefunds,
  initialReceipt,
}: {
  onOpenRefunds: () => void;
  initialReceipt?: SupportReceipt | null;
}) {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copyEmailFailed, setCopyEmailFailed] = useState(false);
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const [receipt, setReceipt] = useState<SupportReceipt | null>(() =>
    initialReceipt !== undefined ? initialReceipt : readSupportReceipt()
  );

  useEffect(() => {
    if (initialReceipt === undefined) {
      setReceipt(readSupportReceipt());
    }
  }, [initialReceipt]);

  const copyEmail = async () => {
    const ok = await copyTextSafely(SUPPORT_EMAIL);
    if (ok) {
      setCopiedEmail(true);
      setCopyEmailFailed(false);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } else {
      setCopyEmailFailed(true);
    }
  };

  const copyReceiptId = async () => {
    if (!receipt) return;
    const ok = await copyTextSafely(receipt.payment_id);
    if (ok) {
      setCopiedReceipt(true);
      window.setTimeout(() => setCopiedReceipt(false), 2000);
    }
  };

  return (
    <div className="space-y-5">
      <Panel className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-ink">Contact support</h3>
            <p className="mt-1 text-sm text-ink-2">
              Questions, bug reports, or refund requests: write to{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-ink underline hover:text-gold">
                {SUPPORT_EMAIL}
              </a>
              . We acknowledge within 24 hours.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="inline-flex h-9 md:h-8 items-center justify-center gap-1.5 rounded-md bg-gold px-3 text-ui font-semibold text-on-gold transition-colors hover:bg-ink"
            >
              <Mail className="size-3.5 shrink-0" />
              Email support
            </a>
            <Button size="sm" variant="secondary" icon={copiedEmail ? Check : Copy} onClick={() => void copyEmail()}>
              {copiedEmail ? 'Copied email' : 'Copy email'}
            </Button>
          </div>
        </div>
        {copyEmailFailed && (
          <p className="mt-2.5 text-xs text-ink-3">
            Clipboard access is unavailable in this window. Copy manually: <span className="font-medium text-ink">{SUPPORT_EMAIL}</span>
          </p>
        )}
      </Panel>

      {receipt && (
        <Notice tone="good" role="status">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium text-ink">Last verified contribution ({formatRupees(receipt.amount)})</p>
              <p className="mt-0.5 text-xs text-ink-2">
                Razorpay payment ID: <span className="font-semibold tabular-nums text-ink">{receipt.payment_id}</span>
              </p>
            </div>
            <Button size="sm" variant="secondary" icon={copiedReceipt ? Check : Copy} onClick={() => void copyReceiptId()}>
              {copiedReceipt ? 'Copied ID' : 'Copy ID'}
            </Button>
          </div>
        </Notice>
      )}

      <section aria-label="Frequently asked questions" className="space-y-2.5">
        <h3 className="text-sm font-semibold text-ink">Frequently asked questions</h3>
        <div className="divide-y divide-line rounded-lg border border-line bg-well/40">
          {FAQ_ITEMS.map((item) => (
            <div key={item.question} className="px-4 py-3">
              <h4 className="text-sm font-medium text-ink">{item.question}</h4>
              <p className="mt-1 text-sm leading-relaxed text-ink-2">{item.answer}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="text-xs text-ink-3">7-day full refund policy for voluntary contributions.</p>
        <Button size="sm" variant="quiet" iconRight={ArrowUpRight} onClick={onOpenRefunds}>
          Refunds policy
        </Button>
      </div>
    </div>
  );
}

export default function HelpDialog({ isOpen, onClose, onOpenRefunds }: HelpDialogProps) {
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title="Help & support"
      description="Answers to common questions, direct email support, and refund policy details."
    >
      <HelpDialogContent onOpenRefunds={onOpenRefunds} />
    </Dialog>
  );
}
