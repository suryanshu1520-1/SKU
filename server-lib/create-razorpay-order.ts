import Razorpay from "razorpay";
import { razorpayCredentials } from "./razorpay-env.js";
import { SUPPORT_MAX, SUPPORT_MIN, SUPPORT_OPEN, SUPPORT_PURPOSE, formatRupees, parseSupportAmount } from "../src/lib/support.js";

/** What Razorpay is asked for. Its amounts are in paise. */
export const supportOrder = (rupees: number) => ({
  amount: rupees * 100,
  currency: "INR",
  receipt: `support_${Date.now()}`,
  notes: { purpose: SUPPORT_PURPOSE },
});

/**
 * Opens a Razorpay order for a contribution of any amount within the limits.
 * No account is needed, nothing is unlocked and nothing is written to the database.
 */
export default async function handler(req: any, res: any) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const requested = req.body?.amount;
  if (requested === undefined) {
    // A page opened before Tark became free still asks for a ₹399 seat. Seats are no longer sold.
    return res.status(400).json({ error: "Tark is now free for everyone. Reload the page to see the new version." });
  }
  if (!SUPPORT_OPEN) {
    return res.status(503).json({ error: "Contributions are not open yet. Nothing was charged." });
  }
  const amount = parseSupportAmount(requested);
  if (amount === null) {
    return res.status(400).json({ error: `Choose a whole amount from ${formatRupees(SUPPORT_MIN)} to ${formatRupees(SUPPORT_MAX)}.` });
  }

  const credentials = razorpayCredentials();
  if (!credentials) {
    console.error("[support] Missing Razorpay credentials");
    return res.status(503).json({ error: "Payments are not available right now. Nothing was charged." });
  }

  try {
    const razorpay = new Razorpay({ key_id: credentials.keyId, key_secret: credentials.keySecret });
    const order = await razorpay.orders.create(supportOrder(amount));
    return res.status(200).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: credentials.keyId,
    });
  } catch (err: any) {
    console.error("[support] Order creation failed:", err?.error?.description || err?.message || err);
    return res.status(502).json({ error: "The payment could not be started. Nothing was charged. Try again in a moment." });
  }
}
