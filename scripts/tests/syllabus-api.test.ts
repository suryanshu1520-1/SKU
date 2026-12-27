import test from 'node:test';
import assert from 'node:assert';
import express from 'express';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

import { handleUserSyllabusProgress } from '../../server-lib/syllabus/routes.js';

test('Syllabus Security Hardening - Authentication Invariants', async (t) => {
  const app = express();
  app.use(express.json());
  app.get('/api/me/syllabus-progress', handleUserSyllabusProgress);

  const server = app.listen(0);
  const port = (server.address() as any).port;

  t.after(() => {
    server.close();
  });

  // -------------------------------------------------------------------------
  // GET /api/me/syllabus-progress
  // -------------------------------------------------------------------------
  await t.test('GET /api/me/syllabus-progress rejects unauthenticated access with 401', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/me/syllabus-progress`);
    assert.strictEqual(res.status, 401);
    assert.ok(res.headers.get('cache-control')?.includes('no-store'));
    const body = await res.json();
    assert.strictEqual(body.success, false);
    assert.strictEqual(body.error, 'UNAUTHORIZED');
  });
});
