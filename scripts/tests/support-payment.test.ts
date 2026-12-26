import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import createOrder, { supportOrder } from '../../server-lib/create-razorpay-order.js';
import verifyPayment from '../../server-lib/verify-payment.js';
import { SUPPORT_DEFAULT, SUPPORT_MAX, SUPPORT_MIN, SUPPORT_OPEN, SUPPORT_SUGGESTED, parseSupportAmount } from '../../src/lib/support.js';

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
