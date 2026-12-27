import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildDailyEditionQuestions,
  evaluateDailyAnswer,
  getISTDateString,
  resolveEditionDate,
  type RawCurrentAffairsArticle,
  type RawCurrentAffairsMcqRow,
} from "../../server-lib/daily-challenge.js";
import { loadCorpus } from "../../server-lib/analytics/pyq_explorer.js";
import {
  getDailyCompletion,
  parseQuestionStem,
  saveDailyCompletion,
} from "../../src/lib/dailyChallenge.js";
import {
  getStoredVulnerabilityIndex,
  recordDailyChallengeVulnerability,
} from "../../src/lib/vulnerabilityIndex.js";

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
  };
}

test("getISTDateString flips calendar day at UTC 18:30 (IST midnight)", () => {
  assert.equal(getISTDateString(new Date("2026-12-26T18:29:59Z")), "2026-12-26");
  assert.equal(getISTDateString(new Date("2026-12-26T18:30:00Z")), "2026-12-27");
  assert.equal(resolveEditionDate("2026-11-05"), "2026-11-05");
  assert.equal(resolveEditionDate("not-a-date", new Date("2026-12-26T10:00:00Z")), "2026-12-26");
});

test("buildDailyEditionQuestions is deterministic per IST date and rotates across days", () => {
  const day1A = buildDailyEditionQuestions({ editionDate: "2026-12-26", caRows: [] });
  const day1B = buildDailyEditionQuestions({ editionDate: "2026-12-26", caRows: [] });
  const day2 = buildDailyEditionQuestions({ editionDate: "2026-12-27", caRows: [] });

  assert.equal(day1A.questions.length, 8);
  assert.equal(day1A.totalQuestions, 8);
  assert.equal(day1A.secondsPerQuestion, 60);
  assert.deepEqual(
    day1A.questions.map((q) => q.id),
    day1B.questions.map((q) => q.id),
    "Same IST date must return identical ordered question set"
  );
  assert.notDeepEqual(
    day1A.questions.map((q) => q.id),
    day2.questions.map((q) => q.id),
    "Consecutive IST dates must rotate questions automatically"
  );
});

test("buildDailyEditionQuestions supplements <8 current affairs items with verified PYQs and strips all answer keys", () => {
  const caRows: RawCurrentAffairsMcqRow[] = [
    {
      id: "uuid-ca-1",
      affair_url: "https://pib.gov.in/release/1",
      headline: "RBI updates liquidity framework",
      question: "Consider the following statements regarding the Standing Deposit Facility:\n1. It is an uncollateralized liquidity absorption tool.\n2. It is administered by the Ministry of Finance.\nWhich of the statements given above is/are correct?",
      options: ["1 only", "2 only", "Both 1 and 2", "Neither 1 nor 2"],
      subject: "Indian Economy",
      edition_date: "2026-12-26",
    },
    {
      id: "uuid-ca-bad",
      affair_url: "https://pib.gov.in/release/bad",
      headline: "Malformed item",
      question: "Broken item",
      options: ["(a) Option A", "(b) Option B", "(c) Option C", "(d) Option D"],
      subject: "Polity",
      edition_date: "2026-12-26",
    },
  ];

  const articleMap = new Map<string, RawCurrentAffairsArticle>([
    [
      "https://pib.gov.in/release/1",
      {
        url: "https://pib.gov.in/release/1",
        headline: "RBI reviews its overnight liquidity tools",
        source: "Press Information Bureau",
        ministry: "Reserve Bank of India",
        summary: {
          tldr: "The Reserve Bank of India reviewed overnight liquidity tools under the LAF corridor.",
          gs_paper: "GS-3",
          revision_targets: { nodal_body: "Reserve Bank of India" },
        },
      },
    ],
  ]);

  const payload = buildDailyEditionQuestions({
    editionDate: "2026-12-26",
    caRows,
    articleMap,
  });

  assert.equal(payload.questions.length, 8);
  assert.equal(payload.counts.currentAffairs, 1);
  assert.equal(payload.counts.pyqFallback, 7);

  const caItem = payload.questions[0];
  assert.equal(caItem.id, "ca_uuid-ca-1");
  assert.equal(caItem.sourceType, "current_affairs");
  assert.equal(caItem.sourceLabel, "Press Information Bureau");
  assert.equal(caItem.headline, "RBI reviews its overnight liquidity tools", "the brief's own headline wins");
  assert.equal(caItem.agency, "Reserve Bank of India");
  assert.equal(caItem.syllabus.subject, "Indian Economy");
  assert.equal(caItem.syllabus.paper, "GS-3");
  assert.match(caItem.briefContext, /Reserve Bank of India/);

  const pyqItem = payload.questions[1];
  assert.equal(pyqItem.sourceType, "pyq");
  assert.match(pyqItem.id, /^pyq_/);
  assert.match(pyqItem.sourceLabel, /^UPSC CSE \d{4} Prelims$/);

  // Security contract: zero answer keys or explanations exposed before submission
  const forbiddenKeys = [
    "correct",
    "correct_option",
    "correct_index",
    "correctKey",
    "explanation",
    "trapAnalysis",
    "ai_insights",
    "conceptual_explanation",
  ];
  for (const q of payload.questions) {
    for (const key of forbiddenKeys) {
      assert.equal(key in q, false, `Daily question payload must not expose ${key}`);
    }
  }
});

test("evaluateDailyAnswer grades PYQ and CA items strictly server-side", async () => {
  const samplePyq = loadCorpus().find(
    (p) =>
      p.stage?.toLowerCase() === "prelims" &&
      ["A", "B", "C", "D"].includes(p.correctKey?.trim().toUpperCase())
  );
  assert.ok(samplePyq, "Expected at least one verified Prelims PYQ in corpus");
  const expectedKey = samplePyq.correctKey.trim().toUpperCase();
  const wrongKey = expectedKey === "A" ? "B" : "A";

  const rightRes = await evaluateDailyAnswer({
    questionId: `pyq_${samplePyq.id}`,
    selectedOption: expectedKey,
  });
  assert.equal(rightRes.status, 200);
  assert.ok("verdict" in rightRes.body);
  assert.equal(rightRes.body.verdict, "correct");
  assert.equal(rightRes.body.marksDelta, 2);
  assert.equal(rightRes.body.correctOption, expectedKey);

  const wrongRes = await evaluateDailyAnswer({
    questionId: `pyq_${samplePyq.id}`,
    selectedOption: wrongKey,
  });
  assert.equal(wrongRes.status, 200);
  assert.ok("verdict" in wrongRes.body);
  assert.equal(wrongRes.body.verdict, "wrong");
  assert.equal(wrongRes.body.marksDelta, -0.66);

  const timeoutRes = await evaluateDailyAnswer({
    questionId: `pyq_${samplePyq.id}`,
    selectedOption: null,
    timedOut: true,
  });
  assert.equal(timeoutRes.status, 200);
  assert.ok("verdict" in timeoutRes.body);
  assert.equal(timeoutRes.body.verdict, "unattempted");
  assert.equal(timeoutRes.body.marksDelta, 0);

  const caRes = await evaluateDailyAnswer(
    { questionId: "ca_test-123", selectedOption: "B" },
    {
      lookupCurrentAffairsMcq: async () => ({
        correct_index: 1,
        explanation: "Statement 2 is accurate per PIB.",
        question: "The scheme is administered by the Ministry of Mines only.",
        primary_operator: "PSY_01_INST_SWAP",
      }),
    }
  );
  assert.equal(caRes.status, 200);
  assert.ok("verdict" in caRes.body);
  assert.equal(caRes.body.verdict, "correct");
  assert.equal(caRes.body.correctOption, "B");
  assert.equal(caRes.body.explanation, "Statement 2 is accurate per PIB.");
  assert.equal(caRes.body.primaryOperator, "PSY_01_INST_SWAP");

  const invalidRes = await evaluateDailyAnswer({
    questionId: `pyq_${samplePyq.id}`,
    selectedOption: "Z",
  });
  assert.equal(invalidRes.status, 400);
});

test("parseQuestionStem splits numbered UPSC statements and preserves plain questions", () => {
  const structured = parseQuestionStem(
    "Consider the following statements:\n1. First claim.\n2. Second claim.\nWhich of the statements given above is/are correct?"
  );
  assert.equal(structured.lead, "Consider the following statements:");
  assert.deepEqual(structured.statements, ["First claim.", "Second claim."]);
  assert.equal(structured.tail, "Which of the statements given above is/are correct?");

  const simple = parseQuestionStem("Which river originates near Amarkantak?");
  assert.equal(simple.lead, "Which river originates near Amarkantak?");
  assert.deepEqual(simple.statements, []);
  assert.equal(simple.tail, null);
});

test("daily completion storage and vulnerability metrics update per user scope and IST date", () => {
  const storage = createMemoryStorage();
  const prevWindow = (globalThis as any).window;
  const prevLocalStorage = (globalThis as any).localStorage;
  (globalThis as any).window = { localStorage: storage };
  (globalThis as any).localStorage = storage;

  try {
    saveDailyCompletion("guest", {
      editionDate: "2026-12-26",
      editionLabel: "26 Dec 2026",
      completedAt: "2026-12-26T09:00:00Z",
      totalQuestions: 8,
      right: 5,
      wrong: 2,
      unattempted: 1,
      netMarks: 8.68,
      maxMarks: 16,
      totalTimeSeconds: 210,
      savedToServer: false,
    });

    const guestRec = getDailyCompletion("guest", "2026-12-26");
    assert.ok(guestRec);
    assert.equal(guestRec.netMarks, 8.68);
    assert.equal(getDailyCompletion("guest", "2026-12-27"), null);
    assert.equal(getDailyCompletion("user-abc", "2026-12-26"), null);

    recordDailyChallengeVulnerability({
      attemptId: "daily_2026-12-26_user-abc",
      items: [
        {
          qid: "ca_1",
          verdict: "wrong",
          struck: ["C", "D"],
          stem: "The Mission is administered by the Ministry of Mines.",
          options: ["1 only", "2 only", "Both 1 and 2", "Neither 1 nor 2"],
          primaryOperator: "PSY_01_INST_SWAP",
          hasStatements: true,
        },
        {
          qid: "ca_2",
          verdict: "correct",
          struck: ["A", "D"],
          stem: "The scheme falls under the Ministry of Finance.",
          options: ["1 only", "2 only", "Both 1 and 2", "Neither 1 nor 2"],
          primaryOperator: "PSY_01_INST_SWAP",
          hasStatements: true,
        },
      ],
    });

    const metrics = getStoredVulnerabilityIndex();
    assert.equal(metrics.isColdStart, false);
    assert.equal(metrics.fiftyFiftyAttemptedCount, 2);
    assert.equal(metrics.ministryAttemptedCount, 2);
    assert.equal(metrics.ministryEvidenceCount, 2);
  } finally {
    (globalThis as any).window = prevWindow;
    (globalThis as any).localStorage = prevLocalStorage;
  }
});

test("DailyChallenge removes hardcoded 2023 demo items and PolicyBrief prioritizes topic practice", () => {
  const dailySource = fs.readFileSync(
    path.resolve(process.cwd(), "src/components/conveyor/DailyChallenge.tsx"),
    "utf8"
  );
  assert.doesNotMatch(dailySource, /National Green Hydrogen Mission/);
  assert.doesNotMatch(dailySource, /Offshore Areas Mineral/);
  assert.doesNotMatch(dailySource, /Delimitation Commission/);
  assert.match(dailySource, /dailyChallengeUrl\(brief\)/);
  assert.match(dailySource, /\/api\/daily-challenge\/check/);
  assert.match(dailySource, /\/api\/submit-quiz/);

  const briefSource = fs.readFileSync(
    path.resolve(process.cwd(), "src/components/PolicyBrief.tsx"),
    "utf8"
  );
  assert.match(briefSource, /onClick=\{onLaunchConveyor\}/);
  assert.match(briefSource, /Today’s 8-minute drill/);
});
