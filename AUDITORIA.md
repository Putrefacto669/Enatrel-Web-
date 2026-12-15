# Auditoría del portal actual — enatrel.gob.ni

Inspección realizada el 14 de diciembre de 2026 con navegador (escritorio 1024 px y móvil 375 px), lectura del DOM y de la API pública de WordPress del sitio. Solo se documentan problemas comprobados.

## Qué es ENATREL

Empresa pública descentralizada del Estado de Nicaragua, creada por la Ley N.º 583, bajo la rectoría del Ministerio de Energía y Minas. Funciones verificadas en su portal:

- Opera el **Sistema Nacional de Transmisión** (230, 138 y 69 kV): 3,790 km de líneas de alta tensión y 114 subestaciones (privadas y estatales).
- Administra el **Centro Nacional de Despacho de Carga (CNDC)** y el Mercado Eléctrico Nacional.
- Ejecuta **programas de electrificación** (PNESER, PSSEN, Fondos del Tesoro); cobertura nacional superior al 99.7 % (2007 – feb. 2026).
- Gestiona la **Red Estatal de Fibra Óptica** (5,877.63 km, presencia en 136 municipios): tránsito IP, fibra oscura, radioenlaces.
- Presta **servicios técnicos** (transformadores, electromecánicos, eléctricos, telecomunicaciones), **alumbrado público** y **movilidad eléctrica**.

## Hallazgos comprobados

### Arquitectura de información y navegación
- El menú principal solo expone *Nosotros, Licitaciones, RRHH, Web Mail, Contacto*. Servicios, proyectos, noticias, transparencia y OAIP no están en la navegación: dependen de botones gráficos en la portada.
- *RRHH* y *Web Mail* son enlaces `href="#"` que solo abren submenús; sin JavaScript o en táctil no llevan a ningún destino.
- La portada no tiene sección de noticias, aunque el sitio publica más de 600 notas de prensa (categoría «NOTAS DE PRENSA») y más de 2,400 en el histórico.
- Un enlace de la portada tiene `href="null"`, y otro («Inauguraciones») abre directamente un archivo JPG en lugar de una página.
- «Inversiones ejecutadas» existe como página, pero no está enlazada desde el menú.

### Jerarquía visual y contenido
- La portada **no tiene `<h1>`**; el único encabezado es un `<h2>` «SÍGUENOS» en el pie.
- El texto de los cuatro servicios principales está **incrustado en imágenes PNG** (no se puede leer, traducir ni indexar).
- Rótulo «n u e s t r o s servicios» compuesto con letras separadas por espacios: los lectores de pantalla lo leen letra por letra.
- No hay cifras institucionales en la portada; los datos (km de líneas, subestaciones, cobertura, fibra) están dispersos en páginas internas.

### Adaptabilidad móvil (375 px)
- El **logotipo de ENATREL desaparece en móvil** (se renderiza a 0×0); solo queda visible el logotipo del Gobierno.
- El botón de menú es la palabra «MENU» en vertical.
- Los servicios se muestran como cuatro imágenes apiladas de 105×115 px, con texto pequeño dentro de la imagen.
- No se detectó desbordamiento horizontal.

### Accesibilidad
- **24 de 60 enlaces no tienen nombre accesible** (imágenes sin `alt` dentro de enlaces): redes sociales, botones de servicios y logotipos de instituciones.
- La mayoría de imágenes tienen `alt` vacío, incluido el logotipo de ENATREL.
- 5 enlaces visibles en móvil miden menos de 44 px de alto.

### Rendimiento y técnica
- WordPress 6.5.2 con Elementor; 63 recursos cargados en portada.
- Una imagen de la portada no carga (`BotonProduccionMasLimpia.png`, ancho natural 0).
- Algunos iconos de redes sociales se sirven a 512 px para mostrarse a 40 px.

### Lo que no se pudo inspeccionar
- *Matriz energética* y *Organización institucional* devuelven páginas sin texto (probablemente contenido en imágenes o embebido); no se evaluó su contenido.
- No se evaluó el correo web (`email.enatrel.gob.ni:447`) ni SISCAE por ser sistemas externos.
- No se hicieron pruebas con lector de pantalla real ni medición de Core Web Vitals en campo.

## Oportunidades que aborda la propuesta

| Problema | Respuesta en el prototipo |
|---|---|
| Navegación incompleta | 7 secciones con mega menú, utilidades (OAIP, RRHH, Web Mail) y acceso fijo a Licitaciones |
| Sin `<h1>` ni jerarquía | Un `h1` por página, `h2` por sección, escala tipográfica fija |
| Servicios en imágenes | Tarjetas HTML con texto real + catálogo técnico por pestañas (24 servicios enlazados) |
| Cifras dispersas | Bloque de indicadores con fuente enlazada en cada dato |
| Sin noticias en portada | Sección editorial con las 5 notas más recientes |
| Transparencia oculta | Listado filtrable de las 7 licitaciones 2026, documentos PDF y OAIP |
| Logo oculto en móvil | Logo siempre visible; menú móvil a pantalla completa con acordeones |
| Enlaces sin nombre | Todos los enlaces e iconos con texto o `aria-label` |
| Sin mapa de proyectos | Mapa Leaflet + OpenStreetMap con 16 puntos tomados de notas oficiales |

Ninguna funcionalidad existente se eliminó: Web Mail, OAIP, vacantes, código de conducta, SISCAE, movilidad eléctrica, Premio P+L, calendario de inauguraciones, matriz energética, instituciones del sector y las seis redes sociales siguen enlazadas.
