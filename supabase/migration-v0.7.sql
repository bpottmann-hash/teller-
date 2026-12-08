-- Teller v0.7 – Gewicht aus Apple Health
-- Einmal im Supabase SQL Editor ausführen. Kann mehrfach ausgeführt werden.
-- Bestehende Kurzbefehle funktionieren weiter (Gewicht ist optional).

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
