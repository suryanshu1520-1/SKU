import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRIEF_MCQ_SELECT,
  fetchArticleMcq,
  gradeBriefMcq,
  type McqLookupClient,
} from '../../src/lib/brief-mcq.js';
import { buildCurrentAffairsPracticeLaunch } from '../../src/lib/practice-launch.js';
import { classifyArticle } from '../../src/lib/article-classification.js';

interface RecordedQuery {
  table: string;
  select: string;
  column: string;
  value: string;
}

function createMockMcqClient(
  responses: Record<string, { data: unknown; error: unknown }>,
): { client: McqLookupClient; queries: RecordedQuery[] } {
  const queries: RecordedQuery[] = [];
  const client: McqLookupClient = {
    from(table: string) {
      return {
        select(columns: string) {
          return {
            eq(column: string, value: string) {
              queries.push({ table, select: columns, column, value });
              return {
                limit(_count: number) {
                  return {
                    async maybeSingle() {
                      return responses[`${column}:${value}`] ?? { data: null, error: null };
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };
  return { client, queries };
}

test('BRIEF_MCQ_SELECT never exposes correct_index', () => {
  assert.equal(/\bcorrect_index\b/i.test(BRIEF_MCQ_SELECT), false);
  assert.match(BRIEF_MCQ_SELECT, /\bid\b/);
  assert.match(BRIEF_MCQ_SELECT, /\bquestion\b/);
  assert.match(BRIEF_MCQ_SELECT, /\boptions\b/);
});

test('fetchArticleMcq matches by affair_url first without calling headline fallback', async () => {
  const url = 'https://pib.gov.in/PressReleasePage.aspx?PRID=200001';
  const headline = 'RBI maintains repo rate under liquidity framework';
  const row = {
    id: 'mcq-1',
    affair_url: url,
    headline,
    question: 'Consider the following statements regarding the Standing Deposit Facility:',
    options: ['1 only', '2 only', 'Both 1 and 2', 'Neither 1 nor 2'],
    subject: 'Economy',
  };
  const { client, queries } = createMockMcqClient({
    [`affair_url:${url}`]: { data: row, error: null },
  });

  const result = await fetchArticleMcq(client, { url, headline });
  assert.deepEqual(result, row);
  assert.equal(queries.length, 1);
  assert.equal(queries[0].table, 'current_affairs_mcqs');
  assert.equal(queries[0].column, 'affair_url');
  assert.equal(queries[0].select, BRIEF_MCQ_SELECT);
});

test('fetchArticleMcq falls back to headline when affair_url has no row', async () => {
  const url = 'https://pib.gov.in/PressReleasePage.aspx?PRID=200002';
  const headline = 'ISRO completes SpaDeX autonomous docking trial';
  const row = {
    id: 'mcq-2',
    affair_url: 'https://pib.gov.in/other-url',
    headline,
    question: 'Which statement best describes SpaDeX?',
    options: ['Orbital docking mission', 'Lunar rover', 'Solar probe', 'Weather buoy'],
    subject: 'Science & Technology',
  };
  const { client, queries } = createMockMcqClient({
    [`affair_url:${url}`]: { data: null, error: null },
    [`headline:${headline}`]: { data: row, error: null },
  });

  const result = await fetchArticleMcq(client, { url, headline });
  assert.deepEqual(result, row);
  assert.equal(queries.length, 2);
  assert.equal(queries[0].column, 'affair_url');
  assert.equal(queries[1].column, 'headline');
});

test('fetchArticleMcq returns null when no matching MCQ exists (no unrelated fallback)', async () => {
  const { client, queries } = createMockMcqClient({});
  const result = await fetchArticleMcq(client, {
    url: 'https://pib.gov.in/missing',
    headline: 'Article with has_quiz true but missing row',
  });
  assert.equal(result, null);
  assert.equal(queries.length, 2);
});

test('gradeBriefMcq posts ca_<id> to /api/explanation and parses marking', async () => {
  let receivedUrl = '';
  let receivedBody = '';
  const result = await gradeBriefMcq('42', async (input, init) => {
    receivedUrl = String(input);
    receivedBody = String(init?.body || '');
    return new Response(
      JSON.stringify({ correct_option: 'b', explanation: 'Statement 2 is correct.' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  });

  assert.equal(receivedUrl, '/api/explanation');
  assert.deepEqual(JSON.parse(receivedBody), { questionId: 'ca_42' });
  assert.deepEqual(result, {
    ok: true,
    marking: { correct_option: 'B', explanation: 'Statement 2 is correct.' },
  });
});

test('gradeBriefMcq classifies 401 as auth error and 500/network as retryable error', async () => {
  const authRes = await gradeBriefMcq('42', async () => new Response('', { status: 401 }));
  assert.deepEqual(authRes, { ok: false, reason: 'auth' });

  const serverRes = await gradeBriefMcq('42', async () => new Response('', { status: 500 }));
  assert.deepEqual(serverRes, { ok: false, reason: 'network' });

  const netRes = await gradeBriefMcq('42', async () => {
    throw new Error('offline');
  });
  assert.deepEqual(netRes, { ok: false, reason: 'network' });
});

test('buildCurrentAffairsPracticeLaunch routes classified syllabus nodeId to topic_drill', () => {
  const classification = classifyArticle({
    source: 'RBI',
    headline: 'RBI announces variable rate reverse repo auction for banking liquidity',
    summary: { bullets: ['Reserve Bank of India conducted VRRR to manage banking liquidity.'] },
  });
  assert.ok(classification.primary?.nodeId);

  const launch = buildCurrentAffairsPracticeLaunch(
    classification.primary.nodeId,
    `${classification.primary.paper} · ${classification.primary.topic}`,
  );
  assert.equal(launch.config.mode, 'topic_drill');
  assert.equal(launch.config.targetId, classification.primary.nodeId);
  assert.equal(launch.pillar.id, classification.primary.nodeId);
  assert.equal(launch.config.originTab, 'tracker');
});

test('buildCurrentAffairsPracticeLaunch falls back to daily_brief for CURRENT_AFFAIRS or missing tag', () => {
  for (const tag of [undefined, '', 'CURRENT_AFFAIRS', 'current_affairs']) {
    const launch = buildCurrentAffairsPracticeLaunch(tag);
    assert.equal(launch.config.mode, 'daily_brief');
    assert.equal(launch.config.targetId, 'CURRENT_AFFAIRS');
    assert.equal(launch.pillar.id, 'CURRENT_AFFAIRS');
  }
});

test('buildCurrentAffairsPracticeLaunch preserves classified topicLabel and nodeId for BriefPracticeRequest', () => {
  const classification = classifyArticle({
    source: 'PIB',
    headline: 'ISRO completes SpaDeX autonomous space docking trial',
    summary: { bullets: ['ISRO achieved orbital docking under the SpaDeX mission.'] },
  });
  assert.equal(classification.primary?.nodeId, 'GS3.SCI.SPACE');
  assert.equal(classification.primary?.topic, 'Space & technology');

  const launch = buildCurrentAffairsPracticeLaunch({
    nodeId: classification.primary.nodeId,
    topicLabel: classification.primary.topic,
    affair_url: 'https://pib.gov.in/spadex',
    headline: 'ISRO completes SpaDeX autonomous space docking trial',
    has_quiz: false,
  });

  assert.equal(launch.config.mode, 'topic_drill');
  assert.equal(launch.config.targetId, 'GS3.SCI.SPACE');
  assert.equal(launch.config.title, 'Space & technology drill');
  assert.equal(launch.pillar.id, 'GS3.SCI.SPACE');
  assert.equal(launch.pillar.title, 'Space & technology');
  assert.equal(launch.config.originTab, 'tracker');
});

test('buildCurrentAffairsPracticeLaunch falls back to CURRENT_AFFAIRS for GS4.ETH and unclassified briefs', () => {
  const ethics = classifyArticle({
    source: 'PIB',
    headline: 'Ethics and integrity framework for public probity',
    summary: { bullets: ['Guidelines on conflict of interest and moral philosophy.'] },
  });
  assert.equal(ethics.primary?.nodeId, 'GS4.ETH');

  const ethicsLaunch = buildCurrentAffairsPracticeLaunch({
    nodeId: ethics.primary.nodeId,
    topicLabel: ethics.primary.topic,
    affair_url: 'https://pib.gov.in/ethics',
    headline: 'Ethics and integrity framework for public probity',
    has_quiz: false,
  });
  assert.equal(ethicsLaunch.config.mode, 'daily_brief');
  assert.equal(ethicsLaunch.config.targetId, 'CURRENT_AFFAIRS');
  assert.equal(ethicsLaunch.pillar.id, 'CURRENT_AFFAIRS');

  const ethicsStringLaunch = buildCurrentAffairsPracticeLaunch('GS4.ETH', 'Ethics & integrity');
  assert.equal(ethicsStringLaunch.config.mode, 'daily_brief');
  assert.equal(ethicsStringLaunch.config.targetId, 'CURRENT_AFFAIRS');

  const ethicsWithQuizLaunch = buildCurrentAffairsPracticeLaunch({
    nodeId: 'GS4.ETH',
    topicLabel: 'Ethics & integrity',
    affair_url: 'https://pib.gov.in/ethics-quiz',
    headline: 'Ethics and integrity framework',
    has_quiz: true,
  });
  assert.equal(ethicsWithQuizLaunch.config.mode, 'daily_brief');
  assert.equal(ethicsWithQuizLaunch.config.targetId, 'CURRENT_AFFAIRS');
  assert.equal(ethicsWithQuizLaunch.config.articleRef?.nodeId, 'CURRENT_AFFAIRS');

  const unclassified = classifyArticle({
    source: 'PIB',
    headline: 'Weekly schedule notice',
    summary: { bullets: ['Routine timetable update for the coming week.'] },
  });
  assert.equal(unclassified.primary, null);

  const unclassifiedLaunch = buildCurrentAffairsPracticeLaunch(unclassified.primary?.nodeId);
  assert.equal(unclassifiedLaunch.config.mode, 'daily_brief');
  assert.equal(unclassifiedLaunch.config.targetId, 'CURRENT_AFFAIRS');
});
