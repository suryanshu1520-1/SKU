import { useId, useMemo, useState } from 'react';
import { MAINS_DIRECTIVES } from '../../data/observatory';
import type { DirectiveGuide } from '../../lib/examiner-psyche-view';
import { Panel, SectionHeading, Skeleton, Tabs } from '../ui';
import { PsycheEmpty, PsycheFailed, type PsycheOverviewState } from './psyche';

const PAPER_WORDS = 7380;
const PAPER_MINUTES = 120;

interface MergedDirective {
  id: string;
  label: string;
  coreTone?: string;
  marksSplit?: string;
  trap?: string;
  live?: DirectiveGuide;
}

const normalizeDirectiveKey = (label: string) => label.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export default function TimeAndMains({ psyche }: { psyche: PsycheOverviewState }) {
  const id = useId();
  const [speed, setSpeed] = useState(180);
  const [directive, setDirective] = useState(() => normalizeDirectiveKey(MAINS_DIRECTIVES[0].directive));
  const reading = PAPER_WORDS / speed;
  const perQuestion = ((PAPER_MINUTES - reading) * 60) / 100;

  const { request, retry } = psyche;

  const directives = useMemo<MergedDirective[]>(() => {
    const liveList = request.status === 'ready' ? request.data.directives : [];
    const liveByKey = new Map<string, DirectiveGuide>();
    for (const item of liveList) {
      liveByKey.set(normalizeDirectiveKey(item.title), item);
    }

    const merged: MergedDirective[] = MAINS_DIRECTIVES.map((entry) => {
      const key = normalizeDirectiveKey(entry.directive);
      const live = liveByKey.get(key);
      if (live) liveByKey.delete(key);
      return {
        id: key,
        label: entry.directive,
        coreTone: entry.coreTone,
        marksSplit: entry.marksSplit,
        trap: entry.trap,
        live,
      };
    });

    for (const [key, live] of liveByKey.entries()) {
      merged.push({ id: key, label: live.title, live });
    }
    return merged;
  }, [request]);

  const active = directives.find((entry) => entry.id === directive) ?? directives[0];
  const lead = active.coreTone || active.live?.intent;
  const pitfall = active.live?.pitfall || active.trap;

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
        <SectionHeading title="What a Mains question is asking for" description="The first word of the question decides how the answer should be built." />
        <Panel className="px-5 pb-6 pt-1 md:px-7 md:pb-7">
          <Tabs
            label="Directive words"
            value={active.id}
            onChange={setDirective}
            items={directives.map((entry) => ({ id: entry.id, label: entry.label }))}
          />
          {lead && <p className="mt-5 max-w-[60ch] font-serif text-xl leading-relaxed text-ink">{lead}</p>}

          {request.status === 'loading' ? (
            <div className="mt-5 space-y-2.5" aria-label="Loading directive steps">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : request.status === 'error' ? (
            <div className="mt-5">
              <PsycheFailed retry={retry} />
            </div>
          ) : request.data.directives.length === 0 ? (
            <PsycheEmpty>No live directive steps came back.</PsycheEmpty>
          ) : active.live && active.live.steps.length > 0 ? (
            <div className="mt-5">
              <h3 className="text-sm font-semibold text-ink">Build the answer in steps</h3>
              {active.coreTone && active.live.intent && active.live.intent !== active.coreTone && (
                <p className="mt-1 max-w-[65ch] text-sm leading-relaxed text-ink-2">{active.live.intent}</p>
              )}
              <ol className="mt-2.5 max-w-[65ch] list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink marker:text-ink-3">
                {active.live.steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
            </div>
          ) : null}

          {(active.marksSplit || pitfall) && (
            <dl className="mt-5 grid gap-5 border-t border-line pt-5 text-sm leading-relaxed md:grid-cols-2 md:gap-8">
              {active.marksSplit && (
                <div>
                  <dt className="font-semibold text-ink">Split the answer like this</dt>
                  <dd className="mt-0.5 text-ink-2">{active.marksSplit}.</dd>
                </div>
              )}
              {pitfall && (
                <div>
                  <dt className="font-semibold text-ink">What loses marks</dt>
                  <dd className="mt-0.5 text-ink-2">{pitfall}</dd>
                </div>
              )}
            </dl>
          )}
        </Panel>
      </section>
    </div>
  );
}
