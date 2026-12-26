import { useState } from 'react';
import type { MindMapNode } from '../../data/subject-pillars-data';
import { Button } from '../ui';

// Short names for steps whose full text is a paragraph.
const STEP_LABELS: Record<string, string[]> = {
  'mm-case-study': ['Identify stakeholders', 'Name the dilemma', 'Compare options', 'Check duties and values', 'Choose and justify', 'Prevent recurrence'],
  'mm-rc-rules': ['Stay within the passage', 'Test the assumption', 'Check the scope'],
};

function choiceLabel(detail: string, sequential: boolean): string {
  const colon = detail.indexOf(':');
  if (colon < 0) return detail;
  const prefix = detail.slice(0, colon).trim();
  // "Step 2: …" would only repeat the number beside it.
  if (sequential && /^(step|rule)\s+\d+$/i.test(prefix)) return detail.slice(colon + 1).trim();
  return prefix || detail;
}

function Explorer({ map }: { map: MindMapNode }) {
  const [index, setIndex] = useState(0);
  const sequential = map.structureType === 'sequential';
  const example = map.examples?.[index]?.trim();
  if (map.details.length === 0) return <p className="text-sm text-ink-2">There is nothing to explore here yet.</p>;

  return (
    <div>
      {map.rootQuestion && <p className="mb-5 max-w-[60ch] font-serif text-lg leading-relaxed text-ink-2">{map.rootQuestion}</p>}
      <div className="grid gap-5 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-7">
        <div role="group" aria-label={sequential ? 'Steps' : 'Categories'} className="flex flex-col gap-1">
          {map.details.map((detail, at) => (
            <button
              key={at}
              type="button"
              aria-pressed={index === at}
              onClick={() => setIndex(at)}
              className={`flex gap-2.5 rounded-md border px-3 py-2 text-left text-sm leading-snug transition-colors duration-150 cursor-pointer ${index === at ? 'border-gold/50 bg-gold/10 text-ink' : 'border-line text-ink-2 hover:border-line-strong hover:text-ink'}`}
            >
              {sequential && <span className="tabular-nums text-ink-3">{at + 1}</span>}
              {STEP_LABELS[map.id]?.[at] || choiceLabel(detail, sequential)}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <div key={index} className="page-enter">
            <p className="max-w-[60ch] font-serif text-lg leading-relaxed text-ink">{map.details[index]}</p>
            {example && <p className="mt-4 max-w-[60ch] text-sm leading-relaxed text-ink-2"><strong className="font-semibold text-ink">For example:</strong> {example}</p>}
          </div>
          {sequential && (
            <div className="mt-6 flex gap-2">
              <Button size="sm" disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous step</Button>
              <Button size="sm" disabled={index === map.details.length - 1} onClick={() => setIndex(index + 1)}>Next step</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ConceptExplorer({ map }: { map: MindMapNode }) {
  return <Explorer key={map.id} map={map} />;
}
