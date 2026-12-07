import { describe, expect, it } from "vitest";
import { checkFormula, evalFormula, FormulaError, parseFormula, type EvalCtx } from "../platform/formula";

const mk = (vars: Record<string, number> = {}, rngs: number[] = [0.5], extra: Partial<EvalCtx> = {}): EvalCtx => {
  let i = 0;
  return {
    get: (n) => vars[n],
    has: (s) => s === "sigilo",
    count: (i2) => (i2 === "espada" ? 2 : 0),
    visited: (n) => n === "inicio",
    rng: () => rngs[i++ % rngs.length],
    ...extra,
  };
};
const ev = (src: string, vars: Record<string, number> = {}, rngs?: number[]) => evalFormula(src, mk(vars, rngs));

describe("fórmulas", () => {
  it("precedencia y operadores", () => {
    expect(ev("2 + 3 * 4")).toBe(14);
    expect(ev("(2 + 3) * 4")).toBe(20);
    expect(ev("2 ^ 3 ^ 2")).toBe(512);
    expect(ev("-2 ^ 2")).toBe(-4);
    expect(ev("2 ^ -1")).toBe(0.5);
    expect(ev("10 % 4")).toBe(2);
    expect(ev("1 + 2 < 4")).toBe(1);
    expect(ev("no 1 == 2")).toBe(1);
    expect(ev("1 o 0 y 0")).toBe(1);
    expect(ev("(1 o 0) y 0")).toBe(0);
    expect(ev("3 = 3 && 2 != 3 || falso")).toBe(1);
    expect(ev("!verdadero")).toBe(0);
  });

  it("variables, división por cero y minúsculas", () => {
    expect(ev("fuerza * 2 + Vida", { fuerza: 3, vida: 4 })).toBe(10);
    expect(ev("5 / 0")).toBe(0);
    expect(ev("5 % 0")).toBe(0);
  });

  it("funciones", () => {
    expect(ev("min(3, 1, 2)")).toBe(1);
    expect(ev("max(3, 1, 2)")).toBe(3);
    expect(ev("abs(-4)")).toBe(4);
    expect(ev("redondear(2.5)")).toBe(3);
    expect(ev("piso(2.9)")).toBe(2);
    expect(ev("techo(2.1)")).toBe(3);
    expect(ev("si(1 > 2, 10, 20)")).toBe(20);
    expect(ev("tiene(sigilo)")).toBe(1);
    expect(ev('tiene("otra")')).toBe(0);
    expect(ev("objeto(espada) + objeto(\"daga\")")).toBe(2);
    expect(ev("visitado(inicio)")).toBe(1);
    expect(ev("visitado(final)")).toBe(0);
  });

  it("azar y dados con rng fijo", () => {
    expect(ev("dado(6)", {}, [0])).toBe(1);
    expect(ev("dado(6)", {}, [0.999])).toBe(6);
    expect(ev("dado(2, 6)", {}, [0.5, 0.5])).toBe(8);
    expect(ev("azar(1, 10)", {}, [0])).toBe(1);
    expect(ev("azar(10, 1)", {}, [0.999])).toBe(10);
    const dice: number[] = [];
    evalFormula("dado(3, 6)", mk({}, [0, 0.5, 0.99], { onRoll: (_f, v) => dice.push(v) }));
    expect(dice).toEqual([1, 4, 6]);
  });

  it("justo (fairmath)", () => {
    expect(ev("justo(50, 20)")).toBe(60);
    expect(ev("justo(50, -20)")).toBe(40);
    expect(ev("justo(100, 50)")).toBe(100);
    expect(ev("justo(0, -50)")).toBe(0);
  });

  it("errores en español", () => {
    const err = (s: string) => {
      try {
        parseFormula(s);
      } catch (e) {
        expect(e).toBeInstanceOf(FormulaError);
        return (e as Error).message;
      }
      return "";
    };
    expect(err("(1 + 2")).toBe("Falta cerrar un paréntesis");
    expect(err("foo(1)")).toBe("Función desconocida: foo");
    expect(err("")).toMatch(/vacía/);
    expect(err("1 +")).toMatch(/incompleta/);
    expect(err("1 + 2)")).toMatch(/Sobra/);
    expect(err("1 @ 2")).toMatch(/Carácter no válido/);
    expect(err('"abc')).toMatch(/comillas/);
    expect(err("si(1, 2)")).toMatch(/necesita 3/);
    expect(() => ev("fuersa + 1", { fuerza: 1 })).toThrow("No existe la estadística «fuersa»");
    expect(() => ev('"a" + 1')).toThrow(FormulaError);
  });

  it("referencias", () => {
    const r = checkFormula("fuerza + tiene(sigilo) * objeto(\"espada\") + visitado(inicio) + dado(1, 20)");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.refs).toEqual({ vars: ["fuerza"], skills: ["sigilo"], items: ["espada"], nodes: ["inicio"] });
    expect(checkFormula("1 +").ok).toBe(false);
  });
});
