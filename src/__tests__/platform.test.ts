import { describe, expect, it } from "vitest";
import { parseHash, routeToHash, type Route } from "../lib/router";
import { SEED_STORIES } from "../platform/seed";
import { readerStats, referenceWpm, roleClass, speedPercentile, writerStats } from "../platform/stats";
import type { StoryProgress } from "../platform/types";

const stories = Object.fromEntries(SEED_STORIES.map((s) => [s.id, s]));
const prog = (storyId: string, patch: Partial<StoryProgress> = {}): StoryProgress => ({
  storyId, chapterIndex: 0, chapterFraction: 0, read: [], startedAt: 1, lastAt: 1, ms: 60000, words: 200, onRelease: 0, longSessions: 0, ...patch,
});

describe("rutas de la plataforma", () => {
  it("ida y vuelta", () => {
    const routes: Route[] = [
      { name: "home" }, { name: "story", id: "x" }, { name: "chapter", id: "x", index: 2 }, { name: "play", id: "y" },
      { name: "author", id: "a" }, { name: "shelf", tab: "history" }, { name: "shelf", tab: "lectia" }, { name: "library" },
      { name: "write" }, { name: "writeStory", id: "s" }, { name: "writeChapter", id: "s", chapterId: "c" }, { name: "me" }, { name: "wallet" },
      { name: "writeStory", id: "s", tab: "capitulos" }, { name: "writeStory", id: "s", tab: "reglas" }, { name: "writeStory", id: "s", tab: "personajes" },
      { name: "writeStory", id: "s", tab: "mundo" }, { name: "writeStory", id: "s", tab: "mapa" }, { name: "writeStory", id: "s", tab: "cronologia" },
      { name: "writeStory", id: "s", tab: "trama" },
      { name: "writeRoute", id: "s", chapterId: "cap 1" }, { name: "writeNode", id: "s", chapterId: "c1", nodeId: "n/1" },
      { name: "playtest", id: "s", chapterId: "c1" },
    ];
    for (const r of routes) expect(parseHash(routeToHash(r))).toEqual(r);
  });

  it("rutas del taller", () => {
    expect(routeToHash({ name: "writeStory", id: "s" })).toBe("#/escribir/s");
    expect(routeToHash({ name: "writeStory", id: "s", tab: "mapa" })).toBe("#/escribir/s/mapa");
    expect(routeToHash({ name: "writeRoute", id: "s", chapterId: "c" })).toBe("#/escribir/s/ruta/c");
    expect(routeToHash({ name: "writeNode", id: "s", chapterId: "c", nodeId: "n" })).toBe("#/escribir/s/ruta/c/n");
    expect(routeToHash({ name: "playtest", id: "s", chapterId: "c" })).toBe("#/escribir/s/probar/c");
    expect(parseHash("#/escribir/s/inexistente")).toEqual({ name: "writeStory", id: "s" });
  });
});

describe("estadísticas", () => {
  it("velocidad de referencia por edad", () => {
    expect(referenceWpm(30)).toBe(238);
    expect(referenceWpm(8)).toBeLessThan(referenceWpm(16));
    expect(speedPercentile(238, 30)).toBeCloseTo(0.5, 1);
    expect(speedPercentile(400, 30)).toBeGreaterThan(0.9);
    expect(speedPercentile(150, 9)).toBeGreaterThan(speedPercentile(150, 30));
  });

  it("lector: exigencia sube al abandonar temprano y apoyo al comentar", () => {
    const base = { age: 25, wpm: 250, stories, likedStories: [], commentsWritten: 0, interactions: {}, following: 0, donations: 0, localFinished: 0 };
    const picky = readerStats({ ...base, progress: SEED_STORIES.slice(0, 4).map((s) => prog(s.id, { chapterFraction: 0.1 })) });
    const fan = readerStats({ ...base, commentsWritten: 12, following: 4, donations: 3, likedStories: SEED_STORIES.map((s) => s.id), progress: [prog(SEED_STORIES[0].id, { onRelease: 5, read: SEED_STORIES[0].chapters.slice(0, 2).map((c) => c.id) })] });
    const get = (a: ReturnType<typeof readerStats>, id: string) => a.find((x) => x.id === id)!.value;
    expect(get(picky, "demand")).toBeGreaterThan(get(fan, "demand"));
    expect(get(fan, "support")).toBeGreaterThan(get(picky, "support"));
    expect(picky).toHaveLength(5);
    for (const a of [...picky, ...fan]) expect(a.value).toBeGreaterThanOrEqual(0), expect(a.value).toBeLessThanOrEqual(100);
  });

  it("escritor: seis ejes y clase según el dominante", () => {
    const now = Date.now();
    const axes = writerStats({ publishDates: [0, 7, 14, 21, 28].map((d) => now - d * 86400000), wordsPublished: 40000, reads: 100000, followers: 5000, likes: 9000, comments: 800, retention: 0.6, earned: 300 }, now);
    expect(axes).toHaveLength(6);
    expect(axes.find((a) => a.id === "constancy")!.value).toBeGreaterThan(50);
    expect(roleClass(axes, true).name).not.toBe("Escritor novato");
    expect(roleClass(writerStats({ publishDates: [], wordsPublished: 0, reads: 0, followers: 0, likes: 0, comments: 0, retention: 0, earned: 0 }), true).name).toBe("Escritor novato");
  });
});
