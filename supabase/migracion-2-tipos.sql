-- =========================================================================
-- Migración 2 · Tipos de contenido, dirección corta y fuente
-- Ejecutar una vez en Supabase → SQL Editor (es seguro repetirla).
-- =========================================================================

-- Tipo: noticia (sale en Noticias) o ficha de proyecto (solo desde Proyectos/mapa)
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
