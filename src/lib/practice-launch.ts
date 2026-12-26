import type { ArenaLaunchConfig } from '../types';

export interface PracticeLaunchTarget {
  config: ArenaLaunchConfig;
  pillar: { id: string; title: string };
}

/**
 * Builds the Arena launch configuration for Current Affairs practice actions.
 * Classified syllabus nodeIds launch a targeted `topic_drill`; unclassified
 * briefs and generic current-affairs actions fall back to `daily_brief`.
 */
export function buildCurrentAffairsPracticeLaunch(
  tag?: string,
  label?: string,
): PracticeLaunchTarget {
  const normalizedTag = tag?.trim() || 'CURRENT_AFFAIRS';

  if (normalizedTag.toUpperCase() === 'CURRENT_AFFAIRS') {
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

  const displayLabel = label?.trim() || normalizedTag;
  return {
    config: {
      mode: 'topic_drill',
      title: `${displayLabel} drill`,
      subtitle: '10 questions on this syllabus topic',
      targetId: normalizedTag,
      questionCount: 10,
      isRanked: false,
      timePerQuestionSeconds: 60,
      autoStart: true,
      contextTag: `${displayLabel} Practice`,
      originTab: 'tracker',
    },
    pillar: { id: normalizedTag, title: displayLabel },
  };
}
