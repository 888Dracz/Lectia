// Cuentas de Lectia: registro de cuentas, validaciones, credenciales y bloqueo por
// intentos fallidos. Todo es local al dispositivo (IndexedDB) y solo guarda hashes:
// nunca la contraseña ni el código de recuperación. Está pensado para que más
// adelante un servidor reemplace estas funciones sin cambiar las pantallas.
import { create } from "zustand";
import { getKV, setKV } from "../lib/db";
import { uid } from "../lib/util";
import { hashPassword, verifyPassword, type PasswordRecord } from "./security";

export interface AccountEntry {
  id: string;
  email: string | null;
  username: string;
  name: string;
  password: PasswordRecord | null;
  recovery: PasswordRecord | null;
  createdAt: number;
  fails: number;
  lockUntil: number;
}

export interface AuthStorage {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
}

let storage: AuthStorage = { get: getKV, set: setKV };
/** Solo para pruebas. */
export function setAuthStorage(s: AuthStorage) {
  storage = s;
}

const INDEX_KEY = "cuentas";
const SESSION_KEY = "sesion";

export interface SessionInfo {
  /** Cuenta con sesión iniciada. */
  id: string | null;
  /** La persona eligió explorar sin cuenta. */
  guest: boolean;
}

interface AuthStoreState {
  status: "loading" | "ready";
  session: SessionInfo;
}
export const useAuth = create<AuthStoreState>(() => ({ status: "loading", session: { id: null, guest: false } }));

let index: AccountEntry[] = [];

export const MIN_AGE = 13;
export const MIN_PASSWORD = 8;
export const MAX_ATTEMPTS = 5;

export class AuthError extends Error {
  constructor(
    message: string,
    readonly code: "credenciales" | "bloqueada" | "existe" | "invalida" | "sin_cuenta" = "invalida",
    readonly retryInMs = 0
  ) {
    super(message);
  }
}

// --- Validaciones ---------------------------------------------------------------

export const normEmail = (e: string) => e.trim().toLowerCase();
export const normUser = (u: string) => u.trim().toLowerCase().replace(/^@/, "");

export function emailProblem(email: string): string | null {
  const e = normEmail(email);
  if (!e) return "Escribe tu correo";
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return "Ese correo no parece válido";
  return null;
}

export function usernameProblem(username: string): string | null {
  const u = normUser(username);
  if (u.length < 3) return "Usa al menos 3 caracteres";
  if (u.length > 24) return "Máximo 24 caracteres";
  if (!/^[a-z0-9_.]+$/.test(u)) return "Solo letras sin tilde, números, punto y guion bajo";
  if (/^[._]|[._]$/.test(u)) return "No puede empezar ni terminar con punto o guion bajo";
  return null;
}

const COMMON = new Set(["12345678", "123456789", "1234567890", "password", "password1", "contrasena", "contrasena1", "qwertyui", "qwerty123", "11111111", "abc12345", "iloveyou", "lectia123", "admin123"]);

export interface PasswordCheck {
  length: boolean;
  letter: boolean;
  number: boolean;
  common: boolean;
  /** 0 (vacía) a 4 (muy fuerte). */
  score: 0 | 1 | 2 | 3 | 4;
}

export function checkPassword(pw: string, personal: string[] = []): PasswordCheck {
  const length = pw.length >= MIN_PASSWORD;
  const letter = /\p{L}/u.test(pw);
  const number = /\d/.test(pw);
  const lower = pw.toLowerCase();
  const common = !COMMON.has(lower) && !personal.some((p) => p.length >= 3 && lower.includes(p.toLowerCase()));
  let score = 0;
  if (pw) {
    score = 1;
    if (length && letter && number && common) score = 2;
    if (score === 2 && pw.length >= 12) score = 3;
    if (score === 3 && /[^\p{L}\d]/u.test(pw) && /\p{Lu}/u.test(pw) && /\p{Ll}/u.test(pw)) score = 4;
  }
  return { length, letter, number, common, score: score as PasswordCheck["score"] };
}

export function passwordProblem(pw: string, personal: string[] = []): string | null {
  const c = checkPassword(pw, personal);
  if (!c.length) return `Usa al menos ${MIN_PASSWORD} caracteres`;
  if (!c.letter || !c.number) return "Combina letras y números";
  if (!c.common) return "Esa contraseña es muy fácil de adivinar";
  return null;
}

export function ageProblem(year: number | null, now = new Date()): string | null {
  if (year === null || !Number.isFinite(year)) return "Escribe tu año de nacimiento";
  const age = now.getFullYear() - year;
  if (year < 1900 || age < 0) return "Ese año no es válido";
  if (age < MIN_AGE) return `Lectia es para personas de ${MIN_AGE} años o más`;
  return null;
}

// --- Registro ---------------------------------------------------------------

async function saveIndex() {
  await storage.set(INDEX_KEY, index);
}

export async function saveSession(s: SessionInfo) {
  useAuth.setState({ session: s });
  await storage.set(SESSION_KEY, s);
}

export function accountEntry(id: string | null): AccountEntry | undefined {
  return id ? index.find((a) => a.id === id) : undefined;
}

export function findAccount(identifier: string): AccountEntry | undefined {
  const v = identifier.trim();
  if (v.includes("@") && !v.startsWith("@")) return index.find((a) => a.email === normEmail(v));
  return index.find((a) => a.username === normUser(v));
}

export const emailTaken = (email: string, except?: string) => index.some((a) => a.email === normEmail(email) && a.id !== except);
export const usernameTaken = (u: string, except?: string) => index.some((a) => a.username === normUser(u) && a.id !== except);

/** Carga el registro y la sesión guardados. Devuelve datos antiguos sin migrar, si los hay. */
export async function loadAuth(): Promise<SessionInfo> {
  index = (await storage.get<AccountEntry[]>(INDEX_KEY).catch(() => undefined)) ?? [];
  const s = (await storage.get<SessionInfo>(SESSION_KEY).catch(() => undefined)) ?? { id: null, guest: false };
  if (s.id && !index.some((a) => a.id === s.id)) s.id = null;
  useAuth.setState({ status: "ready", session: s });
  return s;
}

/** Registra una cuenta que ya existía antes de que hubiera inicio de sesión (sin correo). */
export async function registerLegacy(input: { id: string; username: string; name: string; password: PasswordRecord | null; createdAt: number }) {
  if (index.some((a) => a.id === input.id)) return;
  index.push({ id: input.id, email: null, username: normUser(input.username), name: input.name, password: input.password, recovery: null, createdAt: input.createdAt, fails: 0, lockUntil: 0 });
  await saveIndex();
}

// --- Código de recuperación -----------------------------------------------------

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin 0/O/1/I/L

export function generateRecoveryCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const chars = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]);
  return [0, 4, 8, 12].map((i) => chars.slice(i, i + 4).join("")).join("-");
}

const normCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "");

// --- Operaciones ------------------------------------------------------------------

export interface NewAccountInput {
  email: string;
  password: string;
  name: string;
  username: string;
  id?: string;
}

/** Crea el registro de una cuenta. Devuelve su id y el código de recuperación (se muestra una sola vez). */
export async function createCredentials(input: NewAccountInput): Promise<{ id: string; recoveryCode: string }> {
  const email = emailProblem(input.email);
  if (email) throw new AuthError(email);
  const user = usernameProblem(input.username);
  if (user) throw new AuthError(user);
  const pw = passwordProblem(input.password, [normUser(input.username), normEmail(input.email).split("@")[0]]);
  if (pw) throw new AuthError(pw);
  if (emailTaken(input.email)) throw new AuthError("Ya existe una cuenta con ese correo. Inicia sesión.", "existe");
  if (usernameTaken(input.username)) throw new AuthError("Ese nombre de usuario ya está ocupado", "existe");
  const recoveryCode = generateRecoveryCode();
  const entry: AccountEntry = {
    id: input.id ?? uid("u-"),
    email: normEmail(input.email),
    username: normUser(input.username),
    name: input.name.trim(),
    password: await hashPassword(input.password),
    recovery: await hashPassword(normCode(recoveryCode)),
    createdAt: Date.now(),
    fails: 0,
    lockUntil: 0,
  };
  index.push(entry);
  await saveIndex();
  return { id: entry.id, recoveryCode };
}

function lockMs(fails: number): number {
  return Math.min(15 * 60_000, 30_000 * 2 ** Math.max(0, fails - MAX_ATTEMPTS));
}

const GENERIC = "Correo o contraseña incorrectos";

/** Comprueba credenciales con bloqueo progresivo tras varios intentos fallidos. */
export async function checkCredentials(identifier: string, password: string, now = Date.now()): Promise<AccountEntry> {
  const entry = findAccount(identifier);
  if (!entry) {
    // Se hace el mismo trabajo para no revelar si la cuenta existe por el tiempo de respuesta.
    await hashPassword(password || "x");
    throw new AuthError(GENERIC, "credenciales");
  }
  if (entry.lockUntil > now) {
    const secs = Math.ceil((entry.lockUntil - now) / 1000);
    throw new AuthError(`Demasiados intentos. Inténtalo de nuevo en ${secs >= 60 ? `${Math.ceil(secs / 60)} min` : `${secs} s`}.`, "bloqueada", entry.lockUntil - now);
  }
  if (!entry.password) throw new AuthError("Esta cuenta aún no tiene contraseña. Usa «Olvidé mi contraseña» o complétala desde tu perfil.", "sin_cuenta");
  if (!(await verifyPassword(password, entry.password))) {
    entry.fails += 1;
    if (entry.fails >= MAX_ATTEMPTS) entry.lockUntil = now + lockMs(entry.fails);
    await saveIndex();
    throw new AuthError(GENERIC, "credenciales");
  }
  entry.fails = 0;
  entry.lockUntil = 0;
  await saveIndex();
  return entry;
}

/** Verifica la contraseña de la cuenta con sesión (para acciones delicadas). */
export async function verifyAccountPassword(id: string | null, password: string): Promise<boolean> {
  const e = accountEntry(id);
  return !!e?.password && verifyPassword(password, e.password);
}

export const hasPassword = (id: string | null) => !!accountEntry(id)?.password;

export async function setAccountPassword(id: string, password: string): Promise<string> {
  const e = accountEntry(id);
  if (!e) throw new AuthError("Cuenta no encontrada", "sin_cuenta");
  const problem = passwordProblem(password, [e.username, (e.email ?? "").split("@")[0]]);
  if (problem) throw new AuthError(problem);
  e.password = await hashPassword(password);
  e.fails = 0;
  e.lockUntil = 0;
  // Cada cambio de contraseña genera un código de recuperación nuevo.
  const code = generateRecoveryCode();
  e.recovery = await hashPassword(normCode(code));
  await saveIndex();
  return code;
}

/** Cambia la contraseña con la actual. Devuelve el nuevo código de recuperación. */
export async function changePassword(id: string, current: string | null, next: string): Promise<string> {
  const e = accountEntry(id);
  if (!e) throw new AuthError("Cuenta no encontrada", "sin_cuenta");
  if (e.password && !(current && (await verifyPassword(current, e.password)))) throw new AuthError("La contraseña actual no es correcta", "credenciales");
  return setAccountPassword(id, next);
}

/** Restablece la contraseña con el código de recuperación. */
export async function resetWithRecovery(identifier: string, code: string, newPassword: string, now = Date.now()): Promise<{ id: string; recoveryCode: string }> {
  const e = findAccount(identifier);
  const fail = () => new AuthError("El correo o el código de recuperación no son correctos", "credenciales");
  if (!e || !e.recovery) {
    await hashPassword(code || "x");
    throw fail();
  }
  if (e.lockUntil > now) throw new AuthError("Demasiados intentos. Espera un momento y vuelve a probar.", "bloqueada", e.lockUntil - now);
  if (!(await verifyPassword(normCode(code), e.recovery))) {
    e.fails += 1;
    if (e.fails >= MAX_ATTEMPTS) e.lockUntil = now + lockMs(e.fails);
    await saveIndex();
    throw fail();
  }
  const recoveryCode = await setAccountPassword(e.id, newPassword);
  return { id: e.id, recoveryCode };
}

export async function setAccountEmail(id: string, email: string) {
  const e = accountEntry(id);
  if (!e) throw new AuthError("Cuenta no encontrada", "sin_cuenta");
  const problem = emailProblem(email);
  if (problem) throw new AuthError(problem);
  if (emailTaken(email, id)) throw new AuthError("Ya existe una cuenta con ese correo", "existe");
  e.email = normEmail(email);
  await saveIndex();
}

export async function updateEntryProfile(id: string, patch: { name?: string }) {
  const e = accountEntry(id);
  if (e && patch.name !== undefined) {
    e.name = patch.name;
    await saveIndex();
  }
}

export async function removeAccount(id: string) {
  index = index.filter((a) => a.id !== id);
  await saveIndex();
}
