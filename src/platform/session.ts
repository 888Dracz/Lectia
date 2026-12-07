// Sesión: crear cuenta, entrar, salir, recuperar la contraseña y borrar la cuenta.
// Une el registro de cuentas (auth.ts) con los datos de cada persona (store.ts).
import { getKV, setKV } from "../lib/db";
import {
  AuthError,
  accountEntry,
  changePassword,
  checkCredentials,
  createCredentials,
  loadAuth,
  registerLegacy,
  removeAccount,
  resetWithRecovery,
  saveSession,
  setAccountEmail,
  setAccountPassword,
  updateEntryProfile,
  useAuth,
  verifyAccountPassword,
} from "./auth";
import { adoptGuestData, createAccount, dataKeyFor, eraseData, flushSave, loadData, updateAccount, usePlatform, type PlatformState } from "./store";
import type { AccountRole } from "./types";

const MIGRATED = "cuentas-migradas";

/** Arranque: carga cuentas y sesión, migra datos anteriores y carga los datos de quien está dentro. */
export async function initSession(): Promise<void> {
  await loadAuth();
  if (!(await getKV<boolean>(MIGRATED).catch(() => undefined))) {
    const legacy = await getKV<Partial<PlatformState>>("plataforma").catch(() => undefined);
    if (legacy) {
      const acc = legacy.account;
      if (acc) {
        await registerLegacy({ id: acc.id, username: acc.username, name: acc.name, password: acc.password ?? null, createdAt: acc.createdAt });
        const { password: _p, ...rest } = acc;
        await setKV(dataKeyFor(acc.id), { ...legacy, account: rest });
        await saveSession({ id: acc.id, guest: false });
      } else {
        await setKV(dataKeyFor(null), legacy);
        await saveSession({ id: null, guest: true });
      }
    }
    await setKV(MIGRATED, true);
  }
  await loadData(useAuth.getState().session.id);
}

export interface SignUpInput {
  email: string;
  password: string;
  name: string;
  username: string;
  role: AccountRole;
  birthYear: number;
  avatar: string;
  color: string;
}

/** Crea la cuenta, inicia sesión y devuelve el código de recuperación (se muestra una vez). */
export async function signUp(input: SignUpInput): Promise<string> {
  const { id, recoveryCode } = await createCredentials({ email: input.email, password: input.password, name: input.name, username: input.username });
  try {
    await adoptGuestData(id);
    createAccount({ id, email: input.email.trim().toLowerCase(), name: input.name, username: input.username, role: input.role, birthYear: input.birthYear, avatar: input.avatar, color: input.color });
    await flushSave();
    await saveSession({ id, guest: false });
  } catch (e) {
    await removeAccount(id);
    throw e;
  }
  return recoveryCode;
}

export async function signIn(identifier: string, password: string): Promise<void> {
  const entry = await checkCredentials(identifier, password);
  await loadData(entry.id);
  await saveSession({ id: entry.id, guest: false });
}

export async function signOut(): Promise<void> {
  await flushSave();
  await saveSession({ id: null, guest: true });
  await loadData(null);
}

export async function continueAsGuest(): Promise<void> {
  await saveSession({ id: null, guest: true });
}

/** Vuelve a la pantalla de bienvenida (por ejemplo desde «Explorar sin cuenta»). */
export async function showWelcome(): Promise<void> {
  await saveSession({ id: null, guest: false });
}

/** Restablece la contraseña con el código de recuperación y entra a la cuenta. */
export async function recoverPassword(identifier: string, code: string, newPassword: string): Promise<string> {
  const { id, recoveryCode } = await resetWithRecovery(identifier, code, newPassword);
  await loadData(id);
  await saveSession({ id, guest: false });
  return recoveryCode;
}

export async function changeMyPassword(current: string | null, next: string): Promise<string> {
  const id = useAuth.getState().session.id;
  if (!id) throw new AuthError("Inicia sesión primero", "sin_cuenta");
  return changePassword(id, current, next);
}

/** Para cuentas antiguas sin contraseña: la crea sin pedir la actual. */
export async function createMissingPassword(next: string): Promise<string> {
  const id = useAuth.getState().session.id;
  if (!id) throw new AuthError("Inicia sesión primero", "sin_cuenta");
  return setAccountPassword(id, next);
}

export async function completeEmail(email: string) {
  const id = useAuth.getState().session.id;
  if (!id) throw new AuthError("Inicia sesión primero", "sin_cuenta");
  await setAccountEmail(id, email);
  updateAccount({ email: email.trim().toLowerCase() });
}

export async function renameAccount(name: string) {
  const id = useAuth.getState().session.id;
  if (id) await updateEntryProfile(id, { name });
}

/** Borra la cuenta y todos sus datos del dispositivo. Pide la contraseña. */
export async function deleteMyAccount(password: string): Promise<void> {
  const id = useAuth.getState().session.id;
  if (!id) throw new AuthError("Inicia sesión primero", "sin_cuenta");
  if (accountEntry(id)?.password && !(await verifyAccountPassword(id, password))) throw new AuthError("Contraseña incorrecta", "credenciales");
  await eraseData(id);
  await removeAccount(id);
  await saveSession({ id: null, guest: false });
  usePlatform.setState({ hydrated: false });
  await loadData(null);
}
