// Biblia de la historia: personajes, relaciones, mapa, mundo, cronología y
// trama. Tipos y utilidades puras (sin React ni almacenamiento).

export type CharRole = "protagonista" | "antagonista" | "secundario" | "mentor" | "aliado" | "extra";
export interface CharacterSheet {
  id: string;
  name: string;
  aliases: string[];
  role: CharRole;
  avatar: string;
  color: string;
  age: string;
  appearance: string;
  personality: string;
  goal: string;
  flaw: string;
  arc: string;
  backstory: string;
  notes: string;
  faction: string;
  fields: { k: string; v: string }[];
  evolution: { chapterId: string; text: string }[];
  gx?: number;
  gy?: number;
}
export type RelationType = "familia" | "pareja" | "amistad" | "rivalidad" | "enemistad" | "mentor" | "alianza" | "trabajo" | "otro";
export interface Relation {
  id: string;
  from: string;
  to: string;
  type: RelationType;
  label: string;
}

export type PlaceKind = "ciudad" | "pueblo" | "castillo" | "bosque" | "montaña" | "río" | "mar" | "desierto" | "ruina" | "templo" | "cueva" | "otro";
export interface Place {
  id: string;
  name: string;
  aliases: string[];
  kind: PlaceKind;
  /** Posición en el lienzo: x 0..1000, y 0..700. */
  x: number;
  y: number;
  region: string;
  description: string;
  climate: string;
  notes: string;
}
export type TravelMode = "pie" | "caballo" | "carro" | "barco" | "vuelo" | "magia";
export interface MapPath {
  id: string;
  from: string;
  to: string;
  /** null = calcular por la escala del mapa. */
  km: number | null;
  mode: TravelMode;
  notes: string;
}

export type WorldCategory = "facciones" | "magia" | "religion" | "cultura" | "historia" | "criaturas" | "objetos" | "idiomas" | "reglas" | "glosario";
export interface WorldEntry {
  id: string;
  category: WorldCategory;
  title: string;
  aliases: string[];
  emoji: string;
  body: string;
  tags: string[];
  links: string[];
}

export interface TimelineEvent {
  id: string;
  when: string;
  order: number;
  title: string;
  description: string;
  characters: string[];
  placeId: string | null;
  chapterId: string | null;
}

export type StructureId = "tres-actos" | "viaje-heroe" | "save-the-cat" | "kishotenketsu" | "libre";
export interface Beat {
  id: string;
  title: string;
  hint: string;
  notes: string;
  chapterIds: string[];
  done: boolean;
}
export interface IdeaNote {
  id: string;
  text: string;
  color: string;
  pinned: boolean;
  at: number;
}
export type ChapterStatus = "idea" | "borrador" | "revision" | "listo";
export interface ChapterMeta {
  status: ChapterStatus;
  pov: string | null;
  goal: string;
  conflict: string;
  wordGoal: number;
  notes: string;
}

export interface StoryBible {
  characters: CharacterSheet[];
  relations: Relation[];
  places: Place[];
  paths: MapPath[];
  /** dataURL de la imagen de fondo del mapa (máx. ~1,5 MB). */
  mapImage: string | null;
  /** Escala: km por cada 100 unidades del mapa. */
  kmPer100: number;
  world: WorldEntry[];
  timeline: TimelineEvent[];
  structure: StructureId;
  beats: Beat[];
  notes: IdeaNote[];
  chapterMeta: Record<string, ChapterMeta>;
}

export function emptyBible(): StoryBible {
  return {
    characters: [],
    relations: [],
    places: [],
    paths: [],
    mapImage: null,
    kmPer100: 50,
    world: [],
    timeline: [],
    structure: "libre",
    beats: [],
    notes: [],
    chapterMeta: {},
  };
}

export function emptyChapterMeta(): ChapterMeta {
  return { status: "borrador", pov: null, goal: "", conflict: "", wordGoal: 0, notes: "" };
}

export const CHAPTER_STATUS_LABEL: Record<ChapterStatus, string> = {
  idea: "Idea",
  borrador: "Borrador",
  revision: "Revisión",
  listo: "Listo",
};

export const ROLE_LABEL: Record<CharRole, string> = {
  protagonista: "Protagonista",
  antagonista: "Antagonista",
  secundario: "Secundario",
  mentor: "Mentor",
  aliado: "Aliado",
  extra: "Extra",
};

export function emptyCharacter(id: string, name = ""): CharacterSheet {
  return {
    id, name, aliases: [], role: "secundario", avatar: "smile", color: "#6c58e0", age: "", appearance: "", personality: "",
    goal: "", flaw: "", arc: "", backstory: "", notes: "", faction: "", fields: [], evolution: [],
  };
}

// --- Estructuras de trama ------------------------------------------------------

export const STRUCTURES: Record<StructureId, { name: string; beats: { title: string; hint: string }[] }> = {
  libre: { name: "Libre", beats: [] },
  "tres-actos": {
    name: "Tres actos",
    beats: [
      { title: "Planteamiento", hint: "Presenta al protagonista, su mundo cotidiano y lo que le falta." },
      { title: "Detonante", hint: "Un hecho rompe la rutina y plantea la pregunta central de la historia." },
      { title: "Primer punto de giro", hint: "El protagonista se compromete y entra de lleno en el conflicto." },
      { title: "Confrontación", hint: "Obstáculos crecientes: cada intento sale más caro que el anterior." },
      { title: "Punto medio", hint: "Una revelación o victoria falsa cambia lo que el protagonista cree querer." },
      { title: "Crisis", hint: "Todo parece perdido; el protagonista toca fondo y debe decidir." },
      { title: "Clímax", hint: "El enfrentamiento definitivo donde se resuelve el conflicto principal." },
      { title: "Resolución", hint: "Muestra el nuevo equilibrio y cómo cambió el protagonista." },
    ],
  },
  "viaje-heroe": {
    name: "Viaje del héroe",
    beats: [
      { title: "Mundo ordinario", hint: "La vida normal del héroe antes de que todo cambie." },
      { title: "Llamada a la aventura", hint: "Aparece un problema o desafío que exige actuar." },
      { title: "Rechazo de la llamada", hint: "El héroe duda, tiene miedo o pone excusas." },
      { title: "Encuentro con el mentor", hint: "Alguien le da consejo, un objeto o la confianza que necesita." },
      { title: "Cruce del umbral", hint: "El héroe abandona su mundo y entra en uno desconocido." },
      { title: "Pruebas, aliados y enemigos", hint: "Aprende las reglas del nuevo mundo y conoce a quién le ayuda o le estorba." },
      { title: "Acercamiento", hint: "Se prepara para el desafío más difícil, con dudas y planes." },
      { title: "La odisea", hint: "La prueba central: enfrenta su mayor miedo y algo muere o cambia." },
      { title: "Recompensa", hint: "Sobrevive y obtiene lo que buscaba, o algo más valioso." },
      { title: "Camino de regreso", hint: "Debe volver a casa, pero las consecuencias lo persiguen." },
      { title: "Resurrección", hint: "Última prueba: demuestra que de verdad cambió." },
      { title: "Regreso con el elixir", hint: "Vuelve con algo que beneficia a su mundo." },
    ],
  },
  "save-the-cat": {
    name: "Save the Cat",
    beats: [
      { title: "Imagen de apertura", hint: "Una escena que muestra al protagonista y el tono antes del cambio." },
      { title: "Tema expuesto", hint: "Alguien insinúa la lección que el protagonista aún no entiende." },
      { title: "Planteamiento", hint: "Presenta su mundo, sus defectos y lo que debería arreglar." },
      { title: "Catalizador", hint: "El hecho que pone todo en marcha." },
      { title: "Debate", hint: "¿Debo ir? El protagonista duda ante el cambio." },
      { title: "Paso al acto dos", hint: "Elige entrar en el mundo nuevo y empieza la aventura." },
      { title: "Trama B", hint: "Aparece la subtrama (a menudo una relación) que sostiene el tema." },
      { title: "Juegos y diversión", hint: "La promesa de la premisa: lo que el lector vino a ver." },
      { title: "Punto medio", hint: "Falsa victoria o falsa derrota que sube las apuestas." },
      { title: "Los malos se acercan", hint: "Presión externa y fisuras internas: el equipo se resquebraja." },
      { title: "Todo está perdido", hint: "Pérdida máxima; algo o alguien \"muere\"." },
      { title: "Noche oscura del alma", hint: "El protagonista toca fondo y reflexiona." },
      { title: "Paso al acto tres", hint: "Descubre la clave que unía la trama A y la B." },
      { title: "Final", hint: "Aplica lo aprendido y derrota al conflicto con un plan nuevo." },
      { title: "Imagen de cierre", hint: "Espejo de la apertura que muestra cuánto cambió." },
    ],
  },
  kishotenketsu: {
    name: "Kishōtenketsu",
    beats: [
      { title: "Ki (introducción)", hint: "Presenta personajes y escenario sin conflicto marcado." },
      { title: "Shō (desarrollo)", hint: "Profundiza y desarrolla lo presentado; la situación evoluciona." },
      { title: "Ten (giro)", hint: "Un elemento inesperado cambia la perspectiva de todo lo anterior." },
      { title: "Ketsu (conclusión)", hint: "Reconcilia el giro con lo anterior y cierra con un nuevo sentido." },
    ],
  },
};

export function beatsFor(structure: StructureId, newId: (i: number) => string): Beat[] {
  return STRUCTURES[structure].beats.map((b, i) => ({ id: newId(i), title: b.title, hint: b.hint, notes: "", chapterIds: [], done: false }));
}

// --- Mundo ---------------------------------------------------------------------

export const WORLD_CATEGORIES: { id: WorldCategory; label: string; emoji: string; prompts: string[] }[] = [
  { id: "facciones", label: "Facciones", emoji: "flag", prompts: ["¿Qué quiere esta facción y por qué?", "¿Quién la lidera y cómo llegó ahí?", "¿Quiénes son sus aliados y sus enemigos?", "¿Qué secreto no quiere que se sepa?"] },
  { id: "magia", label: "Magia", emoji: "sparkles", prompts: ["¿De dónde sale el poder?", "¿Qué cuesta usarla?", "¿Quién no puede usarla?", "¿Qué está prohibido?", "¿Cómo se aprende?"] },
  { id: "religion", label: "Religión", emoji: "lamp", prompts: ["¿Qué creen sobre el origen del mundo?", "¿Qué rituales o fiestas tienen?", "¿Quién interpreta lo sagrado?", "¿Qué pasa con quien duda?"] },
  { id: "cultura", label: "Cultura", emoji: "drama", prompts: ["¿Cómo se saludan y qué es de mala educación?", "¿Qué comen y qué celebran?", "¿Qué valoran más: honor, riqueza, familia…?", "¿Cómo se visten y por qué?"] },
  { id: "historia", label: "Historia", emoji: "scroll", prompts: ["¿Qué evento marcó a este mundo?", "¿Quién ganó y quién cuenta la historia?", "¿Qué se olvidó a propósito?", "¿Cómo influye en el presente de la trama?"] },
  { id: "criaturas", label: "Criaturas", emoji: "wand-sparkles", prompts: ["¿Dónde vive y de qué se alimenta?", "¿Es peligrosa o útil para las personas?", "¿Qué dicen las leyendas y qué es verdad?", "¿Cómo se la vence o se la domestica?"] },
  { id: "objetos", label: "Objetos", emoji: "key", prompts: ["¿Quién lo hizo y para qué?", "¿Qué poder o valor tiene?", "¿Qué precio se paga por usarlo?", "¿Dónde está ahora y quién lo busca?"] },
  { id: "idiomas", label: "Idiomas", emoji: "megaphone", prompts: ["¿Quién lo habla y dónde?", "¿Cómo suena? ¿Hay sonidos o palabras típicas?", "¿Tiene escritura propia?", "¿Qué frases o saludos comunes existen?"] },
  { id: "reglas", label: "Reglas del mundo", emoji: "scale", prompts: ["¿Qué es posible aquí que no lo es en nuestro mundo?", "¿Qué leyes naturales o sociales no se pueden romper?", "¿Qué pasa si alguien las rompe?"] },
  { id: "glosario", label: "Glosario", emoji: "library", prompts: ["¿Qué palabra inventada o especial es?", "¿Cómo la usan los personajes?", "¿Tiene un origen o una historia?"] },
];

export const RELATION_STYLES: Record<RelationType, { label: string; color: string; dashed: boolean }> = {
  familia: { label: "Familia", color: "#e0a458", dashed: false },
  pareja: { label: "Pareja", color: "#e05a8d", dashed: false },
  amistad: { label: "Amistad", color: "#4cae7a", dashed: false },
  rivalidad: { label: "Rivalidad", color: "#e8863a", dashed: true },
  enemistad: { label: "Enemistad", color: "#d94b4b", dashed: false },
  mentor: { label: "Mentor", color: "#6c8be0", dashed: false },
  alianza: { label: "Alianza", color: "#45b5c4", dashed: true },
  trabajo: { label: "Trabajo", color: "#8e8e9a", dashed: true },
  otro: { label: "Otro", color: "#a07ad9", dashed: true },
};

// --- Grafo de relaciones -------------------------------------------------------

/** Posiciones con simulación de fuerzas determinista. Respeta gx/gy fijados. */
export function relationGraphLayout(chars: CharacterSheet[], relations: Relation[], w: number, h: number): Record<string, { x: number; y: number }> {
  const n = chars.length;
  const out: Record<string, { x: number; y: number }> = {};
  if (!n) return out;
  const pad = Math.min(46, Math.min(w, h) / 6);
  const cx = w / 2;
  const cy = h / 2;
  const r0 = Math.max(10, Math.min(w, h) / 2 - pad);
  const pos = chars.map((c, i) => {
    if (c.gx !== undefined && c.gy !== undefined) return { x: c.gx, y: c.gy, fixed: true, vx: 0, vy: 0 };
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { x: cx + Math.cos(a) * r0 * 0.8, y: cy + Math.sin(a) * r0 * 0.8, fixed: false, vx: 0, vy: 0 };
  });
  const index = new Map(chars.map((c, i) => [c.id, i]));
  const edges: [number, number][] = [];
  for (const r of relations) {
    const a = index.get(r.from);
    const b = index.get(r.to);
    if (a !== undefined && b !== undefined && a !== b) edges.push([a, b]);
  }
  const ideal = Math.max(40, Math.sqrt((w * h) / Math.max(1, n)) * 0.7);
  for (let it = 0; it < 300; it++) {
    const cool = 1 - it / 300;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dx = pos[i].x - pos[j].x;
        let dy = pos[i].y - pos[j].y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 0.01) {
          // Desempate determinista para nodos superpuestos.
          dx = (i - j) * 0.1;
          dy = ((i + j) % 2 ? 1 : -1) * 0.1;
          d2 = dx * dx + dy * dy;
        }
        const d = Math.sqrt(d2);
        const f = (ideal * ideal) / d2;
        pos[i].vx += (dx / d) * f;
        pos[i].vy += (dy / d) * f;
        pos[j].vx -= (dx / d) * f;
        pos[j].vy -= (dy / d) * f;
      }
    }
    for (const [a, b] of edges) {
      const dx = pos[b].x - pos[a].x;
      const dy = pos[b].y - pos[a].y;
      const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      const f = (d - ideal) * 0.05;
      pos[a].vx += (dx / d) * f;
      pos[a].vy += (dy / d) * f;
      pos[b].vx -= (dx / d) * f;
      pos[b].vy -= (dy / d) * f;
    }
    for (const p of pos) {
      p.vx += (cx - p.x) * 0.01;
      p.vy += (cy - p.y) * 0.01;
      if (p.fixed) {
        p.vx = 0;
        p.vy = 0;
        continue;
      }
      const step = Math.min(18, Math.hypot(p.vx, p.vy)) * cool + 0.0001;
      const m = Math.hypot(p.vx, p.vy) || 1;
      p.x += (p.vx / m) * step;
      p.y += (p.vy / m) * step;
      p.x = Math.max(pad, Math.min(w - pad, p.x));
      p.y = Math.max(pad, Math.min(h - pad, p.y));
      p.vx = 0;
      p.vy = 0;
    }
  }
  chars.forEach((c, i) => {
    out[c.id] = { x: Math.round(pos[i].x * 10) / 10, y: Math.round(pos[i].y * 10) / 10 };
  });
  return out;
}

// --- Mapa ----------------------------------------------------------------------

export const KM_PER_DAY: Record<TravelMode, number> = { pie: 30, caballo: 60, carro: 40, barco: 120, vuelo: 500, magia: 0 };
export const TRAVEL_LABEL: Record<TravelMode, { label: string; emoji: string; verb: string }> = {
  pie: { label: "A pie", emoji: "footprints", verb: "a pie" },
  caballo: { label: "A caballo", emoji: "gauge", verb: "a caballo" },
  carro: { label: "En carro", emoji: "shopping-cart", verb: "en carro" },
  barco: { label: "En barco", emoji: "sailboat", verb: "en barco" },
  vuelo: { label: "Volando", emoji: "bird", verb: "volando" },
  magia: { label: "Con magia", emoji: "wind", verb: "por arte de magia" },
};

export const PLACE_EMOJI: Record<PlaceKind, string> = {
  ciudad: "building-2", pueblo: "house", castillo: "castle", bosque: "tree-pine", montaña: "mountain", río: "trees", mar: "waves", desierto: "sun", ruina: "house", templo: "landmark", cueva: "circle", otro: "map-pin",
};

export function pathKm(bible: Pick<StoryBible, "places" | "kmPer100">, path: MapPath): number {
  if (path.km !== null && path.km !== undefined) return path.km;
  const a = bible.places.find((p) => p.id === path.from);
  const b = bible.places.find((p) => p.id === path.to);
  if (!a || !b) return 0;
  return (Math.hypot(a.x - b.x, a.y - b.y) * bible.kmPer100) / 100;
}

export interface Route {
  placeIds: string[];
  paths: MapPath[];
  km: number;
  days: number;
}

/** Ruta más corta (en km) entre dos lugares, con los días según el medio de cada tramo. */
export function shortestRoute(bible: Pick<StoryBible, "places" | "paths" | "kmPer100">, fromId: string, toId: string): Route | null {
  const ids = new Set(bible.places.map((p) => p.id));
  if (!ids.has(fromId) || !ids.has(toId)) return null;
  if (fromId === toId) return { placeIds: [fromId], paths: [], km: 0, days: 0 };
  const dist = new Map<string, number>([[fromId, 0]]);
  const prev = new Map<string, { node: string; path: MapPath }>();
  const done = new Set<string>();
  for (;;) {
    let cur: string | null = null;
    let best = Infinity;
    for (const [id, d] of dist) {
      if (!done.has(id) && d < best) {
        best = d;
        cur = id;
      }
    }
    if (cur === null || cur === toId) break;
    done.add(cur);
    for (const p of bible.paths) {
      const other = p.from === cur ? p.to : p.to === cur ? p.from : null;
      if (!other || !ids.has(other) || done.has(other)) continue;
      const nd = best + pathKm(bible, p);
      if (nd < (dist.get(other) ?? Infinity)) {
        dist.set(other, nd);
        prev.set(other, { node: cur, path: p });
      }
    }
  }
  if (!dist.has(toId) || !prev.has(toId)) return null;
  const placeIds = [toId];
  const paths: MapPath[] = [];
  for (let at = toId; at !== fromId; ) {
    const step = prev.get(at)!;
    paths.unshift(step.path);
    placeIds.unshift(step.node);
    at = step.node;
  }
  const km = paths.reduce((a, p) => a + pathKm(bible, p), 0);
  const days = paths.reduce((a, p) => a + (KM_PER_DAY[p.mode] > 0 ? pathKm(bible, p) / KM_PER_DAY[p.mode] : 0), 0);
  return { placeIds, paths, km, days };
}

// --- Menciones -----------------------------------------------------------------

export interface Mention {
  kind: "personaje" | "lugar" | "mundo";
  id: string;
  name: string;
  count: number;
}

/** Normaliza: sin tildes ni mayúsculas (conserva ñ → n, no importa para contar). */
export function fold(t: string): string {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function countWord(hay: string, needle: string): { count: number; masked: string } {
  const esc = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?<![\\p{L}\\p{N}_])${esc}(?![\\p{L}\\p{N}_])`, "gu");
  let count = 0;
  const masked = hay.replace(re, (m) => {
    count++;
    return " ".repeat(m.length);
  });
  return { count, masked };
}

/** Busca nombres y alias (palabra completa, sin distinguir mayúsculas ni tildes). */
export function findMentions(text: string, bible: Pick<StoryBible, "characters" | "places" | "world">): Mention[] {
  const hay0 = fold(text);
  if (!hay0.trim()) return [];
  const out: Mention[] = [];
  const scan = (kind: Mention["kind"], id: string, name: string, aliases: string[]) => {
    const names = Array.from(new Set([name, ...aliases].map((x) => fold(x.trim())).filter((x) => x.length >= 2))).sort((a, b) => b.length - a.length);
    let hay = hay0;
    let total = 0;
    for (const nm of names) {
      const r = countWord(hay, nm);
      total += r.count;
      hay = r.masked;
    }
    if (total > 0) out.push({ kind, id, name, count: total });
  };
  for (const c of bible.characters) scan("personaje", c.id, c.name, c.aliases);
  for (const p of bible.places) scan("lugar", p.id, p.name, p.aliases);
  for (const w of bible.world) scan("mundo", w.id, w.title, w.aliases);
  return out.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "es"));
}
