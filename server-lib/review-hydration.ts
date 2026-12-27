import { getSittingPYQById } from "./analytics/pyq_explorer.js";
import { inferExaminerOperator } from "./daily-challenge.js";
import {
  fetchCanonicalQBankByIds,
  normalizeCanonicalId,
  type CanonicalKeyStatus,
} from "./qbank/adapter.js";

export type ReviewVerdict = "correct" | "wrong" | "blank";
export type SessionReviewKind = "drill" | "practice";

export interface ReviewItem {
  questionId: string;
  questionText: string | null;
  options: Record<string, string>;
  subject: string;
  selectedOption: string | null;
  correctOption: string | null;
  verdict: ReviewVerdict;
  timeSpentSeconds: number;
  explanation: string | null;
  unavailable?: boolean;
}

export interface HydratedQuestion {
  questionId: string;
  questionText: string;
  options: Record<string, string>;
  subject: string;
  correctOption: string | null;
  acceptedKeys?: string[] | null;
  keyStatus?: CanonicalKeyStatus;
  scored?: boolean;
  explanation: string | null;
  primaryOperator?: string;
  nodeId?: string;
}

const OPTION_KEYS = ["A", "B", "C", "D"] as const;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const STATIC_FALLBACK_QUESTIONS: Record<string, HydratedQuestion> = {
  static_1: {
    questionId: "static_1",
    subject: "Ancient and Medieval Indian History",
    questionText:
      "With reference to the methods employed by archaeologists to determine the chronology of ancient sculptures and terracotta artifacts, consider the following statements:\n1. Thermoluminescence (TL) dating is specifically utilized for fired clay and ceramics by measuring the accumulated radiation dose since last heating.\n2. Stratigraphy provides absolute calendar dates based on the radioactive decay of Carbon-14.\n3. Dendrochronology utilizes the annual growth rings of ancient timber to achieve precise calendar-year dating.\nWhich of the statements given above are correct?",
    options: {
      A: "1 and 2 only",
      B: "1 and 3 only",
      C: "2 and 3 only",
      D: "1, 2 and 3",
    },
    correctOption: "B",
    explanation:
      "Statement 1 is correct: Thermoluminescence dating measures trapped electrons released as light upon reheating, dating fired clay and terracotta. Statement 2 is incorrect: Stratigraphy is a relative dating method based on the Law of Superposition, not an absolute chronometric method. Statement 3 is correct: Dendrochronology analyzes annual tree ring patterns to establish exact calendar-year chronologies.",
  },
  static_2: {
    questionId: "static_2",
    subject: "Ancient and Medieval Indian History",
    questionText:
      "With reference to ancient Indian numismatics compared with contemporary coinage, consider the following statements:\n1. Punch-marked coins of the Mahajanapada era were made predominantly of base metals without intrinsic precious metal value.\n2. Guptas and Indo-Greeks introduced die-struck circular coinage bearing bilingual inscriptions and royal portraits.\n3. Contemporary Indian coinage operates on a fiduciary standard backed by state guarantee rather than intrinsic metal content.\nWhich of the statements given above are correct?",
    options: {
      A: "1 and 2 only",
      B: "2 and 3 only",
      C: "1 and 3 only",
      D: "1, 2 and 3",
    },
    correctOption: "B",
    explanation:
      "Statement 1 is incorrect: Punch-marked coins of the ancient period were made of precious metals (primarily silver and copper) and had intrinsic commodity value. Statement 2 is correct: Indo-Greeks and Guptas pioneered regular die-struck circular coins carrying royal effigies, dates, and bilingual legends (Brahmi/Greek/Kharoshthi). Statement 3 is correct: Contemporary Indian coins are fiduciary tokens backed by state guarantee rather than metal scrap value.",
  },
  static_3: {
    questionId: "static_3",
    subject: "Art and Culture",
    questionText:
      "“Souls are not only the property of animal and plant life, but also of rocks, running water, wind, and many other natural objects not looked on as living by other religious sects.” This statement best reflects the metaphysical worldview of which one of the following ancient Indian traditions?",
    options: {
      A: "Ajivika",
      B: "Buddhism",
      C: "Jainism",
      D: "Lokayata",
    },
    correctOption: "C",
    explanation:
      "In Jain philosophy, jiva (conscious soul) permeates all matter in varying degrees. Entities are classified by the number of senses (indriyas): ekendriya (one-sensed beings including earth-bodied, water-bodied, fire-bodied, and air-bodied souls) to panchendriya (five-sensed beings).",
  },
  static_4: {
    questionId: "static_4",
    subject: "Art and Culture",
    questionText:
      "In which one of the following regions was Dhanyakataka, which flourished as a prominent Buddhist monastic and educational centre under the Mahasanghikas, historically situated?",
    options: {
      A: "Andhra (Krishna River Valley)",
      B: "Gandhara (Peshawar Basin)",
      C: "Kalinga (Mahanadi Delta)",
      D: "Magadha (Middle Ganga Plain)",
    },
    correctOption: "A",
    explanation:
      "Dhanyakataka (identified with modern Dharanikota/Amaravati in the Guntur district of Andhra Pradesh, along the Krishna River) was the southern capital of the Satavahanas and a renowned citadel of the Mahasanghika school.",
  },
  static_5: {
    questionId: "static_5",
    subject: "Art and Culture",
    questionText:
      "Which one of the following statements best describes the philosophical conception of 'Nirvana' in early Buddhist Theravada doctrine?",
    options: {
      A: "The complete annihilation and destruction of the physical self",
      B: "The extinction of the triple fires of craving (tanha), aversion, and delusion",
      C: "A permanent heavenly abode of perpetual sensory delight",
      D: "Absorption into the universal impersonal Brahman",
    },
    correctOption: "B",
    explanation:
      "Nirvana literally means 'blowing out' or 'extinction' (like a flame deprived of fuel). It represents the cessation of the fires of raga (passion/craving), dvesha (hatred/aversion), and moha (delusion/ignorance).",
  },
  static_6: {
    questionId: "static_6",
    subject: "Art and Culture",
    questionText:
      "With reference to the structural evolution of temple architecture in ancient and medieval India, consider the following statements:\n1. In the Nagara style, the temple ground plan is typically stellate (star-shaped) with multiple concentric shrines.\n2. The Dravida style features monumental pyramidal Vimanas crowned by an octagonal or circular Shikhara and massive entrance gateways called Gopurams.\n3. Vesara temples developed in the Deccan under the Chalukyas of Badami and Hoysalas, synthesizing North and South Indian idioms.\nWhich of the statements given above are correct?",
    options: {
      A: "1 and 2 only",
      B: "2 and 3 only",
      C: "1 and 3 only",
      D: "1, 2 and 3",
    },
    correctOption: "B",
    explanation:
      "Statement 1 is incorrect: Nagara temples feature cruciform square plans; stellate (star-shaped) plans are characteristic of Hoysala architecture. Statement 2 is correct: Dravida temples feature stepped pyramidal Vimanas and massive Gopurams. Statement 3 is correct: Vesara architecture synthesized North and South Indian idioms.",
  },
  static_7: {
    questionId: "static_7",
    subject: "Indian Polity",
    questionText:
      "Which one of the following statements accurately characterizes the scope of the 'Basic Structure Doctrine' as articulated by the Supreme Court of India in Kesavananda Bharati (1973) and subsequent rulings?",
    options: {
      A: "Article 368 gives Parliament plenary constituent power to amend any part of the Constitution, including Fundamental Rights, provided it is passed by a 2/3rd majority and state ratification.",
      B: "Parliament's amending power under Article 368 is a limited constituent power, and this limited nature is itself an inviolable basic feature that cannot be expanded into unlimited power.",
      C: "The Basic Structure of the Constitution is exhaustively codified in Article 368(5) enacted by the 42nd Constitutional Amendment.",
      D: "Judicial review of constitutional amendments is strictly restricted to procedural irregularities in parliamentary voting.",
    },
    correctOption: "B",
    explanation:
      "In Minerva Mills (1980), affirming Kesavananda Bharati (1973), the Supreme Court ruled that a limited amending power is one of the basic features of the Constitution. Parliament cannot use Article 368 to expand that power into an absolute or unlimited power.",
  },
  static_8: {
    questionId: "static_8",
    subject: "Indian Economy",
    questionText:
      "In the context of the Reserve Bank of India's liquidity management framework, what distinguishes the Standing Deposit Facility (SDF) from the traditional Fixed Reverse Repo Rate?",
    options: {
      A: "SDF allows banks to deposit collateralized funds at a penal interest rate higher than the Repo Rate.",
      B: "SDF absorbs uncollateralized excess liquidity from commercial banks without the RBI having to pledge sovereign Government Securities (G-Secs).",
      C: "SDF is an emergency borrowing window accessible only when foreign exchange reserves decline below statutory thresholds.",
      D: "SDF is exclusively operationalized for Non-Banking Financial Companies (NBFCs) and primary dealers.",
    },
    correctOption: "B",
    explanation:
      "Introduced in April 2022 under amended Section 17 of the RBI Act 1934, the Standing Deposit Facility (SDF) is an uncollateralized liquidity absorption window. Unlike Reverse Repo, it does not require RBI to pledge G-Sec collateral.",
  },
  static_9: {
    questionId: "static_9",
    subject: "Environment",
    questionText:
      "Under the Wildlife (Protection) Amendment Act 2022, which one of the following statements is correct regarding the rationalization of schedules?",
    options: {
      A: "The number of schedules has been expanded from 6 to 10 to include marine invertebrates.",
      B: "The total number of schedules has been reduced from 6 to 4, with Schedule IV dedicated to specimens listed in the Appendices of CITES.",
      C: "Vermin classification has been made permanent across all protected sanctuary areas.",
      D: "Plant species are completely deregulated from state wildlife management jurisdiction.",
    },
    correctOption: "B",
    explanation:
      "The Wildlife (Protection) Amendment Act 2022 streamlined the 6 schedules into 4: Schedule I (highest protection animal species), Schedule II (lesser protection animal species), Schedule III (protected plant species), and Schedule IV (CITES specimens).",
  },
};

export function normalizeOptions(raw: unknown): Record<string, string> {
  let parsed = raw;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return {};
    }
  }

  const out: Record<string, string> = {};
  if (Array.isArray(parsed)) {
    parsed.forEach((opt, idx) => {
      const key = OPTION_KEYS[idx];
      if (key && opt !== null && opt !== undefined) {
        out[key] = String(opt).trim();
      }
    });
    return out;
  }

  if (parsed && typeof parsed === "object") {
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (val !== null && val !== undefined) {
        out[key.trim().toUpperCase()] = String(val).trim();
      }
    }
  }
  return out;
}

export function normalizeExplanation(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (Array.isArray(raw)) {
    const lines = raw
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter(Boolean);
    return lines.length > 0 ? lines.join("\n") : null;
  }
  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const candidate =
      obj.explanation ??
      obj.conceptual_explanation ??
      obj.summary ??
      obj.text ??
      obj.content;
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
    const bullets = obj.bullets ?? obj.points;
    if (Array.isArray(bullets)) {
      const lines = bullets
        .map((item) => (typeof item === "string" ? `- ${item.trim()}` : ""))
        .filter(Boolean);
      if (lines.length > 0) return lines.join("\n");
    }
  }
  return null;
}

export interface HydrateOptions {
  /** If true, DB query failures throw instead of being ignored. Used by submit-quiz to prevent spoofing. */
  strictDb?: boolean;
}

/**
 * Hydrates question text, options, correct key, subject, and stored explanation
 * across all four question sources without triggering any LLM generation calls.
 */
export async function hydrateQuestions(
  supabase: any,
  rawQuestionIds: Array<string | number>,
  options: HydrateOptions = {}
): Promise<Map<string, HydratedQuestion>> {
  const uniqueIds = Array.from(new Set(rawQuestionIds.map((id) => String(id))));
  const questionMap = new Map<string, HydratedQuestion>();

  const staticIds: string[] = [];
  const caIds: string[] = [];
  const pyqIds: string[] = [];

  for (const id of uniqueIds) {
    if (STATIC_FALLBACK_QUESTIONS[id]) {
      questionMap.set(id, STATIC_FALLBACK_QUESTIONS[id]);
    } else if (id.startsWith("ca_")) {
      const rawCaId = id.replace(/^ca_/, "");
      if (UUID_RE.test(rawCaId)) {
        caIds.push(rawCaId);
      }
    } else if (id.startsWith("pyq_") || id.startsWith("UPSC_CSE_")) {
      pyqIds.push(id);
    } else if (!id.startsWith("static_")) {
      if (UUID_RE.test(id)) {
        staticIds.push(id);
      }
    }
  }

  // 1. static_questions
  if (staticIds.length > 0) {
    const { data: sData, error: dbError } = await supabase
      .from("static_questions")
      .select(
        "id, question_text, options_matrix, correct_option, subject_category, primary_operator, ai_insights, conceptual_explanation"
      )
      .in("id", staticIds);

    if (dbError) {
      if (options.strictDb) {
        throw new Error(`Failed to verify questions against database: ${dbError.message}`);
      }
      console.warn("[review-hydration] static_questions lookup failed:", dbError.message);
    } else {
      for (const q of sData || []) {
        const qId = String(q.id);
        const explanation =
          normalizeExplanation(q.ai_insights) ??
          normalizeExplanation(q.conceptual_explanation);
        questionMap.set(qId, {
          questionId: qId,
          questionText: String(q.question_text || "").trim(),
          options: normalizeOptions(q.options_matrix),
          subject: q.subject_category || "CORE",
          correctOption: q.correct_option?.trim().toUpperCase() || "",
          explanation,
          primaryOperator: q.primary_operator || undefined,
        });
      }
    }
  }

  // 2. current_affairs_mcqs
  if (caIds.length > 0) {
    const lookup = (columns: string) => supabase.from("current_affairs_mcqs").select(columns).in("id", caIds);
    const basics = "id, question, options, correct_index, explanation, subject";
    let { data: cData, error: caError } = await lookup(`${basics}, primary_operator, node_id`);
    // An older database has no examiner columns.
    if (caError) ({ data: cData, error: caError } = await lookup(basics));

    if (caError) {
      if (options.strictDb) {
        throw new Error(`Failed to verify current affairs questions against database: ${caError.message}`);
      }
      console.warn("[review-hydration] current_affairs_mcqs lookup failed:", caError.message);
    } else {
      for (const q of cData || []) {
        const correctOpt = OPTION_KEYS[q.correct_index] || "A";
        const hydrated: HydratedQuestion = {
          questionId: `ca_${q.id}`,
          questionText: String(q.question || "").trim(),
          options: normalizeOptions(q.options),
          subject: q.subject || "Current Affairs",
          correctOption: correctOpt,
          explanation: normalizeExplanation(q.explanation),
          primaryOperator: q.primary_operator || inferExaminerOperator(q.question || "") || undefined,
          nodeId: q.node_id || undefined,
        };
        questionMap.set(`ca_${q.id}`, hydrated);
        questionMap.set(String(q.id), hydrated);
      }
    }
  }

  // 3. Canonical QBank PYQs (with cleaned sitting-pool fallback when offline)
  if (pyqIds.length > 0) {
    let canonicalMap = new Map<string, any>();
    try {
      canonicalMap = await fetchCanonicalQBankByIds(pyqIds, { client: supabase });
    } catch (qbankErr) {
      console.warn("[review-hydration] Canonical QBank batch lookup failed:", qbankErr);
    }

    for (const originalId of pyqIds) {
      const rawPyqId = normalizeCanonicalId(originalId);
      try {
        const rec = canonicalMap.get(rawPyqId);
        if (rec) {
          const isScored =
            rec.eligibility?.scored === true &&
            rec.key_authority === "official-final" &&
            rec.key_status === "verified" &&
            rec.correct_option !== null;
          const opts: Record<string, string> = {};
          for (const opt of rec.options || []) {
            opts[String(opt.key).toUpperCase()] = String(opt.text || "").trim();
          }
          const fullStem = [
            rec.passage ? `${rec.passage}\n\n` : "",
            rec.stem,
            rec.statements && rec.statements.length > 0 ? `\n${rec.statements.join("\n")}` : "",
          ]
            .join("")
            .trim();
          const hydrated: HydratedQuestion = {
            questionId: originalId,
            questionText: fullStem,
            options: opts,
            subject: rec.topic || "General Studies",
            correctOption: isScored ? rec.correct_option : null,
            acceptedKeys: isScored ? rec.accepted_keys : null,
            keyStatus: rec.key_status,
            scored: isScored,
            explanation: normalizeExplanation(rec.public_explanation),
            primaryOperator:
              inferExaminerOperator([fullStem, ...Object.values(opts)].join(" ")) || undefined,
          };
          questionMap.set(originalId, hydrated);
          questionMap.set(`pyq_${rawPyqId}`, hydrated);
          questionMap.set(rawPyqId, hydrated);
          continue;
        }

        const pyq = getSittingPYQById(rawPyqId);
        if (pyq) {
          const correctOpt = pyq.correctKey ? pyq.correctKey.trim().toUpperCase() : null;
          const hydrated: HydratedQuestion = {
            questionId: originalId,
            questionText: String(pyq.stem || "").trim(),
            options: normalizeOptions(pyq.options),
            subject: pyq.subject || "General Studies",
            correctOption: correctOpt,
            keyStatus: correctOpt ? "verified" : "key_unavailable",
            scored: Boolean(correctOpt),
            explanation: normalizeExplanation(pyq.trapAnalysis),
            primaryOperator:
              inferExaminerOperator([pyq.stem, ...(pyq.options || [])].join(" "), pyq.qualifiers?.extreme) || undefined,
          };
          questionMap.set(originalId, hydrated);
          questionMap.set(`pyq_${rawPyqId}`, hydrated);
          questionMap.set(rawPyqId, hydrated);
        }
      } catch (pyqErr) {
        console.warn("[review-hydration] PYQ lookup failed:", rawPyqId, pyqErr);
      }
    }
  }

  return questionMap;
}

export function buildReviewItem(params: {
  questionId: string;
  hydrated: HydratedQuestion | undefined;
  selectedOption: string | null;
  verdict: ReviewVerdict;
  timeSpentSeconds: number;
  fallbackSubject?: string | null;
}): ReviewItem {
  const { questionId, hydrated, selectedOption, verdict, timeSpentSeconds, fallbackSubject } = params;
  const normalizedSelected = selectedOption ? selectedOption.trim().toUpperCase() : null;

  if (!hydrated) {
    return {
      questionId,
      questionText: null,
      options: {},
      subject: fallbackSubject || "General Studies",
      selectedOption: normalizedSelected,
      correctOption: null,
      verdict,
      timeSpentSeconds,
      explanation: null,
      unavailable: true,
    };
  }

  return {
    questionId,
    questionText: hydrated.questionText,
    options: hydrated.options,
    subject: hydrated.subject || fallbackSubject || "CORE",
    selectedOption: normalizedSelected,
    correctOption: hydrated.correctOption || null,
    verdict,
    timeSpentSeconds,
    explanation: hydrated.explanation,
  };
}
