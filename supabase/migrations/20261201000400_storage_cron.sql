-- Elements Defence: photo storage policies and the hourly stale-offer check.
-- Both blocks are skipped when the storage schema or pg_cron is missing
-- (as in the local test database).

create or replace function public.try_uuid(p text)
returns uuid language plpgsql immutable as $$
begin
  return p::uuid;
exception when others then
  return null;
end $$;
grant execute on function public.try_uuid(text) to authenticated, service_role;

-- Photo paths: {job_id}/{lead|before|after}/{file}
do $outer$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('job-photos', 'job-photos', false, 10485760,
            array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
    on conflict (id) do nothing;

    execute $p$
      create policy job_photos_read on storage.objects for select to authenticated using (
        bucket_id = 'job-photos' and (
          public.is_owner()
          or public.trade_is_assigned(public.try_uuid((storage.foldername(name))[1]))
          or ((storage.foldername(name))[2] = 'lead'
              and public.trade_was_offered(public.try_uuid((storage.foldername(name))[1])))
        )
      )
    $p$;

    execute $p$
      create policy job_photos_write on storage.objects for insert to authenticated with check (
        bucket_id = 'job-photos' and (
          public.is_owner()
          or ((storage.foldername(name))[2] in ('before', 'after')
              and public.trade_is_assigned(public.try_uuid((storage.foldername(name))[1])))
        )
      )
    $p$;

    execute $p$
      create policy job_photos_owner_delete on storage.objects for delete to authenticated using (
        bucket_id = 'job-photos' and public.is_owner()
      )
    $p$;
  end if;
end $outer$;

do $outer$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('flag-stale-offers', '0 * * * *', 'select public.flag_stale_offers()');
  end if;
end $outer$;
