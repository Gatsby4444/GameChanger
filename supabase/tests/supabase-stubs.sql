-- Imitation minimale de Supabase (rôles, auth, storage, realtime) pour rejouer les
-- migrations dans PGlite (Postgres en mémoire) pendant les tests. Ce N'EST PAS Supabase :
-- un test qui passe ici doit encore être confirmé sur la base de dev (README).
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema extensions;
create schema auth;
create table auth.users (
  instance_id uuid, id uuid primary key, aud text, role text, email text, encrypted_password text,
  email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb,
  created_at timestamptz, updated_at timestamptz, confirmation_token text, email_change text,
  email_change_token_new text, recovery_token text
);
create table auth.identities (
  id uuid default gen_random_uuid() primary key, provider_id text, user_id uuid, identity_data jsonb, provider text,
  last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz, unique (provider_id, provider)
);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
$$;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid() primary key, bucket_id text, name text, owner_id text);
alter table storage.objects enable row level security;
create schema realtime;
create table realtime.messages (id bigserial primary key, topic text, extension text);
alter table realtime.messages enable row level security;
create function realtime.topic() returns text language sql stable as $$ select current_setting('realtime.topic', true) $$;
-- Envoi par la base sur un canal (Broadcast) : enregistré dans realtime.messages, comme chez Supabase.
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void
  language sql as $$ insert into realtime.messages (topic, extension) values (topic, 'broadcast') $$;
grant usage on schema auth, storage, realtime, extensions to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects, realtime.messages to authenticated, service_role;
grant execute on function auth.uid(), realtime.topic() to public;
-- Droits par défaut de Supabase sur public (la migration de sécurité les retire).
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
