import { useState } from 'react';
import { Check } from 'lucide-react';
import type {
  AspirantPersona, AttemptStage, CandidatePreferences, CandidateProfile, DailyMcqTarget, DailyReadingMins, GsPillarId, OptionalSubjectId, TargetYear,
} from '../types';
import { GS_PILLARS_CONFIG, OPTIONAL_SUBJECTS, TARGET_YEARS_CONFIG, getOptionalSubject } from '../data/optional-subjects';
import { DEFAULT_PREFERENCES, calculateExamCountdown, savePreferences } from '../lib/candidatePreferences';
import { Button, Dialog, Field, fieldClass } from './ui';

interface OnboardingProps {
  userName: string;
  userEmail: string;
  userId?: string;
  initialPreferences?: CandidatePreferences;
  onComplete: (profileData: CandidateProfile) => void;
  onSkip: () => void;
}

interface Choice<T> {
  value: T;
  label: string;
  note?: string;
}

const PERSONAS: Array<Choice<AspirantPersona>> = [
  { value: 'full_time', label: 'Full time' },
  { value: 'working_pro', label: 'Alongside a job' },
  { value: 'undergrad', label: 'While in college' },
];
const ATTEMPTS: Array<Choice<AttemptStage>> = [
  { value: 'foundation', label: 'First' },
  { value: 'intermediate', label: 'Second or third' },
  { value: 'veteran', label: 'Reached the interview' },
];
const OPTIONAL_STAGES: Array<Choice<CandidatePreferences['optionalStage']>> = [
  { value: 'exploring', label: 'Still choosing' },
  { value: 'foundation', label: 'Building the basics' },
  { value: 'notes_pyq', label: 'Notes and past papers' },
  { value: 'answer_writing', label: 'Writing answers' },
];
const QUESTIONS: Array<Choice<DailyMcqTarget>> = [
  { value: 10, label: '10 questions', note: 'About 12 minutes' },
  { value: 25, label: '25 questions', note: 'About 30 minutes' },
  { value: 50, label: '50 questions', note: 'About an hour' },
];
const READING: Array<Choice<DailyReadingMins>> = [
  { value: 4, label: '4 minutes', note: 'The headlines' },
  { value: 7, label: '7 minutes', note: 'The full brief' },
  { value: 15, label: '15 minutes', note: 'The brief and its sources' },
];
const STEPS = ['About you', 'Your exam', 'Your day'];
const MAX_PAPERS = 4;

const choiceClass = (on: boolean) =>
  `min-h-11 rounded-md border px-3.5 py-2.5 text-left text-sm leading-snug transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${on ? 'border-gold bg-gold/10 text-ink' : 'border-line-strong text-ink-2 hover:border-gold/50 hover:text-ink'}`;

function Choices<T extends string | number>({ legend, options, value, onChange, columns = 3 }: { legend: string; options: Array<Choice<T>>; value: T; onChange: (value: T) => void; columns?: 2 | 3 }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-ui font-medium text-ink-2">{legend}</legend>
      <div className={`grid gap-2 ${columns === 3 ? 'sm:grid-cols-3' : 'grid-cols-2'}`}>
        {options.map((option) => (
          <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)} className={`${choiceClass(option.value === value)} ${columns === 3 ? 'flex items-baseline justify-between gap-3 sm:block' : ''}`}>
            <span className="block font-medium">{option.label}</span>
            {option.note && <span className="block text-ui text-ink-3 sm:mt-0.5">{option.note}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Exam years still to come, plus whichever one the person already has. */
function yearsToOffer(): Array<Choice<TargetYear>> {
  return TARGET_YEARS_CONFIG
    .filter((year) => year.id === 'state-psc' || new Date(year.targetDate).getTime() > Date.now())
    .map((year) => ({ value: year.id, label: year.label.replace('CSE ', 'UPSC '), note: new Date(year.targetDate).getTime() > Date.now() ? `${calculateExamCountdown(year.id).daysRemaining} days to go` : undefined }));
}

export default function Onboarding({ userName, userEmail, userId, initialPreferences, onComplete, onSkip }: OnboardingProps) {
  const [years] = useState(yearsToOffer);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(userName || userEmail.split('@')[0]);
  const [draft, setDraft] = useState<CandidatePreferences>(() => {
    const start = { ...DEFAULT_PREFERENCES, ...initialPreferences };
    return years.some((year) => year.value === start.targetYear) ? start : { ...start, targetYear: years[0].value };
  });
  const set = <K extends keyof CandidatePreferences>(key: K) => (value: CandidatePreferences[K]) => setDraft((previous) => ({ ...previous, [key]: value }));
  const optional = getOptionalSubject(draft.optionalSubject);

  const togglePaper = (id: GsPillarId) => {
    const papers = draft.focusPillars;
    if (!papers.includes(id)) set('focusPillars')([...papers, id]);
    else if (papers.length > 1) set('focusPillars')(papers.filter((paper) => paper !== id));
  };

  const finish = async () => {
    setSaving(true);
    const preferences: CandidatePreferences = { ...draft, onboardingCompleted: true, updatedAt: new Date().toISOString() };
    const finalName = name.trim() || userName || 'Candidate';
    await savePreferences(preferences, userId, finalName);
    onComplete({ name: finalName, email: userEmail, userId, preferences });
  };

  return (
    <Dialog
      isOpen
      onClose={onSkip}
      size="md"
      title={STEPS[step]}
      description={<span className="tabular-nums">Step {step + 1} of {STEPS.length}. You can change all of this later from your profile.</span>}
      scrollKey={step}
      footer={
        <>
          {step === 0 ? <Button variant="quiet" onClick={onSkip}>Skip for now</Button> : <Button variant="quiet" onClick={() => setStep(step - 1)}>Back</Button>}
          {step < STEPS.length - 1
            ? <Button variant="primary" onClick={() => setStep(step + 1)}>Next</Button>
            : <Button variant="primary" loading={saving} onClick={finish}>Save my plan</Button>}
        </>
      }
    >
      <div className="page-enter space-y-5">
        {step === 0 && (
          <>
            <Field label="Your name">{(id) => <input id={id} type="text" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} />}</Field>
            <Choices legend="How are you preparing?" options={PERSONAS} value={draft.aspirantPersona ?? 'full_time'} onChange={set('aspirantPersona')} />
            <Choices legend="Which attempt is this?" options={ATTEMPTS} value={draft.attemptStage} onChange={set('attemptStage')} />
          </>
        )}
        {step === 1 && (
          <>
            <Choices legend="Which exam are you aiming for?" options={years} value={draft.targetYear} onChange={set('targetYear')} columns={2} />
            <Field label="Optional subject" hint={optional.description}>
              {(id) => (
                <select id={id} value={draft.optionalSubject} onChange={(event) => set('optionalSubject')(event.target.value as OptionalSubjectId)} className={fieldClass}>
                  {OPTIONAL_SUBJECTS.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
                </select>
              )}
            </Field>
            <Choices legend="Where are you with it?" options={OPTIONAL_STAGES} value={draft.optionalStage} onChange={set('optionalStage')} columns={2} />
          </>
        )}
        {step === 2 && (
          <>
            <fieldset>
              <legend className="mb-1.5 text-ui font-medium text-ink-2">Papers to put first, up to {MAX_PAPERS}</legend>
              <div className="grid grid-cols-2 gap-2">
                {GS_PILLARS_CONFIG.map((paper) => {
                  const on = draft.focusPillars.includes(paper.id);
                  return (
                    <button key={paper.id} type="button" aria-pressed={on} disabled={!on && draft.focusPillars.length >= MAX_PAPERS} onClick={() => togglePaper(paper.id)} className={`flex items-start justify-between gap-2 ${choiceClass(on)}`}>
                      <span><span className="block font-medium">{paper.label}</span><span className="block text-ui text-ink-3">{paper.code}</span></span>
                      {on && <Check className="mt-0.5 size-4 shrink-0 text-gold" />}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <Choices legend="Questions a day" options={QUESTIONS} value={draft.dailyMcqTarget} onChange={set('dailyMcqTarget')} />
            <Choices legend="Reading a day" options={READING} value={draft.dailyReadingMins} onChange={set('dailyReadingMins')} />
          </>
        )}
      </div>
    </Dialog>
  );
}
