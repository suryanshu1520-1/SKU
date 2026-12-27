import express, { type Express, type RequestHandler } from "express";
import rateLimit from "express-rate-limit";
import { visitorKey } from "./visitor-ip.js";
import bookmarkHandler from "./bookmark.js";
import explanationHandler from "./explanation.js";
import insightsHandler from "./insights.js";
import questionsHandler from "./questions.js";
import { checkDailyChallengeAnswerHandler } from "./daily-challenge.js";
import currentAffairsQuizHandler from "./current-affairs-quiz.js";
import submitQuizHandler from "./submit-quiz.js";
import sessionReviewHandler from "./session-review.js";
import { pyqYearsHandler, pyqSessionHandler, pyqRevealHandler } from "./pyq-session.js";
import syncFeedHandler from "./sync-feed.js";
import trainingQuestionsHandler from "./training-questions.js";
import mistakesHandler from "./mistakes.js";
import registerHandler from "./auth/register.js";
import scrapeHandler from "./cron/scrape.js";
import internalWorkerHandler from "./internal/worker.js";
import newsdataHandler from "./cron/newsdata.js";
import resetLeaderboardHandler from "./cron/reset-leaderboard.js";
import createRazorpayOrderHandler from "./create-razorpay-order.js";
import verifyPaymentHandler from "./verify-payment.js";
import userLimitsHandler from "./user-limits.js";
import { handleGetRebase, handlePostRebaseAck } from "./rebase.js";
import policyRadarHandler from "./policy-radar.js";
import {
  radarV2Handler,
  radarV2ByDispatchHandler,
  radarV2AuthoritiesHandler,
  radarV2BossMcqCheckHandler,
} from "./policy-radar-v2.js";
import { analyticsRouter } from "./analytics/routes.js";
import { syllabusRouter, handleUserSyllabusProgress } from "./syllabus/routes.js";
import { seoRouter } from "./seo/routes.js";
import { intelligenceRouter } from "./news/routes.js";
import {
  examCatalogHandler,
  examStartHandler,
  examActiveHandler,
  examCheckpointHandler,
  examSubmitHandler,
  examAttemptsHandler,
  examResultHandler,
} from "./exam/handlers.js";

export interface MountApiRoutesOptions {
  registerMiddleware?: RequestHandler | RequestHandler[];
}

export function mountApiRoutes(app: Express, options: MountApiRoutesOptions = {}): void {
  app.use(express.json({ limit: '512kb' }));

  // Mount dynamic SEO routes (sitemaps & crawler prerendering)
  app.use(seoRouter);

  const registerMiddleware = options.registerMiddleware
    ? Array.isArray(options.registerMiddleware)
      ? options.registerMiddleware
      : [options.registerMiddleware]
    : [];

  // A ceiling per visitor, not per server. Behind Vercel every request arrives from the proxy, so
  // counting by socket address would put all visitors in one bucket and lock everyone out together.
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: visitorKey,
    // Scheduled jobs carry their own secret and must never be turned away.
    skip: (req) => req.path.startsWith("/cron/") || req.path.startsWith("/internal/"),
    message: { success: false, error: "RATE_LIMITED", message: "Too many requests. Please wait a few minutes and try again." },
    validate: { xForwardedForHeader: false },
  });
  app.use("/api", apiLimiter);

  // Mount shared API route handlers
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
  app.get("/api/current-affairs-quiz", currentAffairsQuizHandler);
  app.post("/api/daily-challenge/check", checkDailyChallengeAnswerHandler);
  app.post("/api/submit-quiz", submitQuizHandler);
  app.get("/api/session-review", sessionReviewHandler);
  app.post("/api/sync-feed", syncFeedHandler);
  app.get("/api/internal/worker", internalWorkerHandler);
  app.post("/api/training-questions", trainingQuestionsHandler);
  app.get("/api/mistakes", mistakesHandler);
  app.post("/api/auth/register", ...registerMiddleware, registerHandler);
  app.post("/api/create-razorpay-order", createRazorpayOrderHandler);
  app.post("/api/verify-payment", verifyPaymentHandler);
  app.get("/api/user-limits", userLimitsHandler);
  app.get("/api/rebase", handleGetRebase);
  app.post("/api/rebase/ack", handlePostRebaseAck);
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

  app.use("/api/analytics", analyticsRouter);
  app.use("/api/syllabus", syllabusRouter);
  app.use("/api/intelligence", intelligenceRouter);
  app.get("/api/me/syllabus-progress", handleUserSyllabusProgress);
}
