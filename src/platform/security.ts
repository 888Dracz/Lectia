// Contraseña de la cuenta: se guarda solo un hash PBKDF2 (SHA-256) con sal, nunca
// la contraseña. Se pide para acciones que no se pueden deshacer (borrar
// capítulos o historias).
const ITERATIONS = 120_000;

const toB64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf instanceof Uint8Array ? buf : new Uint8Array(buf))));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(password: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: ITERATIONS }, key, 256);
  return toB64(bits);
}

export interface PasswordRecord {
  hash: string;
  salt: string;
}

export const MIN_PASSWORD = 8;

export function passwordProblem(pw: string, confirm?: string): string | null {
  if (pw.length < MIN_PASSWORD) return `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres`;
  if (!/\p{L}/u.test(pw) || !/\d/.test(pw)) return "Combina letras y números";
  if (confirm !== undefined && pw !== confirm) return "Las contraseñas no coinciden";
  return null;
}

export async function hashPassword(password: string): Promise<PasswordRecord> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { hash: await derive(password, salt), salt: toB64(salt) };
}

export async function verifyPassword(password: string, rec: PasswordRecord): Promise<boolean> {
  const hash = await derive(password, fromB64(rec.salt));
  // Comparación de tiempo constante.
  if (hash.length !== rec.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ rec.hash.charCodeAt(i);
  return diff === 0;
}
