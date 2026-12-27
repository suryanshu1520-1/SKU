import { useState } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Button, PageHeader, Tabs } from './ui';

export type LegalDocumentType = 'privacy' | 'terms' | 'refund';

interface LegalModalProps {
  documentType: LegalDocumentType;
  onClose: () => void;
  onSelectType?: (type: LegalDocumentType) => void;
}

const DOCUMENTS: Record<LegalDocumentType, { tab: string; title: string; under: string; body: () => React.ReactElement }> = {
  privacy: { tab: 'Privacy', title: 'Privacy policy', under: 'DPDP Act, 2023. IT Act Section 43A and SPDI Rules, 2011.', body: PrivacyPolicyContent },
  terms: { tab: 'Terms', title: 'Terms of service', under: 'Indian Contract Act, 1872. IT Act, 2000 and Copyright Act, 1957.', body: TermsContent },
  refund: { tab: 'Refunds', title: 'Refunds and cancellation', under: 'Consumer Protection (E-Commerce) Rules, 2020. RBI Harmonisation of TAT Directives.', body: RefundContent },
};

export default function LegalModal({ documentType: initialDocType, onClose, onSelectType }: LegalModalProps) {
  const [currentType, setCurrentType] = useState<LegalDocumentType>(initialDocType);

  const handleTabChange = (type: LegalDocumentType) => {
    setCurrentType(type);
    if (onSelectType) {
      onSelectType(type);
    } else if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', `/${type}`);
    }
  };

  const { title, under, body: Body } = DOCUMENTS[currentType];

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        title={title}
        meta={<>Version 2.5, in effect from 27 December 2026. {under}</>}
        actions={<Button variant="quiet" icon={ArrowLeft} onClick={onClose}>Back</Button>}
      />
      <Tabs
        label="Legal documents"
        value={currentType}
        onChange={handleTabChange}
        fadeSurface="panel"
        items={(Object.keys(DOCUMENTS) as LegalDocumentType[]).map((id) => ({ id, label: DOCUMENTS[id].tab }))}
      />
      <div className="pt-8 text-base leading-relaxed text-ink-2">
        <Body />
      </div>
      <p className="mt-12 border-t border-line pt-5 text-sm text-ink-3">
        Questions or complaints: <a href="mailto:support@tark.live">support@tark.live</a>. We acknowledge within 24 hours and resolve within 7 days.
      </p>
    </div>
  );
}

function PrivacyPolicyContent() {
  return (
    <article className="space-y-9">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">1. Preamble & Sovereign Data Covenant</h2>
        <p>
          This Privacy Policy and Data Governance Charter governs the collection, processing, cryptographic storage, telemetry aggregation, and erasure of Personal Data and Usage Telemetry by <strong>Tark</strong> (<span className="text-ink">https://www.tark.live</span>). Under the <strong>Digital Personal Data Protection Act, 2023 (DPDP Act)</strong>, Tark acts as a <em>Data Fiduciary</em> and you act as a <em>Data Principal</em>.
        </p>
        <div className="p-4 rounded-md bg-panel border border-line space-y-2">
          <div className="text-sm tabular-nums font-semibold text-gold">
            The Tark Zero-Ad & Zero-Brokerage Mandate:
          </div>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-ink-2">
            <li>We do not serve third-party ads, behavioural retargeting pixels, affiliate links, or sponsored commercial content.</li>
            <li>We never sell, rent, license, syndicate, or trade your Personal Data, test performance records, or psychometric telemetry to coaching institutes, marketing agencies, or data brokers.</li>
          </ul>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">2. Categories of Data Collected & Lawful Purpose Matrix</h2>
        <p className="text-sm text-ink-3">
          Under the principle of Data Minimization, we collect strictly what is required to execute server-side grading, maintain your longitudinal performance record, and confirm payments:
        </p>
        <div className="overflow-x-auto border border-line rounded-md">
          <table className="w-full text-left font-sans text-sm border-collapse min-w-[620px]">
            <thead>
              <tr className="border-b border-line bg-panel text-gold tabular-nums">
                <th className="py-2.5 px-3">Data Category</th>
                <th className="py-2.5 px-3">Specific Elements</th>
                <th className="py-2.5 px-3">Lawful Basis & Purpose</th>
                <th className="py-2.5 px-3">Retention</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-ink-2">
              <tr>
                <td className="py-2.5 px-3 font-semibold text-ink">A. Unauthenticated Diagnostic</td>
                <td className="py-2.5 px-3">Ephemeral option clicks (a, b, c, d), timer ticks, landing page diagnostic payload.</td>
                <td className="py-2.5 px-3">User-initiated +2.00 / −0.66 evaluation without mandatory login.</td>
                <td className="py-2.5 px-3 tabular-nums text-sm">Purged on session close</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-semibold text-ink">B. Identity & Auth</td>
                <td className="py-2.5 px-3">Email, chosen handle (Leaderboard), OAuth session JWTs.</td>
                <td className="py-2.5 px-3">Explicit Consent (Sec. 6, DPDP Act) for account synchronization.</td>
                <td className="py-2.5 px-3 tabular-nums text-sm">Active account + 30 days</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-semibold text-ink">C. Psychometric Telemetry</td>
                <td className="py-2.5 px-3">Attempt history, +2.00 / −0.66 logs, 50:50 risk ratios, subject accuracy matrices, vulnerability tags.</td>
                <td className="py-2.5 px-3">Contractual performance: powering the 4-stage loop (Practice → Diagnose → Review → Improve).</td>
                <td className="py-2.5 px-3 tabular-nums text-sm">Account lifetime; erasable on demand</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-semibold text-ink">D. Financial Metadata</td>
                <td className="py-2.5 px-3">Razorpay order_id, payment_id, amount and verification signature, if you choose to pay.</td>
                <td className="py-2.5 px-3">Statutory tax & audit compliance (Income Tax Act, 1961 and GST rules).</td>
                <td className="py-2.5 px-3 tabular-nums text-sm">8 years (Statutory)</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-semibold text-ink">E. Security Logs</td>
                <td className="py-2.5 px-3">Truncated IP, TLS handshake metadata, User-Agent, rate-limit counters.</td>
                <td className="py-2.5 px-3">Scraping prevention, DDoS defense, server-side grading integrity.</td>
                <td className="py-2.5 px-3 tabular-nums text-sm">Rolling 90-day window</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-sm text-ink-3 italic">
          * Strictly Zero Payment Instrument Storage: Transactions are settled via Razorpay Software Pvt. Ltd. (RBI-authorized PCI-DSS Level 1 aggregator). Tark never collects or stores raw card numbers, CVVs, or UPI PINs.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">3. Server-Side Telemetry & Leaderboard Privacy</h2>
        <p>
          When you lock an answer in the Test Arena, selection telemetry is transmitted over encrypted TLS 1.3 transport to our server grading pipeline. The Tark Leaderboard ranks accuracy and net marks pseudonymously: only your chosen display handle is visible. Your private email and contact details are never exposed.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">4. Infrastructure Sub-Processors</h2>
        <ul className="list-disc pl-5 space-y-1 text-sm">
          <li><strong>Database & Auth:</strong> Supabase, Inc. (PostgreSQL relational tables with kernel-level Row Level Security).</li>
          <li><strong>Edge Compute & Delivery:</strong> Vercel Inc. (Global edge routing and serverless grading execution).</li>
          <li><strong>Payment Processing:</strong> Razorpay Software Pvt. Ltd. (contributions, payment verification, and refund disbursement).</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">5. Enforceable Rights of the Data Principal</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="rounded-md border border-line bg-panel p-4">
            <strong className="mb-1 block text-ink">Right to Access (Sec. 11)</strong>
            Request a complete export of your personal data and telemetry in standard JSON/CSV format.
          </div>
          <div className="rounded-md border border-line bg-panel p-4">
            <strong className="mb-1 block text-ink">Right to Erasure (Sec. 12)</strong>
            Trigger permanent account purge within 72 hours, removing all personal data and historical telemetry.
          </div>
          <div className="rounded-md border border-line bg-panel p-4">
            <strong className="mb-1 block text-ink">Right to Withdraw Consent (Sec. 6)</strong>
            Revoke consent at any time through account settings or via our support desk.
          </div>
          <div className="rounded-md border border-line bg-panel p-4">
            <strong className="mb-1 block text-ink">Grievance Redressal (Sec. 13)</strong>
            Direct escalation to our Grievance Officer with 24-hour acknowledgement and 7-day resolution SLA.
          </div>
        </div>
      </section>
    </article>
  );
}

function TermsContent() {
  return (
    <article className="space-y-9">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">1. Binding Agreement & Service Nature</h2>
        <p>
          By accessing or running diagnostics on Tark (<span className="text-ink">https://www.tark.live</span>), you enter into a legally binding contract under the <strong>Indian Contract Act, 1872</strong>. Tark provides high-stakes timed examination simulations (+2.00 / −0.66), OMR discipline tracking, the 50:50 Risk Ledger, 130-node syllabus practice sets, and primary-source daily intelligence.
        </p>
        <div className="p-3.5 rounded-md bg-panel border border-line text-sm text-ink-2">
          <strong className="text-ink block mb-1">Government Non-Affiliation Disclaimer:</strong>
          Tark is an independent private technology platform. It is not affiliated with, endorsed by, or officially connected to the Union Public Service Commission (UPSC), any State Public Service Commission (State PSC), Press Information Bureau (PIB), or any Ministry of the Government of India.
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">2. Free Access, Voluntary Support & Fair Use</h2>
        <p>
          Every part of Tark is free to use. There is no paid tier. Tark grants you a personal, non-exclusive, non-transferable license to use it.
        </p>
        <p>
          When contributions are open, you may choose to support Tark with a one-time contribution of any amount from ₹10 to ₹50,000. A contribution is voluntary. It does not buy access, a seat, a service or a share in Tark, and it unlocks nothing extra. It is not a charitable donation, and no tax deduction can be claimed for it.
        </p>
        <p>
          If you bought a ₹399 Founding Seat before 27 December 2026, the licence and refund terms you bought it under still apply in full.
        </p>
        <div className="p-3 bg-bad/10 border border-bad/25 rounded-md text-sm text-bad">
          <strong>One person, one account:</strong> Each account is for one (1) natural person. Sharing credentials or session tokens is a material breach and may lead to the account being closed.
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">3. Intellectual Property & Statutory Fair Dealing</h2>
        <ul className="list-disc pl-5 space-y-2 text-sm">
          <li>
            <strong>Historical Question Papers (2000–2025):</strong> Indexed from official public-record examinations conducted by the UPSC in strict accordance with <strong>Section 52(1)(q) of the Indian Copyright Act, 1957</strong>.
          </li>
          <li>
            <strong>Government Releases:</strong> Primary links and citations in the Daily Brief originate from public government gazettes, PIB, and Parliament releases.
          </li>
          <li>
            <strong>Tark Proprietary Rights:</strong> The 130-node syllabus taxonomy, Examiner Trap syntheses, telemetry algorithms, 50:50 mathematical risk ledger, and source code are the copyrighted intellectual property of Tark.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">4. Server Integrity & Anti-Scraping Covenants</h2>
        <p>
          You covenant not to scrape or bulk-extract questions using automated scripts or headless browsers, tamper with server-side evaluation APIs (<code className="text-gold">SRV_EVAL</code>), or redistribute Tark's diagnostic analyses in commercial coaching products.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">5. Limitation of Liability & Dispute Jurisdiction</h2>
        <p>
          Tark's aggregate cumulative liability for any claim arising out of these Terms shall not exceed the total amount paid by you to Tark. Disputes shall be subject to the exclusive jurisdiction of the competent courts in India, subject to consumer rights under the Consumer Protection Act, 2019.
        </p>
      </section>
    </article>
  );
}

function RefundContent() {
  return (
    <article className="space-y-9">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">1. What You Are Paying For</h2>
        <p>
          Every part of Tark is free to use. There is no paid tier. When contributions are open, you may choose to support Tark with a one-time contribution of any amount from ₹10 to ₹50,000. A contribution is voluntary. It does not buy access, a seat, a service or a share in Tark, and it unlocks nothing extra. It is not a charitable donation, and no tax deduction can be claimed for it.
        </p>
      </section>

      <section className="space-y-3">
        <div className="p-4 rounded-md bg-panel border border-cyan/25 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-cyan">
            <CheckCircle2 className="w-4 h-4" />
            <span>A full refund within 7 days</span>
          </div>
          <p className="text-sm text-ink-2 leading-relaxed">
            If you change your mind, or paid the wrong amount, email <strong className="text-ink">support@tark.live</strong> within seven (7) calendar days of paying, with your Razorpay payment ID. You will get the <strong>full amount</strong> back, and you do not need to give a reason.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">2. Duplicate Payments</h2>
        <p>
          If you were charged more than once for the same contribution, the extra charge is refunded in full, however long ago it was.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">3. Founding Seats Already Bought</h2>
        <p>
          The ₹399 Founding Seats are no longer sold. A seat bought before 27 December 2026 keeps its 7-day full refund and its lifetime licence, exactly as sold.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">4. Disbursement Timelines & Zero Deductions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="rounded-md border border-line bg-panel p-4">
            <span className="text-ink-3 block tabular-nums text-sm">Refund started through Razorpay</span>
            <strong className="text-ink text-sm mt-0.5 block">24 to 48 Hours</strong>
          </div>
          <div className="rounded-md border border-line bg-panel p-4">
            <span className="text-ink-3 block tabular-nums text-sm">Bank / UPI Account Credit</span>
            <strong className="text-ink text-sm mt-0.5 block">5 to 7 Business Days</strong>
          </div>
        </div>
        <p className="text-sm text-ink-3">
          * Zero Fee Deductions: Tark absorbs all payment gateway processing charges on valid refunds; you receive the exact amount you paid.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">5. No Recurring Charges</h2>
        <p>
          Every contribution is a single payment. Tark does not register UPI Autopay mandates or standing card instructions, and there are no subscriptions.
        </p>
      </section>
    </article>
  );
}
