import "../server-lib/load-env.js";
import express from "express";
import bookmarkHandler from "../server-lib/bookmark.js";
import explanationHandler from "../server-lib/explanation.js";
import insightsHandler from "../server-lib/insights.js";
import questionsHandler from "../server-lib/questions.js";
import submitQuizHandler from "../server-lib/submit-quiz.js";
import syncFeedHandler from "../server-lib/sync-feed.js";
import trainingQuestionsHandler from "../server-lib/training-questions.js";
import registerHandler from "../server-lib/auth/register.js";
import scrapeHandler from "../server-lib/cron/scrape.js";
import internalWorkerHandler from "../server-lib/internal/worker.js";
import newsdataHandler from "../server-lib/cron/newsdata.js";
import resetLeaderboardHandler from "../server-lib/cron/reset-leaderboard.js";
import createRazorpayOrderHandler from "../server-lib/create-razorpay-order.js";
import verifyPaymentHandler from "../server-lib/verify-payment.js";
import userLimitsHandler from "../server-lib/user-limits.js";
import policyRadarHandler from "../server-lib/policy-radar.js";
import {
  radarV2Handler,
  radarV2ByDispatchHandler,
  radarV2AuthoritiesHandler,
  radarV2BossMcqCheckHandler,
} from "../server-lib/policy-radar-v2.js";

import { analyticsRouter } from "../server-lib/analytics/routes.js";
import { syllabusRouter, handleUserSyllabusProgress } from "../server-lib/syllabus/routes.js";
import { seoRouter } from "../server-lib/seo/routes.js";
import { intelligenceRouter } from "../server-lib/news/routes.js";
import { getBaseHtml } from "../server-lib/seo/bot-renderer.js";
import {
  examCatalogHandler,
  examStartHandler,
  examActiveHandler,
  examCheckpointHandler,
  examSubmitHandler,
  examAttemptsHandler,
  examResultHandler,
} from "../server-lib/exam/handlers.js";
import {
  pyqYearsHandler,
  pyqSessionHandler,
  pyqRevealHandler,
  pyqGradeHandler,
} from "../server-lib/pyq-session.js";

const app = express();
app.use(express.json({ limit: '512kb' }));

// Mount dynamic SEO routes (sitemaps & crawler prerendering)
app.use(seoRouter);

// Mount verified serverless API route handlers
app.get("/api/cron/scrape", scrapeHandler);
app.post("/api/cron/scrape", scrapeHandler);
app.get("/api/cron/newsdata", newsdataHandler);
app.post("/api/cron/newsdata", newsdataHandler);
app.get("/api/cron/reset-leaderboard", resetLeaderboardHandler);
app.post("/api/cron/reset-leaderboard", resetLeaderboardHandler);

app.all("/api/bookmark", bookmarkHandler);
app.post("/api/explanation", explanationHandler);
app.post("/api/insights", insightsHandler);
app.get("/api/questions", questionsHandler);
app.post("/api/submit-quiz", submitQuizHandler);
app.post("/api/sync-feed", syncFeedHandler);
app.get("/api/internal/worker", internalWorkerHandler);
app.post("/api/training-questions", trainingQuestionsHandler);
app.post("/api/auth/register", registerHandler);
app.post("/api/create-razorpay-order", createRazorpayOrderHandler);
app.post("/api/verify-payment", verifyPaymentHandler);
app.get("/api/user-limits", userLimitsHandler);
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

app.use("/api/analytics", analyticsRouter);
app.use("/api/syllabus", syllabusRouter);
app.use("/api/intelligence", intelligenceRouter);
app.get("/api/me/syllabus-progress", handleUserSyllabusProgress);

// Fallback route for SPA pages that were rewritten by vercel.json (e.g. /intelligence, /observatory, etc.)
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ success: false, error: 'Endpoint not found' });
  }
  const baseHtml = getBaseHtml();
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).send(baseHtml);
});

// Centralized error handling middleware so uncaught exceptions never crash Vercel invocation
app.use((err: any, req: any, res: any, next: any) => {
  console.error('[api/server] Unhandled server error:', err);
  if (res.headersSent) return next(err);
  if (req.path.startsWith('/api/')) {
    return res.status(500).json({ success: false, error: 'Internal Server Error', message: err?.message || 'Unknown error' });
  }
  const baseHtml = getBaseHtml();
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).send(baseHtml);
});

export default app;