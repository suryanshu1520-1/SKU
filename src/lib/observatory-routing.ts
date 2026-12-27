import type { PracticePaper } from './examiner-psyche-view';

// The existing five IDs are in shared links and must remain unchanged.
export type ObservatoryTab =
  | 'vault'
  | 'matrix'
  | 'traps'
  | 'calculator'
  | 'pacing'
  | 'subjects'
  | 'formats'
  | 'csat'
  | 'perspectives';

export interface ObservatoryTabDefinition {
  id: ObservatoryTab;
  label: string;
}

export const OBSERVATORY_TABS: readonly ObservatoryTabDefinition[] = [
  { id: 'vault', label: 'Past questions' },
  { id: 'matrix', label: 'Common topics' },
  { id: 'traps', label: 'Traps' },
  { id: 'calculator', label: 'When to guess' },
  { id: 'pacing', label: 'Time and Mains' },
  { id: 'subjects', label: 'By subject' },
  { id: 'formats', label: 'Formats' },
  { id: 'csat', label: 'CSAT' },
  { id: 'perspectives', label: 'Both sides' },
] as const;

export const OBSERVATORY_SUBJECTS: readonly [string, string][] = [
  ['All', 'All subjects'],
  ['Polity', 'Polity'],
  ['Economy', 'Economy'],
  ['Environment', 'Environment'],
  ['Geography', 'Geography'],
  ['History', 'History and culture'],
  ['Science', 'Science and technology'],
  ['CSAT', 'CSAT'],
] as const;

const SUBJECT_ALIASES: Record<string, string> = {
  all: 'All',
  polity: 'Polity',
  'polity & governance': 'Polity',
  'gs2-polity': 'Polity',
  economy: 'Economy',
  'economy & technology': 'Economy',
  'gs3-economy-infra': 'Economy',
  environment: 'Environment',
  'environment & ecology': 'Environment',
  geography: 'Geography',
  history: 'History',
  'history and culture': 'History',
  'history & culture': 'History',
  'gs1-history-culture': 'History',
  science: 'Science',
  'science & tech': 'Science',
  'science and technology': 'Science',
  csat: 'CSAT',
  'reasoning & comprehension': 'CSAT',
  'csat-analytical-core': 'CSAT',
};

const STUDY_SUBJECT_TO_OBSERVATORY: Record<string, string> = {
  'gs1-history-culture': 'History',
  'gs2-polity': 'Polity',
  'gs3-economy-infra': 'Economy',
  'csat-analytical-core': 'CSAT',
};

const OBSERVATORY_SUBJECT_TO_PAPER: Record<string, PracticePaper> = {
  History: 'GS1',
  Geography: 'GS1',
  Polity: 'GS2',
  Economy: 'GS3',
  Environment: 'GS3',
  Science: 'GS3',
  CSAT: 'CSAT',
};

export function resolveObservatoryTab(params: URLSearchParams): ObservatoryTab {
  const requested = params.get('tab')?.trim().toLowerCase();
  return OBSERVATORY_TABS.find((item) => item.id === requested)?.id ?? 'vault';
}

export function normalizeObservatorySubject(value: string | null | undefined): string {
  if (!value) return 'All';
  const normalized = value.trim().toLowerCase();
  if (!normalized) return 'All';
  return SUBJECT_ALIASES[normalized] ?? 'All';
}

export function resolveObservatorySubject(params: URLSearchParams): string {
  return normalizeObservatorySubject(params.get('subject'));
}

export function studySubjectToObservatorySubject(subjectId: string): string | null {
  return STUDY_SUBJECT_TO_OBSERVATORY[subjectId] ?? null;
}

export function observatorySubjectToPaper(subject: string): PracticePaper | '' {
  return OBSERVATORY_SUBJECT_TO_PAPER[subject] ?? '';
}

export function getObservatoryUrl(options: { tab?: ObservatoryTab; subject?: string | null } = {}): string {
  const params = new URLSearchParams();
  if (options.tab) params.set('tab', options.tab);
  const subject = normalizeObservatorySubject(options.subject);
  if (subject !== 'All') params.set('subject', subject);
  const query = params.toString();
  return query ? `/observatory?${query}` : '/observatory';
}
