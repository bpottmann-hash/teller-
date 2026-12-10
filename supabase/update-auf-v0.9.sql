-- ============================================================================
-- Teller – Datenbank auf den Stand v0.9 bringen (alles in einem)
--
-- So geht's: Supabase → SQL Editor → „New query“ → diesen ganzen Text einfügen → „Run“.
-- Erwartetes Ergebnis: „Success. No rows returned“.
--
-- Enthält die Updates v0.6, v0.7, v0.8 und v0.9 in der richtigen Reihenfolge.
-- Kann gefahrlos mehrfach ausgeführt werden – egal, welche Updates schon gelaufen sind.
-- Es gehen keine Daten verloren, und der Apple-Health-Kurzbefehl funktioniert weiter.
-- (Nur für ein bestehendes Projekt. Ein neues Projekt richtet man mit schema.sql ein.)
-- ============================================================================

-- ganz alte Fassung der Health-Schnittstelle entfernen (falls noch vorhanden)
drop function if exists public.log_health(text, integer, integer, date);

-- ─── v0.6: Health-Token nur als Prüfsumme, Konto löschen ───
alter table public.health_tokens add column if not exists token_hash text;

do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'health_tokens' and column_name = 'token') then
    update public.health_tokens
       set token_hash = encode(sha256(convert_to(token, 'UTF8')), 'hex')
     where token_hash is null and token is not null;
    alter table public.health_tokens drop column token;
  end if;
end $$;

alter table public.health_tokens alter column token_hash set not null;
create unique index if not exists health_tokens_token_hash_key on public.health_tokens (token_hash);

-- 2) Schnittstelle für den Kurzbefehl vergleicht jetzt den Hash
create or replace function public.log_health(
  token text,
  steps numeric default null,
  active_kcal numeric default null,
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
begin
  select t.user_id into uid from public.health_tokens t
   where t.token_hash = encode(sha256(convert_to(log_health.token, 'UTF8')), 'hex');
  if uid is null then
    raise exception 'Ungültiger Schlüssel';
  end if;
  insert into public.health_days as h (user_id, day, steps, active_kcal, updated_at)
  values (uid, d, round(log_health.steps), round(log_health.active_kcal), now())
  on conflict (user_id, day) do update
    set steps       = coalesce(excluded.steps, h.steps),
        active_kcal = coalesce(excluded.active_kcal, h.active_kcal),
        updated_at  = now();
  return 'OK ' || d::text;
end;
$$;
revoke all on function public.log_health(text, numeric, numeric, date) from public;
grant execute on function public.log_health(text, numeric, numeric, date) to anon, authenticated;

-- 3) Konto mit allen Daten löschen (nur das eigene)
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
  delete from auth.users where id = auth.uid();  -- app_state, health_tokens, health_days folgen per "on delete cascade"
end;
$$;
revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;

-- ─── v0.7: Gewicht aus Apple Health (ersetzt die Schnittstelle aus v0.6) ───
alter table public.health_days add column if not exists weight_kg numeric(5, 2);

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

-- ─── v0.8: eigene Rezeptfotos ───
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

-- ─── v0.9: Fehlerprotokoll ───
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

-- Alte Meldungen nach 90 Tagen aufräumen (optional, z. B. ab und zu ausführen):
-- delete from public.client_errors where created_at < now() - interval '90 days';
