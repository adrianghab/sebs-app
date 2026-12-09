# Elements Defence

Job pipeline app for Elements Defence (Seb Holmes, Manly). Seb refers work to partner trades; the app takes each job from lead to paid and tracks his commission.

- **Owner (Seb):** board, job pages, quotes, approvals, problems, calendar, money, trades.
- **Trades:** quote offered jobs, pick a time with the customer, upload before/after photos, flag problems and upsells, mark done.
- **Real estate agents:** send jobs in with photos and track status, booking and cost.
- **Customers:** no login. A signed link lets them offer times and confirm bookings.

Build plan: https://claude.ai/artifact/GzL5DiDCy4DDEJeEniXtTK · Progress and decisions: [`PROGRESS.md`](PROGRESS.md)

## Run locally

Needs Node 22 and Docker.

```bash
npm install
npx supabase start -x studio,imgproxy,edge-runtime,logflare,vector,supavisor,postgres-meta
cp .env.example .env.local   # fill from `npx supabase status`
npm run dev
```

Sign in at http://localhost:3000 with `owner@example.com` (owner) `jonah@example.com` (trade) or `kate@example.com` (agent). The sign-in link arrives in Mailpit: http://127.0.0.1:54324.

- `npx supabase db reset` reloads the migrations and demo data.
- `npm run db:test` runs the workflow and access-rule checks on a plain local Postgres.
- `npm run db:types` regenerates `lib/database.types.ts` after a migration.

Without `RESEND_API_KEY`, emails are printed to the dev server log instead of sent.

## Deploy

1. **Supabase:** create a project in the Sydney region. Load the database either with `npx supabase link` then `npx supabase db push`, or by pasting `supabase/setup.sql` (all migrations in one transaction; rebuild with `npm run db:setup-sql`) into the SQL editor. In Auth settings: turn **off** "Allow new users to sign up", keep email provider on, set Site URL to the Vercel URL and add `https://<app>/auth/callback` to redirect URLs. Enable the `pg_cron` extension (hourly stale-offer check). Set Auth → minimum password length to 8. Under Auth → Email Templates: Reset password = `supabase/templates/recovery.html` (subject "Set your Elements Defence password"); Magic Link = `supabase/templates/magic-link.html` (subject "Your Elements Defence sign-in link"). Set Auth → SMTP to Resend (Resend → Integrations → Supabase does it) so set-up and reset emails aren't rate-limited.
2. **Owner login:** Auth → Users → Add user (`elementsdefence@gmail.com`, auto-confirm). Then in the SQL editor: `update profiles set role = 'owner' where email = 'elementsdefence@gmail.com';`
3. **Vercel:** import the repo, add the variables from `.env.example`. `CUSTOMER_LINK_SECRET` is 32+ random characters.
4. **Resend:** verify the sending domain, set `RESEND_API_KEY` and `EMAIL_FROM`. For leads: create a receiving address, add a webhook for `email.received` pointing at `https://<app>/api/inbound`, and set `RESEND_WEBHOOK_SECRET`. Seb adds a Gmail forwarding rule to that address.
5. **Xero (optional):** create a Web app at developer.xero.com (Starter tier is free) with redirect `https://<app>/api/xero/callback`. Set `XERO_CLIENT_ID`, `XERO_CLIENT_SECRET`, `INVOICE_PROVIDER=xero`, then Money → Connect Xero. Sales account code defaults to `200` (`XERO_SALES_ACCOUNT`). For automatic paid status: in the Xero app's Webhooks tab subscribe to Invoices with `https://<app>/api/xero/webhook` and set `XERO_WEBHOOK_KEY`; an hourly Vercel cron (`vercel.json`, needs `CRON_SECRET` and Vercel Pro; use a daily schedule on Hobby) catches anything missed.
6. **Trades:** Trades → Add trade. They get a welcome email and sign in with their email.

## How it fits together

- `supabase/migrations`: schema, row-level security, and every status change as a Postgres function (`offer_job`, `pick_winner`, `approve_job`…). The rules live in the database.
- Trades read jobs only through `trade_job_view`; prices and commission sit in the owner-only `job_financials` table.
- `app/owner`, `app/trade`, `app/c/[token]`: the three audiences. Server actions call the database functions.
- `lib/notify.ts` + `emails/templates.tsx`: notification emails (React Email, sent with Resend, `.ics` invites attached).
- `lib/leads.ts`: turns a lead email into a draft job (sender, phone, trade if named; Seb adds the address). No AI.
- `lib/invoices.ts` / `lib/xero.ts`: `manual` or `xero` invoice provider.
