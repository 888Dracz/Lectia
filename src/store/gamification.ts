// Lógica pura de la gamificación: niveles, rangos, rachas, logros y retos.
import { addDays, dayKey, parseDayKey } from "../lib/util";
import type { BookMeta } from "../books/types";
import { defaultNotebookName } from "../notes/notebook";
import { MAX_FREEZES, type DayStats, type PersistedState, type Progress } from "./state";

export { MAX_FREEZES };

export const RANKS = [
  { from: 1, name: "Chispa", emoji: "sparkles" },
  { from: 3, name: "Destello", emoji: "sparkle" },
  { from: 6, name: "Luciérnaga", emoji: "bug" },
  { from: 10, name: "Farol", emoji: "lamp" },
  { from: 15, name: "Polvo de estrellas", emoji: "star" },
  { from: 21, name: "Constelación", emoji: "moon-star" },
  { from: 28, name: "Cometa", emoji: "orbit" },
  { from: 36, name: "Supernova", emoji: "sparkle" },
  { from: 45, name: "Galaxia lectora", emoji: "orbit" },
  { from: 60, name: "Leyenda de la biblioteca", emoji: "scroll" },
];

/** XP acumulada necesaria para alcanzar un nivel (nivel 1 = 0 XP). */
export function xpForLevel(level: number): number {
  return 50 * (level - 1) * level;
}

export interface LevelInfo {
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  progress: number;
  rank: (typeof RANKS)[number];
}

export function levelFromXp(xp: number): LevelInfo {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const start = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const rank = [...RANKS].reverse().find((r) => level >= r.from) ?? RANKS[0];
  return {
    level,
    xpIntoLevel: xp - start,
    xpForNext: next - start,
    progress: (xp - start) / (next - start),
    rank,
  };
}

/** Un día cuenta para la racha si se leyó al menos un minuto o se entrenó. */
export function dayCounts(d: DayStats | undefined): boolean {
  return !!d && (d.ms >= 60000 || d.games > 0 || d.rsvpWords >= 100);
}

/**
 * Racha de días seguidos. Los días cubiertos por un protector (`frozen`) no
 * suman, pero tampoco la cortan.
 */
export function computeStreak(
  days: Record<string, DayStats>,
  today = new Date(),
  frozen: readonly string[] = []
): { current: number; best: number; todayDone: boolean } {
  const fz = new Set(frozen);
  const todayDone = dayCounts(days[dayKey(today)]);
  let current = 0;
  let cursor = todayDone ? today : addDays(today, -1);
  for (;;) {
    const k = dayKey(cursor);
    if (dayCounts(days[k])) current++;
    else if (!fz.has(k)) break;
    cursor = addDays(cursor, -1);
  }
  // Mejor racha histórica
  const keys = [...new Set([...Object.keys(days).filter((k) => dayCounts(days[k])), ...fz])].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of keys) {
    if (!prev || dayKey(addDays(parseDayKey(prev), 1)) !== k) run = 0;
    if (dayCounts(days[k])) run++;
    best = Math.max(best, run);
    prev = k;
  }
  return { current, best: Math.max(best, current), todayDone };
}

/** Racha a partir del progreso guardado (con sus protectores). */
export function streakOf(progress: Pick<Progress, "days" | "frozenDays">, today = new Date()) {
  return computeStreak(progress.days, today, progress.frozenDays);
}

/** Último día que cuenta para la racha (leído o protegido). */
export function lastActiveDay(progress: Pick<Progress, "days" | "frozenDays">): string | null {
  let last: string | null = null;
  for (const k of Object.keys(progress.days)) if (dayCounts(progress.days[k]) && (!last || k > last)) last = k;
  for (const k of progress.frozenDays) if (!last || k > last) last = k;
  return last;
}

/**
 * Usa protectores para cubrir los días sin lectura entre la racha y hoy.
 * Si faltan más días que protectores, la racha ya se perdió y no se gasta nada.
 */
export function applyFreezes(
  days: Record<string, DayStats>,
  frozen: readonly string[],
  freezes: number,
  today = new Date()
): { frozen: string[]; freezes: number; used: string[] } {
  const none = { frozen: [...frozen], freezes, used: [] as string[] };
  if (freezes <= 0) return none;
  const fz = new Set(frozen);
  const active = (k: string) => dayCounts(days[k]) || fz.has(k);
  const missing: string[] = [];
  let cursor = addDays(today, -1);
  while (!active(dayKey(cursor))) {
    missing.push(dayKey(cursor));
    if (missing.length > freezes) return none;
    cursor = addDays(cursor, -1);
  }
  if (!missing.length) return none;
  return { frozen: [...frozen, ...missing].sort(), freezes: freezes - missing.length, used: missing.sort() };
}

/** Se gana un protector cada 7 días de racha (hasta MAX_FREEZES). */
export function earnsFreeze(streak: number, freezes: number): boolean {
  return streak > 0 && streak % 7 === 0 && freezes < MAX_FREEZES;
}

/** Rachas que se celebran en la comunidad. */
export const STREAK_MILESTONES = [7, 14, 30, 50, 100, 150, 200, 250, 300, 365, 500, 730, 1000];

export interface Quest {
  id: string;
  title: string;
  icon: string;
  progress: number;
  target: number;
  xp: number;
  unit: string;
}

export function dailyQuests(day: DayStats | undefined, goalMin: number): Quest[] {
  const d = day ?? { ms: 0, pages: 0, words: 0, games: 0, rsvpWords: 0, xp: 0, quests: [] };
  return [
    { id: "read", title: `Lee ${goalMin} minutos`, icon: "book-open", progress: Math.floor(d.ms / 60000), target: goalMin, xp: 25, unit: "min" },
    { id: "games", title: "Juega 2 minijuegos", icon: "gamepad-2", progress: d.games, target: 2, xp: 20, unit: "" },
    { id: "rsvp", title: "Lee 300 palabras en lectura rápida", icon: "zap", progress: d.rsvpWords, target: 300, xp: 20, unit: "pal." },
  ];
}

export interface AchievementCtx {
  state: PersistedState;
  streak: number;
  books: BookMeta[];
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  xp: number;
  check: (c: AchievementCtx) => boolean;
}

const totalMs = (c: AchievementCtx) => c.books.reduce((a, b) => a + (b.readingMs || 0), 0);
const gamesPlayed = (c: AchievementCtx) => Object.values(c.state.progress.games).reduce((a, g) => a + (g?.plays ?? 0), 0);

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-book", title: "Primera semilla", description: "Agrega tu primer libro", icon: "sprout", xp: 10, check: (c) => c.books.length >= 1 },
  { id: "first-session", title: "Primeras páginas", description: "Lee durante 5 minutos", icon: "book-open", xp: 15, check: (c) => totalMs(c) >= 5 * 60000 },
  { id: "hour", title: "Una hora mágica", description: "Acumula 1 hora de lectura", icon: "hourglass", xp: 30, check: (c) => totalMs(c) >= 3600000 },
  { id: "ten-hours", title: "Maratonista", description: "Acumula 10 horas de lectura", icon: "activity", xp: 100, check: (c) => totalMs(c) >= 10 * 3600000 },
  { id: "fifty-hours", title: "Ratón de biblioteca", description: "Acumula 50 horas de lectura", icon: "rat", xp: 250, check: (c) => totalMs(c) >= 50 * 3600000 },
  { id: "finish-1", title: "¡Fin!", description: "Termina un libro", icon: "flag", xp: 60, check: (c) => c.state.progress.booksFinished >= 1 },
  { id: "finish-5", title: "Devoralibros", description: "Termina 5 libros", icon: "library", xp: 150, check: (c) => c.state.progress.booksFinished >= 5 },
  { id: "finish-20", title: "Gran lectora, gran lector", description: "Termina 20 libros", icon: "landmark", xp: 400, check: (c) => c.state.progress.booksFinished >= 20 },
  { id: "streak-3", title: "Constancia", description: "Racha de 3 días", icon: "flame", xp: 20, check: (c) => c.streak >= 3 },
  { id: "streak-7", title: "Semana encendida", description: "Racha de 7 días", icon: "flame", xp: 50, check: (c) => c.streak >= 7 },
  { id: "streak-30", title: "Hábito de hierro", description: "Racha de 30 días", icon: "trophy", xp: 200, check: (c) => c.streak >= 30 },
  { id: "collector", title: "Coleccionista", description: "Ten 20 libros en tu biblioteca", icon: "archive", xp: 50, check: (c) => c.books.length >= 20 },
  { id: "librarian", title: "Bibliotecaria/o", description: "Crea 3 estanterías", icon: "folder-open", xp: 25, check: (c) => c.state.collections.length >= 3 },
  { id: "highlighter", title: "Subrayador", description: "Haz 10 subrayados", icon: "highlighter", xp: 30, check: (c) => c.state.highlights.length >= 10 },
  { id: "bookmarker", title: "Marcapáginas", description: "Guarda 5 marcadores", icon: "bookmark", xp: 15, check: (c) => c.state.bookmarks.length >= 5 },
  { id: "speed-300", title: "Ojos rápidos", description: "Lee a 300 palabras por minuto en modo rápido", icon: "zap", xp: 30, check: (c) => c.state.progress.bestRsvpWpm >= 300 },
  { id: "speed-500", title: "Rayo lector", description: "Lee a 500 palabras por minuto en modo rápido", icon: "cloud-lightning", xp: 80, check: (c) => c.state.progress.bestRsvpWpm >= 500 },
  { id: "rsvp-10k", title: "Diez mil destellos", description: "Lee 10.000 palabras en modo rápido", icon: "sparkle", xp: 100, check: (c) => c.state.progress.totalRsvpWords >= 10000 },
  { id: "gamer", title: "Juguetona mente", description: "Juega 10 minijuegos", icon: "gamepad-2", xp: 30, check: (c) => gamesPlayed(c) >= 10 },
  { id: "all-games", title: "Explorador", description: "Prueba todos los minijuegos", icon: "compass", xp: 40, check: (c) => (["speedtest", "cloze", "scramble", "flash", "schulte"] as const).every((g) => (c.state.progress.games[g]?.plays ?? 0) > 0) },
  { id: "schulte-fast", title: "Visión de halcón", description: "Completa la tabla 5×5 en menos de 25 s", icon: "bird", xp: 50, check: (c) => (c.state.progress.games.schulte?.best ?? 0) >= 1000 - 25 * 10 },
  { id: "night-owl", title: "Búho nocturno", description: "Lee después de medianoche", icon: "glasses", xp: 15, check: () => false },
  { id: "early-bird", title: "Madrugador", description: "Lee antes de las 7 de la mañana", icon: "bird", xp: 15, check: () => false },
  { id: "first-ink", title: "Trazo libre", description: "Escribe o dibuja a mano sobre una página", icon: "pen-line", xp: 15, check: (c) => c.state.drawings.length >= 1 },
  { id: "clipper", title: "Tijeras de oro", description: "Guarda 5 recortes en tus cuadernos", icon: "scissors", xp: 25, check: (c) => c.state.clips.length >= 5 },
  { id: "named-notebook", title: "Con nombre propio", description: "Ponle nombre a uno de tus cuadernos", icon: "notebook", xp: 15, check: (c) => Object.values(c.state.notebooks).some((n) => n.name.trim() !== defaultNotebookName(n.bookTitle)) },
  { id: "reading-list", title: "Lo que viene", description: "Arma una lista por leer con 5 libros", icon: "sticky-note", xp: 20, check: (c) => c.state.readingList.length >= 5 },
  { id: "list-done", title: "¡Tachado!", description: "Termina un libro de tu lista por leer", icon: "circle-check", xp: 30, check: (c) => c.state.readingList.some((i) => !!i.doneAt) },
  { id: "backup", title: "A salvo", description: "Haz tu primer respaldo", icon: "life-buoy", xp: 20, check: (c) => !!c.state.app.lastBackupAt },
];

/** Logros que se cumplen ahora y aún no estaban desbloqueados. */
export function newlyUnlocked(ctx: AchievementCtx): Achievement[] {
  return ACHIEVEMENTS.filter((a) => !ctx.state.progress.achievements[a.id] && a.check(ctx));
}

/** XP por minutos de lectura. */
export const XP_PER_MINUTE = 2;
