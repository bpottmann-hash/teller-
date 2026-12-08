-- Teller v0.8 – eigene Rezeptfotos
-- Einmal im Supabase SQL Editor ausführen. Kann mehrfach ausgeführt werden.
-- Legt einen privaten Speicherbereich an; jeder Nutzer sieht nur seine eigenen Fotos
-- (Ordner = eigene Nutzer-ID). Max. 2 MB pro Bild, nur Bilder.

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
