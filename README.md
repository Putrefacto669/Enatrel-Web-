# ENATREL Digital — propuesta conceptual

Prototipo funcional del rediseño del portal de la Empresa Nacional de Transmisión Eléctrica (ENATREL), presentado por **Kawoq**.

> Propuesta independiente. No es un sitio oficial ni una iniciativa de ENATREL.

## Ejecutar localmente

Las imágenes son locales. Las fuentes, Leaflet y las teselas del mapa requieren internet; sin conexión el resto del sitio funciona y el mapa muestra su listado.

**Opción rápida:** abrir `index.html` con doble clic en cualquier navegador moderno.

**Recomendado (servidor local):**

```bash
cd enatrel-digital
python3 -m http.server 8080
```

Abrir `http://localhost:8080`.

**Desde un smartphone** (misma red Wi-Fi que el equipo):

```bash
python3 -m http.server 8080 --bind 0.0.0.0
```

Luego abrir en el teléfono `http://<IP-del-equipo>:8080` (la IP se obtiene con `ip addr` en Linux o `ipconfig` en Windows).

## Estructura

```
enatrel-digital/
├── index.html        Página principal (HTML5 semántico, sprite SVG de iconos inline)
├── noticia.html      Página de una noticia publicada desde el panel (?id=…)
├── admin.html        Panel de noticias para administradores (demo)
├── styles.css        Tokens, base, componentes y secciones (mobile-first)
├── script.js         Interacciones en módulos independientes (vanilla JS)
├── assets/
│   ├── img/          16 fotografías locales (ver «Imágenes»)
│   ├── cms/
│   │   ├── cms.js        Datos (IndexedDB), sanitizador HTML y render de artículos
│   │   ├── admin.js      Lógica del panel: login, listado, editor, medios
│   │   ├── public.js     Noticias del panel en la portada + noticia.html
│   │   ├── admin.css     Estilos del panel
│   │   └── article.css   Estilos del artículo (compartidos con el editor)
│   ├── data.js       Datos del mapa (puntos, trazo de línea, fuentes)
│   ├── favicon.svg
│   └── pattern-grid.svg   Respaldo visual si una imagen no carga
├── AUDITORIA.md      Auditoría del portal actual
└── README.md
```

## Panel de noticias (demo)

Acceso: enlace **«Acceso administradores»** en el pie del portal, o directamente `admin.html`.
Credenciales de prueba: **admin** / **enatrel2026**.

Qué pueden hacer los administradores:

- **Escribir noticias** con título, resumen, fecha y categoría.
- **Dar formato:** texto, encabezados H2/H3, negrita, cursiva, subrayado, listas, citas y enlaces (Ctrl+B / I / U / K).
- **Emojis:** selector con cuatro grupos (energía, comunidad, naturaleza, avisos); en el teléfono se abre como hoja inferior.
- **Fotos:** botón, arrastrar al texto o pegar desde el portapapeles. Se optimizan automáticamente (máx. 1800 px) y admiten pie de foto. Foto de portada con descripción para accesibilidad.
- **Videos:** enlace de YouTube o Vimeo (se incrusta en la noticia) o archivo de video de hasta 80 MB.
- **Hashtags:** hasta 8 por noticia, con autocompletado. «energía limpia» se convierte en #EnergíaLimpia.
- **Vista previa** en tamaño escritorio y móvil antes de publicar.
- **Guardado automático** como borrador; **Publicar**, **Actualizar** o **Pasar a borrador**.
- **Listado** con búsqueda por título o hashtag y filtros por estado; **biblioteca de medios** con uso por noticia.

En el portal, las noticias publicadas se mezclan por fecha con las notas oficiales, aparece una barra para **filtrar por hashtag** y cada noticia se abre en `noticia.html` con botones para compartir. Si el panel y el portal están abiertos en dos pestañas, la portada se actualiza sola al publicar.

### Modo real con Supabase

El panel tiene dos modos, según [`assets/cms/config.js`](assets/cms/config.js):

- **Demo** (config vacía): login simulado, datos en el navegador.
- **Supabase** (config con URL y clave pública): usuarios reales con correo y contraseña, roles **admin** (publica) y **editor** (envía a revisión), noticias y archivos compartidos entre todos los equipos, bitácora de publicaciones y permisos aplicados en la base de datos (RLS).

Pasos de configuración: [`supabase/CONFIGURAR.md`](supabase/CONFIGURAR.md). Esquema: [`supabase/schema.sql`](supabase/schema.sql).

**Límites del modo demo:**

- El login es simulado: cualquiera con las credenciales de prueba entra. No hay usuarios reales ni permisos.
- Todo se guarda en el **navegador** (IndexedDB). Lo que se publica en un equipo no aparece en otro, y se borra si se limpian los datos del sitio.
- Todo el contenido pasa por un sanitizador con lista blanca (se eliminan scripts, iframes externos, atributos `on*`, enlaces `javascript:`, estilos). Los videos solo se incrustan desde YouTube (dominio sin cookies) y Vimeo.

Para producción, este mismo editor se conectaría a un backend propio con base de datos, autenticación con contraseñas cifradas, roles (administrador / editor) y almacenamiento de archivos en el servidor.

## Dirección de diseño

**Grid Institucional × Energy Nexus.** Retícula de 12 columnas visible en el hero y el mapa, reglas finas y numeración tipo ficha técnica, combinadas con un diagrama SVG de niveles de tensión (230 → 138 → 69 → 24.9/13.8 kV) con flujo animado discreto.

- **Color:** azul marino `#0A1F44`, azul eléctrico `#1C5BD6`, cian `#2FD4F0` solo para detalles técnicos, amarillo `#FFC52E` reservado para la acción principal (Licitaciones), grises fríos.
- **Tipografía:** Manrope (titulares y texto) + Space Grotesk (etiquetas técnicas, cifras, códigos de licitación).
- **Identidad ENATREL:** se conserva el logotipo oficial sin alteraciones y su azul institucional.
- **Kawoq:** solo aparece en la franja superior de «Propuesta conceptual» (descartable) y en una línea del pie. No forma parte de la interfaz institucional.

## Funcionalidades

- Header sticky que se oculta al bajar y reaparece al subir; mega menú en escritorio (≥1180 px).
- Menú móvil a pantalla completa con acordeones, foco atrapado y cierre con Esc.
- Scrollspy en la navegación; entradas discretas con `IntersectionObserver`.
- Contadores animados en indicadores (el valor final ya está en el HTML).
- Mapa Leaflet con filtros por tipo, listado sincronizado y activación táctil para no bloquear el scroll en móvil.
- Catálogo de servicios con pestañas accesibles (flechas, Inicio, Fin).
- Filtro de licitaciones por modalidad (LPI, LPN, LS).
- Formulario de contacto con validación accesible (no envía datos: es prototipo).
- Diálogos de aviso de privacidad y créditos de imágenes.
- Opción «Texto grande» en la barra superior.
- `prefers-reduced-motion` respetado: sin animaciones ni desplazamiento suave.

## Datos y fuentes

Todas las cifras, proyectos, noticias, licitaciones y documentos provienen del portal público enatrel.gob.ni (consulta del 14 de diciembre de 2026) y enlazan a su página de origen. El único dato no publicado («Demanda máxima del SIN») aparece como **placeholder** identificado.

Las ubicaciones del mapa son **referenciales a nivel de cabecera municipal**, según el municipio que cita cada nota oficial. El trazo Mulukukú–Siuna–Rosita–Bilwi es esquemático.

## Imágenes

Las 16 fotografías están en `assets/img/` (1.8 MB en total, carga diferida fuera del hero), así que se ven sin conexión. Solo el mapa, las fuentes y Leaflet siguen necesitando internet.

- `noticia-*`, `proyecto-*`, `servicio-*`, `logo-enatrel.png`: archivo público de enatrel.gob.ni.
- `hero-torre-*.jpg` y `subestacion-managua-sur.jpg`: Wikimedia Commons, autor *HighVoltage 5576*, licencia CC BY-SA 4.0 (créditos en el pie del sitio).
- Las fotos marcadas «Imagen referencial» ilustran el tipo de obra, no el proyecto específico.

Para producción conviene generar versiones WebP/AVIF en varios tamaños (`cwebp` está disponible en este equipo).

## Verificación realizada

- Escritorio 1440 px, tablet 768 px y smartphone 375 px: sin desbordamiento horizontal.
- 0 errores de JavaScript en consola.
- 62 enlaces a enatrel.gob.ni comprobados (HTTP 200); todas las anclas internas existen.
- Todas las imágenes cargan; si alguna falla, se muestra un patrón de respaldo.
