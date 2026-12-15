-- =========================================================================
-- Asignar rol a un usuario del panel
-- 1. Cree el usuario en Supabase → Authentication → Users → Add user
--    (correo + contraseña, marque "Auto Confirm User").
-- 2. Cambie el correo, el nombre y el rol abajo, y ejecute en el SQL Editor.
--    Rol: 'admin' (publica) o 'editor' (escribe y envía a revisión).
-- =========================================================================
insert into public.profiles (id, full_name, role)
select id, 'Nombre Apellido', 'admin'
from auth.users
where email = 'correo@ejemplo.com'
on conflict (id) do update
  set full_name = excluded.full_name,
      role      = excluded.role;

-- Ver quién tiene acceso:
-- select u.email, p.full_name, p.role from public.profiles p join auth.users u on u.id = p.id;

-- Quitar el acceso a alguien (el usuario sigue existiendo, pero sin permisos):
-- delete from public.profiles where id = (select id from auth.users where email = 'correo@ejemplo.com');
