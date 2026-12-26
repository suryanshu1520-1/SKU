import * as crypto from "crypto";
import { razorpayCredentials } from "./razorpay-env.js";

/**
 * Confirms that a payment came from Razorpay, so the page can say thank you.
 * It never changes an account: everything on Tark is free, and a contribution unlocks nothing.
 */
export default async function handler(req: any, res: any) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { razorpay_payment_id: paymentId, razorpay_order_id: orderId, razorpay_signature: signature } = req.body || {};
  if (![paymentId, orderId, signature].every((value) => typeof value === 'string' && value)) {
    return res.status(400).json({ error: "Missing payment details." });
  }

  const credentials = razorpayCredentials();
  if (!credentials) {
    console.error("[support] Missing Razorpay credentials");
    return res.status(503).json({ error: "The payment could not be confirmed right now.", payment_id: paymentId });
  }

  const expected = Buffer.from(crypto.createHmac('sha256', credentials.keySecret).update(`${orderId}|${paymentId}`).digest('hex'));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
    console.error(`[support] Signature mismatch. Order: ${orderId}, payment: ${paymentId}`);
    return res.status(400).json({ error: "The payment could not be confirmed.", payment_id: paymentId });
  }

  return res.status(200).json({ success: true, payment_id: paymentId });
}
