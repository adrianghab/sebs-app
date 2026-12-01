-- Elements Defence: job workflow.
-- Every status change happens here, so the rules hold no matter which client calls.
--
--   new -> offered -> quoted -> accepted -> scheduled -> in_progress -> done -> invoiced -> paid
--   (owner can cancel any time before invoiced)

-- ---------------------------------------------------------------------------
-- Internal guards
-- ---------------------------------------------------------------------------
create or replace function public._require_owner()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then
    raise exception 'Owner only' using errcode = '42501';
  end if;
end $$;

create or replace function public._require_trade()
returns uuid language plpgsql stable security definer set search_path = public as $$
declare v_trade uuid := public.current_trade_id();
begin
  if v_trade is null then
    raise exception 'Not an active trade' using errcode = '42501';
  end if;
  return v_trade;
end $$;

create or replace function public._lock_job(p_job_id uuid)
returns public.jobs language plpgsql security definer set search_path = public as $$
declare v_job public.jobs;
begin
  select * into v_job from public.jobs where id = p_job_id for update;
  if not found then
    raise exception 'Job not found' using errcode = 'P0002';
  end if;
  return v_job;
end $$;

-- ---------------------------------------------------------------------------
-- Owner: offer a job to every active trade in its category
-- ---------------------------------------------------------------------------
create or replace function public.offer_job(p_job_id uuid)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_job public.jobs;
  v_count int;
begin
  perform public._require_owner();
  v_job := public._lock_job(p_job_id);
  if v_job.status not in ('new', 'offered') then
    raise exception 'Job % cannot be offered from status %', v_job.ref, v_job.status;
  end if;
  if v_job.category is null then
    raise exception 'Set a trade category before offering';
  end if;

  insert into public.job_offers (job_id, trade_id)
  select v_job.id, t.id
  from public.trades t
  where t.active and v_job.category = any (t.categories)
  on conflict (job_id, trade_id) do nothing;

  select count(*) into v_count from public.job_offers where job_id = v_job.id;
  if v_count = 0 then
    raise exception 'No active trades cover %', v_job.category;
  end if;

  update public.jobs
  set status = 'offered',
      offered_at = coalesce(offered_at, now()),
      attention_reason = null, attention_at = null
  where id = v_job.id;

  insert into public.job_financials (job_id) values (v_job.id) on conflict do nothing;
  return v_count;
end $$;

-- ---------------------------------------------------------------------------
-- Trade: accept with a quote, or decline
-- ---------------------------------------------------------------------------
create or replace function public.respond_to_offer(
  p_offer_id uuid, p_accept boolean, p_quote_cents int default null, p_note text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_trade uuid := public._require_trade();
  v_offer public.job_offers;
  v_job public.jobs;
begin
  select * into v_offer from public.job_offers where id = p_offer_id for update;
  if not found or v_offer.trade_id <> v_trade then
    raise exception 'Offer not found' using errcode = 'P0002';
  end if;
  v_job := public._lock_job(v_offer.job_id);
  if v_job.status not in ('offered', 'quoted') or v_offer.status not in ('offered', 'accepted') then
    raise exception 'This job is no longer open';
  end if;

  if p_accept then
    if p_quote_cents is null or p_quote_cents <= 0 then
      raise exception 'Enter your quote';
    end if;
    update public.job_offers
    set status = 'accepted', quote_cents = p_quote_cents,
        quote_note = nullif(trim(p_note), ''), responded_at = now()
    where id = v_offer.id;
    update public.jobs set status = 'quoted' where id = v_job.id and status = 'offered';
  else
    update public.job_offers
    set status = 'declined', quote_cents = null, responded_at = now(),
        quote_note = nullif(trim(p_note), '')
    where id = v_offer.id;
    -- Back to offered if nobody else has quoted.
    if not exists (select 1 from public.job_offers where job_id = v_job.id and status = 'accepted') then
      update public.jobs set status = 'offered' where id = v_job.id and status = 'quoted';
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Owner: pick the winning quote and set the customer price
-- ---------------------------------------------------------------------------
create or replace function public.pick_winner(p_offer_id uuid, p_customer_price_cents int)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_offer public.job_offers;
  v_job public.jobs;
begin
  perform public._require_owner();
  select * into v_offer from public.job_offers where id = p_offer_id for update;
  if not found then
    raise exception 'Offer not found' using errcode = 'P0002';
  end if;
  v_job := public._lock_job(v_offer.job_id);
  if v_job.status not in ('offered', 'quoted') then
    raise exception 'Job % already has a winner', v_job.ref;
  end if;
  if v_offer.status <> 'accepted' then
    raise exception 'That trade has not quoted';
  end if;
  if p_customer_price_cents is null or p_customer_price_cents < v_offer.quote_cents then
    raise exception 'Customer price must be at least the trade quote';
  end if;

  update public.job_offers set status = 'won' where id = v_offer.id;
  update public.job_offers set status = 'lost'
  where job_id = v_job.id and id <> v_offer.id and status in ('offered', 'accepted');

  update public.jobs
  set status = 'accepted', assigned_trade_id = v_offer.trade_id,
      trade_quote_cents = v_offer.quote_cents, accepted_at = now()
  where id = v_job.id;

  insert into public.job_financials (job_id, customer_price_cents)
  values (v_job.id, p_customer_price_cents)
  on conflict (job_id) do update set customer_price_cents = excluded.customer_price_cents;
end $$;

-- ---------------------------------------------------------------------------
-- Scheduling
-- ---------------------------------------------------------------------------
-- Customer (via server, service role): offer up to 3 windows.
create or replace function public.customer_offer_times(p_job_id uuid, p_windows jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_job public.jobs;
  v_window jsonb;
  v_n int := 0;
begin
  v_job := public._lock_job(p_job_id);
  if v_job.status <> 'accepted' then
    raise exception 'This job is not waiting for times';
  end if;
  if jsonb_array_length(p_windows) not between 1 and 3 then
    raise exception 'Offer between 1 and 3 times';
  end if;
  delete from public.time_options where job_id = p_job_id and proposed_by = 'customer' and not selected;
  for v_window in select * from jsonb_array_elements(p_windows) loop
    insert into public.time_options (job_id, proposed_by, starts_at, ends_at)
    values (p_job_id, 'customer', (v_window ->> 'starts_at')::timestamptz, (v_window ->> 'ends_at')::timestamptz);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- Trade: propose up to 3 alternatives when none of the customer's suit.
create or replace function public.trade_propose_times(p_job_id uuid, p_windows jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_trade uuid := public._require_trade();
  v_job public.jobs;
  v_window jsonb;
  v_n int := 0;
begin
  v_job := public._lock_job(p_job_id);
  if v_job.assigned_trade_id is distinct from v_trade then
    raise exception 'Not your job' using errcode = '42501';
  end if;
  if v_job.status <> 'accepted' then
    raise exception 'This job is not waiting for times';
  end if;
  if jsonb_array_length(p_windows) not between 1 and 3 then
    raise exception 'Propose between 1 and 3 times';
  end if;
  delete from public.time_options where job_id = p_job_id and proposed_by = 'trade' and not selected;
  for v_window in select * from jsonb_array_elements(p_windows) loop
    insert into public.time_options (job_id, proposed_by, starts_at, ends_at)
    values (p_job_id, 'trade', (v_window ->> 'starts_at')::timestamptz, (v_window ->> 'ends_at')::timestamptz);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

create or replace function public._lock_in_time(v_option public.time_options)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.time_options set selected = (id = v_option.id) where job_id = v_option.job_id;
  update public.jobs
  set status = 'scheduled', scheduled_start = v_option.starts_at,
      scheduled_end = v_option.ends_at, scheduled_at = now()
  where id = v_option.job_id;
end $$;

-- Trade picks one of the customer's windows.
create or replace function public.trade_pick_time(p_option_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_trade uuid := public._require_trade();
  v_option public.time_options;
  v_job public.jobs;
begin
  select * into v_option from public.time_options where id = p_option_id;
  if not found then raise exception 'Time not found' using errcode = 'P0002'; end if;
  v_job := public._lock_job(v_option.job_id);
  if v_job.assigned_trade_id is distinct from v_trade then
    raise exception 'Not your job' using errcode = '42501';
  end if;
  if v_job.status <> 'accepted' or v_option.proposed_by <> 'customer' then
    raise exception 'Pick one of the customer''s times';
  end if;
  perform public._lock_in_time(v_option);
end $$;

-- Customer (via server, service role) picks one of the trade's alternatives.
create or replace function public.customer_pick_time(p_option_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_option public.time_options;
  v_job public.jobs;
begin
  select * into v_option from public.time_options where id = p_option_id;
  if not found then raise exception 'Time not found' using errcode = 'P0002'; end if;
  v_job := public._lock_job(v_option.job_id);
  if v_job.status <> 'accepted' or v_option.proposed_by <> 'trade' then
    raise exception 'That time is no longer available';
  end if;
  perform public._lock_in_time(v_option);
end $$;

-- ---------------------------------------------------------------------------
-- On site
-- ---------------------------------------------------------------------------
create or replace function public.start_job(p_job_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_trade uuid := public._require_trade();
  v_job public.jobs := public._lock_job(p_job_id);
begin
  if v_job.assigned_trade_id is distinct from v_trade then
    raise exception 'Not your job' using errcode = '42501';
  end if;
  if v_job.status <> 'scheduled' then
    raise exception 'Job must be scheduled before it starts';
  end if;
  update public.jobs set status = 'in_progress', started_at = now() where id = p_job_id;
end $$;

create or replace function public.mark_job_done(p_job_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_trade uuid := public._require_trade();
  v_job public.jobs := public._lock_job(p_job_id);
begin
  if v_job.assigned_trade_id is distinct from v_trade then
    raise exception 'Not your job' using errcode = '42501';
  end if;
  if v_job.status <> 'in_progress' then
    raise exception 'Start the job before marking it done';
  end if;
  if not exists (select 1 from public.job_photos where job_id = p_job_id and kind = 'after') then
    raise exception 'Add at least one after photo first';
  end if;
  update public.jobs set status = 'done', done_at = now() where id = p_job_id;
end $$;

-- Trade flags a problem (can't complete / return visit). Always needs a reason.
create or replace function public.flag_problem(p_job_id uuid, p_kind public.note_kind, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_trade uuid := public._require_trade();
  v_job public.jobs := public._lock_job(p_job_id);
  v_id uuid;
begin
  if v_job.assigned_trade_id is distinct from v_trade then
    raise exception 'Not your job' using errcode = '42501';
  end if;
  if p_kind not in ('cant_complete', 'return_visit') then
    raise exception 'Use a note for anything else';
  end if;
  if coalesce(length(trim(p_body)), 0) < 3 then
    raise exception 'Say what the problem is';
  end if;
  insert into public.job_notes (job_id, author_id, kind, body)
  values (p_job_id, auth.uid(), p_kind, trim(p_body))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.resolve_problem(p_note_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require_owner();
  update public.job_notes set resolved_at = now(), resolved_by = auth.uid()
  where id = p_note_id and resolved_at is null;
end $$;

-- ---------------------------------------------------------------------------
-- Approval, invoice record and commissions
-- ---------------------------------------------------------------------------
create or replace function public.approve_job(p_job_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_job public.jobs;
  v_fin public.job_financials;
  v_invoice uuid;
begin
  perform public._require_owner();
  v_job := public._lock_job(p_job_id);
  if v_job.status <> 'done' then
    raise exception 'Only finished jobs can be approved';
  end if;
  select * into v_fin from public.job_financials where job_id = p_job_id;
  if v_fin.customer_price_cents is null then
    raise exception 'Set the customer price first';
  end if;

  update public.jobs set status = 'invoiced', approved_at = now() where id = p_job_id;

  insert into public.invoices (job_id, amount_cents)
  values (p_job_id, v_fin.customer_price_cents)
  on conflict (job_id) do update set amount_cents = excluded.amount_cents, status = 'draft'
  returning id into v_invoice;

  -- What Seb earns: commission_pct of the customer price.
  insert into public.commissions (job_id, kind, pct, amount_cents, trade_id)
  values (
    p_job_id, 'referral', v_fin.commission_pct,
    round(v_fin.customer_price_cents * v_fin.commission_pct / 100.0)::int,
    v_job.assigned_trade_id
  )
  on conflict (job_id, kind) do update
    set pct = excluded.pct, amount_cents = excluded.amount_cents, status = 'pending';

  -- What Seb owes the trade who found an upsell.
  if v_job.found_by_trade_id is not null then
    insert into public.commissions (job_id, kind, pct, amount_cents, trade_id)
    values (
      p_job_id, 'upsell_share', v_fin.upsell_share_pct,
      round(v_fin.customer_price_cents * v_fin.upsell_share_pct / 100.0)::int,
      v_job.found_by_trade_id
    )
    on conflict (job_id, kind) do update
      set pct = excluded.pct, amount_cents = excluded.amount_cents, status = 'pending';
  end if;

  return v_invoice;
end $$;

create or replace function public.mark_job_paid(p_job_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_job public.jobs;
begin
  perform public._require_owner();
  v_job := public._lock_job(p_job_id);
  if v_job.status <> 'invoiced' then
    raise exception 'Only invoiced jobs can be marked paid';
  end if;
  update public.jobs set status = 'paid', paid_at = now() where id = p_job_id;
  update public.invoices set status = 'paid', paid_at = now() where job_id = p_job_id;
  update public.commissions set status = 'due' where job_id = p_job_id and status = 'pending';
end $$;

create or replace function public.cancel_job(p_job_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_job public.jobs;
begin
  perform public._require_owner();
  v_job := public._lock_job(p_job_id);
  if v_job.status in ('invoiced', 'paid', 'cancelled') then
    raise exception 'Job % cannot be cancelled from status %', v_job.ref, v_job.status;
  end if;
  update public.jobs
  set status = 'cancelled', cancelled_at = now(), cancel_reason = nullif(trim(p_reason), '')
  where id = p_job_id;
  update public.job_offers set status = 'lost'
  where job_id = p_job_id and status in ('offered', 'accepted');
end $$;

-- Owner: move a job to a different trade before it is invoiced.
create or replace function public.reassign_job(p_job_id uuid, p_trade_id uuid, p_quote_cents int)
returns void language plpgsql security definer set search_path = public as $$
declare v_job public.jobs;
begin
  perform public._require_owner();
  v_job := public._lock_job(p_job_id);
  if v_job.status not in ('accepted', 'scheduled', 'in_progress') then
    raise exception 'Reassign only after a winner is picked and before the job is done';
  end if;
  update public.job_offers set status = 'lost' where job_id = p_job_id and status = 'won';
  insert into public.job_offers (job_id, trade_id, status, quote_cents, responded_at)
  values (p_job_id, p_trade_id, 'won', p_quote_cents, now())
  on conflict (job_id, trade_id) do update
    set status = 'won', quote_cents = excluded.quote_cents, responded_at = now();
  delete from public.time_options where job_id = p_job_id;
  update public.jobs
  set assigned_trade_id = p_trade_id, trade_quote_cents = p_quote_cents,
      status = 'accepted', scheduled_start = null, scheduled_end = null, started_at = null
  where id = p_job_id;
end $$;

-- ---------------------------------------------------------------------------
-- Upsell: turn a trade's note into a new linked lead
-- ---------------------------------------------------------------------------
create or replace function public.create_upsell_job(
  p_note_id uuid, p_category text, p_description text
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_note public.job_notes;
  v_parent public.jobs;
  v_finder uuid;
  v_new uuid;
begin
  perform public._require_owner();
  select * into v_note from public.job_notes where id = p_note_id for update;
  if not found then raise exception 'Note not found' using errcode = 'P0002'; end if;
  if v_note.upsell_job_id is not null then
    raise exception 'An upsell job already exists for this note';
  end if;
  select * into v_parent from public.jobs where id = v_note.job_id;
  select id into v_finder from public.trades where profile_id = v_note.author_id;

  insert into public.jobs (customer_id, address, suburb, description, category, source,
                           parent_job_id, found_by_trade_id, created_by)
  values (v_parent.customer_id, v_parent.address, v_parent.suburb,
          coalesce(nullif(trim(p_description), ''), v_note.body), p_category, 'upsell',
          v_parent.id, v_finder, auth.uid())
  returning id into v_new;

  insert into public.job_financials (job_id) values (v_new);
  update public.job_notes set upsell_job_id = v_new, resolved_at = now(), resolved_by = auth.uid()
  where id = p_note_id;
  return v_new;
end $$;

-- ---------------------------------------------------------------------------
-- Scheduled: flag offers with no response after 24 hours (run by pg_cron)
-- ---------------------------------------------------------------------------
create or replace function public.flag_stale_offers()
returns int language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  update public.jobs j
  set attention_reason = 'No trade has responded in 24 hours', attention_at = now()
  where j.status = 'offered'
    and j.offered_at < now() - interval '24 hours'
    and j.attention_reason is null
    and not exists (
      select 1 from public.job_offers o
      where o.job_id = j.id and o.status in ('accepted', 'declined')
    );
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------
revoke all on all functions in schema public from public, anon;

grant execute on function
  public.is_owner(), public.current_trade_id(), public.current_role_name(),
  public.trade_was_offered(uuid), public.trade_is_assigned(uuid),
  public.offer_job(uuid),
  public.respond_to_offer(uuid, boolean, int, text),
  public.pick_winner(uuid, int),
  public.trade_propose_times(uuid, jsonb),
  public.trade_pick_time(uuid),
  public.start_job(uuid),
  public.mark_job_done(uuid),
  public.flag_problem(uuid, public.note_kind, text),
  public.resolve_problem(uuid),
  public.approve_job(uuid),
  public.mark_job_paid(uuid),
  public.cancel_job(uuid, text),
  public.reassign_job(uuid, uuid, int),
  public.create_upsell_job(uuid, text, text)
to authenticated;

-- Customer-link actions and the cron job run only with the service role.
grant execute on function
  public.customer_offer_times(uuid, jsonb),
  public.customer_pick_time(uuid),
  public.flag_stale_offers()
to service_role;

-- Trigger functions still need to run for everyone.
grant execute on function public.touch_updated_at(), public.guard_profile_role() to authenticated, service_role;
