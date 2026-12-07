// Confirmación de acciones irreversibles (borrar capítulos o historias): muestra
// una advertencia y pide la contraseña de la cuenta. Si la cuenta aún no tiene
// contraseña, la crea en ese momento.
import { Lock, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { create } from "zustand";
import { hasPassword, passwordProblem as authPasswordProblem, useAuth, verifyAccountPassword } from "../../platform/auth";
import { createMissingPassword } from "../../platform/session";
import { usePlatform } from "../../platform/store";
import { showRecoveryCode } from "../auth/AuthFlow";
import { Sheet } from "../components/Sheet";

interface GuardRequest {
  id: number;
  title: string;
  warning: string;
  points: string[];
  confirm: string;
  resolve: (ok: boolean) => void;
}

const useGuard = create<{ current: GuardRequest | null }>(() => ({ current: null }));
let nextId = 1;

/** Pide advertencia + contraseña. Devuelve true si la contraseña es correcta y se confirmó. */
export function confirmWithPassword(opts: { title: string; warning: string; points?: string[]; confirm?: string }): Promise<boolean> {
  return new Promise((resolve) =>
    useGuard.setState({ current: { id: nextId++, title: opts.title, warning: opts.warning, points: opts.points ?? [], confirm: opts.confirm ?? "Eliminar", resolve } })
  );
}

export function PasswordGuardHost() {
  const req = useGuard((s) => s.current);
  return req ? <GuardSheet key={req.id} req={req} /> : null;
}

function GuardSheet({ req }: { req: GuardRequest }) {
  const account = usePlatform((s) => s.account);
  const id = useAuth((st) => st.session.id);
  const record = hasPassword(id);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(true);

  const finish = (ok: boolean) => {
    setOpen(false);
    req.resolve(ok);
    useGuard.setState({ current: null });
  };

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      if (!record) {
        const problem = authPasswordProblem(pw) ?? (pw !== pw2 ? "Las contraseñas no coinciden" : null);
        if (problem) return setError(problem);
        showRecoveryCode(await createMissingPassword(pw));
        finish(true);
      } else if (await verifyAccountPassword(id, pw)) {
        finish(true);
      } else {
        setError("Contraseña incorrecta");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={() => finish(false)} title={req.title}>
      <form
        className="guard"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="guard-warning" role="alert">
          <TriangleAlert size={20} />
          <div>
            <b>{req.warning}</b>
            {req.points.length > 0 && (
              <ul>
                {req.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {!account ? (
          <p className="faint">Necesitas una cuenta para hacer esto.</p>
        ) : (
          <>
            <label className="field-label" htmlFor="guard-pw">
              <Lock size={12} /> {record ? "Escribe tu contraseña para confirmar" : "Crea una contraseña para proteger tu cuenta"}
            </label>
            <input id="guard-pw" className="input" type="password" autoComplete={record ? "current-password" : "new-password"} value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
            {!record && (
              <>
                <label className="field-label" htmlFor="guard-pw2">
                  Repite la contraseña
                </label>
                <input id="guard-pw2" className="input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
                <p className="faint small">Se pedirá cada vez que quieras borrar algo que no se puede recuperar.</p>
              </>
            )}
            {error && <p className="guard-error">{error}</p>}
            <div className="guard-actions">
              <button type="button" className="btn btn-ghost" onClick={() => finish(false)}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-danger" disabled={busy || !pw}>
                {req.confirm}
              </button>
            </div>
          </>
        )}
      </form>
    </Sheet>
  );
}
