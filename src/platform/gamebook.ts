// Bookgames: diseño (reglas y capítulos con secciones), motor de juego puro,
// validación y disposición del mapa de ruta. Sin React ni almacenamiento.
import { checkFormula, evaluate, parseFormula, RESERVED_WORDS, type Ast, type EvalCtx, type Refs } from "./formula";
import type { Story } from "./types";

// --- Tipos de diseño -----------------------------------------------------------

export interface StatDef {
  /** Nombre de variable (ascii: minúsculas, números y _), único y no reservado. */
  id: string;
  name: string;
  icon: string;
  description: string;
  /** "par" = opuesto 0..100 (ej. Valiente ↔ Prudente). */
  kind: "numero" | "bandera" | "par";
  pairLabel?: string;
  /** Fórmula (puede usar estadísticas anteriores). */
  initial: string;
  /** Fórmulas; "" = sin límite (par: 0..100 fijo). */
  min: string;
  max: string;
  /** "" o fórmula: valor calculado siempre; no se modifica con efectos. */
  derived: string;
  visible: boolean;
  assignable: boolean;
  group: string;
}
export interface Modifier {
  stat: string;
  value: string;
}
export interface SkillDef {
  id: string;
  name: string;
  icon: string;
  description: string;
  visible: boolean;
  modifiers: Modifier[];
}
export type ItemCategory = "arma" | "defensa" | "pocima" | "llave" | "tesoro" | "otro";
export interface ItemDef {
  id: string;
  name: string;
  icon: string;
  category: ItemCategory;
  description: string;
  modifiers: Modifier[];
  consumable: boolean;
  useEffects: Effect[];
  visible: boolean;
}
export type Effect =
  | { kind: "stat"; stat: string; op: "sumar" | "fijar" | "justo"; value: string }
  | { kind: "skill"; id: string; remove: boolean }
  | { kind: "item"; id: string; qty: number }
  | { kind: "nota"; text: string };
export interface Choice {
  id: string;
  label: string;
  /** Id de sección del mismo capítulo. */
  to: string;
  condition: string;
  whenLocked: "ocultar" | "bloquear";
  effects: Effect[];
  once: boolean;
  check: null | { formula: string; failTo: string; label: string };
}
export type NodeType = "normal" | "final" | "salida";
export type EndingTone = "bueno" | "malo" | "neutral";
export interface GNode {
  id: string;
  title: string;
  body: string;
  effects: Effect[];
  choices: Choice[];
  type: NodeType;
  ending: EndingTone | null;
  /** Ilustración opcional de la sección (imagen reducida). */
  image?: string;
}
export interface GChapter {
  id: string;
  title: string;
  intro: string;
  start: string;
  nodes: GNode[];
  published: boolean;
  publishedAt: number | null;
}
export interface GameDesign {
  stats: StatDef[];
  skills: SkillDef[];
  items: ItemDef[];
  chapters: GChapter[];
  startPoints: number;
}

export const ITEM_CATEGORIES: Record<ItemCategory, { label: string; emoji: string }> = {
  arma: { label: "Armas", emoji: "sword" },
  defensa: { label: "Defensa", emoji: "shield" },
  pocima: { label: "Pócimas", emoji: "flask-conical" },
  llave: { label: "Llaves", emoji: "key" },
  tesoro: { label: "Tesoros", emoji: "gem" },
  otro: { label: "Otros", emoji: "backpack" },
};

// --- Ids y plantillas ----------------------------------------------------------

/** Genera un id de variable: sin tildes, minúsculas, `_`, único y no reservado. */
export function slugId(name: string, taken: Iterable<string> = []): string {
  const used = new Set(taken);
  let base = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!base) base = "x";
  if (/^[0-9]/.test(base)) base = `e_${base}`;
  if (RESERVED_WORDS.includes(base)) base = `${base}_x`;
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}_${n}`;
  return id;
}

export const ID_PATTERN = /^[a-z_][a-z0-9_]*$/;

let idCounter = 0;
/** Id corto para secciones y opciones (único dentro de la sesión y el capítulo). */
export function shortId(prefix = ""): string {
  idCounter++;
  return `${prefix}${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 6)}${idCounter.toString(36)}`;
}

export function blankNode(id: string = shortId("s-"), title = ""): GNode {
  return { id, title, body: "", effects: [], choices: [], type: "normal", ending: null };
}

export function blankChoice(to = ""): Choice {
  return { id: shortId("o-"), label: "", to, condition: "", whenLocked: "ocultar", effects: [], once: false, check: null };
}

export function blankChapter(title: string, id: string = shortId("cap-")): GChapter {
  const first = blankNode(shortId("s-"), "Inicio");
  return { id, title, intro: "", start: first.id, nodes: [first], published: false, publishedAt: null };
}

const stat = (s: Partial<StatDef> & Pick<StatDef, "id" | "name" | "icon">): StatDef => ({
  description: "", kind: "numero", initial: "0", min: "", max: "", derived: "", visible: true, assignable: false, group: "", ...s,
});

export type TemplateId = "vacia" | "aventura" | "misterio" | "romance";

export const TEMPLATE_INFO: { id: TemplateId; name: string; emoji: string; description: string }[] = [
  { id: "vacia", name: "Vacía", emoji: "file-text", description: "Sin reglas. Ideal si solo quieres ramificar el relato y añadir estadísticas más adelante." },
  { id: "aventura", name: "Aventura", emoji: "swords", description: "Vida, Fuerza, Agilidad, Resistencia, Inteligencia, Percepción, Carisma y Dinero, con puntos para repartir, ataque y defensa calculados, una espada y una pócima." },
  { id: "misterio", name: "Misterio", emoji: "search", description: "Cordura, Pistas y una Sospecha oculta que sube en silencio. Incluye cuaderno, linterna y un don de investigación." },
  { id: "romance", name: "Romance", emoji: "heart", description: "Pares opuestos (Audaz ↔ Prudente, Corazón ↔ Razón) y Afinidad con dos personajes que puedes renombrar." },
];

export const GAME_TEMPLATES: Record<TemplateId, () => GameDesign> = {
  vacia: () => ({ stats: [], skills: [], items: [], chapters: [], startPoints: 0 }),
  aventura: () => ({
    startPoints: 6,
    chapters: [],
    stats: [
      stat({ id: "vida", name: "Vida", icon: "heart", description: "Cuánto daño puedes aguantar. Si llega a 0, la aventura termina.", initial: "vida_max", min: "0", max: "vida_max", group: "Recursos" }),
      stat({ id: "vida_max", name: "Vida máxima", icon: "heart-pulse", description: "Tope de tu Vida: crece con la Resistencia.", derived: "10 + resistencia * 2", visible: false, group: "Recursos" }),
      stat({ id: "fuerza", name: "Fuerza", icon: "dumbbell", description: "Potencia física: golpear, empujar, cargar.", initial: "1", min: "0", max: "10", assignable: true, group: "Atributos" }),
      stat({ id: "agilidad", name: "Agilidad", icon: "activity", description: "Reflejos, equilibrio y sigilo.", initial: "1", min: "0", max: "10", assignable: true, group: "Atributos" }),
      stat({ id: "resistencia", name: "Resistencia", icon: "shield", description: "Aguante ante el dolor, el frío y el cansancio. Sube tu Vida máxima.", initial: "1", min: "0", max: "10", assignable: true, group: "Atributos" }),
      stat({ id: "inteligencia", name: "Inteligencia", icon: "brain", description: "Ingenio para resolver acertijos y entender mecanismos.", initial: "1", min: "0", max: "10", assignable: true, group: "Atributos" }),
      stat({ id: "percepcion", name: "Percepción", icon: "eye", description: "Notar detalles, trampas y mentiras.", initial: "1", min: "0", max: "10", assignable: true, group: "Atributos" }),
      stat({ id: "carisma", name: "Carisma", icon: "megaphone", description: "Persuadir, intimidar o caer bien.", initial: "1", min: "0", max: "10", assignable: true, group: "Atributos" }),
      stat({ id: "dinero", name: "Dinero", icon: "coins", description: "Monedas para comprar o sobornar.", initial: "10", min: "0", group: "Recursos" }),
      stat({ id: "ataque", name: "Ataque", icon: "swords", description: "Tu daño en combate. Se calcula con la Fuerza y el equipo.", derived: "redondear(1 + fuerza / 2)", group: "Combate" }),
      stat({ id: "defensa", name: "Defensa", icon: "shield", description: "Lo que reduce el daño que recibes. Se calcula con Resistencia y Agilidad.", derived: "redondear(resistencia / 2 + agilidad / 4)", group: "Combate" }),
    ],
    skills: [
      { id: "instinto", name: "Instinto de superviviente", icon: "paw-print", description: "Un don oculto: el lector no sabe que lo tiene, pero afina su Percepción.", visible: false, modifiers: [{ stat: "percepcion", value: "1" }] },
    ],
    items: [
      { id: "espada_vieja", name: "Espada vieja", icon: "sword", category: "arma", description: "Está mellada, pero corta. Suma +1 a tu Ataque.", modifiers: [{ stat: "ataque", value: "1" }], consumable: false, useEffects: [], visible: true },
      { id: "pocima", name: "Pócima", icon: "flask-conical", category: "pocima", description: "Un trago amargo que restaura 10 de Vida.", modifiers: [], consumable: true, useEffects: [{ kind: "stat", stat: "vida", op: "sumar", value: "10" }], visible: true },
    ],
  }),
  misterio: () => ({
    startPoints: 4,
    chapters: [],
    stats: [
      stat({ id: "cordura", name: "Cordura", icon: "brain", description: "Tu calma ante lo inexplicable. A 0 pierdes el control.", initial: "100", min: "0", max: "100", group: "Mente" }),
      stat({ id: "pistas", name: "Pistas", icon: "search", description: "Evidencias reunidas. Algunas puertas solo se abren con suficientes pistas.", initial: "0", min: "0", group: "Investigación" }),
      stat({ id: "sospecha", name: "Sospecha", icon: "eye", description: "Cuánto desconfían de ti. Oculta: el lector no la ve, pero cambia cómo reaccionan los demás.", initial: "0", min: "0", max: "100", visible: false, group: "Investigación" }),
      stat({ id: "agudeza", name: "Agudeza", icon: "lightbulb", description: "Capacidad para atar cabos. Se reparte al empezar.", initial: "1", min: "0", max: "6", assignable: true, group: "Mente" }),
      stat({ id: "labia", name: "Labia", icon: "megaphone", description: "Facilidad para sacar información a la gente.", initial: "1", min: "0", max: "6", assignable: true, group: "Mente" }),
    ],
    skills: [
      { id: "ojo_clinico", name: "Ojo clínico", icon: "eye", description: "Notas lo que otros pasan por alto: +1 Agudeza.", visible: true, modifiers: [{ stat: "agudeza", value: "1" }] },
    ],
    items: [
      { id: "cuaderno", name: "Cuaderno de notas", icon: "notebook", category: "otro", description: "Ordenar tus ideas te ayuda a pensar: +1 Agudeza.", modifiers: [{ stat: "agudeza", value: "1" }], consumable: false, useEffects: [], visible: true },
      { id: "linterna", name: "Linterna", icon: "flashlight", category: "llave", description: "Imprescindible en sótanos y pasadizos oscuros.", modifiers: [], consumable: false, useEffects: [], visible: true },
      { id: "te_caliente", name: "Té caliente", icon: "coffee", category: "pocima", description: "Recupera 15 de Cordura.", modifiers: [], consumable: true, useEffects: [{ kind: "stat", stat: "cordura", op: "sumar", value: "15" }], visible: true },
    ],
  }),
  romance: () => ({
    startPoints: 0,
    chapters: [],
    stats: [
      stat({ id: "audaz", name: "Audaz", icon: "flame", description: "Se inclina a Audaz si actúas con valentía y a Prudente si piensas antes de actuar.", kind: "par", pairLabel: "Prudente", initial: "50", min: "0", max: "100", group: "Carácter" }),
      stat({ id: "corazon", name: "Corazón", icon: "heart", description: "Se inclina a Corazón si sigues tus sentimientos y a Razón si te guías por la lógica.", kind: "par", pairLabel: "Razón", initial: "50", min: "0", max: "100", group: "Carácter" }),
      stat({ id: "afinidad_a", name: "Afinidad con el personaje A", icon: "heart", description: "Cuánto le gustas al primer interés romántico. Renombra esta estadística con su nombre.", initial: "10", min: "0", max: "100", group: "Afinidad" }),
      stat({ id: "afinidad_b", name: "Afinidad con el personaje B", icon: "heart", description: "Cuánto le gustas al segundo interés romántico. Renombra esta estadística con su nombre.", initial: "10", min: "0", max: "100", group: "Afinidad" }),
      stat({ id: "secreto", name: "Secreto revelado", icon: "eye-off", description: "Bandera oculta: pasa a 1 cuando confiesas tu secreto.", kind: "bandera", initial: "0", min: "0", max: "1", visible: false, group: "Historia" }),
    ],
    skills: [
      { id: "buen_oyente", name: "Buen oyente", icon: "ear", description: "Sabes escuchar: puedes usarlo como condición en conversaciones.", visible: true, modifiers: [] },
    ],
    items: [
      { id: "carta", name: "Carta sin abrir", icon: "mail", category: "otro", description: "Nadie sabe de quién es.", modifiers: [], consumable: false, useEffects: [], visible: true },
      { id: "flor_seca", name: "Flor seca", icon: "flower", category: "tesoro", description: "Un recuerdo que guardas entre las páginas de un libro.", modifiers: [], consumable: false, useEffects: [], visible: true },
    ],
  }),
};

// --- Bookgames de ejemplo (formato antiguo `nodes`) ---------------------------

const emptyDesign: GameDesign = { stats: [], skills: [], items: [], chapters: [], startPoints: 0 };
const legacyCache = new WeakMap<object, GameDesign>();

/** Diseño de una historia: `story.game`, o los `nodes` antiguos convertidos a un capítulo. */
export function designOf(story: Pick<Story, "game" | "nodes" | "createdAt">): GameDesign {
  if (story.game) return story.game;
  if (!story.nodes?.length) return emptyDesign;
  const hit = legacyCache.get(story.nodes);
  if (hit) return hit;
  const tone = { good: "bueno", bad: "malo", neutral: "neutral" } as const;
  const chapter: GChapter = {
    id: "cap-1",
    title: "Capítulo 1",
    intro: "",
    start: story.nodes[0].id,
    published: true,
    publishedAt: story.createdAt,
    nodes: story.nodes.map((n) => ({
      id: n.id,
      title: n.title ?? "",
      body: n.body,
      effects: [],
      type: n.ending ? "final" : "normal",
      ending: n.ending ? tone[n.ending] : null,
      choices: n.choices.map((c, i) => ({ id: `${n.id}-${i + 1}`, label: c.label, to: c.to, condition: "", whenLocked: "ocultar", effects: [], once: false, check: null })),
    })),
  };
  const d: GameDesign = { stats: [], skills: [], items: [], chapters: [chapter], startPoints: 0 };
  legacyCache.set(story.nodes, d);
  return d;
}

/** Cantidad de finales (secciones "final") en capítulos publicados. */
export function endingCount(story: Pick<Story, "game" | "nodes" | "createdAt">): number {
  return endingKeys(designOf(story)).length;
}

export const nodeKey = (chapterId: string, nodeId: string) => `${chapterId}/${nodeId}`;

export function endingKeys(d: GameDesign): string[] {
  return d.chapters.filter((c) => c.published).flatMap((c) => c.nodes.filter((n) => n.type === "final").map((n) => nodeKey(c.id, n.id)));
}

export function totalNodes(d: GameDesign): number {
  return d.chapters.filter((c) => c.published).reduce((a, c) => a + c.nodes.length, 0);
}

// --- Motor ---------------------------------------------------------------------

export type Rng = () => number;

export interface Card {
  tone: "ganar" | "perder" | "info" | "habilidad" | "objeto";
  text: string;
  icon?: string;
}

export interface PlayState {
  chapterId: string;
  nodeId: string;
  /** Valor base de cada estadística no derivada. */
  vars: Record<string, number>;
  skills: string[];
  items: Record<string, number>;
  /** Claves "capitulo/seccion". */
  visited: string[];
  /** Claves "capitulo/seccion/opcion" de opciones de una sola vez ya elegidas. */
  usedChoices: string[];
  /** Claves "capitulo/seccion" de finales alcanzados. */
  endings: string[];
  allocated: boolean;
  pointsLeft: number;
  /** Puntos repartidos por estadística (para poder devolverlos). */
  spent: Record<string, number>;
  log: Card[];
}

export interface Roll {
  formula: string;
  /** Valor del lado izquierdo de la comparación (o el resultado, si no es comparación). */
  total: number;
  /** Lado derecho de la comparación, si la fórmula es una comparación. */
  target: number | null;
  op: string | null;
  dice: number[];
  success: boolean;
  label: string;
}

const clampN = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function findStat(d: GameDesign, id: string) {
  return d.stats.find((s) => s.id === id);
}

function evalSafe(src: string, ctx: EvalCtx, fallback: number): number {
  try {
    return evaluate(parseFormulaCached(src), ctx);
  } catch {
    return fallback;
  }
}

const astCache = new Map<string, Ast>();
function parseFormulaCached(src: string): Ast {
  let a = astCache.get(src);
  if (!a) {
    a = parseFormula(src);
    if (astCache.size > 800) astCache.clear();
    astCache.set(src, a);
  }
  return a;
}

// Evita recursión infinita entre estadísticas que se refieren entre sí.
const evaluating = new Set<string>();

/** Valor efectivo: (derivada o base) + modificadores de habilidades y objetos, dentro de min/max. */
export function statValue(d: GameDesign, s: PlayState, id: string, rng: Rng = Math.random): number {
  const def = findStat(d, id);
  if (!def) return s.vars[id] ?? 0;
  if (evaluating.has(id)) return s.vars[id] ?? 0;
  evaluating.add(id);
  try {
    const ctx = ctxFor(d, s, rng);
    let v = def.derived.trim() ? evalSafe(def.derived, ctx, 0) : (s.vars[id] ?? 0);
    for (const sk of d.skills) {
      if (!s.skills.includes(sk.id)) continue;
      for (const m of sk.modifiers) if (m.stat === id) v += evalSafe(m.value, ctx, 0);
    }
    for (const it of d.items) {
      if ((s.items[it.id] ?? 0) <= 0) continue;
      for (const m of it.modifiers) if (m.stat === id) v += evalSafe(m.value, ctx, 0);
    }
    const [lo, hi] = bounds(def, ctx);
    return clampN(v, lo, hi);
  } finally {
    evaluating.delete(id);
  }
}

function bounds(def: StatDef, ctx: EvalCtx): [number, number] {
  if (def.kind === "par") return [0, 100];
  if (def.kind === "bandera") return [0, 1];
  const lo = def.min.trim() ? evalSafe(def.min, ctx, -Infinity) : -Infinity;
  const hi = def.max.trim() ? evalSafe(def.max, ctx, Infinity) : Infinity;
  return [lo, Math.max(lo, hi)];
}

export function ctxFor(d: GameDesign, s: PlayState, rng: Rng, onRoll?: (faces: number, value: number) => void): EvalCtx {
  return {
    get: (name) => (findStat(d, name) ? statValue(d, s, name, rng) : undefined),
    has: (skill) => s.skills.includes(skill),
    count: (item) => s.items[item] ?? 0,
    visited: (node) => s.visited.some((k) => k === node || k.endsWith(`/${node}`)),
    rng,
    onRoll,
  };
}

function findChapter(d: GameDesign, id: string) {
  return d.chapters.find((c) => c.id === id);
}

export function currentNode(d: GameDesign, s: PlayState): GNode | undefined {
  return findChapter(d, s.chapterId)?.nodes.find((n) => n.id === s.nodeId);
}

/** ¿Falta que la persona reparta puntos antes de empezar? */
export function needsAllocation(d: GameDesign, s: PlayState): boolean {
  return !s.allocated && d.startPoints > 0 && d.stats.some((x) => x.assignable && !x.derived.trim());
}

/** Inicializa las estadísticas (respetando dependencias entre fórmulas iniciales) y coloca al jugador en el inicio. */
export function newGame(d: GameDesign, rng: Rng = Math.random, chapterId?: string): PlayState {
  const chapter = (chapterId ? findChapter(d, chapterId) : undefined) ?? d.chapters.find((c) => c.published) ?? d.chapters[0];
  const s: PlayState = {
    chapterId: chapter?.id ?? "",
    nodeId: chapter?.start ?? "",
    vars: {},
    skills: [],
    items: {},
    visited: [],
    usedChoices: [],
    endings: [],
    allocated: false,
    pointsLeft: 0,
    spent: {},
    log: [],
  };
  const done = new Set<string>();
  const visiting = new Set<string>();
  const refsOfDef = (def: StatDef, seen = new Set<string>()): string[] => {
    const out: string[] = [];
    const take = (src: string) => {
      const r = checkFormula(src);
      if (!r.ok) return;
      for (const v of r.refs.vars) {
        if (v === def.id || seen.has(v)) continue;
        const dep = findStat(d, v);
        if (!dep) continue;
        seen.add(v);
        if (dep.derived.trim()) {
          out.push(...refsOfDef(dep, seen));
          take(dep.derived);
        } else out.push(v);
      }
    };
    [def.initial, def.min, def.max].forEach((x) => x.trim() && take(x));
    return out;
  };
  const init = (def: StatDef) => {
    if (done.has(def.id) || visiting.has(def.id)) return;
    visiting.add(def.id);
    if (!def.derived.trim()) {
      for (const dep of refsOfDef(def)) {
        const dd = findStat(d, dep);
        if (dd) init(dd);
      }
      const ctx = ctxFor(d, s, rng);
      const base = def.kind === "par" ? 50 : 0;
      let v = def.initial.trim() ? evalSafe(def.initial, ctx, base) : base;
      const [lo, hi] = bounds(def, ctx);
      v = clampN(v, lo, hi);
      s.vars[def.id] = v;
    }
    visiting.delete(def.id);
    done.add(def.id);
  };
  d.stats.forEach(init);
  const canAssign = d.stats.some((x) => x.assignable && !x.derived.trim());
  s.pointsLeft = canAssign ? Math.max(0, d.startPoints) : 0;
  s.allocated = s.pointsLeft === 0;
  return s;
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));

type Mut = { s: PlayState; cards: Card[] };

function applyEffects(d: GameDesign, m: Mut, effects: Effect[], rng: Rng) {
  for (const e of effects) applyEffect(d, m, e, rng);
}

function applyEffect(d: GameDesign, m: Mut, e: Effect, rng: Rng) {
  const { s, cards } = m;
  if (e.kind === "nota") {
    if (e.text.trim()) cards.push({ tone: "info", text: interpolate(e.text, d, s) });
    return;
  }
  if (e.kind === "skill") {
    const sk = d.skills.find((x) => x.id === e.id);
    if (!sk) return;
    const has = s.skills.includes(sk.id);
    if (e.remove && has) {
      s.skills = s.skills.filter((x) => x !== sk.id);
      if (sk.visible) cards.push({ tone: "perder", text: `Has perdido «${sk.name}»`, icon: sk.icon });
    } else if (!e.remove && !has) {
      s.skills = [...s.skills, sk.id];
      if (sk.visible) cards.push({ tone: "habilidad", text: `Has aprendido «${sk.name}»`, icon: sk.icon });
    }
    return;
  }
  if (e.kind === "item") {
    const it = d.items.find((x) => x.id === e.id);
    if (!it || !e.qty) return;
    const cur = s.items[it.id] ?? 0;
    const next = Math.max(0, cur + e.qty);
    if (next === cur) return;
    s.items = { ...s.items, [it.id]: next };
    if (it.visible) {
      const n = Math.abs(next - cur);
      const qty = n > 1 ? ` ×${n}` : "";
      cards.push(next > cur ? { tone: "objeto", text: `Has obtenido ${it.name}${qty}`, icon: it.icon } : { tone: "perder", text: `Has perdido ${it.name}${qty}`, icon: it.icon });
    }
    return;
  }
  const def = findStat(d, e.stat);
  if (!def || def.derived.trim()) return;
  const ctx = ctxFor(d, s, rng);
  const cur = s.vars[def.id] ?? 0;
  const raw = evalSafe(e.value, ctx, NaN);
  if (Number.isNaN(raw)) return;
  let target: number;
  if (e.op === "fijar") target = raw;
  else if (e.op === "justo") target = Math.round(raw >= 0 ? cur + ((100 - cur) * raw) / 100 : cur + (cur * raw) / 100);
  else target = cur + raw;
  const [lo, hi] = bounds(def, ctx);
  const next = clampN(target, lo, hi);
  s.vars = { ...s.vars, [def.id]: next };
  if (!def.visible) return;
  const delta = next - cur;
  const clipped = next !== target;
  if (delta === 0) {
    if (clipped && raw !== 0) {
      const atMax = target > next;
      cards.push({ tone: "info", text: `Tu ${def.name} ya está ${atMax ? "al máximo" : "al mínimo"}`, icon: def.icon });
    }
    return;
  }
  if (e.op === "fijar") {
    cards.push({ tone: delta > 0 ? "ganar" : "perder", text: `Tu ${def.name} ahora es ${fmt(next)}`, icon: def.icon });
  } else if (def.kind === "par") {
    cards.push({ tone: "info", text: `Más ${delta > 0 ? def.name : def.pairLabel || "opuesto"} (${delta > 0 ? "+" : "−"}${fmt(Math.abs(delta))})`, icon: def.icon });
  } else if (def.kind === "bandera") {
    cards.push({ tone: delta > 0 ? "ganar" : "perder", text: delta > 0 ? `${def.name}: activado` : `${def.name}: desactivado`, icon: def.icon });
  } else {
    cards.push({ tone: delta > 0 ? "ganar" : "perder", text: `Has ${delta > 0 ? "ganado" : "perdido"} ${fmt(Math.abs(delta))} ${def.name}`, icon: def.icon });
  }
}

function clone(s: PlayState): PlayState {
  return { ...s, vars: { ...s.vars }, skills: [...s.skills], items: { ...s.items }, visited: [...s.visited], usedChoices: [...s.usedChoices], endings: [...s.endings], spent: { ...s.spent }, log: [] };
}

function enter(d: GameDesign, m: Mut, chapterId: string, nodeId: string, rng: Rng) {
  const ch = findChapter(d, chapterId);
  const node = ch?.nodes.find((n) => n.id === nodeId);
  m.s.chapterId = chapterId;
  m.s.nodeId = nodeId;
  if (!node) return;
  const key = nodeKey(chapterId, nodeId);
  if (!m.s.visited.includes(key)) m.s.visited = [...m.s.visited, key];
  applyEffects(d, m, node.effects, rng);
  if (node.type === "final" && !m.s.endings.includes(key)) m.s.endings = [...m.s.endings, key];
}

/** Entra en una sección: la marca visitada y aplica sus efectos. */
export function enterNode(d: GameDesign, s: PlayState, chapterId: string, nodeId: string, rng: Rng = Math.random): { state: PlayState; cards: Card[] } {
  const m: Mut = { s: clone(s), cards: [] };
  enter(d, m, chapterId, nodeId, rng);
  m.s.log = m.cards;
  return { state: m.s, cards: m.cards };
}

export interface ChoiceState {
  choice: Choice;
  available: boolean;
  visible: boolean;
}

export function choiceStates(d: GameDesign, s: PlayState, rng: Rng = Math.random): ChoiceState[] {
  const node = currentNode(d, s);
  if (!node) return [];
  const ctx = ctxFor(d, s, rng);
  return node.choices.map((choice) => {
    const used = choice.once && s.usedChoices.includes(`${s.chapterId}/${s.nodeId}/${choice.id}`);
    let met = true;
    if (choice.condition.trim()) met = evalSafe(choice.condition, ctx, 0) !== 0;
    const available = met && !used;
    const visible = used ? false : met || choice.whenLocked === "bloquear";
    return { choice, available, visible };
  });
}

const CMP = new Set(["<", "<=", ">", ">=", "==", "!="]);

function rollCheck(d: GameDesign, s: PlayState, formula: string, label: string, rng: Rng): Roll {
  const dice: number[] = [];
  const recorded: number[] = [];
  const rec: Rng = () => {
    const v = rng();
    recorded.push(v);
    return v;
  };
  let ast: Ast;
  try {
    ast = parseFormulaCached(formula);
  } catch {
    return { formula, total: 0, target: null, op: null, dice, success: false, label };
  }
  let result = 0;
  try {
    result = evaluate(ast, ctxFor(d, s, rec, (_f, v) => dice.push(v)));
  } catch {
    return { formula, total: 0, target: null, op: null, dice, success: false, label };
  }
  let total = result;
  let target: number | null = null;
  let op: string | null = null;
  if (ast.t === "bin" && CMP.has(ast.op)) {
    let i = 0;
    const replay: Rng = () => recorded[i++] ?? 0;
    const ctx = ctxFor(d, s, replay);
    try {
      total = evaluate(ast.a, ctx);
      target = evaluate(ast.b, ctx);
      op = ast.op;
    } catch {
      total = result;
    }
  }
  return { formula, total, target, op, dice, success: result !== 0, label };
}

/** Elige una opción: paga sus efectos, tira (si hay tirada) y entra en la sección destino. */
export function choose(d: GameDesign, s: PlayState, choiceId: string, rng: Rng = Math.random): { state: PlayState; cards: Card[]; roll: Roll | null } {
  const states = choiceStates(d, s, rng);
  const st = states.find((x) => x.choice.id === choiceId);
  if (!st || !st.available) return { state: s, cards: [], roll: null };
  const choice = st.choice;
  const m: Mut = { s: clone(s), cards: [] };
  if (choice.once) m.s.usedChoices = [...m.s.usedChoices, `${s.chapterId}/${s.nodeId}/${choice.id}`];
  applyEffects(d, m, choice.effects, rng);
  let roll: Roll | null = null;
  let dest = choice.to;
  if (choice.check) {
    roll = rollCheck(d, m.s, choice.check.formula, choice.check.label, rng);
    if (!roll.success) dest = choice.check.failTo;
  }
  const ch = findChapter(d, s.chapterId);
  if (ch?.nodes.some((n) => n.id === dest)) enter(d, m, s.chapterId, dest, rng);
  else m.cards.push({ tone: "info", text: "Esta ruta todavía no está escrita" });
  m.s.log = m.cards;
  return { state: m.s, cards: m.cards, roll };
}

/** Usa un objeto: lo gasta (si es consumible) y aplica sus efectos. */
export function useItem(d: GameDesign, s: PlayState, itemId: string, rng: Rng = Math.random): { state: PlayState; cards: Card[] } {
  const it = d.items.find((x) => x.id === itemId);
  if (!it || (s.items[itemId] ?? 0) <= 0 || (!it.consumable && !it.useEffects.length)) return { state: s, cards: [] };
  const m: Mut = { s: clone(s), cards: [] };
  if (it.consumable) m.s.items = { ...m.s.items, [itemId]: (m.s.items[itemId] ?? 1) - 1 };
  m.cards.push({ tone: "objeto", text: `Has usado ${it.name}`, icon: it.icon });
  applyEffects(d, m, it.useEffects, rng);
  m.s.log = m.cards;
  return { state: m.s, cards: m.cards };
}

/** Reparto inicial de puntos: suma o resta `delta` a una estadística asignable. */
export function allocate(d: GameDesign, s: PlayState, statId: string, delta: number): PlayState {
  const def = findStat(d, statId);
  if (!def || !def.assignable || def.derived.trim() || s.allocated || !delta) return s;
  const cur = s.vars[statId] ?? 0;
  const spent = s.spent[statId] ?? 0;
  if (delta > 0) {
    if (s.pointsLeft < delta) return s;
    const [, hi] = bounds(def, ctxFor(d, s, Math.random));
    if (cur + delta > hi) return s;
  } else if (spent < -delta) return s;
  return { ...s, vars: { ...s.vars, [statId]: cur + delta }, pointsLeft: s.pointsLeft - delta, spent: { ...s.spent, [statId]: spent + delta } };
}

/** Termina el reparto de puntos y entra en la sección inicial. */
export function finishAllocation(d: GameDesign, s: PlayState, rng: Rng = Math.random): { state: PlayState; cards: Card[] } {
  const base = { ...s, allocated: true };
  return enterNode(d, base, s.chapterId, s.nodeId, rng);
}

/** Capítulo siguiente (si existe y está publicado, o `includeDrafts`). */
export function nextChapter(d: GameDesign, s: PlayState, includeDrafts = false): string | null {
  const i = d.chapters.findIndex((c) => c.id === s.chapterId);
  const next = i >= 0 ? d.chapters[i + 1] : undefined;
  if (!next || !next.nodes.length) return null;
  return next.published || includeDrafts ? next.id : null;
}

/** Pasa al inicio del capítulo siguiente. */
export function enterChapter(d: GameDesign, s: PlayState, chapterId: string, rng: Rng = Math.random): { state: PlayState; cards: Card[] } {
  const ch = findChapter(d, chapterId);
  if (!ch) return { state: s, cards: [] };
  return enterNode(d, s, ch.id, ch.start, rng);
}

/** Reemplaza `{id_estadistica}` por su valor; lo desconocido queda igual. */
export function interpolate(text: string, d: GameDesign, s: PlayState): string {
  if (!text.includes("{")) return text;
  return text.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (all, id: string) => {
    const key = id.toLowerCase();
    if (!findStat(d, key)) return all;
    return fmt(Math.round(statValue(d, s, key) * 100) / 100);
  });
}

// --- Validación ----------------------------------------------------------------

export interface Issue {
  level: "error" | "aviso";
  nodeId: string | null;
  text: string;
  code?: "inicio" | "abierta" | "destino" | "formula" | "huerfana" | "bucle" | "sin_final" | "texto" | "condicion" | "regla" | "orden";
}

function checkRefs(d: GameDesign, refs: Refs, nodeIds?: Set<string>): string | null {
  for (const v of refs.vars) if (!findStat(d, v)) return `No existe la estadística «${v}»`;
  for (const k of refs.skills) if (!d.skills.some((x) => x.id === k)) return `No existe la habilidad «${k}»`;
  for (const k of refs.items) if (!d.items.some((x) => x.id === k)) return `No existe el objeto «${k}»`;
  if (nodeIds) for (const k of refs.nodes) if (!nodeIds.has(k)) return `No existe la sección «${k}»`;
  return null;
}

/** Comprueba una fórmula: error de sintaxis o referencias a cosas inexistentes. */
export function formulaProblem(d: GameDesign, src: string, nodeIds?: Set<string>): string | null {
  const r = checkFormula(src);
  if (!r.ok) return r.error;
  return checkRefs(d, r.refs, nodeIds);
}

function effectIssues(d: GameDesign, effects: Effect[], where: string, nodeIds: Set<string> | undefined, push: (text: string, code: Issue["code"]) => void) {
  for (const e of effects) {
    if (e.kind === "stat") {
      const def = findStat(d, e.stat);
      if (!def) push(`${where}: no existe la estadística «${e.stat}»`, "formula");
      else if (def.derived.trim()) push(`${where}: «${def.name}» se calcula sola y no admite efectos`, "formula");
      const p = formulaProblem(d, e.value, nodeIds);
      if (p) push(`${where}: fórmula del efecto — ${p}`, "formula");
    } else if (e.kind === "skill" && !d.skills.some((x) => x.id === e.id)) push(`${where}: no existe la habilidad «${e.id}»`, "formula");
    else if (e.kind === "item" && !d.items.some((x) => x.id === e.id)) push(`${where}: no existe el objeto «${e.id}»`, "formula");
  }
}

function destinations(n: GNode): string[] {
  const out: string[] = [];
  for (const c of n.choices) {
    if (c.to) out.push(c.to);
    if (c.check?.failTo) out.push(c.check.failTo);
  }
  return out;
}

/** Revisa un capítulo: rutas abiertas, enlaces rotos, secciones sueltas, fórmulas, bucles… */
export function validateChapter(d: GameDesign, chapterId: string): Issue[] {
  const ch = findChapter(d, chapterId);
  const issues: Issue[] = [];
  if (!ch) return [{ level: "error", nodeId: null, text: "El capítulo no existe", code: "inicio" }];
  const ids = new Set(ch.nodes.map((n) => n.id));
  const allNodeIds = new Set(d.chapters.flatMap((c) => c.nodes.map((n) => n.id)));
  const name = (n: GNode) => n.title.trim() || n.body.trim().slice(0, 24) || "Sección sin título";

  if (!ch.start || !ids.has(ch.start)) {
    issues.push({ level: "error", nodeId: null, text: "No hay sección inicial", code: "inicio" });
  }

  for (const n of ch.nodes) {
    const push = (text: string, code: Issue["code"], level: Issue["level"] = "error") => issues.push({ level, nodeId: n.id, text, code });
    const label = `«${name(n)}»`;
    if (n.type === "normal" && !n.choices.length) push(`Ruta abierta: ${label} no tiene salida`, "abierta");
    if (!n.body.trim() && !n.effects.length) push(`${label} no tiene texto`, "texto", "aviso");
    effectIssues(d, n.effects, `${label}, al entrar`, allNodeIds, (t, c) => push(t, c));
    n.choices.forEach((c, i) => {
      const where = `${label}, opción ${i + 1}`;
      if (!c.label.trim()) push(`${where}: no tiene texto`, "destino");
      if (!c.to) push(`${where}: no tiene destino`, "destino");
      else if (!ids.has(c.to)) push(`${where}: lleva a una sección que no existe`, "destino");
      if (c.condition.trim()) {
        const p = formulaProblem(d, c.condition, allNodeIds);
        if (p) push(`${where}: condición — ${p}`, "formula");
      }
      effectIssues(d, c.effects, where, allNodeIds, (t, code) => push(t, code));
      if (c.check) {
        const p = formulaProblem(d, c.check.formula, allNodeIds);
        if (p) push(`${where}: tirada — ${p}`, "formula");
        if (!c.check.failTo || !ids.has(c.check.failTo)) push(`${where}: la tirada necesita una sección válida si falla`, "destino");
      }
    });
  }

  // Alcanzabilidad desde el inicio.
  const byId = new Map(ch.nodes.map((n) => [n.id, n]));
  const reach = new Set<string>();
  if (ids.has(ch.start)) {
    const q = [ch.start];
    reach.add(ch.start);
    while (q.length) {
      const n = byId.get(q.shift()!)!;
      for (const to of destinations(n)) {
        if (ids.has(to) && !reach.has(to)) {
          reach.add(to);
          q.push(to);
        }
      }
    }
  }
  for (const n of ch.nodes) {
    if (!reach.has(n.id) && ids.has(ch.start)) issues.push({ level: "error", nodeId: n.id, text: `Sección huérfana: «${name(n)}» no se puede alcanzar desde el inicio`, code: "huerfana" });
  }

  // Salida alcanzable (final o salida) desde cada sección.
  const rev = new Map<string, string[]>();
  for (const n of ch.nodes) for (const to of destinations(n)) if (ids.has(to)) rev.set(to, [...(rev.get(to) ?? []), n.id]);
  const good = new Set<string>();
  const q = ch.nodes.filter((n) => n.type !== "normal").map((n) => n.id);
  q.forEach((x) => good.add(x));
  while (q.length) {
    for (const p of rev.get(q.shift()!) ?? []) if (!good.has(p)) (good.add(p), q.push(p));
  }
  if (ids.has(ch.start)) {
    const anyEnd = ch.nodes.some((n) => n.type !== "normal" && reach.has(n.id));
    if (!anyEnd) issues.push({ level: "error", nodeId: null, text: "El capítulo no tiene ningún final ni salida alcanzable", code: "sin_final" });
    for (const n of ch.nodes) {
      if (reach.has(n.id) && !good.has(n.id) && n.choices.length) {
        issues.push({ level: "error", nodeId: n.id, text: `Bucle sin salida: desde «${name(n)}» no se puede llegar a ningún final`, code: "bucle" });
      }
    }
  }

  // Aviso: ninguna opción disponible con los valores iniciales.
  if (!issues.some((i) => i.code === "formula")) {
    const s0 = newGame(d, () => 0.5, chapterId);
    for (const n of ch.nodes) {
      if (n.type !== "normal" || !n.choices.length || !n.choices.every((c) => c.condition.trim())) continue;
      const ctx = ctxFor(d, s0, () => 0.5);
      if (n.choices.every((c) => evalSafe(c.condition, ctx, 0) === 0)) {
        issues.push({ level: "aviso", nodeId: n.id, text: `«${name(n)}»: con los valores iniciales ninguna opción está disponible`, code: "condicion" });
      }
    }
  }
  return issues;
}

/** Reglas: ids, fórmulas de estadísticas y dependencias circulares. */
export function validateRules(d: GameDesign): Issue[] {
  const issues: Issue[] = [];
  const err = (text: string, level: Issue["level"] = "error") => issues.push({ level, nodeId: null, text, code: "regla" });
  const dup = (list: { id: string }[], what: string) => {
    const seen = new Set<string>();
    for (const x of list) {
      if (seen.has(x.id)) err(`Id repetido en ${what}: «${x.id}»`);
      seen.add(x.id);
    }
  };
  dup(d.stats, "estadísticas");
  dup(d.skills, "habilidades");
  dup(d.items, "objetos");
  dup(d.chapters, "capítulos");
  for (const c of d.chapters) dup(c.nodes, `secciones de «${c.title}»`);

  for (const s of d.stats) {
    if (!ID_PATTERN.test(s.id)) err(`«${s.name}»: el id «${s.id}» no es válido (usa minúsculas, números y _)`);
    else if (RESERVED_WORDS.includes(s.id)) err(`«${s.name}»: «${s.id}» es una palabra reservada`);
    const fields: [string, string][] = [["valor inicial", s.initial], ["mínimo", s.min], ["máximo", s.max], ["fórmula calculada", s.derived]];
    for (const [label, src] of fields) {
      if (!src.trim()) continue;
      const p = formulaProblem(d, src);
      if (p) err(`«${s.name}», ${label}: ${p}`);
    }
    if (s.kind === "par" && !s.pairLabel?.trim()) err(`«${s.name}» es un par opuesto pero no tiene nombre para el otro lado`, "aviso");
  }
  const mods = (list: { name: string; modifiers: Modifier[] }[], what: string) => {
    for (const x of list)
      for (const m of x.modifiers) {
        if (!findStat(d, m.stat)) err(`${what} «${x.name}»: modifica una estadística que no existe («${m.stat}»)`);
        else {
          const p = formulaProblem(d, m.value);
          if (p) err(`${what} «${x.name}»: ${p}`);
        }
      }
  };
  mods(d.skills, "Habilidad");
  mods(d.items, "Objeto");
  for (const it of d.items) {
    effectIssues(d, it.useEffects, `Objeto «${it.name}», al usarlo`, undefined, (t) => err(t));
  }

  // Dependencias circulares entre derivadas (y con las que usan en min/max).
  const deps = new Map<string, string[]>();
  for (const s of d.stats) {
    if (!s.derived.trim()) continue;
    const r = checkFormula(s.derived);
    deps.set(s.id, r.ok ? r.refs.vars.filter((v) => findStat(d, v)) : []);
  }
  const state = new Map<string, 0 | 1 | 2>();
  const reported = new Set<string>();
  const visit = (id: string, path: string[]) => {
    state.set(id, 1);
    for (const next of deps.get(id) ?? []) {
      if (!deps.has(next)) continue;
      if (state.get(next) === 1) {
        const cycle = [...path.slice(path.indexOf(next)), next];
        const key = [...cycle].sort().join(",");
        if (!reported.has(key)) {
          reported.add(key);
          err(`Dependencia circular entre estadísticas calculadas: ${cycle.join(" → ")}`);
        }
      } else if (!state.has(next)) visit(next, [...path, next]);
    }
    state.set(id, 2);
  };
  for (const id of deps.keys()) if (!state.has(id)) visit(id, [id]);

  if (d.startPoints > 0 && !d.stats.some((x) => x.assignable && !x.derived.trim())) {
    err("Hay puntos para repartir pero ninguna estadística es asignable", "aviso");
  }
  return issues;
}

/** ¿Se puede publicar? Sin errores y respetando el orden de capítulos. */
export function canPublish(d: GameDesign, chapterId: string): { ok: boolean; reason: string | null } {
  const i = d.chapters.findIndex((c) => c.id === chapterId);
  if (i < 0) return { ok: false, reason: "El capítulo no existe" };
  const prev = d.chapters.slice(0, i).find((c) => !c.published);
  if (prev) return { ok: false, reason: `Publica primero «${prev.title}»` };
  const rules = validateRules(d).filter((x) => x.level === "error");
  if (rules.length) return { ok: false, reason: `Hay errores en las reglas: ${rules[0].text}` };
  const errs = validateChapter(d, chapterId).filter((x) => x.level === "error");
  if (errs.length) return { ok: false, reason: errs.length === 1 ? errs[0].text : `Cierra todas las rutas para publicar (${errs.length} problemas)` };
  return { ok: true, reason: null };
}

// --- Mapa de ruta --------------------------------------------------------------

export const ROUTE_NODE_W = 150;
export const ROUTE_NODE_H = 64;
const GAP_X = 28;
const GAP_Y = 60;

export interface RouteEdge {
  from: string;
  to: string;
  kind: "opcion" | "fallo";
  back: boolean;
}
export interface RouteLayout {
  pos: Record<string, { x: number; y: number; col: number; row: number }>;
  edges: RouteEdge[];
  width: number;
  height: number;
  /** Fila donde empiezan las secciones sueltas (o -1). */
  looseRow: number;
}

/** Capas por BFS desde el inicio; las secciones inalcanzables van en una fila final. */
export function routeLayout(chapter: GChapter): RouteLayout {
  const ids = new Set(chapter.nodes.map((n) => n.id));
  const byId = new Map(chapter.nodes.map((n) => [n.id, n]));
  const depth = new Map<string, number>();
  const rows: string[][] = [];
  if (ids.has(chapter.start)) {
    depth.set(chapter.start, 0);
    let q = [chapter.start];
    while (q.length) {
      const next: string[] = [];
      for (const id of q) {
        const dpt = depth.get(id)!;
        (rows[dpt] ??= []).push(id);
        for (const to of destinations(byId.get(id)!)) {
          if (ids.has(to) && !depth.has(to)) {
            depth.set(to, dpt + 1);
            next.push(to);
          }
        }
      }
      q = next;
    }
  }
  const loose = chapter.nodes.filter((n) => !depth.has(n.id)).map((n) => n.id);
  const maxCols = Math.max(1, ...rows.map((r) => r.length), Math.min(loose.length, 4));
  const rowW = (n: number) => n * ROUTE_NODE_W + (n - 1) * GAP_X;
  const totalW = rowW(maxCols);
  const pos: RouteLayout["pos"] = {};
  rows.forEach((r, row) => {
    const off = (totalW - rowW(r.length)) / 2;
    r.forEach((id, col) => {
      pos[id] = { x: off + col * (ROUTE_NODE_W + GAP_X), y: row * (ROUTE_NODE_H + GAP_Y), col, row };
    });
  });
  let looseRow = -1;
  if (loose.length) {
    looseRow = rows.length;
    loose.forEach((id, i) => {
      const row = looseRow + Math.floor(i / maxCols);
      const col = i % maxCols;
      pos[id] = { x: col * (ROUTE_NODE_W + GAP_X), y: row * (ROUTE_NODE_H + GAP_Y), col, row };
    });
  }
  const edges: RouteEdge[] = [];
  for (const n of chapter.nodes) {
    for (const c of n.choices) {
      const add = (to: string, kind: RouteEdge["kind"]) => {
        if (!ids.has(to) || !pos[n.id] || !pos[to]) return;
        edges.push({ from: n.id, to, kind, back: pos[to].row <= pos[n.id].row });
      };
      if (c.to) add(c.to, "opcion");
      if (c.check?.failTo) add(c.check.failTo, "fallo");
    }
  }
  const lastRow = Math.max(-1, ...Object.values(pos).map((p) => p.row));
  return { pos, edges, width: totalW, height: lastRow < 0 ? 0 : (lastRow + 1) * ROUTE_NODE_H + lastRow * GAP_Y, looseRow };
}

export type NodeStatus = "ok" | "abierta" | "rota" | "huerfana" | "final" | "salida" | "inicio";

export function nodeStatus(d: GameDesign, chapterId: string, nodeId: string): NodeStatus {
  const ch = findChapter(d, chapterId);
  const node = ch?.nodes.find((n) => n.id === nodeId);
  if (!ch || !node) return "rota";
  return statusFrom(ch, node, validateChapter(d, chapterId));
}

/** Igual que nodeStatus pero reutilizando las incidencias ya calculadas (para pintar todo el mapa). */
export function statusFrom(ch: GChapter, node: GNode, issues: Issue[]): NodeStatus {
  const mine = issues.filter((i) => i.nodeId === node.id && i.level === "error");
  if (mine.some((i) => i.code === "destino" || i.code === "formula")) return "rota";
  if (mine.some((i) => i.code === "abierta")) return "abierta";
  if (mine.some((i) => i.code === "huerfana")) return "huerfana";
  if (ch.start === node.id) return "inicio";
  if (node.type === "final") return "final";
  if (node.type === "salida") return "salida";
  return "ok";
}
