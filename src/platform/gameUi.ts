// Ayudas puras para la interfaz de los bookgames: textos legibles de condiciones y
// efectos, chuleta de fórmulas, valores por defecto de reglas y consultas de ficha.
import { evaluate, parseFormula, type Ast } from "./formula";
import {
  ctxFor, newGame, shortId, slugId, statValue,
  type Effect, type GameDesign, type GChapter, type GNode, type ItemDef, type PlayState, type SkillDef, type StatDef,
} from "./gamebook";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));

// --- Textos legibles ---------------------------------------------------------------

/** Traduce una condición a lenguaje simple: «fuerza >= 5» → «Necesitas Fuerza 5 o más». */
export function conditionText(d: GameDesign, src: string): string {
  if (!src.trim()) return "";
  let ast: Ast;
  try {
    ast = parseFormula(src);
  } catch {
    return src.trim();
  }
  const stat = (id: string) => d.stats.find((s) => s.id === id)?.name ?? id;
  const skill = (id: string) => d.skills.find((s) => s.id === id)?.name ?? id;
  const item = (id: string) => d.items.find((s) => s.id === id)?.name ?? id;
  const node = (a: Ast) => (a.t === "var" ? a.name : a.t === "str" ? a.v.toLowerCase() : "");
  const num = (a: Ast): number | null => (a.t === "num" ? a.v : a.t === "un" && a.op === "-" && a.a.t === "num" ? -a.a.v : null);
  const SYM: Record<string, string> = { "<": "<", "<=": "≤", ">": ">", ">=": "≥", "==": "=", "!=": "≠", "+": "+", "-": "−", "*": "×", "/": "÷", "%": "%", "^": "^" };

  const t = (a: Ast, top = false): string => {
    switch (a.t) {
      case "num":
        return fmt(a.v);
      case "str":
        return `«${a.v}»`;
      case "var":
        return stat(a.name);
      case "un":
        return a.op === "-" ? `−${t(a.a)}` : `no ${t(a.a)}`;
      case "call": {
        const nm = a.args[0] ? node(a.args[0]) : "";
        if (a.name === "tiene") return `la habilidad «${skill(nm)}»`;
        if (a.name === "objeto") return `«${item(nm)}»`;
        if (a.name === "visitado") return `haber pasado por «${nm}»`;
        return `${a.name}(${a.args.map((x) => t(x)).join(", ")})`;
      }
      case "bin": {
        if (a.op === "y") return `${t(a.a)} y ${t(a.b)}`;
        if (a.op === "o") return `${t(a.a)} o ${t(a.b)}`;
        const cmp = ["<", "<=", ">", ">=", "==", "!="].includes(a.op);
        if (cmp) {
          const n = num(a.b);
          // objeto(x) >= 2  →  2 × «x»
          if (a.a.t === "call" && a.a.name === "objeto" && n !== null && (a.op === ">=" || a.op === ">" || a.op === "==")) {
            const q = a.op === ">" ? n + 1 : n;
            return `${fmt(q)} × ${t(a.a)}`;
          }
          if (n !== null && (a.a.t === "var" || a.a.t === "call")) {
            const l = t(a.a);
            if (a.op === ">=") return `${l} ${fmt(n)} o más`;
            if (a.op === ">") return `${l} más de ${fmt(n)}`;
            if (a.op === "<=") return `${l} ${fmt(n)} o menos`;
            if (a.op === "<") return `${l} menos de ${fmt(n)}`;
            if (a.op === "==") return `${l} exactamente ${fmt(n)}`;
            return `${l} distinto de ${fmt(n)}`;
          }
          return `${t(a.a)} ${SYM[a.op]} ${t(a.b)}`;
        }
        const s = `${t(a.a)} ${SYM[a.op]} ${t(a.b)}`;
        return top ? s : `(${s})`;
      }
    }
  };
  if (ast.t === "un" && ast.op === "no") return `Solo si no tienes ${t(ast.a, true)}`;
  return `Necesitas ${t(ast, true)}`;
}

export type EffectTone = "ganar" | "perder" | "info" | "habilidad" | "objeto";
export interface EffectView {
  icon: string;
  text: string;
  tone: EffectTone;
  /** Habilidad u objeto oculto: el lector no recibe aviso. */
  hidden: boolean;
}

/** Cómo se lee un efecto en la lista del autor. */
export function describeEffect(d: GameDesign, e: Effect): EffectView {
  if (e.kind === "stat") {
    const def = d.stats.find((s) => s.id === e.stat);
    const name = def?.name ?? e.stat;
    const icon = def?.icon ?? "📊";
    const v = e.value.trim();
    const n = /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : null;
    if (e.op === "sumar") {
      if (n !== null) return { icon, text: n >= 0 ? `Ganas ${fmt(n)} ${name}` : `Pierdes ${fmt(-n)} ${name}`, tone: n >= 0 ? "ganar" : "perder", hidden: !(def?.visible ?? true) };
      return { icon, text: `${name} cambia en (${v || "…"})`, tone: "info", hidden: !(def?.visible ?? true) };
    }
    if (e.op === "fijar") return { icon, text: `${name} pasa a ${v || "…"}`, tone: "info", hidden: !(def?.visible ?? true) };
    return { icon, text: `${name} cambia un ${v || "…"} % (cambio justo)`, tone: "info", hidden: !(def?.visible ?? true) };
  }
  if (e.kind === "skill") {
    const sk = d.skills.find((s) => s.id === e.id);
    const name = sk?.name ?? e.id;
    return { icon: sk?.icon ?? "✨", text: e.remove ? `Pierdes la habilidad «${name}»` : `Aprendes «${name}»`, tone: e.remove ? "perder" : "habilidad", hidden: sk ? !sk.visible : false };
  }
  if (e.kind === "item") {
    const it = d.items.find((s) => s.id === e.id);
    const name = it?.name ?? e.id;
    const q = Math.abs(e.qty);
    const qty = q > 1 ? ` ×${q}` : "";
    return { icon: it?.icon ?? "🎒", text: e.qty < 0 ? `Pierdes ${name}${qty}` : `Obtienes ${name}${qty}`, tone: e.qty < 0 ? "perder" : "objeto", hidden: it ? !it.visible : false };
  }
  return { icon: "📝", text: e.text || "Nota vacía", tone: "info", hidden: false };
}

// --- Chuleta de fórmulas ------------------------------------------------------------

export interface HelpEntry {
  sig: string;
  desc: string;
  example: string;
}

export const FORMULA_HELP: { title: string; entries: HelpEntry[] }[] = [
  {
    title: "Operaciones",
    entries: [
      { sig: "+  −  ×  /  %  ^", desc: "Suma, resta, multiplica (*), divide, resto y potencia.", example: "10 + resistencia * 2" },
      { sig: "<  <=  >  >=  ==  !=", desc: "Comparar. Da verdadero (1) o falso (0).", example: "fuerza >= 5" },
      { sig: "y   o   no", desc: "Combinar condiciones.", example: "fuerza >= 5 y no tiene(cobarde)" },
    ],
  },
  {
    title: "Números y azar",
    entries: [
      { sig: "dado(caras)", desc: "Tira un dado de esas caras.", example: "dado(20) + agilidad >= 12" },
      { sig: "dado(n, caras)", desc: "Tira n dados y los suma.", example: "dado(2, 6) + fuerza >= 9" },
      { sig: "azar(a, b)", desc: "Un entero al azar entre a y b (ambos incluidos).", example: "azar(1, 4)" },
      { sig: "min(…)  max(…)", desc: "El menor o el mayor de varios valores.", example: "min(vida + 5, vida_max)" },
      { sig: "redondear(x)  piso(x)  techo(x)  abs(x)", desc: "Redondear, bajar, subir y valor absoluto.", example: "redondear(fuerza / 2)" },
    ],
  },
  {
    title: "Lógica y progreso",
    entries: [
      { sig: "si(condición, a, b)", desc: "Elige a si se cumple y b si no.", example: "si(tiene(sigilo), 3, 1)" },
      { sig: "tiene(habilidad)", desc: "1 si el lector tiene esa habilidad.", example: "tiene(sigilo)" },
      { sig: "objeto(id)", desc: "Cuántas unidades tiene de ese objeto.", example: "objeto(llave_oxidada) >= 1" },
      { sig: "visitado(sección)", desc: "1 si ya pasó por esa sección.", example: "visitado(taberna)" },
      { sig: "justo(actual, cambio)", desc: "Cambio justo en 0–100: subir cuesta más cuanto más alto estás.", example: "justo(afinidad, 20)" },
    ],
  },
];

export const EMOJI_CHOICES = ["❤️", "💪", "🤸", "🧠", "👁️", "🗣️", "🪙", "⚔️", "🛡️", "🔥", "💧", "🌿", "🗝️", "🧪", "📜", "🔦", "💎", "🐺", "✨", "🎯", "🔮", "🕯️", "🪓", "🏹"];

// --- Valores por defecto de reglas -----------------------------------------------------

export function emptyStat(d: GameDesign): StatDef {
  return { id: slugId("nueva estadistica", d.stats.map((s) => s.id)), name: "", icon: "⭐", description: "", kind: "numero", initial: "0", min: "", max: "", derived: "", visible: true, assignable: false, group: "" };
}
export function emptySkill(d: GameDesign): SkillDef {
  return { id: slugId("nueva habilidad", d.skills.map((s) => s.id)), name: "", icon: "✨", description: "", visible: true, modifiers: [] };
}
export function emptyItem(d: GameDesign): ItemDef {
  return { id: slugId("nuevo objeto", d.items.map((s) => s.id)), name: "", icon: "🎒", category: "otro", description: "", modifiers: [], consumable: false, useEffects: [], visible: true };
}

// --- Consultas de ficha ------------------------------------------------------------------

/** Estado inicial de ejemplo (sin repartir ni entrar en ninguna sección). */
export function initialState(d: GameDesign, chapterId?: string): PlayState {
  return newGame(d, Math.random, chapterId);
}

/** Máximo visible de una estadística (o null si no tiene). */
export function statMax(d: GameDesign, s: PlayState, id: string): number | null {
  const def = d.stats.find((x) => x.id === id);
  if (!def) return null;
  if (def.kind === "par") return 100;
  if (def.kind === "bandera") return null;
  if (!def.max.trim()) return null;
  try {
    const v = evaluate(parseFormula(def.max), ctxFor(d, s, Math.random));
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

export interface StatGroup {
  name: string;
  stats: { def: StatDef; value: number; max: number | null; bonus: number }[];
}

/** Estadísticas visibles agrupadas (en el orden en que aparecen). */
export function visibleGroups(d: GameDesign, s: PlayState): StatGroup[] {
  const groups: StatGroup[] = [];
  for (const def of d.stats) {
    if (!def.visible) continue;
    const g = def.group.trim() || "Estadísticas";
    let grp = groups.find((x) => x.name === g);
    if (!grp) groups.push((grp = { name: g, stats: [] }));
    const value = statValue(d, s, def.id);
    const bonus = def.derived.trim() ? 0 : value - (s.vars[def.id] ?? 0);
    grp.stats.push({ def, value, max: statMax(d, s, def.id), bonus });
  }
  return groups;
}

export function nodeLabel(n: Pick<GNode, "title" | "body">): string {
  const t = n.title.trim();
  if (t) return t;
  const b = n.body.trim().replace(/\s+/g, " ");
  return b ? (b.length > 34 ? `${b.slice(0, 32)}…` : b) : "Sección sin título";
}

/** Secciones que llevan a `nodeId` (por opciones o por fallo de tirada). */
export function incomingNodes(ch: GChapter, nodeId: string): GNode[] {
  return ch.nodes.filter((n) => n.id !== nodeId && n.choices.some((c) => c.to === nodeId || c.check?.failTo === nodeId));
}

/** Secciones a las que lleva `node`, sin repetir. */
export function outgoingNodes(ch: GChapter, node: GNode): GNode[] {
  const ids: string[] = [];
  for (const c of node.choices) {
    for (const to of [c.to, c.check?.failTo ?? ""]) if (to && to !== node.id && !ids.includes(to)) ids.push(to);
  }
  return ids.map((id) => ch.nodes.find((n) => n.id === id)).filter((n): n is GNode => !!n);
}

export const newNodeId = () => shortId("s-");
