-- Customer ratings after a job is paid.
-- Every customer is asked the same way and shown the same Google review link
-- whatever they rate (no review gating). Ratings of 4 or below also go to
-- Seb's problems list so he can follow up.

create table public.job_reviews (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references public.jobs (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  requested_at timestamptz,
  created_at timestamptz not null default now(),
  followed_up_at timestamptz,
  followed_up_by uuid references public.profiles (id) on delete set null
);

alter table public.jobs add column review_requested_at timestamptz;

alter table public.job_reviews enable row level security;
create policy owner_all on public.job_reviews for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
grant select, insert, update, delete on public.job_reviews to authenticated;
revoke all on public.job_reviews from anon;

-- Customer (via server, service role) leaves a rating once per job.
create or replace function public.customer_rate_job(p_job_id uuid, p_rating int, p_comment text)
returns void language plpgsql security definer set search_path = public as $$
declare v_job public.jobs;
begin
  select * into v_job from public.jobs where id = p_job_id;
  if not found then raise exception 'Job not found' using errcode = 'P0002'; end if;
  if v_job.status not in ('invoiced', 'paid') then
    raise exception 'This job is not finished yet';
  end if;
  insert into public.job_reviews (job_id, rating, comment, requested_at)
  values (p_job_id, p_rating, nullif(trim(p_comment), ''), v_job.review_requested_at)
  on conflict (job_id) do update set rating = excluded.rating, comment = excluded.comment, created_at = now();
end $$;

create or replace function public.follow_up_review(p_review_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require_owner();
  update public.job_reviews set followed_up_at = now(), followed_up_by = auth.uid()
  where id = p_review_id and followed_up_at is null;
end $$;

revoke all on function public.customer_rate_job(uuid, int, text) from public, anon, authenticated;
grant execute on function public.customer_rate_job(uuid, int, text) to service_role;
revoke all on function public.follow_up_review(uuid) from public, anon;
grant execute on function public.follow_up_review(uuid) to authenticated;
