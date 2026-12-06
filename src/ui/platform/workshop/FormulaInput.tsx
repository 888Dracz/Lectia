// Campo de fórmula compartido (en construcción: por ahora es un campo de texto).
import type { GameDesign } from "../../../platform/gamebook";

export function FormulaInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; design: GameDesign; placeholder?: string }) {
  return <input className="input mono" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} spellCheck={false} autoCapitalize="off" autoCorrect="off" />;
}
