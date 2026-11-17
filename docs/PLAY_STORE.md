# Publicar Lectia en Google Play

Lectia es una PWA. La forma recomendada de llevarla a Google Play es una
**Trusted Web Activity (TWA)**: una app de Android muy pequeña que abre la web
a pantalla completa, sin barra del navegador. Se actualiza sola cada vez que
publicas la web: no hay que subir una versión nueva a Play por cada cambio.

Este documento tiene tres partes: lo que **ya está resuelto en la app**, lo
que **tienes que hacer tú** (cuentas, claves, formularios) y los **textos y
respuestas listos para copiar** en Play Console.

> Las políticas de Google Play cambian a menudo. Antes de enviar, revisa el
> [Centro de políticas](https://play.google.com/about/developer-content-policy/)
> y los avisos que te muestre Play Console.

---

## 1. Lo que ya cumple la app

| Requisito de Google Play | Cómo lo cumple Lectia |
| --- | --- |
| **Política de privacidad** pública y enlazada dentro de la app | `privacidad.html` (se publica con la web) y Ajustes → Legal y privacidad |
| **Eliminación de cuenta** dentro de la app y desde una página web | Comunidad → perfil → Cuenta y privacidad → *Eliminar mi cuenta*; página `eliminar-cuenta.html` |
| **Contenido generado por usuarios**: aceptar normas antes de publicar | Al crear el perfil se aceptan los términos y las normas (`terminos.html`) |
| UGC: **reportar** contenido y personas | Botón ⋯ en cada novedad y en cada perfil → *Reportar* (7 motivos) |
| UGC: **bloquear** personas | Botón ⋯ → *Bloquear*; lista y desbloqueo en Cuenta y privacidad |
| UGC: **moderación** | Reportes en la base de datos, ocultado automático con 3 reportes, suspensión de cuentas (ver `supabase/README.md`) |
| **Edad**: no dirigida a menores de 13 | Confirmación de 13+ al crear el perfil; declarado en la política |
| **Sin anuncios, sin compras, sin rastreadores** | No hay SDK de publicidad ni de analíticas |
| **Permisos mínimos** | Solo los que el usuario activa: notificaciones (recordatorios), sensores (pasar página inclinando) |
| **Datos cifrados en tránsito** | Todo va por HTTPS |
| Calidad: funciona **sin conexión**, botón *atrás*, pantallas de error | Service worker, pila de "atrás" propia y pantalla de recuperación ante errores |
| Calidad: ícono adaptable, pantalla de inicio, accesos directos | Ícono *maskable*, colores del manifiesto y 4 accesos directos |
| Propiedad intelectual | La app no incluye libros con derechos: los textos de práctica son de dominio público |

## 2. Lo que tienes que hacer tú

### 2.1 Antes de empezar

1. **Completa el responsable y el contacto de los textos legales.** Google
   exige que la política de privacidad nombre a quien publica la app y dé una
   forma de contacto. En GitHub: *Settings → Secrets and variables → Actions →
   Variables* y crea:
   - `DEVELOPER_NAME`: tu nombre o el de tu empresa (el mismo de Play Console).
   - `CONTACT_EMAIL`: un correo que atiendas (también lo pide Play Console).
   Vuelve a publicar la web y comprueba `…/Lectia/privacidad.html`.
2. **Conecta la comunidad real** (Supabase) siguiendo `supabase/README.md` y
   aplica **las dos migraciones**. Si prefieres publicar sin comunidad, la
   pestaña muestra una demostración local; en ese caso es mejor indicarlo en
   la ficha o quitar la pestaña antes de enviar la app a revisión.
3. **Revisa los textos legales** (`src/legal/content.ts`). Son una base
   razonable, no asesoría legal: adáptalos a tu país y a cómo vayas a operar.
   Prometen, por ejemplo, revisar los reportes en 48 horas y atender las
   solicitudes de borrado en 30 días: cúmplelo o cambia el plazo.
4. **Cuenta de Google Play Console** (pago único de 25 USD). Las cuentas
   personales nuevas deben hacer una **prueba cerrada con al menos 12
   personas durante 14 días** antes de poder publicar en producción.

### 2.2 Dónde vive la web (importante para la TWA)

Para que la app se abra sin barra de direcciones, Android comprueba el archivo
`https://<tu-dominio>/.well-known/assetlinks.json`, **en la raíz del dominio**.
Como la web está en `888dracz.github.io/Lectia/`, la raíz no pertenece a este
repositorio. Hay dos caminos:

- **A. Repositorio de usuario (gratis).** Crea el repositorio
  `888dracz.github.io`, activa GitHub Pages y sube
  `.well-known/assetlinks.json` (más un archivo vacío `.nojekyll`, para que
  Pages no ignore la carpeta que empieza con punto).
- **B. Dominio propio (recomendado a largo plazo).** Apunta un dominio a
  GitHub Pages; la app queda en la raíz. Hay que compilar con la base `/`
  (en `vite.config.ts`), definir la variable `SITE_URL`, publicar
  `public/.well-known/assetlinks.json` y cambiar la dirección en
  `android/app/build.gradle` y en `android/app/src/main/res/xml/shortcuts.xml`.

  Ojo: los datos de la app (libros, notas) están ligados a la dirección.
  Quien ya use la web tendría que pasar sus datos con un respaldo.

### 2.3 Generar la app de Android

El proyecto está en `android/`: una TWA mínima, sin código propio, basada en
la librería oficial `androidbrowserhelper`. La dirección de la web, el nombre
y la versión están al principio de `android/app/build.gradle`.

Necesitas JDK 17 o superior, Gradle 8.13+ y el SDK de Android con la
plataforma 36. Lo más simple es abrir la carpeta `android/` con Android
Studio.

**Para probar (sin firma propia):**

```bash
cd android
echo "sdk.dir=/ruta/a/tu/Android/Sdk" > local.properties
gradle assembleDebug     # app/build/outputs/apk/debug/app-debug.apk
```

Android no instala ningún APK sin firmar, así que la versión de prueba
("debug") se firma sola con la clave genérica de pruebas de Android de cada
computadora. No es una clave tuya ni sirve para Google Play. Si la compilas en
otra computadora, desinstala la anterior antes de instalar la nueva.

**Para publicar (con tu clave),** cuando termines de probar:

```bash
cd android
echo "sdk.dir=/ruta/a/tu/Android/Sdk" > local.properties

# Clave de subida (una sola vez). Guárdala fuera del repositorio.
keytool -genkeypair -keystore lectia-subida.keystore -alias lectia \
  -keyalg RSA -keysize 2048 -validity 10000

# keystore.properties (no se sube al repositorio):
#   storeFile=lectia-subida.keystore
#   storePassword=...
#   keyAlias=lectia
#   keyPassword=...

gradle assembleRelease   # APK para instalar a mano: app/build/outputs/apk/release/
gradle bundleRelease     # AAB para Google Play:     app/build/outputs/bundle/release/
```

- Guarda el `.keystore` y sus contraseñas en un lugar seguro, **fuera del
  repositorio** (están en `.gitignore`). Una app instalada solo se puede
  actualizar con otra firmada con la misma clave.
- Sube el `.aab` a Play Console (prueba interna). Luego ve a *Integridad de la
  app → Firma de apps* y copia la **huella SHA-256 del certificado de firma**.
- Copia `android/assetlinks.template.json` a `.well-known/assetlinks.json` en
  la raíz de tu dominio con esa huella y con la de tu clave de subida (para el
  APK instalado a mano). La huella de un APK se ve con
  `apksigner verify --print-certs archivo.apk`.
- Instala la app: si aparece una barra de direcciones arriba, el
  `assetlinks.json` no se está leyendo bien (revisa la dirección, el paquete y
  la huella). Funciona igual, pero no se ve como una app nativa.

Cada versión que subas a Play necesita un `versionCode` mayor. Solo hace
falta subir una nueva cuando cambie el ícono, el nombre, los permisos o el
nivel de API que exige Google (suele subir una vez al año): el contenido se
actualiza solo al publicar la web.

Pendiente en el proyecto de Android: recibir libros con *Compartir → Lectia*
(en la app instalada desde Chrome ya funciona).

### 2.4 Formularios de Play Console

**Contenido de la app**

| Formulario | Respuesta |
| --- | --- |
| Política de privacidad | `https://888dracz.github.io/Lectia/privacidad.html` |
| Anuncios | No contiene anuncios |
| Acceso a la app | Todas las funciones están disponibles sin credenciales (la comunidad crea una cuenta anónima en un toque) |
| Clasificación de contenido | Categoría *Referencia, noticias o educación*. Declara que **los usuarios pueden interactuar y compartir contenido** (perfiles y novedades), con reporte y bloqueo |
| Público objetivo | 13 años o más. No marques "atractiva para niños" |
| App de noticias / salud / finanzas / gobierno | No |
| Eliminación de cuentas | `https://888dracz.github.io/Lectia/eliminar-cuenta.html` |

**Seguridad de los datos** (solo aplica a la comunidad; lo que se queda en el
teléfono no se declara)

| Tipo de dato | ¿Se recopila? | ¿Se comparte? | Opcional | Finalidad |
| --- | --- | --- | --- | --- |
| Correo electrónico | Sí | No | Sí | Gestión de la cuenta |
| Nombre e identificador de usuario | Sí | No | Sí | Funciones de la app |
| Otro contenido generado por el usuario (perfil, novedades, citas) | Sí | No | Sí | Funciones de la app |
| Interacciones en la app (actividad de lectura, rachas, "me gusta") | Sí | No | Sí | Funciones de la app |
| Ubicación, contactos, fotos, archivos, mensajes, datos financieros, salud | No | — | — | — |

- ¿Los datos se cifran en tránsito? **Sí.**
- ¿Se puede solicitar la eliminación de los datos? **Sí** (dirección de arriba).
- "Compartir" significa cederlos a terceros: Supabase actúa como proveedor de
  servicio, así que no cuenta como compartir.
- La zona horaria se guarda en el perfil, pero no es una ubicación precisa ni
  aproximada en el sentido del formulario.

## 3. Ficha de la tienda

Evita marcas de terceros en el título, la descripción y las capturas (nada de
"Kindle", "Duolingo", "Moon+ Reader", "Word"…): es motivo habitual de rechazo.

- **Nombre (30):** `Lectia: lector de libros`
- **Descripción breve (80):** `Lee EPUB y PDF, toma notas en cuadernos y entrena tu velocidad de lectura.`
- **Categoría:** Libros y obras de consulta
- **Etiquetas:** lector de libros, lectura rápida, notas

**Descripción completa**

```
Lectia es un lector de libros pensado para el celular: cómodo, bonito y sin anuncios.

📖 LEE COMO QUIERAS
• Abre tus EPUB, PDF, MOBI/AZW3 sin DRM, DOCX, TXT, Markdown, HTML, FB2 y cómics CBZ.
• 8 temas (día, papel, sepia, noche, AMOLED…), tipografías, tamaño, márgenes e interlineado.
• Páginas o desplazamiento continuo, doble página en tabletas y brillo deslizando el dedo.
• Escucha el libro en voz alta, con temporizador de apagado.
• Filtro de luz azul, regla de lectura y recordatorios de descanso.

🗒️ CUADERNOS DE NOTAS
• Resalta, subraya, recuadra o tacha en 6 colores y añade notas.
• Escribe a mano sobre la página y guarda recortes.
• Un cuaderno por libro con todo lo que marcaste. Expórtalo o comparte citas como tarjetas.

⚡ ENTRENA TU LECTURA
• Lectura rápida palabra a palabra, test de velocidad y minijuegos con tus propios libros.
• Niveles, rachas, retos diarios y logros para leer todos los días.

🏆 LEE EN COMPAÑÍA (opcional)
• Ligas semanales, rachas con amigos y novedades con "me gusta".
• Sin chats ni comentarios. Puedes reportar y bloquear a cualquier persona.

🔒 TUS LIBROS SON TUYOS
• Los libros, las notas y el progreso se guardan solo en tu dispositivo.
• Funciona sin conexión. Respaldo completo en un archivo.
• Sin anuncios, sin compras y sin rastreadores.

Lectia no incluye libros: usa los archivos que ya tienes.
```

**Imágenes** (se generan con `node scripts/store-assets.mjs`, ver el
encabezado del script):

| Recurso | Archivo |
| --- | --- |
| Ícono 512×512 | `store/icono-512.png` |
| Gráfico destacado 1024×500 | `store/grafico-destacado.png` |
| Capturas de teléfono (1080×2340) | `public/screenshots/telefono-1…6.png` |
| Capturas de tableta de 10" (1600×2560) | `store/tableta-1…6.png` |

Vuelve a generarlas cuando la comunidad real esté conectada, para que la
captura de Comunidad no muestre el aviso de "Vista previa".

## 4. Lista final antes de enviar

- [ ] `DEVELOPER_NAME` y `CONTACT_EMAIL` definidos y visibles en `privacidad.html`.
- [ ] Textos legales revisados para tu caso.
- [ ] Comunidad real conectada, con las dos migraciones aplicadas (o decidido publicarla sin comunidad).
- [ ] Alguien revisa los reportes: `select * from reportes_abiertos;` en Supabase.
- [ ] `assetlinks.json` en la raíz del dominio; la app abre sin barra de direcciones.
- [ ] Formularios de *Contenido de la app* y *Seguridad de los datos* completos.
- [ ] Prueba cerrada con 12 personas durante 14 días (cuentas personales nuevas).
- [ ] Clave de subida guardada fuera del repositorio.
