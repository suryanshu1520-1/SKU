/**
 * server-lib/analytics/examiner_psyche.ts
 *
 * The Examiner Psyche & Deep Analytical Engine for UPSC Civil Services Examination.
 * Reverse-engineers 25 years (2001–2025) of empirical Prelims and Mains testing data:
 *
 * 1. Pareto Distribution & Drought Detection (80/20 mark yields & dormant topic alerts)
 * 2. Qualifier Trap Correlation (Extreme vs Contingent qualifiers probability mapping)
 * 3. Format Shift Tracking (2011 CSAT, 2013 4-GS restructuring, 2023 pair-matching surge)
 * 4. GS-4 & Essay Dialectical Axes Extraction (Moral & philosophical core axes)
 * 5. Directive Verb Cognitive Scoring Matrix (Rubrics for Critically Analyze, Elucidate, Evaluate, etc.)
 */
import { createClient } from "@supabase/supabase-js";
import { loadCorpus } from "./pyq_explorer.js";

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

let _supabase: ReturnType<typeof createClient> | null = null;
export function getSupabase() {
  if (!_supabase) {
    const rawSupabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    if (!rawSupabaseUrl) {
      throw new Error("CRITICAL_ENVIRONMENT_FAULT: Supabase URL missing.");
    }

    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

    let selectedKey = serviceKey;
    if (!selectedKey) {
      if (anonKey) {
        console.warn("[examiner_psyche] SUPABASE_SERVICE_ROLE_KEY missing, degrading to SUPABASE_ANON_KEY");
        selectedKey = anonKey;
      } else {
        throw new Error("CRITICAL_ENVIRONMENT_FAULT: Supabase key missing (neither service_role nor anon key found).");
      }
    }

    _supabase = createClient(cleanEnvValue(rawSupabaseUrl), cleanEnvValue(selectedKey), {
      auth: { persistSession: false },
    });
  }
  return _supabase;
}

export interface ParetoDroughtReport {
  totalNodesEvaluated: number;
  paretoCoreNodes: {
    nodeId: string;
    gloss: string;
    paper: string;
    totalPrelims: number;
    totalMains: number;
    totalMarks: number;
    cumulativeWeightPct: number;
  }[];
  droughtNodes: {
    nodeId: string;
    gloss: string;
    paper: string;
    lastTestedYear: number | null;
    yearsDormant: number;
    droughtProbabilityScore: number;
  }[];
  summary: {
    core80PctNodeCount: number;
    droughtNodeCount: number;
    highestYieldPaper: string;
  };
}

export interface QualifierCorrelationReport {
  extremeQualifiers: {
    token: string;
    sampleSize: number;
    falseStatementPct: number | null; // Historical likelihood of being false
    trueStatementPct: number | null;
    examinerTrapIndex: "EXTREME_TRAP" | "HIGH_RISK" | "MODERATE" | "INSUFFICIENT_SAMPLE";
  }[];
  contingentQualifiers: {
    token: string;
    sampleSize: number;
    trueStatementPct: number | null; // Historical likelihood of being true
    falseStatementPct: number | null;
    reliabilityScore: "VERY_HIGH" | "HIGH" | "NEUTRAL" | "INSUFFICIENT_SAMPLE";
  }[];
  overallHeuristics: {
    extremeFalseProbability: number | null;
    contingentTrueProbability: number | null;
    totalItemsEvaluated: number;
    totalDecodedStatements: number;
    pairMatchingImpactOnElimination: string;
  };
}

export interface FormatShiftMetric {
  era: string;
  yearSpan: string;
  sampleSize: number;
  avgWordsPerStem: number | null;
  structuralPivot: string;
  prelimsFormatDistribution: {
    singleChoicePct: number;
    multiStatementPct: number;
    pairMatchingPct: number;
    assertionReasonPct: number;
  };
  mainsFormatDistribution: {
    sampleSize: number;
    marksPerQuestion: string;
    averageWordLimits: string;
    caseStudyWeightPct: number | null;
  };
  pedagogicalTakeaway: string;
}

export interface DialecticalAxis {
  axisId: string;
  title: string;
  thesis: string;
  antithesis: string;
  synthesisFramework: string;
  recurrentPapers: ("GS-1" | "GS-2" | "GS-3" | "GS-4" | "ESSAY")[];
  historicalPromptAnchors: string[];
  sourceType: "editorial_rubric";
  isEmpirical: false;
}

export interface DirectiveVerbRubric {
  directive: string;
  coreIntent: string;
  cognitiveDepth: "Level 1 (Factual)" | "Level 2 (Analytical)" | "Level 3 (Dialectical & Evaluative)";
  expectedDimensions: string[];
  markAllocationBlueprint: {
    component: string;
    weightPct: number;
  }[];
  examinerPenaltyPitfall: string;
  sourceType: "editorial_rubric";
  isEmpirical: false;
}

export interface IntegrityCoverageAudit {
  totalRows: number;
  nodeIdCoveragePct: number;
  primaryOperatorCoveragePct: number;
  statutoryAnchorCoveragePct: number;
  statementDissectionCoveragePct: number;
  qualifiersCoveragePct: number;
  counts: {
    nodeId: number;
    primaryOperator: number;
    statutoryAnchor: number;
    statementDissection: number;
    qualifiers: number;
  };
  summary: string;
}

/**
 * One extraction batch (the `pyq_2019_gs2_q*` CSAT rows — see
 * PARKED_FILES.md) never cleanly extracted: option cells got
 * cross-contaminated between unrelated questions during OCR. The cheapest
 * reliable signature is literal "Option A/B/C/D" placeholder text left over
 * from the failed pass. Used to keep corrupted rows out of anything shown
 * to a student as a real linked PYQ.
 */
export function isCleanPrelimsRow(row: { stem?: string | null; options?: any }): boolean {
  if (!row.stem || row.stem.trim().length < 15) return false;
  const values = row.options ? Object.values(row.options) : [];
  return !values.some((v) => typeof v === "string" && /^option\s*[a-d]\s*$/i.test(v.trim()));
}

// ---------------------------------------------------------------------------
// 1. Pareto Distribution & Drought Detection Engine
// ---------------------------------------------------------------------------
export async function getParetoAndDroughtAnalysis(): Promise<ParetoDroughtReport> {
  try {
    const { data: analytics, error } = await getSupabase()
      .from("pyq_node_analytics")
      .select("*, syllabus_nodes(paper, gloss)")
      .order("total_prelims_count", { ascending: false });

    if (error || !analytics) {
      console.error("Failed to query node analytics:", error);
      return {
        totalNodesEvaluated: 0,
        paretoCoreNodes: [],
        droughtNodes: [],
        summary: { core80PctNodeCount: 0, droughtNodeCount: 0, highestYieldPaper: "GS2" }
      };
    }

    // Calculate total marks / question weightage across all nodes
    const analyticsList = analytics as any[];
    const totalSystemQuestions = analyticsList.reduce((acc, row) => acc + (row.total_prelims_count || 0) + (row.total_mains_count || 0), 0);
    
    let runningSum = 0;
    const paretoCoreNodes = [];
    const droughtNodes = [];

    const paperTotals: Record<string, number> = {};
    for (const row of analyticsList) {
      const totalQ = (row.total_prelims_count || 0) + (row.total_mains_count || 0);
      const paperKey = row.syllabus_nodes?.paper || "UNKNOWN";
      paperTotals[paperKey] = (paperTotals[paperKey] || 0) + totalQ;
      runningSum += totalQ;
      const cumPct = totalSystemQuestions > 0 ? (runningSum / totalSystemQuestions) * 100 : 0;

      if (totalQ > 0 && (cumPct <= 85 || paretoCoreNodes.length < 25)) {
        paretoCoreNodes.push({
          nodeId: row.node_id,
          gloss: row.syllabus_nodes?.gloss || row.node_id,
          paper: paperKey,
          totalPrelims: row.total_prelims_count || 0,
          totalMains: row.total_mains_count || 0,
          totalMarks: row.total_marks_allocated || 0,
          cumulativeWeightPct: parseFloat(cumPct.toFixed(1)),
        });
      }

      const lastYear: number | null = typeof row.last_tested_year === "number" ? row.last_tested_year : null;
      const yearsDormant = lastYear !== null ? Math.max(0, 2025 - lastYear) : 0;

      if (lastYear !== null && (row.is_drought_topic || yearsDormant >= 6)) {
        const probabilityScore = Math.min(100, Math.round(50 + yearsDormant * 6.5));
        droughtNodes.push({
          nodeId: row.node_id,
          gloss: row.syllabus_nodes?.gloss || row.node_id,
          paper: paperKey,
          lastTestedYear: lastYear,
          yearsDormant,
          droughtProbabilityScore: probabilityScore,
        });
      }
    }

    const sortedPapers = Object.entries(paperTotals).sort((a, b) => b[1] - a[1]);
    const highestYieldPaper = sortedPapers[0]?.[0] || "Unavailable";

    return {
      totalNodesEvaluated: analyticsList.length,
      paretoCoreNodes: paretoCoreNodes.slice(0, 30),
      droughtNodes: droughtNodes.sort((a, b) => b.yearsDormant - a.yearsDormant).slice(0, 20),
      summary: {
        core80PctNodeCount: paretoCoreNodes.length,
        droughtNodeCount: droughtNodes.length,
        highestYieldPaper,
      }
    };
  } catch (err) {
    console.warn("[examiner_psyche] getParetoAndDroughtAnalysis caught error, returning baseline:", err);
    return {
      totalNodesEvaluated: 0,
      paretoCoreNodes: [],
      droughtNodes: [],
      summary: { core80PctNodeCount: 0, droughtNodeCount: 0, highestYieldPaper: "GS2" }
    };
  }
}

// ---------------------------------------------------------------------------
// 2. Qualifier Trap Correlation Engine (Empirical Statement-Level Decoding)
// ---------------------------------------------------------------------------

function decodeOptionTruth(options: string[], correctKey: string): Record<number, boolean> | null {
  if (!options || options.length !== 4 || !correctKey) return null;
  const k = correctKey.toLowerCase().trim();
  const optMap: Record<string, string> = {
    a: options[0].toLowerCase().trim(),
    b: options[1].toLowerCase().trim(),
    c: options[2].toLowerCase().trim(),
    d: options[3].toLowerCase().trim(),
  };

  // 2-statement patterns: "1 only", "2 only", "both 1 and 2", "neither 1 nor 2"
  const is1Only = (s: string) => /^(?:\(?[a-d]\)?\s*)?1\s+only\.?$/i.test(s);
  const is2Only = (s: string) => /^(?:\(?[a-d]\)?\s*)?2\s+only\.?$/i.test(s);
  const isBoth12 = (s: string) => /^(?:\(?[a-d]\)?\s*)?both\s+1\s+and\s+2\.?$/i.test(s);
  const isNeither12 = (s: string) => /^(?:\(?[a-d]\)?\s*)?neither\s+1\s+nor\s+2\.?$/i.test(s);

  let k1 = '', k2 = '', kB = '', kN = '';
  for (const [letter, text] of Object.entries(optMap)) {
    if (is1Only(text)) k1 = letter;
    else if (is2Only(text)) k2 = letter;
    else if (isBoth12(text)) kB = letter;
    else if (isNeither12(text)) kN = letter;
  }

  if (k1 && k2 && kB && kN) {
    if (k === k1) return { 1: true, 2: false };
    if (k === k2) return { 1: false, 2: true };
    if (k === kB) return { 1: true, 2: true };
    if (k === kN) return { 1: false, 2: false };
  }

  // 3-statement patterns
  const is12Only = (s: string) => /^(?:\(?[a-d]\)?\s*)?1\s+and\s+2\s+only\.?$/i.test(s);
  const is23Only = (s: string) => /^(?:\(?[a-d]\)?\s*)?2\s+and\s+3\s+only\.?$/i.test(s);
  const is13Only = (s: string) => /^(?:\(?[a-d]\)?\s*)?1\s+and\s+3\s+only\.?$/i.test(s);
  const is123 = (s: string) => /^(?:\(?[a-d]\)?\s*)?(?:1,\s*2\s*and\s*3|1\s*and\s*2\s*and\s*3|all\s+of\s+the\s+above)\.?$/i.test(s);

  let k12 = '', k23 = '', k13 = '', kAll = '';
  for (const [letter, text] of Object.entries(optMap)) {
    if (is12Only(text)) k12 = letter;
    else if (is23Only(text)) k23 = letter;
    else if (is13Only(text)) k13 = letter;
    else if (is123(text)) kAll = letter;
  }

  if (k12 && k23 && k13 && kAll) {
    if (k === k12) return { 1: true, 2: true, 3: false };
    if (k === k23) return { 1: false, 2: true, 3: true };
    if (k === k13) return { 1: true, 2: false, 3: true };
    if (k === kAll) return { 1: true, 2: true, 3: true };
  }

  return null;
}

function parseStatementsFromStem(stem: string): Record<number, string> {
  const result: Record<number, string> = {};
  const m = stem.match(/(?:^|\n|\s)1[\.\)]\s+([\s\S]*?)(?:(?:^|\n|\s)2[\.\)]\s+([\s\S]*?))(?:(?:^|\n|\s)3[\.\)]\s+([\s\S]*?))?(?:which of the|select the|code|\Z)/i);
  if (m) {
    if (m[1]) result[1] = m[1].trim().toLowerCase();
    if (m[2]) result[2] = m[2].trim().toLowerCase();
    if (m[3]) result[3] = m[3].trim().toLowerCase();
  }
  return result;
}

export async function getQualifierTrapCorrelation(): Promise<QualifierCorrelationReport> {
  type QualifierRowInput = { stem: string; options: string[]; correctKey: string };
  let items: QualifierRowInput[] = [];

  try {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("pyq_prelims")
      .select("stem, options, official_key")
      .limit(4000);

    if (!error && Array.isArray(data) && data.length > 0) {
      items = (data as any[]).map((row) => {
        const opts = Array.isArray(row.options)
          ? row.options.map(String)
          : row.options && typeof row.options === "object"
            ? ["a", "b", "c", "d"].map((k) => String(row.options[k] ?? row.options[k.toUpperCase()] ?? ""))
            : [];
        return {
          stem: String(row.stem || ""),
          options: opts,
          correctKey: String(row.official_key || ""),
        };
      });
    }
  } catch (err) {
    console.warn("[examiner_psyche] getQualifierTrapCorrelation DB fetch failed, falling back to local verified corpus:", err);
  }

  if (items.length === 0) {
    const corpus = loadCorpus();
    items = corpus.map((q) => ({
      stem: q.stem || "",
      options: q.options || [],
      correctKey: q.correctKey || "",
    }));
  }

  const extremeTokens = ['only', 'all', 'never', 'none', 'always', 'solely', 'drastically'];
  const contingentTokens = ['can be', 'may', 'some', 'generally', 'often', 'largely'];

  const stmtStats: Record<string, { total: number; trueCount: number; falseCount: number }> = {};
  for (const t of [...extremeTokens, ...contingentTokens]) {
    stmtStats[t] = { total: 0, trueCount: 0, falseCount: 0 };
  }

  let totalDecodedStatements = 0;
  let optionOnlyOccurrences = 0;

  for (const q of items) {
    const optText = (q.options || []).join(' ').toLowerCase();
    if (/\bonly\b/.test(optText)) optionOnlyOccurrences++;

    const truthMap = decodeOptionTruth(q.options, q.correctKey);
    if (!truthMap) continue;

    const stmts = parseStatementsFromStem(q.stem || '');
    if (Object.keys(stmts).length === 0) continue;

    for (const [numStr, isTrue] of Object.entries(truthMap)) {
      const num = parseInt(numStr, 10);
      const text = stmts[num];
      if (!text) continue;
      totalDecodedStatements++;

      for (const token of Object.keys(stmtStats)) {
        if (new RegExp(`\\b${token}\\b`, 'i').test(text)) {
          stmtStats[token].total++;
          if (isTrue) stmtStats[token].trueCount++;
          else stmtStats[token].falseCount++;
        }
      }
    }
  }

  // Calculate empirical extreme stats strictly from sampled statements (null when sampleSize === 0)
  let totalExtremeCount = 0;
  let totalExtremeFalse = 0;
  const extremeStats = extremeTokens.map((token) => {
    const s = stmtStats[token];
    totalExtremeCount += s.total;
    totalExtremeFalse += s.falseCount;
    const falsePct = s.total > 0 ? parseFloat(((s.falseCount / s.total) * 100).toFixed(1)) : null;
    const truePct = s.total > 0 ? parseFloat(((s.trueCount / s.total) * 100).toFixed(1)) : null;
    const trapIndex: "EXTREME_TRAP" | "HIGH_RISK" | "MODERATE" | "INSUFFICIENT_SAMPLE" =
      falsePct === null ? "INSUFFICIENT_SAMPLE" : falsePct >= 80 ? "EXTREME_TRAP" : falsePct >= 60 ? "HIGH_RISK" : "MODERATE";

    return {
      token,
      sampleSize: s.total,
      falseStatementPct: falsePct,
      trueStatementPct: truePct,
      examinerTrapIndex: trapIndex,
    };
  });

  // Calculate empirical contingent stats strictly from sampled statements (null when sampleSize === 0)
  let totalContingentCount = 0;
  let totalContingentTrue = 0;
  const contingentStats = contingentTokens.map((token) => {
    const s = stmtStats[token];
    totalContingentCount += s.total;
    totalContingentTrue += s.trueCount;
    const truePct = s.total > 0 ? parseFloat(((s.trueCount / s.total) * 100).toFixed(1)) : null;
    const falsePct = s.total > 0 ? parseFloat(((s.falseCount / s.total) * 100).toFixed(1)) : null;
    const score: "VERY_HIGH" | "HIGH" | "NEUTRAL" | "INSUFFICIENT_SAMPLE" =
      truePct === null ? "INSUFFICIENT_SAMPLE" : truePct >= 80 ? "VERY_HIGH" : truePct >= 65 ? "HIGH" : "NEUTRAL";

    return {
      token,
      sampleSize: s.total,
      trueStatementPct: truePct,
      falseStatementPct: falsePct,
      reliabilityScore: score,
    };
  });

  const overallExtremeFalse =
    totalExtremeCount > 0 ? parseFloat(((totalExtremeFalse / totalExtremeCount) * 100).toFixed(1)) : null;
  const overallContingentTrue =
    totalContingentCount > 0 ? parseFloat(((totalContingentTrue / totalContingentCount) * 100).toFixed(1)) : null;

  const optionOnlyShare = items.length > 0 ? ((optionOnlyOccurrences / items.length) * 100).toFixed(1) : "0.0";

  return {
    extremeQualifiers: extremeStats,
    contingentQualifiers: contingentStats,
    overallHeuristics: {
      extremeFalseProbability: overallExtremeFalse,
      contingentTrueProbability: overallContingentTrue,
      totalItemsEvaluated: items.length,
      totalDecodedStatements,
      pairMatchingImpactOnElimination:
        totalDecodedStatements > 0
          ? `Empirical Truth Audit (${items.length} verified items, ${totalDecodedStatements} decoded statements): 'only' appears in ${optionOnlyShare}% of option blocks as selection syntax ('1 only', 'Only one pair'), not factual modifiers. Inside decoded statement premises, extreme absolutes exhibit a ${overallExtremeFalse ?? "N/A"}% empirical falsehood rate (n=${totalExtremeCount}), while contingent modals exhibit a ${overallContingentTrue ?? "N/A"}% empirical truth rate (n=${totalContingentCount}).`
          : `Insufficient decoded multi-statement samples (${items.length} items scanned, 0 decoded statements).`,
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Format Shift Tracking Engine (Live DB Aggregates by Exam Era)
// ---------------------------------------------------------------------------
const ERA_DEFINITIONS = [
  {
    key: "2001–2010",
    minYear: 2001,
    maxYear: 2010,
    era: "Legacy Factual Era",
    structuralPivot: "Single-choice factual recall with Optional Subject in Prelims",
    pedagogicalTakeaway: "Historical baseline emphasizing direct recall and concise stems.",
  },
  {
    key: "2011–2012",
    minYear: 2011,
    maxYear: 2012,
    era: "Analytical Transformation Era",
    structuralPivot: "Introduction of CSAT Paper 2; elimination of optional in Prelims",
    pedagogicalTakeaway: "Transition from pure memorization to cross-disciplinary deduction.",
  },
  {
    key: "2013–2022",
    minYear: 2013,
    maxYear: 2022,
    era: "Four-GS-Paper Standard Era",
    structuralPivot: "Restructuring into 4 GS Papers (250 marks each) + GS-4 Ethics & Case Studies",
    pedagogicalTakeaway: "Multi-statement synthesis where evaluating interdependent statements became central.",
  },
  {
    key: "2023–2025",
    minYear: 2023,
    maxYear: 2025,
    era: "Elimination-Proof Pair Matching Era",
    structuralPivot: "Rise of 'Only one pair / Only two pairs' options and conceptual assertion-reasoning",
    pedagogicalTakeaway: "Neutralizes shortcut option elimination; demands deterministic verification of each statement.",
  },
] as const;

export async function getFormatShiftTracking(): Promise<FormatShiftMetric[]> {
  try {
    const sb = getSupabase();
    const [prelimsRes, mainsRes] = await Promise.all([
      sb.from("pyq_prelims").select("year, question_type, stem").limit(4000),
      sb.from("pyq_mains").select("year, marks, word_limit, paper").limit(1000),
    ]);

    const prelims = (prelimsRes.data || []) as Array<{ year: number; question_type: string; stem: string }>;
    const mains = (mainsRes.data || []) as Array<{ year: number; marks: number | null; word_limit: number | null; paper: string | null }>;

    return ERA_DEFINITIONS.map((def) => {
      const eraPrelims = prelims.filter((r) => r.year >= def.minYear && r.year <= def.maxYear);
      const eraMains = mains.filter((r) => r.year >= def.minYear && r.year <= def.maxYear);
      const total = eraPrelims.length;

      const countType = (t: string) => eraPrelims.filter((r) => r.question_type === t).length;
      const pct = (n: number) => (total > 0 ? parseFloat(((n / total) * 100).toFixed(1)) : 0);

      const wordCounts = eraPrelims
        .map((r) => (r.stem || "").trim().split(/\s+/).filter(Boolean).length)
        .filter((w) => w > 0);
      const avgWordsPerStem =
        wordCounts.length > 0
          ? parseFloat((wordCounts.reduce((a, b) => a + b, 0) / wordCounts.length).toFixed(1))
          : null;

      const marksList = eraMains.map((m) => m.marks).filter((v): v is number => typeof v === "number" && v > 0);
      const wordsList = eraMains.map((m) => m.word_limit).filter((v): v is number => typeof v === "number" && v > 0);
      const gs4MainsCount = eraMains.filter((m) => m.paper === "GS-4").length;

      const marksPerQuestion =
        marksList.length > 0
          ? Math.min(...marksList) === Math.max(...marksList)
            ? `${Math.min(...marksList)} Marks`
            : `${Math.min(...marksList)} to ${Math.max(...marksList)} Marks`
          : "No Mains rows in DB for this era";

      const averageWordLimits =
        wordsList.length > 0
          ? Math.min(...wordsList) === Math.max(...wordsList)
            ? `${Math.min(...wordsList)} Words`
            : `${Math.min(...wordsList)} to ${Math.max(...wordsList)} Words`
          : "No word-limit records in DB";

      return {
        era: def.era,
        yearSpan: def.key,
        sampleSize: total,
        avgWordsPerStem,
        structuralPivot: def.structuralPivot,
        prelimsFormatDistribution: {
          singleChoicePct: pct(countType("single_choice")),
          multiStatementPct: pct(countType("multi_statement")),
          pairMatchingPct: pct(countType("pair_matching")),
          assertionReasonPct: pct(countType("assertion_reason")),
        },
        mainsFormatDistribution: {
          sampleSize: eraMains.length,
          marksPerQuestion,
          averageWordLimits,
          caseStudyWeightPct: eraMains.length > 0 ? parseFloat(((gs4MainsCount / eraMains.length) * 100).toFixed(1)) : null,
        },
        pedagogicalTakeaway: def.pedagogicalTakeaway,
      };
    });
  } catch (err) {
    console.warn("[examiner_psyche] getFormatShiftTracking failed:", err);
    return [];
  }
}

// ---------------------------------------------------------------------------
// 4. GS-4 & Essay Dialectical Axes Extraction
// ---------------------------------------------------------------------------
export async function getGs4AndEssayDialecticalAxes(): Promise<DialecticalAxis[]> {
  return [
    {
      axisId: "AXIS_DEONTOLOGY_UTILITARIAN",
      title: "Deontology vs Utilitarianism (Duty vs Consequential Welfare)",
      thesis: "Kantian Categorical Imperative: Public servants must uphold statutory duty and constitutional morality unconditionally, treating human dignity as an end, never merely as a means.",
      antithesis: "Benthamite Utilitarianism: Administrative policies must maximize the greatest good for the greatest number, occasionally accepting minor procedural friction for widespread public welfare.",
      synthesisFramework: "Harmonize procedural rectitude with substantive equity: Follow statutory due process while utilizing administrative discretion to protect vulnerable minority rights.",
      recurrentPapers: ["GS-4", "ESSAY"],
      historicalPromptAnchors: [
        "In law, a man is guilty when he violates rights of others; in ethics, when he thinks of doing so (2024)",
        "An unexamined life is not worth living (2019)",
        "Maxims of ethics in public administration vs expediency (2021)"
      ],
      sourceType: "editorial_rubric",
      isEmpirical: false
    },
    {
      axisId: "AXIS_LIBERTY_PUBLIC_ORDER",
      title: "Individual Liberty vs Public Order & State Security",
      thesis: "Civil Libertarianism: Article 21 and fundamental freedoms are absolute birthrights essential for human autonomy, dissent, and free speech.",
      antithesis: "State Preservationism: National security, public tranquillity, and prevention of cyber/physical terrorism justify reasonable restrictions and preventive surveillance.",
      synthesisFramework: "Proportionality Doctrine (Puttaswamy 4-fold test): Legitimate state goal + Statutory backing + Necessity + Proportionality without chilling effect.",
      recurrentPapers: ["GS-2", "GS-4", "ESSAY"],
      historicalPromptAnchors: [
        "Digital Personal Data Protection Act: balancing privacy and national security (2023)",
        "Freedom of speech vs hate speech and public order (2020)",
        "Civil liberties during emergencies (2018)"
      ],
      sourceType: "editorial_rubric",
      isEmpirical: false
    },
    {
      axisId: "AXIS_EFFICIENCY_INCLUSIVITY",
      title: "Technocratic Efficiency vs Democratic Inclusivity",
      thesis: "Digital Public Infrastructure (DPI) and automated algorithmic governance eliminate bureaucratic leakage, corruption, and fiscal delays.",
      antithesis: "Digital divide, algorithmic exclusion, biometric mismatches, and lack of grievance redress disproportionately disenfranchise the poorest citizens.",
      synthesisFramework: "Citizen-Centric Human-in-the-Loop Governance: Seamless digital rails backed by statutory physical fallback channels and localized social audits.",
      recurrentPapers: ["GS-2", "GS-3", "ESSAY"],
      historicalPromptAnchors: [
        "E-governance as a tool for transparency vs exclusion of elderly/rural poor (2022)",
        "Artificial Intelligence in governance: ethical dilemmas (2024)",
        "Direct Benefit Transfer (DBT) vs last-mile beneficiary exclusion (2021)"
      ],
      sourceType: "editorial_rubric",
      isEmpirical: false
    },
    {
      axisId: "AXIS_MEANS_ENDS",
      title: "Purity of Means vs Expediency of Ends",
      thesis: "Gandhian Philosophy: The means are as important as the ends. Unjust, violent, or unconstitutional means inevitably corrupt the noble ends achieved.",
      antithesis: "Machiavellian Realpolitik: In high-stakes national governance, crisis stabilization, and external defence, achieving the strategic survival end justifies pragmatic compromise.",
      synthesisFramework: "Constitutional Morality: Long-term democratic stability is sustainable only when state institutions maintain the integrity of democratic processes.",
      recurrentPapers: ["GS-4", "ESSAY"],
      historicalPromptAnchors: [
        "Ships do not sink because of water around them; ships sink because of water that gets into them (2024)",
        "Means and ends relationship in governance (2017)",
        "Corruption as an institutional cancer (2015)"
      ],
      sourceType: "editorial_rubric",
      isEmpirical: false
    }
  ];
}

// ---------------------------------------------------------------------------
// 5. Directive Verb Cognitive Scoring Matrix (Qualitative Editorial Rubric)
// ---------------------------------------------------------------------------
export async function getDirectiveVerbScoringMatrix(): Promise<DirectiveVerbRubric[]> {
  return [
    {
      directive: "Critically Analyze",
      coreIntent: "Deconstruct the premise into components, analyze thesis vs antithesis, evaluate evidence, identify structural bottlenecks, and formulate a forward-looking policy remedy.",
      cognitiveDepth: "Level 3 (Dialectical & Evaluative)",
      expectedDimensions: [
        "Core constitutional / statutory anchor (15% marks)",
        "Arguments in favor / Strengths (30% marks)",
        "Critical vulnerabilities / Bottlenecks / Counter-arguments (35% marks)",
        "Committee recommendations & Pragmatic Way Forward (20% marks)"
      ],
      markAllocationBlueprint: [
        { component: "Introduction & Contextual Definition", weightPct: 15 },
        { component: "Multi-dimensional Supportive Analysis", weightPct: 30 },
        { component: "Critical Appraisal & Inherent Limitations", weightPct: 35 },
        { component: "Way Forward & Balanced Synthesis", weightPct: 20 }
      ],
      examinerPenaltyPitfall: "Providing a one-sided descriptive summary without highlighting counter-perspectives, institutional flaws, or data-backed solutions.",
      sourceType: "editorial_rubric",
      isEmpirical: false
    },
    {
      directive: "Elucidate / Explain",
      coreIntent: "Make a complex concept, doctrine, or policy clear and transparent by providing underlying logic, statutory architecture, and illustrative real-world examples.",
      cognitiveDepth: "Level 2 (Analytical)",
      expectedDimensions: [
        "Precise conceptual definition and origin context (20% marks)",
        "Step-by-step institutional mechanism breakdown (50% marks)",
        "Concrete empirical examples / Case studies (30% marks)"
      ],
      markAllocationBlueprint: [
        { component: "Core Conceptual Definition", weightPct: 20 },
        { component: "Systemic Mechanics & Key Provisions", weightPct: 50 },
        { component: "Illustrative Cases & Impact Evidence", weightPct: 30 }
      ],
      examinerPenaltyPitfall: "Getting bogged down in criticism instead of providing a crystal-clear explanatory breakdown of how the subject actually works.",
      sourceType: "editorial_rubric",
      isEmpirical: false
    },
    {
      directive: "Evaluate / Assess",
      coreIntent: "Measure the performance, efficacy, and outcomes of a policy, scheme, or constitutional mechanism against its stated objectives and constitutional mandates.",
      cognitiveDepth: "Level 3 (Dialectical & Evaluative)",
      expectedDimensions: [
        "Original mandate and institutional targets (15% marks)",
        "Achievements and positive milestones (35% marks)",
        "Shortfalls, implementation gaps, and missed targets (35% marks)",
        "Reforms required for target realization (15% marks)"
      ],
      markAllocationBlueprint: [
        { component: "Mandate & Target Baseline", weightPct: 15 },
        { component: "Measurable Successes & Milestones", weightPct: 35 },
        { component: "Implementation Deficits & Systemic Gaps", weightPct: 35 },
        { component: "Strategic Corrective Roadmaps", weightPct: 15 }
      ],
      examinerPenaltyPitfall: "Failing to evaluate outcomes with empirical data points, metrics, or official audit reports (CAG, NITI Aayog).",
      sourceType: "editorial_rubric",
      isEmpirical: false
    },
    {
      directive: "Discuss",
      coreIntent: "Provide a comprehensive, 360-degree overview covering historical background, contemporary relevance, multi-stakeholder perspectives, and future outlook.",
      cognitiveDepth: "Level 2 (Analytical)",
      expectedDimensions: [
        "Historical & contextual grounding (15% marks)",
        "Multi-dimensional stakeholder impact (Political, Economic, Social, Environmental) (60% marks)",
        "Holistic conclusion aligning with constitutional values (25% marks)"
      ],
      markAllocationBlueprint: [
        { component: "Contextual Grounding", weightPct: 15 },
        { component: "360-degree Multi-stakeholder Dimensions", weightPct: 60 },
        { component: "Holistic Conclusion", weightPct: 25 }
      ],
      examinerPenaltyPitfall: "Narrowly restricting the answer to only one dimension (e.g. only economic) instead of exploring political, social, and administrative angles.",
      sourceType: "editorial_rubric",
      isEmpirical: false
    }
  ];
}

// ---------------------------------------------------------------------------
// 6. Live Question Bank Trends & Exam Track Pattern Analysis
// ---------------------------------------------------------------------------
export interface SyllabusNodeMeta {
  id?: string | null;
  paper?: string | null;
  parent?: string | null;
  path?: string[] | null;
  gloss?: string | null;
}

const SUBJECT_BUCKETS: Record<string, { pillar: string; focus: string }> = {
  "Indian Polity & Constitutional Governance": { pillar: "GS2", focus: "Fundamental Rights, Writ jurisdiction, Parliamentary privileges & Federal dynamics" },
  "CSAT Paper-2 & General Mental Ability": { pillar: "CSAT", focus: "Reading comprehension critical assumptions, syllogisms, permutations & number systems" },
  "Physical, Indian & World Geography": { pillar: "GS1", focus: "Monsoon dynamics, IOD, river basin drainage, mountain passes & tectonic rift valleys" },
  "Static GK & Prelims Reference": { pillar: "STATIC_GK", focus: "General science fundamentals, international conventions, reports & world mapping" },
  "Economy, Agriculture & Fiscal Policy": { pillar: "GS3", focus: "Monetary policy transmission, external debt, capital account, agriculture & fiscal policy" },
  "Environment, Biodiversity & Climate": { pillar: "GS3", focus: "Ramsar wetlands, National Parks, species IUCN status & UNFCCC COP treaties" },
  "Indian & World History": { pillar: "GS1", focus: "Harappan trade, Mauryan edicts, medieval administration & 1857–1947 freedom struggle" },
  "Science, Technology & Space Missions": { pillar: "GS3", focus: "CRISPR-Cas9, Semiconductor Mission, Quantum computing, IRNSS & nuclear energy" },
  "Art, Architecture & Cultural Heritage": { pillar: "GS1", focus: "Nagara vs Dravida temple architecture, Bhakti-Sufi literature & classical arts" },
  "International Relations & Multilateral Bodies": { pillar: "GS2", focus: "QUAD, G20, WTO disputes, UNCLOS maritime boundaries & neighbourhood diplomacy" },
  "Governance, Social Justice & Society": { pillar: "GS2", focus: "Welfare schemes, e-governance, transparency, social empowerment & demographics" },
  "Internal Security & Disaster Management": { pillar: "GS3", focus: "Cyber security, border management, NDMA frameworks & hazard resilience" },
};

/**
 * Maps a joined syllabus_nodes record (paper + path[0] / parent domain) directly to a subject bucket
 * without brittle substring checks on node_id or broken GS2.POL.GEN filters.
 */
export function mapSyllabusNodeToSubject(node: SyllabusNodeMeta | null | undefined, paperFallback?: string | null): string {
  const paper = (node?.paper || "").toUpperCase();
  const rootLabel = Array.isArray(node?.path) && node.path.length > 0 ? String(node.path[0]).toLowerCase() : "";
  const parent = (node?.parent || node?.id || "").toUpperCase();

  if (paper === "CSAT" || paperFallback === "GS-2") {
    return "CSAT Paper-2 & General Mental Ability";
  }
  if (rootLabel.includes("polity") || rootLabel.includes("constitution") || parent === "GS2.POL") {
    return "Indian Polity & Constitutional Governance";
  }
  if (rootLabel.includes("international") || parent === "GS2.IR") {
    return "International Relations & Multilateral Bodies";
  }
  if (rootLabel.includes("governance") || rootLabel.includes("social justice") || rootLabel.includes("society") || parent === "GS2.GOV" || parent === "GS2.SOCJ" || parent === "GS1.SOC") {
    return "Governance, Social Justice & Society";
  }
  if (rootLabel.includes("econom") || rootLabel.includes("agricultur") || parent === "GS3.ECO" || parent === "GS3.AGRI") {
    return "Economy, Agriculture & Fiscal Policy";
  }
  if (rootLabel.includes("environment") || rootLabel.includes("biodiversity") || rootLabel.includes("ecology") || parent === "GS3.ENV") {
    return "Environment, Biodiversity & Climate";
  }
  if (rootLabel.includes("science") || rootLabel.includes("technology") || parent === "GS3.SCI") {
    return "Science, Technology & Space Missions";
  }
  if (rootLabel.includes("security") || rootLabel.includes("disaster") || parent === "GS3.SEC" || parent === "GS3.DIS") {
    return "Internal Security & Disaster Management";
  }
  if (rootLabel.includes("geography") || parent === "GS1.GEO") {
    return "Physical, Indian & World Geography";
  }
  if (rootLabel.includes("art") || rootLabel.includes("culture") || rootLabel.includes("architecture") || parent === "GS1.CUL") {
    return "Art, Architecture & Cultural Heritage";
  }
  if (rootLabel.includes("history") || parent === "GS1.HIS") {
    return "Indian & World History";
  }
  return "Static GK & Prelims Reference";
}

export async function getLiveQuestionBankTrends(
  precomputedFormatShifts?: FormatShiftMetric[],
  precomputedQualifiers?: QualifierCorrelationReport
) {
  try {
    const sb = getSupabase();
    const [prelimsCountRes, staticCountRes, mainsCountRes, nodesCountRes, prelimsRowsRes] = await Promise.all([
      sb.from("pyq_prelims").select("id", { count: "exact", head: true }),
      sb.from("static_questions").select("id, exam_origin_tag, subject_category").limit(2000),
      sb.from("pyq_mains").select("id", { count: "exact", head: true }),
      sb.from("syllabus_nodes").select("id", { count: "exact", head: true }),
      sb.from("pyq_prelims").select("paper, node_id, syllabus_nodes(id, paper, parent, path, gloss)").limit(4000)
    ]);

    const prelimsRows = (prelimsRowsRes.data || []) as Array<{
      paper: string;
      node_id: string;
      syllabus_nodes: SyllabusNodeMeta | SyllabusNodeMeta[] | null;
    }>;
    const totalPrelims = prelimsCountRes.count ?? prelimsRows.length;
    const staticRows = (staticCountRes.data || []) as any[];
    const totalStatic = staticRows.length;
    const totalMains = mainsCountRes.count ?? 0;
    const totalSyllabusNodes = nodesCountRes.count ?? 0;

    const upscCount = staticRows.filter((r: any) => !r.exam_origin_tag?.startsWith("SSC")).length + totalPrelims;
    const sscCount = staticRows.filter((r: any) => r.exam_origin_tag?.startsWith("SSC")).length;

    const subjectCounts: Record<string, number> = {};
    for (const key of Object.keys(SUBJECT_BUCKETS)) {
      subjectCounts[key] = 0;
    }

    for (const p of prelimsRows) {
      const nodeMeta = Array.isArray(p.syllabus_nodes) ? p.syllabus_nodes[0] : p.syllabus_nodes;
      const bucket = mapSyllabusNodeToSubject(nodeMeta, p.paper);
      subjectCounts[bucket] = (subjectCounts[bucket] || 0) + 1;
    }

    const denominator = prelimsRows.length || 1;
    const subjectDistribution = Object.entries(subjectCounts)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([subject, count]) => ({
        subject,
        count,
        sharePct: parseFloat(((count / denominator) * 100).toFixed(1)),
        pillar: SUBJECT_BUCKETS[subject]?.pillar || "STATIC_GK",
        highYieldFocus: SUBJECT_BUCKETS[subject]?.focus || "",
      }));

    const formatShifts = precomputedFormatShifts ?? (await getFormatShiftTracking());
    const formatEvolution = formatShifts.map((fs) => ({
      era: fs.era,
      years: fs.yearSpan,
      sampleSize: fs.sampleSize,
      singleChoicePct: fs.prelimsFormatDistribution.singleChoicePct,
      multiStatementPct: fs.prelimsFormatDistribution.multiStatementPct,
      pairMatchingPct: fs.prelimsFormatDistribution.pairMatchingPct,
      assertionReasonPct: fs.prelimsFormatDistribution.assertionReasonPct,
      avgWordsPerStem: fs.avgWordsPerStem,
      pedagogicalShift: fs.pedagogicalTakeaway,
    }));

    const examTrackComparison = [
      {
        feature: "Cognitive Focus",
        upscCseTrack: "Interdisciplinary conceptual synthesis, analytical deduction & policy evaluation.",
        sscCglTrack: "High-speed direct factual recall, quantitative calculations & procedural accuracy.",
        strategicTakeaway: "UPSC rewards holistic mental models; SSC rewards rapid pattern recognition and high calculation velocity.",
        sourceType: "editorial_rubric" as const,
      },
      {
        feature: "Question Stem Structure",
        upscCseTrack: "Multi-statement verification, pair-matching matrices & assertion-reasoning.",
        sscCglTrack: "Concise single-choice direct stems.",
        strategicTakeaway: "UPSC requires cross-checking multiple interdependent facts; SSC tests isolated discrete points.",
        sourceType: "editorial_rubric" as const,
      },
      {
        feature: "Negative Marking Risk Profile",
        upscCseTrack: "-0.66 per incorrect MCQ (33.3% penalty); calculated risk on 50/50 eliminations.",
        sscCglTrack: "-0.50 per incorrect MCQ (25% penalty in Tier-1); speed-driven pacing threshold.",
        strategicTakeaway: "In UPSC, guessing blindly on 4-option uneliminated items destroys percentiles; in SSC, pacing is paramount.",
        sourceType: "editorial_rubric" as const,
      },
      {
        feature: "Isolation Boundary",
        upscCseTrack: "Syllabus mapped to canonical General Studies & CSAT nodes.",
        sscCglTrack: "Syllabus mapped to General Awareness, Quantitative Aptitude & Reasoning.",
        strategicTakeaway: "Both tracks are segregated in Tark Arena to maintain exam preparation fidelity.",
        sourceType: "editorial_rubric" as const,
      }
    ];

    const qualReport = precomputedQualifiers ?? (await getQualifierTrapCorrelation());
    const qualifierTrapStats = [
      ...qualReport.extremeQualifiers
        .filter((q) => q.sampleSize > 0)
        .map((q) => ({
          qualifier: q.token,
          type: "extreme" as const,
          sampleCount: q.sampleSize,
          falsehoodRatePct: q.falseStatementPct,
          truthRatePct: q.trueStatementPct,
          recommendation: "Verify statutory or constitutional exceptions before accepting absolute phrasing.",
        })),
      ...qualReport.contingentQualifiers
        .filter((q) => q.sampleSize > 0)
        .map((q) => ({
          qualifier: q.token,
          type: "contingent" as const,
          sampleCount: q.sampleSize,
          falsehoodRatePct: q.falseStatementPct,
          truthRatePct: q.trueStatementPct,
          recommendation: "Permissive qualifiers align with nuanced real-world policy and scientific scope.",
        })),
    ];

    return {
      census: {
        totalPrelimsQuestions: totalPrelims,
        totalStaticQuestions: totalStatic,
        totalMainsQuestions: totalMains,
        totalSyllabusNodes,
        upscQuestionsCount: upscCount,
        sscQuestionsCount: sscCount,
      },
      subjectDistribution,
      formatEvolution,
      examTrackComparison,
      qualifierTrapStats,
    };
  } catch (err) {
    console.warn("[examiner_psyche] getLiveQuestionBankTrends failed, returning empty live state:", err);
    return {
      census: {
        totalPrelimsQuestions: 0,
        totalStaticQuestions: 0,
        totalMainsQuestions: 0,
        totalSyllabusNodes: 0,
        upscQuestionsCount: 0,
        sscQuestionsCount: 0,
      },
      subjectDistribution: [],
      formatEvolution: [],
      examTrackComparison: [],
      qualifierTrapStats: [],
    };
  }
}

// ---------------------------------------------------------------------------
// 7. Cicada Topics & Periodic Harmonic Recurrence (Live DB Computation)
// ---------------------------------------------------------------------------
export async function getCicadaPeriodicTopics() {
  try {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("pyq_prelims")
      .select("node_id, year, syllabus_nodes(id, paper, gloss, path)")
      .limit(4000);

    if (error || !data || data.length === 0) return [];

    const byNode = new Map<
      string,
      {
        nodeId: string;
        topic: string;
        pillar: string;
        years: Set<number>;
        totalQuestions: number;
      }
    >();

    for (const row of data as any[]) {
      const nodeId = row.node_id;
      const year = Number(row.year);
      if (!nodeId || !Number.isFinite(year)) continue;
      const nodeMeta = Array.isArray(row.syllabus_nodes) ? row.syllabus_nodes[0] : row.syllabus_nodes;
      const pathArr = Array.isArray(nodeMeta?.path) ? nodeMeta.path : [];
      const topic = pathArr.length > 0 ? String(pathArr[pathArr.length - 1]) : String(nodeMeta?.gloss || nodeId);
      const pillar = String(nodeMeta?.paper || "GS2");

      let entry = byNode.get(nodeId);
      if (!entry) {
        entry = { nodeId, topic, pillar, years: new Set<number>(), totalQuestions: 0 };
        byNode.set(nodeId, entry);
      }
      entry.years.add(year);
      entry.totalQuestions++;
    }

    return Array.from(byNode.values())
      .filter((entry) => entry.years.size >= 3)
      .map((entry) => {
        const sortedYears = Array.from(entry.years).sort((a, b) => a - b);
        const span = sortedYears[sortedYears.length - 1] - sortedYears[0];
        const avgGap = sortedYears.length > 1 ? span / (sortedYears.length - 1) : 0;
        const recurrenceScore = Math.min(100, Math.round((sortedYears.length / Math.max(1, span + 1)) * 100));
        return {
          topic: entry.topic,
          nodeId: entry.nodeId,
          pillar: entry.pillar,
          totalQuestions: entry.totalQuestions,
          harmonicCycleYears: avgGap > 0 ? `${avgGap.toFixed(1)} years` : "Annual",
          historicalTestYears: sortedYears,
          recurrenceScore,
          coreInsight: `Observed across ${sortedYears.length} distinct exam years (${sortedYears[0]}–${sortedYears[sortedYears.length - 1]}) with ${entry.totalQuestions} classified Prelims questions.`,
        };
      })
      .sort((a, b) => b.historicalTestYears.length - a.historicalTestYears.length || b.totalQuestions - a.totalQuestions)
      .slice(0, 10);
  } catch (err) {
    console.warn("[examiner_psyche] getCicadaPeriodicTopics failed:", err);
    return [];
  }
}

// ---------------------------------------------------------------------------
// 8. CSAT Paper-2 Live Empirical Anatomy
// ---------------------------------------------------------------------------
export async function getCsatEmpiricalAnatomy() {
  const empty = {
    totalCsatQuestionsIngested: 0,
    readingComprehension: {
      count: 0,
      sharePct: 0,
      averagePassageWordLength: null as number | null,
      dominantQuestionType: "Reading comprehension & inference",
      examinerTrapProfile: "Extreme generalizations and beyond-passage extrapolations.",
    },
    quantitativeAptitude: {
      count: 0,
      sharePct: 0,
      coreFocusAreas: "Number theory, divisibility, permutations, combinations & data interpretation",
      pacingProfile: "Multi-step quantitative reasoning.",
    },
    logicalReasoning: {
      count: 0,
      sharePct: 0,
      coreFocusAreas: "Seating arrangements, syllogisms, direction sense, blood relations & data sufficiency",
      pacingProfile: "Constraint satisfaction puzzles.",
    },
  };

  try {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("pyq_prelims")
      .select("node_id, paper, question_type, stem")
      .or("paper.eq.GS-2,node_id.like.CSAT%")
      .limit(2000);

    if (error || !data || data.length === 0) return empty;

    const rows = data as Array<{ node_id: string; paper: string; question_type: string; stem: string }>;
    const total = rows.length;
    const rcRows = rows.filter((r) => r.node_id === "CSAT.RC" || r.question_type === "passage_comprehension");
    const quantRows = rows.filter((r) => r.node_id === "CSAT.QUAN" || r.node_id === "CSAT.DATA");
    const reasRows = rows.filter((r) => r.node_id === "CSAT.REAS");

    const pct = (n: number) => (total > 0 ? parseFloat(((n / total) * 100).toFixed(1)) : 0);
    const rcWordCounts = rcRows
      .map((r) => (r.stem || "").trim().split(/\s+/).filter(Boolean).length)
      .filter((w) => w > 0);
    const avgRcWords =
      rcWordCounts.length > 0
        ? Math.round(rcWordCounts.reduce((a, b) => a + b, 0) / rcWordCounts.length)
        : null;

    return {
      totalCsatQuestionsIngested: total,
      readingComprehension: {
        ...empty.readingComprehension,
        count: rcRows.length,
        sharePct: pct(rcRows.length),
        averagePassageWordLength: avgRcWords,
      },
      quantitativeAptitude: {
        ...empty.quantitativeAptitude,
        count: quantRows.length,
        sharePct: pct(quantRows.length),
      },
      logicalReasoning: {
        ...empty.logicalReasoning,
        count: reasRows.length,
        sharePct: pct(reasRows.length),
      },
    };
  } catch (err) {
    console.warn("[examiner_psyche] getCsatEmpiricalAnatomy failed:", err);
    return empty;
  }
}

// ---------------------------------------------------------------------------
// 8b. Live Integrity & Non-Null Coverage Audit (Replaces static 100% claim)
// ---------------------------------------------------------------------------
export async function getIntegrityCoverageAudit(): Promise<IntegrityCoverageAudit> {
  const empty: IntegrityCoverageAudit = {
    totalRows: 0,
    nodeIdCoveragePct: 0,
    primaryOperatorCoveragePct: 0,
    statutoryAnchorCoveragePct: 0,
    statementDissectionCoveragePct: 0,
    qualifiersCoveragePct: 0,
    counts: {
      nodeId: 0,
      primaryOperator: 0,
      statutoryAnchor: 0,
      statementDissection: 0,
      qualifiers: 0,
    },
    summary: "Live coverage audit unavailable (0 rows queried).",
  };

  try {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("pyq_prelims")
      .select("node_id, primary_operator, statutory_anchor, statement_dissection, qualifiers")
      .limit(4000);

    if (error || !data || data.length === 0) return empty;

    const rows = data as Array<{
      node_id: string | null;
      primary_operator: string | null;
      statutory_anchor: string | null;
      statement_dissection: unknown;
      qualifiers: unknown;
    }>;

    let nodeId = 0;
    let primaryOperator = 0;
    let statutoryAnchor = 0;
    let statementDissection = 0;
    let qualifiers = 0;

    for (const r of rows) {
      if (typeof r.node_id === "string" && r.node_id.trim().length > 0) nodeId++;
      if (typeof r.primary_operator === "string" && r.primary_operator.trim().length > 0) primaryOperator++;
      if (typeof r.statutory_anchor === "string" && r.statutory_anchor.trim().length > 0) statutoryAnchor++;
      if (Array.isArray(r.statement_dissection) && r.statement_dissection.length > 0) statementDissection++;
      if (
        (Array.isArray(r.qualifiers) && r.qualifiers.length > 0) ||
        (r.qualifiers && typeof r.qualifiers === "object" && !Array.isArray(r.qualifiers) && Object.keys(r.qualifiers).length > 0)
      ) {
        qualifiers++;
      }
    }

    const total = rows.length;
    const pct = (n: number) => parseFloat(((n / total) * 100).toFixed(1));
    const nodeIdCoveragePct = pct(nodeId);
    const primaryOperatorCoveragePct = pct(primaryOperator);
    const statutoryAnchorCoveragePct = pct(statutoryAnchor);
    const statementDissectionCoveragePct = pct(statementDissection);
    const qualifiersCoveragePct = pct(qualifiers);

    return {
      totalRows: total,
      nodeIdCoveragePct,
      primaryOperatorCoveragePct,
      statutoryAnchorCoveragePct,
      statementDissectionCoveragePct,
      qualifiersCoveragePct,
      counts: {
        nodeId,
        primaryOperator,
        statutoryAnchor,
        statementDissection,
        qualifiers,
      },
      summary: `Live DB coverage (${total} Prelims rows): ${nodeIdCoveragePct}% node_id, ${primaryOperatorCoveragePct}% primary_operator, ${statutoryAnchorCoveragePct}% statutory_anchor, ${statementDissectionCoveragePct}% statement_dissection, ${qualifiersCoveragePct}% qualifiers.`,
    };
  } catch (err) {
    console.warn("[examiner_psyche] getIntegrityCoverageAudit failed:", err);
    return empty;
  }
}

// ---------------------------------------------------------------------------
// Combined Overview Engine
// ---------------------------------------------------------------------------
export async function getExaminerPsycheOverview() {
  const [
    paretoResult,
    qualifiersResult,
    formatShiftsResult,
    dialecticsResult,
    directiveRubricsResult,
    cicadaTopicsResult,
    csatAnatomyResult,
    integrityAuditResult,
  ] = await Promise.allSettled([
    getParetoAndDroughtAnalysis(),
    getQualifierTrapCorrelation(),
    getFormatShiftTracking(),
    getGs4AndEssayDialecticalAxes(),
    getDirectiveVerbScoringMatrix(),
    getCicadaPeriodicTopics(),
    getCsatEmpiricalAnatomy(),
    getIntegrityCoverageAudit(),
  ]);

  const pareto = paretoResult.status === 'fulfilled' ? paretoResult.value : {
    totalNodesEvaluated: 0,
    paretoCoreNodes: [],
    droughtNodes: [],
    summary: { core80PctNodeCount: 0, droughtNodeCount: 0, highestYieldPaper: "Unavailable" }
  };
  const qualifiers = qualifiersResult.status === 'fulfilled' ? qualifiersResult.value : {
    extremeQualifiers: [],
    contingentQualifiers: [],
    overallHeuristics: {
      extremeFalseProbability: null,
      contingentTrueProbability: null,
      totalItemsEvaluated: 0,
      totalDecodedStatements: 0,
      pairMatchingImpactOnElimination: "Unavailable",
    }
  };
  const formatShifts = formatShiftsResult.status === 'fulfilled' ? formatShiftsResult.value : [];
  const dialectics = dialecticsResult.status === 'fulfilled' ? dialecticsResult.value : [];
  const directiveRubrics = directiveRubricsResult.status === 'fulfilled' ? directiveRubricsResult.value : [];
  const cicadaTopics = cicadaTopicsResult.status === 'fulfilled' ? cicadaTopicsResult.value : [];
  const csatAnatomy = csatAnatomyResult.status === 'fulfilled' ? csatAnatomyResult.value : {
    totalCsatQuestionsIngested: 0,
    readingComprehension: { count: 0, sharePct: 0, averagePassageWordLength: null, dominantQuestionType: "", examinerTrapProfile: "" },
    quantitativeAptitude: { count: 0, sharePct: 0, coreFocusAreas: "", pacingProfile: "" },
    logicalReasoning: { count: 0, sharePct: 0, coreFocusAreas: "", pacingProfile: "" }
  };
  const integrityAudit: IntegrityCoverageAudit = integrityAuditResult.status === 'fulfilled' ? integrityAuditResult.value : {
    totalRows: 0,
    nodeIdCoveragePct: 0,
    primaryOperatorCoveragePct: 0,
    statutoryAnchorCoveragePct: 0,
    statementDissectionCoveragePct: 0,
    qualifiersCoveragePct: 0,
    counts: { nodeId: 0, primaryOperator: 0, statutoryAnchor: 0, statementDissection: 0, qualifiers: 0 },
    summary: "Live coverage audit unavailable.",
  };

  const bankTrends = await getLiveQuestionBankTrends(formatShifts, qualifiers);

  return {
    meta: {
      corpusSpan: "2001–2025 (Live DB)",
      totalPrelimsBank: bankTrends.census.totalPrelimsQuestions,
      totalStaticBank: bankTrends.census.totalStaticQuestions,
      totalMainsBlueprints: bankTrends.census.totalMainsQuestions,
      totalSyllabusNodes: bankTrends.census.totalSyllabusNodes,
      integrityAudit,
      timestamp: new Date().toISOString(),
    },
    bankTrends,
    paretoDrought: pareto,
    qualifiers,
    formatShifts,
    dialecticalAxes: dialectics,
    directiveRubrics,
    cicadaTopics,
    csatAnatomy
  };
}

// ---------------------------------------------------------------------------
// 9. Deterministic Examiner's Psyche 7-Operator Analytics Engine (TASK_080)
// ---------------------------------------------------------------------------

export type ExaminerOperatorType =
  | 'PSY_01_INST_SWAP'
  | 'PSY_02_QUAL_POLARITY'
  | 'PSY_03_LEGAL_TIER'
  | 'PSY_04_CAUSAL_INV'
  | 'PSY_05_SCOPE_MUTATE'
  | 'PSY_06_PAIR_DECOY'
  | 'PSY_07_TRUE_NON_CAUSAL';

export interface StatementDissectionItem {
  stmt_num: number;
  is_true: boolean;
  operator: ExaminerOperatorType | null;
  marked_trap?: string;
  truth_key?: string;
  anchor?: string;
}

export interface NodePsycheProfile {
  nodeId: string;
  totalQuestions: number;
  taggedQuestionCount: number;
  verificationState: "verified" | "insufficient_sample";
  dominantOperator: ExaminerOperatorType | null;
  operatorDistribution: Record<string, number>;
  extremeQualifierFalseRate: number | null;
  historicalTwins: Array<{
    id: string;
    year: number;
    stem: string;
    primary_operator: ExaminerOperatorType | null;
    statutory_anchor?: string;
  }>;
}

export interface UserPsycheAutopsy {
  userId: string;
  totalAttempts: number;
  worstBleedOperator: {
    operator: ExaminerOperatorType;
    totalBleedMarks: number;
    missCount: number;
  } | null;
  fiftyFiftyLedgerByOperator: Record<
    ExaminerOperatorType,
    {
      calls: number;
      correct: number;
      wrong: number;
      netMarks: number;
      expectedValuePerQuestion: number;
    }
  >;
}

export const CANONICAL_OPERATORS: readonly ExaminerOperatorType[] = [
  'PSY_01_INST_SWAP',
  'PSY_02_QUAL_POLARITY',
  'PSY_03_LEGAL_TIER',
  'PSY_04_CAUSAL_INV',
  'PSY_05_SCOPE_MUTATE',
  'PSY_06_PAIR_DECOY',
  'PSY_07_TRUE_NON_CAUSAL',
];

/**
 * 1. getNodePsycheProfile(nodeId: string)
 * Returns empirical base rates and historical twin PYQs for a given syllabus node.
 */
export async function getNodePsycheProfile(nodeId: string): Promise<NodePsycheProfile> {
  let dominantOperator: ExaminerOperatorType | null = null;
  let operatorDistribution: Record<string, number> = {};
  let extremeQualifierFalseRate: number | null = null;
  let historicalTwins: Array<{
    id: string;
    year: number;
    stem: string;
    primary_operator: ExaminerOperatorType | null;
    statutory_anchor?: string;
  }> = [];
  let totalQuestions = 0;
  let taggedQuestionCount = 0;

  try {
    const supabase: any = getSupabase();

    const [{ data: nodeAnalytics }, { data: twins, count }, { count: taggedCount }] = await Promise.all([
      supabase
        .from('pyq_node_analytics')
        .select('operator_distribution, dominant_operator, extreme_qualifier_false_rate')
        .eq('node_id', nodeId)
        .maybeSingle(),
      supabase
        .from('pyq_prelims')
        .select('id, year, stem, primary_operator, statutory_anchor', { count: 'exact' })
        .eq('node_id', nodeId)
        .order('year', { ascending: false })
        .limit(2),
      supabase
        .from('pyq_prelims')
        .select('id', { count: 'exact', head: true })
        .eq('node_id', nodeId)
        .not('primary_operator', 'is', null),
    ]);

    taggedQuestionCount = taggedCount ?? 0;

    if (nodeAnalytics && taggedQuestionCount > 0) {
      if (nodeAnalytics.dominant_operator) {
        dominantOperator = nodeAnalytics.dominant_operator as ExaminerOperatorType;
      }
      if (nodeAnalytics.operator_distribution && typeof nodeAnalytics.operator_distribution === 'object') {
        operatorDistribution = nodeAnalytics.operator_distribution;
      }
      if (typeof nodeAnalytics.extreme_qualifier_false_rate === 'number' && nodeAnalytics.extreme_qualifier_false_rate > 0) {
        extremeQualifierFalseRate = nodeAnalytics.extreme_qualifier_false_rate;
      }
    }

    totalQuestions = count ?? (twins?.length || 0);
    if (twins && twins.length > 0) {
      historicalTwins = twins.map((t: any) => ({
        id: String(t.id),
        year: Number(t.year) || 2024,
        stem: String(t.stem || ''),
        primary_operator: (t.primary_operator as ExaminerOperatorType) || null,
        statutory_anchor: t.statutory_anchor ? String(t.statutory_anchor) : undefined,
      }));
    }
  } catch (err) {
    console.warn('[examiner_psyche] getNodePsycheProfile fetch failed:', err);
  }

  return {
    nodeId,
    totalQuestions,
    taggedQuestionCount,
    verificationState: dominantOperator && taggedQuestionCount > 0 ? "verified" : "insufficient_sample",
    dominantOperator,
    operatorDistribution,
    extremeQualifierFalseRate,
    historicalTwins,
  };
}

export type EvExecutionProtocol =
  | 'MANDATORY_EXECUTION'   // P_trap <= 0.25 (EV >= +1.335)
  | 'AGGRESSIVE_EXECUTION'  // 0.25 < P_trap <= 0.35 (EV >= +1.069)
  | 'STANDARD_EXECUTION'    // 0.35 < P_trap <= 0.50 (EV >= +0.670)
  | 'SELECTIVE_CAUTION'     // 0.50 < P_trap < 0.752 (0.000 < EV < +0.670)
  | 'STRICT_ABSTENTION';    // P_trap >= 0.752 (EV <= 0.000 — EV INVERSION HORIZON)

export interface Calibrated5050Metrics {
  operator: string;
  sampleSize: number;
  empiricalAccuracy: number;     // P_correct in [0, 1]
  trapAttractionRate: number;    // P_trap = 1 - P_correct in [0, 1]
  naiveEv: number;               // Fixed +0.670
  calibratedEvPerCall: number;   // 2.00 - 2.66 * P_trap
  cumulativeEv15Calls: number;   // calibratedEvPerCall * 15
  isEvInverted: boolean;         // true when P_trap >= 0.7518 (Accuracy <= 24.8%)
  protocol: EvExecutionProtocol;
}

export function computeCalibrated5050EV(
  operator: string,
  correct5050Count: number,
  total5050Count: number,
  priorTrapRate = 0.50
): Calibrated5050Metrics {
  // Bayesian Laplace smoothing with weight k=2 toward operator prior until user logs >= 3 calls
  const pCorrect =
    total5050Count >= 3
      ? correct5050Count / total5050Count
      : (correct5050Count + 2 * (1 - priorTrapRate)) / (total5050Count + 2);

  const pTrap = Math.max(0, Math.min(1, 1 - pCorrect));
  const calibratedEvPerCall = Number((2.0 - 2.66 * pTrap).toFixed(3));
  const cumulativeEv15Calls = Number((calibratedEvPerCall * 15).toFixed(2));
  const isEvInverted = pTrap >= 0.7518 || calibratedEvPerCall <= 0;

  let protocol: EvExecutionProtocol = 'STANDARD_EXECUTION';
  if (isEvInverted) protocol = 'STRICT_ABSTENTION';
  else if (pTrap > 0.50) protocol = 'SELECTIVE_CAUTION';
  else if (pTrap <= 0.25) protocol = 'MANDATORY_EXECUTION';
  else if (pTrap <= 0.35) protocol = 'AGGRESSIVE_EXECUTION';

  return {
    operator,
    sampleSize: total5050Count,
    empiricalAccuracy: Number(pCorrect.toFixed(3)),
    trapAttractionRate: Number(pTrap.toFixed(3)),
    naiveEv: 0.67,
    calibratedEvPerCall,
    cumulativeEv15Calls,
    isEvInverted,
    protocol,
  };
}

/**
 * 2. getUserPsycheAutopsy(userId: string)
 * Computes candidate cognitive blind spots and 50:50 Ledger Expected Value across all 7 operators.
 */
export async function getUserPsycheAutopsy(userId: string): Promise<UserPsycheAutopsy> {
  const supabase: any = getSupabase();

  const fiftyFiftyMap: Record<
    ExaminerOperatorType,
    { calls: number; correct: number; wrong: number; netMarks: number; expectedValuePerQuestion: number; calibratedMetrics?: Calibrated5050Metrics }
  > = {
    PSY_01_INST_SWAP: { calls: 0, correct: 0, wrong: 0, netMarks: 0, expectedValuePerQuestion: 0 },
    PSY_02_QUAL_POLARITY: { calls: 0, correct: 0, wrong: 0, netMarks: 0, expectedValuePerQuestion: 0 },
    PSY_03_LEGAL_TIER: { calls: 0, correct: 0, wrong: 0, netMarks: 0, expectedValuePerQuestion: 0 },
    PSY_04_CAUSAL_INV: { calls: 0, correct: 0, wrong: 0, netMarks: 0, expectedValuePerQuestion: 0 },
    PSY_05_SCOPE_MUTATE: { calls: 0, correct: 0, wrong: 0, netMarks: 0, expectedValuePerQuestion: 0 },
    PSY_06_PAIR_DECOY: { calls: 0, correct: 0, wrong: 0, netMarks: 0, expectedValuePerQuestion: 0 },
    PSY_07_TRUE_NON_CAUSAL: { calls: 0, correct: 0, wrong: 0, netMarks: 0, expectedValuePerQuestion: 0 },
  };

  const bleedMap: Record<ExaminerOperatorType, { totalBleedMarks: number; missCount: number }> = {
    PSY_01_INST_SWAP: { totalBleedMarks: 0, missCount: 0 },
    PSY_02_QUAL_POLARITY: { totalBleedMarks: 0, missCount: 0 },
    PSY_03_LEGAL_TIER: { totalBleedMarks: 0, missCount: 0 },
    PSY_04_CAUSAL_INV: { totalBleedMarks: 0, missCount: 0 },
    PSY_05_SCOPE_MUTATE: { totalBleedMarks: 0, missCount: 0 },
    PSY_06_PAIR_DECOY: { totalBleedMarks: 0, missCount: 0 },
    PSY_07_TRUE_NON_CAUSAL: { totalBleedMarks: 0, missCount: 0 },
  };

  let totalAttempts = 0;

  try {
    const { data: telemetry, error } = await supabase
      .from('user_psyche_telemetry')
      .select('*')
      .eq('user_id', userId);

    if (!error && telemetry && telemetry.length > 0) {
      totalAttempts = telemetry.length;
      for (const row of telemetry) {
        const op = row.operator_tested as ExaminerOperatorType;
        if (!fiftyFiftyMap[op]) continue;

        const marks = Number(row.marks_delta);
        const isMiss = !row.is_correct;

        if (isMiss) {
          bleedMap[op].totalBleedMarks += Math.abs(marks);
          bleedMap[op].missCount += 1;
        }

        if (row.is_50_50_call) {
          fiftyFiftyMap[op].calls += 1;
          if (row.is_correct) {
            fiftyFiftyMap[op].correct += 1;
          } else {
            fiftyFiftyMap[op].wrong += 1;
          }
          fiftyFiftyMap[op].netMarks += marks;
        }
      }
    }
  } catch (err) {
    console.warn('[examiner_psyche] getUserPsycheAutopsy query failed:', err);
  }

  // Calculate EV per question for 50:50 calls
  for (const op of CANONICAL_OPERATORS) {
    const entry = fiftyFiftyMap[op];
    entry.expectedValuePerQuestion = entry.calls > 0 ? Number((entry.netMarks / entry.calls).toFixed(2)) : 0;
    entry.calibratedMetrics = computeCalibrated5050EV(op, entry.correct, entry.calls);
  }

  // Determine worst bleed operator (the one with the largest totalBleedMarks > 0)
  let worstBleed: { operator: ExaminerOperatorType; totalBleedMarks: number; missCount: number } | null = null;
  let maxBleed = 0;
  for (const op of CANONICAL_OPERATORS) {
    if (bleedMap[op].totalBleedMarks > maxBleed && bleedMap[op].missCount > 0) {
      maxBleed = bleedMap[op].totalBleedMarks;
      worstBleed = {
        operator: op,
        totalBleedMarks: Number(bleedMap[op].totalBleedMarks.toFixed(2)),
        missCount: bleedMap[op].missCount,
      };
    }
  }

  return {
    userId,
    totalAttempts,
    worstBleedOperator: worstBleed,
    fiftyFiftyLedgerByOperator: fiftyFiftyMap,
  };
}

/**
 * 3. getTargetOperatorForDailyBrief(nodeId: string)
 * Used by the daily PIB synthesis pipeline to ground generated trap MCQs into UPSC's historical operator pattern.
 */
export async function getTargetOperatorForDailyBrief(nodeId: string): Promise<ExaminerOperatorType | null> {
  try {
    const supabase: any = getSupabase();
    const { data } = await supabase
      .from('pyq_node_analytics')
      .select('dominant_operator')
      .eq('node_id', nodeId)
      .maybeSingle();

    if (data?.dominant_operator) {
      return data.dominant_operator as ExaminerOperatorType;
    }
  } catch (err) {
    console.warn('[examiner_psyche] getTargetOperatorForDailyBrief failed for', nodeId, err);
  }
  return null;
}

/**
 * 4. recordPsycheTelemetry
 * Records an attempt in user_psyche_telemetry table.
 */
export async function recordPsycheTelemetry(entry: {
  userId: string;
  questionId: string;
  nodeId: string;
  operatorTested: ExaminerOperatorType;
  selectedOption: string;
  officialKey: string;
  isCorrect: boolean;
  marksDelta: number;
  is5050Call?: boolean;
  eliminatedOptions?: string[];
  responseMs?: number;
}): Promise<void> {
  try {
    const supabase: any = getSupabase();
    await supabase.from('user_psyche_telemetry').insert({
      user_id: entry.userId,
      question_id: entry.questionId,
      node_id: entry.nodeId,
      operator_tested: entry.operatorTested,
      selected_option: entry.selectedOption.toLowerCase(),
      official_key: entry.officialKey.toLowerCase(),
      is_correct: entry.isCorrect,
      marks_delta: entry.marksDelta,
      is_50_50_call: !!entry.is5050Call,
      eliminated_options: entry.eliminatedOptions || [],
      response_ms: entry.responseMs ?? null,
    });
  } catch (err) {
    console.warn('[examiner_psyche] recordPsycheTelemetry failed:', err);
  }
}

