-- Agrega los flyers. Ejecútalo UNA vez en Supabase > SQL Editor (no borra eventos).
alter table public.events add column if not exists flyer_url text
  check (flyer_url is null or (char_length(flyer_url) <= 500
    and flyer_url ~ '^https://bzdflduadbxkomywfelr\.supabase\.co/storage/v1/object/public/flyers/[A-Za-z0-9._-]+$'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('flyers', 'flyers', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "cualquiera sube flyers" on storage.objects;
create policy "cualquiera sube flyers" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'flyers');
drop policy if exists "admin ve flyers" on storage.objects;
create policy "admin ve flyers" on storage.objects for select to authenticated
  using (bucket_id = 'flyers' and public.is_admin());
drop policy if exists "admin borra flyers" on storage.objects;
create policy "admin borra flyers" on storage.objects for delete to authenticated
  using (bucket_id = 'flyers' and public.is_admin());
