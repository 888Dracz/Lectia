// Las historias de Lectia se leen con el mismo lector que los libros que subes
// (ajustes de letra, temas, subrayados, notas, marcadores, voz…). Cada historia
// se vuelve un "libro virtual" sin archivo: su contenido sale de la plataforma.
import { putCover } from "../lib/db";
import { escapeHtml } from "../lib/util";
import { authorOf, isUnlocked, storyById } from "../platform/store";
import type { Chapter, Story } from "../platform/types";
import { useStore } from "../store/store";
import type { HtmlChapter } from "./html";
import { reflowFromChapters } from "./reflow";
import type { BookMeta, ReflowContent } from "./types";

export const lectiaBookId = (storyId: string) => `lectia:${storyId}`;
export const isImgSrc = (s: unknown): s is string => typeof s === "string" && s.startsWith("data:image/");

/** Convierte el texto de un capítulo (párrafos + líneas `[[img:ID]]`) en HTML del lector. */
export function chapterHtml(ch: Chapter): string {
  const parts = ch.body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [`<h2>${escapeHtml(ch.title)}</h2>`];
  for (const p of parts) {
    const m = /^\[\[img:([\w-]+)\]\]$/.exec(p);
    if (m) {
      const src = ch.images?.[m[1]];
      if (isImgSrc(src)) out.push(`<figure><img src="${src}" alt=""></figure>`);
      continue;
    }
    out.push(`<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`);
  }
  return out.join("\n");
}

export function storyChapters(story: Story): HtmlChapter[] {
  const list = story.chapters.length ? story.chapters : [{ id: "vacio", title: story.title, body: "Aún no hay capítulos.", price: 0, publishedAt: 0, words: 0 } as Chapter];
  return list.map((c) => ({
    title: c.title,
    html: isUnlocked(story, c)
      ? chapterHtml(c)
      : `<h2>${escapeHtml(c.title)}</h2>\n<p>Este capítulo es de pago (${c.price} Dracmas). Desbloquéalo desde la ficha de la historia para seguir leyendo.</p>`,
  }));
}

export function storyContent(story: Story): ReflowContent {
  return reflowFromChapters(storyChapters(story));
}

/** Contenido del libro virtual de una historia (lo usa `openBookContent`). */
export function contentForMeta(meta: BookMeta): ReflowContent {
  const story = meta.storyId ? storyById(meta.storyId) : undefined;
  if (!story) throw new Error("Esta historia ya no está disponible.");
  return storyContent(story);
}

/** Crea (o actualiza) el libro virtual de la historia y devuelve su id. */
export async function ensureStoryBook(story: Story): Promise<string> {
  const id = lectiaBookId(story.id);
  const st = useStore.getState();
  const prev = st.books[id];
  const hasImage = isImgSrc(story.cover.image);
  const words = story.chapters.reduce((a, c) => a + c.words, 0);
  const author = authorOf(story.authorId)?.name ?? "";
  const patch: Partial<BookMeta> = {
    title: story.title,
    author,
    description: story.synopsis.slice(0, 1200),
    wordCount: words || undefined,
    chapterCount: story.chapters.length || undefined,
    hasCover: hasImage,
    language: "es",
  };
  if (hasImage && (!prev || !prev.hasCover || prev.coverRev === undefined)) {
    const blob = await (await fetch(story.cover.image!)).blob();
    await putCover(id, blob);
    patch.coverRev = Date.now();
  }
  if (prev) st.updateBook(id, patch);
  else {
    st.addBook({
      id,
      format: "html",
      fileName: id,
      fileSize: 0,
      addedAt: Date.now(),
      status: "unread",
      favorite: false,
      collections: [],
      readingMs: 0,
      storyId: story.id,
      ...patch,
    } as BookMeta);
  }
  return id;
}

/** Abre una historia de Lectia en el lector, en el capítulo pedido. */
export async function openStoryInReader(story: Story, chapter = 0, fraction = 0, replace = false) {
  const id = await ensureStoryBook(story);
  const st = useStore.getState();
  const b = st.books[id];
  const from = Math.max(0, Math.min(chapter, story.chapters.length - 1));
  // Solo se mueve la posición si se pidió un capítulo distinto del guardado (o es la primera vez).
  if (!b?.location || b.location.chapter !== from) {
    st.setLocation(id, { chapter: from, fraction, percent: story.chapters.length ? from / story.chapters.length : 0 });
  }
  st.updateBook(id, { lastOpenedAt: Date.now() });
  const { navigate } = await import("../lib/router");
  navigate({ name: "reader", bookId: id }, { replace });
}
