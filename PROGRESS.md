# Progress

Update this file at the end of every step, and before a session runs out.

## Status

| Step | State | Notes |
| --- | --- | --- |
| 1. Foundations | Done | Starter, brand theme, logo/icons, schema, RLS, workflow RPCs, seed, `npm run db:test` (38 checks pass) |
| 2. Owner pipeline | Not started | |
| 3. Offers and bids | Not started | |
| 4. Scheduling | Not started | DB side done (`customer_offer_times`, `trade_pick_time`, `trade_propose_times`, `customer_pick_time`) |
| 5. On site | Not started | DB side done (`start_job`, `mark_job_done`, `flag_problem`) |
| 6. Approval and money | Not started | DB side done (`approve_job`, `mark_job_paid`) |
| 7. Email leads | Not started | |
| 8. Xero | Not started | |
| 9. Upsells and polish | Not started | DB side done (`create_upsell_job`) |

## Next action

Step 2: shared lib (`lib/types.ts`, `lib/format.ts`, `lib/auth.ts`), app shell with role-based nav, owner board (Kibo kanban), job detail page, new job form.

## Decisions made while building (not in the plan doc)

- **Money split out:** `customer_price_cents`, `commission_pct`, `upsell_share_pct` live in `job_financials` (owner-only), not `jobs`, so RLS keeps them from trades.
- **Trades read jobs only through `trade_job_view`.** The `jobs` table is owner-only. The view exposes the address, description and customer name, never customer phone/email. Schedule and agreed quote show only to the winning trade.
- **All status changes are Postgres functions** (`supabase/migrations/*_workflow.sql`). Server actions call them with `supabase.rpc(...)`.
- **Customer-link actions** (`customer_offer_times`, `customer_pick_time`) are executable by `service_role` only. The customer page verifies a signed token server-side, then calls them with the service client.
- **New sign-ups are always `trade`.** Promote the owner with SQL: `update profiles set role = 'owner' where email = '...';`
- **Added `cancelled` status** and `reassign_job` (plan mentioned cancel/reassign).
- **Commission maths:** referral = `commission_pct` × customer price (assumed "taken out of" — open question with Seb). Upsell share = `upsell_share_pct` × upsell job's customer price, owed to `found_by_trade_id`.
- **Fonts bundled** via `@fontsource-variable/sora` and `montserrat` (no Google Fonts fetch at build).
- Tailwind stays on v3 (what the starter ships).

## Open questions for Seb (from the plan)

- Who invoices the customer; is the 10% on top or taken out?
- How trades are paid upsell shares.
- Real lead email examples; trade list with emails/mobiles; Xero access.
- Should trades see customer phone numbers? (Currently: no.)

## Accounts needed before deploy

- Supabase project (URL, publishable key, service role key). Disable public sign-ups; enable email magic link.
- Vercel project.
- Resend (API key, verified sending domain, inbound address).
- Anthropic API key (lead parsing).
- Xero developer app (client ID/secret), Starter tier is free.
