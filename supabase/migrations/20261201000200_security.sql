-- Elements Defence: identity helpers, row-level security and grants.
--
-- Model:
--   owner  -> reads and writes everything
--   trade  -> reads only jobs they were offered (through trade_job_view),
--             their own offers, photos/notes/time options on those jobs.
--             Every state change goes through the RPCs in the workflow migration.
--   anon   -> nothing. Customer links are served by server code with the service role.

-- ---------------------------------------------------------------------------
-- Identity helpers (security definer so policies can call them without recursion)
-- ---------------------------------------------------------------------------
create or replace function public.current_role_name()
returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_owner()
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'owner' from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.current_trade_id()
returns uuid
language sql stable security definer set search_path = public as $$
  select t.id from public.trades t where t.profile_id = auth.uid() and t.active
$$;

-- Was the current trade offered this job (any offer status)?
create or replace function public.trade_was_offered(p_job_id uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.job_offers o
    where o.job_id = p_job_id and o.trade_id = public.current_trade_id()
  )
$$;

-- Is the current trade the assigned (winning) trade on this job?
create or replace function public.trade_is_assigned(p_job_id uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.jobs j
    where j.id = p_job_id
      and j.assigned_trade_id is not null
      and j.assigned_trade_id = public.current_trade_id()
  )
$$;

-- ---------------------------------------------------------------------------
-- New auth user -> profile. Role is always 'trade'; the owner is promoted by SQL.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    'trade'
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only the owner can change anyone's role.
-- Not security definer, so current_user is the caller's database role.
create or replace function public.guard_profile_role()
returns trigger
language plpgsql set search_path = public as $$
begin
  if new.role is distinct from old.role
     and current_user not in ('service_role', 'postgres', 'supabase_admin')
     and not public.is_owner() then
    raise exception 'Only the owner can change roles' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger profiles_guard_role before update on public.profiles
  for each row execute function public.guard_profile_role();

-- ---------------------------------------------------------------------------
-- Grants: nothing for anon; authenticated gets table access filtered by RLS.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Tokens are server-only: no client access at all, even for the owner.
revoke all on public.integration_tokens from authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.trade_categories enable row level security;
alter table public.trades enable row level security;
alter table public.customers enable row level security;
alter table public.inbound_emails enable row level security;
alter table public.jobs enable row level security;
alter table public.job_financials enable row level security;
alter table public.job_offers enable row level security;
alter table public.time_options enable row level security;
alter table public.job_photos enable row level security;
alter table public.job_notes enable row level security;
alter table public.invoices enable row level security;
alter table public.commissions enable row level security;
alter table public.integration_tokens enable row level security;

-- Owner: full access on every table (one policy each).
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'trade_categories', 'trades', 'customers', 'inbound_emails', 'jobs',
    'job_financials', 'job_offers', 'time_options', 'job_photos', 'job_notes',
    'invoices', 'commissions'
  ] loop
    execute format(
      'create policy owner_all on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())',
      t
    );
  end loop;
end $$;

-- profiles: everyone reads and edits their own row (role change blocked by trigger).
create policy profile_self_select on public.profiles
  for select to authenticated using (id = auth.uid());
create policy profile_self_update on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- trade_categories: any signed-in user can read.
create policy categories_read on public.trade_categories
  for select to authenticated using (true);

-- trades: a trade reads its own row.
create policy trade_self_select on public.trades
  for select to authenticated using (profile_id = auth.uid());

-- jobs / customers / job_financials / invoices / commissions / inbound_emails:
-- owner only (trades read jobs through trade_job_view).

-- job_offers: a trade reads only its own offers.
create policy offer_own_select on public.job_offers
  for select to authenticated using (trade_id = public.current_trade_id());

-- time_options: the assigned trade reads them.
create policy time_assigned_select on public.time_options
  for select to authenticated using (public.trade_is_assigned(job_id));

-- job_photos: offered trades see lead photos; the assigned trade sees all and
-- can add before/after photos of its own.
create policy photo_trade_select on public.job_photos
  for select to authenticated using (
    (kind = 'lead' and public.trade_was_offered(job_id))
    or public.trade_is_assigned(job_id)
  );
create policy photo_trade_insert on public.job_photos
  for insert to authenticated with check (
    kind in ('before', 'after')
    and uploaded_by = auth.uid()
    and public.trade_is_assigned(job_id)
  );

-- job_notes: the assigned trade reads its own notes and adds new ones.
create policy note_trade_select on public.job_notes
  for select to authenticated using (author_id = auth.uid() and public.trade_is_assigned(job_id));
create policy note_trade_insert on public.job_notes
  for insert to authenticated with check (
    author_id = auth.uid()
    and resolved_at is null
    and upsell_job_id is null
    and public.trade_is_assigned(job_id)
  );

-- ---------------------------------------------------------------------------
-- Trade-facing view: only safe columns, only jobs the trade was offered.
-- Runs as the view owner (bypasses jobs RLS) and filters explicitly.
-- Shows the full address on offer (per the plan); customer phone and email are
-- never exposed. Schedule and agreed price show only to the winning trade.
-- ---------------------------------------------------------------------------
create or replace view public.trade_job_view
with (security_barrier = true) as
select
  j.id,
  j.ref,
  j.address,
  j.suburb,
  j.description,
  j.category,
  c.name as customer_name,
  case
    when j.assigned_trade_id = o.trade_id then j.status::text
    when o.status in ('lost', 'declined') then 'closed'
    when j.status in ('new', 'offered', 'quoted') then 'open'
    else 'closed'
  end as trade_status,
  j.status::text = 'cancelled' as cancelled,
  (j.assigned_trade_id = o.trade_id) as is_mine,
  case when j.assigned_trade_id = o.trade_id then j.scheduled_start end as scheduled_start,
  case when j.assigned_trade_id = o.trade_id then j.scheduled_end end as scheduled_end,
  case when j.assigned_trade_id = o.trade_id then j.trade_quote_cents end as agreed_quote_cents,
  o.id as offer_id,
  o.status as offer_status,
  o.quote_cents as my_quote_cents,
  o.quote_note as my_quote_note,
  o.offered_at,
  o.responded_at,
  j.created_at,
  j.updated_at
from public.job_offers o
join public.jobs j on j.id = o.job_id
left join public.customers c on c.id = j.customer_id
where o.trade_id = public.current_trade_id();

revoke all on public.trade_job_view from anon;
grant select on public.trade_job_view to authenticated;
