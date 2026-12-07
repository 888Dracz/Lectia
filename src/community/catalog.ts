// Opciones para armar el perfil: géneros, avatares, colores y momentos de lectura.
import { AVATAR_ICONS } from "../ui/icons";
import type { ProfileColor, ReadingMoment } from "./types";

export const GENRES: { id: string; emoji: string }[] = [
  { id: "Novela", emoji: "book-open" },
  { id: "Fantasía", emoji: "wand-sparkles" },
  { id: "Ciencia ficción", emoji: "rocket" },
  { id: "Misterio", emoji: "search" },
  { id: "Thriller", emoji: "sword" },
  { id: "Terror", emoji: "ghost" },
  { id: "Romance", emoji: "mail" },
  { id: "Histórica", emoji: "castle" },
  { id: "Aventura", emoji: "compass" },
  { id: "Clásicos", emoji: "landmark" },
  { id: "Distopía", emoji: "building-2" },
  { id: "Realismo mágico", emoji: "flower-2" },
  { id: "Poesía", emoji: "feather" },
  { id: "Teatro", emoji: "drama" },
  { id: "Cómic y manga", emoji: "sparkle" },
  { id: "Juvenil", emoji: "backpack" },
  { id: "Infantil", emoji: "toy-brick" },
  { id: "Biografías", emoji: "user" },
  { id: "Ensayo", emoji: "pen-tool" },
  { id: "Filosofía", emoji: "glasses" },
  { id: "Historia", emoji: "scroll" },
  { id: "Ciencia", emoji: "microscope" },
  { id: "Psicología", emoji: "brain" },
  { id: "Desarrollo personal", emoji: "sprout" },
  { id: "Negocios", emoji: "trending-up" },
  { id: "Arte", emoji: "palette" },
  { id: "Viajes", emoji: "plane" },
  { id: "Cocina", emoji: "soup" },
  { id: "Espiritualidad", emoji: "lamp" },
  { id: "Humor", emoji: "laugh" },
];

export const MAX_GENRES = 8;

export const genreEmoji = (g: string) => GENRES.find((x) => x.id === g)?.emoji ?? "library";

export const AVATARS = AVATAR_ICONS;

export const COLORS: { id: ProfileColor; value: string; name: string }[] = [
  { id: "gold", value: "#f2b544", name: "Oro" },
  { id: "orange", value: "#ff9f43", name: "Naranja" },
  { id: "red", value: "#ff6b6b", name: "Coral" },
  { id: "rose", value: "#ff7aa2", name: "Rosa" },
  { id: "violet", value: "#9b8cff", name: "Violeta" },
  { id: "blue", value: "#6aa8ff", name: "Azul" },
  { id: "teal", value: "#45d0c1", name: "Turquesa" },
  { id: "green", value: "#4fd68a", name: "Verde" },
];

export const colorValue = (c: string) => COLORS.find((x) => x.id === c)?.value ?? COLORS[0].value;

export const MOMENTS: { id: ReadingMoment; label: string; emoji: string }[] = [
  { id: "manana", label: "Por la mañana", emoji: "sunrise" },
  { id: "tarde", label: "Por la tarde", emoji: "sun" },
  { id: "noche", label: "Por la noche", emoji: "moon" },
  { id: "madrugada", label: "De madrugada", emoji: "glasses" },
];

export const momentLabel = (m: string) => MOMENTS.find((x) => x.id === m);

/** Propone un nombre de usuario válido a partir del nombre. */
export function suggestUsername(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 16);
  return base.length >= 3 ? base : `${base || "lector"}${Math.floor(100 + Math.random() * 900)}`;
}

export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;
