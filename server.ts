import "./server-lib/load-env.js";
import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import rateLimit from "express-rate-limit";
import scrapeHandler from "./server-lib/cron/scrape.js";
import newsdataHandler from "./server-lib/cron/newsdata.js";
import syncFeedHandler from "./server-lib/sync-feed.js";
import trainingQuestionsHandler from "./server-lib/training-questions.js";
import createRazorpayOrderHandler from "./server-lib/create-razorpay-order.js";
import verifyPaymentHandler from "./server-lib/verify-payment.js";
import userLimitsHandler from "./server-lib/user-limits.js";
import explanationHandler from "./server-lib/explanation.js";
import questionsHandler from "./server-lib/questions.js";
import submitQuizHandler from "./server-lib/submit-quiz.js";
import bookmarkHandler from "./server-lib/bookmark.js";
import { handleGetRebase, handlePostRebaseAck } from "./server-lib/rebase.js";
import { analyticsRouter } from "./server-lib/analytics/routes.js";
import { syllabusRouter, handleUserSyllabusProgress } from "./server-lib/syllabus/routes.js";
import { seoRouter } from "./server-lib/seo/routes.js";
import { intelligenceRouter } from "./server-lib/news/routes.js";
import { policyRadarHandler } from "./server-lib/policy-radar.js";
import {
  radarV2Handler,
  radarV2ByDispatchHandler,
  radarV2AuthoritiesHandler,
  radarV2BossMcqCheckHandler,
} from "./server-lib/policy-radar-v2.js";
import {
  examCatalogHandler,
  examStartHandler,
  examActiveHandler,
  examCheckpointHandler,
  examSubmitHandler,
  examAttemptsHandler,
  examResultHandler,
} from "./server-lib/exam/handlers.js";
import {
  pyqYearsHandler,
  pyqSessionHandler,
  pyqRevealHandler,
  pyqGradeHandler,
} from "./server-lib/pyq-session.js";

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

const rawSupabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const rawSupabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const rawSupabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

if (!rawSupabaseUrl || !rawSupabaseKey || !rawSupabaseAnonKey) {
  throw new Error("CRITICAL_ENVIRONMENT_FAULT: Supabase environment variables (URL, SERVICE_ROLE_KEY, ANON_KEY) missing.");
}

const supabaseServer = createClient(cleanEnvValue(rawSupabaseUrl), cleanEnvValue(rawSupabaseKey));
const supabaseAnon = createClient(cleanEnvValue(rawSupabaseUrl), cleanEnvValue(rawSupabaseAnonKey));

// Local file cache disabled to match Vercel serverless behavior

function generateFallbackInsights(stats: any): any {
  const incorrect = stats?.incorrect || 0;
  const unattempted = stats?.unattempted || 0;
  const subStats = stats?.subjectStats || {};
  
  let poorestSubject = "Polity and Constitutional constructs";
  let poorestPct = 100;
  
  for (const [sub, data] of Object.entries(subStats) as [string, any][]) {
    if (data.total > 0) {
      const pct = (data.correct / data.total) * 100;
      if (pct < poorestPct) {
        poorestPct = pct;
        poorestSubject = sub;
      }
    }
  }
  
  // Shown when the AI is unavailable, so it only says what the numbers themselves show.
  const tips: string[] = [];
  if (poorestPct < 100) tips.push(`- **Revise ${poorestSubject} first.** You got ${Math.round(poorestPct)}% of it right, your lowest subject in this test.`);
  if (incorrect > 0) tips.push(`- **Wrong answers cost you ${(incorrect * 0.66).toFixed(2)} marks.** Guess only when you can rule out two options.`);
  if (unattempted > 0) tips.push(`- **You left ${unattempted} blank.** Mark the ones you could narrow down and come back to them before you finish.`);
  if (tips.length === 0) tips.push('- **Nothing went wrong here.** Try a longer paper, or a subject you see less often.');

  return {
    writtenByAi: false,
    overallInsights: tips.join('\n'),
    subjectInsights: {}
  };
}

async function generateContentWithRetry(aiClient: any, params: any, maxRetries = 3, initialDelay = 1000) {
  let attempt = 0;
  const originalModel = params.model || "gemini-3.5-flash";
  const modelsToTry = [originalModel, "gemini-3.1-flash-lite"];

  for (const modelName of modelsToTry) {
    attempt = 0;
    while (attempt < maxRetries) {
      try {
        const payload = { ...params, model: modelName };
        return await aiClient.models.generateContent(payload);
      } catch (error: any) {
        attempt++;
        const isRetryable = error.status === 429 || error.status === 503 || 
                            error.message?.includes('429') || error.message?.includes('503') ||
                            error.message?.toLowerCase().includes('unavailable') ||
                            error.message?.toLowerCase().includes('demand') ||
                            error.message?.toLowerCase().includes('resource_exhausted') ||
                            error.message?.toLowerCase().includes('exhausted');
        if (isRetryable) {
          if (attempt < maxRetries) {
            const delay = initialDelay * Math.pow(2, attempt - 1);
            console.log(`[info] Gemini API experiencing high traffic on ${modelName}. Re-attempting in ${delay}ms... (Attempt ${attempt}/${maxRetries})`);
            await new Promise(resolve => setTimeout(resolve, delay));
          } else if (modelName !== modelsToTry[modelsToTry.length - 1]) {
            console.log(`[info] ${modelName} retries exhausted due to high traffic. Switching fallback to ${modelsToTry[modelsToTry.length - 1]}...`);
            break;
          } else {
            throw error;
          }
        } else {
          throw error;
        }
      }
    }
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '512kb' }));

  // Initialization of Gemini AI client
  // Wait until it's actually used to fail if there's no API key
  let ai: GoogleGenAI | null = null;
  const getAI = () => {
    if (!ai) {
      if (!process.env.GEMINI_API_KEY) {
        return null;
      }
      ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
    }
    return ai;
  };

  // Rate limiters
  const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5,
    message: { error: "Too many registration attempts. Please try again later." },
    standardHeaders: true,
    legacyHeaders: false,
  });

  // Dynamic SEO routes (sitemaps & crawler prerendering)
  app.use(seoRouter);

  // API routes FIRST
  app.get("/api/cron/scrape", scrapeHandler);
  app.post("/api/cron/scrape", scrapeHandler);
  app.get("/api/cron/newsdata", newsdataHandler);
  app.post("/api/cron/newsdata", newsdataHandler);
  app.get("/api/user-limits", userLimitsHandler);
  app.post("/api/sync-feed", syncFeedHandler);
  app.post("/api/training-questions", trainingQuestionsHandler);
  app.post("/api/create-razorpay-order", createRazorpayOrderHandler);
  app.post("/api/verify-payment", verifyPaymentHandler);
  app.get("/api/rebase", handleGetRebase);
  app.post("/api/rebase/ack", handlePostRebaseAck);
  app.use("/api/analytics", analyticsRouter);
  app.use("/api/syllabus", syllabusRouter);
  app.use("/api/intelligence", intelligenceRouter);
  app.get("/api/me/syllabus-progress", handleUserSyllabusProgress);
  app.get("/api/questions", questionsHandler);
  app.post("/api/submit-quiz", submitQuizHandler);
  app.all("/api/bookmark", bookmarkHandler);
  app.get("/api/policy-radar", policyRadarHandler);
  app.get("/api/policy-radar/v2", radarV2Handler);
  app.get("/api/policy-radar/v2/by-dispatch", radarV2ByDispatchHandler);
  app.get("/api/policy-radar/v2/authorities", radarV2AuthoritiesHandler);
  app.post("/api/policy-radar/v2/boss-mcq/:id/check", radarV2BossMcqCheckHandler);

  app.get("/api/exam/catalog", examCatalogHandler);
  app.post("/api/exam/start", examStartHandler);
  app.get("/api/exam/active", examActiveHandler);
  app.post("/api/exam/checkpoint", examCheckpointHandler);
  app.post("/api/exam/submit", examSubmitHandler);
  app.get("/api/exam/attempts", examAttemptsHandler);
  app.get("/api/exam/result", examResultHandler);

  app.get("/api/pyq-session/years", pyqYearsHandler);
  app.get("/api/pyq-session", pyqSessionHandler);
  app.post("/api/pyq-session", pyqSessionHandler);
  app.post("/api/pyq-session/reveal", pyqRevealHandler);
  app.post("/api/pyq-session/grade", pyqGradeHandler);

  app.post("/api/auth/register", registerLimiter, async (req, res) => {
    const { email, password, name } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required credentials." });
    }

    try {
      const emailLower = email.toLowerCase().trim();

      // Create confirmed user using Supabase Admin Auth with email_confirm: true to skip confirmation emails entirely
      const { data, error } = await supabaseServer.auth.admin.createUser({
        email: emailLower,
        password: password,
        email_confirm: true,
        user_metadata: {
          name: name || emailLower.split('@')[0]
        }
      });

      if (error) {
        return res.status(422).json({ error: error.message });
      }

      return res.json({ 
        success: true, 
        user: {
          id: data.user?.id,
          email: data.user?.email,
          name: data.user?.user_metadata?.name
        }
      });
    } catch (err: any) {
      console.error("Registration process exception:", err);
      return res.status(500).json({ error: err.message || "An unexpected error occurred during profile registration." });
    }
  });

  app.post("/api/insights", async (req, res) => {
    const { stats } = req.body;
    try {
      const aiClient = getAI();
      if (!aiClient) {
        console.warn("GEMINI_API_KEY not configured. Using fallback.");
        return res.json({ insights: generateFallbackInsights(stats) });
      }
      const response = await generateContentWithRetry(aiClient, {
        model: "gemini-3.5-flash",
        contents: `You are an expert tutor and testing diagnostician. Provide a concise, highly insightful performance analysis based on the player's testing performance data.

Here is their performance data:
${JSON.stringify(stats, null, 2)}

Provide up to 3 bullet points with a brief sentence giving conceptual explanations of the specific subject matter areas they need to focus on, and how they relate or matter. Use an objective, encouraging, and highly intelligent tone. 

You MUST return your response as a JSON object with exactly two keys:
1. "overallInsights": A markdown string containing the 3 bullet points (no intro/outro).
2. "subjectInsights": An object mapping each subject name (e.g. "Geography") to a 1-2 sentence personalized feedback string focusing on what they missed (based on the missedQuestions arrays).

Return ONLY valid JSON. Do not wrap in markdown \`\`\`json block.`,
      });
      
      try {
        let text = response.text.trim();
        if (text.startsWith('\`\`\`json')) text = text.slice(7);
        if (text.startsWith('\`\`\`')) text = text.slice(3);
        if (text.endsWith('\`\`\`')) text = text.slice(0, -3);
        const parsed = JSON.parse(text);
        res.json({ insights: parsed });
      } catch (parseErr) {
        console.warn("Failed to parse Gemini JSON:", response.text);
        res.json({ insights: { overallInsights: response.text, subjectInsights: {} } });
      }
    } catch (error: any) {
      console.error("Gemini API Error:", error);
      res.json({ insights: generateFallbackInsights(stats) });
    }
  });

  app.post("/api/explanation", explanationHandler);

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
