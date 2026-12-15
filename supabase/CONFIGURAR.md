# Conectar el panel de noticias a Supabase

Sin configurar, el panel funciona en **modo demo** (login simulado, datos solo en el navegador).
Con estos pasos pasa a **modo real**: usuarios con contraseña, roles y noticias compartidas entre todos los equipos.

Tiempo estimado: 10–15 minutos. Todo se hace en el plan gratuito de Supabase.

## 1. Crear el proyecto

1. Entre a **supabase.com** y cree una cuenta.
2. **New project**:
   - Nombre: `enatrel-digital` (o el que prefiera).
   - Contraseña de la base de datos: genere una fuerte y guárdela (no la necesitará el panel).
   - Región: la más cercana, por ejemplo *East US (North Virginia)*.
3. Espere 1–2 minutos a que el proyecto quede listo.

## 2. Crear las tablas y permisos

1. Menú izquierdo → **SQL Editor** → **New query**.
2. Copie todo el contenido de [`schema.sql`](schema.sql), péguelo y presione **Run**.
3. Debe aparecer *Success. No rows returned*.

Esto crea:

| Elemento | Para qué |
|---|---|
| `profiles` | Rol de cada usuario: `admin` o `editor` |
| `posts` | Noticias (borrador, en revisión, publicada) |
| `media` | Registro de fotos y videos |
| `post_log` | Bitácora: quién creó, publicó o eliminó cada noticia |
| Bucket `media` | Archivos (lectura pública, máx. 50 MB por archivo) |
| Políticas RLS | El público solo lee lo publicado; los editores no pueden publicar |

## 3. Cerrar el registro público

**Authentication → Sign In / Providers → Email**:

- Desactive **Allow new users to sign up**. Así solo existen los usuarios que usted cree.
- Deje activado *Email* como proveedor.

## 4. Crear los usuarios del panel

1. **Authentication → Users → Add user → Create new user**.
2. Escriba correo y contraseña, y marque **Auto Confirm User**.
3. Abra [`usuarios.sql`](usuarios.sql) en el **SQL Editor**, cambie el correo, el nombre y el rol, y presione **Run**.

Repita por cada persona. Roles:

- **admin**: publica, edita lo publicado, elimina, borra archivos.
- **editor**: escribe y sube fotos; envía a revisión. No publica.

> Un usuario sin fila en `profiles` puede tener cuenta, pero el panel no lo deja entrar.

## 5. Conectar el sitio

1. **Project Settings → API Keys** (o **Data API**).
2. Copie:
   - **Project URL**: `https://xxxxxxxx.supabase.co`
   - La clave **anon public** (o **publishable**, empieza por `sb_publishable_`).
3. Péguelas en [`../assets/cms/config.js`](../assets/cms/config.js):

```js
window.ENATREL_CMS_CONFIG = {
  supabaseUrl: "https://xxxxxxxx.supabase.co",
  supabaseAnonKey: "eyJ… o sb_publishable_…"
};
```

> La clave *anon/publishable* es pública por diseño: está protegida por las políticas RLS.
> **Nunca** use la clave `service_role` / `secret` en el sitio.

4. Recargue `admin.html`: la pantalla de acceso ahora pide **correo electrónico** y ya no muestra las credenciales de prueba.

## 6. Comprobar

- Entre con un usuario `admin`, cree una noticia y publíquela.
- Ábrala desde otro equipo o el teléfono en el portal: debe aparecer en **Noticias**.
- Entre con un `editor`: el botón dice **Enviar a revisión**; la noticia aparece como *En revisión* para el administrador.

## Problemas frecuentes

| Mensaje | Causa |
|---|---|
| «No se pudo conectar con el servidor» | URL mal copiada o sin internet |
| «Correo o contraseña incorrectos» | Revise el usuario en Authentication → Users |
| «Su usuario no tiene permisos en el panel» | Falta ejecutar `usuarios.sql` para ese correo |
| «Su rol no tiene permiso para esta acción» | Un editor intentó publicar o borrar algo publicado |
| Las fotos no suben | Falta ejecutar `schema.sql` (crea el bucket `media`) |
