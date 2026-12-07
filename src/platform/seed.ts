// Catálogo de ejemplo: autores e historias originales para que la plataforma
// tenga contenido mientras no hay servidor. Todo el texto es propio de Lectia.
import type { Announcement, Author, Chapter, Comment, GameNode, Story } from "./types";

export const GENRES: { id: string; label: string; emoji: string }[] = [
  { id: "romance", label: "Romance", emoji: "heart" },
  { id: "fantasia", label: "Fantasía", emoji: "wand-sparkles" },
  { id: "misterio", label: "Misterio", emoji: "search" },
  { id: "cienciaficcion", label: "Ciencia ficción", emoji: "rocket" },
  { id: "terror", label: "Terror", emoji: "lamp" },
  { id: "aventura", label: "Aventura", emoji: "compass" },
  { id: "drama", label: "Drama", emoji: "drama" },
  { id: "humor", label: "Humor", emoji: "laugh" },
  { id: "fanfic", label: "Fanfic", emoji: "sparkles" },
  { id: "historica", label: "Histórica", emoji: "landmark" },
];

export const genreLabel = (id: string) => GENRES.find((g) => g.id === id)?.label ?? id;

export const AUTHORS: Author[] = [
  { id: "a-luna", username: "luna_escribe", name: "Luna Ferrer", avatar: "moon", color: "#9b8cff", bio: "Escribo romances con lluvia y finales que duelen bonito.", role: "writer", followers: 48210, following: 112 },
  { id: "a-tomas", username: "tomas_noir", name: "Tomás Vidal", avatar: "search", color: "#6aa8ff", bio: "Misterio, ciudades mojadas y detectives cansados.", role: "writer", followers: 21877, following: 64 },
  { id: "a-iris", username: "iris_dragones", name: "Iris Montiel", avatar: "wand-sparkles", color: "#45d0c1", bio: "Reinos, dragones y mapas dibujados a mano.", role: "writer", followers: 90311, following: 201 },
  { id: "a-nico", username: "nico_estelar", name: "Nicolás Rey", avatar: "rocket", color: "#ff9f43", bio: "Ciencia ficción y bookgames donde tú decides.", role: "writer", followers: 15402, following: 87 },
  { id: "a-vale", username: "vale_sombras", name: "Valentina Cruz", avatar: "lamp", color: "#ff6b6b", bio: "Si no te da miedo apagar la luz, no terminé el capítulo.", role: "writer", followers: 33590, following: 45 },
  { id: "a-sam", username: "samu_risas", name: "Samuel Ortega", avatar: "laugh", color: "#4fd68a", bio: "Comedia para leer en el bus sin pasar vergüenza (spoiler: la pasarás).", role: "writer", followers: 8740, following: 300 },
];

export const authorById = (id: string) => AUTHORS.find((a) => a.id === id);

const DAY = 86400000;
const now = Date.now();

const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

function ch(storyId: string, i: number, title: string, body: string, price = 0, daysAgo = 30 - i * 3): Chapter {
  return { id: `${storyId}-c${i + 1}`, title, body, price, publishedAt: now - daysAgo * DAY, words: words(body) };
}

/** Párrafos de relleno coherentes con el tono de cada historia, para alargar capítulos de ejemplo. */
function extend(base: string, extra: string[]): string {
  return [base, ...extra].join("\n\n");
}

const S = (s: Omit<Story, "createdAt" | "updatedAt"> & { age?: number }): Story => {
  const { age = 60, ...rest } = s;
  const last = rest.chapters.length ? Math.max(...rest.chapters.map((c) => c.publishedAt)) : now - age * DAY;
  return { ...rest, createdAt: now - age * DAY, updatedAt: last };
};

const lluvia = "lluvia-en-la-calle-ocho";
const faro = "el-faro-de-las-cartas";
const reino = "la-corona-de-ceniza";
const ciudad = "ciudad-sin-sombras";
const casa = "la-casa-que-respira";
const estacion = "estacion-orbital-kepler";
const boda = "la-boda-de-mi-ex";
const espejo = "el-espejo-del-tercer-piso";
const mapa = "el-cartografo-de-sueños";
const mercado = "el-mercado-de-los-relojes";
const nave = "bg-ultima-senal";
const cripta = "bg-la-cripta-del-rey";

export const SEED_STORIES: Story[] = [
  S({
    id: lluvia, kind: "book", title: "Lluvia en la calle Ocho", authorId: "a-luna",
    synopsis: "Mara vuelve a su ciudad para vender la librería de su abuela. No contaba con que el chico del café de enfrente guardara las cartas que ella nunca leyó.",
    genres: ["romance", "drama"], tags: ["amor", "segundasoportunidades", "librerias"],
    cover: { from: "#ff7aa2", to: "#6c58e0", emoji: "umbrella", style: "script" }, mature: false, status: "ongoing",
    reads: 4_110_000, likes: 312_000, fullPrice: 0, age: 120,
    chapters: [
      ch(lluvia, 0, "El cartel de «Se vende»", extend(
        "La librería olía igual que cuando Mara tenía nueve años: a papel viejo, a madera húmeda y a canela. Dejó la maleta junto al mostrador y miró el cartel que ella misma había mandado imprimir. «Se vende». Las letras rojas parecían gritar en medio de tanto silencio.",
        ["Afuera llovía como llueve solo en la calle Ocho, de lado y sin prisa. En la vereda de enfrente, el café seguía teniendo la misma pizarra torcida y el mismo toldo verde. Detrás del vidrio empañado, alguien la estaba mirando.",
         "—No puede ser —murmuró. Pero sí podía. Era Teo, con el pelo más corto y los mismos hombros encogidos de siempre, secando una taza que ya estaba seca.",
         "Mara se escondió detrás de una estantería, como si tuviera dieciséis años otra vez. Entre los lomos de una colección de poesía encontró un sobre amarillento con su nombre escrito en una letra que conocía demasiado bien."]), 0, 90),
      ch(lluvia, 1, "Cartas sin abrir", extend(
        "Eran doce sobres, atados con un hilo de cocina. Todos dirigidos a ella, todos con el sello del correo de la ciudad, ninguno abierto. Su abuela los había guardado entre Neruda y Storni, como quien esconde un secreto donde sabe que alguien lo va a buscar.",
        ["Abrió el primero con las manos temblando. «Mara: hoy cerré el café temprano y caminé hasta la estación por si volvías en el tren de las seis. No volviste. Mañana voy a ir de nuevo».",
         "Leyó hasta que la luz se fue. Cuando levantó la vista, la lluvia había parado y el café de enfrente tenía las luces apagadas. Todas menos una."]), 0, 80),
      ch(lluvia, 2, "Un café que no pedí", extend(
        "A la mañana siguiente había una taza en la puerta de la librería, con una tapa de cartón y una servilleta doblada. «Sigue sin azúcar, ¿no?», decía la servilleta.",
        ["Mara la tomó y cruzó la calle antes de arrepentirse. La campanita del café sonó igual que hace diez años.",
         "—Leíste las cartas —dijo Teo, sin preguntar.",
         "—Leí una. —Mentira: había leído siete—. ¿Por qué nunca me las mandaste a la capital?",
         "Él sonrió con la mitad de la boca, esa sonrisa que la había perseguido en sueños durante una década. —Te las mandé. Tu abuela me pidió que las dejara en la librería. Dijo que ibas a volver cuando estuvieras lista."]), 0, 50),
      ch(lluvia, 3, "Lo que la abuela sabía", extend(
        "El notario tenía una carpeta y una sonrisa incómoda. «Hay una condición en el testamento», dijo. «Su abuela dejó la librería a usted, pero solo podrá venderla después de un año de tenerla abierta».",
        ["Mara se rió por primera vez en semanas. Su abuela siempre había ganado las discusiones, incluso las que todavía no habían empezado.",
         "Esa tarde quitó el cartel de «Se vende». En su lugar pegó una hoja escrita a mano: «Abierto. Se aceptan cartas»."]), 25, 6),
    ],
  }),
  S({
    id: reino, kind: "book", title: "La corona de ceniza", authorId: "a-iris",
    synopsis: "En un reino donde los dragones murieron hace siglos, una ladrona encuentra un huevo que todavía late. Ahora todos los tronos del continente la buscan.",
    genres: ["fantasia", "aventura"], tags: ["dragones", "reinos", "magia"],
    cover: { from: "#3a1c4a", to: "#f07b3f", emoji: "wand-sparkles", style: "serif" }, mature: false, status: "ongoing",
    reads: 8_130_000, likes: 640_000, fullPrice: 120, age: 300,
    chapters: [
      ch(reino, 0, "El huevo en la cripta", extend(
        "Kaela había robado coronas, cálices y hasta la dentadura de oro de un obispo, pero nunca nada que latiera. El huevo estaba tibio en la cripta helada, cubierto de escamas negras como carbón apagado.",
        ["Lo envolvió en su capa y escuchó: un golpe suave, luego otro. Como un corazón que todavía no sabía que estaba vivo.",
         "Arriba, en la catedral, sonaron las campanas. No eran las de misa. Eran las de alarma."]), 0, 200),
      ch(reino, 1, "Las tres coronas", extend(
        "Al amanecer, tres reinos habían puesto precio a su cabeza. Al mediodía, el precio se había duplicado. Kaela lo leyó en un cartel clavado en la puerta de una taberna, junto a un dibujo que le hacía la nariz demasiado grande.",
        ["—Es un buen parecido —dijo una voz a su espalda. Un caballero sin escudo, con la armadura llena de abolladuras y una sonrisa que no le gustó nada.",
         "—Si vienes por la recompensa, vas a tener que hacer fila —respondió ella, con la mano en el cuchillo."]), 0, 150),
      ch(reino, 2, "Fuego dentro de la cáscara", extend(
        "Esa noche el huevo se agrietó. Una línea roja, brillante como brasa, recorrió la cáscara de punta a punta. El caballero —que se llamaba Aldric y roncaba— se despertó de golpe con el resplandor.",
        ["—Eso no debería pasar —susurró—. Los dragones no nacen así. No sin un jinete.",
         "Kaela sintió un calor en la palma de la mano. Cuando la miró, tenía una marca nueva: una escama negra, idéntica a las del huevo."]), 15, 40),
      ch(reino, 3, "El jinete inesperado", extend(
        "No hay entrenamiento para descubrir que estás unida a una criatura que el mundo creía extinta. Kaela vomitó dos veces, maldijo veinte y luego se sentó junto al huevo a esperar.",
        ["Al tercer día, la cáscara cayó. Lo que salió no era grande ni terrible. Era del tamaño de un gato, tenía ojos de ámbar y estornudaba chispas.",
         "—Bueno —dijo Aldric—. Eso complica las cosas."]), 15, 4),
    ],
  }),
  S({
    id: ciudad, kind: "book", title: "Ciudad sin sombras", authorId: "a-tomas",
    synopsis: "En la ciudad donde nunca anochece, un detective investiga a una víctima que no proyecta sombra. Y no es la única.",
    genres: ["misterio", "cienciaficcion"], tags: ["detective", "noir", "distopia"],
    cover: { from: "#0f2027", to: "#2c5364", emoji: "search", style: "sans" }, mature: false, status: "complete",
    reads: 2_480_000, likes: 190_000, fullPrice: 0, age: 400,
    chapters: [
      ch(ciudad, 0, "Mediodía eterno", extend(
        "En Helios nunca se pone el sol. Los espejos orbitales se encargan de eso. La gente duerme con antifaz y los criminales trabajan a plena luz, porque no hay otra.",
        ["El cadáver estaba en medio de la plaza Central, rodeado de curiosos. El inspector Duarte se agachó a mirarlo y tardó un minuto entero en notar lo que estaba mal.",
         "El muerto no tenía sombra."]), 0, 380),
      ch(ciudad, 1, "Segundo cuerpo", extend(
        "La forense lo llamó a las cuatro de la mañana, que en Helios parecía las cuatro de la tarde. «Tenemos otro», dijo. «Y este todavía respira».",
        ["La mujer en la camilla tenía los ojos abiertos y miraba el techo como si allí estuviera escrito algo. Debajo de ella, la sábana blanca brillaba sin una sola mancha oscura."]), 0, 370),
      ch(ciudad, 2, "Quien vende la oscuridad", extend(
        "En el mercado negro de Helios no se venden armas ni drogas. Se vende oscuridad: cajas con un poco de noche dentro, para dormir de verdad.",
        ["Duarte compró una y la abrió en su departamento. Por primera vez en años, vio su propia sombra en la pared. Y la sombra, muy despacio, giró la cabeza para mirarlo."]), 0, 360),
    ],
  }),
  S({
    id: casa, kind: "book", title: "La casa que respira", authorId: "a-vale",
    synopsis: "Los Ibarra compraron la casa por un precio absurdo. Nadie les dijo que las paredes se mueven por la noche, como un pecho que sube y baja.",
    genres: ["terror", "misterio"], tags: ["casaembrujada", "familia", "suspenso"],
    cover: { from: "#1a1a1a", to: "#7a1f2b", emoji: "house", style: "serif" }, mature: true, status: "ongoing",
    reads: 616_000, likes: 54_000, fullPrice: 0, age: 90,
    chapters: [
      ch(casa, 0, "Precio de ganga", extend(
        "La agente inmobiliaria no quiso entrar. Les dio las llaves en la vereda, con una sonrisa demasiado amplia, y se fue antes de que terminaran de firmar.",
        ["—Debe ser por la humedad —dijo Rodrigo, tocando la pared del pasillo. Estaba tibia.",
         "Esa noche, Lucía, de siete años, preguntó por qué la casa hacía ruido de dormir."]), 0, 85),
      ch(casa, 1, "El pulso", extend(
        "A las tres y diecisiete de la mañana, Elena se despertó con la certeza de que algo había cambiado. El techo estaba más cerca. No mucho. Un palmo, quizá.",
        ["Puso la mano en la pared del dormitorio y sintió el latido: lento, profundo, paciente. Como algo enorme que había esperado mucho tiempo a que llegaran."]), 0, 70),
      ch(casa, 2, "Lo que hay debajo", extend(
        "El sótano no figuraba en los planos. Rodrigo encontró la puerta detrás del lavarropas, pintada del mismo color que la pared.",
        ["Bajaron con una linterna. Los escalones eran blandos. Al final había una habitación vacía y, en el centro, una cuna de madera que se mecía sola."]), 10, 2),
    ],
  }),
  S({
    id: boda, kind: "book", title: "La boda de mi ex (y yo de dama de honor)", authorId: "a-sam",
    synopsis: "Sofi perdió una apuesta y ahora tiene que ser dama de honor en la boda de su ex. Lo que puede salir mal, saldrá peor.",
    genres: ["humor", "romance"], tags: ["comedia", "bodas", "enemiestolovers"],
    cover: { from: "#ffd98a", to: "#ff7aa2", emoji: "flower-2", style: "script" }, mature: false, status: "ongoing",
    reads: 910_000, likes: 120_000, fullPrice: 0, age: 60,
    chapters: [
      ch(boda, 0, "La apuesta", extend(
        "Regla número uno: nunca apuestes con tu hermana después de la tercera copa de vino. Regla número dos: nunca apuestes a que tu ex no se va a casar antes que tú.",
        ["Sofi rompió las dos reglas un martes. El miércoles le llegó la invitación. El jueves, una llamada de la novia: «¡Me dijeron que eres la mejor organizando! ¿Serías mi dama de honor?»",
         "Sofi dijo que sí. Más tarde le echaría la culpa al vino, al martes y a Mercurio retrógrado."]), 0, 55),
      ch(boda, 1, "La prueba del vestido", extend(
        "El vestido de dama de honor era color «durazno empolvado», que es como se dice «naranja triste» cuando se quiere cobrar el doble.",
        ["—Te queda divino —dijo la novia. —Me veo como un melocotón en almíbar —contestó Sofi, y la modista se rió tanto que se clavó un alfiler.",
         "En el espejo apareció alguien detrás de ella: el padrino. Alto, serio, con cara de no haber sonreído desde 2015. —Tú debes ser la ex —dijo. Fantástico."]), 0, 30),
    ],
  }),
  S({
    id: estacion, kind: "book", title: "Estación orbital Kepler", authorId: "a-nico",
    synopsis: "Ciento doce personas viven en una estación al borde del sistema solar. Una mañana, son ciento trece.",
    genres: ["cienciaficcion", "misterio"], tags: ["espacio", "suspenso", "ia"],
    cover: { from: "#0b1d3a", to: "#45d0c1", emoji: "satellite", style: "sans" }, mature: false, status: "ongoing",
    reads: 1_860_000, likes: 150_000, fullPrice: 0, age: 200,
    chapters: [
      ch(estacion, 0, "Recuento", extend(
        "La IA de la estación hacía el recuento todas las mañanas a las 06:00. Ciento doce latidos, ciento doce respiraciones, ciento doce tarjetas de acceso. Así había sido durante cuatro años.",
        ["Esa mañana, la voz neutra de KEPLER dijo «Ciento trece» y nadie, durante algunos segundos, entendió el número.",
         "La comandante Ruiz repitió la orden. «Ciento trece», insistió la IA. «Todos registrados. Todos con permiso de residencia»."]), 0, 180),
      ch(estacion, 1, "La tarjeta sin nombre", extend(
        "La tarjeta número ciento trece tenía foto, huellas y antigüedad: cuatro años, igual que todos. Pero el campo del nombre estaba vacío.",
        ["—¿Alguien la reconoce? —preguntó Ruiz, proyectando la foto. Era una mujer joven, de pelo corto, con una cicatriz en la ceja. Todos negaron. Todos menos el ingeniero Okafor, que se puso muy pálido."]), 20, 3),
    ],
  }),
  S({
    id: faro, kind: "book", title: "El faro de las cartas", authorId: "a-luna",
    synopsis: "Cada carta que llega al faro es de alguien que no sabe a quién escribirle. La farera las responde todas. Hasta que una le responde a ella.",
    genres: ["romance", "historica"], tags: ["epistolar", "mar", "amor"],
    cover: { from: "#2a7de1", to: "#f2b544", emoji: "mail", style: "serif" }, mature: false, status: "complete",
    reads: 2_930_000, likes: 260_000, fullPrice: 0, age: 500,
    chapters: [
      ch(faro, 0, "Correo sin destinatario", extend(
        "En 1952 el correo de la costa tenía una regla: las cartas sin destinatario se mandaban al faro. Nadie sabía bien por qué. Quizás porque el faro estaba lejos de todo, y una carta perdida merecía un lugar así.",
        ["Inés recibía tres o cuatro por semana. Cartas a madres muertas, a amores que nunca existieron, a Dios. Las leía todas y las respondía todas, aunque no tuviera adónde mandarlas."]), 0, 480),
      ch(faro, 1, "Una carta para la farera", extend(
        "La carta del martes estaba dirigida a ella. «A la persona que responde las cartas del faro». Inés la sostuvo un largo rato sin abrirla.",
        ["«No sé quién es usted», decía, «pero mi abuela recibió una respuesta suya hace cuarenta años. La guardó toda la vida. Me pidió que le diera las gracias»."]), 0, 470),
    ],
  }),
  S({
    id: espejo, kind: "book", title: "El espejo del tercer piso", authorId: "a-vale",
    synopsis: "En el internado Santa Cruz hay un espejo que muestra cómo vas a morir. Las alumnas de último año tienen una tradición: mirarse en él antes de graduarse.",
    genres: ["terror", "drama"], tags: ["internado", "maldicion", "amistad"],
    cover: { from: "#2b2b2b", to: "#9b8cff", emoji: "frame", style: "serif" }, mature: true, status: "ongoing",
    reads: 411_000, likes: 38_000, fullPrice: 0, age: 40,
    chapters: [
      ch(espejo, 0, "La tradición", extend(
        "Nadie recuerda quién empezó la tradición. Solo que, la noche antes de la graduación, las chicas de último año suben al tercer piso con una vela y se miran en el espejo del final del pasillo.",
        ["La mayoría no ve nada. Algunas ven una anciana en una cama de hospital y salen riendo. Este año, Clara vio a sus cuatro amigas detrás de ella. Y ninguna tenía ojos."]), 0, 35),
    ],
  }),
  S({
    id: mapa, kind: "book", title: "El cartógrafo de sueños", authorId: "a-iris",
    synopsis: "Teodoro dibuja mapas de los sueños ajenos por encargo. Un día, un cliente le pide el mapa de un sueño que todavía no ha tenido.",
    genres: ["fantasia", "drama"], tags: ["sueños", "magia", "viajes"],
    cover: { from: "#43cea2", to: "#185a9d", emoji: "map", style: "script" }, mature: false, status: "ongoing",
    reads: 2_400_000, likes: 201_000, fullPrice: 60, age: 150,
    chapters: [
      ch(mapa, 0, "El oficio", extend(
        "Los clientes llegaban de madrugada, todavía con olor a almohada. Se sentaban frente a Teodoro y le contaban su sueño mientras él dibujaba: un río que subía al cielo, una casa sin puertas, un bosque de escaleras.",
        ["Los mapas servían para volver. Si alguien quería regresar a un sueño, bastaba con mirar el mapa antes de dormir."]), 0, 140),
      ch(mapa, 1, "Un sueño por venir", extend(
        "El hombre del abrigo gris pagó por adelantado, con monedas que Teodoro no reconoció. «Quiero el mapa del sueño que tendré dentro de siete noches», dijo.",
        ["Teodoro iba a reírse, pero la pluma ya se estaba moviendo sola sobre el papel."]), 10, 10),
    ],
  }),
  S({
    id: mercado, kind: "book", title: "El mercado de los relojes", authorId: "a-tomas",
    synopsis: "En un mercado de Valparaíso se venden relojes que adelantan la vida de quien los usa. Una periodista decide comprarse uno.",
    genres: ["misterio", "fantasia"], tags: ["tiempo", "periodismo", "realismomagico"],
    cover: { from: "#8e5b2f", to: "#f2b544", emoji: "hourglass", style: "serif" }, mature: false, status: "ongoing",
    reads: 6_660_000, likes: 520_000, fullPrice: 0, age: 220,
    chapters: [
      ch(mercado, 0, "Puesto 44", extend(
        "El vendedor del puesto 44 no tenía clientes, pero sí una fila de relojes sin agujas. «No marcan la hora», explicó. «Marcan cuánto te queda».",
        ["Julia anotó todo en su libreta, convencida de que tenía una nota de color para el suplemento del domingo. Al día siguiente, todos los que habían comprado un reloj en el puesto 44 estaban en las noticias."]), 0, 200),
    ],
  }),
  // ---- Bookgames ----
  S({
    id: nave, kind: "bookgame", title: "Última señal", authorId: "a-nico",
    synopsis: "Eres la única persona despierta en una nave colonia. Una señal llega desde un planeta que no debería existir. Tú decides qué hacer.",
    genres: ["cienciaficcion", "aventura"], tags: ["tudecides", "espacio", "supervivencia"],
    cover: { from: "#0b1d3a", to: "#9b6bff", emoji: "satellite", style: "sans" }, mature: false, status: "complete",
    reads: 735_000, likes: 81_000, fullPrice: 0, age: 100,
    chapters: [],
    nodes: [
      { id: "inicio", title: "Despertar", body: "La cápsula se abre con un siseo. La alarma suave de la nave repite: «Señal desconocida. Se requiere decisión humana». Eres la ingeniera de guardia. Las otras dos mil personas siguen dormidas.\n\nEn la pantalla parpadea un planeta azul que no figura en ningún mapa.", choices: [{ label: "Responder a la señal", to: "responder" }, { label: "Despertar a la capitana", to: "capitana" }, { label: "Ignorarla y seguir el rumbo", to: "ignorar" }] },
      { id: "responder", body: "Abres el canal. Durante un minuto entero solo hay estática. Luego, una voz: tu propia voz, diciendo palabras que todavía no has dicho.\n\n«No bajes. Pase lo que pase, no bajes».", choices: [{ label: "Preparar el módulo de descenso", to: "bajar" }, { label: "Hacer caso a la voz y alejarte", to: "alejarse" }] },
      { id: "capitana", body: "La capitana Ndiaye despierta de mal humor y con frío. Mira la pantalla, mira tus datos, y te mira a ti.\n\n—Si me despertaste por una falla del sensor, vas a limpiar los filtros un año.\n\nLa señal vuelve a sonar. Ella deja de sonreír.", choices: [{ label: "Proponer investigar juntas", to: "bajar" }, { label: "Proponer reportarlo a la Tierra", to: "tierra" }] },
      { id: "ignorar", body: "Apagas la alarma y vuelves a la cápsula. El sueño frío te envuelve.\n\nCuando despiertas, años después, la nave está detenida en órbita del planeta azul. Alguien cambió el rumbo. Y en el registro, la orden lleva tu firma.", choices: [], ending: "neutral" },
      { id: "bajar", body: "El módulo atraviesa nubes que brillan como vidrio. Abajo hay una ciudad intacta, vacía, con luces encendidas.\n\nEn la plaza central, una estatua de la nave colonia. Y frente a ella, una placa con dos mil nombres. El primero es el tuyo.", choices: [{ label: "Entrar al edificio principal", to: "final-bueno" }, { label: "Volver al módulo de inmediato", to: "final-malo" }] },
      { id: "alejarse", body: "Cambias el rumbo y el planeta azul se encoge en la pantalla hasta desaparecer. La señal se apaga.\n\nTres semanas después, la nave recibe un mensaje nuevo, esta vez desde la Tierra: «Gracias. Ya sabemos qué era. Hiciste bien».", choices: [], ending: "good" },
      { id: "tierra", body: "El mensaje tardará once años en llegar a la Tierra. La respuesta, otros once.\n\nMientras tanto, el planeta azul gira a su lado, paciente, como si supiera esperar mejor que ustedes.", choices: [], ending: "neutral" },
      { id: "final-bueno", body: "Dentro hay una biblioteca. Miles de libros con tu letra, escritos por versiones de ti que llegaron antes. El último está en blanco.\n\nTomas la pluma. Esta vez, la historia la escribes tú.", choices: [], ending: "good" },
      { id: "final-malo", body: "El módulo no arranca. Las luces de la ciudad se apagan una a una, hasta que solo queda la tuya.\n\nArriba, en la nave, la alarma suave vuelve a sonar para la siguiente ingeniera de guardia.", choices: [], ending: "bad" },
    ],
  }),
  S({
    id: cripta, kind: "bookgame", title: "La cripta del rey sin nombre", authorId: "a-iris",
    synopsis: "Un mapa, una antorcha y tres puertas. Explora la cripta, elige bien y sal con vida… o con la corona.",
    genres: ["fantasia", "terror"], tags: ["tudecides", "mazmorra", "aventura"],
    cover: { from: "#3a1c4a", to: "#c9850c", emoji: "crown", style: "serif" }, mature: false, status: "complete",
    reads: 1_120_000, likes: 99_000, fullPrice: 0, age: 180,
    chapters: [],
    nodes: [
      { id: "inicio", title: "La entrada", body: "La antorcha chisporrotea. Frente a ti hay tres puertas: una de hierro, una de hueso y una de madera podrida. Sobre ellas, una inscripción: «Solo una lleva al rey. Las otras, a sus invitados».", choices: [{ label: "Puerta de hierro", to: "hierro" }, { label: "Puerta de hueso", to: "hueso" }, { label: "Puerta de madera", to: "madera" }] },
      { id: "hierro", body: "Un pasillo largo, lleno de armaduras vacías. Al pasar, sus cascos giran para seguirte.", choices: [{ label: "Correr hasta el final", to: "trono" }, { label: "Saludar a las armaduras", to: "guardia" }] },
      { id: "hueso", body: "Una sala llena de mesas puestas para un banquete. Los invitados son esqueletos con coronas de papel. Hay un asiento libre.", choices: [{ label: "Sentarte a la mesa", to: "banquete" }, { label: "Robar una copa y seguir", to: "trono" }] },
      { id: "madera", body: "La puerta cede y caes por un tobogán de piedra hasta el exterior. Estás vivo, sucio y sin tesoro. Afuera ya es de día.", choices: [], ending: "neutral" },
      { id: "guardia", body: "Las armaduras se inclinan y forman un pasillo de honor. Una de ellas te entrega una espada antigua: «El rey esperaba a alguien con modales».", choices: [{ label: "Ir al trono", to: "corona" }] },
      { id: "banquete", body: "En cuanto te sientas, los esqueletos aplauden. Tu silla se vuelve de hueso. Tú también. Al menos la comida está buena para siempre.", choices: [], ending: "bad" },
      { id: "trono", body: "El trono está vacío. La corona descansa sobre el asiento, cubierta de polvo. Cuando la tocas, oyes una voz: «¿Quién te dio permiso?»", choices: [{ label: "Tomarla de todas formas", to: "final-maldito" }, { label: "Pedir disculpas y retirarte", to: "madera" }] },
      { id: "corona", body: "El rey sin nombre aparece, transparente y cansado. Te mira la espada y sonríe. «Por fin alguien que sabe saludar. Toma: la corona es tuya, y el reino de polvo también».", choices: [], ending: "good" },
      { id: "final-maldito", body: "La corona te queda perfecta. Demasiado perfecta. Ya no puedes quitártela, ni salir de la cripta. Pero, mira el lado bueno: ahora eres rey.", choices: [], ending: "bad" },
    ],
  }),
];

export const SEED_COMMENTS: Comment[] = [
  { id: "cm1", storyId: lluvia, chapterId: `${lluvia}-c1`, authorId: "a-tomas", text: "Ese final con la carta entre Neruda y Storni… me dolió el corazón", at: now - 20 * DAY, likes: 340 },
  { id: "cm2", storyId: lluvia, chapterId: `${lluvia}-c2`, authorId: "a-iris", text: "Teo es el mejor personaje que has escrito, Luna.", at: now - 9 * DAY, likes: 128 },
  { id: "cm3", storyId: reino, chapterId: `${reino}-c4`, authorId: "a-sam", text: "UN DRAGÓN QUE ESTORNUDA CHISPAS. Necesito un peluche ya.", at: now - 3 * DAY, likes: 902 },
  { id: "cm4", storyId: reino, chapterId: null, authorId: "a-luna", text: "La construcción del mundo es preciosa. ¡Sigue así!", at: now - 30 * DAY, likes: 77 },
  { id: "cm5", storyId: casa, chapterId: `${casa}-c3`, authorId: "a-nico", text: "Leí esto a las 3 am. Error. Gran error.", at: now - 1 * DAY, likes: 210 },
  { id: "cm6", storyId: nave, chapterId: null, authorId: "a-vale", text: "Llegué al final de la biblioteca en el tercer intento", at: now - 5 * DAY, likes: 66 },
];

export const ANNOUNCEMENTS: Announcement[] = [
  { id: "ad-premios", eyebrow: "Premios Lectia 2026", title: "¡Ya tenemos ganadores!", text: "Las historias más destacadas del año, elegidas por la comunidad.", cta: "Ver ganadores", from: "#d6457a", to: "#6c58e0", emoji: "trophy", storyId: reino },
  { id: "ad-bookgame", eyebrow: "Nuevo en Lectia", title: "Bookgames: tú decides", text: "Historias donde cada decisión cambia el final. Prueba «Última señal».", cta: "Jugar ahora", from: "#0b1d3a", to: "#9b6bff", emoji: "dices", storyId: nave },
  { id: "ad-escribe", eyebrow: "Tus historias", title: "Publica tu novela", text: "Sube capítulos, gana lectores y recibe Dracmas de tus fans.", cta: "Empezar a escribir", from: "#f2b544", to: "#f07b3f", emoji: "pen-line" },
];

/** Equivalencia de los paquetes de Dracmas (moneda de Lectia). */
export const DRACMA_PACKS: { id: string; dracmas: number; bonus: number; price: string; usd: number }[] = [
  { id: "p100", dracmas: 100, bonus: 0, price: "US$ 0,99", usd: 0.99 },
  { id: "p550", dracmas: 500, bonus: 50, price: "US$ 4,99", usd: 4.99 },
  { id: "p1200", dracmas: 1000, bonus: 200, price: "US$ 9,99", usd: 9.99 },
  { id: "p2600", dracmas: 2000, bonus: 600, price: "US$ 19,99", usd: 19.99 },
];

export type { GameNode };
