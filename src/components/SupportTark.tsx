import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  SUPPORT_DEFAULT,
  SUPPORT_EMAIL,
  SUPPORT_MAX,
  SUPPORT_MIN,
  SUPPORT_SUGGESTED,
  copyTextSafely,
  formatRupees,
  parseSupportAmount,
  readSupportReceipt,
  saveSupportReceipt,
  type SupportReceipt,
} from '../lib/support';
import { Button, Field, Notice, Panel, Segmented, fieldClass } from './ui';

const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let checkoutScript: Promise<void> | null = null;

/** Fetches Razorpay's window only when someone chooses to pay. */
function loadCheckout(): Promise<void> {
  if ((window as any).Razorpay) return Promise.resolve();
  checkoutScript ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CHECKOUT_SRC;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      checkoutScript = null;
      reject(new Error('Razorpay checkout did not load'));
    };
    document.body.appendChild(script);
  });
  return checkoutScript;
}

const post = (url: string, body: unknown) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export type SupportMessage =
  | { tone: 'good'; text: string; paymentId: string; amount: number }
  | { tone: 'bad'; text: string };

export interface RazorpayPaymentPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface SupportCheckoutCallbacks {
  amount: number;
  verify: (payment: RazorpayPaymentPayload) => Promise<{ ok: boolean; paymentId?: string }>;
  setPaying: (paying: boolean) => void;
  setMessage: (message: SupportMessage) => void;
  onReceiptSaved?: (receipt: SupportReceipt) => void;
  now?: () => number;
}

/** Builds Razorpay checkout callbacks so failure always unlocks submission and verified payments expose a recoverable receipt. */
export function createSupportCheckoutHandlers({
  amount,
  verify,
  setPaying,
  setMessage,
  onReceiptSaved,
  now = Date.now,
}: SupportCheckoutCallbacks) {
  return {
    handler: async (payment: RazorpayPaymentPayload) => {
      const result = await verify(payment).catch(() => ({ ok: false as const, paymentId: undefined }));
      if (result.ok) {
        const paymentId = result.paymentId || payment.razorpay_payment_id;
        const receipt: SupportReceipt = { payment_id: paymentId, amount, timestamp: now() };
        saveSupportReceipt(receipt);
        onReceiptSaved?.(receipt);
        setMessage({
          tone: 'good',
          text: `Thank you. Your ${formatRupees(amount)} helps keep Tark free for everyone.`,
          paymentId,
          amount,
        });
      } else {
        setMessage({
          tone: 'bad',
          text: `Your payment could not be confirmed yet. If money left your account, write to ${SUPPORT_EMAIL} with payment ID ${payment.razorpay_payment_id}.`,
        });
      }
      setPaying(false);
    },
    ondismiss: () => setPaying(false),
    onFailed: () => {
      setPaying(false);
      setMessage({
        tone: 'bad',
        text: 'That payment did not go through. You can try again or use another method.',
      });
    },
  };
}

export default function SupportTark({
  className,
  initialMessage = null,
}: {
  className?: string;
  initialMessage?: SupportMessage | null;
}) {
  const [choice, setChoice] = useState<string>(String(SUPPORT_DEFAULT));
  const [custom, setCustom] = useState('');
  const [paying, setPaying] = useState(false);
  const [message, setMessage] = useState<SupportMessage | null>(initialMessage);
  const [savedReceipt, setSavedReceipt] = useState<SupportReceipt | null>(() => readSupportReceipt());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const amount = parseSupportAmount(choice === 'other' ? custom : choice);

  const copyPaymentId = async (paymentId: string) => {
    const ok = await copyTextSafely(paymentId);
    if (ok) {
      setCopiedId(paymentId);
      setCopyFailed(false);
      window.setTimeout(() => setCopiedId((prev) => (prev === paymentId ? null : prev)), 2000);
    } else {
      setCopyFailed(true);
    }
  };

  const support = async () => {
    if (paying) return;
    if (amount === null) {
      setMessage({ tone: 'bad', text: `Choose a whole amount from ${formatRupees(SUPPORT_MIN)} to ${formatRupees(SUPPORT_MAX)}.` });
      return;
    }
    setPaying(true);
    setMessage(null);
    setCopyFailed(false);
    try {
      const [orderResponse, { data }] = await Promise.all([
        post('/api/create-razorpay-order', { amount }),
        import('../lib/supabase').then(({ supabase }) => supabase.auth.getSession()),
        loadCheckout(),
      ]);
      const order = await orderResponse.json();
      if (!orderResponse.ok || !order.order_id) {
        setMessage({ tone: 'bad', text: order.error || 'The payment could not be started. Nothing was charged.' });
        setPaying(false);
        return;
      }

      const handlers = createSupportCheckoutHandlers({
        amount,
        verify: async (payment) => {
          const response = await post('/api/verify-payment', payment);
          const verified = await response.json().catch(() => null);
          return {
            ok: response.ok,
            paymentId: typeof verified?.payment_id === 'string' ? verified.payment_id : payment.razorpay_payment_id,
          };
        },
        setPaying,
        setMessage,
        onReceiptSaved: setSavedReceipt,
      });

      const checkout = new (window as any).Razorpay({
        key: order.key_id,
        order_id: order.order_id,
        amount: order.amount,
        currency: order.currency,
        name: 'Tark | तर्क',
        description: 'Support Tark',
        prefill: { name: data.session?.user?.user_metadata?.name || '', email: data.session?.user?.email || '' },
        theme: { color: '#e0d0ab' },
        handler: handlers.handler,
        modal: { ondismiss: handlers.ondismiss },
      });
      checkout.on('payment.failed', handlers.onFailed);
      checkout.open();
    } catch (error) {
      console.error('[SupportTark]', error);
      setMessage({ tone: 'bad', text: 'The payment window did not open. Check your connection and try again.' });
      setPaying(false);
    }
  };

  return (
    <Panel className={`p-5 sm:p-6 ${className ?? ''}`}>
      <h2 className="text-lg font-semibold text-ink">Support Tark</h2>
      <p className="mt-0.5 text-sm text-ink-2">Pay what you like, once. Only if you want to.</p>
      <form
        className="mt-4 space-y-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void support();
        }}
      >
        <Segmented
          label="Amount"
          className="flex w-full"
          value={choice}
          onChange={(next) => {
            setChoice(next);
            setMessage(null);
          }}
          items={[...SUPPORT_SUGGESTED.map((value) => ({ id: String(value), label: formatRupees(value) })), { id: 'other', label: 'Other' }]}
        />
        {choice === 'other' && (
          <Field label="Your amount in rupees" hint={`From ${formatRupees(SUPPORT_MIN)} to ${formatRupees(SUPPORT_MAX)}.`}>
            {(id) => <input id={id} className={fieldClass} inputMode="numeric" autoComplete="off" autoFocus maxLength={6} value={custom} onChange={(event) => setCustom(event.target.value.replace(/\D/g, ''))} />}
          </Field>
        )}
        <Button type="submit" variant="primary" size="lg" loading={paying} className="w-full">
          {paying ? 'Opening payment' : amount === null ? 'Support Tark' : `Support with ${formatRupees(amount)}`}
        </Button>
      </form>
      <div role="status">
        {message && (
          <Notice tone={message.tone} className="mt-4">
            <p>{message.text}</p>
            {message.tone === 'good' && (
              <div className="mt-2.5 space-y-2 border-t border-good/20 pt-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Razorpay payment ID:{' '}
                    <span className="font-semibold tabular-nums text-ink select-all">{message.paymentId}</span>
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={copiedId === message.paymentId ? Check : Copy}
                    onClick={() => void copyPaymentId(message.paymentId)}
                  >
                    {copiedId === message.paymentId ? 'Copied ID' : 'Copy ID'}
                  </Button>
                </div>
                {copyFailed && (
                  <p className="text-ink-3">Clipboard unavailable in this window. Select and copy the payment ID above.</p>
                )}
                <p className="text-ink-3">
                  Keep this ID for your records. Need a refund within 7 days? See our{' '}
                  <a href="/refund" className="underline hover:text-ink">Refund policy</a>.
                </p>
              </div>
            )}
          </Notice>
        )}
        {!message && savedReceipt && (
          <Notice tone="neutral" className="mt-4">
            <div className="space-y-1.5 text-xs">
              <p className="font-medium text-ink">Last verified receipt ({formatRupees(savedReceipt.amount)})</p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Razorpay payment ID:{' '}
                  <span className="font-semibold tabular-nums text-ink select-all">{savedReceipt.payment_id}</span>
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={copiedId === savedReceipt.payment_id ? Check : Copy}
                  onClick={() => void copyPaymentId(savedReceipt.payment_id)}
                >
                  {copiedId === savedReceipt.payment_id ? 'Copied ID' : 'Copy ID'}
                </Button>
              </div>
              {copyFailed && (
                <p className="text-ink-3">Clipboard unavailable in this window. Select and copy the payment ID above.</p>
              )}
              <p className="text-ink-3">
                Saved for the 7-day refund window. <a href="/refund" className="underline hover:text-ink">Refund policy</a>
              </p>
            </div>
          </Notice>
        )}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-ink-3">
        Paid through Razorpay. It unlocks nothing extra, and it is not a charitable donation, so there is no tax benefit. <a href="/refund" className="underline hover:text-ink">Refunds</a>
      </p>
    </Panel>
  );
}
