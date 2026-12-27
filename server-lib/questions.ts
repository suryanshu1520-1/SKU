import { createClient } from "@supabase/supabase-js";
import { queryMasterPYQs } from "./analytics/pyq_explorer.js";
import {
  buildDailyEditionQuestions,
  DAILY_CHALLENGE_COUNT,
  DAILY_MCQ_COLUMNS,
  resolveBriefMcq,
  resolveEditionDate,
  type RawCurrentAffairsArticle,
  type RawCurrentAffairsMcqRow,
} from "./daily-challenge.js";

function cleanEnvValue(val: any): string {
  if (typeof val !== 'string') return '';
  let cleaned = val.trim();
  while (cleaned.startsWith('"') || cleaned.startsWith("'")) {
    cleaned = cleaned.substring(1);
  }
  while (cleaned.endsWith('"') || cleaned.endsWith("'")) {
    cleaned = cleaned.substring(0, cleaned.length - 1);
  }
  return cleaned.trim();
}

let _supabaseAnon: ReturnType<typeof createClient> | null = null;
function getSupabaseAnon() {
  if (!_supabaseAnon) {
    const rawSupabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const rawSupabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    if (!rawSupabaseUrl || !rawSupabaseAnonKey) {
      throw new Error("CRITICAL_ENVIRONMENT_FAULT: Supabase URL or Anon Key missing.");
    }
    _supabaseAnon = createClient(cleanEnvValue(rawSupabaseUrl), cleanEnvValue(rawSupabaseAnonKey));
  }
  return _supabaseAnon;
}

export interface QuestionsTargetResolution {
  isCurrentAffairs: boolean;
  mappedPyqSubject: string;
  staticSubjects?: string[];
  orFilter?: string;
  ilikeSubject?: string;
  pyqQuery?: string;
}

const DOTTED_NODE_RE = /^GS[1-4](?:\.[A-Z0-9_]+)+$/;

/**
 * Resolves a pillar/nodeId (including dotted syllabus nodeIds such as `GS3.ECO.BANKING`,
 * `GS3.ENV.ENERGY_TRANS`, `GS2.POL`, `GS2.IR`, `GS1.CUL`, `GS4.ETH`) and optional subject
 * into `static_questions` filter criteria and PYQ supplement parameters.
 */
export function resolveQuestionsTarget(pillar?: string, subject?: string): QuestionsTargetResolution {
  const pillarUpper = (pillar || '').trim().toUpperCase();
  const rawTarget = ((subject || '') || (pillar || '')).trim();
  const rawLower = rawTarget.toLowerCase();

  // Current Affairs or Mains-only Ethics (GS4.*) without Prelims MCQ coverage
  if (
    pillarUpper === 'CURRENT_AFFAIRS' ||
    pillarUpper === 'GS4' ||
    pillarUpper.startsWith('GS4.') ||
    rawLower.includes('current_affairs') ||
    rawLower.includes('current affairs') ||
    rawTarget.toUpperCase() === 'GS4' ||
    rawTarget.toUpperCase().startsWith('GS4.')
  ) {
    return { isCurrentAffairs: true, mappedPyqSubject: 'All' };
  }

  // Check dotted syllabus nodeId on pillar first, or on subject if pillar is absent
  const nodeCandidate = DOTTED_NODE_RE.test(pillarUpper)
    ? pillarUpper
    : (!pillarUpper && DOTTED_NODE_RE.test(rawTarget.toUpperCase()) ? rawTarget.toUpperCase() : '');

  if (nodeCandidate) {
    const [paper, domain = ''] = nodeCandidate.split('.');
    if (paper === 'GS1') {
      if (domain === 'CUL') {
        return {
          isCurrentAffairs: false,
          mappedPyqSubject: 'Art and Culture',
          staticSubjects: ['Art and Culture', 'Ancient and Medieval Indian History'],
        };
      }
      if (domain === 'HIS') {
        return {
          isCurrentAffairs: false,
          mappedPyqSubject: 'History',
          staticSubjects: ['Modern Indian History', 'Ancient and Medieval Indian History', 'History', 'Art and Culture'],
        };
      }
      if (domain === 'GEO') {
        return {
          isCurrentAffairs: false,
          mappedPyqSubject: 'Geography',
          staticSubjects: ['Geography', 'Geography & Agriculture'],
        };
      }
      return {
        isCurrentAffairs: false,
        mappedPyqSubject: 'History',
        staticSubjects: [
          'Ancient and Medieval Indian History',
          'Modern Indian History',
          'Art and Culture',
          'Geography',
          'History',
          'Geography & Agriculture',
        ],
      };
    }

    if (paper === 'GS2') {
      if (domain === 'IR') {
        return {
          isCurrentAffairs: false,
          mappedPyqSubject: 'International Relations',
          staticSubjects: ['World Affairs (International Relations)'],
        };
      }
      if (domain === 'POL' || domain === 'GOV' || domain === 'SOCJ') {
        return {
          isCurrentAffairs: false,
          mappedPyqSubject: 'Polity',
          staticSubjects: ['Indian Polity', 'Indian Polity & Governance', 'Polity'],
        };
      }
      return {
        isCurrentAffairs: false,
        mappedPyqSubject: 'Polity',
        staticSubjects: [
          'Indian Polity',
          'Indian Polity & Governance',
          'World Affairs (International Relations)',
          'Polity',
        ],
      };
    }

    if (paper === 'GS3') {
      if (domain === 'ECO') {
        return {
          isCurrentAffairs: false,
          mappedPyqSubject: 'Economy',
          staticSubjects: ['Indian Economy', 'Economics'],
        };
      }
      if (domain === 'ENV' || domain === 'DIS') {
        return {
          isCurrentAffairs: false,
          mappedPyqSubject: 'Environment',
          staticSubjects: ['Environment', 'Environment & Ecology'],
        };
      }
      if (domain === 'SCI' || domain === 'SEC') {
        return {
          isCurrentAffairs: false,
          mappedPyqSubject: 'Science',
          staticSubjects: ['Science and Technology', 'Science & Technology'],
        };
      }
      if (domain === 'AGRI') {
        return {
          isCurrentAffairs: false,
          mappedPyqSubject: 'Geography',
          staticSubjects: ['Geography & Agriculture', 'Indian Economy', 'Environment & Ecology'],
        };
      }
      return {
        isCurrentAffairs: false,
        mappedPyqSubject: 'Economy',
        staticSubjects: [
          'Indian Economy',
          'Environment',
          'Science and Technology',
          'Science & Technology',
          'Environment & Ecology',
          'Economics',
        ],
      };
    }
  }

  // Top-level syllabus pillar targeting
  if (pillarUpper === 'GS1' || pillarUpper.includes('HISTORICAL') || pillarUpper.includes('GS-1')) {
    return {
      isCurrentAffairs: false,
      mappedPyqSubject: 'History',
      staticSubjects: [
        'Ancient and Medieval Indian History',
        'Modern Indian History',
        'Art and Culture',
        'Geography',
        'History',
        'Geography & Agriculture',
      ],
      pyqQuery: rawTarget || undefined,
    };
  }
  if (pillarUpper === 'GS2' || pillarUpper.includes('POLITY') || pillarUpper.includes('GS-2')) {
    return {
      isCurrentAffairs: false,
      mappedPyqSubject: 'Polity',
      staticSubjects: [
        'Indian Polity',
        'Indian Polity & Governance',
        'World Affairs (International Relations)',
        'Polity',
      ],
      pyqQuery: rawTarget || undefined,
    };
  }
  if (pillarUpper === 'GS3' || pillarUpper.includes('MACROECONOMIC') || pillarUpper.includes('GS-3')) {
    return {
      isCurrentAffairs: false,
      mappedPyqSubject: 'Economy',
      staticSubjects: [
        'Indian Economy',
        'Environment',
        'Science and Technology',
        'Science & Technology',
        'Environment & Ecology',
        'Economics',
      ],
      pyqQuery: rawTarget || undefined,
    };
  }
  if (pillarUpper === 'STATIC_GK' || pillarUpper.includes('STATIC')) {
    return {
      isCurrentAffairs: false,
      mappedPyqSubject: 'All',
      orFilter: 'subject_category.eq.Static GK,exam_origin_tag.ilike.Static GK%',
      pyqQuery: rawTarget || undefined,
    };
  }
  if (pillarUpper === 'CSAT' || pillarUpper.includes('CSAT')) {
    return {
      isCurrentAffairs: false,
      mappedPyqSubject: 'CSAT',
      orFilter: 'subject_category.ilike.%CSAT%,exam_origin_tag.ilike.%CSAT%',
      pyqQuery: rawTarget || undefined,
    };
  }

  if (rawTarget) {
    if (rawLower.includes('rights') || rawLower.includes('writs') || rawLower.includes('preamble') || rawLower.includes('panchayat') || rawLower.includes('amendment') || rawLower.includes('speaker') || rawLower.includes('judiciary') || rawLower.includes('polity') || rawLower.includes('governance')) {
      return {
        isCurrentAffairs: false,
        mappedPyqSubject: 'Polity',
        staticSubjects: ['Indian Polity', 'Indian Polity & Governance', 'Polity'],
        pyqQuery: rawTarget,
      };
    }
    if (rawLower.includes('rbi') || rawLower.includes('liquidity') || rawLower.includes('repo') || rawLower.includes('monetary') || rawLower.includes('inflation') || rawLower.includes('gdp') || rawLower.includes('fiscal') || rawLower.includes('economy') || rawLower.includes('economic')) {
      return {
        isCurrentAffairs: false,
        mappedPyqSubject: 'Economy',
        staticSubjects: ['Indian Economy', 'Economics'],
        pyqQuery: rawTarget,
      };
    }
    if (rawLower.includes('ramsar') || rawLower.includes('wetland') || rawLower.includes('wildlife') || rawLower.includes('biodiversity') || rawLower.includes('environment') || rawLower.includes('ecology')) {
      return {
        isCurrentAffairs: false,
        mappedPyqSubject: 'Environment',
        staticSubjects: ['Environment', 'Environment & Ecology'],
        pyqQuery: rawTarget,
      };
    }
    if (rawLower.includes('history') || rawLower.includes('ancient') || rawLower.includes('medieval') || rawLower.includes('buddhism') || rawLower.includes('jainism') || rawLower.includes('temple')) {
      return {
        isCurrentAffairs: false,
        mappedPyqSubject: 'History',
        staticSubjects: ['Modern Indian History', 'Ancient and Medieval Indian History', 'History', 'Art and Culture'],
        pyqQuery: rawTarget,
      };
    }
    if (rawLower.includes('geography') || rawLower.includes('river') || rawLower.includes('monsoon') || rawLower.includes('soil')) {
      return {
        isCurrentAffairs: false,
        mappedPyqSubject: 'Geography',
        staticSubjects: ['Geography', 'Geography & Agriculture'],
        pyqQuery: rawTarget,
      };
    }
    if (rawLower.includes('science') || rawLower.includes('tech') || rawLower.includes('space') || rawLower.includes('biotech')) {
      return {
        isCurrentAffairs: false,
        mappedPyqSubject: 'Science',
        staticSubjects: ['Science and Technology', 'Science & Technology'],
        pyqQuery: rawTarget,
      };
    }
    if (rawLower.includes('art') || rawLower.includes('culture')) {
      return {
        isCurrentAffairs: false,
        mappedPyqSubject: 'Art and Culture',
        staticSubjects: ['Art and Culture', 'Ancient and Medieval Indian History'],
        pyqQuery: rawTarget,
      };
    }
    if (rawLower.includes('international') || rawLower === 'ir') {
      return {
        isCurrentAffairs: false,
        mappedPyqSubject: 'International Relations',
        staticSubjects: ['World Affairs (International Relations)'],
        pyqQuery: rawTarget,
      };
    }
    return {
      isCurrentAffairs: false,
      mappedPyqSubject: 'All',
      ilikeSubject: rawTarget,
      pyqQuery: rawTarget,
    };
  }

  return { isCurrentAffairs: false, mappedPyqSubject: 'All' };
}

export interface QuestionsHandlerDeps {
  getSupabase?: () => any;
  queryPyqs?: typeof queryMasterPYQs;
}

export function createQuestionsHandler(deps: QuestionsHandlerDeps = {}) {
  const resolveSupabase = deps.getSupabase || getSupabaseAnon;
  const resolvePyqs = deps.queryPyqs || queryMasterPYQs;

  return async function handler(req: any, res: any) {
  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Ensure it's a GET request
  if (req.method !== 'GET') {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const mode = ((req.query.mode as string) || '').trim().toLowerCase();
    const examTrack = (req.query.examTrack as string || 'upsc').toLowerCase();
    const pillar = (req.query.pillar as string) || '';
    const subject = (req.query.subject as string) || '';
    const pillarUpper = pillar.trim().toUpperCase();
    const isDailyMode = mode === 'daily' || pillarUpper === 'DAILY_CHALLENGE';
    const defaultCount = isDailyMode ? DAILY_CHALLENGE_COUNT : 25;
    const count = Math.min(100, Math.max(1, parseInt((req.query.count as string) || (req.query.limit as string)) || defaultCount));

    // ─── Deterministic Daily Edition (8-Minute Trap Drill) ───
    if (isDailyMode) {
      const editionDate = resolveEditionDate(typeof req.query.date === 'string' ? req.query.date : undefined);
      let caRows: RawCurrentAffairsMcqRow[] = [];
      const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
      const brief = { articleId: text(req.query.articleId), articleUrl: text(req.query.articleUrl), headline: text(req.query.headline) };
      const fromBrief = Boolean(brief.articleId || brief.articleUrl || brief.headline);
      let briefRow: RawCurrentAffairsMcqRow | null = null;
      const articleMap = new Map<string, RawCurrentAffairsArticle>();

      try {
        const supabase = resolveSupabase();
        if (fromBrief) briefRow = await resolveBriefMcq(supabase, brief);
        const { data: todayCa, error: caError } = await supabase
          .from('current_affairs_mcqs')
          .select(DAILY_MCQ_COLUMNS)
          .eq('edition_date', editionDate)
          .order('created_at', { ascending: false })
          .limit(Math.max(count * 3, 24));

        if (caError) {
          console.warn('[questions/daily] current_affairs_mcqs query failed, falling back to PYQs:', caError.message);
        } else if (Array.isArray(todayCa) && todayCa.length > 0) {
          caRows = todayCa as RawCurrentAffairsMcqRow[];
        }

        // Best-effort enrichment from current_affairs for source attribution, summary context, and agency
        const affairUrls = Array.from(
          new Set([briefRow, ...caRows].map((r) => r?.affair_url).filter((u): u is string => typeof u === 'string' && u.trim().length > 0))
        );
        if (affairUrls.length > 0) {
          const { data: articles, error: artErr } = await supabase
            .from('current_affairs')
            .select('url, source, ministry, headline, summary')
            .in('url', affairUrls);
          if (!artErr && Array.isArray(articles)) {
            for (const art of articles as RawCurrentAffairsArticle[]) {
              if (art?.url) articleMap.set(art.url, art);
            }
          }
        }
      } catch (dailyDbErr: any) {
        console.warn('[questions/daily] Supabase unavailable, using verified PYQ pool:', dailyDbErr?.message || dailyDbErr);
      }

      const payload = buildDailyEditionQuestions({
        editionDate,
        count: Math.min(20, count),
        caRows,
        articleMap,
        briefRow: fromBrief ? briefRow : undefined,
      });

      if (payload.questions.length === 0) {
        return res.status(503).json({ error: "No daily challenge questions are currently available." });
      }

      res.setHeader('Cache-Control', 'no-store');
      return res.json(payload);
    }

    const resolution = resolveQuestionsTarget(pillar, subject);

    // ─── Current Affairs MCQ Integration ─────────────────────
    if (resolution.isCurrentAffairs) {
      const { data: caData, error: caError } = await resolveSupabase()
        .from('current_affairs_mcqs')
        .select('id, headline, question, options, explanation, subject, edition_date, created_at')
        .order('created_at', { ascending: false })
        .limit(Math.max(count, 10));

      if (caError) {
        console.error("Error fetching current affairs mcqs:", caError);
        return res.status(500).json({ error: caError.message });
      }

      const formattedQuestions = (caData || []).map((row: any) => {
        const matrix: Record<string, string> = {};
        if (Array.isArray(row.options)) {
          const keys = ['A', 'B', 'C', 'D'];
          row.options.forEach((opt: string, idx: number) => {
            if (keys[idx]) matrix[keys[idx]] = opt;
          });
        } else if (row.options && typeof row.options === 'object') {
          Object.assign(matrix, row.options);
        }

        return {
          id: `ca_${row.id}`,
          exam_origin_tag: row.headline ? `Daily Intelligence (${row.edition_date || 'Today'})` : `Daily Current Affairs (${row.edition_date || 'Today'})`,
          subject_category: row.subject || 'Current Affairs',
          difficulty_level: 'intermediate',
          question_text: row.question,
          options_matrix: matrix,
          conceptual_explanation: '',
          is_generated: true,
          created_at: row.created_at
        };
      });

      return res.json({ questions: formattedQuestions.slice(0, count) });
    }

    let query = resolveSupabase().from('static_questions').select('id, exam_origin_tag, subject_category, difficulty_level, question_text, options_matrix, ai_insights, conceptual_explanation, is_generated, created_at');

    // Exam track segregation: UPSC and SSC CGL must never mix unless explicitly requested
    if (examTrack === 'ssc' || pillarUpper === 'SSC_CGL') {
      query = query.ilike('exam_origin_tag', 'SSC%');
    } else if (examTrack === 'upsc') {
      query = query.not('exam_origin_tag', 'ilike', 'SSC%');
    }

    const mappedPyqSubject = resolution.mappedPyqSubject;

    if (resolution.staticSubjects && resolution.staticSubjects.length > 0) {
      query = query.in('subject_category', resolution.staticSubjects);
    } else if (resolution.orFilter) {
      query = query.or(resolution.orFilter);
    } else if (resolution.ilikeSubject) {
      query = query.ilike('subject_category', `%${resolution.ilikeSubject}%`);
    }

    let { data, error } = await query.limit(100);
    let finalQuestions: any[] = data || [];

    // If static questions don't meet the target count or if a specific topic was targeted,
    // supplement with verified questions from the 25-year PYQ corpus (master_7841_pyqs.json)
    if (finalQuestions.length < count) {
      try {
        const pyqRes = resolvePyqs({
          forTests: true,
          q: resolution.pyqQuery,
          subject: mappedPyqSubject !== 'All' ? mappedPyqSubject : undefined,
          limit: Math.max(count * 2, 20),
        });

        if (pyqRes && pyqRes.data && pyqRes.data.length > 0) {
          const verifiedPyqs = pyqRes.data
            .filter((p) => {
              if (!Array.isArray(p.options) || p.options.length < 4) return false;
              // Exclude broken placeholder options e.g. "(a) Option A"
              return !p.options.some((opt) => /^\([a-d]\)\s*Option\s+[A-D]$/i.test(opt.trim()));
            })
            .map((p) => {
              const matrix: Record<string, string> = {};
              const keys = ['A', 'B', 'C', 'D'];
              p.options.forEach((opt, idx) => {
                if (keys[idx]) matrix[keys[idx]] = opt;
              });
              return {
                id: `pyq_${p.id}`,
                exam_origin_tag: `UPSC CSE ${p.year} Prelims`,
                subject_category: p.subject || 'General Studies',
                difficulty_level: 'intermediate',
                question_text: p.stem,
                options_matrix: matrix,
                ai_insights: p.trapAnalysis,
                conceptual_explanation: p.trapAnalysis,
                is_generated: false,
              };
            });

          finalQuestions = [...finalQuestions, ...verifiedPyqs];
        }
      } catch (pyqErr) {
        console.warn('PYQ supplement query error:', pyqErr);
      }
    }

    // Fallback if specific pillar / subject query yielded too few
    if (!finalQuestions || finalQuestions.length === 0) {
      let fallbackQuery = resolveSupabase().from('static_questions').select('id, exam_origin_tag, subject_category, difficulty_level, question_text, options_matrix, ai_insights, conceptual_explanation, is_generated, created_at');
      if (examTrack === 'ssc') {
        fallbackQuery = fallbackQuery.ilike('exam_origin_tag', 'SSC%');
      } else {
        fallbackQuery = fallbackQuery.not('exam_origin_tag', 'ilike', 'SSC%');
      }
      const fallbackRes = await fallbackQuery.limit(count);
      finalQuestions = fallbackRes.data || [];
    }

    if (error && (!finalQuestions || finalQuestions.length === 0)) {
      console.error("Error fetching static questions:", error);
      return res.status(500).json({ error: error.message });
    }

    // Shuffle and slice to the requested count
    const shuffled = [...finalQuestions].sort(() => 0.5 - Math.random());
    return res.json({ questions: shuffled.slice(0, count) });
  } catch (err: any) {
    console.error("Questions fetch exception:", err);
    return res.status(500).json({ error: err.message || "An unexpected error occurred while loading questions." });
  }
  };
}

export default createQuestionsHandler();