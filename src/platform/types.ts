// Tipos de la plataforma de lectura de Lectia: historias publicadas por la
// comunidad (novelas por capítulos y bookgames), cuentas, Dracmas y social.

import type { StoryBible } from "./bible";
import type { GameDesign, PlayState } from "./gamebook";

export type StoryKind = "book" | "bookgame";
export type AccountRole = "reader" | "writer";

/** Portada generada: colores, emoji y estilo tipográfico. */
export interface CoverArt {
  from: string;
  to: string;
  emoji: string;
  style: "serif" | "sans" | "script";
}

export interface Chapter {
  id: string;
  title: string;
  /** Texto en párrafos separados por líneas en blanco. */
  body: string;
  /** Precio en Dracmas (0 = gratis). */
  price: number;
  publishedAt: number;
  words: number;
  /** Capítulo sin publicar (borrador o despublicado): solo lo ve su autor. */
  draft?: boolean;
}

/** Nodo de un bookgame: un fragmento y las decisiones que llevan a otros nodos. */
export interface GameNode {
  id: string;
  title?: string;
  body: string;
  choices: { label: string; to: string }[];
  /** Final de la historia (sin decisiones). */
  ending?: "good" | "bad" | "neutral";
}

export interface Story {
  id: string;
  kind: StoryKind;
  title: string;
  authorId: string;
  synopsis: string;
  genres: string[];
  tags: string[];
  cover: CoverArt;
  mature: boolean;
  status: "ongoing" | "complete";
  createdAt: number;
  updatedAt: number;
  /** Lecturas y "me gusta" acumulados por toda la comunidad. */
  reads: number;
  likes: number;
  /** Capítulos (book). */
  chapters: Chapter[];
  /** Nodos del juego (bookgames de ejemplo antiguos); el primero es el inicio. Ver `designOf`. */
  nodes?: GameNode[];
  /** Taller: personajes, mundo, mapa, cronología y trama (novelas y bookgames). */
  bible?: StoryBible;
  /** Solo bookgames: reglas y capítulos con secciones. */
  game?: GameDesign;
  /** Precio para desbloquear el libro completo (0 = no se vende completo). */
  fullPrice: number;
  /** Borrador: solo lo ve su autor. */
  draft?: boolean;
}

export interface Author {
  id: string;
  username: string;
  name: string;
  avatar: string;
  color: string;
  bio: string;
  role: AccountRole;
  followers: number;
  following: number;
}

export interface Comment {
  id: string;
  storyId: string;
  chapterId: string | null;
  authorId: string;
  text: string;
  at: number;
  likes: number;
}

export interface Collection {
  id: string;
  ownerId: string;
  name: string;
  storyIds: string[];
  public: boolean;
}

export interface Announcement {
  id: string;
  eyebrow: string;
  title: string;
  text: string;
  cta: string;
  from: string;
  to: string;
  emoji: string;
  storyId?: string;
}

export type TxKind = "recharge" | "chapter" | "book" | "donation" | "earning" | "gift";

export interface Transaction {
  id: string;
  kind: TxKind;
  /** Positivo entra, negativo sale. */
  amount: number;
  at: number;
  label: string;
  storyId?: string;
  authorId?: string;
}

/** Avance en una historia de la plataforma. No se borra al quitarla de la biblioteca. */
export interface StoryProgress {
  storyId: string;
  chapterIndex: number;
  /** 0..1 dentro del capítulo actual. */
  chapterFraction: number;
  /** Capítulos leídos completos. */
  read: string[];
  /** Para bookgames: nodos recorridos y finales alcanzados. */
  path?: string[];
  endings?: string[];
  /** Estado de juego del motor (estadísticas, inventario, sección actual). */
  game?: PlayState;
  startedAt: number;
  lastAt: number;
  finishedAt?: number;
  /** Tiempo y palabras leídas (para la velocidad). */
  ms: number;
  words: number;
  /** Lecturas de capítulos dentro de las primeras 48 h de publicados. */
  onRelease: number;
  /** Sesiones largas (≥ 25 min seguidos). */
  longSessions: number;
}

export interface HistoryEntry {
  storyId: string;
  chapterId: string | null;
  at: number;
}

export interface Account {
  id: string;
  username: string;
  name: string;
  avatar: string;
  color: string;
  bio: string;
  role: AccountRole;
  /** Año de nacimiento, para la velocidad de referencia por edad. */
  birthYear: number | null;
  createdAt: number;
  becameWriterAt?: number;
  email?: string;
  /** Solo en cuentas anteriores al inicio de sesión: se pasa al registro de cuentas. */
  password?: { hash: string; salt: string };
}
