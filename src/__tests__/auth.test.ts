import { beforeEach, describe, expect, it, vi } from "vitest";

// Base de datos en memoria para las pruebas.
const mem = new Map<string, unknown>();
vi.mock("../lib/db", () => ({
  getKV: async (k: string) => mem.get(k),
  setKV: async (k: string, v: unknown) => void (v === null ? mem.delete(k) : mem.set(k, structuredClone(v))),
}));

import { AuthError, ageProblem, checkPassword, emailProblem, loadAuth, passwordProblem, useAuth, usernameProblem } from "../platform/auth";
import { continueAsGuest, deleteMyAccount, initSession, recoverPassword, signIn, signOut, signUp } from "../platform/session";
import { storyById, usePlatform } from "../platform/store";

const base = { email: "Ana@Correo.com", password: "Lectura2026", name: "Ana", username: "ana_lee", role: "reader" as const, birthYear: 1995, avatar: "book-open", color: "#f2b544" };

beforeEach(async () => {
  mem.clear();
  usePlatform.setState({ account: null, balance: 0, txs: [], library: [], progress: {}, myStories: [], hydrated: false });
  await initSession();
});

describe("validaciones", () => {
  it("correo, usuario y edad", () => {
    expect(emailProblem("")).toBeTruthy();
    expect(emailProblem("ana@correo")).toBeTruthy();
    expect(emailProblem("ana@correo.com")).toBeNull();
    expect(usernameProblem("ab")).toBeTruthy();
    expect(usernameProblem("ana lee")).toBeTruthy();
    expect(usernameProblem(".ana")).toBeTruthy();
    expect(usernameProblem("ana_lee")).toBeNull();
    expect(ageProblem(null)).toBeTruthy();
    expect(ageProblem(2020, new Date("2026-06-01"))).toMatch(/13/);
    expect(ageProblem(1995, new Date("2026-06-01"))).toBeNull();
  });

  it("contraseña: longitud, letras y números, comunes y datos personales", () => {
    expect(passwordProblem("corta1")).toMatch(/8/);
    expect(passwordProblem("sololetrasaqui")).toMatch(/números/);
    expect(passwordProblem("12345678")).toBeTruthy();
    expect(passwordProblem("password1")).toBeTruthy();
    expect(passwordProblem("ana_lee2026", ["ana_lee"])).toMatch(/adivinar/);
    expect(passwordProblem("Lectura2026")).toBeNull();
    expect(checkPassword("").score).toBe(0);
    expect(checkPassword("Lectura2026").score).toBeGreaterThanOrEqual(2);
    expect(checkPassword("Una-Frase-Larga-Muy-Segura-9").score).toBe(4);
  });
});

describe("cuentas", () => {
  it("crea la cuenta, inicia sesión y entrega un código de recuperación", async () => {
    const code = await signUp(base);
    expect(code).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/);
    expect(useAuth.getState().session.id).toBe(usePlatform.getState().account!.id);
    expect(usePlatform.getState().account!.email).toBe("ana@correo.com");
    expect(usePlatform.getState().balance).toBe(50);
    // Nada de la contraseña queda en texto.
    expect(JSON.stringify([...mem.entries()])).not.toContain("Lectura2026");
  });

  it("rechaza correos y usuarios repetidos", async () => {
    await signUp(base);
    await signOut();
    await expect(signUp({ ...base, username: "otra_persona" })).rejects.toThrow(/Ya existe una cuenta/);
    await expect(signUp({ ...base, email: "otra@correo.com" })).rejects.toThrow(/ocupado/);
  });

  it("entra con correo o con usuario y sale", async () => {
    await signUp(base);
    const id = usePlatform.getState().account!.id;
    await signOut();
    expect(usePlatform.getState().account).toBeNull();
    await signIn("ANA@correo.com", "Lectura2026");
    expect(usePlatform.getState().account!.id).toBe(id);
    await signOut();
    await signIn("@ana_lee", "Lectura2026");
    expect(useAuth.getState().session.id).toBe(id);
  });

  it("los datos de cada cuenta están separados", async () => {
    await signUp(base);
    usePlatform.setState({ library: ["x"] });
    await signOut();
    expect(usePlatform.getState().library).toEqual([]);
    await signIn("ana_lee", "Lectura2026");
    expect(usePlatform.getState().library).toEqual(["x"]);
  });

  it("lo hecho sin cuenta pasa a la cuenta nueva", async () => {
    await continueAsGuest();
    usePlatform.setState({ library: ["guardada"] });
    await signUp(base);
    expect(usePlatform.getState().library).toEqual(["guardada"]);
  });

  it("no revela si la cuenta existe y bloquea tras cinco intentos", async () => {
    await signUp(base);
    await signOut();
    const wrong = await signIn("ana_lee", "mala").catch((e) => e as AuthError);
    const ghost = await signIn("nadie", "mala").catch((e) => e as AuthError);
    expect((wrong as AuthError).message).toBe((ghost as AuthError).message);
    for (let i = 0; i < 4; i++) await signIn("ana_lee", "mala").catch(() => undefined);
    const locked = await signIn("ana_lee", "Lectura2026").catch((e) => e as AuthError);
    expect((locked as AuthError).code).toBe("bloqueada");
  });

  it("recupera la contraseña con el código y el código viejo deja de servir", async () => {
    const code = await signUp(base);
    await signOut();
    await expect(recoverPassword("ana_lee", "AAAA-BBBB-CCCC-DDDD", "NuevaClave77")).rejects.toThrow(/no son correctos/);
    const next = await recoverPassword("ana@correo.com", code.toLowerCase(), "NuevaClave77");
    expect(next).not.toBe(code);
    expect(usePlatform.getState().account!.username).toBe("ana_lee");
    await signOut();
    await expect(signIn("ana_lee", "Lectura2026")).rejects.toThrow();
    await signIn("ana_lee", "NuevaClave77");
    await signOut();
    await expect(recoverPassword("ana_lee", code, "OtraClave88")).rejects.toThrow();
  });

  it("borra la cuenta y sus datos con la contraseña", async () => {
    await signUp(base);
    await expect(deleteMyAccount("incorrecta")).rejects.toThrow(/incorrecta/);
    expect(usePlatform.getState().account).not.toBeNull();
    await deleteMyAccount("Lectura2026");
    expect(usePlatform.getState().account).toBeNull();
    expect(useAuth.getState().session.id).toBeNull();
    await loadAuth();
    await expect(signIn("ana_lee", "Lectura2026")).rejects.toThrow();
    // El nombre de usuario queda libre.
    await signUp({ ...base, email: "otra@correo.com" });
    expect(storyById("no-existe")).toBeUndefined();
  });
});

describe("migración", () => {
  it("una cuenta anterior al inicio de sesión sigue dentro y conserva sus datos", async () => {
    mem.clear();
    mem.set("plataforma", { account: { id: "u-viejo", username: "viejo", name: "Viejo", avatar: "📚", color: "#fff", bio: "", role: "reader", birthYear: null, createdAt: 1 }, balance: 70, library: ["a"] });
    await initSession();
    expect(useAuth.getState().session.id).toBe("u-viejo");
    expect(usePlatform.getState().balance).toBe(70);
    expect(usePlatform.getState().library).toEqual(["a"]);
  });
});
