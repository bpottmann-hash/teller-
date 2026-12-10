-- Teller – Datenbank-Schema für Supabase
-- Einmal komplett im SQL Editor ausführen (Supabase → SQL Editor → New query → Run).
-- Kann gefahrlos mehrfach ausgeführt werden.

create extension if not exists pgcrypto;

-- 1) App-Daten pro Nutzer (Profil, Tagebuch, Gewicht …) als ein JSON-Dokument
create table if not exists public.app_state (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  state      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_state enable row level security;

drop policy if exists "eigene Daten lesen" on public.app_state;
drop policy if exists "eigene Daten anlegen" on public.app_state;
drop policy if exists "eigene Daten ändern" on public.app_state;
create policy "eigene Daten lesen"   on public.app_state for select using (auth.uid() = user_id);
create policy "eigene Daten anlegen" on public.app_state for insert with check (auth.uid() = user_id);
create policy "eigene Daten ändern"  on public.app_state for update using (auth.uid() = user_id);

-- 2) Persönlicher Schlüssel für den Apple-Health-Kurzbefehl
create table if not exists public.health_tokens (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  token_hash text not null unique  -- SHA-256 des Tokens, der Token selbst wird nie gespeichert
);
alter table public.health_tokens enable row level security;

drop policy if exists "eigenen Schlüssel lesen" on public.health_tokens;
drop policy if exists "eigenen Schlüssel anlegen" on public.health_tokens;
drop policy if exists "eigenen Schlüssel erneuern" on public.health_tokens;
create policy "eigenen Schlüssel lesen"    on public.health_tokens for select using (auth.uid() = user_id);
create policy "eigenen Schlüssel anlegen"  on public.health_tokens for insert with check (auth.uid() = user_id);
create policy "eigenen Schlüssel erneuern" on public.health_tokens for update using (auth.uid() = user_id);

-- 3) Tageswerte aus Apple Health
create table if not exists public.health_days (
  user_id     uuid not null references auth.users (id) on delete cascade,
  day         date not null,
  steps       integer,
  active_kcal integer,
  weight_kg   numeric(5, 2),
  updated_at  timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.health_days enable row level security;

drop policy if exists "eigene Health-Daten lesen" on public.health_days;
create policy "eigene Health-Daten lesen" on public.health_days for select using (auth.uid() = user_id);

-- 4) Schnittstelle für den Kurzbefehl: schreibt nur mit gültigem Schlüssel (Hash-Vergleich).
--    "day" ist optional – ohne Angabe gilt das heutige Datum (deutsche Zeit).
drop function if exists public.log_health(text, integer, integer, date);
-- alte Fassung entfernen, sonst gäbe es zwei gleichnamige Funktionen
drop function if exists public.log_health(text, numeric, numeric, date);

create or replace function public.log_health(
  token text,
  steps numeric default null,
  active_kcal numeric default null,
  weight numeric default null,
  day date default null
) returns text
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  uid uuid;
  d date := coalesce(day, (now() at time zone 'Europe/Berlin')::date);
  w numeric := case when weight between 25 and 350 then round(weight, 2) else null end;
begin
  select t.user_id into uid from public.health_tokens t
   where t.token_hash = encode(sha256(convert_to(log_health.token, 'UTF8')), 'hex');
  if uid is null then
    raise exception 'Ungültiger Schlüssel';
  end if;
  insert into public.health_days as h (user_id, day, steps, active_kcal, weight_kg, updated_at)
  values (uid, d, round(log_health.steps), round(log_health.active_kcal), w, now())
  on conflict (user_id, day) do update
    set steps       = coalesce(excluded.steps, h.steps),
        active_kcal = coalesce(excluded.active_kcal, h.active_kcal),
        weight_kg   = coalesce(excluded.weight_kg, h.weight_kg),
        updated_at  = now();
  return 'OK ' || d::text;
end;
$$;
revoke all on function public.log_health(text, numeric, numeric, numeric, date) from public;
grant execute on function public.log_health(text, numeric, numeric, numeric, date) to anon, authenticated;

-- 5) Zugriff über die Data API erlauben (nötig, wenn „Grant API access to new tables
--    automatically" beim Anlegen des Projekts nicht angehakt war). Die RLS-Regeln oben
--    sorgen weiterhin dafür, dass jeder nur seine eigenen Daten sieht.
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.app_state     to authenticated;
grant select, insert, update on public.health_tokens to authenticated;
grant select                 on public.health_days   to authenticated;

-- 6) Konto mit allen Daten löschen (nur das eigene)
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;

-- 7) Rezeptfotos (siehe migration-v0.8.sql)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-photos', 'recipe-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Rezeptfotos lesen" on storage.objects;
drop policy if exists "Rezeptfotos hochladen" on storage.objects;
drop policy if exists "Rezeptfotos ersetzen" on storage.objects;
drop policy if exists "Rezeptfotos löschen" on storage.objects;

create policy "Rezeptfotos lesen" on storage.objects for select to authenticated
  using (bucket_id = 'recipe-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Rezeptfotos hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'recipe-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Rezeptfotos ersetzen" on storage.objects for update to authenticated
  using (bucket_id = 'recipe-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Rezeptfotos löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'recipe-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- 8) Fehlerprotokoll (siehe migration-v0.9.sql)
create table if not exists public.client_errors (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  message    text not null check (char_length(message) <= 500),
  stack      text check (char_length(stack) <= 2000),
  url        text check (char_length(url) <= 300),
  ua         text check (char_length(ua) <= 300),
  version    text check (char_length(version) <= 20)
);
alter table public.client_errors enable row level security;
drop policy if exists "eigene Fehler melden" on public.client_errors;
create policy "eigene Fehler melden" on public.client_errors for insert to authenticated
  with check (user_id = auth.uid());
grant insert on public.client_errors to authenticated;
