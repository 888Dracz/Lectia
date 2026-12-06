# Plan: Taller del escritor y motor de Bookgames

Plan de implementación para Lectia (React 19 + TypeScript + Vite + zustand, PWA, todo en español).
Se apoya en lo que ya existe en `src/platform/*` (tipos, catálogo, store) y `src/ui/platform/*`.

## 0. Investigación: qué ofrecen las mejores herramientas y qué tomamos

| Herramienta | Lo mejor que tiene | Qué adoptamos en Lectia |
|---|---|---|
| **Campfire** | Módulos: personajes con 100+ campos, red de relaciones visual, mapas con pines enlazados, línea de tiempo con personajes/lugares por evento, enciclopedia, magia, culturas, idiomas, religiones, objetos | Fichas de personaje con campos propios, **árbol de relaciones automático**, mapa con lugares enlazados, cronología con personajes/lugares, **Mundo** por categorías |
| **Novelcrafter (Codex)** | Detecta menciones de nombres y alias en el manuscrito; *progresiones*: cómo cambia un personaje/relación a lo largo de las escenas | **Panel de menciones** mientras se escribe, alias por ficha, **evolución** (progresiones) por capítulo |
| **Plottr** | Línea de tiempo tipo corcho, tramas/subtramas, tarjetas de escena con POV/objetivo/conflicto, 30+ plantillas de estructura | **Escaleta** con plantillas (3 actos, Viaje del héroe, Save the Cat, Kishōtenketsu), tarjetas por capítulo con POV/objetivo/conflicto/estado |
| **Scrivener** | Corcho, estado de cada documento (borrador/revisión), metas de palabras | Estado del capítulo, meta de palabras, notas por capítulo |
| **articy:draft** | Variables globales (bool/int/string), *condiciones* en entradas e *instrucciones* en salidas, simulación para probar | Estadísticas propias, **condiciones** en opciones, **efectos** en secciones y opciones, **modo prueba** |
| **ChoiceScript** | Pantalla de estadísticas, estadísticas ocultas, *fairmath*, pares opuestos (Valor ↔ Prudencia) | Estadísticas visibles/ocultas, función `justo()` (fairmath), **pares opuestos** como formato de estadística |
| **Twine** | Mapa de pasajes que se actualiza solo y marca enlaces rotos | **Mapa de ruta** con estados de color (rota, abierta, huérfana, final) |
| **ink (inkle)** | Opciones de una sola vez vs. "pegajosas" (se pueden repetir) | Opción "solo una vez" |
| **Gamebooks clásicos** (Lobo Solitario, las capturas del usuario) | Ficha de personaje, puntos por asignar, inventario por pestañas, tiradas de dados, tarjetas de "Has ganado…" | Ficha, reparto inicial de puntos, inventario, **tiradas con dados animados**, tarjetas de efectos |

Fuentes: campfirewriting.com, selfpublishing.com/campfire-writing-review, novelcrafter.com/features/codex,
novelcrafter.com/help/docs/codex/progressions-codex-details, plottr.com/features, docs.plottr.com/article/54-timeline-overview,
articy.com/help/adx/Flow_Conditions_Instructions.html, choicescriptdev.fandom.com/wiki/Stat_chart,
choiceofgames.com/make-your-own-games/customizing-the-choicescript-stats-screen, twinery.org/reference, inklestudios.com/ink/web-tutorial.

### Ideas extra (además de lo pedido)
- **Menciones automáticas**: al escribir, la app reconoce nombres y alias de personajes, lugares y entradas del mundo y muestra su ficha al lado.
- **Evolución del personaje**: en la ficha, una lista "en el capítulo X cambió a…".
- **Calculadora de viajes**: elige dos lugares del mapa y te da la ruta más corta, los km y los días según el medio de transporte. Evita incoherencias del tipo "llegó en una tarde a una ciudad a 800 km".
- **Coherencia del bookgame**: el validador detecta estadísticas o habilidades inexistentes en fórmulas, opciones que nunca se pueden elegir (condición imposible con los valores iniciales), secciones huérfanas y bucles sin salida.
- **Modo prueba** (simulador): el autor juega su capítulo con un panel para cambiar estadísticas en vivo y ver qué opciones se abren.
- **Plantillas de reglas** para empezar rápido: "Aventura" (Vida, Fuerza, Agilidad, Dinero…), "Misterio" (Cordura, Pistas, Sospecha), "Romance" (Afinidad con cada personaje), "Vacía".
- **Pares opuestos** (ChoiceScript): Valiente ↔ Prudente en un solo valor 0–100.
- **Variables de texto en el relato**: `{fuerza}` o `{nombre}` dentro del texto muestran el valor actual.

## 1. Modelo de datos

Todo vive dentro de la historia (`Story` en `src/platform/types.ts`). Se agregan dos campos opcionales:

```ts
interface Story {
  // …lo existente…
  bible?: StoryBible;   // Taller: personajes, mundo, mapa, cronología, trama (novelas y bookgames)
  game?: GameDesign;    // Solo bookgames: reglas y capítulos con secciones
}
```

### 1.1 `src/platform/bible.ts` (tipos + utilidades puras)

```ts
export type CharRole = "protagonista" | "antagonista" | "secundario" | "mentor" | "aliado" | "extra";
export interface CharacterSheet {
  id: string; name: string; aliases: string[];          // alias para detectar menciones
  role: CharRole; avatar: string /* emoji */; color: string;
  age: string; appearance: string; personality: string;
  goal: string; flaw: string; arc: string; backstory: string; notes: string;
  faction: string;                                      // agrupa en el árbol
  fields: { k: string; v: string }[];                   // campos propios ilimitados
  evolution: { chapterId: string; text: string }[];     // progresiones
  gx?: number; gy?: number;                             // posición fijada en el grafo (si el autor la arrastró)
}
export type RelationType = "familia" | "pareja" | "amistad" | "rivalidad" | "enemistad" | "mentor" | "alianza" | "trabajo" | "otro";
export interface Relation { id: string; from: string; to: string; type: RelationType; label: string /* "padre de", "le debe la vida" */; }

export type PlaceKind = "ciudad" | "pueblo" | "castillo" | "bosque" | "montaña" | "río" | "mar" | "desierto" | "ruina" | "templo" | "cueva" | "otro";
export interface Place { id: string; name: string; aliases: string[]; kind: PlaceKind; x: number; y: number /* 0..1000 x 0..700 */; region: string; description: string; climate: string; notes: string; }
export type TravelMode = "pie" | "caballo" | "carro" | "barco" | "vuelo" | "magia";
export interface MapPath { id: string; from: string; to: string; km: number | null /* null = calcular por la escala */; mode: TravelMode; notes: string; }

export type WorldCategory = "facciones" | "magia" | "religion" | "cultura" | "historia" | "criaturas" | "objetos" | "idiomas" | "reglas" | "glosario";
export interface WorldEntry { id: string; category: WorldCategory; title: string; aliases: string[]; emoji: string; body: string; tags: string[]; links: string[] /* ids de personajes/lugares/entradas */; }

export interface TimelineEvent { id: string; when: string /* texto libre: "Año 312, invierno" */; order: number; title: string; description: string; characters: string[]; placeId: string | null; chapterId: string | null; }

export type StructureId = "tres-actos" | "viaje-heroe" | "save-the-cat" | "kishotenketsu" | "libre";
export interface Beat { id: string; title: string; hint: string; notes: string; chapterIds: string[]; done: boolean; }
export interface IdeaNote { id: string; text: string; color: string; pinned: boolean; at: number; }
export type ChapterStatus = "idea" | "borrador" | "revision" | "listo";
export interface ChapterMeta { status: ChapterStatus; pov: string | null; goal: string; conflict: string; wordGoal: number; notes: string; }

export interface StoryBible {
  characters: CharacterSheet[]; relations: Relation[];
  places: Place[]; paths: MapPath[]; mapImage: string | null /* dataURL, máx ~1,5 MB */; kmPer100: number /* escala: km por 100 unidades del mapa */;
  world: WorldEntry[]; timeline: TimelineEvent[];
  structure: StructureId; beats: Beat[]; notes: IdeaNote[];
  chapterMeta: Record<string, ChapterMeta>;
}
```

Utilidades (puras, con pruebas):
- `emptyBible(): StoryBible` (kmPer100 = 50, structure "libre").
- `STRUCTURES: Record<StructureId, {name, beats: {title, hint}[]}>`. Contenido:
  - Tres actos: Planteamiento, Detonante, Primer punto de giro, Confrontación, Punto medio, Crisis, Clímax, Resolución.
  - Viaje del héroe (12): Mundo ordinario, Llamada a la aventura, Rechazo, Mentor, Cruce del umbral, Pruebas aliados y enemigos, Acercamiento, Odisea, Recompensa, Camino de regreso, Resurrección, Regreso con el elixir.
  - Save the Cat (15): Imagen de apertura, Tema expuesto, Planteamiento, Catalizador, Debate, Paso al acto dos, Trama B, Juegos y diversión, Punto medio, Los malos se acercan, Todo está perdido, Noche oscura del alma, Paso al acto tres, Final, Imagen de cierre.
  - Kishōtenketsu: Ki (introducción), Shō (desarrollo), Ten (giro), Ketsu (conclusión).
  - Cada beat con un `hint` de una línea en español.
- `WORLD_CATEGORIES: {id, label, emoji, prompts: string[]}[]` con 3–5 preguntas guía por categoría (p. ej. Magia: "¿De dónde sale el poder?", "¿Qué cuesta usarla?", "¿Quién no puede usarla?", "¿Qué está prohibido?").
- `RELATION_STYLES: Record<RelationType, {label, color, dashed}>`.
- `relationGraphLayout(chars, relations, w, h)`: posiciones con simulación de fuerzas **determinista** (posición inicial en círculo, ~300 iteraciones: repulsión entre nodos, resorte en aristas, gravedad al centro; respeta `gx/gy` fijados). Devuelve `Record<id,{x,y}>`.
- `pathKm(bible, path)`: `km` si existe; si no, distancia euclídea × `kmPer100/100`.
- `shortestRoute(bible, fromId, toId)`: Dijkstra por km, devuelve `{placeIds, paths, km, days}`; `days` = suma por tramo de `km / KM_PER_DAY[mode]` (pie 30, caballo 60, carro 40, barco 120, vuelo 500, magia 0).
- `findMentions(text, bible)`: busca nombres y alias (sin distinguir mayúsculas ni tildes, palabra completa) de personajes, lugares y entradas del mundo; devuelve `{kind, id, name, count}[]` ordenado por cantidad.

### 1.2 `src/platform/formula.ts` (lenguaje de fórmulas, sin `eval`)

Sintaxis (pensada para escritores hispanohablantes):
- Números `3`, `2.5`; textos `"espada"`; `verdadero`/`falso` (= 1/0).
- Variables: el id de una estadística (`fuerza`, `vida_max`).
- Operadores: `+ - * / % ^`, comparación `< <= > >= == !=` (también `=` como `==`), lógicos `y`/`&&`, `o`/`||`, `no`/`!`, paréntesis.
- Funciones: `min(a,b,…)`, `max(…)`, `abs(x)`, `redondear(x)`, `piso(x)`, `techo(x)`, `azar(a,b)` (entero incluido), `dado(caras)` y `dado(n,caras)` (p. ej. `dado(2,6)`), `si(cond, a, b)`, `tiene(habilidad)` (1/0), `objeto(id)` (cantidad), `visitado(seccion)` (1/0), `justo(actual, cambio)` = fairmath (si cambio>0: `actual + (100-actual)*cambio/100`; si <0: `actual + actual*cambio/100`; redondeado).
  Los argumentos de `tiene/objeto/visitado` aceptan identificador suelto o texto.
- Precedencia: `o` < `y` < `no` < comparación < `+ -` < `* / %` < unario `-` < `^` < primario.

API:
```ts
export type Ast = …;
export class FormulaError extends Error {}           // mensajes en español: "Falta cerrar un paréntesis", "Función desconocida: foo"
export function parseFormula(src: string): Ast;      // lanza FormulaError
export function checkFormula(src: string): { ok: true; refs: Refs } | { ok: false; error: string };
export interface Refs { vars: string[]; skills: string[]; items: string[]; nodes: string[] }
export interface EvalCtx { get(name: string): number | undefined; has(skill: string): boolean; count(item: string): number; visited(node: string): boolean; rng(): number }
export function evaluate(ast: Ast, ctx: EvalCtx): number;   // variable desconocida → FormulaError
export function evalFormula(src: string, ctx: EvalCtx): number; // con caché de parseo
```
División por cero = 0. Resultado siempre `number` (booleanos 1/0).

### 1.3 `src/platform/gamebook.ts` (diseño, motor, validación, layout)

```ts
export interface StatDef {
  id: string;            // nombre de variable (slug ascii: minúsculas, números, _), único, no reservado
  name: string; icon: string /* emoji */; description: string /* su función en la historia */;
  kind: "numero" | "bandera" | "par";   // par = opuesto 0..100 (ej. Valiente ↔ Prudente)
  pairLabel?: string;                   // nombre del lado opuesto si kind="par"
  initial: string;                      // fórmula (puede usar estadísticas anteriores)
  min: string; max: string;             // fórmulas, "" = sin límite (par: 0..100 fijo)
  derived: string;                      // "" o fórmula: valor calculado siempre (ej. "1 + fuerza / 2"); no se modifica con efectos
  visible: boolean; assignable: boolean; group: string /* "Atributos", "Recursos"… */;
}
export interface Modifier { stat: string; value: string /* fórmula */ }
export interface SkillDef { id: string; name: string; icon: string; description: string; visible: boolean; modifiers: Modifier[] }
export type ItemCategory = "arma" | "defensa" | "pocima" | "llave" | "tesoro" | "otro";
export interface ItemDef { id: string; name: string; icon: string; category: ItemCategory; description: string; modifiers: Modifier[]; consumable: boolean; useEffects: Effect[]; visible: boolean }
export type Effect =
  | { kind: "stat"; stat: string; op: "sumar" | "fijar" | "justo"; value: string }
  | { kind: "skill"; id: string; remove: boolean }
  | { kind: "item"; id: string; qty: number }          // qty negativa = quitar
  | { kind: "nota"; text: string };                    // tarjeta narrativa
export interface Choice {
  id: string; label: string; to: string;               // id de sección del mismo capítulo
  condition: string; whenLocked: "ocultar" | "bloquear";
  effects: Effect[]; once: boolean;                    // once: desaparece tras elegirla una vez
  check: null | { formula: string /* "dado(1,20) + agilidad >= 12" */; failTo: string; label: string };
}
export type NodeType = "normal" | "final" | "salida";  // salida = continúa en el siguiente capítulo
export interface GNode { id: string; title: string; body: string; effects: Effect[]; choices: Choice[]; type: NodeType; ending: "bueno" | "malo" | "neutral" | null }
export interface GChapter { id: string; title: string; intro: string; start: string; nodes: GNode[]; published: boolean; publishedAt: number | null }
export interface GameDesign { stats: StatDef[]; skills: SkillDef[]; items: ItemDef[]; chapters: GChapter[]; startPoints: number }
```

- `slugId(name, taken)`: genera el id de variable (sin tildes, minúsculas, `_`, único, no choca con funciones ni `y/o/no/verdadero/falso`).
- `GAME_TEMPLATES`: "vacia", "aventura" (Vida 20 max `vida_max`, Vida máx derivada `10 + resistencia*2`, Fuerza, Agilidad, Resistencia, Inteligencia, Percepción, Carisma asignables con `startPoints: 6`, Dinero, Ataque derivado `1 + fuerza / 2`, Defensa derivada; objeto Espada vieja (+1 ataque), Pócima (consumible: vida +10); habilidad oculta de ejemplo), "misterio" (Cordura 0..100, Pistas, Sospecha oculta), "romance" (pares opuestos y Afinidad).
- `designOf(story)`: si `story.game` existe lo devuelve; si no y hay `story.nodes` (bookgames de ejemplo antiguos), lo convierte a un único capítulo publicado (`choices` → `Choice` con condición vacía; `ending` good/bad/neutral → final bueno/malo/neutral).

**Motor (puro, con `rng` inyectable para pruebas):**
```ts
export interface PlayState { chapterId: string; nodeId: string; vars: Record<string, number>; skills: string[]; items: Record<string, number>;
  visited: string[]; usedChoices: string[]; endings: string[]; allocated: boolean; pointsLeft: number; log: Card[] }
export interface Card { tone: "ganar" | "perder" | "info" | "habilidad" | "objeto"; text: string; icon?: string }
export function newGame(d: GameDesign, rng): PlayState;            // inicializa estadísticas en orden; primer capítulo publicado
export function statValue(d, s: PlayState, id): number;            // derivada o base + modificadores de habilidades y objetos (cantidad>0), con min/max
export function ctxFor(d, s, rng): EvalCtx;
export function enterNode(d, s, chapterId, nodeId, rng): { state; cards: Card[] }   // marca visitada, aplica efectos de la sección
export function choiceStates(d, s, rng): { choice: Choice; available: boolean; visible: boolean }[]
export function choose(d, s, choiceId, rng): { state; cards; roll: null | { formula; total; success } }
export function useItem(d, s, itemId, rng): { state; cards }
export function allocate(d, s, statId, delta): PlayState            // reparto inicial; respeta pointsLeft y min/max
export function nextChapter(d, s): string | null                    // tras una sección "salida"
export function interpolate(text, d, s): string                     // reemplaza {id_estadistica} por su valor; desconocidas quedan igual
```
Reglas: efectos `sumar/fijar/justo` respetan min/max (si se recorta, tarjeta "Tu vida ya está al máximo"). No se pueden aplicar efectos a estadísticas derivadas. Las habilidades/objetos con `visible=false` no generan tarjeta. Tarjetas: "Has ganado 50 Dinero", "Has perdido 3 Vida", "Has aprendido «Sigilo»", "Has obtenido Espada vieja", "Has usado Pócima".

**Validación de capítulo** `validateChapter(d, chapterId): Issue[]` con `Issue = { level: "error" | "aviso"; nodeId: string | null; text: string }`:
- error: no hay sección inicial / `start` no existe.
- error: sección `normal` sin opciones ("Ruta abierta: no tiene salida").
- error: opción sin texto, destino vacío o inexistente; tirada sin destino de fallo válido.
- error: fórmula inválida (condición, efecto, tirada, modificador) o que use estadística/habilidad/objeto inexistente; efecto sobre estadística derivada.
- error: sección inalcanzable desde el inicio ("Sección huérfana").
- error: sección desde la que no se puede llegar a ningún final ni salida ("Bucle sin salida").
- error: el capítulo no tiene ningún final ni salida alcanzable.
- aviso: sección sin texto; opción cuya condición es falsa con los valores iniciales y sin otra opción disponible; final y salida mezclados está permitido.
- `canPublish(d, chapterId)` = no hay errores. Además los capítulos se publican en orden (no se puede publicar el 3 si el 2 no está publicado).

`validateRules(d): Issue[]`: ids duplicados, fórmulas de estadísticas inválidas, dependencias circulares entre derivadas.

**Layout del mapa de ruta** `routeLayout(chapter): { pos: Record<nodeId,{x,y,col,row}>; edges: {from,to,kind: "opcion"|"fallo",back: boolean}[] }`: capas por BFS desde el inicio (fila = profundidad, columnas centradas), secciones inalcanzables en una fila final "Sueltas". `back=true` si el destino está en una fila menor o igual (se dibuja punteada).

Estado de cada sección para colorear: `nodeStatus(d, chapterId, nodeId): "ok" | "abierta" | "rota" | "huerfana" | "final" | "salida" | "inicio"`.

## 2. Store (`src/platform/store.ts`)

Añadir:
- `patchStory(id, fn: (s: Story) => Story)` genérico sobre `myStories` (actualiza `updatedAt`).
- `updateBible(id, fn: (b: StoryBible) => StoryBible)` (crea `emptyBible()` si falta).
- `updateGame(id, fn: (g: GameDesign) => GameDesign)`.
- `createStory` acepta `kind` y `template` (para bookgames: `game = GAME_TEMPLATES[template]()` con un capítulo 1 con sección inicial vacía).
- `publishGameChapter(storyId, chapterId)`: solo si `canPublish`; marca `published`, `publishedAt`, y `draft=false` en la historia.
- Progreso del jugador: `StoryProgress.game?: PlayState`. Reemplazar `startBookgame/chooseNode` por funciones que usan el motor (`startGame`, `playChoice`, `playUseItem`, `playAllocate`, `continueChapter`), y mantener `path`, `endings`, `ms`, `words` para las estadísticas de lector existentes.
- `storyFraction` y `readerStats` para bookgames usan `designOf(story)` (finales = secciones `final` de capítulos publicados).

## 3. Rutas (`src/lib/router.ts`)

- `{ name: "writeStory"; id; tab?: WorkshopTab }` → `#/escribir/<id>` y `#/escribir/<id>/<tab>`, con
  `WorkshopTab = "capitulos" | "reglas" | "personajes" | "mundo" | "mapa" | "cronologia" | "trama"`.
- `{ name: "writeChapter"; id; chapterId }` (ya existe: `#/escribir/<id>/cap/<chId>`) — editor de capítulo de novela.
- `{ name: "writeRoute"; id; chapterId }` → `#/escribir/<id>/ruta/<chId>` — mapa de ruta del capítulo de bookgame.
- `{ name: "writeNode"; id; chapterId; nodeId }` → `#/escribir/<id>/ruta/<chId>/<nodeId>` — editor de sección.
- `{ name: "playtest"; id; chapterId }` → `#/escribir/<id>/probar/<chId>` — modo prueba.
- Las tres últimas son pantalla completa (sin barra inferior). Añadir pruebas de ida y vuelta en `src/__tests__/platform.test.ts`.

## 4. Interfaz

Estética Lectia (tema oscuro/claro, `var(--accent)`, tarjetas `var(--surface)`, bordes `var(--line)`, radios `--r-m`). Nada de copiar el aspecto del gamebook de las capturas: ficha e inventario en hojas (`Sheet`) con el estilo de Lectia. Todo táctil y cómodo en un teléfono de 390 px.

### 4.1 Taller (`src/ui/platform/workshop/WorkshopScreen.tsx`, ruta `writeStory`)
Cabecera fija con volver, portada mini, título, estado (Borrador/Publicada) y botón "Datos" (abre el `StoryForm` existente). Debajo, pestañas en carrusel (estilo `.lib-tabs`):
- Novela: **Capítulos · Trama · Personajes · Mundo · Mapa · Cronología**
- Bookgame: **Capítulos · Reglas · Personajes · Mundo · Mapa · Cronología · Trama**
Mover allí el contenido actual de `WriteStoryScreen` (lista de capítulos, publicar, precio, eliminar) como pestaña Capítulos de novela. Añadir a cada capítulo el chip de estado (Idea/Borrador/Revisión/Listo) y POV.

### 4.2 Personajes (`CharactersTab.tsx`)
- Vista conmutables: **Fichas** (cuadrícula de tarjetas con avatar emoji sobre su color, nombre, rol) y **Árbol** (grafo SVG).
- Ficha (Sheet a pantalla casi completa) con secciones plegables: Básico (nombre, alias separados por coma, rol, facción, edad, avatar, color), Apariencia, Personalidad, Objetivo / Miedo o defecto, Arco, Historia previa, Campos propios (añadir/quitar pares), **Relaciones** (lista + "Añadir relación": otro personaje, tipo, etiqueta), **Evolución** (capítulo + texto), **Apariciones** (capítulos donde se menciona, usando `findMentions`). Eliminar personaje (borra sus relaciones).
- Árbol: `relationGraphLayout`, aristas coloreadas por tipo con etiqueta, leyenda de colores, nodos arrastrables (guardan `gx/gy`), tocar un nodo abre su ficha; filtro por tipo de relación; botón "Reordenar" (borra gx/gy).

### 4.3 Mapa (`MapTab.tsx`)
- Lienzo SVG 1000×700 dentro de un contenedor con desplazamiento y zoom (botones + / −). Fondo: imagen subida por el autor (input file → dataURL, se reduce a ≤ 1600 px de ancho con canvas, JPEG 0,8) o una textura de pergamino generada con CSS.
- Modos (barra segmentada): **Mover**, **Añadir lugar** (tocar el mapa crea un lugar y abre su ficha), **Conectar** (tocar A y luego B crea un camino y abre su edición: km o automático, medio de transporte).
- Lugares: círculo con emoji según tipo y nombre; caminos: línea con km y emoji del medio a mitad.
- Panel **Calcular viaje**: dos selectores → ruta resaltada en el mapa, km totales y "≈ N días a caballo".
- Escala editable ("100 unidades = X km"). Lista de lugares debajo del mapa (accesible sin lienzo).

### 4.4 Mundo (`WorldTab.tsx`)
Categorías en chips con conteo (`WORLD_CATEGORIES`), búsqueda, tarjetas de entradas. Editor en Sheet: emoji, título, alias, categoría, cuerpo (textarea), etiquetas, **enlaces** a personajes/lugares/otras entradas (selector múltiple) y, si el cuerpo está vacío, las preguntas guía de la categoría como ayuda.

### 4.5 Cronología (`TimelineTab.tsx`)
Línea vertical ordenada por `order` (botones subir/bajar), cada evento con "cuándo", título, descripción, chips de personajes, lugar y capítulo. Filtro por personaje. Editor en Sheet.

### 4.6 Trama (`PlotTab.tsx`)
- **Escaleta**: selector de estructura (al cambiarla, si ya hay beats con notas, confirmar). Tarjetas de beats con pista, notas, capítulos asignados (chips) y casilla "hecho"; barra de progreso.
- **Tablero de ideas**: notas tipo post-it de colores, fijar arriba, editar y borrar.

### 4.7 Editor de capítulo de novela (mejorar `ChapterEditor` en `WriteScreens.tsx`)
Añadir botón "Ficha del capítulo" (Sheet: estado, POV, objetivo, conflicto, meta de palabras, notas) y botón "Referencias" que abre un panel con las **menciones** detectadas en vivo; tocar una muestra su resumen (personaje: rol, objetivo, apariencia; lugar: tipo y descripción; mundo: primeras líneas). Barra de meta de palabras en la cabecera.

### 4.8 Reglas del bookgame (`RulesTab.tsx`)
Tres secciones (segmentado): **Estadísticas · Habilidades · Objetos**, más "Puntos para repartir al empezar".
- Estadística (Sheet): icono, nombre (genera id visible "Se usa en fórmulas como `fuerza`"), función en la historia, tipo, grupo, inicial, mín, máx, derivada, visible, asignable. Cada campo de fórmula usa `<FormulaInput>`.
- `<FormulaInput>` (`FormulaInput.tsx`, compartido): input monoespaciado + debajo estado en vivo: ✓ "= 12 con los valores iniciales" o ✗ mensaje de error / "No existe la estadística «fuersa»". Botón "?" que abre la chuleta de fórmulas (funciones y ejemplos). Fila de chips con las estadísticas para insertarlas tocando.
- Habilidad / Objeto (Sheet): icono, nombre, descripción, visible para el lector, modificadores (estadística + fórmula), y en objetos: categoría, consumible y efectos al usar.
- Vista previa "Así verá el lector su ficha" con los valores iniciales.
- Mostrar `validateRules` arriba si hay problemas.

### 4.9 Capítulos del bookgame (pestaña Capítulos del taller)
Lista de capítulos con estado: "Publicado", "Listo para publicar" o "N problemas". Botones: abrir mapa de ruta, publicar (deshabilitado con motivo si hay errores o si el anterior no está publicado), nuevo capítulo (crea sección inicial). Renombrar y reordenar.

### 4.10 Mapa de ruta (`RouteScreen.tsx`, ruta `writeRoute`)
- Lienzo SVG con `routeLayout`: cada sección es una tarjeta redondeada (título o primeras palabras, icono de tipo), color por `nodeStatus` (inicio = acento, ok = superficie, abierta = ámbar, rota/huérfana = rojo, final bueno/malo/neutral = verde/rojo/gris, salida = violeta). Aristas curvas con flecha; fallos de tirada en rojo punteado; vueltas atrás punteadas. Desplazable en ambos ejes, zoom con botones.
- Leyenda de colores. Panel inferior plegable **"Revisión"** con la lista de `validateChapter` (tocar un problema abre la sección).
- Botones: "+ Sección", "Probar", "Publicar capítulo" (deshabilitado si hay errores: "Cierra todas las rutas para publicar").
- Vista alternativa **Lista** (por si el grafo es grande).

### 4.11 Editor de sección (`NodeEditor.tsx`, ruta `writeNode`)
- Título, tipo (Normal / Final + bueno-malo-neutral / Salida al siguiente capítulo), cuerpo (textarea grande, letra de lectura).
- **Barra de herramientas mientras se escribe**: "+ Habilidad", "+ Objeto", "± Estadística", "Insertar valor {…}", "Nota".
  - "+ Habilidad": hoja con buscador de habilidades existentes **y "Crear nueva aquí"** (nombre, icono, descripción, interruptor *Visible para el lector*, modificadores) que la añade al catálogo de reglas y como efecto de la sección en un paso.
  - Igual para objetos (crear nuevo inline) y estadísticas (elegir estadística, operación, fórmula).
- Lista de **efectos al entrar** (tarjetas con icono, editar/quitar, reordenar).
- **Opciones**: tarjetas con texto, destino (selector de secciones del capítulo + "＋ Nueva sección" que la crea con ese título y la enlaza), condición (FormulaInput, opcional) y si no se cumple ocultar/bloquear, efectos al elegir (p. ej. pagar 10 de dinero), "solo una vez", y **tirada** opcional (fórmula + destino si falla + texto, p. ej. "Prueba de Agilidad").
- Navegación: "← sección anterior / siguiente sección →" por las que enlazan aquí y las que salen; volver al mapa de ruta. Autoguardado.

### 4.12 Jugador de bookgame (reescribir `BookgamePlayer.tsx`)
- Si hay estadísticas asignables y `startPoints>0`: pantalla de **creación de personaje** (reparto de puntos con − / +, estilo Lectia).
- Texto de la sección con `interpolate`, luego **tarjetas de efectos** (borde izquierdo de color según tono, animación de entrada), luego opciones: disponibles como botones; bloqueadas con candado y la condición en lenguaje simple ("Necesitas Fuerza 5"); ocultas no se muestran.
- Tiradas: modal con **dados animados** (rotación ~1 s), total y "¡Éxito!" / "Fallo".
- Barra superior: volver, título y capítulo, botón **Ficha** (Sheet: estadísticas visibles agrupadas con barras para las que tienen máximo, pares opuestos como barra doble, habilidades visibles, inventario por categoría con "Usar" en consumibles), reiniciar.
- Final: tarjeta de final, finales descubiertos x/y, "Jugar otra vez", "Comentar". Salida: "Continuar al capítulo N" o "Continuará…" si no está publicado.
- Persistir `PlayState` en el progreso; mantener medición de tiempo/palabras para estadísticas del lector.

### 4.13 Modo prueba (`playtest`)
Igual que el jugador pero sobre el capítulo elegido (aunque no esté publicado), sin guardar progreso, con un panel lateral/inferior **"Panel del autor"** para cambiar valores de estadísticas, dar/quitar habilidades y objetos en vivo, y un botón "Editar esta sección".

### 4.14 Crear bookgame
En `WriteScreen`, la tarjeta "Nuevo bookgame" deja de estar "Próximamente": abre el `StoryForm` con `kind: "bookgame"` y un paso extra "Plantilla de reglas" (Aventura / Misterio / Romance / Vacía, con descripción de qué incluye).

## 5. Estilos
- `src/styles/workshop.css`: taller, personajes, grafo, mapa, mundo, cronología, trama, editor de novela.
- `src/styles/bookgame.css`: reglas, FormulaInput, mapa de ruta, editor de sección, jugador, dados, modo prueba.
Ambos importados en `src/main.tsx`. Usar variables de `tokens.css`; probar en tema claro y oscuro.

## 6. Pruebas (vitest, `src/__tests__/`)
- `formula.test.ts`: precedencia, funciones, `dado` con rng fijo, `justo`, errores en español, refs.
- `gamebook.test.ts`: newGame con fórmulas dependientes, derivadas + modificadores, min/max y tarjeta de máximo, condiciones/ocultar/bloquear, `once`, tirada éxito/fallo con rng fijo, `useItem`, `allocate`, `interpolate`, validación (abierta, rota, huérfana, bucle, sin final, fórmula con estadística inexistente, efecto sobre derivada), orden de publicación, `designOf` de los bookgames de ejemplo pasa la validación, `routeLayout`.
- `bible.test.ts`: `shortestRoute` y días, `pathKm` por escala, `findMentions` con alias y tildes, layout determinista y dentro de los límites.
- Rutas nuevas en `platform.test.ts`.

## 7. Criterios de aceptación
- `npx tsc -b --noEmit`, `npx vitest run` y `npm run build` sin errores.
- Un escritor puede: crear bookgame con plantilla → definir estadísticas con fórmulas → escribir secciones, dar habilidades/objetos desde el editor (creándolos ahí mismo, visibles u ocultos) → ver el mapa de ruta → el botón publicar está bloqueado hasta cerrar todas las rutas → publicar → jugarlo desde Inicio con ficha, inventario y tiradas.
- Un escritor de novela puede: crear fichas, ver el árbol de relaciones, ubicar lugares en el mapa y calcular viajes, ordenar el mundo, la cronología y la escaleta, y ver menciones mientras escribe.
- Los bookgames de ejemplo ("Última señal", "La cripta del rey sin nombre") siguen jugándose.
