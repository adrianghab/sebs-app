-- Mark a job paid from server code (Xero payment sync), not by a signed-in owner.
create or replace function public.system_mark_job_paid(p_job_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_job public.jobs;
begin
  select * into v_job from public.jobs where id = p_job_id for update;
  if not found or v_job.status <> 'invoiced' then
    return false;
  end if;
  update public.jobs set status = 'paid', paid_at = now() where id = p_job_id;
  update public.invoices set status = 'paid', paid_at = now() where job_id = p_job_id;
  update public.commissions set status = 'due' where job_id = p_job_id and status = 'pending';
  return true;
end $$;

revoke all on function public.system_mark_job_paid(uuid) from public, anon, authenticated;
grant execute on function public.system_mark_job_paid(uuid) to service_role;
