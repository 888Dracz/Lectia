// Estadísticas de rol del perfil (gráfico de radar). Son funciones puras: reciben
// números agregados, para poder calcularlas igual en el servidor más adelante.
import { designOf, totalNodes } from "./gamebook";
import type { Story, StoryProgress } from "./types";

export interface StatAxis {
  id: string;
  label: string;
  value: number; // 0..100
  hint: string;
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const pct = (n: number) => Math.round(clamp01(n) * 100);
/** Satura suavemente: x = k da 50 %. */
const soft = (x: number, k: number) => (x <= 0 ? 0 : x / (x + k));

/**
 * Velocidad de lectura silenciosa de referencia (palabras por minuto) según la
 * edad. Adultos ≈ 238 ppm (Brysbaert, 2019); en la infancia y adolescencia se
 * usan rangos escolares típicos y desde los 60 años baja levemente.
 */
export function referenceWpm(age: number | null): number {
  if (age == null || !Number.isFinite(age)) return 238;
  if (age <= 7) return 80;
  if (age <= 8) return 110;
  if (age <= 9) return 130;
  if (age <= 10) return 150;
  if (age <= 11) return 170;
  if (age <= 12) return 185;
  if (age <= 14) return 205;
  if (age <= 17) return 225;
  if (age < 60) return 238;
  if (age < 70) return 225;
  return 205;
}

/** Función de distribución normal acumulada (aproximación de Abramowitz-Stegun). */
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

/**
 * Percentil de una velocidad frente a lectores de la misma edad (normal con
 * media en la referencia y desviación del 25 %). Si hay velocidades reales de
 * la comunidad, se usa su percentil empírico.
 */
export function speedPercentile(wpm: number, age: number | null, community: number[] = []): number {
  if (wpm <= 0) return 0;
  if (community.length >= 20) {
    const below = community.filter((w) => w < wpm).length;
    return below / community.length;
  }
  const ref = referenceWpm(age);
  return normalCdf((wpm - ref) / (ref * 0.25));
}

export interface ReaderInput {
  age: number | null;
  /** Palabras por minuto medidas (0 si aún no hay datos). */
  wpm: number;
  progress: StoryProgress[];
  stories: Record<string, Story>;
  likedStories: string[];
  commentsWritten: number;
  /** Comentarios y "me gusta" por historia (id → cantidad). */
  interactions: Record<string, number>;
  following: number;
  donations: number;
  /** Lecturas de libros propios (archivos del teléfono) terminadas. */
  localFinished: number;
}

export function readerStats(i: ReaderInput): StatAxis[] {
  const started = i.progress.filter((p) => p.ms > 0 || p.read.length > 0 || (p.path?.length ?? 0) > 1);
  const fraction = (p: StoryProgress) => {
    const s = i.stories[p.storyId];
    if (!s) return 0;
    if (s.kind === "bookgame") return p.endings?.length ? 1 : Math.min(0.9, (p.path?.length ?? 0) / Math.max(3, totalNodes(designOf(s)) / 2));
    const total = Math.max(1, s.chapters.length);
    return (p.read.length + p.chapterFraction) / total;
  };
  const finished = started.filter((p) => p.finishedAt || fraction(p) >= 0.98);

  // Velocidad
  const speed = speedPercentile(i.wpm, i.age);

  // Enfoque: sesiones largas, terminar antes de empezar otro, pocas lecturas abiertas a la vez.
  const sorted = [...started].sort((a, b) => a.startedAt - b.startedAt);
  let sequential = 0;
  for (let k = 1; k < sorted.length; k++) {
    const prev = sorted[k - 1];
    if (prev.finishedAt && prev.finishedAt <= sorted[k].startedAt) sequential++;
  }
  const seqRatio = sorted.length > 1 ? sequential / (sorted.length - 1) : finished.length ? 1 : 0;
  const open = started.length - finished.length;
  const longS = started.reduce((a, p) => a + p.longSessions, 0);
  const focus = 0.45 * soft(longS, 4) + 0.35 * seqRatio + 0.2 * (started.length ? 1 / (1 + Math.max(0, open - 1)) : 0);

  // Exigencia: abandona temprano (≤ 20 %) o termina sin interactuar.
  const abandoned = started.filter((p) => !p.finishedAt && fraction(p) <= 0.2 && Date.now() - p.lastAt > 3 * 86400000).length;
  const silentFinish = finished.filter((p) => !(i.interactions[p.storyId] > 0) && !i.likedStories.includes(p.storyId)).length;
  const demand = started.length
    ? 0.55 * (abandoned / started.length) + 0.45 * (finished.length ? silentFinish / finished.length : 0)
    : 0;

  // Apoyo: sigue de cerca, lee al salir el capítulo, comenta, da me gusta, dona.
  const onRelease = started.reduce((a, p) => a + p.onRelease, 0);
  const support =
    0.3 * soft(onRelease, 6) + 0.25 * soft(i.commentsWritten, 8) + 0.2 * soft(i.likedStories.length, 6) + 0.1 * soft(i.following, 4) + 0.15 * soft(i.donations, 2);

  // Exploración: variedad de géneros, autores y formatos.
  const genres = new Set<string>();
  const authors = new Set<string>();
  const kinds = new Set<string>();
  for (const p of started) {
    const s = i.stories[p.storyId];
    if (!s) continue;
    s.genres.forEach((g) => genres.add(g));
    authors.add(s.authorId);
    kinds.add(s.kind);
  }
  const explore = 0.5 * soft(genres.size, 3) + 0.3 * soft(authors.size, 3) + 0.2 * (kinds.size / 2);

  return [
    { id: "speed", label: "Velocidad", value: pct(speed), hint: i.wpm ? `${Math.round(i.wpm)} ppm · referencia ${referenceWpm(i.age)} ppm para tu edad` : "Lee un rato para medir tu velocidad" },
    { id: "focus", label: "Enfoque", value: pct(focus), hint: "Sube con jornadas largas y terminando un libro antes de empezar otro" },
    { id: "demand", label: "Exigencia", value: pct(demand), hint: "Sube si dejas lecturas antes del 20 % o terminas sin dar me gusta ni comentar" },
    { id: "support", label: "Apoyo", value: pct(support), hint: "Sube leyendo capítulos al salir, comentando, dando me gusta y donando" },
    { id: "explore", label: "Exploración", value: pct(explore), hint: "Sube leyendo géneros, autores y formatos distintos" },
  ];
}

export interface WriterInput {
  /** Fechas de publicación de capítulos (ms). */
  publishDates: number[];
  wordsPublished: number;
  reads: number;
  followers: number;
  likes: number;
  comments: number;
  /** Lectores que llegaron al último capítulo / lectores del primero (0..1). */
  retention: number;
  /** Dracmas recibidas en donaciones y ventas. */
  earned: number;
}

export function writerStats(i: WriterInput, now = Date.now()): StatAxis[] {
  // Constancia: capítulos en los últimos 90 días y regularidad entre ellos.
  const recent = i.publishDates.filter((d) => now - d < 90 * 86400000).sort((a, b) => a - b);
  let regularity = 0;
  if (recent.length >= 3) {
    const gaps = recent.slice(1).map((d, k) => d - recent[k]);
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const sd = Math.sqrt(gaps.reduce((a, g) => a + (g - mean) ** 2, 0) / gaps.length);
    regularity = 1 / (1 + sd / Math.max(1, mean));
  }
  const constancy = 0.6 * soft(recent.length, 6) + 0.4 * regularity;
  const production = soft(i.wordsPublished, 20000);
  const reach = 0.6 * soft(Math.log10(1 + i.reads), 4) + 0.4 * soft(Math.log10(1 + i.followers), 3);
  const connection = i.reads ? soft(((i.comments * 3 + i.likes) / i.reads) * 100, 6) : 0;
  const rating = i.reads ? soft((i.likes / i.reads) * 100, 5) + 0.15 * soft(i.earned, 500) : 0;

  return [
    { id: "constancy", label: "Constancia", value: pct(constancy), hint: "Publicar con regularidad (últimos 90 días)" },
    { id: "production", label: "Producción", value: pct(production), hint: `${i.wordsPublished.toLocaleString("es")} palabras publicadas` },
    { id: "reach", label: "Alcance", value: pct(reach), hint: "Lecturas y seguidores" },
    { id: "connection", label: "Conexión", value: pct(connection), hint: "Comentarios y me gusta por lectura" },
    { id: "retention", label: "Retención", value: pct(i.retention), hint: "Lectores que siguen hasta el último capítulo" },
    { id: "rating", label: "Valoración", value: pct(rating), hint: "Proporción de me gusta y apoyo en Dracmas" },
  ];
}

const READER_CLASSES: Record<string, [string, string]> = {
  speed: ["Relámpago", "zap"],
  focus: ["Monje lector", "flower"],
  demand: ["Crítico implacable", "eye"],
  support: ["Mecenas", "heart"],
  explore: ["Nómada de géneros", "compass"],
};
const WRITER_CLASSES: Record<string, [string, string]> = {
  constancy: ["Forjador", "hammer"],
  production: ["Pluma prolífica", "feather"],
  reach: ["Faro", "radio"],
  connection: ["Juglar", "music"],
  retention: ["Hechicero de tramas", "gem"],
  rating: ["Maestro narrador", "medal"],
};

/** Clase de rol según la estadística dominante. */
export function roleClass(axes: StatAxis[], writer: boolean): { name: string; emoji: string; power: number } {
  const power = Math.round(axes.reduce((a, x) => a + x.value, 0) / Math.max(1, axes.length));
  const top = [...axes].sort((a, b) => b.value - a.value)[0];
  if (!top || top.value < 8) return { name: writer ? "Escritor novato" : "Lector novato", emoji: "sprout", power };
  const [name, emoji] = (writer ? WRITER_CLASSES : READER_CLASSES)[top.id] ?? ["Aventurero", "sparkles"];
  return { name, emoji, power };
}
