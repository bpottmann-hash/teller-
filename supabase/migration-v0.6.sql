-- Teller v0.6 – Sicherheits-Update
-- Einmal im Supabase SQL Editor ausführen (New query → einfügen → Run).
-- Kann gefahrlos mehrfach ausgeführt werden. Bestehende Kurzbefehle funktionieren weiter.

-- 1) Health-Token nur noch als SHA-256-Hash speichern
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
