import { describe, expect, it } from "vitest";
import {
  allocate, blankChapter, canPublish, choiceStates, choose, designOf, enterNode, finishAllocation, GAME_TEMPLATES, interpolate, needsAllocation,
  newGame, nextChapter, nodeStatus, routeLayout, slugId, statValue, useItem, validateChapter, validateRules,
  type Choice, type GameDesign, type GChapter, type GNode, type StatDef,
} from "../platform/gamebook";
import { SEED_STORIES } from "../platform/seed";

const st = (p: Partial<StatDef> & { id: string }): StatDef => ({
  name: p.id, icon: "⭐", description: "", kind: "numero", initial: "0", min: "", max: "", derived: "", visible: true, assignable: false, group: "", ...p,
});
const ch = (id: string, to: string, p: Partial<Choice> = {}): Choice => ({ id, label: id, to, condition: "", whenLocked: "ocultar", effects: [], once: false, check: null, ...p });
const nd = (id: string, choices: Choice[] = [], p: Partial<GNode> = {}): GNode => ({ id, title: id, body: `Texto de ${id}`, effects: [], choices, type: "normal", ending: null, ...p });
const chapter = (nodes: GNode[], p: Partial<GChapter> = {}): GChapter => ({ id: "c1", title: "Uno", intro: "", start: nodes[0].id, nodes, published: false, publishedAt: null, ...p });
const design = (chapters: GChapter[], extra: Partial<GameDesign> = {}): GameDesign => ({ stats: [], skills: [], items: [], chapters, startPoints: 0, ...extra });
const r0 = () => 0.5;

describe("motor: estadísticas", () => {
  const d = design([chapter([nd("a", [], { type: "final" })], { published: true })], {
    stats: [
      st({ id: "vida", initial: "vida_max", min: "0", max: "vida_max" }),
      st({ id: "vida_max", derived: "10 + resistencia * 2" }),
      st({ id: "resistencia", initial: "3", min: "0", max: "10", assignable: true }),
      st({ id: "ataque", derived: "1 + fuerza / 2" }),
      st({ id: "fuerza", initial: "4" }),
      st({ id: "dinero", initial: "5", min: "0" }),
    ],
    skills: [{ id: "bruto", name: "Bruto", icon: "💪", description: "", visible: true, modifiers: [{ stat: "fuerza", value: "2" }] }],
    items: [
      { id: "espada", name: "Espada", icon: "🗡️", category: "arma", description: "", modifiers: [{ stat: "ataque", value: "1" }], consumable: false, useEffects: [], visible: true },
      { id: "pocima", name: "Pócima", icon: "🧪", category: "pocima", description: "", modifiers: [], consumable: true, useEffects: [{ kind: "stat", stat: "vida", op: "sumar", value: "10" }], visible: true },
    ],
  });

  it("newGame resuelve dependencias entre fórmulas iniciales", () => {
    const s = newGame(d, r0);
    expect(s.vars.resistencia).toBe(3);
    expect(s.vars.vida).toBe(16); // vida_max = 10 + 3*2
    expect(statValue(d, s, "vida_max")).toBe(16);
    expect(statValue(d, s, "ataque")).toBe(3);
  });

  it("derivadas + modificadores de habilidades y objetos", () => {
    let s = newGame(d, r0);
    s = { ...s, skills: ["bruto"], items: { espada: 1 } };
    expect(statValue(d, s, "fuerza")).toBe(6);
    expect(statValue(d, s, "ataque")).toBe(5); // 1 + 6/2 + 1
    s = { ...s, items: { espada: 0 } };
    expect(statValue(d, s, "ataque")).toBe(4);
  });

  it("min/max y tarjeta de máximo", () => {
    const s0 = newGame(d, r0);
    const node = nd("x", [], { effects: [{ kind: "stat", stat: "vida", op: "sumar", value: "5" }, { kind: "stat", stat: "dinero", op: "sumar", value: "-9" }, { kind: "stat", stat: "dinero", op: "sumar", value: "50" }] });
    const dd = { ...d, chapters: [chapter([node], { published: true })] };
    const r = enterNode(dd, s0, "c1", "x", r0);
    expect(r.state.vars.vida).toBe(16);
    expect(r.cards.map((c) => c.text)).toEqual(["Tu vida ya está al máximo", "Has perdido 5 dinero", "Has ganado 50 dinero"]);
    expect(r.state.vars.dinero).toBe(50);
    expect(r.state.visited).toContain("c1/x");
  });

  it("no aplica efectos a derivadas", () => {
    const node = nd("x", [], { effects: [{ kind: "stat", stat: "ataque", op: "sumar", value: "5" }] });
    const dd = { ...d, chapters: [chapter([node])] };
    const r = enterNode(dd, newGame(dd, r0), "c1", "x", r0);
    expect(r.cards).toEqual([]);
    expect(r.state.vars.ataque).toBeUndefined();
  });

  it("habilidades y objetos: tarjetas y ocultos sin tarjeta", () => {
    const dd = { ...d, skills: [...d.skills, { id: "oculta", name: "Oculta", icon: "?", description: "", visible: false, modifiers: [] }] };
    const node = nd("x", [], { effects: [{ kind: "skill", id: "bruto", remove: false }, { kind: "skill", id: "oculta", remove: false }, { kind: "item", id: "espada", qty: 1 }] });
    const d2 = { ...dd, chapters: [chapter([node])] };
    const r = enterNode(d2, newGame(d2, r0), "c1", "x", r0);
    expect(r.cards.map((c) => c.text)).toEqual(["Has aprendido «Bruto»", "Has obtenido Espada"]);
    expect(r.state.skills).toEqual(["bruto", "oculta"]);
  });

  it("useItem consume y aplica efectos", () => {
    let s = newGame(d, r0);
    s = { ...s, vars: { ...s.vars, vida: 2 }, items: { pocima: 1 } };
    const r = useItem(d, s, "pocima", r0);
    expect(r.state.vars.vida).toBe(12);
    expect(r.state.items.pocima).toBe(0);
    expect(r.cards[0].text).toBe("Has usado Pócima");
    expect(useItem(d, r.state, "pocima", r0).state).toBe(r.state);
  });

  it("allocate respeta puntos y máximos", () => {
    const dd = { ...d, startPoints: 2 };
    let s = newGame(dd, r0);
    expect(s.pointsLeft).toBe(2);
    expect(needsAllocation(dd, s)).toBe(true);
    s = allocate(dd, s, "resistencia", 1);
    s = allocate(dd, s, "resistencia", 1);
    s = allocate(dd, s, "resistencia", 1);
    expect(s.vars.resistencia).toBe(5);
    expect(s.pointsLeft).toBe(0);
    s = allocate(dd, s, "resistencia", -1);
    expect(s.pointsLeft).toBe(1);
    expect(allocate(dd, s, "resistencia", -5)).toBe(s);
    expect(allocate(dd, s, "fuerza", 1)).toBe(s); // no asignable
    const done = finishAllocation(dd, s, r0).state;
    expect(needsAllocation(dd, done)).toBe(false);
  });

  it("interpolate", () => {
    const s = newGame(d, r0);
    expect(interpolate("Tienes {vida} de vida y {nada}.", d, s)).toBe("Tienes 16 de vida y {nada}.");
    expect(interpolate("sin llaves", d, s)).toBe("sin llaves");
  });
});

describe("motor: opciones", () => {
  const d = design(
    [
      chapter(
        [
          nd("a", [
            ch("o1", "b", { condition: "fuerza >= 5", whenLocked: "bloquear" }),
            ch("o2", "b", { condition: "fuerza >= 5", whenLocked: "ocultar" }),
            ch("o3", "b", { once: true, effects: [{ kind: "stat", stat: "dinero", op: "sumar", value: "-3" }] }),
            ch("o4", "b", { check: { formula: "dado(1,20) + fuerza >= 12", failTo: "c", label: "Fuerza" } }),
          ]),
          nd("b", [], { type: "final", ending: "bueno" }),
          nd("c", [], { type: "final", ending: "malo" }),
        ],
        { published: true }
      ),
    ],
    { stats: [st({ id: "fuerza", initial: "4" }), st({ id: "dinero", initial: "10", min: "0" })] }
  );

  it("choiceStates: disponible, bloqueada y oculta", () => {
    const s = enterNode(d, newGame(d, r0), "c1", "a", r0).state;
    const cs = choiceStates(d, s, r0);
    expect(cs.map((c) => [c.choice.id, c.available, c.visible])).toEqual([
      ["o1", false, true],
      ["o2", false, false],
      ["o3", true, true],
      ["o4", true, true],
    ]);
    expect(choose(d, s, "o1", r0).state).toBe(s);
  });

  it("once desaparece tras elegirla y paga su efecto", () => {
    const s = enterNode(d, newGame(d, r0), "c1", "a", r0).state;
    const r = choose(d, s, "o3", r0);
    expect(r.state.vars.dinero).toBe(7);
    expect(r.state.nodeId).toBe("b");
    expect(r.cards[0].text).toBe("Has perdido 3 dinero");
    expect(r.state.endings).toEqual(["c1/b"]);
    const back = enterNode(d, r.state, "c1", "a", r0).state;
    expect(choiceStates(d, back, r0).find((c) => c.choice.id === "o3")!.visible).toBe(false);
  });

  it("tirada: éxito y fallo con rng fijo", () => {
    const s = enterNode(d, newGame(d, r0), "c1", "a", r0).state;
    // dado(1,20) con rng 0.99 = 20; 20 + 4 >= 12
    const ok = choose(d, s, "o4", () => 0.99);
    expect(ok.roll).toMatchObject({ success: true, total: 24, target: 12, op: ">=", dice: [20] });
    expect(ok.state.nodeId).toBe("b");
    // rng 0 = 1; 1 + 4 < 12
    const bad = choose(d, s, "o4", () => 0);
    expect(bad.roll).toMatchObject({ success: false, total: 5, dice: [1] });
    expect(bad.state.nodeId).toBe("c");
  });

  it("nextChapter y salida", () => {
    const dd = design([chapter([nd("a", [], { type: "salida" })], { published: true }), { ...chapter([nd("z")]), id: "c2" }]);
    const s = newGame(dd, r0);
    expect(nextChapter(dd, s)).toBeNull();
    expect(nextChapter(dd, s, true)).toBe("c2");
    dd.chapters[1].published = true;
    expect(nextChapter(dd, s)).toBe("c2");
  });
});

describe("validación", () => {
  const stats = [st({ id: "fuerza", initial: "3" }), st({ id: "ataque", derived: "fuerza" })];
  const codes = (d: GameDesign) => validateChapter(d, "c1").map((i) => `${i.level}:${i.nodeId}:${i.code}`);

  it("capítulo correcto", () => {
    const d = design([chapter([nd("a", [ch("o", "b")]), nd("b", [], { type: "final", ending: "neutral" })])], { stats });
    expect(validateChapter(d, "c1")).toEqual([]);
    expect(canPublish(d, "c1").ok).toBe(true);
  });

  it("ruta abierta", () => {
    const d = design([chapter([nd("a", [ch("o", "b")]), nd("b")])]);
    expect(codes(d)).toContain("error:b:abierta");
    expect(nodeStatus(d, "c1", "b")).toBe("abierta");
    expect(canPublish(d, "c1").ok).toBe(false);
  });

  it("enlace roto y destino vacío", () => {
    const d = design([chapter([nd("a", [ch("o", "zzz"), ch("p", "")]), nd("b", [], { type: "final" })])]);
    const c = codes(d);
    expect(c.filter((x) => x === "error:a:destino")).toHaveLength(2);
    expect(nodeStatus(d, "c1", "a")).toBe("rota");
  });

  it("sección huérfana y bucle sin salida", () => {
    const d = design([chapter([nd("a", [ch("o", "b"), ch("o2", "e")]), nd("b", [ch("x", "c")]), nd("c", [ch("y", "b")]), nd("e", [], { type: "final" }), nd("sola", [], { type: "final" })])]);
    const c = codes(d);
    expect(c).toContain("error:sola:huerfana");
    expect(c).toContain("error:b:bucle");
    expect(c).toContain("error:c:bucle");
    expect(nodeStatus(d, "c1", "sola")).toBe("huerfana");
    expect(nodeStatus(d, "c1", "a")).toBe("inicio");
    expect(nodeStatus(d, "c1", "e")).toBe("final");
  });

  it("sin ningún final", () => {
    const d = design([chapter([nd("a", [ch("o", "a")])])]);
    expect(codes(d)).toContain("error:null:sin_final");
  });

  it("fórmula con estadística inexistente y efecto sobre derivada", () => {
    const d = design(
      [chapter([nd("a", [ch("o", "b", { condition: "fuersa > 2" }), ch("p", "b", { effects: [{ kind: "stat", stat: "ataque", op: "sumar", value: "1" }] })], { effects: [{ kind: "item", id: "nada", qty: 1 }] }), nd("b", [], { type: "final" })])],
      { stats }
    );
    const issues = validateChapter(d, "c1");
    expect(issues.some((i) => i.text.includes("No existe la estadística «fuersa»"))).toBe(true);
    expect(issues.some((i) => i.text.includes("se calcula sola"))).toBe(true);
    expect(issues.some((i) => i.text.includes("no existe el objeto"))).toBe(true);
    expect(nodeStatus(d, "c1", "a")).toBe("rota");
  });

  it("tirada sin destino de fallo", () => {
    const d = design([chapter([nd("a", [ch("o", "b", { check: { formula: "dado(1,6) > 3", failTo: "", label: "" } })]), nd("b", [], { type: "final" })])]);
    expect(codes(d)).toContain("error:a:destino");
  });

  it("avisos: sin texto y sin opciones disponibles al inicio", () => {
    const d = design([chapter([nd("a", [ch("o", "b", { condition: "fuerza > 10" })], { body: "" }), nd("b", [], { type: "final" })])], { stats });
    const issues = validateChapter(d, "c1");
    expect(issues.filter((i) => i.level === "aviso").map((i) => i.code).sort()).toEqual(["condicion", "texto"]);
    expect(issues.some((i) => i.level === "error")).toBe(false);
  });

  it("los capítulos se publican en orden", () => {
    const ok = (id: string) => ({ ...chapter([nd("a", [ch("o", "b")]), nd("b", [], { type: "final" })]), id });
    const d = design([ok("c1"), ok("c2"), ok("c3")]);
    expect(canPublish(d, "c2").ok).toBe(false);
    expect(canPublish(d, "c2").reason).toMatch(/Publica primero/);
    d.chapters[0].published = true;
    expect(canPublish(d, "c2").ok).toBe(true);
    expect(canPublish(d, "c3").ok).toBe(false);
  });

  it("validateRules: duplicados, fórmulas y ciclos", () => {
    const d = design([], {
      stats: [st({ id: "a", derived: "b + 1" }), st({ id: "b", derived: "a + 1" }), st({ id: "a" }), st({ id: "c", initial: "zzz + 1" }), st({ id: "dado" })],
    });
    const t = validateRules(d).map((i) => i.text);
    expect(t.some((x) => x.includes("Id repetido"))).toBe(true);
    expect(t.some((x) => x.includes("Dependencia circular"))).toBe(true);
    expect(t.some((x) => x.includes("zzz"))).toBe(true);
    expect(t.some((x) => x.includes("reservada"))).toBe(true);
    const good = design([], { stats: [st({ id: "a", derived: "b + 1" }), st({ id: "b" })] });
    expect(validateRules(good)).toEqual([]);
  });
});

describe("plantillas y utilidades", () => {
  it("slugId", () => {
    expect(slugId("Fuerza")).toBe("fuerza");
    expect(slugId("Vida máxima")).toBe("vida_maxima");
    expect(slugId("Fuerza", ["fuerza"])).toBe("fuerza_2");
    expect(slugId("dado")).toBe("dado_x");
    expect(slugId("3 llaves")).toBe("e_3_llaves");
    expect(slugId("¡¡")).toBe("x");
  });

  it("cada plantilla es válida y arranca", () => {
    for (const id of ["vacia", "aventura", "misterio", "romance"] as const) {
      const d = GAME_TEMPLATES[id]();
      d.chapters = [blankChapter("Capítulo 1")];
      expect(validateRules(d).filter((i) => i.level === "error"), id).toEqual([]);
      const s = newGame(d, r0);
      expect(s.chapterId).toBe(d.chapters[0].id);
    }
    const a = GAME_TEMPLATES.aventura();
    const s = newGame(a, r0);
    expect(s.vars.vida).toBe(statValue(a, s, "vida_max"));
    expect(s.pointsLeft).toBe(6);
  });

  it("designOf convierte los bookgames de ejemplo y pasan la validación", () => {
    const games = SEED_STORIES.filter((s) => s.kind === "bookgame");
    expect(games.length).toBeGreaterThanOrEqual(2);
    for (const g of games) {
      const d = designOf(g);
      expect(designOf(g)).toBe(d);
      expect(d.chapters).toHaveLength(1);
      expect(d.chapters[0].published).toBe(true);
      expect(d.chapters[0].nodes).toHaveLength(g.nodes!.length);
      expect(validateChapter(d, d.chapters[0].id).filter((i) => i.level === "error"), g.title).toEqual([]);
      expect(canPublish({ ...d, chapters: [{ ...d.chapters[0], published: false }] }, d.chapters[0].id).ok).toBe(true);
      // Se puede jugar de principio a fin.
      let s = enterNode(d, newGame(d, r0), d.chapters[0].id, d.chapters[0].start, r0).state;
      for (let i = 0; i < 20 && !s.endings.length; i++) {
        const first = choiceStates(d, s, r0).find((c) => c.available)!;
        s = choose(d, s, first.choice.id, r0).state;
      }
      expect(s.endings.length).toBe(1);
    }
    expect(designOf({ nodes: undefined, game: undefined, createdAt: 0 }).chapters).toEqual([]);
  });

  it("routeLayout: capas, sueltas y vueltas atrás", () => {
    const c = chapter([nd("a", [ch("o1", "b"), ch("o2", "c")]), nd("b", [ch("x", "a", { check: { formula: "1", failTo: "c", label: "" } })]), nd("c", [], { type: "final" }), nd("sola")]);
    const l = routeLayout(c);
    expect(l.pos.a.row).toBe(0);
    expect(l.pos.b.row).toBe(1);
    expect(l.pos.c.row).toBe(1);
    expect(l.pos.sola.row).toBe(2);
    expect(l.looseRow).toBe(2);
    expect(l.pos.b.x).not.toBe(l.pos.c.x);
    const back = l.edges.find((e) => e.from === "b" && e.to === "a")!;
    expect(back.back).toBe(true);
    expect(l.edges.find((e) => e.from === "b" && e.to === "c")!.kind).toBe("fallo");
    expect(l.edges.find((e) => e.from === "a" && e.to === "b")!.back).toBe(false);
  });
});
