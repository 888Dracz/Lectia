// Campo de fórmula compartido: validación en vivo, valor con los datos iniciales,
// chuleta de funciones y fichas para insertar estadísticas.
import { HelpCircle } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { evalFormula } from "../../../platform/formula";
import { ctxFor, formulaProblem, newGame, type GameDesign } from "../../../platform/gamebook";
import { FORMULA_HELP } from "../../../platform/gameUi";
import { Sheet } from "../../components/Sheet";
import { Icon } from "../../icons";

interface Props {
  value: string;
  onChange: (v: string) => void;
  design: GameDesign;
  placeholder?: string;
  label?: string;
  /** "condicion": el resultado se lee como Verdadero / Falso. */
  kind?: "valor" | "condicion";
  /** Ids de secciones válidos para visitado(). */
  nodeIds?: Set<string>;
  hint?: string;
}

export function FormulaInput({ value, onChange, design, placeholder, label, kind = "valor", nodeIds, hint }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const [focus, setFocus] = useState(false);
  const [help, setHelp] = useState(false);
  const state = useMemo(() => newGame(design), [design]);

  const status = useMemo(() => {
    if (!value.trim()) return { type: "empty" as const };
    const problem = formulaProblem(design, value, nodeIds);
    if (problem) return { type: "error" as const, text: problem };
    try {
      const v = evalFormula(value, ctxFor(design, state, Math.random));
      return { type: "ok" as const, v, dice: /dado|azar/.test(value) };
    } catch (e) {
      return { type: "error" as const, text: e instanceof Error ? e.message : "No se puede calcular" };
    }
  }, [value, design, state, nodeIds]);

  const insert = (text: string) => {
    const el = ref.current;
    const a = el?.selectionStart ?? value.length;
    const b = el?.selectionEnd ?? value.length;
    const pad = a > 0 && !/[\s(]$/.test(value.slice(0, a)) ? " " : "";
    const next = value.slice(0, a) + pad + text + value.slice(b);
    onChange(next);
    const pos = a + pad.length + text.length;
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(pos, pos);
    });
  };

  return (
    <div className="fx" onFocus={() => setFocus(true)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setFocus(false)}>
      {label && <label className="fx-label">{label}</label>}
      <div className="fx-row">
        <input
          ref={ref}
          className={`field mono fx-input ${status.type === "error" ? "bad" : ""}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label={label ?? "Fórmula"}
        />
        <button type="button" className="icon-btn fx-help" aria-label="Ayuda de fórmulas" onClick={() => setHelp(true)}>
          <HelpCircle size={20} />
        </button>
      </div>
      <div className={`fx-status ${status.type}`} role="status">
        {status.type === "empty" && <span>{hint ?? (kind === "condicion" ? "Sin condición: siempre disponible" : "Vacío")}</span>}
        {status.type === "error" && <span>✗ {status.text}</span>}
        {status.type === "ok" && (
          <span>
            ✓ {kind === "condicion" ? (status.v !== 0 ? "Verdadero" : "Falso") : `= ${Math.round(status.v * 100) / 100}`} con los valores iniciales{status.dice ? " (ejemplo de tirada)" : ""}
          </span>
        )}
      </div>
      {focus && design.stats.length > 0 && (
        <div className="fx-chips" onMouseDown={(e) => e.preventDefault()}>
          {design.stats.map((s) => (
            <button type="button" key={s.id} className="fx-chip" onClick={() => insert(s.id)}>
              <Icon name={s.icon} /> {s.id}
            </button>
          ))}
        </div>
      )}
      <Sheet open={help} onClose={() => setHelp(false)} title="Chuleta de fórmulas" height="82dvh">
        <p className="faint small" style={{ marginBottom: 10 }}>
          Escribe como en una calculadora. Usa el id de una estadística como si fuera un número. Toca «Usar» para añadir un ejemplo al campo.
        </p>
        {FORMULA_HELP.map((g) => (
          <section key={g.title} className="fx-help-group">
            <div className="eyebrow">{g.title}</div>
            {g.entries.map((e) => (
              <div key={e.sig} className="fx-help-row">
                <code className="fx-sig">{e.sig}</code>
                <span>{e.desc}</span>
                <span className="fx-ex">
                  <code>{e.example}</code>
                  <button type="button" className="btn btn-sm btn-outline" onClick={() => { insert(e.example); setHelp(false); }}>
                    Usar
                  </button>
                </span>
              </div>
            ))}
          </section>
        ))}
      </Sheet>
    </div>
  );
}
