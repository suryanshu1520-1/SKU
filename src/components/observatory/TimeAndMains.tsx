import { useId, useState } from 'react';
import { MAINS_DIRECTIVES } from '../../data/observatory';
import { Badge, Panel, SectionHeading, Tabs } from '../ui';

const PAPER_WORDS = 7380;
const PAPER_MINUTES = 120;

export default function TimeAndMains() {
  const id = useId();
  const [speed, setSpeed] = useState(180);
  const [directive, setDirective] = useState(MAINS_DIRECTIVES[0].directive);
  const reading = PAPER_WORDS / speed;
  const perQuestion = ((PAPER_MINUTES - reading) * 60) / 100;
  const rubric = MAINS_DIRECTIVES.find((entry) => entry.directive === directive) ?? MAINS_DIRECTIVES[0];

  return (
    <div className="space-y-10">
      <section>
        <SectionHeading title="Time left to think" description="A Prelims paper runs to about 7,380 words. Reading it takes a good part of the two hours." />
        <Panel className="grid gap-6 p-5 md:grid-cols-[3fr_1fr_1fr] md:gap-8 md:p-7">
          <div>
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor={id} className="text-sm font-medium text-ink">Your reading speed</label>
              <output htmlFor={id} className="text-base font-semibold tabular-nums text-ink">{speed} words a minute</output>
            </div>
            <input id={id} type="range" min={120} max={300} step={10} value={speed} onChange={(event) => setSpeed(Number(event.target.value))} className="h-10 w-full md:h-6 accent-gold cursor-pointer" />
            <p className="mt-1 text-ui text-ink-3">Most people read an exam paper at about 180.</p>
          </div>
          <div>
            <p className="text-sm text-ink-2">Spent reading</p>
            <p className="mt-1 font-serif text-3xl font-medium tabular-nums text-ink">{reading.toFixed(0)} min</p>
          </div>
          <div aria-live="polite">
            <p className="text-sm text-ink-2">Left for each question</p>
            <p className="mt-1 font-serif text-3xl font-medium tabular-nums text-ink">{perQuestion.toFixed(0)} sec</p>
          </div>
        </Panel>
      </section>

      <section>
        <SectionHeading
          title="What a Mains question is asking for"
          description="Qualitative editorial rubric: the first word of the question decides how the answer should be built."
          actions={<Badge tone="neutral">Editorial rubric</Badge>}
        />
        <Panel className="px-5 pb-6 pt-1 md:px-7 md:pb-7">
          <Tabs label="Directive words" value={directive} onChange={setDirective} items={MAINS_DIRECTIVES.map((entry) => ({ id: entry.directive, label: entry.directive }))} />
          <p className="mt-5 max-w-[60ch] font-serif text-xl leading-relaxed text-ink">{rubric.coreTone}</p>
          <dl className="mt-5 grid gap-5 text-sm leading-relaxed md:grid-cols-2 md:gap-8">
            <div><dt className="font-semibold text-ink">Split the answer like this</dt><dd className="mt-0.5 text-ink-2">{rubric.marksSplit}.</dd></div>
            <div><dt className="font-semibold text-ink">What loses marks</dt><dd className="mt-0.5 text-ink-2">{rubric.trap}</dd></div>
          </dl>
        </Panel>
      </section>
    </div>
  );
}
