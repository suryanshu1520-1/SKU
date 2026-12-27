import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import createOrder, { supportOrder } from '../../server-lib/create-razorpay-order.js';
import verifyPayment from '../../server-lib/verify-payment.js';
import {
  SUPPORT_DEFAULT,
  SUPPORT_EMAIL,
  SUPPORT_MAX,
  SUPPORT_MIN,
  SUPPORT_OPEN,
  SUPPORT_RECEIPT_STORAGE_KEY,
  SUPPORT_SUGGESTED,
  buildQuestionReport,
  copyTextSafely,
  parseSupportAmount,
  readSupportReceipt,
  saveSupportReceipt,
} from '../../src/lib/support.js';
import SupportTark, { createSupportCheckoutHandlers, type SupportMessage } from '../../src/components/SupportTark.js';
import { HelpDialogContent } from '../../src/components/HelpDialog.js';
import Dock from '../../src/components/shell/Dock.js';
import TopBar from '../../src/components/shell/TopBar.js';
import Landing from '../../src/components/Landing.js';
import { Settings } from '../../src/components/profile/Settings.js';
import { DrillScreen } from '../../src/components/arena/DrillScreen.js';
import { BookletItem } from '../../src/components/exam/BookletItem.js';
import { DEFAULT_PREFERENCES } from '../../src/lib/candidatePreferences.js';
import type { Question } from '../../src/types.js';

const SECRET = 'not-a-real-secret';
const KEYS = ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'] as const;
const saved = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));

beforeEach(() => {
  process.env.RAZORPAY_KEY_ID = 'rzp_test_unit';
  process.env.RAZORPAY_KEY_SECRET = SECRET;
});
afterEach(() => {
  for (const key of KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

async function call(handler: (req: any, res: any) => unknown, body: unknown, method = 'POST') {
  const result: { status: number; body: any } = { status: 0, body: undefined };
  const res = {
    status(code: number) { result.status = code; return res; },
    json(value: unknown) { result.body = value; return res; },
    end() { return res; },
  };
  await handler({ method, body, headers: {} }, res);
  return result;
}

test('only whole rupees within the limits are accepted', () => {
  for (const good of [SUPPORT_MIN, SUPPORT_MAX, '25', ' 399 ', ...SUPPORT_SUGGESTED, SUPPORT_DEFAULT]) assert.equal(parseSupportAmount(good), Number(good));
  for (const bad of [0, -399, 9, SUPPORT_MAX + 1, 10.5, NaN, Infinity, '', '1e3', '0x10', '399.00', '-50', null, undefined, true, [399], { amount: 399 }]) assert.equal(parseSupportAmount(bad), null, String(bad));
});

test('Razorpay is asked for paise, on an order marked as support', () => {
  const order = supportOrder(25);
  assert.equal(order.amount, 2500);
  assert.equal(order.currency, 'INR');
  assert.deepEqual(order.notes, { purpose: 'support' });
  assert.ok(order.receipt.length <= 40);
});

test('an amount outside the limits never reaches Razorpay', async () => {
  for (const amount of [1, 9, SUPPORT_MAX + 1, 'abc', null, -10]) {
    const result = await call(createOrder, { amount });
    assert.equal(result.status, SUPPORT_OPEN ? 400 : 503);
    assert.match(result.body.error, SUPPORT_OPEN ? /₹10 to ₹50,000/ : /not open yet/);
  }
});

test('while contributions are closed, no amount opens a payment', { skip: SUPPORT_OPEN }, async () => {
  for (const amount of [SUPPORT_MIN, SUPPORT_DEFAULT, SUPPORT_MAX]) {
    const result = await call(createOrder, { amount });
    assert.equal(result.status, 503);
    assert.match(result.body.error, /not open yet\. Nothing was charged/);
  }
});

test('a page from before the change cannot sell a seat', async () => {
  const result = await call(createOrder, { userId: 'someone' });
  assert.equal(result.status, 400);
  assert.match(result.body.error, /free for everyone/);
});

test('missing keys stop both steps without a charge', async () => {
  delete process.env.RAZORPAY_KEY_SECRET;
  assert.equal((await call(createOrder, { amount: 399 })).status, 503);
  assert.equal((await call(verifyPayment, { razorpay_payment_id: 'pay_1', razorpay_order_id: 'order_1', razorpay_signature: 'x' })).status, 503);
});

test('a payment is confirmed only with the right signature', async () => {
  const signature = createHmac('sha256', SECRET).update('order_1|pay_1').digest('hex');
  const payment = { razorpay_payment_id: 'pay_1', razorpay_order_id: 'order_1', razorpay_signature: signature };
  const good = await call(verifyPayment, payment);
  assert.equal(good.status, 200);
  assert.deepEqual(good.body, { success: true, payment_id: 'pay_1' });
  assert.equal((await call(verifyPayment, { ...payment, razorpay_payment_id: 'pay_2' })).status, 400);
  assert.equal((await call(verifyPayment, { ...payment, razorpay_signature: 'short' })).status, 400);
  assert.equal((await call(verifyPayment, { ...payment, razorpay_signature: undefined })).status, 400);
  assert.equal((await call(verifyPayment, payment, 'GET')).status, 405);
});

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

test('payment.failed resets paying state and sets an error message', () => {
  let paying = true;
  let message: SupportMessage | null = null;
  const handlers = createSupportCheckoutHandlers({
    amount: 399,
    verify: async () => ({ ok: true }),
    setPaying: (next) => {
      paying = next;
    },
    setMessage: (next) => {
      message = next;
    },
  });

  handlers.onFailed();

  assert.equal(paying, false);
  assert.equal(message?.tone, 'bad');
  assert.match(message?.text ?? '', /did not go through/i);
});

test('verified checkout displays razorpay_payment_id, links to /refund, and persists receipt in localStorage', async () => {
  const prevStorage = (globalThis as any).localStorage;
  const memStorage = createMemoryStorage();
  (globalThis as any).localStorage = memStorage;

  try {
    let paying = true;
    let message: SupportMessage | null = null;
    const now = Date.now();
    const handlers = createSupportCheckoutHandlers({
      amount: 399,
      verify: async (payment) => ({ ok: true, paymentId: payment.razorpay_payment_id }),
      setPaying: (next) => {
        paying = next;
      },
      setMessage: (next) => {
        message = next;
      },
      now: () => now,
    });

    await handlers.handler({
      razorpay_payment_id: 'pay_verified_987',
      razorpay_order_id: 'order_987',
      razorpay_signature: 'sig_987',
    });

    assert.equal(paying, false);
    assert.equal(message?.tone, 'good');
    assert.equal(message?.tone === 'good' ? message.paymentId : '', 'pay_verified_987');

    const stored = readSupportReceipt(now + 1000);
    assert.deepEqual(stored, {
      payment_id: 'pay_verified_987',
      amount: 399,
      timestamp: now,
    });

    // Receipts outside the 7-day refund window are not surfaced.
    assert.equal(readSupportReceipt(now + 8 * 24 * 60 * 60 * 1000), null);

    // Rendered verified success notice shows razorpay_payment_id, Copy ID button, and /refund link.
    const html = renderToStaticMarkup(React.createElement(SupportTark, { initialMessage: message }));
    assert.match(html, /pay_verified_987/);
    assert.match(html, /Copy ID/);
    assert.match(html, /href="\/refund"/);

    // Rendered without active message still surfaces the saved receipt from localStorage.
    const savedHtml = renderToStaticMarkup(React.createElement(SupportTark));
    assert.match(savedHtml, /pay_verified_987/);
    assert.match(savedHtml, /Last verified receipt/);
  } finally {
    (globalThis as any).localStorage = prevStorage;
  }
});

test('unavailable localStorage and clipboard degrade gracefully without throwing', async () => {
  const prevStorage = (globalThis as any).localStorage;
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  (globalThis as any).localStorage = {
    getItem() {
      throw new Error('SecurityError');
    },
    setItem() {
      throw new Error('QuotaExceededError');
    },
  };
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      clipboard: {
        writeText: async () => {
          throw new Error('NotAllowedError');
        },
      },
    },
    configurable: true,
  });

  try {
    assert.equal(
      saveSupportReceipt({ payment_id: 'pay_private', amount: 99, timestamp: Date.now() }),
      false
    );
    assert.equal(readSupportReceipt(), null);
    assert.equal(await copyTextSafely('pay_private'), false);

    const html = renderToStaticMarkup(
      React.createElement(SupportTark, {
        initialMessage: {
          tone: 'good',
          text: 'Thank you.',
          paymentId: 'pay_private',
          amount: 99,
        },
      })
    );
    assert.match(html, /pay_private/);
  } finally {
    (globalThis as any).localStorage = prevStorage;
    if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav);
    else delete (globalThis as any).navigator;
  }
});

test('Help triggers are exposed across navigation, footer, and settings, and HelpDialog renders FAQ, email, and Refunds', () => {
  const noop = () => {};

  const dockHtml = renderToStaticMarkup(
    React.createElement(Dock, {
      activeId: 'home',
      signedIn: false,
      pinned: true,
      quiet: false,
      preferences: DEFAULT_PREFERENCES,
      onTogglePin: noop,
      onNavigate: noop,
      onIntent: noop,
      onSignIn: noop,
      onUseTopBar: noop,
      onEditTrack: noop,
      onStartTour: noop,
      onOpenHelp: noop,
    })
  );
  assert.match(dockHtml, /Help &amp; support/);

  const topBarHtml = renderToStaticMarkup(
    React.createElement(TopBar, {
      activeId: 'home',
      signedIn: false,
      preferences: DEFAULT_PREFERENCES,
      desktop: true,
      withLinksOnMobile: false,
      onNavigate: noop,
      onIntent: noop,
      onSignIn: noop,
      onUseDock: noop,
      onEditTrack: noop,
      onStartTour: noop,
      onOpenHelp: noop,
    })
  );
  assert.match(topBarHtml, /aria-label="Help &amp; support"/);

  const landingHtml = renderToStaticMarkup(
    React.createElement(Landing, {
      onNavigateArena: noop,
      onNavigateTracker: noop,
      onOpenHelp: noop,
    })
  );
  assert.match(landingHtml, /Help &amp; support/);

  const settingsHtml = renderToStaticMarkup(
    React.createElement(Settings, {
      name: 'Asha',
      email: 'asha@example.com',
      preferences: DEFAULT_PREFERENCES,
      account: { isMember: false, isPublic: false },
      onRename: noop,
      onChangePlan: noop,
      onSetPublic: async () => {},
      onSeeCard: noop,
      onSupport: noop,
      onOpenHelp: noop,
      onSignOut: noop,
    })
  );
  assert.match(settingsHtml, /Help &amp; support/);

  const helpHtml = renderToStaticMarkup(
    React.createElement(HelpDialogContent, {
      onOpenRefunds: noop,
      initialReceipt: { payment_id: 'pay_help_42', amount: 399, timestamp: Date.now() },
    })
  );
  assert.match(helpHtml, /Frequently asked questions/);
  assert.match(helpHtml, new RegExp(`mailto:${SUPPORT_EMAIL.replace('.', '\\.')}`));
  assert.match(helpHtml, /Copy email/);
  assert.match(helpHtml, /Refunds policy/);
  assert.match(helpHtml, /pay_help_42/);

  // Verify App.tsx wires HelpDialog directly without passing onOpenHelp through guard().
  const appSource = fs.readFileSync(path.resolve(import.meta.dirname, '../../src/App.tsx'), 'utf8');
  assert.match(appSource, /<HelpDialog[\s\S]*isOpen=\{showHelp\}/);
  assert.match(appSource, /onOpenHelp=\{\(\) => setShowHelp\(true\)\}/);
  assert.doesNotMatch(appSource, /onOpenHelp=\{\(\) => guard/);

  // Verify TabBar includes Help & support inside its More sheet.
  const tabBarSource = fs.readFileSync(path.resolve(import.meta.dirname, '../../src/components/shell/TabBar.tsx'), 'utf8');
  assert.match(tabBarSource, /label="Help & support"/);
});

test('question report links include the active question ID, subject category, and exam origin tag in DrillScreen and BookletItem', () => {
  const report = buildQuestionReport({
    questionId: 'q-polity-280',
    subjectCategory: 'Polity',
    examOriginTag: 'UPSC CSE 2024',
  });
  assert.ok(report.mailtoHref.startsWith(`mailto:${SUPPORT_EMAIL}?`));
  assert.match(decodeURIComponent(report.mailtoHref), /q-polity-280/);
  assert.match(decodeURIComponent(report.mailtoHref), /Polity/);
  assert.match(decodeURIComponent(report.mailtoHref), /UPSC CSE 2024/);

  const sampleQuestion: Question = {
    id: 'q-polity-280',
    exam_origin_tag: 'UPSC CSE 2024',
    subject_category: 'Polity',
    difficulty_level: 'medium',
    question_text: 'Which article establishes the Finance Commission?',
    options_matrix: { A: 'Article 263', B: 'Article 280', C: 'Article 315', D: 'Article 324' },
    conceptual_explanation: 'Article 280.',
  };

  const drillHtml = renderToStaticMarkup(
    React.createElement(DrillScreen, {
      title: 'Timed drill',
      session: {
        currentQuestion: sampleQuestion,
        currentQuestionId: sampleQuestion.id,
        currentQuestionIndex: 0,
        questions: [sampleQuestion],
        revealedAnswers: {},
        pendingAnswersMap: {},
        userAnswers: {},
        timeouts: {},
        lockedMap: {},
        quizSubmitted: false,
        eliminatedOptionsMap: {},
        markedForReviewMap: {},
        explanationCache: {},
        loadingExplanationMap: {},
        explanationAuthRequiredMap: {},
        explanationErrorMap: {},
        retryExplanation: () => {},
        savedInsightIds: new Set<string>(),
        bookmarkToggling: {},
        pacingMode: 'standard' as const,
        timeLeftMap: { [sampleQuestion.id]: 60 },
        timeSpentMap: {},
        defaultTimeForQuestion: 60,
        showAbandonModal: false,
        setShowAbandonModal: () => {},
        setCurrentQuestionIndex: () => {},
        handleSelect: () => {},
        handleToggleStrike: () => {},
        handlePrevious: () => {},
        handleNext: () => {},
        handleSkip: () => {},
        handleLock: () => {},
        toggleMarkForReview: () => {},
        toggleBookmark: () => {},
        finishTest: () => {},
        handleConfirmAbandon: () => {},
        isRanked: true,
        toastMsg: '',
      } as any,
    })
  );
  assert.match(drillHtml, /Report issue/);
  assert.match(drillHtml, /Copy details/);
  assert.match(drillHtml, /mailto:support@tark\.live\?[^"]*q-polity-280/);
  assert.match(drillHtml, /mailto:support@tark\.live\?[^"]*Polity/);

  const sittingHtml = renderToStaticMarkup(
    React.createElement(BookletItem, {
      item: {
        qid: 'exam-q-42',
        n: 1,
        format: 'single',
        stem: 'Sample UPSC question stem.',
        options: ['Opt A', 'Opt B', 'Opt C', 'Opt D'],
      },
      mode: 'sitting',
      rules: 'exam_day',
      bubbled: [],
      circled: null,
      struck: [],
      confidence: null,
      flagged: false,
      isActive: true,
      inGrace: false,
    })
  );
  assert.match(sittingHtml, /Report issue/);
  assert.match(sittingHtml, /Copy details/);
  assert.match(sittingHtml, /mailto:support@tark\.live\?[^"]*exam-q-42/);

  const reviewHtml = renderToStaticMarkup(
    React.createElement(BookletItem, {
      item: {
        qid: 'exam-q-42',
        n: 1,
        format: 'single',
        stem: 'Sample UPSC question stem.',
        options: ['Opt A', 'Opt B', 'Opt C', 'Opt D'],
      },
      mode: 'review',
      rules: 'exam_day',
      bubbled: ['B'],
      circled: null,
      struck: [],
      confidence: 'sure',
      flagged: false,
      isActive: false,
      inGrace: false,
      result: {
        qid: 'exam-q-42',
        n: 1,
        year: 2023,
        subject: 'Polity',
        format: 'single',
        key: 'B',
        bubbled: ['B'],
        circled: null,
        confidence: 'sure',
        flagged: false,
        verdict: 'correct',
        marks: 2,
        dwellSeconds: 32,
      },
      explanation: 'Explanation text.',
    })
  );
  assert.match(reviewHtml, /mailto:support@tark\.live\?[^"]*exam-q-42/);
  assert.match(reviewHtml, /mailto:support@tark\.live\?[^"]*Polity/);
  assert.match(reviewHtml, /mailto:support@tark\.live\?[^"]*UPSC%202023/);
  assert.equal(SUPPORT_RECEIPT_STORAGE_KEY, 'tark_last_support_receipt');
});
