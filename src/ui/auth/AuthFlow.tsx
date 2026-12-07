// Bienvenida, registro, inicio de sesión y recuperación de la contraseña.
import { ArrowLeft, BookOpen, Check, Copy, KeyRound, Library, Mail, PenLine, ShieldCheck, Sparkles, User, UserRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { create } from "zustand";
import {
  AuthError,
  ageProblem,
  emailProblem,
  emailTaken,
  normUser,
  passwordProblem,
  usernameProblem,
  usernameTaken,
} from "../../platform/auth";
import { continueAsGuest, recoverPassword, signIn, signUp } from "../../platform/session";
import type { AccountRole } from "../../platform/types";
import { toast } from "../../store/ui";
import { AVATAR_ICONS, Icon } from "../icons";
import { Field, FormError, PasswordField, PasswordMeter, SubmitButton } from "./fields";
import { LegalSheet, type LegalDoc } from "./LegalSheet";

/** Código de recuperación recién creado: se muestra una vez antes de seguir. */
export const useRecoveryCode = create<{ code: string | null }>(() => ({ code: null }));
export const showRecoveryCode = (code: string) => useRecoveryCode.setState({ code });

const COLORS = ["#f2b544", "#9b8cff", "#ff7aa2", "#45d0c1", "#6aa8ff", "#4fd68a", "#ff9f43", "#ff6b6b"];

type View = "welcome" | "signin" | "signup" | "forgot";

export function AuthFlow({ gate = false }: { gate?: boolean }) {
  const [view, setView] = useState<View>("welcome");
  const [legal, setLegal] = useState<LegalDoc | null>(null);
  const [prefill, setPrefill] = useState("");
  return (
    <div className={`auth ${gate ? "gate" : ""}`}>
      <div className="auth-card">
        {view === "welcome" ? (
          <Welcome gate={gate} go={setView} legal={setLegal} />
        ) : (
          <>
            <button type="button" className="auth-back" onClick={() => setView("welcome")}>
              <ArrowLeft size={18} /> Volver
            </button>
            {view === "signin" && <SignIn go={setView} prefill={prefill} />}
            {view === "signup" && <SignUp go={setView} legal={setLegal} onTaken={(e) => (setPrefill(e), setView("signin"))} />}
            {view === "forgot" && <Forgot />}
          </>
        )}
      </div>
      <LegalSheet doc={legal} onClose={() => setLegal(null)} />
    </div>
  );
}

function Brand({ small }: { small?: boolean }) {
  return (
    <div className={`auth-brand ${small ? "small" : ""}`}>
      <img src={`${import.meta.env.BASE_URL}icon-512-v2.png`} alt="" />
      <span>Lectia</span>
    </div>
  );
}

function Welcome({ gate, go, legal }: { gate: boolean; go: (v: View) => void; legal: (d: LegalDoc) => void }) {
  return (
    <>
      <Brand />
      <h1 className="auth-title">Lee, escribe y juega historias</h1>
      <p className="auth-sub">Una comunidad de lectores y escritores. Descubre novelas, vive bookgames donde tú decides y publica las tuyas.</p>
      <ul className="auth-points">
        <li>
          <BookOpen size={20} />
          <span>
            <b>Lee sin límites</b>
            Novelas por capítulos y tu propia biblioteca.
          </span>
        </li>
        <li>
          <PenLine size={20} />
          <span>
            <b>Escribe tu historia</b>
            Herramientas para personajes, mapas y mundos.
          </span>
        </li>
        <li>
          <Sparkles size={20} />
          <span>
            <b>Juega bookgames</b>
            Cada decisión cambia el final.
          </span>
        </li>
      </ul>
      <div className="auth-actions">
        <button type="button" className="btn btn-primary btn-block auth-submit" onClick={() => go("signup")}>
          Crear cuenta
        </button>
        <button type="button" className="btn btn-outline btn-block auth-submit" onClick={() => go("signin")}>
          Iniciar sesión
        </button>
        {gate && (
          <button type="button" className="auth-link" onClick={() => void continueAsGuest()}>
            Explorar sin cuenta
          </button>
        )}
      </div>
      <p className="auth-legal">
        Al continuar aceptas los{" "}
        <button type="button" onClick={() => legal("terms")}>
          Términos de uso
        </button>{" "}
        y la{" "}
        <button type="button" onClick={() => legal("privacy")}>
          Política de privacidad
        </button>
        .
      </p>
    </>
  );
}

function useCountdown(ms: number) {
  const [until, setUntil] = useState(0);
  const [, tick] = useState(0);
  useEffect(() => {
    if (ms > 0) setUntil(Date.now() + ms);
  }, [ms]);
  useEffect(() => {
    if (until <= Date.now()) return;
    const t = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(t);
  }, [until]);
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}

function SignIn({ go, prefill }: { go: (v: View) => void; prefill: string }) {
  const [id, setId] = useState(prefill);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const wait = useCountdown(retry);
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (!id.trim() || !pw) return setError("Escribe tu correo o usuario y tu contraseña");
        setBusy(true);
        setError(null);
        try {
          await signIn(id, pw);
        } catch (err) {
          setError(err instanceof Error ? err.message : "No se pudo iniciar sesión");
          if (err instanceof AuthError && err.code === "bloqueada") setRetry(err.retryInMs);
          setPw("");
        } finally {
          setBusy(false);
        }
      }}
    >
      <Brand small />
      <h1 className="auth-title">Te damos la bienvenida</h1>
      <p className="auth-sub">Inicia sesión para seguir leyendo donde lo dejaste.</p>
      {error && <FormError>{error}</FormError>}
      <Field label="Correo o usuario" icon={UserRound} name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={id} onChange={(e) => setId(e.target.value)} autoFocus={!prefill} />
      <PasswordField label="Contraseña" icon={KeyRound} name="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus={!!prefill} />
      <button type="button" className="auth-link left" onClick={() => go("forgot")}>
        ¿Olvidaste tu contraseña?
      </button>
      <SubmitButton busy={busy} disabled={wait > 0}>
        {wait > 0 ? `Espera ${wait} s` : "Iniciar sesión"}
      </SubmitButton>
      <p className="auth-switch">
        ¿No tienes cuenta?{" "}
        <button type="button" onClick={() => go("signup")}>
          Crear cuenta
        </button>
      </p>
    </form>
  );
}

function SignUp({ go, legal, onTaken }: { go: (v: View) => void; legal: (d: LegalDoc) => void; onTaken: (email: string) => void }) {
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [role, setRole] = useState<AccountRole>("reader");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [year, setYear] = useState("");
  const [avatar, setAvatar] = useState(AVATAR_ICONS[0]);
  const [color, setColor] = useState(COLORS[0]);
  const [accept, setAccept] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const touch = (k: string) => setTouched((t) => ({ ...t, [k]: true }));
  const personal = useMemo(() => [normUser(username), email.split("@")[0]], [username, email]);

  const errs = {
    email: emailProblem(email) ?? (emailTaken(email) ? "Ya existe una cuenta con ese correo" : null),
    pw: passwordProblem(pw, personal),
    pw2: pw2 && pw !== pw2 ? "Las contraseñas no coinciden" : !pw2 ? "Repite tu contraseña" : null,
    name: name.trim().length < 2 ? "Escribe tu nombre" : null,
    username: usernameProblem(username) ?? (usernameTaken(username) ? "Ese usuario ya está ocupado" : null),
    year: ageProblem(year ? Number(year) : null),
  };
  const show = (k: keyof typeof errs) => (touched[k] ? errs[k] : null);
  const step0 = !errs.email && !errs.pw && !errs.pw2;
  const step1 = !errs.name && !errs.username && !errs.year;

  const next = () => {
    if (step === 0) {
      setTouched((t) => ({ ...t, email: true, pw: true, pw2: true }));
      if (step0) setStep(1);
    } else if (step === 1) {
      setTouched((t) => ({ ...t, name: true, username: true, year: true }));
      if (step1) setStep(2);
    }
  };

  const submit = async () => {
    if (!accept) return;
    setBusy(true);
    setError(null);
    try {
      const code = await signUp({ email, password: pw, name, username, role, birthYear: Number(year), avatar, color });
      showRecoveryCode(code);
    } catch (err) {
      if (err instanceof AuthError && err.code === "existe" && /correo/.test(err.message)) onTaken(email);
      setError(err instanceof Error ? err.message : "No se pudo crear la cuenta");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (step < 2) next();
        else void submit();
      }}
    >
      <Brand small />
      <div className="auth-steps" aria-label={`Paso ${step + 1} de 3`}>
        {[0, 1, 2].map((i) => (
          <i key={i} className={i <= step ? "on" : ""} />
        ))}
      </div>
      {step > 0 && (
        <button type="button" className="auth-link left" onClick={() => setStep(step - 1)}>
          <ArrowLeft size={14} /> Paso anterior
        </button>
      )}

      {step === 0 && (
        <>
          <h1 className="auth-title">Crea tu cuenta</h1>
          <p className="auth-sub">Con tu correo podrás entrar desde cualquier lugar.</p>
          <Field label="Correo electrónico" icon={Mail} type="email" name="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => touch("email")} error={show("email")} autoFocus />
          <PasswordField label="Contraseña" icon={KeyRound} name="new-password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} onBlur={() => touch("pw")} error={show("pw")} />
          <PasswordMeter value={pw} personal={personal} />
          <PasswordField label="Repite la contraseña" icon={KeyRound} name="confirm-password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} onBlur={() => touch("pw2")} error={show("pw2")} />
        </>
      )}

      {step === 1 && (
        <>
          <h1 className="auth-title">Cuéntanos de ti</h1>
          <p className="auth-sub">Así te verán en la comunidad.</p>
          <div className="role-pick" role="radiogroup" aria-label="Tipo de cuenta">
            {(
              [
                ["reader", Library, "Lector", "Lee, comenta y apoya a tus escritores favoritos."],
                ["writer", PenLine, "Escritor", "Lee y además publica tus novelas y bookgames."],
              ] as const
            ).map(([r, Ico, t, d]) => (
              <button key={r} type="button" role="radio" aria-checked={role === r} className={`role-card ${role === r ? "on" : ""}`} onClick={() => setRole(r)}>
                <Ico size={26} className="role-ico" />
                <b>{t}</b>
                <span className="faint small">{d}</span>
                {role === r && <Check size={18} className="role-check" />}
              </button>
            ))}
          </div>
          <p className="faint small auth-note">Puedes pasar de lector a escritor cuando quieras.</p>
          <Field label="Nombre" icon={User} name="name" autoComplete="name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} onBlur={() => touch("name")} error={show("name")} placeholder="Cómo quieres que te vean" />
          <Field
            label="Nombre de usuario"
            icon={UserRound}
            name="nickname"
            autoComplete="nickname"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={24}
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))}
            onBlur={() => touch("username")}
            error={show("username")}
            hint={username && !errs.username ? <span className="af-ok"><Check size={13} /> @{normUser(username)} está disponible</span> : "Letras, números, punto y guion bajo"}
          />
          <Field label="Año de nacimiento" icon={Sparkles} inputMode="numeric" name="bday-year" autoComplete="bday-year" maxLength={4} value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))} onBlur={() => touch("year")} error={show("year")} placeholder="2004" hint="Para comprobar la edad mínima (13 años) y comparar tu velocidad de lectura. No se muestra." />
          <div className="af-label">Avatar</div>
          <div className="setup-avatar">
            <span className="avatar big" style={{ ["--av" as string]: color }}>
              <Icon name={avatar} />
            </span>
            <div className="icon-grid" role="radiogroup" aria-label="Avatar">
              {AVATAR_ICONS.slice(0, 18).map((a) => (
                <button key={a} type="button" role="radio" aria-checked={avatar === a} aria-label={a} className={avatar === a ? "on" : ""} onClick={() => setAvatar(a)}>
                  <Icon name={a} />
                </button>
              ))}
            </div>
          </div>
          <div className="color-row" role="radiogroup" aria-label="Color">
            {COLORS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={`Color ${c}`} className={color === c ? "on" : ""} style={{ background: c }} onClick={() => setColor(c)} />
            ))}
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <h1 className="auth-title">Último paso</h1>
          <p className="auth-sub">Revisa tus datos y confirma.</p>
          <div className="auth-summary">
            <span className="avatar" style={{ ["--av" as string]: color }}>
              <Icon name={avatar} />
            </span>
            <div>
              <b>{name}</b>
              <div className="faint small">
                @{normUser(username)} · {role === "writer" ? "Escritor" : "Lector"}
              </div>
              <div className="faint small">{email.trim().toLowerCase()}</div>
            </div>
          </div>
          <div className="auth-info">
            <ShieldCheck size={18} />
            <span>Al terminar te daremos un <b>código de recuperación</b>. Guárdalo: es la única forma de recuperar tu cuenta si olvidas la contraseña.</span>
          </div>
          <label className="auth-check">
            <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
            <span>
              Tengo 13 años o más y acepto los{" "}
              <button type="button" onClick={() => legal("terms")}>
                Términos de uso
              </button>{" "}
              y la{" "}
              <button type="button" onClick={() => legal("privacy")}>
                Política de privacidad
              </button>
              .
            </span>
          </label>
          {error && <FormError>{error}</FormError>}
        </>
      )}

      <SubmitButton busy={busy} disabled={step === 2 && !accept}>
        {step < 2 ? "Continuar" : "Crear mi cuenta"}
      </SubmitButton>
      <p className="auth-switch">
        ¿Ya tienes cuenta?{" "}
        <button type="button" onClick={() => go("signin")}>
          Iniciar sesión
        </button>
      </p>
    </form>
  );
}

function Forgot() {
  const [id, setId] = useState("");
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const problem = passwordProblem(pw, [normUser(id), id.split("@")[0]]);
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (!id.trim() || !code.trim()) return setError("Escribe tu correo o usuario y tu código de recuperación");
        if (problem) return setError(problem);
        if (pw !== pw2) return setError("Las contraseñas no coinciden");
        setBusy(true);
        setError(null);
        try {
          showRecoveryCode(await recoverPassword(id, code, pw));
          toast("Contraseña actualizada", { tone: "success" });
        } catch (err) {
          setError(err instanceof Error ? err.message : "No se pudo restablecer");
        } finally {
          setBusy(false);
        }
      }}
    >
      <Brand small />
      <h1 className="auth-title">Recupera tu cuenta</h1>
      <p className="auth-sub">Usa el código de recuperación que te dimos al crear tu cuenta o al cambiar tu contraseña.</p>
      {error && <FormError>{error}</FormError>}
      <Field label="Correo o usuario" icon={UserRound} name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={id} onChange={(e) => setId(e.target.value)} autoFocus />
      <Field label="Código de recuperación" icon={KeyRound} name="recovery" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="XXXX-XXXX-XXXX-XXXX" className="mono" />
      <PasswordField label="Nueva contraseña" icon={KeyRound} name="new-password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      <PasswordMeter value={pw} personal={[normUser(id)]} />
      <PasswordField label="Repite la nueva contraseña" icon={KeyRound} name="confirm-password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      <SubmitButton busy={busy}>Cambiar contraseña</SubmitButton>
      <p className="auth-hint">¿Perdiste también el código? Sin él no podemos verificar que la cuenta es tuya.</p>
    </form>
  );
}

/** Pantalla que muestra el código de recuperación hasta que la persona confirma que lo guardó. */
export function RecoveryCodeScreen() {
  const code = useRecoveryCode((s) => s.code);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!code) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      toast("No se pudo copiar. Anótalo a mano.", { tone: "error" });
    }
  };
  return (
    <div className="auth gate" role="dialog" aria-modal="true" aria-labelledby="rc-title">
      <div className="auth-card">
        <Brand small />
        <div className="rc-icon">
          <ShieldCheck size={34} />
        </div>
        <h1 className="auth-title" id="rc-title">
          Guarda tu código de recuperación
        </h1>
        <p className="auth-sub">Si olvidas tu contraseña, este código es la única forma de recuperar tu cuenta. Lo verás solo esta vez.</p>
        <div className="rc-code" aria-label={`Código: ${code}`}>
          {code}
        </div>
        <button type="button" className="btn btn-outline btn-block auth-submit" onClick={copy}>
          {copied ? <Check size={18} /> : <Copy size={18} />} {copied ? "Copiado" : "Copiar código"}
        </button>
        <p className="faint small auth-note">Guárdalo en un gestor de contraseñas o anótalo en un lugar seguro. No lo compartas con nadie.</p>
        <label className="auth-check">
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
          <span>Ya guardé mi código de recuperación en un lugar seguro.</span>
        </label>
        <button type="button" className="btn btn-primary btn-block auth-submit" disabled={!saved} onClick={() => useRecoveryCode.setState({ code: null })}>
          Continuar
        </button>
      </div>
    </div>
  );
}
