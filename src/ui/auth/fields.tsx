// Piezas de formulario de las pantallas de cuenta.
import { Check, Eye, EyeOff, LoaderCircle, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { checkPassword } from "../../platform/auth";

export function Field({
  label,
  icon: Ico,
  error,
  hint,
  right,
  ...input
}: {
  label: string;
  icon?: LucideIcon;
  error?: string | null;
  hint?: ReactNode;
  right?: ReactNode;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className={`af ${error ? "has-error" : ""}`}>
      <label htmlFor={id}>{label}</label>
      <div className="af-box">
        {Ico && <Ico size={18} className="af-icon" />}
        <input id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-e` : hint ? `${id}-h` : undefined} {...input} />
        {right}
      </div>
      {error ? (
        <div className="af-error" id={`${id}-e`} role="alert">
          <TriangleAlert size={13} /> {error}
        </div>
      ) : hint ? (
        <div className="af-hint" id={`${id}-h`}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}

export function PasswordField({ show: _s, ...props }: Omit<React.ComponentProps<typeof Field>, "type" | "right"> & { show?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <Field
      {...props}
      type={show ? "text" : "password"}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      right={
        <button type="button" className="af-eye" onClick={() => setShow((v) => !v)} aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={show}>
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      }
    />
  );
}

const LEVELS = ["", "Débil", "Aceptable", "Buena", "Muy segura"];

export function PasswordMeter({ value, personal }: { value: string; personal: string[] }) {
  const c = checkPassword(value, personal);
  const rule = (ok: boolean, text: string) => (
    <li className={ok ? "ok" : ""}>
      {ok ? <Check size={13} /> : <X size={13} />} {text}
    </li>
  );
  return (
    <div className="pm" aria-live="polite">
      <div className={`pm-bar s${c.score}`} aria-hidden>
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="pm-label">{value ? `Seguridad: ${LEVELS[c.score]}` : "Elige una contraseña segura"}</div>
      <ul>
        {rule(c.length, "Al menos 8 caracteres")}
        {rule(c.letter && c.number, "Letras y números")}
        {value ? rule(c.common, "Fácil de adivinar: no") : null}
      </ul>
    </div>
  );
}

export function SubmitButton({ busy, children, disabled }: { busy: boolean; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="submit" className="btn btn-primary btn-block auth-submit" disabled={busy || disabled}>
      {busy ? <LoaderCircle size={20} className="spin" /> : children}
    </button>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <div className="auth-alert" role="alert">
      <TriangleAlert size={18} />
      <span>{children}</span>
    </div>
  );
}
