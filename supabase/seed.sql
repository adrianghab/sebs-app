-- Demo logins: every demo user's password is demo-pass-1234.
-- Demo data for local development and screenshots. Do not run in production.
-- Creates an owner, four trades, customers and a job at every status.

-- GoTrue expects empty strings (not NULL) in the token columns.
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_user_meta_data, encrypted_password,
                        confirmation_token, recovery_token, email_change, email_change_token_new,
                        created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'owner@example.com', now(), '{"full_name":"Seb Holmes","password_set":true}', extensions.crypt('demo-pass-1234', extensions.gen_salt('bf')), '', '', '', '', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'jonah@example.com', now(), '{"full_name":"Jonah Wildash","password_set":true}', extensions.crypt('demo-pass-1234', extensions.gen_salt('bf')), '', '', '', '', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'zane@example.com', now(), '{"full_name":"Zane","password_set":true}', extensions.crypt('demo-pass-1234', extensions.gen_salt('bf')), '', '', '', '', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'byron@example.com', now(), '{"full_name":"Byron","password_set":true}', extensions.crypt('demo-pass-1234', extensions.gen_salt('bf')), '', '', '', '', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'coast@example.com', now(), '{"full_name":"Mia Coast","password_set":true}', extensions.crypt('demo-pass-1234', extensions.gen_salt('bf')), '', '', '', '', now(), now())
on conflict (id) do nothing;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), now(), now(), now()
from auth.users u
where u.id::text like 'aaaaaaaa-%'
  and not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email');

update public.profiles set role = 'owner' where id = 'aaaaaaaa-0000-0000-0000-000000000001';

insert into public.trades (id, profile_id, business_name, categories, licence_no, insurance_expiry, phone) values
  ('bbbbbbbb-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002', 'Wildash Roofing', '{roofing,gutters}', 'NSW 123456C', current_date + 200, '0400 111 222'),
  ('bbbbbbbb-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000003', 'Zane Carpentry', '{carpentry}', 'NSW 223344C', current_date + 90, '0400 222 333'),
  ('bbbbbbbb-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000004', 'Byron Gardens', '{gardening}', null, current_date + 20, '0400 333 444'),
  ('bbbbbbbb-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000005', 'Coast Roof Restorations', '{roofing}', 'NSW 556677C', current_date + 300, '0400 444 555')
on conflict (id) do nothing;

insert into public.customers (id, name, email, phone, type, agency_name) values
  ('cccccccc-0000-0000-0000-000000000001', 'Olivia Hart', 'olivia@example.com', '0411 000 001', 'homeowner', null),
  ('cccccccc-0000-0000-0000-000000000002', 'Kate (Bell Property)', 'kate@example.com', '0411 000 002', 'agency', 'Bell Property'),
  ('cccccccc-0000-0000-0000-000000000003', 'James Ng', 'james@example.com', '0411 000 003', 'homeowner', null),
  ('cccccccc-0000-0000-0000-000000000004', 'Tom (Clark & Hummel)', 'tom@example.com', '0411 000 004', 'agency', 'Clark & Hummel')
on conflict (id) do nothing;

-- One job at every status.
insert into public.jobs (id, customer_id, address, suburb, description, category, status, source,
                         assigned_trade_id, trade_quote_cents, scheduled_start, scheduled_end,
                         offered_at, accepted_at, started_at, done_at, approved_at, paid_at) values
  ('dddddddd-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', '12 Bower St', 'Manly',
   'Moss and lichen on the north side of the roof, two cracked ridge caps.', 'roofing', 'new', 'email',
   null, null, null, null, null, null, null, null, null, null),
  ('dddddddd-0000-0000-0000-000000000002', 'cccccccc-0000-0000-0000-000000000002', '4/88 Pittwater Rd', 'Queenscliff',
   'Deck boards rotting near the stairs. Tenant reported a soft spot.', 'carpentry', 'offered', 'manual',
   null, null, null, null, now() - interval '3 hours', null, null, null, null, null),
  ('dddddddd-0000-0000-0000-000000000003', 'cccccccc-0000-0000-0000-000000000003', '7 Lauderdale Ave', 'Fairlight',
   'Full roof restoration quote: tiles, rebedding, repointing.', 'roofing', 'quoted', 'manual',
   null, null, null, null, now() - interval '1 day', null, null, null, null, null),
  ('dddddddd-0000-0000-0000-000000000004', 'cccccccc-0000-0000-0000-000000000004', '21 Darley Rd', 'Manly',
   'Hedge trim and garden clean-up before open home.', 'gardening', 'accepted', 'manual',
   'bbbbbbbb-0000-0000-0000-000000000004', 85000, null, null, now() - interval '2 days', now() - interval '1 day', null, null, null, null),
  ('dddddddd-0000-0000-0000-000000000005', 'cccccccc-0000-0000-0000-000000000001', '12 Bower St', 'Manly',
   'Replace two rotten fascia boards above the garage.', 'carpentry', 'scheduled', 'manual',
   'bbbbbbbb-0000-0000-0000-000000000003', 120000, date_trunc('day', now()) + interval '2 days 21 hours', date_trunc('day', now()) + interval '3 days 1 hour',
   now() - interval '4 days', now() - interval '3 days', null, null, null, null),
  ('dddddddd-0000-0000-0000-000000000006', 'cccccccc-0000-0000-0000-000000000002', '15 Addison Rd', 'Manly',
   'Gutter replacement, front and back.', 'gutters', 'in_progress', 'manual',
   'bbbbbbbb-0000-0000-0000-000000000002', 380000, now() - interval '3 hours', now() + interval '2 hours',
   now() - interval '6 days', now() - interval '5 days', now() - interval '3 hours', null, null, null),
  ('dddddddd-0000-0000-0000-000000000007', 'cccccccc-0000-0000-0000-000000000003', '7 Lauderdale Ave', 'Fairlight',
   'Garden beds and turf repair after the house wash.', 'gardening', 'done', 'manual',
   'bbbbbbbb-0000-0000-0000-000000000004', 54000, now() - interval '1 day', now() - interval '20 hours',
   now() - interval '8 days', now() - interval '7 days', now() - interval '1 day', now() - interval '20 hours', null, null),
  ('dddddddd-0000-0000-0000-000000000008', 'cccccccc-0000-0000-0000-000000000004', '3 The Corso', 'Manly',
   'Re-roof of rear extension.', 'roofing', 'invoiced', 'manual',
   'bbbbbbbb-0000-0000-0000-000000000002', 2700000, now() - interval '10 days', now() - interval '8 days',
   now() - interval '20 days', now() - interval '18 days', now() - interval '10 days', now() - interval '8 days', now() - interval '7 days', null),
  ('dddddddd-0000-0000-0000-000000000009', 'cccccccc-0000-0000-0000-000000000001', '12 Bower St', 'Manly',
   'New pergola, treated pine.', 'carpentry', 'paid', 'manual',
   'bbbbbbbb-0000-0000-0000-000000000003', 650000, now() - interval '30 days', now() - interval '28 days',
   now() - interval '40 days', now() - interval '38 days', now() - interval '30 days', now() - interval '28 days', now() - interval '27 days', now() - interval '20 days')
on conflict (id) do nothing;

insert into public.job_financials (job_id, customer_price_cents) values
  ('dddddddd-0000-0000-0000-000000000001', null),
  ('dddddddd-0000-0000-0000-000000000002', null),
  ('dddddddd-0000-0000-0000-000000000003', null),
  ('dddddddd-0000-0000-0000-000000000004', 95000),
  ('dddddddd-0000-0000-0000-000000000005', 135000),
  ('dddddddd-0000-0000-0000-000000000006', 420000),
  ('dddddddd-0000-0000-0000-000000000007', 60000),
  ('dddddddd-0000-0000-0000-000000000008', 3000000),
  ('dddddddd-0000-0000-0000-000000000009', 720000)
on conflict (job_id) do nothing;

insert into public.job_offers (job_id, trade_id, status, quote_cents, responded_at) values
  ('dddddddd-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000003', 'offered', null, null),
  ('dddddddd-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000002', 'accepted', 1850000, now() - interval '12 hours'),
  ('dddddddd-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000005', 'accepted', 1720000, now() - interval '6 hours'),
  ('dddddddd-0000-0000-0000-000000000004', 'bbbbbbbb-0000-0000-0000-000000000004', 'won', 85000, now() - interval '1 day'),
  ('dddddddd-0000-0000-0000-000000000005', 'bbbbbbbb-0000-0000-0000-000000000003', 'won', 120000, now() - interval '3 days'),
  ('dddddddd-0000-0000-0000-000000000006', 'bbbbbbbb-0000-0000-0000-000000000002', 'won', 380000, now() - interval '5 days'),
  ('dddddddd-0000-0000-0000-000000000007', 'bbbbbbbb-0000-0000-0000-000000000004', 'won', 54000, now() - interval '7 days'),
  ('dddddddd-0000-0000-0000-000000000008', 'bbbbbbbb-0000-0000-0000-000000000002', 'won', 2700000, now() - interval '18 days'),
  ('dddddddd-0000-0000-0000-000000000009', 'bbbbbbbb-0000-0000-0000-000000000003', 'won', 650000, now() - interval '38 days')
on conflict (job_id, trade_id) do nothing;

update public.job_offers set quote_note = 'Includes rebedding all ridge caps. 4 days on site.'
where job_id = 'dddddddd-0000-0000-0000-000000000003' and trade_id = 'bbbbbbbb-0000-0000-0000-000000000002';

insert into public.invoices (job_id, amount_cents, status, sent_at, paid_at) values
  ('dddddddd-0000-0000-0000-000000000008', 3000000, 'sent', now() - interval '7 days', null),
  ('dddddddd-0000-0000-0000-000000000009', 720000, 'paid', now() - interval '27 days', now() - interval '20 days')
on conflict (job_id) do nothing;

insert into public.commissions (job_id, kind, pct, amount_cents, trade_id, status) values
  ('dddddddd-0000-0000-0000-000000000008', 'referral', 10, 300000, 'bbbbbbbb-0000-0000-0000-000000000002', 'pending'),
  ('dddddddd-0000-0000-0000-000000000009', 'referral', 10, 72000, 'bbbbbbbb-0000-0000-0000-000000000003', 'due')
on conflict (job_id, kind) do nothing;

insert into public.job_notes (job_id, author_id, kind, body) values
  ('dddddddd-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000002', 'return_visit',
   'Downpipe bracket on the east side needs a part. Back Thursday.'),
  ('dddddddd-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000004', 'upsell',
   'Retaining wall behind the garden bed is leaning. Worth getting a carpenter or landscaper to look.');

-- Agent login for Bell Property (Kate).
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_user_meta_data, encrypted_password,
                        confirmation_token, recovery_token, email_change, email_change_token_new, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000006', 'authenticated', 'authenticated',
        'kate@example.com', now(), '{"full_name":"Kate (Bell Property)","password_set":true}', extensions.crypt('demo-pass-1234', extensions.gen_salt('bf')), '', '', '', '', now(), now())
on conflict (id) do nothing;
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email', jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), now(), now(), now()
from auth.users u where u.id = 'aaaaaaaa-0000-0000-0000-000000000006'
  and not exists (select 1 from auth.identities i where i.user_id = u.id);
update public.profiles set role = 'agent' where id = 'aaaaaaaa-0000-0000-0000-000000000006';
insert into public.agents (profile_id, customer_id)
values ('aaaaaaaa-0000-0000-0000-000000000006', 'cccccccc-0000-0000-0000-000000000002')
on conflict (profile_id) do nothing;
