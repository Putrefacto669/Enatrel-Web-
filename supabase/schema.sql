-- =========================================================================
-- ENATREL Digital — Panel de noticias · Esquema para Supabase
-- Ejecutar completo en: Supabase → SQL Editor → New query → Run.
-- Es idempotente: se puede volver a ejecutar sin perder datos.
--
-- Roles:
--   admin  → crea, edita, publica y elimina cualquier noticia; borra medios;
--            ve la bitácora.
--   editor → crea y edita borradores, los envía a revisión; sube medios.
--            No puede publicar ni modificar noticias ya publicadas.
-- Público (sin sesión) → solo lee noticias publicadas y archivos de medios.
-- =========================================================================

-- ---------- Perfiles (rol de cada usuario) ----------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text not null default '',
  role       text not null check (role in ('admin', 'editor')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- Rol del usuario actual (security definer evita recursión en las políticas)
create or replace function public.cms_role()
returns text
language sql stable security definer
set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

revoke all on function public.cms_role() from public;
grant execute on function public.cms_role() to anon, authenticated;

drop policy if exists "perfil propio o admin" on public.profiles;
create policy "perfil propio o admin" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.cms_role() = 'admin');
-- Los perfiles solo se crean/editan desde el SQL Editor (sin políticas de escritura).

-- ---------- Noticias ----------
create table if not exists public.posts (
  id          uuid primary key default gen_random_uuid(),
  title       text not null default '' check (char_length(title) <= 160),
  summary     text not null default '' check (char_length(summary) <= 280),
  body        text not null default '' check (char_length(body) <= 200000),
  category    text not null default 'Electrificación',
  cover       uuid,
  cover_alt   text not null default '' check (char_length(cover_alt) <= 160),
  tags        text[] not null default '{}' check (cardinality(tags) <= 8),
  status      text not null default 'draft' check (status in ('draft', 'review', 'published')),
  date        date not null default current_date,
  author_name text not null default '',
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists posts_status_date_idx on public.posts (status, date desc);
alter table public.posts enable row level security;

drop policy if exists "leer publicadas o equipo" on public.posts;
create policy "leer publicadas o equipo" on public.posts
  for select to anon, authenticated
  using (status = 'published' or public.cms_role() is not null);

drop policy if exists "equipo crea" on public.posts;
create policy "equipo crea" on public.posts
  for insert to authenticated
  with check (public.cms_role() = 'admin'
           or (public.cms_role() = 'editor' and status in ('draft', 'review')));

drop policy if exists "equipo edita" on public.posts;
create policy "equipo edita" on public.posts
  for update to authenticated
  using      (public.cms_role() = 'admin' or (public.cms_role() = 'editor' and status <> 'published'))
  with check (public.cms_role() = 'admin' or (public.cms_role() = 'editor' and status in ('draft', 'review')));

drop policy if exists "equipo elimina" on public.posts;
create policy "equipo elimina" on public.posts
  for delete to authenticated
  using (public.cms_role() = 'admin' or (public.cms_role() = 'editor' and status <> 'published'));

-- Sellos de auditoría: quién y cuándo (no se pueden falsificar desde el cliente)
create or replace function public.posts_touch()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;
drop trigger if exists posts_touch on public.posts;
create trigger posts_touch before insert or update on public.posts
  for each row execute function public.posts_touch();

-- ---------- Bitácora (altas, cambios de estado y eliminaciones) ----------
create table if not exists public.post_log (
  id      bigserial primary key,
  post_id uuid,
  action  text not null,
  status  text,
  title   text,
  user_id uuid,
  at      timestamptz not null default now()
);
alter table public.post_log enable row level security;
drop policy if exists "admin lee bitacora" on public.post_log;
create policy "admin lee bitacora" on public.post_log
  for select to authenticated using (public.cms_role() = 'admin');

create or replace function public.posts_log()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null; -- el guardado automático no llena la bitácora
  end if;
  insert into public.post_log (post_id, action, status, title, user_id)
  values (coalesce(new.id, old.id), lower(tg_op), coalesce(new.status, old.status),
          coalesce(new.title, old.title), auth.uid());
  return null;
end $$;
drop trigger if exists posts_log on public.posts;
create trigger posts_log after insert or update or delete on public.posts
  for each row execute function public.posts_log();

-- ---------- Medios (fotos y videos) ----------
create table if not exists public.media (
  id         uuid primary key,
  kind       text not null check (kind in ('image', 'video')),
  type       text not null default '',
  name       text not null default '',
  size       bigint not null default 0,
  width      int,
  height     int,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.media enable row level security;

drop policy if exists "equipo lee medios" on public.media;
create policy "equipo lee medios" on public.media
  for select to authenticated using (public.cms_role() is not null);
drop policy if exists "equipo registra medios" on public.media;
create policy "equipo registra medios" on public.media
  for insert to authenticated with check (public.cms_role() is not null);
drop policy if exists "admin elimina medios" on public.media;
create policy "admin elimina medios" on public.media
  for delete to authenticated using (public.cms_role() = 'admin');

-- Bucket público de archivos (lectura pública; escritura solo del equipo)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "equipo sube archivos" on storage.objects;
create policy "equipo sube archivos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and public.cms_role() is not null);
drop policy if exists "admin elimina archivos" on storage.objects;
create policy "admin elimina archivos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and public.cms_role() = 'admin');

-- ---------- Migración 2 (incluida para instalaciones nuevas) ----------
alter table public.posts
  add column if not exists kind text not null default 'news'
  check (kind in ('news', 'project'));

-- Dirección corta: noticia.html?nota=<slug> o noticia.html?proyecto=<slug>
alter table public.posts
  add column if not exists slug text
  check (slug is null or slug ~ '^[a-z0-9-]{3,80}$');
create unique index if not exists posts_slug_key on public.posts (slug) where slug is not null;

-- Fuente: enlace y texto que aparecen al pie de la nota
alter table public.posts
  add column if not exists source_url text not null default ''
  check (source_url = '' or source_url ~ '^https?://');
alter table public.posts
  add column if not exists source_text text not null default ''
  check (char_length(source_text) <= 240);
