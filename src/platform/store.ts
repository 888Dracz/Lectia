// Estado de la plataforma: cuenta (lector/escritor), Dracmas, biblioteca de
// Lectia con progreso, historial, social (seguir, me gusta, comentarios,
// colecciones) y las historias que escribe la persona. Se guarda en el
// dispositivo (IndexedDB) mientras no haya servidor; los libros propios del
// teléfono nunca pasan por aquí.
import { create } from "zustand";
import { getKV, setKV } from "../lib/db";
import { uid } from "../lib/util";
import { toast } from "../store/ui";
import { emptyBible, type StoryBible } from "./bible";
import {
  allocate,
  blankChapter,
  canPublish,
  choose,
  designOf,
  endingKeys,
  enterChapter,
  enterNode,
  finishAllocation,
  GAME_TEMPLATES,
  needsAllocation,
  newGame,
  nextChapter,
  nodeKey,
  useItem,
  type GameDesign,
  type PlayState,
  type Roll,
  type TemplateId,
} from "./gamebook";
import { AUTHORS, GENRES, SEED_COMMENTS, SEED_STORIES } from "./seed";
import type {
  Account,
  AccountRole,
  Chapter,
  Collection,
  Comment,
  CoverArt,
  HistoryEntry,
  Story,
  StoryKind,
  StoryProgress,
  Transaction,
} from "./types";

export interface PlatformState {
  hydrated: boolean;
  account: Account | null;
  balance: number;
  txs: Transaction[];
  /** storyId → capítulos comprados, o "all" si se compró completo. */
  unlocked: Record<string, string[] | "all">;
  /** Historias de Lectia guardadas en la biblioteca. */
  library: string[];
  /** Avance por historia (persiste aunque se quite de la biblioteca). */
  progress: Record<string, StoryProgress>;
  history: HistoryEntry[];
  likedStories: string[];
  likedChapters: string[];
  likedComments: string[];
  comments: Comment[];
  following: string[];
  collections: Collection[];
  myStories: Story[];
  /** Preferencia del inicio: libros o bookgames. */
  homeKind: StoryKind;
}

const initial: PlatformState = {
  hydrated: false,
  account: null,
  balance: 0,
  txs: [],
  unlocked: {},
  library: [],
  progress: {},
  history: [],
  likedStories: [],
  likedChapters: [],
  likedComments: [],
  comments: [],
  following: [],
  collections: [],
  myStories: [],
  homeKind: "book",
};

export const usePlatform = create<PlatformState>(() => initial);

/** Clave donde se guardan los datos de quien usa la app (cada cuenta tiene la suya). */
export const dataKeyFor = (id: string | null) => (id ? `plataforma:${id}` : "plataforma:invitado");
let dataKey = dataKeyFor(null);
const set = (patch: Partial<PlatformState> | ((s: PlatformState) => Partial<PlatformState>)) => {
  usePlatform.setState(patch);
  scheduleSave();
};
const get = () => usePlatform.getState();

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void flushSave(), 300);
}

/** Guarda ahora mismo los datos pendientes. */
export async function flushSave(): Promise<void> {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  const { hydrated, ...rest } = get();
  if (!hydrated) return;
  await setKV(dataKey, rest).catch(() => undefined);
}

/** Carga los datos de una cuenta (o del modo sin cuenta), guardando antes los actuales. */
export async function loadData(accountId: string | null): Promise<void> {
  await flushSave();
  dataKey = dataKeyFor(accountId);
  const saved = await getKV<Partial<PlatformState>>(dataKey).catch(() => undefined);
  usePlatform.setState({ ...initial, ...(saved ?? {}), hydrated: true });
}

/** Al crear una cuenta, lo que se hizo sin cuenta pasa a ser de la cuenta nueva. */
export async function adoptGuestData(accountId: string): Promise<void> {
  const guestKey = dataKeyFor(null);
  dataKey = dataKeyFor(accountId);
  await flushSave();
  await setKV(guestKey, null).catch(() => undefined);
}

/** Borra por completo los datos de una cuenta. */
export async function eraseData(accountId: string): Promise<void> {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  await setKV(dataKeyFor(accountId), null).catch(() => undefined);
}

// --- Catálogo ------------------------------------------------------------------

/** Todas las historias visibles: las de la comunidad y las propias publicadas. */
/** Lo que ven los lectores: sin capítulos en borrador ni despublicados. */
export function readerView(story: Story): Story {
  return story.chapters.some((c) => c.draft) ? { ...story, chapters: story.chapters.filter((c) => !c.draft) } : story;
}

export function allStories(s: PlatformState = get()): Story[] {
  const mine = s.myStories.filter((x) => !x.draft).map(readerView);
  return [...mine, ...SEED_STORIES];
}

export function storyById(id: string, s: PlatformState = get()): Story | undefined {
  const mine = s.myStories.find((x) => x.id === id);
  return mine ? readerView(mine) : SEED_STORIES.find((x) => x.id === id);
}

export function storiesMap(s: PlatformState = get()): Record<string, Story> {
  const out: Record<string, Story> = {};
  for (const st of [...SEED_STORIES, ...s.myStories.map(readerView)]) out[st.id] = st;
  return out;
}

export function authorOf(id: string, s: PlatformState = get()) {
  if (s.account && id === s.account.id) {
    return { ...s.account, followers: 0, following: s.following.length };
  }
  return AUTHORS.find((a) => a.id === id);
}

export function searchCatalog(q: string, s: PlatformState = get()) {
  const f = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const n = f(q.trim());
  if (!n) return { stories: [] as Story[], authors: [] as typeof AUTHORS, genres: [] as typeof GENRES };
  const genres = GENRES.filter((g) => f(g.label).includes(n) || f(g.id).includes(n));
  const stories = allStories(s).filter((x) => f(`${x.title} ${x.tags.join(" ")} ${x.genres.join(" ")}`).includes(n) || f(authorOf(x.authorId, s)?.name ?? "").includes(n));
  const authors = AUTHORS.filter((a) => f(`${a.name} ${a.username}`).includes(n));
  return { stories, authors, genres };
}

// --- Descubrimiento: tops por género y libros parecidos ---------------------------

/** Puntuación para ordenar tops: lecturas y «me gusta» (pesan más). */
const topScore = (s: Story) => s.reads + s.likes * 4;

/** Historias de un género (o de todos si `genre` es null), de la más alta del top a la más baja. */
export function topStories(genre: string | null, kind: StoryKind | null, s: PlatformState = get()): Story[] {
  return allStories(s)
    .filter((x) => (!genre || x.genres.includes(genre)) && (!kind || x.kind === kind))
    .sort((a, b) => topScore(b) - topScore(a));
}

/** Posición de una historia en el top de un género (1 = la primera), o 0 si no está. */
export function rankInGenre(story: Story, genre: string, s: PlatformState = get()): number {
  return topStories(genre, story.kind, s).findIndex((x) => x.id === story.id) + 1;
}

/** Los mejores puestos de una historia en sus géneros, para mostrar insignias. */
export function bestRanks(story: Story, s: PlatformState = get()): { genre: string; rank: number }[] {
  return story.genres
    .map((genre) => ({ genre, rank: rankInGenre(story, genre, s) }))
    .filter((r) => r.rank > 0 && r.rank <= 10)
    .sort((a, b) => a.rank - b.rank);
}

/** Libros parecidos: comparten géneros y etiquetas; los ya leídos van al final. */
export function similarStories(story: Story, s: PlatformState = get(), limit = 10): Story[] {
  return allStories(s)
    .filter((x) => x.id !== story.id && x.kind === story.kind)
    .map((x) => {
      const g = x.genres.filter((t) => story.genres.includes(t)).length;
      const t = x.tags.filter((tag) => story.tags.includes(tag)).length;
      const same = x.authorId === story.authorId ? 1.5 : 0;
      const seen = s.progress[x.id]?.finishedAt ? -2 : 0;
      return { x, score: g * 3 + t * 1.5 + same + seen + Math.log10(1 + x.reads) / 8 };
    })
    .filter((r) => r.score > 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.x);
}

/** Afinidad por género y por tipo según lo que la persona lee. */
export function tasteProfile(s: PlatformState = get()) {
  const map = storiesMap(s);
  const genres: Record<string, number> = {};
  const kinds: Record<StoryKind, number> = { book: 0, bookgame: 0 };
  for (const p of Object.values(s.progress)) {
    const st = map[p.storyId];
    if (!st) continue;
    const w = 1 + p.read.length + (p.path?.length ?? 0) / 3 + (p.finishedAt ? 3 : 0);
    st.genres.forEach((g) => (genres[g] = (genres[g] ?? 0) + w));
    kinds[st.kind] += w;
  }
  for (const id of s.likedStories) map[id]?.genres.forEach((g) => (genres[g] = (genres[g] ?? 0) + 2));
  return { genres, kinds };
}

/** Recomendaciones: historias no empezadas, ordenadas por afinidad y popularidad. */
export function recommend(kind: StoryKind, s: PlatformState = get(), limit = 10): Story[] {
  const { genres } = tasteProfile(s);
  const total = Object.values(genres).reduce((a, b) => a + b, 0);
  return allStories(s)
    .filter((x) => x.kind === kind && !s.progress[x.id] && x.authorId !== s.account?.id)
    .map((x) => {
      const aff = total ? x.genres.reduce((a, g) => a + (genres[g] ?? 0), 0) / total : 0;
      const follow = s.following.includes(x.authorId) ? 0.5 : 0;
      return { x, score: aff * 3 + follow + Math.log10(1 + x.reads) / 7 };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.x);
}

export function topGenres(s: PlatformState = get(), n = 3): string[] {
  const { genres } = tasteProfile(s);
  return Object.entries(genres)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([g]) => g);
}

// --- Cuenta --------------------------------------------------------------------

export function createAccount(input: {
  id?: string;
  email?: string;
  name: string;
  username: string;
  role: AccountRole;
  birthYear: number | null;
  avatar: string;
  color: string;
}) {
  const account: Account = {
    id: input.id ?? uid("u-"),
    email: input.email,
    username: input.username.toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 24) || "lector",
    name: input.name.trim() || "Lector",
    avatar: input.avatar,
    color: input.color,
    bio: "",
    role: input.role,
    birthYear: input.birthYear,
    createdAt: Date.now(),
    becameWriterAt: input.role === "writer" ? Date.now() : undefined,
  };
  set((s) => ({
    account,
    balance: s.balance + 50,
    txs: [{ id: uid("t-"), kind: "gift", amount: 50, at: Date.now(), label: "Regalo de bienvenida" }, ...s.txs],
  }));
  toast("¡Bienvenido a Lectia! Te regalamos 50 Dracmas", { tone: "success" });
}

export function updateAccount(patch: Partial<Account>) {
  const a = get().account;
  if (a) set({ account: { ...a, ...patch } });
}

export function becomeWriter() {
  const a = get().account;
  if (!a || a.role === "writer") return;
  set({ account: { ...a, role: "writer", becameWriterAt: Date.now() } });
  toast("¡Ahora eres escritor! Ya puedes publicar en «Tus historias»", { tone: "success" });
}

// --- Dracmas -------------------------------------------------------------------

function addTx(tx: Omit<Transaction, "id" | "at">) {
  set((s) => ({ balance: s.balance + tx.amount, txs: [{ ...tx, id: uid("t-"), at: Date.now() }, ...s.txs].slice(0, 300) }));
}

/**
 * Recarga de Dracmas. Por ahora es una simulación local: cuando haya pasarela
 * de pago real (Stripe, Mercado Pago, Google Play) se acredita al confirmar.
 */
export function recharge(dracmas: number, priceLabel: string) {
  addTx({ kind: "recharge", amount: dracmas, label: `Recarga (${priceLabel})` });
  toast(`+${dracmas} Dracmas`, { tone: "success" });
}

function spend(amount: number, tx: Omit<Transaction, "id" | "at" | "amount">): boolean {
  if (get().balance < amount) {
    toast("No tienes Dracmas suficientes. Recarga desde tu perfil.", { tone: "error" });
    return false;
  }
  addTx({ ...tx, amount: -amount });
  return true;
}

export function isUnlocked(story: Story, chapter: Chapter, s: PlatformState = get()): boolean {
  if (chapter.price <= 0 || story.authorId === s.account?.id) return true;
  const u = s.unlocked[story.id];
  return u === "all" || (Array.isArray(u) && u.includes(chapter.id));
}

export function unlockChapter(story: Story, chapter: Chapter): boolean {
  if (!spend(chapter.price, { kind: "chapter", label: `${story.title} · ${chapter.title}`, storyId: story.id, authorId: story.authorId })) return false;
  set((s) => {
    const prev = s.unlocked[story.id];
    return { unlocked: { ...s.unlocked, [story.id]: prev === "all" ? "all" : [...(prev ?? []), chapter.id] } };
  });
  toast("Capítulo desbloqueado", { tone: "success" });
  return true;
}

export function unlockStory(story: Story): boolean {
  if (!spend(story.fullPrice, { kind: "book", label: `${story.title} (completo)`, storyId: story.id, authorId: story.authorId })) return false;
  set((s) => ({ unlocked: { ...s.unlocked, [story.id]: "all" } }));
  toast("Libro completo desbloqueado", { tone: "success" });
  return true;
}

export function donate(authorId: string, amount: number, authorName: string): boolean {
  if (amount <= 0) return false;
  if (!spend(amount, { kind: "donation", label: `Donación a ${authorName}`, authorId })) return false;
  toast(`Donaste ${amount} Dracmas a ${authorName}`, { tone: "success" });
  return true;
}

// --- Biblioteca, progreso e historial ------------------------------------------

export function toggleLibrary(storyId: string) {
  set((s) => ({ library: s.library.includes(storyId) ? s.library.filter((x) => x !== storyId) : [storyId, ...s.library] }));
}

export function addToLibrary(storyId: string) {
  if (!get().library.includes(storyId)) set((s) => ({ library: [storyId, ...s.library] }));
}

/** Quita de la biblioteca sin perder el progreso. */
export function removeFromLibrary(storyId: string) {
  set((s) => ({ library: s.library.filter((x) => x !== storyId) }));
}

export function clearHistory() {
  set({ history: [] });
}

function baseProgress(storyId: string): StoryProgress {
  const t = Date.now();
  return { storyId, chapterIndex: 0, chapterFraction: 0, read: [], startedAt: t, lastAt: t, ms: 0, words: 0, onRelease: 0, longSessions: 0 };
}

export function progressFor(storyId: string): StoryProgress {
  return get().progress[storyId] ?? baseProgress(storyId);
}

function putProgress(p: StoryProgress) {
  set((s) => ({ progress: { ...s.progress, [p.storyId]: p } }));
}

function pushHistory(storyId: string, chapterId: string | null) {
  set((s) => {
    const rest = s.history.filter((h) => !(h.storyId === storyId && h.chapterId === chapterId));
    return { history: [{ storyId, chapterId, at: Date.now() }, ...rest].slice(0, 200) };
  });
}

export function openChapter(story: Story, index: number) {
  const p = { ...progressFor(story.id), chapterIndex: index, lastAt: Date.now() };
  if (index !== get().progress[story.id]?.chapterIndex) p.chapterFraction = 0;
  putProgress(p);
  addToLibrary(story.id);
  pushHistory(story.id, story.chapters[index]?.id ?? null);
}

/** Registra una sesión de lectura de un capítulo (tiempo, palabras y avance). */
export function logReading(story: Story, index: number, fraction: number, ms: number, wordsRead: number) {
  const ch = story.chapters[index];
  if (!ch) return;
  const p = { ...progressFor(story.id) };
  p.chapterIndex = index;
  p.chapterFraction = Math.max(p.chapterIndex === index ? p.chapterFraction : 0, Math.min(1, fraction));
  p.lastAt = Date.now();
  // Solo se cuentan sesiones razonables para medir la velocidad.
  if (ms > 4000 && wordsRead > 20) {
    p.ms += ms;
    p.words += wordsRead;
  }
  if (ms >= 25 * 60000) p.longSessions += 1;
  if (fraction >= 0.95 && !p.read.includes(ch.id)) {
    p.read = [...p.read, ch.id];
    if (Date.now() - ch.publishedAt < 48 * 3600000) p.onRelease += 1;
    if (p.read.length >= story.chapters.length && story.status === "complete") p.finishedAt = Date.now();
  }
  putProgress(p);
}

// --- Jugar bookgames (motor en gamebook.ts) ---------------------------------------

function keyOf(ps: PlayState) {
  return nodeKey(ps.chapterId, ps.nodeId);
}

/**
 * Guarda un estado de juego en el progreso y mantiene al día `path`, `endings`,
 * `ms` y `words` (las estadísticas del lector). No hace nada si el estado no cambió de sección.
 */
export function persistPlay(storyId: string, ps: PlayState, ms = 0, wordsRead = 0) {
  const p = { ...progressFor(storyId) };
  const prev = p.game;
  p.game = ps;
  p.lastAt = Date.now();
  const k = keyOf(ps);
  if (!prev || keyOf(prev) !== k || !p.path?.length) p.path = [...(p.path ?? []), k];
  if (ms > 3000 && wordsRead > 10) {
    p.ms += ms;
    p.words += wordsRead;
  }
  if (ps.endings.length) {
    p.endings = Array.from(new Set([...(p.endings ?? []), ...ps.endings]));
    p.finishedAt = p.finishedAt ?? Date.now();
  }
  putProgress(p);
}

/** Empieza (o reinicia) una partida. Conserva los finales ya descubiertos. */
export function startGame(story: Story) {
  const d = designOf(story);
  let ps = newGame(d);
  if (!needsAllocation(d, ps)) ps = enterNode(d, ps, ps.chapterId, ps.nodeId).state;
  const prev = get().progress[story.id];
  putProgress({ ...progressFor(story.id), path: [], game: undefined, endings: prev?.endings });
  persistPlay(story.id, ps);
  addToLibrary(story.id);
  pushHistory(story.id, null);
}

/** Elige una opción. Devuelve la tirada (si la hubo) para mostrar los dados. */
export function playChoice(story: Story, choiceId: string, ms = 0, wordsRead = 0): Roll | null {
  const ps = get().progress[story.id]?.game;
  if (!ps) return null;
  const r = choose(designOf(story), ps, choiceId);
  persistPlay(story.id, r.state, ms, wordsRead);
  return r.roll;
}

export function playUseItem(story: Story, itemId: string) {
  const ps = get().progress[story.id]?.game;
  if (!ps) return;
  persistPlay(story.id, useItem(designOf(story), ps, itemId).state);
}

export function playAllocate(story: Story, statId: string, delta: number) {
  const ps = get().progress[story.id]?.game;
  if (!ps) return;
  persistPlay(story.id, allocate(designOf(story), ps, statId, delta));
}

/** Termina el reparto de puntos inicial y entra en la primera sección. */
export function playBegin(story: Story) {
  const ps = get().progress[story.id]?.game;
  if (!ps) return;
  persistPlay(story.id, finishAllocation(designOf(story), ps).state);
}

/** Pasa al capítulo siguiente tras una sección de salida. Devuelve false si aún no está publicado. */
export function continueChapter(story: Story): boolean {
  const ps = get().progress[story.id]?.game;
  if (!ps) return false;
  const d = designOf(story);
  const next = nextChapter(d, ps);
  if (!next) return false;
  persistPlay(story.id, enterChapter(d, ps, next).state);
  return true;
}

/** Avance total 0..1 de una historia. */
export function storyFraction(story: Story, p: StoryProgress | undefined): number {
  if (!p) return 0;
  if (story.kind === "bookgame") {
    const keys = new Set(endingKeys(designOf(story)));
    const total = Math.max(1, keys.size);
    const found = (p.endings ?? []).filter((e) => keys.has(e)).length;
    return Math.min(1, found / total);
  }
  if (!story.chapters.length) return 0;
  return Math.min(1, (p.read.length + (p.read.includes(story.chapters[p.chapterIndex]?.id ?? "") ? 0 : p.chapterFraction)) / story.chapters.length);
}

/** Velocidad media medida en la plataforma (ppm). */
export function measuredWpm(s: PlatformState = get()): number {
  let ms = 0;
  let w = 0;
  for (const p of Object.values(s.progress)) {
    ms += p.ms;
    w += p.words;
  }
  return ms > 60000 ? w / (ms / 60000) : 0;
}

// --- Social --------------------------------------------------------------------

export function toggleFollow(authorId: string) {
  set((s) => ({ following: s.following.includes(authorId) ? s.following.filter((x) => x !== authorId) : [...s.following, authorId] }));
}

export function toggleLikeStory(storyId: string) {
  set((s) => ({ likedStories: s.likedStories.includes(storyId) ? s.likedStories.filter((x) => x !== storyId) : [...s.likedStories, storyId] }));
}

export function toggleLikeChapter(chapterId: string) {
  set((s) => ({ likedChapters: s.likedChapters.includes(chapterId) ? s.likedChapters.filter((x) => x !== chapterId) : [...s.likedChapters, chapterId] }));
}

export function toggleLikeComment(commentId: string) {
  set((s) => ({ likedComments: s.likedComments.includes(commentId) ? s.likedComments.filter((x) => x !== commentId) : [...s.likedComments, commentId] }));
}

export function commentsFor(storyId: string, chapterId: string | null | "any", s: PlatformState = get()): Comment[] {
  return [...s.comments, ...SEED_COMMENTS]
    .filter((c) => c.storyId === storyId && (chapterId === "any" || c.chapterId === chapterId))
    .sort((a, b) => b.at - a.at);
}

export function addComment(storyId: string, chapterId: string | null, text: string): boolean {
  const a = get().account;
  if (!a) {
    toast("Crea tu cuenta para comentar", { tone: "error" });
    return false;
  }
  const t = text.trim();
  if (!t) return false;
  set((s) => ({ comments: [{ id: uid("cm-"), storyId, chapterId, authorId: a.id, text: t.slice(0, 1000), at: Date.now(), likes: 0 }, ...s.comments] }));
  return true;
}

export function deleteComment(id: string) {
  set((s) => ({ comments: s.comments.filter((c) => c.id !== id) }));
}

export function createCollection(name: string, storyIds: string[] = []) {
  const a = get().account;
  const c: Collection = { id: uid("col-"), ownerId: a?.id ?? "me", name: name.trim() || "Mi colección", storyIds, public: true };
  set((s) => ({ collections: [c, ...s.collections] }));
  return c;
}

export function toggleInCollection(colId: string, storyId: string) {
  set((s) => ({
    collections: s.collections.map((c) =>
      c.id !== colId ? c : { ...c, storyIds: c.storyIds.includes(storyId) ? c.storyIds.filter((x) => x !== storyId) : [...c.storyIds, storyId] }
    ),
  }));
}

export function updateCollection(colId: string, patch: Partial<Collection>) {
  set((s) => ({ collections: s.collections.map((c) => (c.id === colId ? { ...c, ...patch } : c)) }));
}

export function deleteCollection(colId: string) {
  set((s) => ({ collections: s.collections.filter((c) => c.id !== colId) }));
}

/** Colecciones públicas de ejemplo de otros autores. */
export function sampleCollections(authorId: string): Collection[] {
  const own = SEED_STORIES.filter((x) => x.authorId !== authorId);
  const h = authorId.length;
  return [
    { id: `${authorId}-fav`, ownerId: authorId, name: "Mis favoritas", storyIds: own.filter((_, i) => (i + h) % 3 === 0).map((x) => x.id), public: true },
    { id: `${authorId}-noche`, ownerId: authorId, name: "Para leer de noche", storyIds: own.filter((x) => x.genres.includes("terror") || x.genres.includes("misterio")).map((x) => x.id), public: true },
  ].filter((c) => c.storyIds.length);
}

// --- Escritura -----------------------------------------------------------------

export function setHomeKind(kind: StoryKind) {
  set({ homeKind: kind });
}

export function createStory(input: { title: string; synopsis: string; genres: string[]; tags: string[]; cover: CoverArt; mature: boolean; kind?: StoryKind; template?: TemplateId }): Story {
  const a = get().account!;
  const t = Date.now();
  const kind = input.kind ?? "book";
  let game: GameDesign | undefined;
  if (kind === "bookgame") {
    game = GAME_TEMPLATES[input.template ?? "vacia"]();
    game.chapters = [blankChapter("Capítulo 1")];
  }
  const story: Story = {
    id: uid("s-"),
    kind,
    title: input.title.trim() || "Historia sin título",
    authorId: a.id,
    synopsis: input.synopsis.trim(),
    genres: input.genres,
    tags: input.tags,
    cover: input.cover,
    mature: input.mature,
    status: "ongoing",
    createdAt: t,
    updatedAt: t,
    reads: 0,
    likes: 0,
    chapters: [],
    fullPrice: 0,
    draft: true,
    ...(game ? { game } : {}),
  };
  set((s) => ({ myStories: [story, ...s.myStories] }));
  return story;
}

/** Cambia una historia propia con una función pura (actualiza `updatedAt`). */
export function patchStory(id: string, fn: (s: Story) => Story) {
  set((st) => ({ myStories: st.myStories.map((x) => (x.id === id ? { ...fn(x), updatedAt: Date.now() } : x)) }));
}

export function updateBible(id: string, fn: (b: StoryBible) => StoryBible) {
  patchStory(id, (s) => ({ ...s, bible: fn(s.bible ?? emptyBible()) }));
}

export function updateGame(id: string, fn: (g: GameDesign) => GameDesign) {
  patchStory(id, (s) => ({ ...s, game: fn(designOf(s)) }));
}

/** Publica un capítulo de bookgame si no tiene errores y el anterior ya está publicado. */
export function publishGameChapter(storyId: string, chapterId: string): boolean {
  const story = get().myStories.find((x) => x.id === storyId);
  if (!story) return false;
  const d = designOf(story);
  const can = canPublish(d, chapterId);
  if (!can.ok) {
    toast(can.reason ?? "Este capítulo aún no se puede publicar", { tone: "error" });
    return false;
  }
  patchStory(storyId, (s) => ({
    ...s,
    draft: false,
    game: { ...designOf(s), chapters: designOf(s).chapters.map((c) => (c.id === chapterId ? { ...c, published: true, publishedAt: Date.now() } : c)) },
  }));
  toast("¡Capítulo publicado!", { tone: "success" });
  return true;
}

export function updateStory(id: string, patch: Partial<Story>) {
  set((s) => ({ myStories: s.myStories.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: Date.now() } : x)) }));
}

/** Despublica un capítulo de bookgame. Solo el último publicado, para no romper la continuidad. */
export function unpublishGameChapter(storyId: string, chapterId: string): boolean {
  const story = get().myStories.find((x) => x.id === storyId);
  if (!story) return false;
  const d = designOf(story);
  const published = d.chapters.filter((c) => c.published);
  if (published[published.length - 1]?.id !== chapterId) {
    toast("Solo se puede despublicar el último capítulo publicado", { tone: "error" });
    return false;
  }
  patchStory(storyId, (s) => {
    const chapters = designOf(s).chapters.map((c) => (c.id === chapterId ? { ...c, published: false, publishedAt: null } : c));
    return { ...s, draft: !chapters.some((c) => c.published), game: { ...designOf(s), chapters } };
  });
  toast("Capítulo despublicado. Los lectores que iban por él lo verán como «Continuará…»");
  return true;
}

/** Elimina un capítulo de bookgame. Solo el último, porque los demás dependen de su orden. */
export function deleteGameChapter(storyId: string, chapterId: string): boolean {
  const story = get().myStories.find((x) => x.id === storyId);
  if (!story) return false;
  const chapters = designOf(story).chapters;
  if (chapters[chapters.length - 1]?.id !== chapterId) {
    toast("Solo se puede eliminar el último capítulo", { tone: "error" });
    return false;
  }
  patchStory(storyId, (s) => {
    const rest = designOf(s).chapters.filter((c) => c.id !== chapterId);
    return { ...s, draft: !rest.some((c) => c.published), game: { ...designOf(s), chapters: rest } };
  });
  return true;
}

/** Publica o despublica un capítulo de novela. */
export function setChapterPublished(storyId: string, chapterId: string, published: boolean) {
  patchStory(storyId, (s) => {
    const chapters = s.chapters.map((c) => (c.id === chapterId ? { ...c, draft: !published, publishedAt: published && c.draft ? Date.now() : c.publishedAt } : c));
    // Si ya no queda ningún capítulo publicado, la historia vuelve a borrador.
    return { ...s, chapters, draft: s.draft || !chapters.some((c) => !c.draft) };
  });
}

export function setStoryPublished(storyId: string, published: boolean) {
  patchStory(storyId, (s) => ({ ...s, draft: !published }));
}

export function deleteStory(id: string) {
  set((s) => ({ myStories: s.myStories.filter((x) => x.id !== id), library: s.library.filter((x) => x !== id) }));
}

export function saveChapter(storyId: string, chapter: Omit<Chapter, "words" | "publishedAt"> & { publishedAt?: number }) {
  const words = chapter.body.split(/\s+/).filter(Boolean).length;
  set((s) => ({
    myStories: s.myStories.map((x) => {
      if (x.id !== storyId) return x;
      const prev = x.chapters.find((c) => c.id === chapter.id);
      const exists = !!prev;
      // Los capítulos nuevos nacen como borrador hasta que se publican.
      const draft = chapter.draft ?? (prev ? prev.draft : true);
      const full: Chapter = { ...chapter, words, draft, publishedAt: chapter.publishedAt ?? Date.now() };
      const chapters = exists ? x.chapters.map((c) => (c.id === chapter.id ? full : c)) : [...x.chapters, full];
      return { ...x, chapters, updatedAt: Date.now() };
    }),
  }));
}

// --- Partes del libro ------------------------------------------------------------

export function addPart(storyId: string, title: string): string {
  const id = uid("pt-");
  patchStory(storyId, (s) => ({ ...s, parts: [...(s.parts ?? []), { id, title: title.trim() || `Parte ${(s.parts?.length ?? 0) + 1}` }] }));
  return id;
}

export function renamePart(storyId: string, partId: string, title: string) {
  patchStory(storyId, (s) => ({ ...s, parts: (s.parts ?? []).map((p) => (p.id === partId ? { ...p, title: title.trim() || p.title } : p)) }));
}

/** Borra una parte: sus capítulos quedan sueltos, no se pierden. */
export function deletePart(storyId: string, partId: string) {
  patchStory(storyId, (s) => ({
    ...s,
    parts: (s.parts ?? []).filter((p) => p.id !== partId),
    chapters: s.chapters.map((c) => (c.partId === partId ? { ...c, partId: undefined } : c)),
  }));
}

export function setChapterPart(storyId: string, chapterId: string, partId: string | undefined) {
  patchStory(storyId, (s) => ({ ...s, chapters: s.chapters.map((c) => (c.id === chapterId ? { ...c, partId } : c)) }));
}

/** Capítulos agrupados por parte, en el orden del libro. Los sueltos van en un grupo sin título. */
export function chaptersByPart(story: Story): { part: Story["parts"] extends (infer P)[] | undefined ? P | null : never; items: { chapter: Chapter; index: number }[] }[] {
  const parts = story.parts ?? [];
  const groups = new Map<string | null, { chapter: Chapter; index: number }[]>();
  story.chapters.forEach((chapter, index) => {
    const key = chapter.partId && parts.some((p) => p.id === chapter.partId) ? chapter.partId : null;
    groups.set(key, [...(groups.get(key) ?? []), { chapter, index }]);
  });
  const out: ReturnType<typeof chaptersByPart> = [];
  const loose = groups.get(null);
  if (loose) out.push({ part: null as never, items: loose });
  for (const p of parts) {
    const items = groups.get(p.id);
    if (items) out.push({ part: p as never, items });
  }
  return out;
}

// --- Monetización: los libros de pago pasan por una revisión ----------------------

export const MONETIZE_MIN_CHAPTERS = 3;
export const MONETIZE_MIN_WORDS = 3000;

/** Requisitos para pedir la monetización de un libro. Devuelve lo que falta. */
export function monetizationGaps(story: Story): string[] {
  const live = story.chapters.filter((c) => !c.draft);
  const words = live.reduce((a, c) => a + c.words, 0);
  const gaps: string[] = [];
  if (story.kind !== "book") gaps.push("Por ahora solo las novelas por capítulos pueden venderse");
  if (story.draft) gaps.push("Publica el libro");
  if (live.length < MONETIZE_MIN_CHAPTERS) gaps.push(`Al menos ${MONETIZE_MIN_CHAPTERS} capítulos publicados (tienes ${live.length})`);
  if (words < MONETIZE_MIN_WORDS) gaps.push(`Al menos ${MONETIZE_MIN_WORDS.toLocaleString("es")} palabras publicadas (tienes ${words.toLocaleString("es")})`);
  return gaps;
}

export function requestMonetization(storyId: string, pitch: string): boolean {
  const story = get().myStories.find((x) => x.id === storyId);
  if (!story) return false;
  const gaps = monetizationGaps(story);
  if (gaps.length) {
    toast(gaps[0], { tone: "error" });
    return false;
  }
  if (story.monetization?.status === "pending" || story.monetization?.status === "approved") return false;
  patchStory(storyId, (s) => ({ ...s, monetization: { status: "pending", requestedAt: Date.now(), pitch: pitch.trim().slice(0, 600) } }));
  toast("Solicitud enviada. Te avisaremos cuando se revise", { tone: "success" });
  return true;
}

/** Equipo revisor: usuarios de `VITE_REVIEWERS` (separados por coma). Sin configurar, es el modo demostración. */
export function reviewerNames(): string[] {
  return String(import.meta.env.VITE_REVIEWERS ?? "").split(",").map((x) => x.trim().toLowerCase().replace(/^@/, "")).filter(Boolean);
}
export function isReviewer(a: Account | null = get().account): boolean {
  if (!a) return false;
  const names = reviewerNames();
  return names.length ? names.includes(a.username) : true;
}
export const reviewIsDemo = () => reviewerNames().length === 0;

export function decideMonetization(storyId: string, approve: boolean, note: string) {
  patchStory(storyId, (s) =>
    s.monetization
      ? { ...s, monetization: { ...s.monetization, status: approve ? "approved" : "rejected", decidedAt: Date.now(), note: note.trim() || undefined } }
      : s
  );
}

/** Vuelve a pedir tras un rechazo. */
export function resetMonetization(storyId: string) {
  patchStory(storyId, (s) => ({ ...s, monetization: undefined }));
}

export const canSetPrices = (story: Story) => story.monetization?.status === "approved";

export function setChapterPrice(storyId: string, chapterId: string, price: number): boolean {
  const story = get().myStories.find((x) => x.id === storyId);
  if (!story || !canSetPrices(story)) {
    toast("Este libro aún no está aprobado para monetizar", { tone: "error" });
    return false;
  }
  const v = Math.max(0, Math.min(500, Math.round(price)));
  patchStory(storyId, (s) => ({ ...s, chapters: s.chapters.map((c) => (c.id === chapterId ? { ...c, price: v } : c)) }));
  return true;
}

export function setFullPrice(storyId: string, price: number): boolean {
  const story = get().myStories.find((x) => x.id === storyId);
  if (!story || !canSetPrices(story)) return false;
  patchStory(storyId, (s) => ({ ...s, fullPrice: Math.max(0, Math.min(5000, Math.round(price))) }));
  return true;
}

export function deleteChapter(storyId: string, chapterId: string) {
  set((s) => ({ myStories: s.myStories.map((x) => (x.id === storyId ? { ...x, chapters: x.chapters.filter((c) => c.id !== chapterId) } : x)) }));
}

export function moveChapter(storyId: string, chapterId: string, dir: -1 | 1) {
  set((s) => ({
    myStories: s.myStories.map((x) => {
      if (x.id !== storyId) return x;
      const i = x.chapters.findIndex((c) => c.id === chapterId);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= x.chapters.length) return x;
      const chapters = [...x.chapters];
      [chapters[i], chapters[j]] = [chapters[j], chapters[i]];
      return { ...x, chapters };
    }),
  }));
}

/** Datos agregados para las estadísticas de escritor (propias o de un autor de ejemplo). */
export function writerInput(authorId: string, s: PlatformState = get()) {
  const stories = (authorId === s.account?.id ? s.myStories.filter((x) => !x.draft) : SEED_STORIES.filter((x) => x.authorId === authorId));
  const chapters = stories.flatMap((x) => x.chapters);
  const author = AUTHORS.find((a) => a.id === authorId);
  const reads = stories.reduce((a, x) => a + x.reads, 0);
  const likes = stories.reduce((a, x) => a + x.likes, 0);
  const comments = [...s.comments, ...SEED_COMMENTS].filter((c) => stories.some((x) => x.id === c.storyId)).length;
  const earned = s.txs.filter((t) => t.kind === "earning").reduce((a, t) => a + t.amount, 0);
  const retention = reads ? Math.min(0.95, 0.35 + (likes / reads) * 3) : 0;
  return {
    publishDates: chapters.map((c) => c.publishedAt),
    wordsPublished: chapters.reduce((a, c) => a + c.words, 0) + (author ? Math.round(author.followers / 3) : 0),
    reads,
    followers: author?.followers ?? 0,
    likes,
    comments: author ? Math.round(likes / 40) + comments : comments,
    retention,
    earned,
  };
}
