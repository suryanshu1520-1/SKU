import "../server-lib/load-env.js";
import express from "express";
import { mountApiRoutes } from "../server-lib/routes.js";
import { getBaseHtml } from "../server-lib/seo/bot-renderer.js";

const app = express();

// Mount shared SEO and serverless API route handlers
mountApiRoutes(app);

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