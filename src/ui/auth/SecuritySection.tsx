// Perfil › Cuenta y seguridad: correo, contraseña, cerrar sesión y eliminar la cuenta.
import { ChevronRight, KeyRound, LogOut, Mail, ShieldAlert, Trash2 } from "lucide-react";
import { useState } from "react";
import { accountEntry, AuthError, emailProblem, passwordProblem, useAuth } from "../../platform/auth";
import { changeMyPassword, completeEmail, createMissingPassword, deleteMyAccount, signOut } from "../../platform/session";
import { usePlatform } from "../../platform/store";
import { toast } from "../../store/ui";
import { Sheet } from "../components/Sheet";
import { Field, FormError, PasswordField, PasswordMeter, SubmitButton } from "./fields";
import { showRecoveryCode } from "./AuthFlow";

export function SecuritySection() {
  const account = usePlatform((s) => s.account)!;
  const id = useAuth((s) => s.session.id);
  // Se relee al cambiar la cuenta (correo, contraseña).
  const entry = accountEntry(id);
  const [sheet, setSheet] = useState<"pw" | "email" | "delete" | null>(null);
  const [, bump] = useState(0);
  const hasPw = !!entry?.password;
  const email = entry?.email ?? account.email ?? null;
  const close = () => {
    setSheet(null);
    bump((n) => n + 1);
  };
  return (
    <section className="section">
      <div className="section-title">Cuenta y seguridad</div>
      {(!email || !hasPw) && (
        <div className="guest-banner">
          <ShieldAlert size={22} />
          <div className="grow">
            <b>Completa tu cuenta</b>
            <div className="faint small">{!email ? "Añade un correo" : ""}{!email && !hasPw ? " y " : ""}{!hasPw ? "crea una contraseña" : ""} para proteger tu cuenta.</div>
          </div>
        </div>
      )}
      <div className="list card-flat">
        <button className="sec-row" onClick={() => setSheet("email")}>
          <Mail size={19} />
          <span className="grow">
            <b>Correo</b>
            <span className="faint small">{email ?? "Sin correo"}</span>
          </span>
          {!email && <ChevronRight size={18} className="faint" />}
        </button>
        <button className="sec-row" onClick={() => setSheet("pw")}>
          <KeyRound size={19} />
          <span className="grow">
            <b>{hasPw ? "Cambiar contraseña" : "Crear contraseña"}</b>
            <span className="faint small">{hasPw ? "También genera un código de recuperación nuevo" : "Protege tu cuenta"}</span>
          </span>
          <ChevronRight size={18} className="faint" />
        </button>
        <button
          className="sec-row"
          onClick={async () => {
            await signOut();
            toast("Sesión cerrada");
          }}
        >
          <LogOut size={19} />
          <span className="grow">
            <b>Cerrar sesión</b>
            <span className="faint small">Tus datos se quedan guardados en tu cuenta</span>
          </span>
        </button>
        <button className="sec-row danger" onClick={() => setSheet("delete")}>
          <Trash2 size={19} />
          <span className="grow">
            <b>Eliminar mi cuenta</b>
            <span className="small">Borra tu cuenta y todos tus datos</span>
          </span>
        </button>
      </div>
      <PasswordSheet open={sheet === "pw"} hasPw={hasPw} onClose={close} />
      <EmailSheet open={sheet === "email"} current={email} onClose={close} />
      <DeleteSheet open={sheet === "delete"} hasPw={hasPw} onClose={close} />
    </section>
  );
}

function PasswordSheet({ open, hasPw, onClose }: { open: boolean; hasPw: boolean; onClose: () => void }) {
  const [current, setCurrent] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const reset = () => {
    setCurrent("");
    setPw("");
    setPw2("");
    setError(null);
    onClose();
  };
  return (
    <Sheet open={open} onClose={reset} title={hasPw ? "Cambiar contraseña" : "Crear contraseña"}>
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          const problem = passwordProblem(pw);
          if (problem) return setError(problem);
          if (pw !== pw2) return setError("Las contraseñas no coinciden");
          setBusy(true);
          setError(null);
          try {
            const code = hasPw ? await changeMyPassword(current, pw) : await createMissingPassword(pw);
            reset();
            toast("Contraseña guardada", { tone: "success" });
            showRecoveryCode(code);
          } catch (err) {
            setError(err instanceof Error ? err.message : "No se pudo guardar");
          } finally {
            setBusy(false);
          }
        }}
      >
        {error && <FormError>{error}</FormError>}
        {hasPw && <PasswordField label="Contraseña actual" icon={KeyRound} name="current-password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />}
        <PasswordField label="Nueva contraseña" icon={KeyRound} name="new-password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <PasswordMeter value={pw} personal={[]} />
        <PasswordField label="Repite la nueva contraseña" icon={KeyRound} name="confirm-password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        <SubmitButton busy={busy}>Guardar contraseña</SubmitButton>
      </form>
    </Sheet>
  );
}

function EmailSheet({ open, current, onClose }: { open: boolean; current: string | null; onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} title={current ? "Tu correo" : "Añadir correo"}>
      {current ? (
        <p className="faint">Tu cuenta usa <b>{current}</b>. Por ahora el correo no se puede cambiar.</p>
      ) : (
        <form
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            const problem = emailProblem(email);
            if (problem) return setError(problem);
            setBusy(true);
            try {
              await completeEmail(email);
              toast("Correo guardado", { tone: "success" });
              onClose();
            } catch (err) {
              setError(err instanceof AuthError || err instanceof Error ? err.message : "No se pudo guardar");
            } finally {
              setBusy(false);
            }
          }}
        >
          {error && <FormError>{error}</FormError>}
          <Field label="Correo electrónico" icon={Mail} type="email" name="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
          <SubmitButton busy={busy}>Guardar correo</SubmitButton>
        </form>
      )}
    </Sheet>
  );
}

function DeleteSheet({ open, hasPw, onClose }: { open: boolean; hasPw: boolean; onClose: () => void }) {
  const [pw, setPw] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} title="Eliminar mi cuenta">
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await deleteMyAccount(pw);
            toast("Tu cuenta se eliminó");
          } catch (err) {
            setError(err instanceof Error ? err.message : "No se pudo eliminar");
            setBusy(false);
          }
        }}
      >
        <div className="guard-warning" role="alert">
          <ShieldAlert size={20} />
          <div>
            <b>Esta acción no se puede deshacer.</b>
            <ul>
              <li>Se borran tu perfil, biblioteca, progreso, comentarios y Dracmas.</li>
              <li>Se borran tus historias, capítulos, personajes, mapas y notas.</li>
              <li>Tu nombre de usuario quedará libre para otras personas.</li>
            </ul>
          </div>
        </div>
        {error && <FormError>{error}</FormError>}
        {hasPw ? (
          <PasswordField label="Escribe tu contraseña para confirmar" icon={KeyRound} name="current-password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        ) : (
          <p className="faint small">Esta cuenta no tiene contraseña. Puedes eliminarla directamente.</p>
        )}
        <div className="guard-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-danger" disabled={busy || (hasPw && !pw)}>
            Eliminar cuenta
          </button>
        </div>
      </form>
    </Sheet>
  );
}
