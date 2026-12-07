import { beforeEach, describe, expect, it } from "vitest";
import { parseHash, routeToHash } from "../lib/router";
import { GENRES } from "../platform/seed";
import {
  addPart,
  bestRanks,
  canSetPrices,
  chaptersByPart,
  createAccount,
  createStory,
  decideMonetization,
  rankInGenre,
  requestMonetization,
  saveChapter,
  searchCatalog,
  setChapterPart,
  setChapterPrice,
  setChapterPublished,
  setStoryPublished,
  similarStories,
  storyById,
  topStories,
  usePlatform,
} from "../platform/store";
import { chapterHtml } from "../books/lectia";

const cover = { from: "#000", to: "#fff", emoji: "book-open", style: "serif" as const };
const words = (n: number) => Array.from({ length: n }, () => "palabra").join(" ");

beforeEach(() => {
  usePlatform.setState({ myStories: [], account: null });
  createAccount({ name: "Ana", username: "ana", role: "writer", birthYear: null, avatar: "book", color: "#f2b544" });
});

describe("géneros y tops", () => {
  it("el buscador encuentra el género y la ruta ida y vuelta", () => {
    const res = searchCatalog("drama");
    expect(res.genres.map((g) => g.id)).toContain("drama");
    expect(searchCatalog("dráma").genres.length).toBe(1);
    expect(parseHash(routeToHash({ name: "genre", id: "drama" }))).toEqual({ name: "genre", id: "drama" });
  });

  it("el top de un género está ordenado y da la posición", () => {
    const list = topStories("romance", "book");
    expect(list.length).toBeGreaterThan(1);
    expect(list.every((s) => s.genres.includes("romance"))).toBe(true);
    expect(rankInGenre(list[0], "romance")).toBe(1);
    expect(rankInGenre(list[1], "romance")).toBe(2);
    expect(bestRanks(list[0])[0].rank).toBeGreaterThan(0);
    expect(GENRES.some((g) => g.id === "romance")).toBe(true);
  });

  it("libros parecidos comparten género y no incluyen al mismo", () => {
    const base = topStories(null, "book")[0];
    const sim = similarStories(base);
    expect(sim.every((s) => s.id !== base.id && s.kind === base.kind)).toBe(true);
  });
});

describe("partes y monetización", () => {
  const make = () => {
    const s = createStory({ title: "Libro", synopsis: "", genres: ["drama"], tags: [], cover, mature: false });
    for (let i = 0; i < 3; i++) saveChapter(s.id, { id: `c${i}`, title: `Cap ${i + 1}`, body: words(1100), price: 0, draft: false });
    setStoryPublished(s.id, true);
    return s.id;
  };

  it("agrupa capítulos por parte", () => {
    const id = make();
    const p = addPart(id, "Parte 1");
    setChapterPart(id, "c1", p);
    const groups = chaptersByPart(storyById(id)!);
    expect(groups[0].part).toBeNull();
    expect(groups[1].items.map((x) => x.chapter.id)).toEqual(["c1"]);
  });

  it("sin aprobación no se pueden poner precios", () => {
    const id = make();
    expect(canSetPrices(storyById(id)!)).toBe(false);
    expect(setChapterPrice(id, "c0", 10)).toBe(false);
    expect(requestMonetization(id, "hola")).toBe(true);
    expect(setChapterPrice(id, "c0", 10)).toBe(false);
    decideMonetization(id, true, "");
    expect(setChapterPrice(id, "c0", 10)).toBe(true);
    expect(storyById(id)!.chapters[0].price).toBe(10);
  });

  it("pide requisitos mínimos antes de solicitar", () => {
    const s = createStory({ title: "Corto", synopsis: "", genres: ["drama"], tags: [], cover, mature: false });
    saveChapter(s.id, { id: "c", title: "Uno", body: "poco", price: 0, draft: false });
    setChapterPublished(s.id, "c", true);
    expect(requestMonetization(s.id, "")).toBe(false);
  });
});

describe("imágenes en capítulos", () => {
  it("coloca la imagen donde está la marca y descarta marcas sin imagen", () => {
    const html = chapterHtml({ id: "c", title: "T", body: "Hola\n\n[[img:a]]\n\n[[img:zzz]]\n\nAdiós", price: 0, publishedAt: 0, words: 2, images: { a: "data:image/jpeg;base64,AAA" } });
    expect(html).toContain('<img src="data:image/jpeg;base64,AAA"');
    expect(html).not.toContain("zzz");
    expect(html).toContain("<p>Adiós</p>");
  });
});
