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
| 7. Email leads | Done (untested with live Resend) | `/api/inbound` verifies the Resend webhook, fetches body + image attachments; `lib/leads.ts` makes a draft job using simple rules (sender, phone, trade if named). **No AI** (Seb's call, 2 Dec). Paste-a-lead on New job uses the same pipeline |
| 8. Xero | Done (untested against a real Xero org) | OAuth connect/callback with state cookie, granular scopes (`accounting.invoices accounting.contacts`), token refresh, find-or-create contact, AUTHORISED GST-inclusive invoice, emailed via Xero |
| 9. Upsells and polish | Mostly done | Upsell note -> linked job -> upsell share; welcome dashboards; calendar; empty states; lint + build clean. Not done: service worker (manifest only), profit by service |

## Repo

https://github.com/adrianghab/sebs-app (private), branch `main`. CI (`.github/workflows/ci.yml`) runs typecheck, lint, db tests and build on every push.

## Added after v1 (2 Dec)

- Insurance alerts: active trades with missing/expired/within-30-days insurance show on Problems (counted in the badge).
- Earnings by service on Money (invoiced + paid jobs grouped by trade category).
- Customer ratings: after Mark paid, the customer gets a rating link (`/r/[token]`, 60 days). Everyone sees the same thank-you and the same Google review link (`GOOGLE_REVIEW_URL`) whatever they rate, so no review gating. Ratings of 4 or below go to Problems until Seb marks them followed up. Table `job_reviews`, function `customer_rate_job` (service role only).
- Real estate agent logins (`/agent`): agent submits a job (address, trade, description, photos, or ticks "send someone to inspect"), sees status in plain English, booking time, trade and the price they pay. Never sees trade quotes or commission. Owner adds/pauses agents on Trades page; Seb gets an email per request. Table `agents` (login -> customer record), view `agent_job_view`, function `agent_submit_job`. Seed agent: kate@example.com (Bell Property).
- Xero payment sync: `/api/xero/webhook` (HMAC-verified, Invoices events) + hourly Vercel cron `/api/cron/xero-sync` (`CRON_SECRET`) + "Check Xero for payments" button. PAID invoices -> `system_mark_job_paid` (service role) -> commission due + rating email. `vercel.json` pins region syd1. Untested against a real Xero org.
- Trades whose quote lost, or whose job was cancelled, now get an email (the UI already promised it). Board search (`/owner?q=`) across ref, address, customer, agency, trade, category.
- Owner can edit customer details and reassign a booked job to another trade. Branded sign-in email template.

## Deploy status (2 Dec)

- **Vercel: live** at https://sebs-app-virid.vercel.app (project `sebs-app`, team "Adrian's projects", **Pro plan**). Deploys automatically on every push to `main`. Region syd1.
- Env vars set with **placeholders** (Adrian's call, to be replaced): NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, CUSTOMER_LINK_SECRET, CRON_SECRET. Real values: EMAIL_FROM, EMAIL_REPLY_TO, INVOICE_PROVIDER=manual. NEXT_PUBLIC_SITE_URL is ignored on Vercel (`lib/site.ts` uses VERCEL_PROJECT_PRODUCTION_URL).
- Not set yet: RESEND_*, GOOGLE_REVIEW_URL, XERO_*. Xero sync cron runs hourly (Pro). Supabase is on Pro (no pausing, daily backups).
- Supabase: Adrian/Charlie to create (Sydney), `db push`, auth settings (site URL + `https://sebs-app-virid.vercel.app/auth/callback`), Seb owner login `elementsdefence@gmail.com`. Then replace the three Supabase placeholders in Vercel and redeploy.

## Next action

Finish deploy: Vercel env vars, Supabase site URL/redirects once the Vercel URL exists, then sign in on the live app as Seb, then test with Seb's real lead emails and a Xero demo company.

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
