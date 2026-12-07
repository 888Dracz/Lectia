// Lenguaje de fórmulas para los bookgames (condiciones, efectos, tiradas,
// estadísticas derivadas). Sin `eval`: tokenizador + descenso recursivo.
//
// Precedencia (de menor a mayor): o < y < no < comparación < + - < * / % <
// menos unario < ^ < primario. Todo resultado es un número (booleanos = 1/0).

export class FormulaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FormulaError";
  }
}

export type Ast =
  | { t: "num"; v: number }
  | { t: "str"; v: string }
  | { t: "var"; name: string }
  | { t: "un"; op: "-" | "no"; a: Ast }
  | { t: "bin"; op: BinOp; a: Ast; b: Ast }
  | { t: "call"; name: string; args: Ast[] };

export type BinOp = "+" | "-" | "*" | "/" | "%" | "^" | "<" | "<=" | ">" | ">=" | "==" | "!=" | "y" | "o";

export interface Refs {
  vars: string[];
  skills: string[];
  items: string[];
  nodes: string[];
}

export interface EvalCtx {
  get(name: string): number | undefined;
  has(skill: string): boolean;
  count(item: string): number;
  visited(node: string): boolean;
  rng(): number;
  /** Opcional: se llama por cada dado lanzado (caras, valor). */
  onRoll?(faces: number, value: number): void;
}

/** Funciones del lenguaje: [mínimo de argumentos, máximo]. */
export const FUNCTIONS: Record<string, [number, number]> = {
  min: [1, 99],
  max: [1, 99],
  abs: [1, 1],
  redondear: [1, 1],
  piso: [1, 1],
  techo: [1, 1],
  azar: [2, 2],
  dado: [1, 2],
  si: [3, 3],
  tiene: [1, 1],
  objeto: [1, 1],
  visitado: [1, 1],
  justo: [2, 2],
};

export const KEYWORDS = ["y", "o", "no", "verdadero", "falso"];

/** Palabras que no se pueden usar como id de estadística. */
export const RESERVED_WORDS: string[] = [...Object.keys(FUNCTIONS), ...KEYWORDS];

// --- Tokenizador ---------------------------------------------------------------

type Tok =
  | { k: "num"; v: number }
  | { k: "str"; v: string }
  | { k: "id"; v: string }
  | { k: "op"; v: string }
  | { k: "("; }
  | { k: ")" }
  | { k: "," };

const isLetter = (c: string) => /[\p{L}_]/u.test(c);
const isDigit = (c: string) => c >= "0" && c <= "9";

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) {
      i++;
    } else if (isDigit(c) || (c === "." && isDigit(src[i + 1] ?? ""))) {
      let j = i;
      while (j < src.length && (isDigit(src[j]) || src[j] === ".")) j++;
      const raw = src.slice(i, j);
      const v = Number(raw);
      if (!Number.isFinite(v)) throw new FormulaError(`Número no válido: «${raw}»`);
      out.push({ k: "num", v });
      i = j;
    } else if (isLetter(c)) {
      let j = i;
      while (j < src.length && (isLetter(src[j]) || isDigit(src[j]))) j++;
      out.push({ k: "id", v: src.slice(i, j) });
      i = j;
    } else if (c === '"' || c === "“" || c === "«") {
      const close = c === '"' ? '"' : c === "“" ? "”" : "»";
      const j = src.indexOf(close, i + 1);
      if (j < 0) throw new FormulaError("Falta cerrar unas comillas");
      out.push({ k: "str", v: src.slice(i + 1, j) });
      i = j + 1;
    } else if (c === "(") {
      out.push({ k: "(" });
      i++;
    } else if (c === ")") {
      out.push({ k: ")" });
      i++;
    } else if (c === ",") {
      out.push({ k: "," });
      i++;
    } else {
      const two = src.slice(i, i + 2);
      if (["<=", ">=", "==", "!=", "&&", "||"].includes(two)) {
        out.push({ k: "op", v: two });
        i += 2;
      } else if ("+-*/%^<>=!".includes(c)) {
        out.push({ k: "op", v: c });
        i++;
      } else {
        throw new FormulaError(`Carácter no válido: «${c}»`);
      }
    }
  }
  return out;
}

// --- Parser --------------------------------------------------------------------

const describe = (t: Tok | undefined): string => {
  if (!t) return "el final de la fórmula";
  if (t.k === "num") return `«${t.v}»`;
  if (t.k === "str") return `«"${t.v}"»`;
  if (t.k === "id") return `«${t.v}»`;
  if (t.k === "op") return `«${t.v}»`;
  return `«${t.k}»`;
};

const NAME_ARG = new Set(["tiene", "objeto", "visitado"]);

class Parser {
  private p = 0;
  constructor(private toks: Tok[]) {}

  parse(): Ast {
    if (!this.toks.length) throw new FormulaError("La fórmula está vacía");
    const a = this.or();
    const t = this.toks[this.p];
    if (t) {
      if (t.k === ")") throw new FormulaError("Sobra un paréntesis de cierre «)»");
      throw new FormulaError(`No se esperaba ${describe(t)} aquí`);
    }
    return a;
  }

  private peek(): Tok | undefined {
    return this.toks[this.p];
  }

  private isWord(w: string): boolean {
    const t = this.peek();
    return !!t && t.k === "id" && t.v.toLowerCase() === w;
  }

  private isOp(...ops: string[]): string | null {
    const t = this.peek();
    return t && t.k === "op" && ops.includes(t.v) ? t.v : null;
  }

  private or(): Ast {
    let a = this.and();
    while (this.isWord("o") || this.isOp("||")) {
      this.p++;
      a = { t: "bin", op: "o", a, b: this.and() };
    }
    return a;
  }

  private and(): Ast {
    let a = this.not();
    while (this.isWord("y") || this.isOp("&&")) {
      this.p++;
      a = { t: "bin", op: "y", a, b: this.not() };
    }
    return a;
  }

  private not(): Ast {
    if (this.isWord("no") || this.isOp("!")) {
      this.p++;
      return { t: "un", op: "no", a: this.not() };
    }
    return this.cmp();
  }

  private cmp(): Ast {
    let a = this.add();
    for (;;) {
      const op = this.isOp("<", "<=", ">", ">=", "==", "=", "!=");
      if (!op) return a;
      this.p++;
      a = { t: "bin", op: (op === "=" ? "==" : op) as BinOp, a, b: this.add() };
    }
  }

  private add(): Ast {
    let a = this.mul();
    for (;;) {
      const op = this.isOp("+", "-");
      if (!op) return a;
      this.p++;
      a = { t: "bin", op: op as BinOp, a, b: this.mul() };
    }
  }

  private mul(): Ast {
    let a = this.unary();
    for (;;) {
      const op = this.isOp("*", "/", "%");
      if (!op) return a;
      this.p++;
      a = { t: "bin", op: op as BinOp, a, b: this.unary() };
    }
  }

  private unary(): Ast {
    if (this.isOp("-")) {
      this.p++;
      return { t: "un", op: "-", a: this.unary() };
    }
    if (this.isOp("+")) {
      this.p++;
      return this.unary();
    }
    return this.pow();
  }

  private pow(): Ast {
    const base = this.primary();
    if (this.isOp("^")) {
      this.p++;
      return { t: "bin", op: "^", a: base, b: this.unary() };
    }
    return base;
  }

  private primary(): Ast {
    const t = this.peek();
    if (!t) throw new FormulaError("La fórmula está incompleta: falta un valor al final");
    this.p++;
    if (t.k === "num") return { t: "num", v: t.v };
    if (t.k === "str") return { t: "str", v: t.v };
    if (t.k === "(") {
      const a = this.or();
      if (this.peek()?.k !== ")") throw new FormulaError("Falta cerrar un paréntesis");
      this.p++;
      return a;
    }
    if (t.k === "id") {
      const lower = t.v.toLowerCase();
      if (lower === "verdadero") return { t: "num", v: 1 };
      if (lower === "falso") return { t: "num", v: 0 };
      if (this.peek()?.k === "(") return this.call(t.v);
      if (lower === "y" || lower === "o" || lower === "no") throw new FormulaError(`«${t.v}» es una palabra reservada y no puede usarse como valor`);
      return { t: "var", name: lower };
    }
    if (t.k === ")") throw new FormulaError("Sobra un paréntesis de cierre «)»");
    if (t.k === ",") throw new FormulaError("Sobra una coma «,»");
    throw new FormulaError(`Falta un valor antes de ${describe(t)}`);
  }

  private call(rawName: string): Ast {
    const name = rawName.toLowerCase();
    const range = FUNCTIONS[name];
    if (!range) throw new FormulaError(`Función desconocida: ${rawName}`);
    this.p++; // (
    const args: Ast[] = [];
    if (this.peek()?.k === ")") {
      this.p++;
    } else {
      for (;;) {
        args.push(this.or());
        const t = this.peek();
        if (t?.k === ",") {
          this.p++;
          continue;
        }
        if (t?.k === ")") {
          this.p++;
          break;
        }
        throw new FormulaError(`Falta cerrar el paréntesis de ${rawName}(…)`);
      }
    }
    const [lo, hi] = range;
    if (args.length < lo || args.length > hi) {
      const expect = lo === hi ? `${lo}` : hi >= 99 ? `al menos ${lo}` : `${lo} o ${hi}`;
      throw new FormulaError(`${rawName}() necesita ${expect} argumento${lo === 1 && hi === 1 ? "" : "s"}, y recibió ${args.length}`);
    }
    if (NAME_ARG.has(name)) {
      const a = args[0];
      if (a.t !== "var" && a.t !== "str") throw new FormulaError(`${rawName}() espera un nombre, por ejemplo ${rawName}(sigilo)`);
    }
    return { t: "call", name, args };
  }
}

export function parseFormula(src: string): Ast {
  return new Parser(tokenize(src)).parse();
}

// --- Referencias ---------------------------------------------------------------

export function refsOf(ast: Ast): Refs {
  const r: Refs = { vars: [], skills: [], items: [], nodes: [] };
  const add = (list: string[], v: string) => {
    if (!list.includes(v)) list.push(v);
  };
  const walk = (a: Ast) => {
    switch (a.t) {
      case "var":
        add(r.vars, a.name);
        break;
      case "un":
        walk(a.a);
        break;
      case "bin":
        walk(a.a);
        walk(a.b);
        break;
      case "call": {
        if (NAME_ARG.has(a.name)) {
          const arg = a.args[0];
          const name = arg.t === "var" ? arg.name : arg.t === "str" ? arg.v.toLowerCase() : "";
          add(a.name === "tiene" ? r.skills : a.name === "objeto" ? r.items : r.nodes, name);
        } else a.args.forEach(walk);
        break;
      }
      default:
        break;
    }
  };
  walk(ast);
  return r;
}

export function checkFormula(src: string): { ok: true; refs: Refs } | { ok: false; error: string } {
  try {
    return { ok: true, refs: refsOf(parseFormula(src)) };
  } catch (e) {
    return { ok: false, error: e instanceof FormulaError ? e.message : "Fórmula no válida" };
  }
}

// --- Evaluación ----------------------------------------------------------------

const fin = (n: number) => (Number.isFinite(n) ? n : 0);

function nameOf(a: Ast): string {
  return a.t === "var" ? a.name : a.t === "str" ? a.v.toLowerCase() : "";
}

export function evaluate(ast: Ast, ctx: EvalCtx): number {
  const ev = (a: Ast): number => evaluate(a, ctx);
  switch (ast.t) {
    case "num":
      return ast.v;
    case "str":
      throw new FormulaError(`Un texto como "${ast.v}" solo sirve dentro de tiene(), objeto() o visitado()`);
    case "var": {
      const v = ctx.get(ast.name);
      if (v === undefined) throw new FormulaError(`No existe la estadística «${ast.name}»`);
      return v;
    }
    case "un": {
      const v = ev(ast.a);
      return ast.op === "-" ? -v : v === 0 ? 1 : 0;
    }
    case "bin": {
      if (ast.op === "y") return ev(ast.a) !== 0 && ev(ast.b) !== 0 ? 1 : 0;
      if (ast.op === "o") return ev(ast.a) !== 0 || ev(ast.b) !== 0 ? 1 : 0;
      const a = ev(ast.a);
      const b = ev(ast.b);
      switch (ast.op) {
        case "+":
          return a + b;
        case "-":
          return a - b;
        case "*":
          return a * b;
        case "/":
          return b === 0 ? 0 : fin(a / b);
        case "%":
          return b === 0 ? 0 : fin(a % b);
        case "^":
          return fin(Math.pow(a, b));
        case "<":
          return a < b ? 1 : 0;
        case "<=":
          return a <= b ? 1 : 0;
        case ">":
          return a > b ? 1 : 0;
        case ">=":
          return a >= b ? 1 : 0;
        case "==":
          return a === b ? 1 : 0;
        case "!=":
          return a !== b ? 1 : 0;
        default:
          return 0;
      }
    }
    case "call": {
      const { name, args } = ast;
      switch (name) {
        case "min":
          return Math.min(...args.map(ev));
        case "max":
          return Math.max(...args.map(ev));
        case "abs":
          return Math.abs(ev(args[0]));
        case "redondear":
          return Math.round(ev(args[0]));
        case "piso":
          return Math.floor(ev(args[0]));
        case "techo":
          return Math.ceil(ev(args[0]));
        case "azar": {
          const a = Math.round(ev(args[0]));
          const b = Math.round(ev(args[1]));
          const lo = Math.min(a, b);
          const hi = Math.max(a, b);
          return lo + Math.floor(ctx.rng() * (hi - lo + 1));
        }
        case "dado": {
          const n = args.length === 2 ? Math.max(0, Math.min(100, Math.round(ev(args[0])))) : 1;
          const faces = Math.max(1, Math.round(ev(args[args.length - 1])));
          let sum = 0;
          for (let i = 0; i < n; i++) {
            const v = Math.min(faces, Math.floor(ctx.rng() * faces) + 1);
            ctx.onRoll?.(faces, v);
            sum += v;
          }
          return sum;
        }
        case "si":
          return ev(args[0]) !== 0 ? ev(args[1]) : ev(args[2]);
        case "tiene":
          return ctx.has(nameOf(args[0])) ? 1 : 0;
        case "objeto":
          return ctx.count(nameOf(args[0]));
        case "visitado":
          return ctx.visited(nameOf(args[0])) ? 1 : 0;
        case "justo": {
          const cur = ev(args[0]);
          const d = ev(args[1]);
          return Math.round(d >= 0 ? cur + ((100 - cur) * d) / 100 : cur + (cur * d) / 100);
        }
        default:
          throw new FormulaError(`Función desconocida: ${name}`);
      }
    }
  }
}

const cache = new Map<string, Ast>();

export function evalFormula(src: string, ctx: EvalCtx): number {
  let ast = cache.get(src);
  if (!ast) {
    ast = parseFormula(src);
    if (cache.size > 500) cache.clear();
    cache.set(src, ast);
  }
  return evaluate(ast, ctx);
}
