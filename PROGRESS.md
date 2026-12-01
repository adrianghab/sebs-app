# Progress

Update this file at the end of every step, and before a session runs out.

## Status

| Step | State | Notes |
| --- | --- | --- |
| 1. Foundations | Done | Starter, brand theme, logo/icons, schema, RLS, workflow RPCs, seed, `npm run db:test` (38 checks pass) |
| 2. Owner pipeline | Done | Board (view-only columns), job detail with next-step panel, new job form, lead photo upload, edit, cancel, money editor |
| 3. Offers and bids | Done | Trade home (new offers, your jobs, quoted), trade job page with quote/decline, sealed bids, offer + won emails |
| 4. Scheduling | Done | Customer link page /c/[token] (HMAC, 14 days), trade picks or proposes, customer picks alternatives, booking emails with .ics |
| 5. On site | Done | Start, before/after photos (compressed), notes + upsell notes, problem flag, done needs after photo |
| 6. Approval and money | Done | Approve -> invoice row + commissions (manual provider), mark paid, money page, problems page, calendar (agenda list), trades page (add trade creates login + welcome email, edit, pause, add trade types) |
| 7. Email leads | Not started | |
| 8. Xero | Not started | |
| 9. Upsells and polish | Not started | DB side done (`create_upsell_job`) |

## Next action

Step 7: inbound lead emails (Resend webhook -> AI parse -> draft job for review).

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

## Local dev

- `sudo dockerd &` then `npx supabase start -x studio,imgproxy,edge-runtime,logflare,vector,supavisor,postgres-meta`; `npx supabase db reset` reloads migrations + seed.
- `.env.local` holds the local keys (see `.env.example`). Seed logins: owner@example.com (owner), jonah@example.com / zane@example.com / byron@example.com / coast@example.com (trades). Magic links arrive in Mailpit at http://127.0.0.1:54324.
- Screenshots: a Playwright script signs in through Mailpit and shoots each page at phone and desktop widths (kept outside the repo in this session).
- Board is view-only columns, not drag-and-drop: status changes must go through the workflow functions, so dragging would bypass the rules. Kibo kanban removed.
- Own camera uploader (`components/photo-uploader.tsx`) instead of the Supabase Dropzone, because photos are compressed before upload.
- `cacheComponents` turned off in next.config (every page here is per-user).
- Browser smoke run (Playwright, outside repo) passes the whole lifecycle: owner creates + offers -> 2 roofers quote -> owner picks -> customer link offers times -> trade books, starts, uploads after photo, notes upsell, done -> owner approves -> paid. 6 notification emails generated.
- Calendar is an agenda list grouped by Sydney day instead of Schedule-X: reads better on a phone and needs no extra library. Trades are added with admin createUser + our own welcome email (Supabase invite links use a different redirect flow).
