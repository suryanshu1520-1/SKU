# Contributions — Tark 1.0

## 1. Everyone gets everything

There is no paid tier. Tests, AI explanations, the leaderboard and exports have no membership check.

## 2. Contributions

- `SUPPORT_OPEN` in `src/lib/support.ts` is the one switch. When it is false the site stays free, the panel and its buttons disappear, and the server opens no payment.
- `src/components/SupportTark.tsx` offers ₹99, ₹399 and ₹999, or any whole amount from ₹10 to ₹50,000. The limits are in `src/lib/support.ts`.
- `server-lib/create-razorpay-order.ts` checks the amount and opens a Razorpay order marked `purpose: support`. No account is needed.
- `server-lib/verify-payment.ts` checks Razorpay's signature so the page can say thank you. It never changes an account.
- Neither endpoint touches the database. Razorpay's dashboard is the record of contributions.

## 3. Founding Seats (no longer sold)

Before 27 December 2026 Tark sold up to 500 lifetime seats at ₹399. The code no longer calls `reserve_premium_seat_if_available`, `upgrade_to_premium` or `get_available_seat_count`, but they and the `pending_orders` table are still in the database. Anyone with `membership_tier = 'premium'` keeps the Founders Seat badge.

---

## 4. Infrastructure & Cost Floor Record (Decisions D-1 / D-2, 2026-08-23)

- **Vercel Pro Floor (Decision D-1)**: Vercel Hobby was transitioned to Vercel Pro ($20/month) as a compliance decision (enabling commercial transactions and production-grade cron/timeout reliability), not a scaling bottleneck.
- **Retirement of "$0 Recurring" (Decision D-2)**: "$0 recurring" is officially retired as architectural and planning language across the project. While AI ingestion, embeddings, and data pipelines remain aggressively optimized for cost-free and open tiers where possible (Gemini free tier, GitHub Actions runners, got-scraping + cheerio), the actual production operational cost floor is $20/month (Vercel Pro).
- **Source of Truth**: All planning, roadmap, and architectural documents must treat this $20/month floor as canonical reality rather than claiming zero recurring infrastructure cost.
