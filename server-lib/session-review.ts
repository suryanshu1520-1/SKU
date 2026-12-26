import { createClient } from "@supabase/supabase-js";
import {
  buildReviewItem,
  hydrateQuestions,
  type ReviewItem,
  type ReviewVerdict,
  type SessionReviewKind,
} from "./review-hydration.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cleanEnvValue(val: any): string {
  if (typeof val !== "string") return "";
  let cleaned = val.trim();
  while (cleaned.startsWith('"') || cleaned.startsWith("'")) {
    cleaned = cleaned.substring(1);
  }
  while (cleaned.endsWith('"') || cleaned.endsWith("'")) {
    cleaned = cleaned.substring(0, cleaned.length - 1);
  }
  return cleaned.trim();
}

function defaultGetSupabase(): any {
  const rawSupabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const rawServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!rawSupabaseUrl || !rawServiceKey) return null;
  return createClient(cleanEnvValue(rawSupabaseUrl), cleanEnvValue(rawServiceKey));
}

export interface SessionReviewHandlerDeps {
  getSupabase?: () => any;
}

export function createSessionReviewHandler(deps: SessionReviewHandlerDeps = {}) {
  const getSupabase = deps.getSupabase ?? defaultGetSupabase;

  return async function handler(req: any, res: any) {
    if (req.method === "OPTIONS") {
      return res.status(200).end();
    }

    if (req.method !== "GET") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    const authHeader = req.headers?.["authorization"] || req.headers?.["Authorization"] || "";
    const token = String(authHeader).replace(/^Bearer\s+/i, "").trim();

    if (!token) {
      return res.status(401).json({
        error: "UNAUTHORIZED",
        message: "Missing authorization token.",
      });
    }

    const supabase = getSupabase();
    if (!supabase) {
      return res.status(503).json({
        error: "SERVICE_UNAVAILABLE",
        message: "Review service database unavailable.",
      });
    }

    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    const user = authData?.user;
    if (authError || !user) {
      return res.status(401).json({
        error: "UNAUTHORIZED",
        message: "Invalid or expired token.",
      });
    }

    const rawSessionId = String(req.query?.sessionId || "").trim();
    const rawKind = String(req.query?.kind || "").trim().toLowerCase();

    if (!rawSessionId) {
      return res.status(400).json({
        error: "INVALID_REQUEST",
        message: "Missing required query parameter: sessionId.",
      });
    }

    if (rawKind !== "drill" && rawKind !== "practice") {
      return res.status(400).json({
        error: "INVALID_REQUEST",
        message: "Invalid query parameter: kind must be 'drill' or 'practice'.",
      });
    }

    const kind: SessionReviewKind = rawKind;

    // Non-UUID session IDs cannot exist in quiz_sessions / training_sessions
    if (!UUID_RE.test(rawSessionId)) {
      return res.status(404).json({
        error: "NOT_FOUND",
        message: "Session not found.",
      });
    }

    try {
      const tableName = kind === "drill" ? "quiz_sessions" : "training_sessions";
      const selectColumns =
        kind === "drill"
          ? "id, user_id, correct_count, incorrect_count, unattempted_count, total_time_seconds, subject_stats, percentile, created_at"
          : "id, user_id, correct_count, incorrect_count, unattempted_count, total_time_seconds, subject_stats, created_at";

      const { data: session, error: sessionError } = await supabase
        .from(tableName)
        .select(selectColumns)
        .eq("id", rawSessionId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (sessionError) {
        console.error("[session-review] Session lookup error:", sessionError);
        return res.status(500).json({ error: "Failed to load session." });
      }

      // Strict ownership check: missing or owned by another user -> 404
      if (!session || session.user_id !== user.id) {
        return res.status(404).json({
          error: "NOT_FOUND",
          message: "Session not found.",
        });
      }

      const { data: attempts, error: attemptsError } = await supabase
        .from("question_attempts")
        .select(
          "question_id, selected_option, is_correct, time_spent_seconds, subject_category, created_at"
        )
        .eq("session_id", rawSessionId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: true });

      if (attemptsError) {
        console.error("[session-review] Attempts lookup error:", attemptsError);
        return res.status(500).json({ error: "Failed to load question attempts." });
      }

      const attemptList = Array.isArray(attempts) ? attempts : [];
      const questionIds = attemptList.map((row: any) => String(row.question_id));
      const hydratedMap = await hydrateQuestions(supabase, questionIds, { strictDb: false });

      const reviewItems: ReviewItem[] = attemptList.map((row: any) => {
        const qId = String(row.question_id);
        const hydrated = hydratedMap.get(qId);
        const selected = row.selected_option ? String(row.selected_option).trim().toUpperCase() : null;

        let verdict: ReviewVerdict;
        if (row.is_correct === true) {
          verdict = "correct";
        } else if (row.is_correct === false) {
          verdict = "wrong";
        } else if (selected && hydrated?.correctOption) {
          verdict = selected === hydrated.correctOption ? "correct" : "wrong";
        } else if (selected) {
          verdict = "wrong";
        } else {
          verdict = "blank";
        }

        return buildReviewItem({
          questionId: qId,
          hydrated,
          selectedOption: selected,
          verdict,
          timeSpentSeconds: Number(row.time_spent_seconds) || 0,
          fallbackSubject: row.subject_category,
        });
      });

      return res.status(200).json({
        sessionId: session.id,
        kind,
        createdAt: session.created_at,
        percentile: kind === "drill" ? Number(session.percentile || 0) : 0,
        stats: {
          correct: Number(session.correct_count || 0),
          incorrect: Number(session.incorrect_count || 0),
          unattempted: Number(session.unattempted_count || 0),
          totalTimeSeconds: Number(session.total_time_seconds || 0),
          subjectStats: session.subject_stats || {},
        },
        reviewItems,
      });
    } catch (err: any) {
      console.error("[session-review] Unexpected error:", err);
      return res.status(500).json({ error: err?.message || "An unexpected error occurred." });
    }
  };
}

export default createSessionReviewHandler();
