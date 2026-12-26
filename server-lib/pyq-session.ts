import {
  getPYQById,
  getPrelimsYearPapers,
  selectPYQSessionItems,
  type PYQItem,
} from "./analytics/pyq_explorer.js";

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;

export interface ArenaPYQQuestion {
  id: string;
  exam_origin_tag: string;
  subject_category: string;
  difficulty_level: string;
  question_text: string;
  options_matrix: Record<string, string>;
  conceptual_explanation: string;
  is_generated: false;
}

export function mapPYQItemToArenaQuestion(
  item: PYQItem,
  options?: { includeExplanation?: boolean }
): ArenaPYQQuestion {
  const matrix: Record<string, string> = {};
  item.options.slice(0, 4).forEach((opt, idx) => {
    const key = OPTION_KEYS[idx];
    if (key) {
      matrix[key] = String(opt).trim();
    }
  });

  return {
    id: item.id.startsWith('pyq_') ? item.id : `pyq_${item.id}`,
    exam_origin_tag: `UPSC CSE ${item.year} Prelims`,
    subject_category: item.subject || 'General Studies',
    difficulty_level: 'standard',
    question_text: item.stem,
    options_matrix: matrix,
    // Answer keys (correct_option) are intentionally excluded from client payloads.
    // During timed year-paper sittings, explanation is also withheld until after answering/submission.
    conceptual_explanation:
      options?.includeExplanation === false
        ? ''
        : item.trapAnalysis || 'Official UPSC Prelims previous year question.',
    is_generated: false,
  };
}

/** GET /api/pyq-session/years */
export async function pyqYearsHandler(req: any, res: any) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ success: false, error: 'Method not allowed' });

  try {
    const minYear = req.query?.minYear ? parseInt(String(req.query.minYear), 10) : 2011;
    const maxYear = req.query?.maxYear ? parseInt(String(req.query.maxYear), 10) : 2025;
    const years = getPrelimsYearPapers(
      Number.isFinite(minYear) ? minYear : 2011,
      Number.isFinite(maxYear) ? maxYear : 2025
    );
    return res.status(200).json({ success: true, years });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to load Prelims year papers.' });
  }
}

/** POST or GET /api/pyq-session */
export async function pyqSessionHandler(req: any, res: any) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const src = req.method === 'POST' ? (req.body || {}) : (req.query || {});
    const mode: 'drill' | 'paper' = src.mode === 'paper' ? 'paper' : 'drill';
    const subject = typeof src.subject === 'string' ? src.subject : 'All';
    const year = src.year !== undefined && src.year !== '' ? src.year : undefined;
    const era = typeof src.era === 'string' && src.era ? src.era : (year ? String(year) : '2011-2025');
    const cognitiveType = typeof src.cognitiveType === 'string' ? src.cognitiveType : 'All';
    const q = typeof src.q === 'string' ? src.q : undefined;
    const defaultCount = mode === 'paper' ? 100 : 10;
    const parsedCount = Number(src.count);
    const count = Number.isFinite(parsedCount) && parsedCount > 0 ? Math.min(100, Math.floor(parsedCount)) : defaultCount;

    const { items, totalMatching } = selectPYQSessionItems({
      mode,
      subject,
      year,
      era,
      cognitiveType,
      q,
      count,
    });

    const questions = items.map((item) =>
      mapPYQItemToArenaQuestion(item, { includeExplanation: mode !== 'paper' })
    );

    // Standard UPSC Prelims pacing is 120 minutes for 100 questions (72s per question).
    const timeLimitSeconds =
      mode === 'paper' && questions.length > 0
        ? Math.min(7200, Math.max(600, questions.length * 72))
        : undefined;

    return res.status(200).json({
      success: true,
      mode,
      totalMatching,
      count: questions.length,
      timeLimitSeconds,
      questions,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to assemble PYQ session.' });
  }
}

/** POST /api/pyq-session/reveal — reveals official answer key & trap analysis after locking a PYQ */
export async function pyqRevealHandler(req: any, res: any) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method not allowed' });

  try {
    const questionId = String(req.body?.questionId || '').trim();
    if (!questionId) {
      return res.status(400).json({ success: false, error: 'Missing required field: questionId' });
    }

    const pyq = getPYQById(questionId);
    if (!pyq) {
      return res.status(404).json({ success: false, error: 'PYQ item not found' });
    }

    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
    return res.status(200).json({
      success: true,
      correct_option: pyq.correctKey?.trim().toUpperCase() || '',
      explanation: pyq.trapAnalysis || 'Official UPSC Prelims answer key and analysis.',
      year: pyq.year,
      subject: pyq.subject,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to reveal PYQ explanation.' });
  }
}

/** POST /api/pyq-session/grade — server-side grading for PYQ corpus sessions (e.g., guest fallback) */
export async function pyqGradeHandler(req: any, res: any) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method not allowed' });

  try {
    const { questions, answers, timeouts = {}, timeSpentMap = {}, totalTimeSeconds } = req.body || {};
    if (!Array.isArray(questions) || !answers || typeof answers !== 'object') {
      return res.status(400).json({ success: false, error: 'Missing required fields: questions, answers' });
    }

    let correct = 0;
    let incorrect = 0;
    let unattempted = 0;
    let computedTotalTime = 0;
    const subjectStats: Record<string, { correct: number; total: number }> = {};
    const revealedAnswers: Record<string, string> = {};

    for (const q of questions) {
      const qId = String(q.id);
      const pyq = getPYQById(qId);
      const subject = pyq?.subject || q.subject_category || 'General Studies';
      const correctOpt = pyq?.correctKey?.trim().toUpperCase() || '';
      if (correctOpt) revealedAnswers[qId] = correctOpt;

      if (!subjectStats[subject]) {
        subjectStats[subject] = { correct: 0, total: 0 };
      }
      subjectStats[subject].total += 1;

      const timeSpent = Math.max(0, Number(timeSpentMap[qId]) || 0);
      computedTotalTime += timeSpent;

      const selectedRaw = answers[qId];
      const selected = typeof selectedRaw === 'string' ? selectedRaw.trim().toUpperCase() : '';
      const isTimeout = Boolean(timeouts[qId]);

      if (!selected) {
        unattempted += 1;
      } else if (selected === correctOpt) {
        correct += 1;
        subjectStats[subject].correct += 1;
      } else if (!isTimeout || selected) {
        incorrect += 1;
      } else {
        unattempted += 1;
      }
    }

    const netMarks = Number((correct * 2 - incorrect * 0.66).toFixed(2));
    const finalTotalTime = Number.isFinite(Number(totalTimeSeconds)) && Number(totalTimeSeconds) > 0
      ? Number(totalTimeSeconds)
      : computedTotalTime;

    return res.status(200).json({
      success: true,
      percentile: 0,
      revealedAnswers,
      stats: {
        correct,
        incorrect,
        unattempted,
        totalTimeSeconds: finalTotalTime,
        subjectStats,
        netMarks,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to grade PYQ session.' });
  }
}
