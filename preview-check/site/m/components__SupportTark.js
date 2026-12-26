import './react.js';
import { useState } from './react.js';
import { supabase } from './lib__supabase.js';
import { SUPPORT_DEFAULT, SUPPORT_MAX, SUPPORT_MIN, SUPPORT_SUGGESTED, formatRupees, parseSupportAmount } from './lib__support.js';
import { Button, Field, Notice, Panel, Segmented, fieldClass } from './components__ui__index.js';
const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let checkoutScript = null;
/** Fetches Razorpay's window only when someone chooses to pay. */
function loadCheckout() {
    if (window.Razorpay)
        return Promise.resolve();
    checkoutScript ??= new Promise((resolve, reject) => {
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
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
export default function SupportTark({ className }) {
    const [choice, setChoice] = useState(String(SUPPORT_DEFAULT));
    const [custom, setCustom] = useState('');
    const [paying, setPaying] = useState(false);
    const [message, setMessage] = useState(null);
    const amount = parseSupportAmount(choice === 'other' ? custom : choice);
    const support = async () => {
        if (paying)
            return;
        if (amount === null) {
            setMessage({ tone: 'bad', text: `Choose a whole amount from ${formatRupees(SUPPORT_MIN)} to ${formatRupees(SUPPORT_MAX)}.` });
            return;
        }
        setPaying(true);
        setMessage(null);
        try {
            const [orderResponse, { data }] = await Promise.all([
                post('/api/create-razorpay-order', { amount }),
                supabase.auth.getSession(),
                loadCheckout(),
            ]);
            const order = await orderResponse.json();
            if (!orderResponse.ok || !order.order_id) {
                setMessage({ tone: 'bad', text: order.error || 'The payment could not be started. Nothing was charged.' });
                setPaying(false);
                return;
            }
            const checkout = new window.Razorpay({
                key: order.key_id,
                order_id: order.order_id,
                amount: order.amount,
                currency: order.currency,
                name: 'Tark | तर्क',
                description: 'Support Tark',
                prefill: { name: data.session?.user?.user_metadata?.name || '', email: data.session?.user?.email || '' },
                theme: { color: '#e0d0ab' },
                handler: async (payment) => {
                    const confirmed = await post('/api/verify-payment', payment).then((response) => response.ok, () => false);
                    setMessage(confirmed
                        ? { tone: 'good', text: `Thank you. Your ${formatRupees(amount)} helps keep Tark free for everyone.` }
                        : { tone: 'bad', text: `Your payment could not be confirmed yet. If money left your account, write to support@tark.live with payment ID ${payment.razorpay_payment_id}.` });
                    setPaying(false);
                },
                modal: { ondismiss: () => setPaying(false) },
            });
            checkout.on('payment.failed', () => setMessage({ tone: 'bad', text: 'That payment did not go through. You can try again or use another method.' }));
            checkout.open();
        }
        catch (error) {
            console.error('[SupportTark]', error);
            setMessage({ tone: 'bad', text: 'The payment window did not open. Check your connection and try again.' });
            setPaying(false);
        }
    };
    return (React.createElement(Panel, { className: `p-5 sm:p-6 ${className ?? ''}` },
        React.createElement("h2", { className: "text-lg font-semibold text-ink" }, "Support Tark"),
        React.createElement("p", { className: "mt-0.5 text-sm text-ink-2" }, "Pay what you like, once. Only if you want to."),
        React.createElement("form", { className: "mt-4 space-y-4", noValidate: true, onSubmit: (event) => {
                event.preventDefault();
                void support();
            } },
            React.createElement(Segmented, { label: "Amount", className: "flex w-full", value: choice, onChange: (next) => {
                    setChoice(next);
                    setMessage(null);
                }, items: [...SUPPORT_SUGGESTED.map((value) => ({ id: String(value), label: formatRupees(value) })), { id: 'other', label: 'Other' }] }),
            choice === 'other' && (React.createElement(Field, { label: "Your amount in rupees", hint: `From ${formatRupees(SUPPORT_MIN)} to ${formatRupees(SUPPORT_MAX)}.` }, (id) => React.createElement("input", { id: id, className: fieldClass, inputMode: "numeric", autoComplete: "off", autoFocus: true, maxLength: 6, value: custom, onChange: (event) => setCustom(event.target.value.replace(/\D/g, '')) }))),
            React.createElement(Button, { type: "submit", variant: "primary", size: "lg", loading: paying, className: "w-full" }, paying ? 'Opening payment' : amount === null ? 'Support Tark' : `Support with ${formatRupees(amount)}`)),
        React.createElement("div", { role: "status" }, message && React.createElement(Notice, { tone: message.tone, className: "mt-4" }, message.text)),
        React.createElement("p", { className: "mt-4 text-xs leading-relaxed text-ink-3" },
            "Paid through Razorpay. It unlocks nothing extra, and it is not a charitable donation, so there is no tax benefit. ",
            React.createElement("a", { href: "/refund", className: "underline hover:text-ink" }, "Refunds"))));
}
