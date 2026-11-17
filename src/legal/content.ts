// Textos legales de Lectia: política de privacidad, términos con las normas
// de la comunidad y cómo eliminar la cuenta. Se muestran dentro de la app
// (Ajustes → Legal) y también se publican como páginas web sueltas
// (privacidad.html, terminos.html, eliminar-cuenta.html), que son las
// direcciones que pide Google Play. Ver vite.config.ts.
//
// Formato de los textos: **negrita** y [texto](enlace).

export interface LegalConfig {
  /** Persona o empresa responsable de la app (aparece en los textos). */
  developer: string;
  /** Correo de contacto. Vacío: se ofrece `contactUrl`. */
  email: string;
  /** Página de contacto alternativa. */
  contactUrl: string;
  /** Dirección pública de la app, terminada en "/". */
  siteUrl: string;
}

export type LegalDocId = "privacidad" | "terminos" | "eliminar-cuenta";

export interface LegalSection {
  title: string;
  /** Un texto es un párrafo; una lista de textos, viñetas. */
  blocks: (string | string[])[];
}

export interface LegalDocument {
  id: LegalDocId;
  title: string;
  /** Resumen de una línea (también para la descripción de la página). */
  summary: string;
  updated: string;
  intro: string[];
  sections: LegalSection[];
}

/** Fecha de la última revisión de los textos. Cámbiala al modificarlos. */
export const LEGAL_UPDATED = "17 de noviembre de 2026";

export const LEGAL_TITLES: Record<LegalDocId, string> = {
  privacidad: "Política de privacidad",
  terminos: "Términos y normas de la comunidad",
  "eliminar-cuenta": "Eliminar tu cuenta y tus datos",
};

function contactLine(c: LegalConfig): string {
  return c.email ? `escribe a [${c.email}](mailto:${c.email})` : `escríbenos desde [esta página](${c.contactUrl})`;
}

function privacy(c: LegalConfig): LegalDocument {
  return {
    id: "privacidad",
    title: LEGAL_TITLES.privacidad,
    summary: "Qué datos usa Lectia, dónde se guardan y cómo borrarlos.",
    updated: LEGAL_UPDATED,
    intro: [
      `Lectia es una app para leer libros, tomar notas y entrenar la lectura. Su responsable es **${c.developer}**. Esta política explica, sin letra pequeña, qué información usa la app y qué control tienes sobre ella.`,
      "**En resumen:** tus libros, notas y progreso se guardan solo en tu dispositivo. No hay publicidad, ni rastreadores, ni analíticas, y no vendemos datos. Solo si decides crear un perfil en la Comunidad se envía a nuestro servidor la información que se detalla más abajo.",
    ],
    sections: [
      {
        title: "1. Lo que se queda en tu dispositivo",
        blocks: [
          "Todo esto se guarda únicamente en el almacenamiento de la app en tu teléfono o computadora, y nunca se envía a nuestros servidores:",
          [
            "Los archivos de tus libros y sus portadas.",
            "Tus posiciones de lectura, marcadores, remarcados, notas, trazos a mano y recortes.",
            "Tus cuadernos, tu lista por leer y tus estanterías.",
            "Tus ajustes, tu diccionario personal, tus estadísticas, rachas y logros.",
          ],
          "Si borras los datos de la app o la desinstalas, esta información se pierde, salvo que hayas hecho un respaldo. Los respaldos son archivos que tú guardas donde quieras; nosotros no los recibimos.",
        ],
      },
      {
        title: "2. Comunidad (opcional)",
        blocks: [
          "La Comunidad es opcional. Si creas un perfil, guardamos en nuestro servidor:",
          [
            "**Cuenta:** un identificador y, solo si lo vinculas, tu correo electrónico (para que puedas entrar desde otro dispositivo).",
            "**Perfil:** nombre, nombre de usuario, avatar (un emoji), color, biografía, géneros, libro y autores favoritos, momento de lectura, meta anual y zona horaria.",
            "**Actividad de lectura:** experiencia y minutos por día, nivel, racha, libros terminados, logros y, si lo permites, el título y autor del libro que estás leyendo.",
            "**Relaciones:** tus amistades, solicitudes, personas que bloqueaste y tu grupo de la liga semanal.",
            "**Lo que publicas:** novedades (libros terminados o recomendados con su portada en miniatura, citas y tu nota, rachas, logros) y tus “me gusta”.",
            "**Reportes:** si reportas contenido, el motivo y el detalle que escribas.",
          ],
          "**Quién lo ve:** tu perfil, tu racha, tu nivel y tu posición en la liga son visibles para otras personas de la comunidad. Tus novedades solo las ven tus amigos. Tu correo no lo ve nadie más. Los archivos de tus libros y tus notas privadas nunca se suben.",
          "Puedes elegir qué se publica automáticamente en **Comunidad → tu perfil → Cuenta y privacidad**.",
        ],
      },
      {
        title: "3. Para qué usamos los datos",
        blocks: [
          [
            "Mostrar tu perfil, calcular ligas y rachas de amigos y enseñar las novedades.",
            "Permitirte recuperar tu cuenta con tu correo.",
            "Mantener la comunidad segura: revisar reportes y aplicar las normas.",
          ],
          "No usamos tus datos para publicidad ni para crear perfiles comerciales, y no los vendemos ni los cedemos a terceros con esos fines.",
        ],
      },
      {
        title: "4. Servicios de terceros",
        blocks: [
          [
            "**Supabase:** aloja la base de datos y las cuentas de la Comunidad, actuando por nuestro encargo. La conexión va cifrada (HTTPS).",
            "**GitHub Pages:** sirve los archivos de la app. Como cualquier servidor web, puede registrar datos técnicos de la conexión (por ejemplo, la dirección IP).",
            "**Sincronización en la nube (opcional):** si la configuras, tu progreso y tus notas se envían directamente desde tu dispositivo al servicio que elijas (Dropbox, Google Drive o tu servidor WebDAV). Las credenciales se guardan solo en tu dispositivo y no pasan por nuestros servidores.",
            "**Diccionario en línea (opcional):** al pedir la definición de una palabra que no está en tu diccionario, se abre la web de la Real Academia Española con esa palabra.",
          ],
        ],
      },
      {
        title: "5. Permisos del dispositivo",
        blocks: [
          [
            "**Archivos:** solo se leen los archivos que tú eliges o compartes con la app.",
            "**Notificaciones:** solo si activas los recordatorios de descanso o las alertas de hora.",
            "**Sensores de movimiento:** solo si activas “pasar página inclinando el teléfono”.",
            "**Pantalla encendida:** para que no se apague mientras lees (se puede desactivar).",
          ],
          "La app no accede a tus contactos, tu ubicación, tu cámara ni tu micrófono.",
        ],
      },
      {
        title: "6. Cuánto tiempo guardamos los datos",
        blocks: [
          "Los datos de la Comunidad se conservan mientras tu cuenta exista. Al eliminarla se borran de inmediato tu cuenta, tu correo, tu perfil, tu actividad, tus amistades, tus novedades y tus “me gusta”. Los reportes que hayas enviado sobre otras personas pueden conservarse, sin tu identidad, hasta 12 meses para proteger a la comunidad.",
        ],
      },
      {
        title: "7. Tus derechos",
        blocks: [
          "Puedes ver y corregir tu perfil desde la app, retirar tu consentimiento dejando de usar la Comunidad y eliminar tu cuenta cuando quieras (**Comunidad → tu perfil → Cuenta y privacidad → Eliminar mi cuenta**). También puedes pedirnos una copia de tus datos o su eliminación: " +
            contactLine(c) +
            `. Más detalles en [Eliminar tu cuenta y tus datos](${c.siteUrl}eliminar-cuenta.html).`,
        ],
      },
      {
        title: "8. Menores de edad",
        blocks: [
          "Lectia no está dirigida a menores de 13 años. La Comunidad solo pueden usarla personas de 13 años o más (o de la edad mínima que exija la ley de su país para aceptar este tipo de servicios). Si crees que un menor nos ha dado datos, " +
            contactLine(c) +
            " y los eliminaremos.",
        ],
      },
      {
        title: "9. Seguridad",
        blocks: [
          "Las conexiones con el servidor van cifradas y el acceso a los datos de la Comunidad está limitado por reglas del servidor: nadie puede leer directamente las tablas, solo usar las funciones previstas. Ningún sistema es infalible; si detectamos un problema que te afecte, te avisaremos.",
        ],
      },
      {
        title: "10. Cambios y contacto",
        blocks: [
          "Si cambiamos esta política publicaremos aquí la nueva versión con su fecha y, si el cambio es importante, lo avisaremos en la app. Para cualquier duda, " + contactLine(c) + ".",
        ],
      },
    ],
  };
}

function terms(c: LegalConfig): LegalDocument {
  return {
    id: "terminos",
    title: LEGAL_TITLES.terminos,
    summary: "Condiciones para usar Lectia y normas de convivencia de la Comunidad.",
    updated: LEGAL_UPDATED,
    intro: [
      `Al usar Lectia aceptas estos términos. Si creas un perfil en la Comunidad, aceptas además las normas de la comunidad que aparecen más abajo. Responsable: **${c.developer}**.`,
    ],
    sections: [
      {
        title: "1. Uso de la app",
        blocks: [
          "Lectia es gratuita, sin publicidad y sin compras. Puedes usarla para leer tus propios archivos, tomar notas y entrenar la lectura. La app se ofrece “tal cual”: hacemos lo posible por que funcione bien, pero no garantizamos que esté libre de errores ni nos hacemos responsables de la pérdida de datos guardados en tu dispositivo. Haz respaldos.",
        ],
      },
      {
        title: "2. Tus libros y tu contenido",
        blocks: [
          [
            "Lectia no incluye ni distribuye libros: solo abre los archivos que tú agregas. Usa únicamente libros que tengas derecho a leer.",
            "La app no elimina protecciones anticopia (DRM).",
            "Lo que escribes y publicas sigue siendo tuyo. Al publicarlo en la Comunidad nos permites mostrarlo a tus amigos dentro de la app.",
            "Al compartir citas, hazlo en fragmentos breves y con el título del libro, respetando los derechos de autor.",
          ],
        ],
      },
      {
        title: "3. Normas de la comunidad",
        blocks: [
          "La Comunidad es un lugar para animarse a leer. En tu perfil (nombre, usuario, biografía) y en lo que publiques **no se permite**:",
          [
            "Insultos, amenazas, acoso o intimidación.",
            "Discurso de odio o discriminación por origen, etnia, religión, género, orientación sexual, discapacidad o cualquier otra condición.",
            "Contenido sexual, violento o que ponga en riesgo a menores.",
            "Spam, publicidad, estafas o enlaces engañosos.",
            "Hacerse pasar por otra persona o por una organización.",
            "Compartir datos personales de otras personas.",
            "Contenido ilegal o que infrinja derechos de autor.",
            "Hacer trampa en las ligas o manipular las estadísticas.",
          ],
          "Para usar la Comunidad debes tener **13 años o más** (o la edad mínima que exija la ley de tu país).",
        ],
      },
      {
        title: "4. Reportar y bloquear",
        blocks: [
          [
            "**Reportar:** toca ⋯ en cualquier perfil o novedad y elige “Reportar”. Los reportes son anónimos para la otra persona.",
            "**Bloquear:** toca ⋯ y elige “Bloquear”. Dejarán de ser amigos y ninguno verá el perfil ni las novedades del otro. Puedes desbloquear en Cuenta y privacidad.",
          ],
          "Revisamos los reportes en un plazo máximo de 48 horas. Una novedad reportada por varias personas se oculta automáticamente hasta que la revisemos.",
        ],
      },
      {
        title: "5. Qué pasa si se incumplen las normas",
        blocks: [
          "Podemos ocultar o borrar contenido y suspender o eliminar cuentas que incumplan estas normas, sin aviso previo en los casos graves. Si crees que nos equivocamos, " + contactLine(c) + ".",
        ],
      },
      {
        title: "6. Tu cuenta",
        blocks: [
          `Puedes eliminar tu cuenta cuando quieras desde la app. Consulta [cómo eliminar tu cuenta](${c.siteUrl}eliminar-cuenta.html) y la [política de privacidad](${c.siteUrl}privacidad.html).`,
        ],
      },
      {
        title: "7. Cambios y contacto",
        blocks: ["Podemos actualizar estos términos; publicaremos aquí la nueva versión con su fecha. Para cualquier consulta, " + contactLine(c) + "."],
      },
    ],
  };
}

function deletion(c: LegalConfig): LegalDocument {
  return {
    id: "eliminar-cuenta",
    title: LEGAL_TITLES["eliminar-cuenta"],
    summary: "Cómo borrar tu cuenta de la Comunidad de Lectia y los datos asociados.",
    updated: LEGAL_UPDATED,
    intro: [
      `Esta página explica cómo eliminar tu cuenta de la Comunidad de **Lectia** (de ${c.developer}) y qué ocurre con tus datos. Si nunca creaste un perfil en la Comunidad, no tenemos ningún dato tuyo.`,
    ],
    sections: [
      {
        title: "Eliminarla desde la app (inmediato)",
        blocks: [
          [
            "Abre Lectia y entra a la pestaña **Comunidad**.",
            "Toca tu avatar para abrir **tu perfil** y luego el ícono de ajustes: **Cuenta y privacidad**.",
            "Toca **Eliminar mi cuenta de la comunidad** y confirma.",
          ],
          "La cuenta se borra en ese momento y no se puede recuperar.",
        ],
      },
      {
        title: "Pedirlo sin la app",
        blocks: [
          "Si ya no tienes la app instalada, " +
            contactLine(c) +
            " indicando tu nombre de usuario (@usuario) y, si lo vinculaste, el correo de tu cuenta. Eliminaremos la cuenta en un máximo de 30 días y te lo confirmaremos.",
        ],
      },
      {
        title: "Qué se elimina",
        blocks: [
          [
            "Tu cuenta y tu correo electrónico.",
            "Tu perfil: nombre, usuario, avatar, biografía y gustos.",
            "Tu actividad de lectura, tu racha, tu liga y tus logros en el servidor.",
            "Tus amistades, solicitudes y bloqueos.",
            "Todas tus novedades y tus “me gusta”.",
          ],
        ],
      },
      {
        title: "Qué se conserva",
        blocks: [
          [
            "Los reportes que hayas enviado sobre otras personas, sin tu identidad, hasta 12 meses (por seguridad de la comunidad).",
            "Los datos guardados **solo en tu dispositivo** (libros, notas, progreso): no están en nuestros servidores. Para borrarlos, usa **Ajustes → Borrar todos los datos** o desinstala la app.",
          ],
        ],
      },
      {
        title: "Eliminar solo algunos datos",
        blocks: [
          "Sin borrar la cuenta puedes: borrar cualquier novedad tuya (ícono de papelera), editar o vaciar los campos de tu perfil, dejar de mostrar qué estás leyendo y desactivar las publicaciones automáticas, todo desde tu perfil.",
        ],
      },
    ],
  };
}

export function legalDocs(c: LegalConfig): Record<LegalDocId, LegalDocument> {
  return { privacidad: privacy(c), terminos: terms(c), "eliminar-cuenta": deletion(c) };
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Convierte **negrita** y [texto](enlace) a HTML (el resto se escapa). */
export function inlineHtml(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[(.+?)\]\(((?:https?:|mailto:)[^)\s]+)\)/g, '<a href="$2" rel="noopener">$1</a>');
}

/** Cuerpo del documento en HTML (para la app y para las páginas sueltas). */
export function legalBodyHtml(doc: LegalDocument): string {
  const block = (b: string | string[]) => (Array.isArray(b) ? `<ul>${b.map((li) => `<li>${inlineHtml(li)}</li>`).join("")}</ul>` : `<p>${inlineHtml(b)}</p>`);
  return [
    ...doc.intro.map(block),
    ...doc.sections.map((s) => `<h2>${escapeHtml(s.title)}</h2>${s.blocks.map(block).join("")}`),
  ].join("\n");
}

/** Página web completa y autónoma de un documento legal. */
export function legalPageHtml(doc: LegalDocument, c: LegalConfig): string {
  const others = (Object.keys(LEGAL_TITLES) as LegalDocId[]).filter((id) => id !== doc.id);
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="description" content="${escapeHtml(doc.summary)}">
<title>${escapeHtml(doc.title)} · Lectia</title>
<link rel="icon" href="favicon-v2.png" type="image/png">
<style>
:root{color-scheme:light dark;--bg:#f5f2ec;--fg:#1c1929;--muted:#57536b;--accent:#9a6400;--line:rgba(35,28,60,.14)}
@media (prefers-color-scheme:dark){:root{--bg:#0d0f15;--fg:#f0eef7;--muted:#b6b3c9;--accent:#f2b544;--line:rgba(255,255,255,.14)}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:17px/1.65 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:720px;margin:0 auto;padding:28px 20px 64px}
header{display:flex;align-items:center;gap:12px;margin-bottom:8px}
header img{width:44px;height:44px;border-radius:12px}
header a{color:var(--fg);font-weight:700;text-decoration:none;font-size:18px}
h1{font-size:30px;line-height:1.2;margin:18px 0 4px}
h2{font-size:20px;margin:32px 0 8px}
p,li{color:var(--fg)}
ul{padding-left:22px}
li{margin:6px 0}
a{color:var(--accent)}
.updated,footer{color:var(--muted);font-size:14.5px}
footer{margin-top:44px;padding-top:18px;border-top:1px solid var(--line)}
footer a{margin-right:14px;display:inline-block}
</style>
</head>
<body>
<main>
<header><img src="icon-192-v2.png" alt=""><a href="${escapeHtml(c.siteUrl)}">Lectia</a></header>
<h1>${escapeHtml(doc.title)}</h1>
<p class="updated">Última actualización: ${escapeHtml(doc.updated)}</p>
${legalBodyHtml(doc)}
<footer>
${others.map((id) => `<a href="${id}.html">${escapeHtml(LEGAL_TITLES[id])}</a>`).join("\n")}
<a href="${escapeHtml(c.siteUrl)}">Abrir Lectia</a>
</footer>
</main>
</body>
</html>
`;
}
