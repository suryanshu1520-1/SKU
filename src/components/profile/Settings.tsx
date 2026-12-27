import React, { useState } from 'react';
import { LifeBuoy, LogOut } from 'lucide-react';
import { GS_PILLARS_CONFIG, getOptionalSubject } from '../../data/optional-subjects';
import { calculateExamCountdown } from '../../lib/candidatePreferences';
import type { CandidatePreferences } from '../../types';
import { Badge, Button, Field, Panel, fieldClass } from '../ui';
import { SUPPORT_OPEN } from '../../lib/support';

const ATTEMPT: Record<string, string> = { foundation: 'First attempt', intermediate: 'Second or third attempt', veteran: 'Has reached the interview' };
const PERSONA: Record<string, string> = { full_time: 'studying full time', working_pro: 'alongside a job', undergrad: 'while in college' };
const OPTIONAL_STAGE: Record<string, string> = { exploring: 'Still choosing', foundation: 'Building the basics', notes_pyq: 'Notes and past papers', answer_writing: 'Writing answers' };

interface SettingsProps {
  name: string;
  email: string;
  preferences: CandidatePreferences;
  account: { isMember: boolean; isPublic: boolean } | null;
  onRename: (name: string) => void;
  onChangePlan: () => void;
  onSetPublic: (isPublic: boolean) => Promise<void>;
  onSeeCard: () => void;
  onSupport: () => void;
  onOpenHelp?: () => void;
  onSignOut: () => void;
}

/** A heading on the left, its settings on the right. On a phone they stack. */
function Group({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3 border-t border-line py-8 first:border-0 first:pt-0 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-10">
      <div>
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {description && <p className="mt-1 max-w-[42ch] text-sm leading-relaxed text-ink-2">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function PlanRow({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="grid gap-0.5 py-3.5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm text-ink-3">{label}</dt>
      <dd className="text-sm font-medium text-ink">{value}{note && <span className="block font-normal text-ink-2">{note}</span>}</dd>
    </div>
  );
}

export function Settings({ name, email, preferences, account, onRename, onChangePlan, onSetPublic, onSeeCard, onSupport, onOpenHelp, onSignOut }: SettingsProps) {
  const [draft, setDraft] = useState(name);
  const [saving, setSaving] = useState<'name' | 'card' | null>(null);
  const [problem, setProblem] = useState<'name' | 'card' | null>(null);
  const countdown = calculateExamCountdown(preferences.targetYear);

  const save = async (what: 'name' | 'card', action: () => Promise<void>) => {
    setSaving(what);
    setProblem(null);
    try {
      await action();
    } catch (err) {
      console.warn('Could not save a setting:', err);
      setProblem(what);
    } finally {
      setSaving(null);
    }
  };
  const saveName = (event: React.FormEvent) => {
    event.preventDefault();
    const next = draft.trim();
    if (!next || next === name) return;
    void save('name', async () => {
      const { supabase } = await import('../../lib/supabase');
      const { error } = await supabase.auth.updateUser({ data: { name: next } });
      if (error) throw error;
      onRename(next);
    });
  };
  const isPublic = account?.isPublic ?? false;

  return (
    <div>
      <Group title="Your plan" description="Your brief, your drills and your daily target follow this.">
        <Panel className="px-5">
          <dl className="divide-y divide-line">
            <PlanRow label="Exam" value={`${countdown.label}, ${countdown.daysRemaining} days away`} note={[ATTEMPT[preferences.attemptStage], PERSONA[preferences.aspirantPersona ?? '']].filter(Boolean).join(', ')} />
            <PlanRow label="Optional subject" value={preferences.optionalCustomName || getOptionalSubject(preferences.optionalSubject).name} note={OPTIONAL_STAGE[preferences.optionalStage]} />
            <PlanRow label="Papers first" value={preferences.focusPillars.map((id) => GS_PILLARS_CONFIG.find((paper) => paper.id === id)?.label ?? id).join(', ') || 'Not set'} />
            <PlanRow label="Every day" value={`${preferences.dailyMcqTarget} questions and ${preferences.dailyReadingMins} minutes of reading`} />
          </dl>
        </Panel>
        <Button className="mt-3 w-full sm:w-auto" onClick={onChangePlan}>Change your plan</Button>
      </Group>

      <Group title="You">
        <form onSubmit={saveName} className="max-w-md">
          <Field label="Name" hint={problem === 'name' ? <span role="alert" className="text-bad">Your name was not saved. Please try again.</span> : `Signed in as ${email}`}>
            {(id) => (
              <span className="flex gap-2">
                <input id={id} type="text" autoComplete="name" value={draft} onChange={(event) => setDraft(event.target.value)} className={fieldClass} />
                <Button type="submit" loading={saving === 'name'} disabled={!draft.trim() || draft.trim() === name}>Save</Button>
              </span>
            )}
          </Field>
        </form>
      </Group>

      <Group title="Your card" description="What other people see when they open you from the leaderboard.">
        <div className="flex items-center justify-between gap-6">
          <div>
            <p id="visibility-label" className="text-sm font-medium text-ink">Let others open my card</p>
            <p className="mt-0.5 text-sm text-ink-2">
              {problem === 'card' ? <span role="alert" className="text-bad">That was not saved. Please try again.</span> : isPublic ? 'Anyone on the leaderboard can see your results.' : 'Your name and points still show on the leaderboard, but your results stay hidden.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isPublic}
            aria-labelledby="visibility-label"
            disabled={!account || saving === 'card'}
            onClick={() => save('card', () => onSetPublic(!isPublic))}
            className="group -m-2.5 shrink-0 cursor-pointer p-2.5 disabled:opacity-50"
          >
            <span className={`relative block h-6 w-11 rounded-full border transition-colors duration-150 ${isPublic ? 'border-gold bg-gold' : 'border-line-strong bg-well'}`}>
              <span className={`absolute left-0.5 top-0.5 size-4.5 rounded-full transition-transform duration-150 ease-out-quint ${isPublic ? 'translate-x-5 bg-on-gold' : 'bg-ink-2'}`} />
            </span>
          </button>
        </div>
        <Button className="mt-4 w-full sm:w-auto" onClick={onSeeCard}>See your card</Button>
      </Group>

      <Group title={SUPPORT_OPEN ? 'Support Tark' : 'Membership'}>
        {account?.isMember && <p className="mb-3 flex flex-wrap items-center gap-2.5 text-sm text-ink-2"><Badge tone="gold">Founders Seat</Badge> Thank you for backing Tark early.</p>}
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-ink-2">Everything on Tark is free for everyone.</p>{SUPPORT_OPEN && <Button onClick={onSupport}>Support Tark</Button>}</div>
      </Group>

      <Group title="Help & support" description="FAQs, direct email support, and refund policy details.">
        <Button icon={LifeBuoy} className="w-full sm:w-auto" onClick={() => onOpenHelp?.()}>Help &amp; support</Button>
      </Group>

      <Group title="Sign out" description="You will need your email to come back in on this device.">
        <Button variant="danger" icon={LogOut} className="w-full sm:w-auto" onClick={onSignOut}>Sign out</Button>
      </Group>
    </div>
  );
}
