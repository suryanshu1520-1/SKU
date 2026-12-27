import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDailyEditionQuestions, resolveBriefMcq, type RawCurrentAffairsMcqRow } from '../../server-lib/daily-challenge.js';
import { dailyChallengeUrl } from '../../src/lib/dailyChallenge.js';

const ID = (n: number) => `${String(n).repeat(8)}-1111-4111-8111-${String(n).repeat(12)}`;

function row(n: number, extra: Partial<RawCurrentAffairsMcqRow> = {}): RawCurrentAffairsMcqRow {
  return {
    id: ID(n),
    affair_url: `https://example.org/${n}`,
    headline: `Story ${n}`,
    question: `Question ${n}?`,
    options: ['one', 'two', 'three', 'four'],
    subject: 'Polity',
    edition_date: '2026-12-26',
    ...extra,
  };
}

/** Just enough of the client to answer one filter at a time, and to remember what was asked. */
function client(tables: Record<string, Array<Record<string, unknown>>>) {
  const asked: string[] = [];
  return {
    asked,
    from(table: string) {
      let rows = tables[table] ?? [];
      const query = {
        select: (columns: string) => { asked.push(`${table}: ${columns}`); return query; },
        eq: (column: string, value: unknown) => { asked.push(`${table}.${column}`); rows = rows.filter((r) => r[column] === value); return query; },
        limit: () => query,
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
      };
      return query;
    },
  };
}

test('a drill opened from a brief starts with that brief’s own question, once', () => {
  const brief = row(3);
  const set = buildDailyEditionQuestions({ editionDate: '2026-12-27', count: 4, caRows: [row(1), row(2), brief], briefRow: brief, pyqPool: [] });
  assert.equal(set.questions[0].id, `ca_${ID(3)}`);
  assert.equal(set.questions.filter((q) => q.id === `ca_${ID(3)}`).length, 1);
  assert.equal(set.questions.length, 3);
  assert.deepEqual(set.brief, { matched: true });
  assert.doesNotMatch(JSON.stringify(set), /correct|explanation/i);
});

test('a brief with no question says so and gets the day’s set', () => {
  const day = buildDailyEditionQuestions({ editionDate: '2026-12-27', count: 4, caRows: [row(1), row(2)], pyqPool: [] });
  const set = buildDailyEditionQuestions({ editionDate: '2026-12-27', count: 4, caRows: [row(1), row(2)], briefRow: null, pyqPool: [] });
  assert.deepEqual(set.brief, { matched: false });
  assert.deepEqual(set.questions, day.questions);
  assert.equal(day.brief, undefined);
});

test('the brief’s question is found by link, then by exact headline, and never guessed', async () => {
  const db = client({ current_affairs_mcqs: [row(1), row(2)] as any, current_affairs: [{ id: ID(9), url: 'https://example.org/2', headline: 'Story 2' }] });
  assert.equal((await resolveBriefMcq(db, { articleUrl: 'https://example.org/1' }))?.id, ID(1));
  assert.equal((await resolveBriefMcq(db, { articleUrl: 'https://example.org/none', headline: 'Story 2' }))?.id, ID(2));
  assert.equal((await resolveBriefMcq(db, { articleId: ID(9) }))?.id, ID(2));
  assert.equal(await resolveBriefMcq(db, { headline: 'Story' }), null);
  assert.ok(db.asked.every((entry) => !/correct_index|explanation/.test(entry)));
});

test('the page asks for the brief it was opened from', () => {
  assert.equal(dailyChallengeUrl(), '/api/questions?mode=daily');
  assert.equal(dailyChallengeUrl({ articleId: 'a', url: 'https://x.org/?b=1', headline: 'A & B' }), '/api/questions?mode=daily&articleId=a&articleUrl=https%3A%2F%2Fx.org%2F%3Fb%3D1&headline=A+%26+B');
});
