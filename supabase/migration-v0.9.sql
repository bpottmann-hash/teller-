-- Teller v0.9 – Fehlerprotokoll
-- Einmal im SQL Editor ausführen (Supabase → SQL Editor → New query → Run). Kann mehrfach laufen.
--
-- Abstürze und unbehandelte Fehler der App landen hier (nur von angemeldeten Nutzern,
-- höchstens 5 pro Sitzung, ohne Tagebuch-Inhalte). Ansehen: Table Editor → client_errors.
-- Lesen kann die Tabelle nur der Projekt-Besitzer im Dashboard, nicht die App.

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
