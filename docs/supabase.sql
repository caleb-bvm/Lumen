-- Lumen Church · base de datos de cuentas (Supabase)
-- Ejecuta este archivo completo en Supabase → SQL Editor → New query → Run.
-- Se puede ejecutar varias veces sin perder datos.
--
-- Modelo: cada cuenta (correo confirmado) tiene su propio espacio. Todas las personas que
-- entran con el mismo correo y contraseña ven y editan los mismos registros. Otro correo
-- es otro espacio, vacío. La separación la impone Postgres con Row Level Security (RLS).

-- 1) ¿El correo de quien hace la petición ya fue confirmado?
create or replace function public.lumen_email_confirmed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;
revoke all on function public.lumen_email_confirmed() from public, anon;
grant execute on function public.lumen_email_confirmed() to authenticated;

-- 2) Registros de la cuenta: alabanzas, cultos, temas, presentaciones y datos de archivos.
create table if not exists public.lumen_records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  collection text        not null check (collection in ('songs', 'services', 'themes', 'presentations', 'media')),
  record_id  text        not null check (char_length(record_id) between 1 and 200),
  data       jsonb,
  deleted    boolean     not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, collection, record_id),
  constraint lumen_records_size check (data is null or pg_column_size(data) < 2000000)
);
create index if not exists lumen_records_user_updated on public.lumen_records (user_id, updated_at);

-- La hora la pone siempre el servidor (no el equipo), para sincronizar en orden.
create or replace function public.lumen_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists lumen_records_touch on public.lumen_records;
create trigger lumen_records_touch before insert or update on public.lumen_records
  for each row execute function public.lumen_touch();

alter table public.lumen_records enable row level security;
revoke all on public.lumen_records from anon;
grant select, insert, update, delete on public.lumen_records to authenticated;

drop policy if exists "lumen leer propios" on public.lumen_records;
drop policy if exists "lumen crear propios" on public.lumen_records;
drop policy if exists "lumen cambiar propios" on public.lumen_records;
drop policy if exists "lumen borrar propios" on public.lumen_records;
create policy "lumen leer propios" on public.lumen_records for select to authenticated
  using (user_id = (select auth.uid()) and (select public.lumen_email_confirmed()));
create policy "lumen crear propios" on public.lumen_records for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.lumen_email_confirmed()));
create policy "lumen cambiar propios" on public.lumen_records for update to authenticated
  using (user_id = (select auth.uid()) and (select public.lumen_email_confirmed()))
  with check (user_id = (select auth.uid()));
create policy "lumen borrar propios" on public.lumen_records for delete to authenticated
  using (user_id = (select auth.uid()) and (select public.lumen_email_confirmed()));

-- 3) Archivos (imágenes, videos y diapositivas importadas): carpeta privada por cuenta.
insert into storage.buckets (id, name, public)
values ('lumen-media', 'lumen-media', false)
on conflict (id) do update set public = false;

drop policy if exists "lumen archivos leer" on storage.objects;
drop policy if exists "lumen archivos subir" on storage.objects;
drop policy if exists "lumen archivos cambiar" on storage.objects;
drop policy if exists "lumen archivos borrar" on storage.objects;
create policy "lumen archivos leer" on storage.objects for select to authenticated
  using (bucket_id = 'lumen-media' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.lumen_email_confirmed()));
create policy "lumen archivos subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'lumen-media' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.lumen_email_confirmed()));
create policy "lumen archivos cambiar" on storage.objects for update to authenticated
  using (bucket_id = 'lumen-media' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.lumen_email_confirmed()))
  with check (bucket_id = 'lumen-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "lumen archivos borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'lumen-media' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.lumen_email_confirmed()));
