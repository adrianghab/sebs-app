-- Real estate agent logins.
-- An agent is linked to their customer record (type 'agency'). They can submit
-- jobs, add photos to them, and track status and the price they'll pay.
-- They never see trade quotes, commission, or other customers' jobs.

create table public.agents (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.agents enable row level security;
create policy owner_all on public.agents for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
create policy agent_self_select on public.agents for select to authenticated
  using (profile_id = auth.uid());
grant select, insert, update, delete on public.agents to authenticated;
revoke all on public.agents from anon;

create or replace function public.current_agent_customer_id()
returns uuid language sql stable security definer set search_path = public as $$
  select a.customer_id from public.agents a
  join public.profiles p on p.id = a.profile_id
  where a.profile_id = auth.uid() and a.active and p.role = 'agent'
$$;

create or replace function public.agent_owns_job(p_job_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.jobs j
    where j.id = p_job_id and j.customer_id is not null
      and j.customer_id = public.current_agent_customer_id()
  )
$$;

-- Agents see and add lead photos on their own jobs.
create policy photo_agent_select on public.job_photos
  for select to authenticated using (public.agent_owns_job(job_id));
create policy photo_agent_insert on public.job_photos
  for insert to authenticated with check (
    kind = 'lead' and uploaded_by = auth.uid() and public.agent_owns_job(job_id)
  );

-- Agent-facing view: their jobs, the price they pay, nothing about trades' quotes.
create or replace view public.agent_job_view
with (security_barrier = true) as
select
  j.id,
  j.ref,
  j.address,
  j.suburb,
  j.description,
  j.category,
  j.status::text as status,
  j.scheduled_start,
  j.scheduled_end,
  f.customer_price_cents as price_cents,
  t.business_name as trade_name,
  j.created_at,
  j.updated_at
from public.jobs j
left join public.job_financials f on f.job_id = j.id
left join public.trades t on t.id = j.assigned_trade_id
where j.customer_id is not null
  and j.customer_id = public.current_agent_customer_id();

revoke all on public.agent_job_view from anon;
grant select on public.agent_job_view to authenticated;

-- Agent submits a new job request. Lands as a 'new' lead for Seb to check.
create or replace function public.agent_submit_job(
  p_address text, p_suburb text, p_description text, p_category text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_customer uuid := public.current_agent_customer_id();
  v_id uuid;
begin
  if v_customer is null then
    raise exception 'Not an active agent' using errcode = '42501';
  end if;
  if coalesce(length(trim(p_address)), 0) < 3 then raise exception 'Add the property address'; end if;
  if coalesce(length(trim(p_description)), 0) < 3 then raise exception 'Describe what needs doing'; end if;
  insert into public.jobs (customer_id, address, suburb, description, category, source, created_by,
                           attention_reason, attention_at)
  values (v_customer, trim(p_address), nullif(trim(p_suburb), ''), trim(p_description),
          nullif(p_category, ''), 'agent', auth.uid(), 'New request from an agent', now())
  returning id into v_id;
  insert into public.job_financials (job_id) values (v_id);
  return v_id;
end $$;

revoke all on function public.current_agent_customer_id(), public.agent_owns_job(uuid),
  public.agent_submit_job(text, text, text, text) from public, anon;
grant execute on function public.current_agent_customer_id(), public.agent_owns_job(uuid),
  public.agent_submit_job(text, text, text, text) to authenticated;

-- Storage: agents may upload lead photos for their own jobs.
do $outer$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    execute $p$
      create policy job_photos_agent_read on storage.objects for select to authenticated using (
        bucket_id = 'job-photos'
        and (storage.foldername(name))[2] = 'lead'
        and public.agent_owns_job(public.try_uuid((storage.foldername(name))[1]))
      )
    $p$;
    execute $p$
      create policy job_photos_agent_write on storage.objects for insert to authenticated with check (
        bucket_id = 'job-photos'
        and (storage.foldername(name))[2] = 'lead'
        and public.agent_owns_job(public.try_uuid((storage.foldername(name))[1]))
      )
    $p$;
  end if;
end $outer$;
