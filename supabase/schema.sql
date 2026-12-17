-- Parchasto · Supabase. Pega todo esto en SQL Editor y ejecútalo.
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 120),
  date date not null,
  time text,
  venue text not null check (char_length(venue) <= 120),
  lat double precision,
  lng double precision,
  category text not null,
  price integer default 0 check (price >= 0),
  description text check (char_length(description) <= 600),
  contact text check (char_length(contact) <= 120),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  end_date date check (end_date is null or end_date >= date)
);
alter table public.events enable row level security;

-- Correo del administrador (el mismo que se crea en Authentication > Users)
create or replace function public.is_admin() returns boolean
language sql stable set search_path = '' as $$ select coalesce(auth.jwt() ->> 'email','') = 'felipevargas1720@gmail.com' $$;

create policy "público ve aprobados" on public.events for select using (status = 'approved' or public.is_admin());
create policy "cualquiera propone (pendiente)" on public.events for insert with check (status = 'pending' and lat is null and lng is null);
create policy "admin edita" on public.events for update using (public.is_admin()) with check (public.is_admin());
create policy "admin borra" on public.events for delete using (public.is_admin());
-- (el admin también inserta eventos propios)
create policy "admin inserta" on public.events for insert with check (public.is_admin());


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

-- Flyers cargados junto con el sitio (public/flyers)
alter table public.events drop constraint if exists events_flyer_url_check;
alter table public.events add constraint events_flyer_url_check check (flyer_url is null or (char_length(flyer_url) <= 500 and (
  flyer_url ~ '^https://bzdflduadbxkomywfelr\.supabase\.co/storage/v1/object/public/flyers/[A-Za-z0-9._-]+$'
  or flyer_url ~ '^https://parchasto\.elvlogdeungamer\.workers\.dev/flyers/[A-Za-z0-9._-]+$')));
