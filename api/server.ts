import "../server-lib/load-env.js";
import express from "express";
import { mountApiRoutes } from "../server-lib/routes.js";
import { getNoindexFallbackHtml } from "../server-lib/seo/bot-renderer.js";

const app = express();

// Mount shared SEO and serverless API route handlers
mountApiRoutes(app);

// Fallback route for unknown non-API requests rewritten to /api/server
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ success: false, error: 'Endpoint not found' });
  }
  const fallbackHtml = getNoindexFallbackHtml();
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
  return res.status(404).send(fallbackHtml);
});

// Centralized error handling middleware so uncaught exceptions never crash Vercel invocation
app.use((err: any, req: any, res: any, next: any) => {
  console.error('[api/server] Unhandled server error:', err);
  if (res.headersSent) return next(err);
  if (req.path.startsWith('/api/')) {
    return res.status(500).json({ success: false, error: 'Internal Server Error', message: err?.message || 'Unknown error' });
  }
  const fallbackHtml = getNoindexFallbackHtml();
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(500).send(fallbackHtml);
});

export default app;