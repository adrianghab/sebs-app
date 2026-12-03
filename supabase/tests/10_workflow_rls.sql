-- End-to-end check of the job workflow and access rules.
-- Run by scripts/db-test.sh after the migrations. Any failure aborts with an error.
\set ON_ERROR_STOP on
set client_min_messages = notice;

-- Test helpers ---------------------------------------------------------------
create schema t;
create function t.as_user(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_id::text, false);
end $$;
create function t.ok(p_cond boolean, p_msg text) returns void language plpgsql as $$
begin
  if not coalesce(p_cond, false) then raise exception 'FAILED: %', p_msg; end if;
  raise notice 'ok - %', p_msg;
end $$;
grant usage on schema t to authenticated, service_role, anon;
grant execute on all functions in schema t to authenticated, service_role, anon;

-- People ------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'seb@test', '{"full_name":"Seb"}'),
  ('00000000-0000-0000-0000-0000000000a1', 'jonah@test', '{"full_name":"Jonah"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'rival@test', '{"full_name":"Rival Roofer"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'byron@test', '{"full_name":"Byron"}');
update public.profiles set role = 'owner' where email = 'seb@test';
insert into public.trades (id, profile_id, business_name, categories) values
  ('10000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'Jonah Roofing', '{roofing}'),
  ('10000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b1', 'Rival Roofing', '{roofing}'),
  ('10000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c1', 'Byron Gardens', '{gardening}');

select t.ok((select count(*) = 4 from public.profiles), 'new auth users get a profile');
select t.ok((select role = 'trade' from public.profiles where email = 'jonah@test'), 'new users default to trade');

-- Owner creates and offers a job -------------------------------------------------
set role authenticated;
select t.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.customers (id, name, email, phone)
values ('20000000-0000-0000-0000-000000000001', 'Pat Customer', 'pat@test', '0400000000');
insert into public.jobs (id, customer_id, address, suburb, description, category)
values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
        '1 Smith St', 'Manly', 'Replace cracked tiles', 'roofing');
select t.ok(public.offer_job('30000000-0000-0000-0000-000000000001') = 2, 'job offered to the 2 roofers only');
select t.ok((select status = 'offered' from public.jobs where id = '30000000-0000-0000-0000-000000000001'), 'job is offered');

-- Trade visibility --------------------------------------------------------------
select t.as_user('00000000-0000-0000-0000-0000000000a1');
select t.ok((select count(*) = 1 from public.trade_job_view), 'roofer sees the offered job in their view');
select t.ok((select customer_name = 'Pat Customer' from public.trade_job_view), 'roofer sees customer name');
select t.ok((select count(*) = 0 from public.jobs), 'roofer cannot read the jobs table');
select t.ok((select count(*) = 0 from public.customers), 'roofer cannot read customer contact details');
select t.ok((select count(*) = 0 from public.job_financials), 'roofer cannot read prices or commission');
select t.ok((select count(*) = 1 from public.job_offers), 'roofer sees only their own offer');

select t.as_user('00000000-0000-0000-0000-0000000000c1');
select t.ok((select count(*) = 0 from public.trade_job_view), 'gardener sees no roofing jobs');

-- Quotes ------------------------------------------------------------------------
select t.as_user('00000000-0000-0000-0000-0000000000a1');
select public.respond_to_offer((select offer_id from public.trade_job_view), true, 2700000, 'Can start Monday');
select t.as_user('00000000-0000-0000-0000-0000000000b1');
select public.respond_to_offer((select offer_id from public.trade_job_view), true, 2600000, null);
select t.ok((select count(*) = 1 from public.job_offers), 'rival still sees only their own offer');
select t.ok((select my_quote_cents = 2600000 from public.trade_job_view), 'rival sees own quote');

do $$ begin
  perform public.pick_winner((select offer_id from public.trade_job_view), 3000000);
  raise exception 'FAILED: trade was able to pick a winner';
exception when insufficient_privilege then raise notice 'ok - trade cannot pick a winner';
end $$;

-- Owner picks Jonah ----------------------------------------------------------------
select t.as_user('00000000-0000-0000-0000-00000000000a');
select t.ok((select status = 'quoted' from public.jobs where id = '30000000-0000-0000-0000-000000000001'), 'job is quoted');
do $$ begin
  perform public.pick_winner(
    (select id from public.job_offers where trade_id = '10000000-0000-0000-0000-0000000000a1'), 2000000);
  raise exception 'FAILED: price below quote accepted';
exception when raise_exception then
  if sqlerrm like 'FAILED%' then raise; end if;
  raise notice 'ok - customer price below quote is rejected';
end $$;
select public.pick_winner(
  (select id from public.job_offers where trade_id = '10000000-0000-0000-0000-0000000000a1'), 3000000);
select t.ok((select status = 'lost' from public.job_offers where trade_id = '10000000-0000-0000-0000-0000000000b1'), 'other offer closes');

select t.as_user('00000000-0000-0000-0000-0000000000b1');
select t.ok((select trade_status = 'closed' and scheduled_start is null from public.trade_job_view), 'losing trade sees job as closed');

-- Scheduling ----------------------------------------------------------------------
do $$ begin
  perform public.customer_offer_times('30000000-0000-0000-0000-000000000001', '[]'::jsonb);
  raise exception 'FAILED: signed-in user called a customer-only function';
exception when insufficient_privilege then raise notice 'ok - customer functions are service-role only';
end $$;

reset role;
set role service_role;
select t.ok(public.customer_offer_times('30000000-0000-0000-0000-000000000001', '[
  {"starts_at":"2026-12-07T21:00:00Z","ends_at":"2026-12-08T01:00:00Z"},
  {"starts_at":"2026-12-08T21:00:00Z","ends_at":"2026-12-09T01:00:00Z"},
  {"starts_at":"2026-12-09T21:00:00Z","ends_at":"2026-12-10T01:00:00Z"}]'::jsonb) = 3, 'customer offers 3 windows');
reset role;
set role authenticated;

select t.as_user('00000000-0000-0000-0000-0000000000b1');
select t.ok((select count(*) = 0 from public.time_options), 'losing trade cannot see time options');

select t.as_user('00000000-0000-0000-0000-0000000000a1');
select t.ok((select count(*) = 3 from public.time_options), 'winning trade sees 3 windows');
select public.trade_pick_time((select id from public.time_options order by starts_at limit 1 offset 1));
select t.ok((select trade_status = 'scheduled' and scheduled_start is not null from public.trade_job_view), 'job scheduled for winner');

-- On site --------------------------------------------------------------------------
select t.as_user('00000000-0000-0000-0000-0000000000b1');
do $$ begin
  perform public.start_job('30000000-0000-0000-0000-000000000001');
  raise exception 'FAILED: losing trade started the job';
exception when insufficient_privilege then raise notice 'ok - only the assigned trade can start';
end $$;
do $$ begin
  insert into public.job_photos (job_id, kind, storage_path, uploaded_by)
  values ('30000000-0000-0000-0000-000000000001', 'after', 'x/after/rival.jpg', auth.uid());
  raise exception 'FAILED: losing trade uploaded a photo';
exception when insufficient_privilege then raise notice 'ok - only the assigned trade can add photos';
end $$;

select t.as_user('00000000-0000-0000-0000-0000000000a1');
select public.start_job('30000000-0000-0000-0000-000000000001');
do $$ begin
  perform public.mark_job_done('30000000-0000-0000-0000-000000000001');
  raise exception 'FAILED: done without an after photo';
exception when raise_exception then
  if sqlerrm like 'FAILED%' then raise; end if;
  raise notice 'ok - job done needs an after photo';
end $$;
insert into public.job_photos (job_id, kind, storage_path, uploaded_by)
values ('30000000-0000-0000-0000-000000000001', 'after', '30000000-0000-0000-0000-000000000001/after/a.jpg', auth.uid());
select public.flag_problem('30000000-0000-0000-0000-000000000001', 'return_visit', 'Need to come back for flashing');
insert into public.job_notes (job_id, author_id, kind, body)
values ('30000000-0000-0000-0000-000000000001', auth.uid(), 'upsell', 'Gutters are rusted through, worth replacing');
select public.mark_job_done('30000000-0000-0000-0000-000000000001');

do $$ begin
  perform public.approve_job('30000000-0000-0000-0000-000000000001');
  raise exception 'FAILED: trade approved a job';
exception when insufficient_privilege then raise notice 'ok - trades cannot approve';
end $$;

-- Owner approves: invoice + 10% commission ------------------------------------------
select t.as_user('00000000-0000-0000-0000-00000000000a');
select t.ok((select count(*) = 1 from public.job_notes where kind = 'return_visit' and resolved_at is null), 'problem shows on owner list');
select public.approve_job('30000000-0000-0000-0000-000000000001');
select t.ok((select amount_cents = 300000 from public.commissions where kind = 'referral'), '$30,000 job at 10% = $3,000 commission');
select t.ok((select amount_cents = 3000000 and status = 'draft' from public.invoices), 'draft invoice for the customer price');
select public.mark_job_paid('30000000-0000-0000-0000-000000000001');
select t.ok((select status = 'due' from public.commissions where kind = 'referral'), 'commission due once paid');

-- Upsell from the trade's note ---------------------------------------------------------
select public.create_upsell_job(
  (select id from public.job_notes where kind = 'upsell'), 'roofing', 'Replace gutters');
select t.ok((select count(*) = 1 from public.jobs where source = 'upsell'
             and found_by_trade_id = '10000000-0000-0000-0000-0000000000a1'), 'upsell job linked to finder');
select public.offer_job((select id from public.jobs where source = 'upsell'));

select t.as_user('00000000-0000-0000-0000-0000000000a1');
select public.respond_to_offer((select offer_id from public.trade_job_view where trade_status = 'open'), true, 80000, null);
select t.as_user('00000000-0000-0000-0000-00000000000a');
select public.pick_winner((select o.id from public.job_offers o join public.jobs j on j.id = o.job_id
                           where j.source = 'upsell' and o.status = 'accepted'), 100000);
reset role;
set role service_role;
select public.customer_offer_times((select id from public.jobs where source = 'upsell'),
  '[{"starts_at":"2026-12-14T21:00:00Z","ends_at":"2026-12-15T01:00:00Z"}]');
reset role;
set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000a1');
select public.trade_pick_time((select o.id from public.time_options o join public.trade_job_view v on v.id = o.job_id
                               where v.trade_status = 'accepted'));
select public.start_job((select id from public.trade_job_view where trade_status = 'scheduled'));
insert into public.job_photos (job_id, kind, storage_path, uploaded_by)
select id, 'after', id || '/after/b.jpg', auth.uid() from public.trade_job_view where trade_status = 'in_progress';
select public.mark_job_done((select id from public.trade_job_view where trade_status = 'in_progress'));
select t.ok((select count(*) = 0 from public.commissions), 'trades cannot read commissions');
select t.ok((select count(*) = 0 from public.invoices), 'trades cannot read invoices');

select t.as_user('00000000-0000-0000-0000-00000000000a');
select public.approve_job((select id from public.jobs where source = 'upsell'));
select t.ok((select amount_cents = 10000 and trade_id = '10000000-0000-0000-0000-0000000000a1'
             from public.commissions where kind = 'upsell_share'), '$1,000 upsell = $100 owed to the trade who found it');

-- Ratings ----------------------------------------------------------------------------------
select t.as_user('00000000-0000-0000-0000-0000000000a1');
do $$ begin
  perform public.customer_rate_job('30000000-0000-0000-0000-000000000001', 5, 'x');
  raise exception 'FAILED: signed-in user rated a job';
exception when insufficient_privilege then raise notice 'ok - only the customer link can rate';
end $$;
select t.ok((select count(*) = 0 from public.job_reviews), 'trades cannot read reviews');
reset role;
set role service_role;
select public.customer_rate_job('30000000-0000-0000-0000-000000000001', 3, 'Left some mess');
reset role;
set role authenticated;
select t.as_user('00000000-0000-0000-0000-00000000000a');
select t.ok((select rating = 3 from public.job_reviews), 'owner sees the 3-star rating');
select public.follow_up_review((select id from public.job_reviews));
select t.ok((select followed_up_at is not null from public.job_reviews), 'owner marks it followed up');

-- Agents ------------------------------------------------------------------------------------
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'kate@agency.test', '{"full_name":"Kate Agent"}');
update public.profiles set role = 'agent' where email = 'kate@agency.test';
insert into public.agents (profile_id, customer_id)
values ('00000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-000000000001');
set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000e1');
select t.ok((select count(*) >= 1 from public.agent_job_view), 'agent sees jobs for their customer record');
select t.ok((select price_cents = 3000000 from public.agent_job_view where ref = (select min(ref) from public.agent_job_view)), 'agent sees the price they pay');
select t.ok((select count(*) = 0 from public.jobs), 'agent cannot read the jobs table');
select t.ok((select count(*) = 0 from public.job_offers), 'agent cannot see trade quotes');
select t.ok((select count(*) = 0 from public.job_financials), 'agent cannot read commission');
select public.agent_submit_job('8 Agent Ave', 'Freshwater', 'Tenant reports leaking tap', 'plumbing');
select t.ok((select count(*) = 1 from public.agent_job_view where address = '8 Agent Ave' and status = 'new'), 'agent submits a job as a new lead');
select t.as_user('00000000-0000-0000-0000-0000000000a1');
select t.ok((select count(*) = 0 from public.agent_job_view), 'trades see nothing in the agent view');
select t.as_user('00000000-0000-0000-0000-00000000000a');
select t.ok((select attention_reason is not null and source = 'agent' from public.jobs where address = '8 Agent Ave'), 'owner sees the agent request flagged');

-- System paid (Xero sync) ---------------------------------------------------------------------
select t.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin
  perform public.system_mark_job_paid('30000000-0000-0000-0000-000000000001');
  raise exception 'FAILED: signed-in user called the system paid function';
exception when insufficient_privilege then raise notice 'ok - system paid is service-role only';
end $$;
reset role;
set role service_role;
select t.ok(public.system_mark_job_paid((select id from public.jobs where source = 'upsell')), 'Xero sync marks an invoiced job paid');
select t.ok(not public.system_mark_job_paid((select id from public.jobs where source = 'upsell')), 'and does nothing the second time');
reset role;
set role authenticated;

-- Role escalation and anon ---------------------------------------------------------------
select t.as_user('00000000-0000-0000-0000-0000000000a1');
do $$ begin
  update public.profiles set role = 'owner' where id = auth.uid();
  raise exception 'FAILED: trade promoted themselves';
exception when insufficient_privilege then raise notice 'ok - trades cannot change their role';
end $$;

reset role;
set role anon;
do $$ begin
  perform 1 from public.trade_job_view;
  raise exception 'FAILED: anon read the trade view';
exception when insufficient_privilege then raise notice 'ok - anon has no access';
end $$;
reset role;

-- Function lock-down: only the intended functions are callable by signed-in users and anon.
do $$
declare r record; bad text := '';
begin
  for r in
    select p.oid::regprocedure::text as fn,
           has_function_privilege('authenticated', p.oid, 'execute') as auth_x,
           has_function_privilege('anon', p.oid, 'execute') as anon_x
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
  loop
    if r.anon_x then bad := bad || ' anon:' || r.fn; end if;
    if r.auth_x and (r.fn like '\_%' or r.fn like 'customer\_%' or r.fn like 'system\_%'
                     or r.fn like 'flag_stale_offers%' or r.fn like 'handle_new_user%') then
      bad := bad || ' authenticated:' || r.fn;
    end if;
  end loop;
  if bad <> '' then raise exception 'FAILED: functions left open:%', bad; end if;
  raise notice 'ok - internal and customer-link functions are not callable by users';
end $$;

-- Stale offers ------------------------------------------------------------------------------
insert into public.jobs (id, address, description, category, status, offered_at)
values ('30000000-0000-0000-0000-000000000009', '9 Old St', 'Hedge trim', 'gardening', 'offered', now() - interval '25 hours');
select t.ok(public.flag_stale_offers() = 1, 'stale offer flagged after 24 hours');

select 'ALL TESTS PASSED' as result;
