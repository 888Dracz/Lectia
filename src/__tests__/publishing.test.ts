import { beforeEach, describe, expect, it } from "vitest";
import { blankChapter } from "../platform/gamebook";
import { hashPassword, passwordProblem, verifyPassword } from "../platform/security";
import {
  allStories,
  createAccount,
  createStory,
  deleteGameChapter,
  saveChapter,
  setChapterPublished,
  setStoryPublished,
  storyById,
  unpublishGameChapter,
  updateGame,
  usePlatform,
} from "../platform/store";

const cover = { from: "#000", to: "#fff", emoji: "📖", style: "serif" as const };

beforeEach(() => {
  usePlatform.setState({ myStories: [], account: null });
  createAccount({ name: "Ana", username: "ana", role: "writer", birthYear: null, avatar: "📚", color: "#f2b544" });
});

describe("contraseña", () => {
  it("guarda un hash verificable y rechaza la incorrecta", async () => {
    const rec = await hashPassword("secreta123");
    expect(rec.hash).not.toContain("secreta");
    expect(await verifyPassword("secreta123", rec)).toBe(true);
    expect(await verifyPassword("otra", rec)).toBe(false);
    expect(passwordProblem("abc")).toMatch(/al menos/);
    expect(passwordProblem("abcdef12", "abcdef13")).toMatch(/no coinciden/);
    expect(passwordProblem("abcdef12", "abcdef12")).toBeNull();
    expect(passwordProblem("abcdefgh")).toMatch(/letras y números/);
  });
});

describe("capítulos de novela", () => {
  it("nacen como borrador, se publican y se despublican; los lectores solo ven los publicados", () => {
    const s = createStory({ title: "N", synopsis: "", genres: ["drama"], tags: [], cover, mature: false });
    saveChapter(s.id, { id: "c1", title: "Uno", body: "hola mundo", price: 0 });
    saveChapter(s.id, { id: "c2", title: "Dos", body: "adiós mundo", price: 0 });
    expect(storyById(s.id)!.chapters).toHaveLength(0);
    setChapterPublished(s.id, "c1", true);
    setChapterPublished(s.id, "c2", true);
    setStoryPublished(s.id, true);
    expect(allStories().find((x) => x.id === s.id)!.chapters.map((c) => c.id)).toEqual(["c1", "c2"]);
    setChapterPublished(s.id, "c1", false);
    expect(storyById(s.id)!.chapters.map((c) => c.id)).toEqual(["c2"]);
    // El autoguardado no cambia el estado de publicación.
    saveChapter(s.id, { id: "c2", title: "Dos", body: "otro texto", price: 0 });
    expect(storyById(s.id)!.chapters.map((c) => c.id)).toEqual(["c2"]);
    // Sin capítulos publicados la historia vuelve a borrador.
    setChapterPublished(s.id, "c2", false);
    expect(usePlatform.getState().myStories[0].draft).toBe(true);
  });
});

describe("capítulos de bookgame", () => {
  const setup = () => {
    const s = createStory({ title: "B", synopsis: "", genres: ["fantasia"], tags: [], cover, mature: false, kind: "bookgame", template: "vacia" });
    const mk = (title: string) => {
      const ch = blankChapter(title);
      ch.nodes[0].type = "final";
      ch.nodes[0].ending = "bueno";
      ch.nodes[0].body = "Fin";
      return ch;
    };
    updateGame(s.id, (g) => ({ ...g, chapters: [mk("Uno"), mk("Dos"), mk("Tres")].map((c, i) => ({ ...c, published: i < 2, publishedAt: i < 2 ? 1 : null })) }));
    return { s, chapters: usePlatform.getState().myStories[0].game!.chapters };
  };

  it("solo se despublica el último capítulo publicado", () => {
    const { s, chapters } = setup();
    expect(unpublishGameChapter(s.id, chapters[0].id)).toBe(false);
    expect(unpublishGameChapter(s.id, chapters[1].id)).toBe(true);
    expect(usePlatform.getState().myStories[0].game!.chapters.map((c) => c.published)).toEqual([true, false, false]);
  });

  it("solo se elimina el último capítulo", () => {
    const { s, chapters } = setup();
    expect(deleteGameChapter(s.id, chapters[1].id)).toBe(false);
    expect(deleteGameChapter(s.id, chapters[2].id)).toBe(true);
    expect(usePlatform.getState().myStories[0].game!.chapters).toHaveLength(2);
  });
});
