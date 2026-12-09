-- Minimal stand-in for the parts of Supabase the migrations rely on,
-- so they can run on a plain local Postgres for testing.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

-- Hosted Supabase keeps pgcrypto in the extensions schema (seed.sql hashes demo passwords with it).
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- Hosted Supabase gives these roles access to everything new in public by default.
-- Mirror that so the tests catch any function or table left open.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;

-- Same columns the seed file writes on real Supabase.
create table auth.users (
  instance_id uuid,
  id uuid primary key default gen_random_uuid(),
  aud text,
  role text,
  email text unique,
  encrypted_password text,
  email_confirmed_at timestamptz,
  raw_app_meta_data jsonb not null default '{}',
  raw_user_meta_data jsonb not null default '{}',
  confirmation_token text,
  recovery_token text,
  email_change text,
  email_change_token_new text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table auth.identities (
  id uuid primary key,
  user_id uuid references auth.users (id) on delete cascade,
  provider_id text,
  provider text,
  identity_data jsonb,
  last_sign_in_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
);

create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant execute on function auth.uid() to anon, authenticated, service_role;

grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
