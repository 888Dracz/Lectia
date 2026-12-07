// Piezas compartidas por las pestañas de la biblia de la historia.
import { ChevronDown, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { emptyBible, type StoryBible } from "../../../platform/bible";
import { designOf } from "../../../platform/gamebook";
import { usePlatform } from "../../../platform/store";
import type { Story } from "../../../platform/types";
import { Icon } from "../../icons";

/** Historia propia y su biblia (vacía si aún no existe). */
export function useStoryBible(storyId: string): { story: Story | undefined; bible: StoryBible } {
  const story = usePlatform((s) => s.myStories.find((x) => x.id === storyId));
  const bible = useMemo(() => story?.bible ?? emptyBible(), [story?.bible]);
  return { story, bible };
}

/** Capítulos disponibles para vincular (novela o bookgame). */
export function chapterList(story: Story | undefined): { id: string; title: string; body: string }[] {
  if (!story) return [];
  if (story.kind === "bookgame") return designOf(story).chapters.map((c) => ({ id: c.id, title: c.title, body: c.intro ?? "" }));
  return story.chapters.map((c) => ({ id: c.id, title: c.title, body: c.body }));
}

export function Lbl({ children }: { children: ReactNode }) {
  return <label className="field-label">{children}</label>;
}

/** Sección plegable de una ficha. */
export function Fold({ title, count, defaultOpen = false, children }: { title: string; count?: number; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`bk-fold ${open ? "open" : ""}`}>
      <button type="button" className="bk-fold-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="grow text-left">{title}</span>
        {count !== undefined && count > 0 && <span className="bk-count">{count}</span>}
        <ChevronDown size={18} className="bk-chev" />
      </button>
      {open && <div className="bk-fold-body">{children}</div>}
    </section>
  );
}

/** Texto separado por comas (alias, etiquetas). Mantiene lo escrito mientras se edita. */
export function CsvInput({ value, onChange, placeholder }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [text, setText] = useState(value.join(", "));
  useEffect(() => {
    setText((t) => (t.split(",").map((x) => x.trim()).filter(Boolean).join("|") === value.join("|") ? t : value.join(", ")));
  }, [value]);
  return (
    <input
      className="input"
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        setText(e.target.value);
        onChange(e.target.value.split(",").map((x) => x.trim()).filter(Boolean));
      }}
    />
  );
}

export function ColorRow({ value, options, onChange }: { value: string; options: string[]; onChange: (c: string) => void }) {
  return (
    <div className="bk-swatches" role="radiogroup" aria-label="Color">
      {options.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={c === value} aria-label={c} className={c === value ? "on" : ""} style={{ background: c }} onClick={() => onChange(c)} />
      ))}
    </div>
  );
}

export function EmojiRow({ value, options, onChange }: { value: string; options: string[]; onChange: (e: string) => void }) {
  return (
    <div className="bk-emojis" role="radiogroup" aria-label="Emoji">
      {options.map((e) => (
        <button key={e} type="button" role="radio" aria-checked={e === value} className={e === value ? "on" : ""} onClick={() => onChange(e)}>
          <Icon name={e} />
        </button>
      ))}
    </div>
  );
}

/** Selección múltiple con chips. */
export function MultiPick({ items, selected, onChange, empty }: { items: { id: string; label: string; emoji?: string }[]; selected: string[]; onChange: (ids: string[]) => void; empty?: string }) {
  if (!items.length) return <p className="faint small">{empty ?? "Nada que elegir todavía."}</p>;
  return (
    <div className="chip-row wrap">
      {items.map((it) => {
        const on = selected.includes(it.id);
        return (
          <button key={it.id} type="button" aria-pressed={on} className={`chip ${on ? "active" : ""}`} onClick={() => onChange(on ? selected.filter((x) => x !== it.id) : [...selected, it.id])}>
            {it.emoji && <span><Icon name={it.emoji} /></span>}
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({ emoji, title, text, action }: { emoji: string; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="bk-empty">
      <div className="bk-empty-emoji" aria-hidden>
        <Icon name={emoji} size={40} />
      </div>
      <b>{title}</b>
      <p className="faint small">{text}</p>
      {action}
    </div>
  );
}

export function Stepper({ value, onChange, min = 0, max = 99999, step = 1 }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number }) {
  return (
    <div className="bk-stepper">
      <button type="button" className="icon-btn" aria-label="Menos" onClick={() => onChange(Math.max(min, value - step))}>
        <Minus size={16} />
      </button>
      <input className="input num" type="number" value={value} min={min} max={max} onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || 0)))} />
      <button type="button" className="icon-btn" aria-label="Más" onClick={() => onChange(Math.min(max, value + step))}>
        <Plus size={16} />
      </button>
    </div>
  );
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
