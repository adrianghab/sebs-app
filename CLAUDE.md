# Elements Defence app — instructions for Claude

Read `PROGRESS.md` first. It says what is done, what is next, and any decisions made along the way.

## What this is

A mobile-first web app for Elements Defence (Seb Holmes, Manly NSW). Seb refers jobs he finds while pressure washing to partner trades (roofing, carpentry, gardening…) and takes a commission (10% default). The app tracks each job from lead to paid.

Build plan (source of truth for scope): https://claude.ai/artifact/GzL5DiDCy4DDEJeEniXtTK

## Stack

- Next.js 16 App Router, TypeScript, Tailwind v3, shadcn/ui (new-york)
- Supabase: Postgres, auth (email + password; emailed set-up/reset links via `/auth/confirm` and `/auth/callback`, then `/auth/setup`), storage, row-level security, pg_cron
- Resend + React Email (outbound), Resend inbound (lead emails)
- No AI: lead emails become drafts via simple rules in `lib/leads.ts` (Seb decided against AI for now)
- `xero-node` for invoices (behind `InvoiceProvider`; `manual` first)
- Board is plain view-only columns (no drag and drop); photos go through `components/photo-uploader.tsx` (compresses before upload)

## Conventions

- Money: integer cents, AUD. Column names end in `_cents`. Format with `lib/format.ts`.
- Time: store UTC, display Australia/Sydney (`lib/format.ts`).
- Brand: use the tokens in `app/globals.css` / `tailwind.config.ts` (`brand`, `brand-bright`, `charcoal`, `mist`, `warning`, `danger`). No hex values in components. Black text on `brand-bright`; white text on `brand`.
- Headings use Sora (`font-heading`), body uses Montserrat (`font-body`).
- Spell it "Defence".
- Access control lives in the database (RLS in `supabase/migrations`). Never rely on UI hiding alone.
- Trades never see `customer_price_cents`, `commission_pct` or other trades' quotes.
- Server-only secrets (service role key, Resend, Xero) are only read in server code.
- Mobile first: big tap targets, camera upload, minimal typing.

## Commands

- `npm run dev` / `npm run build` / `npm run lint`
- `npm run db:test` — applies migrations to a local Postgres with a stubbed `auth` schema and runs the RLS checks in `supabase/tests`.

## Repo

GitHub: https://github.com/adrianghab/sebs-app (private). Work on `main`; CI runs typecheck, lint, build and the database tests on every push.

## Commits

End commit messages with:

```
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```
