import type { ArenaLaunchConfig } from '../types.js';
import { isValidCanonicalNodeId } from './syllabus-mapping.js';

export interface NormalizedMcqOption {
  key: string;
  value: string;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;

/**
 * Resolves a valid canonical syllabus node ID for a policy brief.
 * Prefers the database `node_id` when valid, falling back to `classification.primary?.nodeId`.
 */
export function resolveBriefCanonicalNodeId(
  item: { node_id?: string | null },
  primaryNodeId?: string | null,
): string | null {
  const stored = typeof item.node_id === 'string' ? item.node_id.trim() : '';
  if (stored && isValidCanonicalNodeId(stored)) {
    return stored;
  }
  const classified = typeof primaryNodeId === 'string' ? primaryNodeId.trim() : '';
  if (classified && isValidCanonicalNodeId(classified)) {
    return classified;
  }
  return null;
}

/**
 * Normalizes `current_affairs_mcqs.options` (string[] or A/B/C/D record) into ordered option rows.
 */
export function normalizeMcqOptions(options: unknown): NormalizedMcqOption[] {
  if (Array.isArray(options)) {
    return options
      .slice(0, OPTION_KEYS.length)
      .map((value, index) => ({
        key: OPTION_KEYS[index],
        value: String(value ?? '').trim(),
      }))
      .filter((entry) => entry.value.length > 0);
  }

  if (options && typeof options === 'object') {
    const record = options as Record<string, unknown>;
    return OPTION_KEYS
      .map((key) => {
        const raw = record[key] ?? record[key.toLowerCase()];
        return {
          key,
          value: raw === undefined || raw === null ? '' : String(raw).trim(),
        };
      })
      .filter((entry) => entry.value.length > 0);
  }

  return [];
}

const NODE_TOPIC_LABELS: Record<string, string> = {
  'GS1.CUL': 'Culture & heritage',
  'GS1.HIS': 'History',
  'GS1.GEO': 'Geography',
  'GS1.SOC': 'Indian society',
  'GS2.POL': 'Polity & constitution',
  'GS2.GOV': 'Governance',
  'GS2.IR': 'International relations',
  'GS2.SOCJ.HEALTH': 'Health & nutrition',
  'GS2.SOCJ.EDUCATION': 'Education & research',
  'GS2.SOCJ': 'Social justice & welfare',
  'GS3.ECO.BANKING': 'Banking & regulation',
  'GS3.ECO.TRADE': 'Trade & investment',
  'GS3.ECO.INFRA': 'Infrastructure & transport',
  'GS3.ECO': 'Economy & public finance',
  'GS3.AGRI': 'Agriculture & soil',
  'GS3.ENV.ENERGY_TRANS': 'Energy transition',
  'GS3.ENV': 'Environment & ecology',
  'GS3.SCI.SPACE': 'Space & technology',
  'GS3.SCI': 'Science & technology',
  'GS3.SEC': 'Defence & security',
  'GS3.DIS': 'Disaster management',
  'GS4.ETH': 'Ethics & integrity',
  'GS4.PROB': 'Probity in governance',
  'CSAT': 'CSAT',
  'PRE.SCI': 'General science',
  'PRE.STAT': 'Prelims static',
};

/**
 * Formats a canonical syllabus nodeId (e.g. GS3.ECO.BANKING) into a readable topic label.
 */
export function formatPracticeTopicLabel(nodeIdOrSubject: string): string {
  const trimmed = nodeIdOrSubject.trim();
  const upper = trimmed.toUpperCase();

  if (NODE_TOPIC_LABELS[upper]) {
    return NODE_TOPIC_LABELS[upper];
  }

  // Match longest prefix (e.g. GS3.ECO.MONETARY -> GS3.ECO)
  const parts = upper.split('.');
  for (let len = parts.length - 1; len >= 1; len--) {
    const prefix = parts.slice(0, len).join('.');
    if (NODE_TOPIC_LABELS[prefix]) {
      return NODE_TOPIC_LABELS[prefix];
    }
  }

  return trimmed;
}

/**
 * Builds the Arena launch config and pillar for CurrentAffairs `onLaunchPractice`.
 * Preserves generic `daily_brief` when tag is absent or `CURRENT_AFFAIRS`, and
 * launches a topic-scoped `topic_drill` when a syllabus `nodeId` is supplied.
 */
export function buildTrackerPracticeDrill(pillarOrSubject?: string): {
  config: ArenaLaunchConfig;
  pillar: { id: string; title: string };
} {
  const normalizedTag = (pillarOrSubject || '').trim();
  const isGenericCurrentAffairs = !normalizedTag || normalizedTag.toUpperCase() === 'CURRENT_AFFAIRS';

  if (isGenericCurrentAffairs) {
    return {
      config: {
        mode: 'daily_brief',
        title: 'Daily current affairs drill',
        subtitle: '10 questions from the latest briefs',
        targetId: 'CURRENT_AFFAIRS',
        questionCount: 10,
        isRanked: false,
        timePerQuestionSeconds: 60,
        autoStart: true,
        contextTag: 'Daily Current Affairs',
        originTab: 'tracker',
      },
      pillar: { id: 'CURRENT_AFFAIRS', title: 'Daily Current Affairs' },
    };
  }

  const label = formatPracticeTopicLabel(normalizedTag);
  return {
    config: {
      mode: 'topic_drill',
      title: `${label} drill`,
      subtitle: '10 questions matched to this syllabus topic',
      targetId: normalizedTag,
      questionCount: 10,
      isRanked: false,
      timePerQuestionSeconds: 60,
      autoStart: true,
      contextTag: `${label} Practice`,
      originTab: 'tracker',
    },
    pillar: { id: normalizedTag, title: label },
  };
}
