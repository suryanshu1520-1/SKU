import { fetchWithAuth } from '../lib/api';
import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Button, IconButton, Notice, PageHeader, Panel } from './ui';

interface ManifestoProps {
  onNavigateArena: () => void;
  onNavigateSignup: () => void;
  onClose: () => void;
  userId?: string;
}

interface SeatCountData {
  max_capacity: number;
  claimed_seats: number;
  remaining_seats: number;
}

export default function Manifesto({ onNavigateArena, onNavigateSignup, onClose, userId }: ManifestoProps) {
  const [processingPayment, setProcessingPayment] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [seatData, setSeatData] = useState<SeatCountData | null>(null);

  // Fetch live seat status
  useEffect(() => {
    async function fetchSeats() {
      try {
        const { data, error } = await supabase.rpc('get_available_seat_count');
        if (!error && data) {
          setSeatData(data as SeatCountData);
        }
      } catch (e) {
        console.warn('Could not fetch seat capacity:', e);
      }
    }
    fetchSeats();
  }, []);

  // Inject Razorpay checkout script dynamically
  useEffect(() => {
    if (document.getElementById('razorpay-checkout-script')) return;
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-script';
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);
  }, []);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(''), 8000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const handleJoinFoundersClub = async () => {
    if (processingPayment) return;
    setProcessingPayment(true);
    setToastMsg('');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const currentUserId = session?.user?.id || userId;

      if (!currentUserId) {
        setToastMsg('Sign in first, then join the Founders Club.');
        setProcessingPayment(false);
        return;
      }

      // Step 1: Create Razorpay order via backend
      const orderRes = await fetchWithAuth('/api/create-razorpay-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUserId }),
      });

      const orderData = await orderRes.json();

      // Handle 403 - Founders Club is full
      if (orderRes.status === 403) {
        setToastMsg(orderData.error || 'Founders Club is full. The 500-seat capacity has been reached.');
        setProcessingPayment(false);
        return;
      }

      // Handle already premium
      if (orderData.alreadyPremium) {
        setToastMsg('You are already a member.');
        setProcessingPayment(false);
        return;
      }

      if (!orderRes.ok || !orderData.order_id) {
        setToastMsg(orderData.error || 'Failed to initiate payment. Please try again.');
        setProcessingPayment(false);
        return;
      }

      // Step 2: Check if Razorpay is loaded
      if (!(window as any).Razorpay) {
        setToastMsg('The payment window is still loading. Try again in a moment.');
        setProcessingPayment(false);
        return;
      }

      // Step 3: Launch Razorpay checkout modal
      const razorpayKeyId = orderData.key_id;
      const options = {
        key: razorpayKeyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'Tark | तर्क',
        description: 'Founders Club Lifetime Access',
        order_id: orderData.order_id,
        prefill: {
          name: session?.user?.user_metadata?.name || '',
          email: session?.user?.email || '',
        },
        theme: {
          color: '#e0d0ab',
        },
        handler: async function (response: any) {
          try {
            const verifyRes = await fetchWithAuth('/api/verify-payment', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                userId: currentUserId,
              }),
            });

            const verifyData = await verifyRes.json();

            if (verifyData.success) {
              setToastMsg('Welcome to the Founders Club. You now have lifetime access.');
              setProcessingPayment(false);
              setTimeout(() => onNavigateArena(), 2000);
            } else {
              setToastMsg(verifyData.error || 'Payment verified but membership update failed. Contact support with ID: ' + response.razorpay_payment_id);
              setProcessingPayment(false);
            }
          } catch (err) {
            console.error('[Manifesto] Payment verification error:', err);
            setToastMsg('Payment verification failed. Please contact support.');
            setProcessingPayment(false);
          }
        },
        modal: {
          ondismiss: function () {
            setProcessingPayment(false);
          },
        },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on('payment.failed', function (response: any) {
        console.error('[Manifesto] Razorpay payment failed:', response.error);
        setToastMsg('Payment failed: ' + (response.error?.description || 'Please try again.'));
        setProcessingPayment(false);
      });
      rzp.open();
    } catch (err: any) {
      console.error('[Manifesto] Razorpay error:', err);
      setToastMsg(err.message || 'An unexpected error occurred.');
      setProcessingPayment(false);
    }
  };

  const seats = seatData && Number.isFinite(seatData.claimed_seats) && Number.isFinite(seatData.max_capacity) ? seatData : null;
  const text = 'mt-3 text-base leading-relaxed text-ink-2 md:text-lg md:leading-relaxed';

  return (
    <div className="mx-auto w-full max-w-3xl px-5 pb-16 pt-6 md:pt-10">
      <div className="flex justify-end"><IconButton label="Close" icon={X} onClick={onClose} /></div>
      <PageHeader title="Why Tark" className="mt-2" />

      <article className="space-y-10">
        <section>
          <h2 className="font-serif text-2xl font-medium leading-snug text-gold md:text-3xl">“I lost Prelims by 1.32 marks because I read the PIB release on Green Hydrogen, and still fell for the ministry swap.”</h2>
          <p className={text}>Like every serious repeater, I spent two hours each morning highlighting 120-page monthly compilations. I knew the SIGHT programme inside out. I knew the outlays.</p>
          <p className={text}>Then, in the hall, two 50:50 guesses went the wrong way. The examiner had swapped the Ministry of New and Renewable Energy for the Ministry of Petroleum and Natural Gas, and slipped in an absolute mandate. Two wrong bubbles on an OMR sheet, and another year was gone.</p>
        </section>
        <section>
          <h2 className="font-serif text-2xl font-medium leading-snug text-ink">Reading the news and spotting a trap are different skills</h2>
          <p className={text}>A 100-page booklet feels like progress. So we went through 25 years of Prelims papers, from 2000 to 2025, to see what the exam rewards.</p>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-base leading-relaxed text-ink-2 marker:text-gold md:text-lg">
            <li><strong className="font-semibold text-ink">70%</strong> of what the magazines print never maps to a testable part of the syllabus.</li>
            <li><strong className="font-semibold text-ink">78.4%</strong> of statements built on “only”, “all”, “never” or “solely” are traps.</li>
            <li><strong className="font-semibold text-ink">64%</strong> of lost marks come from swapped ministries and unchecked thresholds.</li>
          </ul>
          <p className={text}>Marks are rarely lost because you didn’t read enough. They are lost because nobody trained you against the trap.</p>
        </section>
        <section>
          <h2 className="font-serif text-2xl font-medium leading-snug text-ink">So Tark trains you against it</h2>
          <p className={text}>Read a story from an official source, and a timed question on it follows, marked +2 and −0.66 as in the exam. Get it wrong, and you see exactly which words were changed. It takes eight minutes a day.</p>
        </section>
        <section>
          <h2 className="font-serif text-2xl font-medium leading-snug text-ink">No ads, and no more than 500 members</h2>
          <p className={text}>We don’t sell your attention or your data. Members pay for Tark, so we keep the Founders Club to 500 people we can support properly. One payment, lifetime access, no subscription.</p>
        </section>
      </article>

      <Panel className="mt-10 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">Founders Club</h2>
          <p className="mt-0.5 text-sm tabular-nums text-ink-2">{seats ? `${seats.claimed_seats} of ${seats.max_capacity} seats taken` : 'Limited to 500 members'}</p>
        </div>
        <Button variant="primary" size="lg" loading={processingPayment} onClick={handleJoinFoundersClub}>{processingPayment ? 'Opening payment' : 'Join the Founders Club'}</Button>
      </Panel>
      <div role="status" className="mt-3">{toastMsg && <Notice>{toastMsg}{!userId && <> <button type="button" onClick={onNavigateSignup} className="font-medium text-cyan hover:underline cursor-pointer">Sign in</button></>}</Notice>}</div>
    </div>
  );
}
