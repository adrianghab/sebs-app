-- Lock down function permissions on hosted Supabase.
--
-- Supabase's default privileges give anon and authenticated EXECUTE on every new
-- function in public. Earlier migrations only revoked anon, so signed-in users
-- could call internal helpers (_lock_in_time, _lock_job) and the customer-link
-- functions directly. Revoke everything, then grant back exactly what the app uses.

revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;
revoke all on all sequences in schema public from anon;

-- Signed-in users (owner, trades, agents). Each function checks the caller itself.
grant execute on function
  -- identity helpers used by RLS policies and views
  public.is_owner(), public.current_trade_id(), public.current_role_name(),
  public.trade_was_offered(uuid), public.trade_is_assigned(uuid),
  public.current_agent_customer_id(), public.agent_owns_job(uuid),
  public.try_uuid(text),
  -- workflow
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
  public.create_upsell_job(uuid, text, text),
  public.follow_up_review(uuid),
  public.agent_submit_job(text, text, text, text),
  -- trigger functions
  public.touch_updated_at(), public.guard_profile_role()
to authenticated;

-- Server only (service role): customer links, cron, Xero payment sync.
grant execute on function
  public.customer_offer_times(uuid, jsonb),
  public.customer_pick_time(uuid),
  public.customer_rate_job(uuid, int, text),
  public.flag_stale_offers(),
  public.system_mark_job_paid(uuid)
to service_role;
