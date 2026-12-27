import type { ArenaLaunchConfig } from '../types';

export interface PracticeLaunchTarget {
  config: ArenaLaunchConfig;
  pillar: { id: string; title: string };
}

/** What a brief knows about itself when its practice button is pressed. */
export interface BriefPracticeRequest {
  nodeId: string;
  affair_url?: string;
  headline?: string;
  has_quiz?: boolean;
  topicLabel?: string;
  edition_date?: string;
}

/**
 * Turns every "practise" button around the Daily Brief into one kind of arena drill.
 * A brief with its own question starts with it and goes on to its topic. A classified topic gets a
 * topic drill. Anything else gets the day's current affairs.
 */
export function buildCurrentAffairsPracticeLaunch(
  request?: string | BriefPracticeRequest,
  label?: string,
): PracticeLaunchTarget {
  const brief = typeof request === 'object' ? request : undefined;
  const rawNodeId = (typeof request === 'string' ? request : request?.nodeId)?.trim() || 'CURRENT_AFFAIRS';
  const rawUpper = rawNodeId.toUpperCase();
  const isUnsupportedPrelimsNode = rawUpper === 'GS4' || rawUpper.startsWith('GS4.');
  const nodeId = isUnsupportedPrelimsNode ? 'CURRENT_AFFAIRS' : rawNodeId;
  const isDaily = nodeId.toUpperCase() === 'CURRENT_AFFAIRS';
  const topicLabel = isDaily
    ? 'Daily Current Affairs'
    : (brief?.topicLabel ?? label)?.trim() || nodeId;
  const base = { questionCount: 10, isRanked: false, timePerQuestionSeconds: 60, autoStart: true, originTab: 'tracker' as const };

  const articleRef = brief && (brief.affair_url || brief.headline)
    ? {
        affairUrl: brief.affair_url,
        headline: brief.headline,
        hasQuiz: Boolean(brief.has_quiz),
        editionDate: brief.edition_date,
        nodeId,
        topicLabel,
      }
    : undefined;

  if (articleRef?.hasQuiz) {
    return {
      config: {
        ...base,
        mode: 'daily_brief',
        title: 'Brief and topic drill',
        subtitle: `Starts with the question on this brief, then ${isDaily ? 'the latest briefs' : topicLabel}`,
        targetId: nodeId,
        contextTag: `Brief: ${brief?.headline || topicLabel}`,
        articleRef,
      },
      pillar: { id: nodeId, title: topicLabel },
    };
  }

  if (isDaily) {
    return {
      config: {
        ...base,
        mode: 'daily_brief',
        title: 'Daily current affairs drill',
        subtitle: '10 questions from the latest briefs',
        targetId: 'CURRENT_AFFAIRS',
        contextTag: 'Daily Current Affairs',
      },
      pillar: { id: 'CURRENT_AFFAIRS', title: 'Daily Current Affairs' },
    };
  }

  return {
    config: {
      ...base,
      mode: 'topic_drill',
      title: `${topicLabel} drill`,
      subtitle: '10 questions on this syllabus topic',
      targetId: nodeId,
      contextTag: `${topicLabel} Practice`,
      ...(articleRef && { articleRef }),
    },
    pillar: { id: nodeId, title: topicLabel },
  };
}
