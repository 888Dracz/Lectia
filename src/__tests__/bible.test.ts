import { describe, expect, it } from "vitest";
import {
  emptyBible, emptyCharacter, findMentions, pathKm, relationGraphLayout, shortestRoute, STRUCTURES, WORLD_CATEGORIES,
  type Place, type MapPath, type Relation, type StoryBible,
} from "../platform/bible";

const place = (id: string, x: number, y: number, name = id): Place => ({ id, name, aliases: [], kind: "ciudad", x, y, region: "", description: "", climate: "", notes: "" });
const path = (id: string, from: string, to: string, km: number | null, mode: MapPath["mode"] = "pie"): MapPath => ({ id, from, to, km, mode, notes: "" });

describe("bible: mapa", () => {
  const b: StoryBible = {
    ...emptyBible(),
    kmPer100: 50,
    places: [place("a", 0, 0), place("b", 300, 400), place("c", 600, 400), place("d", 0, 700)],
    paths: [path("p1", "a", "b", null), path("p2", "b", "c", 100, "caballo"), path("p3", "a", "c", 900, "carro")],
  };

  it("pathKm usa km o la escala", () => {
    expect(pathKm(b, b.paths[0])).toBeCloseTo(250); // 500 unidades * 50/100
    expect(pathKm(b, b.paths[1])).toBe(100);
  });

  it("shortestRoute y días", () => {
    const r = shortestRoute(b, "a", "c")!;
    expect(r.placeIds).toEqual(["a", "b", "c"]);
    expect(r.km).toBeCloseTo(350);
    expect(r.days).toBeCloseTo(250 / 30 + 100 / 60);
    expect(shortestRoute(b, "a", "d")).toBeNull();
    expect(shortestRoute(b, "a", "a")!.km).toBe(0);
    expect(shortestRoute(b, "a", "zzz")).toBeNull();
  });

  it("magia no consume días", () => {
    const r = shortestRoute({ ...b, paths: [path("m", "a", "b", 500, "magia")] }, "a", "b")!;
    expect(r.days).toBe(0);
  });
});

describe("bible: menciones", () => {
  const b = emptyBible();
  b.characters = [{ ...emptyCharacter("c1", "Álvaro"), aliases: ["el Capitán"] }, emptyCharacter("c2", "Ana")];
  b.places = [place("p1", 0, 0, "Valdemar")];
  b.world = [{ id: "w1", category: "magia", title: "Aliento", aliases: [], emoji: "✨", body: "", tags: [], links: [] }];

  it("ignora tildes, mayúsculas y alias; palabra completa", () => {
    const m = findMentions("ALVARO llegó a valdemar. El capitán vio a Ana; Ananás no cuenta. Alvaro sonrió.", b);
    const get = (id: string) => m.find((x) => x.id === id)?.count;
    expect(get("c1")).toBe(3);
    expect(get("c2")).toBe(1);
    expect(get("p1")).toBe(1);
    expect(get("w1")).toBeUndefined();
    expect(m[0].id).toBe("c1");
    expect(m[0].kind).toBe("personaje");
  });

  it("texto vacío", () => {
    expect(findMentions("  ", b)).toEqual([]);
  });
});

describe("bible: grafo y plantillas", () => {
  const chars = ["a", "b", "c", "d", "e"].map((id) => emptyCharacter(id, id));
  const rels: Relation[] = [
    { id: "r1", from: "a", to: "b", type: "amistad", label: "" },
    { id: "r2", from: "b", to: "c", type: "familia", label: "" },
    { id: "r3", from: "c", to: "d", type: "enemistad", label: "" },
  ];

  it("layout determinista y dentro de los límites", () => {
    const l1 = relationGraphLayout(chars, rels, 400, 300);
    const l2 = relationGraphLayout(chars, rels, 400, 300);
    expect(l1).toEqual(l2);
    for (const c of chars) {
      expect(l1[c.id].x).toBeGreaterThanOrEqual(0);
      expect(l1[c.id].x).toBeLessThanOrEqual(400);
      expect(l1[c.id].y).toBeGreaterThanOrEqual(0);
      expect(l1[c.id].y).toBeLessThanOrEqual(300);
    }
    const pts = Object.values(l1);
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) expect(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)).toBeGreaterThan(5);
  });

  it("respeta posiciones fijadas", () => {
    const fixed = chars.map((c) => (c.id === "a" ? { ...c, gx: 50, gy: 60 } : c));
    expect(relationGraphLayout(fixed, rels, 400, 300).a).toEqual({ x: 50, y: 60 });
    expect(relationGraphLayout([], [], 400, 300)).toEqual({});
  });

  it("estructuras y categorías", () => {
    expect(STRUCTURES["tres-actos"].beats).toHaveLength(8);
    expect(STRUCTURES["viaje-heroe"].beats).toHaveLength(12);
    expect(STRUCTURES["save-the-cat"].beats).toHaveLength(15);
    expect(STRUCTURES.kishotenketsu.beats).toHaveLength(4);
    for (const s of Object.values(STRUCTURES)) for (const b of s.beats) expect(b.hint.length).toBeGreaterThan(5);
    for (const c of WORLD_CATEGORIES) expect(c.prompts.length).toBeGreaterThanOrEqual(3);
    expect(emptyBible().kmPer100).toBe(50);
    expect(emptyBible().structure).toBe("libre");
  });
});
