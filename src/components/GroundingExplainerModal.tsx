import React from 'react';
import { Check, X } from 'lucide-react';
import { Button, Dialog } from './ui';

interface GroundingExplainerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CLAIMS = [
  { text: 'The financing facility is expanded with an outlay of ₹1 lakh crore.', kept: true, why: 'The release says “outlay of Rs. 1 lakh crore”.' },
  { text: 'Farmer incomes are projected to rise by 35% by 2027.', kept: false, why: 'The figure 35% appears nowhere in the release, so the line is removed.' },
  { text: 'It can be combined with existing Central Sector schemes.', kept: true, why: 'The release allows this in the same words.' },
];

/** Explains the percentage shown on every brief, with one worked example. */
export function GroundingExplainerModal({ isOpen, onClose }: GroundingExplainerModalProps) {
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title="How we check the facts"
      description="AI drafts each brief. Before you see it, every line is compared with the official release it came from, and anything the release doesn't support is taken out."
      footer={<Button variant="primary" onClick={onClose}>Got it</Button>}
    >
      <h3 className="text-sm font-semibold text-ink">An example with three lines</h3>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {CLAIMS.map((claim) => (
          <li key={claim.text} className="flex items-start gap-3 py-3.5">
            <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${claim.kept ? 'bg-good/15 text-good' : 'bg-bad/15 text-bad'}`}>
              {claim.kept ? <Check className="size-3.5" /> : <X className="size-3.5" />}
            </span>
            <div>
              <p className={`text-sm leading-relaxed ${claim.kept ? 'text-ink' : 'text-ink-2 line-through'}`}>{claim.text}</p>
              <p className="mt-0.5 text-ui text-ink-3">{claim.why}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm leading-relaxed text-ink-2">
        Two of the three lines held up, so this brief shows <strong className="font-semibold text-ink">67%</strong>. The percentage tells you how much of the draft survived the check. What you read is only the part that did.
      </p>
    </Dialog>
  );
}
