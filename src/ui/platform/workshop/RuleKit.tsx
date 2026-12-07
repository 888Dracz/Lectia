// Piezas de edición de reglas compartidas: formularios de estadística, habilidad y objeto,
// modificadores, lista de efectos y la hoja para crear efectos (también "creando ahí mismo").
import { ArrowDown, ArrowUp, EyeOff, Minus, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { ITEM_CATEGORIES, slugId, type Effect, type GameDesign, type ItemCategory, type ItemDef, type Modifier, type SkillDef, type StatDef } from "../../../platform/gamebook";
import { describeEffect, emptyItem, emptySkill } from "../../../platform/gameUi";
import { Segmented, Switch } from "../../components/controls";
import { Sheet } from "../../components/Sheet";
import { FormulaInput } from "./FormulaInput";
import { GAME_ICONS, Icon } from "../../icons";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="rk-field">
      <label className="rk-label">{label}</label>
      {children}
      {hint && <div className="faint small rk-hint">{hint}</div>}
    </div>
  );
}

export function SwitchRow({ label, hint, on, onChange, disabled }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className={`rk-switch ${disabled ? "off" : ""}`}>
      <span className="grow">
        <b>{label}</b>
        {hint && <span className="faint small">{hint}</span>}
      </span>
      <Switch on={on} onChange={(v) => !disabled && onChange(v)} label={label} />
    </div>
  );
}

export function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="rk-icons">
      <span className="rk-icon-input" aria-label="Icono elegido"><Icon name={value} size={24} /></span>
      <div className="rk-icon-row">
        {GAME_ICONS.map((e) => (
          <button type="button" key={e} className={value === e ? "on" : ""} onClick={() => onChange(e)} aria-label={`Icono ${e}`}>
            <Icon name={e} />
          </button>
        ))}
      </div>
    </div>
  );
}

// --- Modificadores ------------------------------------------------------------------

export function ModifiersEditor({ design, value, onChange }: { design: GameDesign; value: Modifier[]; onChange: (m: Modifier[]) => void }) {
  const set = (i: number, p: Partial<Modifier>) => onChange(value.map((m, k) => (k === i ? { ...m, ...p } : m)));
  return (
    <div className="rk-mods">
      {value.map((m, i) => (
        <div key={i} className="rk-mod">
          <div className="rk-mod-head">
            <select className="field" value={m.stat} onChange={(e) => set(i, { stat: e.target.value })} aria-label="Estadística que modifica">
              {!design.stats.some((s) => s.id === m.stat) && <option value={m.stat}>{m.stat || "Elige…"}</option>}
              {design.stats.map((s) => (
                <option key={s.id} value={s.id}>
                  <Icon name={s.icon} /> {s.name || s.id}
                </option>
              ))}
            </select>
            <button type="button" className="icon-btn" aria-label="Quitar modificador" onClick={() => onChange(value.filter((_, k) => k !== i))}>
              <Trash2 size={18} />
            </button>
          </div>
          <FormulaInput design={design} value={m.value} onChange={(v) => set(i, { value: v })} placeholder="1" hint="Se suma a la estadística mientras la tengas" />
        </div>
      ))}
      <button type="button" className="btn btn-sm btn-outline" disabled={!design.stats.length} onClick={() => onChange([...value, { stat: design.stats[0]?.id ?? "", value: "1" }])}>
        <Plus size={15} /> Añadir modificador
      </button>
      {!design.stats.length && <div className="faint small">Primero crea alguna estadística.</div>}
    </div>
  );
}

// --- Estadística ----------------------------------------------------------------------

export function StatForm({ draft, onChange, design }: { draft: StatDef; onChange: (s: StatDef) => void; design: GameDesign }) {
  const set = (p: Partial<StatDef>) => onChange({ ...draft, ...p });
  const groups = Array.from(new Set(design.stats.map((s) => s.group.trim()).filter(Boolean)));
  const derived = !!draft.derived.trim();
  const setKind = (kind: StatDef["kind"]) => {
    if (kind === "bandera") set({ kind, initial: "0", min: "0", max: "1" });
    else if (kind === "par") set({ kind, initial: "50", min: "0", max: "100" });
    else set({ kind, min: draft.kind === "numero" ? draft.min : "", max: draft.kind === "numero" ? draft.max : "" });
  };
  return (
    <div className="rk-form">
      <Field label="Icono">
        <IconPicker value={draft.icon} onChange={(icon) => set({ icon })} />
      </Field>
      <Field label="Nombre" hint={`Se usa en fórmulas como «${draft.id}»`}>
        <input className="field" value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Fuerza, Cordura, Fama…" />
      </Field>
      <Field label="Su función en la historia" hint="Para ti y para recordar qué cambia. Ej.: «Se gasta al comprar; sin dinero no hay sobornos».">
        <textarea className="field" style={{ minHeight: 70 }} value={draft.description} onChange={(e) => set({ description: e.target.value })} />
      </Field>
      <Field label="Tipo">
        <Segmented<StatDef["kind"]>
          value={draft.kind}
          onChange={setKind}
          options={[
            { value: "numero", label: "Número" },
            { value: "bandera", label: "Bandera" },
            { value: "par", label: "Par opuesto" },
          ]}
        />
        <div className="faint small rk-hint">
          {draft.kind === "numero" && "Un valor que sube y baja: vida, dinero, fuerza…"}
          {draft.kind === "bandera" && "Solo 0 o 1: ¿ha ocurrido algo o no?"}
          {draft.kind === "par" && "Una escala 0–100 entre dos extremos, como Audaz ↔ Prudente."}
        </div>
      </Field>
      {draft.kind === "par" && (
        <Field label="Nombre del lado opuesto" hint={`0 = ${draft.pairLabel || "…"} · 100 = ${draft.name || "…"}`}>
          <input className="field" value={draft.pairLabel ?? ""} onChange={(e) => set({ pairLabel: e.target.value })} placeholder="Prudente" />
        </Field>
      )}
      <Field label="Grupo en la ficha">
        <input className="field" value={draft.group} onChange={(e) => set({ group: e.target.value })} placeholder="Atributos, Recursos…" />
        {groups.length > 0 && (
          <div className="rk-chips">
            {groups.map((g) => (
              <button type="button" key={g} className={`chip ${draft.group === g ? "active" : ""}`} onClick={() => set({ group: g })}>
                {g}
              </button>
            ))}
          </div>
        )}
      </Field>
      {!derived && (
        <FormulaInput label="Valor inicial" design={design} value={draft.initial} onChange={(initial) => set({ initial })} placeholder="10" />
      )}
      {draft.kind === "numero" && (
        <>
          <FormulaInput label="Mínimo" design={design} value={draft.min} onChange={(min) => set({ min })} placeholder="0" hint="Vacío: sin límite" />
          <FormulaInput label="Máximo" design={design} value={draft.max} onChange={(max) => set({ max })} placeholder="10 o vida_max" hint="Vacío: sin límite (la ficha mostrará una barra si hay máximo)" />
        </>
      )}
      <FormulaInput
        label="Se calcula sola (opcional)"
        design={design}
        value={draft.derived}
        onChange={(derived) => set({ derived, assignable: derived.trim() ? false : draft.assignable })}
        placeholder="1 + fuerza / 2"
        hint="Si la escribes, el valor siempre sale de esta fórmula y no admite efectos"
      />
      <SwitchRow label="Visible para el lector" hint="Si la ocultas, cambia en silencio y no aparece en la ficha." on={draft.visible} onChange={(visible) => set({ visible })} />
      <SwitchRow
        label="Se reparte al empezar"
        hint={derived ? "Las estadísticas calculadas no se reparten." : "El lector pone aquí sus puntos iniciales."}
        on={draft.assignable}
        disabled={derived || draft.kind !== "numero"}
        onChange={(assignable) => set({ assignable })}
      />
    </div>
  );
}

// --- Habilidad ------------------------------------------------------------------------

export function SkillForm({ draft, onChange, design }: { draft: SkillDef; onChange: (s: SkillDef) => void; design: GameDesign }) {
  const set = (p: Partial<SkillDef>) => onChange({ ...draft, ...p });
  return (
    <div className="rk-form">
      <Field label="Icono">
        <IconPicker value={draft.icon} onChange={(icon) => set({ icon })} />
      </Field>
      <Field label="Nombre" hint={draft.name ? `Se usa en fórmulas como tiene(${draft.id})` : undefined}>
        <input className="field" value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Sigilo, Latín antiguo…" />
      </Field>
      <Field label="Descripción">
        <textarea className="field" style={{ minHeight: 64 }} value={draft.description} onChange={(e) => set({ description: e.target.value })} />
      </Field>
      <SwitchRow
        label="Visible para el lector"
        hint={draft.visible ? "Aparece en su ficha y recibe un aviso al obtenerla." : "Oculta: la tiene sin saberlo. Útil para condiciones secretas."}
        on={draft.visible}
        onChange={(visible) => set({ visible })}
      />
      <Field label="Modificadores" hint="Qué estadísticas cambia mientras la tenga">
        <ModifiersEditor design={design} value={draft.modifiers} onChange={(modifiers) => set({ modifiers })} />
      </Field>
    </div>
  );
}

// --- Objeto ---------------------------------------------------------------------------

export function ItemForm({ draft, onChange, design }: { draft: ItemDef; onChange: (s: ItemDef) => void; design: GameDesign }) {
  const set = (p: Partial<ItemDef>) => onChange({ ...draft, ...p });
  return (
    <div className="rk-form">
      <Field label="Icono">
        <IconPicker value={draft.icon} onChange={(icon) => set({ icon })} />
      </Field>
      <Field label="Nombre" hint={draft.name ? `Se usa en fórmulas como objeto(${draft.id})` : undefined}>
        <input className="field" value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Llave oxidada, Pócima…" />
      </Field>
      <Field label="Categoría">
        <div className="rk-chips">
          {(Object.keys(ITEM_CATEGORIES) as ItemCategory[]).map((c) => (
            <button type="button" key={c} className={`chip ${draft.category === c ? "active" : ""}`} onClick={() => set({ category: c })}>
              <Icon name={ITEM_CATEGORIES[c].emoji} /> {ITEM_CATEGORIES[c].label}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Descripción">
        <textarea className="field" style={{ minHeight: 64 }} value={draft.description} onChange={(e) => set({ description: e.target.value })} />
      </Field>
      <SwitchRow
        label="Visible para el lector"
        hint={draft.visible ? "Aparece en su inventario y recibe un aviso." : "Oculto: lo lleva sin verlo en el inventario."}
        on={draft.visible}
        onChange={(visible) => set({ visible })}
      />
      <Field label="Modificadores" hint="Qué estadísticas cambia mientras lo lleve">
        <ModifiersEditor design={design} value={draft.modifiers} onChange={(modifiers) => set({ modifiers })} />
      </Field>
      <SwitchRow label="Se puede usar" hint="El lector lo usa desde su inventario y se gasta." on={draft.consumable} onChange={(consumable) => set({ consumable })} />
      {draft.consumable && (
        <Field label="Efectos al usarlo">
          <EffectList design={design} effects={draft.useEffects} onChange={(useEffects) => set({ useEffects })} noNotes />
        </Field>
      )}
    </div>
  );
}

// --- Efectos --------------------------------------------------------------------------

export function EffectCard({ design, effect, onEdit, onRemove, onUp, onDown }: { design: GameDesign; effect: Effect; onEdit: () => void; onRemove: () => void; onUp?: () => void; onDown?: () => void }) {
  const v = describeEffect(design, effect);
  return (
    <div className={`rk-effect ${v.tone}`}>
      <span className="rk-effect-icon"><Icon name={v.icon} /></span>
      <span className="grow rk-effect-text">
        {v.text}
        {v.hidden && (
          <span className="rk-hidden">
            <EyeOff size={12} /> oculto
          </span>
        )}
      </span>
      <span className="rk-effect-btns">
        {onUp && (
          <button type="button" className="icon-btn" aria-label="Subir" onClick={onUp}>
            <ArrowUp size={16} />
          </button>
        )}
        {onDown && (
          <button type="button" className="icon-btn" aria-label="Bajar" onClick={onDown}>
            <ArrowDown size={16} />
          </button>
        )}
        <button type="button" className="icon-btn" aria-label="Editar efecto" onClick={onEdit}>
          <Pencil size={16} />
        </button>
        <button type="button" className="icon-btn" aria-label="Quitar efecto" onClick={onRemove}>
          <Trash2 size={16} />
        </button>
      </span>
    </div>
  );
}

type EffectMode = "habilidad" | "objeto" | "estadistica" | "nota";
const modeOf = (e: Effect): EffectMode => (e.kind === "skill" ? "habilidad" : e.kind === "item" ? "objeto" : e.kind === "stat" ? "estadistica" : "nota");

/** Lista de efectos con editar, quitar, reordenar y añadir. */
export function EffectList({
  design, effects, onChange, onDesign, noNotes,
}: {
  design: GameDesign;
  effects: Effect[];
  onChange: (e: Effect[]) => void;
  /** Permite crear habilidades u objetos nuevos desde la hoja de efectos. */
  onDesign?: (fn: (g: GameDesign) => GameDesign) => void;
  noNotes?: boolean;
}) {
  const [menu, setMenu] = useState(false);
  const [sheet, setSheet] = useState<{ mode: EffectMode; index: number | null } | null>(null);
  const move = (i: number, d: number) => {
    const next = [...effects];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  const submit = (e: Effect) => {
    if (!sheet) return;
    onChange(sheet.index === null ? [...effects, e] : effects.map((x, i) => (i === sheet.index ? e : x)));
    setSheet(null);
  };
  return (
    <div className="rk-effects">
      {effects.map((e, i) => (
        <EffectCard
          key={i}
          design={design}
          effect={e}
          onEdit={() => setSheet({ mode: modeOf(e), index: i })}
          onRemove={() => onChange(effects.filter((_, k) => k !== i))}
          onUp={i > 0 ? () => move(i, -1) : undefined}
          onDown={i < effects.length - 1 ? () => move(i, 1) : undefined}
        />
      ))}
      <button type="button" className="btn btn-sm btn-outline" onClick={() => setMenu(true)}>
        <Plus size={15} /> Añadir efecto
      </button>
      <Sheet open={menu} onClose={() => setMenu(false)} title="¿Qué pasa?">
        <div className="rk-menu">
          {[
            { m: "estadistica" as const, icon: "±", t: "Cambiar una estadística", s: "Ganar o perder vida, dinero, fama…" },
            { m: "habilidad" as const, icon: "sparkles", t: "Dar o quitar una habilidad", s: "Elige una existente o crea una nueva" },
            { m: "objeto" as const, icon: "backpack", t: "Dar o quitar un objeto", s: "Elige uno existente o crea uno nuevo" },
            ...(noNotes ? [] : [{ m: "nota" as const, icon: "notebook-pen", t: "Nota para el lector", s: "Una tarjeta con un texto" }]),
          ].map((o) => (
            <button
              type="button"
              key={o.m}
              className="rk-menu-item"
              onClick={() => {
                setMenu(false);
                setSheet({ mode: o.m, index: null });
              }}
            >
              <span className="rk-menu-icon"><Icon name={o.icon} /></span>
              <span>
                <b>{o.t}</b>
                <span className="faint small">{o.s}</span>
              </span>
            </button>
          ))}
        </div>
      </Sheet>
      <EffectSheet
        open={!!sheet}
        mode={sheet?.mode ?? "estadistica"}
        initial={sheet && sheet.index !== null ? effects[sheet.index] : undefined}
        design={design}
        onDesign={onDesign}
        onClose={() => setSheet(null)}
        onSubmit={submit}
      />
    </div>
  );
}

const TITLES: Record<EffectMode, string> = { habilidad: "Habilidad", objeto: "Objeto", estadistica: "Estadística", nota: "Nota para el lector" };

/** Hoja para crear/editar un efecto de un tipo. */
export function EffectSheet({
  open, mode, initial, design, onDesign, onClose, onSubmit,
}: {
  open: boolean;
  mode: EffectMode;
  initial?: Effect;
  design: GameDesign;
  onDesign?: (fn: (g: GameDesign) => GameDesign) => void;
  onClose: () => void;
  onSubmit: (e: Effect) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={TITLES[mode]} height="88dvh">
      {open && mode === "habilidad" && <SkillEffect design={design} initial={initial} onDesign={onDesign} onSubmit={onSubmit} />}
      {open && mode === "objeto" && <ItemEffect design={design} initial={initial} onDesign={onDesign} onSubmit={onSubmit} />}
      {open && mode === "estadistica" && <StatEffect design={design} initial={initial} onSubmit={onSubmit} />}
      {open && mode === "nota" && <NoteEffect initial={initial} onSubmit={onSubmit} />}
    </Sheet>
  );
}

function NoteEffect({ initial, onSubmit }: { initial?: Effect; onSubmit: (e: Effect) => void }) {
  const [text, setText] = useState(initial?.kind === "nota" ? initial.text : "");
  return (
    <div className="rk-form">
      <p className="faint small">Aparece como una tarjeta bajo el texto, por ejemplo «Sientes que alguien te observa».</p>
      <textarea className="field" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe la nota…" />
      <button className="btn btn-primary btn-block" disabled={!text.trim()} onClick={() => onSubmit({ kind: "nota", text: text.trim() })}>
        {initial ? "Guardar" : "Añadir nota"}
      </button>
    </div>
  );
}

function StatEffect({ design, initial, onSubmit }: { design: GameDesign; initial?: Effect; onSubmit: (e: Effect) => void }) {
  const choices = design.stats.filter((s) => !s.derived.trim());
  const init = initial?.kind === "stat" ? initial : null;
  const [stat, setStat] = useState(init?.stat ?? choices[0]?.id ?? "");
  const [op, setOp] = useState<"sumar" | "fijar" | "justo">(init?.op ?? "sumar");
  const [value, setValue] = useState(init?.value ?? "1");
  if (!choices.length) return <p className="faint">Crea primero alguna estadística en la pestaña Reglas.</p>;
  const eff: Effect = { kind: "stat", stat, op, value };
  const view = describeEffect(design, eff);
  return (
    <div className="rk-form">
      <Field label="Estadística">
        <div className="rk-chips wrap">
          {choices.map((s) => (
            <button type="button" key={s.id} className={`chip ${stat === s.id ? "active" : ""}`} onClick={() => setStat(s.id)}>
              <Icon name={s.icon} /> {s.name || s.id}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Qué hace">
        <Segmented<"sumar" | "fijar" | "justo">
          value={op}
          onChange={setOp}
          options={[
            { value: "sumar", label: "Sumar / restar" },
            { value: "fijar", label: "Fijar en" },
            { value: "justo", label: "Cambio justo" },
          ]}
        />
        <div className="faint small rk-hint">
          {op === "sumar" && "Un número positivo suma; uno negativo (−3) resta."}
          {op === "fijar" && "Deja la estadística exactamente en ese valor."}
          {op === "justo" && "Un % de cambio entre −100 y 100 que respeta el límite: cuesta más subir cuanto más alto."}
        </div>
      </Field>
      <FormulaInput label="Valor" design={design} value={value} onChange={setValue} placeholder="5, −2 o dado(1,6)" />
      <div className={`rk-preview ${view.tone}`}>
        <span><Icon name={view.icon} /></span> {view.text}
      </div>
      <button className="btn btn-primary btn-block" disabled={!stat || !value.trim()} onClick={() => onSubmit(eff)}>
        {initial ? "Guardar" : "Añadir efecto"}
      </button>
    </div>
  );
}

function SkillEffect({ design, initial, onDesign, onSubmit }: { design: GameDesign; initial?: Effect; onDesign?: (fn: (g: GameDesign) => GameDesign) => void; onSubmit: (e: Effect) => void }) {
  const init = initial?.kind === "skill" ? initial : null;
  const [remove, setRemove] = useState(init?.remove ?? false);
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [draft, setDraftRaw] = useState<SkillDef>(() => emptySkill(design));
  const setDraft = (x: SkillDef) => setDraftRaw({ ...x, id: slugId(x.name || "nueva habilidad", design.skills.map((s) => s.id)) });
  const list = useMemo(() => design.skills.filter((s) => (s.name + s.id).toLowerCase().includes(q.toLowerCase())), [design.skills, q]);
  const create = () => {
    const id = slugId(draft.name, design.skills.map((s) => s.id));
    onDesign?.((g) => ({ ...g, skills: [...g.skills, { ...draft, id, name: draft.name.trim() }] }));
    onSubmit({ kind: "skill", id, remove: false });
  };
  return (
    <div className="rk-form">
      <Segmented<"dar" | "quitar"> value={remove ? "quitar" : "dar"} onChange={(v) => setRemove(v === "quitar")} options={[{ value: "dar", label: "Dar habilidad" }, { value: "quitar", label: "Quitar habilidad" }]} />
      {!creating && (
        <>
          <div className="rk-search">
            <Search size={16} />
            <input className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar habilidad…" />
          </div>
          <div className="rk-pick">
            {list.map((s) => (
              <button type="button" key={s.id} className={`rk-pick-item ${init?.id === s.id ? "on" : ""}`} onClick={() => onSubmit({ kind: "skill", id: s.id, remove })}>
                <span className="rk-pick-icon"><Icon name={s.icon} /></span>
                <span className="grow">
                  <b>{s.name || s.id}</b>
                  {s.description && <span className="faint small ellipsis">{s.description}</span>}
                </span>
                {!s.visible && <EyeOff size={15} className="faint" />}
              </button>
            ))}
            {!list.length && <div className="faint small">{design.skills.length ? "Ninguna coincide." : "Aún no hay habilidades."}</div>}
          </div>
        </>
      )}
      {onDesign && !remove && (
        <>
          {!creating ? (
            <button type="button" className="btn btn-outline btn-block" onClick={() => { setCreating(true); setDraft({ ...draft, name: q }); }}>
              <Plus size={16} /> Crear nueva aquí
            </button>
          ) : (
            <div className="rk-create">
              <div className="eyebrow">Nueva habilidad</div>
              <SkillForm draft={draft} onChange={setDraft} design={design} />
              <div className="row" style={{ gap: 8 }}>
                <button className="btn btn-ghost" onClick={() => setCreating(false)}>
                  Cancelar
                </button>
                <button className="btn btn-primary grow" disabled={!draft.name.trim()} onClick={create}>
                  Crear y dar
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ItemEffect({ design, initial, onDesign, onSubmit }: { design: GameDesign; initial?: Effect; onDesign?: (fn: (g: GameDesign) => GameDesign) => void; onSubmit: (e: Effect) => void }) {
  const init = initial?.kind === "item" ? initial : null;
  const [remove, setRemove] = useState((init?.qty ?? 1) < 0);
  const [qty, setQty] = useState(Math.abs(init?.qty ?? 1) || 1);
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [draft, setDraftRaw] = useState<ItemDef>(() => emptyItem(design));
  const setDraft = (x: ItemDef) => setDraftRaw({ ...x, id: slugId(x.name || "nuevo objeto", design.items.map((s) => s.id)) });
  const list = useMemo(() => design.items.filter((s) => (s.name + s.id).toLowerCase().includes(q.toLowerCase())), [design.items, q]);
  const signed = remove ? -qty : qty;
  const create = () => {
    const id = slugId(draft.name, design.items.map((s) => s.id));
    onDesign?.((g) => ({ ...g, items: [...g.items, { ...draft, id, name: draft.name.trim() }] }));
    onSubmit({ kind: "item", id, qty: qty });
  };
  return (
    <div className="rk-form">
      <Segmented<"dar" | "quitar"> value={remove ? "quitar" : "dar"} onChange={(v) => setRemove(v === "quitar")} options={[{ value: "dar", label: "Dar objeto" }, { value: "quitar", label: "Quitar objeto" }]} />
      <div className="rk-qty">
        <span>Cantidad</span>
        <button type="button" className="icon-btn" aria-label="Menos" disabled={qty <= 1} onClick={() => setQty(qty - 1)}>
          <Minus size={18} />
        </button>
        <b>{qty}</b>
        <button type="button" className="icon-btn" aria-label="Más" onClick={() => setQty(qty + 1)}>
          <Plus size={18} />
        </button>
      </div>
      {!creating && (
        <>
          <div className="rk-search">
            <Search size={16} />
            <input className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar objeto…" />
          </div>
          <div className="rk-pick">
            {list.map((s) => (
              <button type="button" key={s.id} className={`rk-pick-item ${init?.id === s.id ? "on" : ""}`} onClick={() => onSubmit({ kind: "item", id: s.id, qty: signed })}>
                <span className="rk-pick-icon"><Icon name={s.icon} /></span>
                <span className="grow">
                  <b>{s.name || s.id}</b>
                  <span className="faint small ellipsis">{ITEM_CATEGORIES[s.category].label}{s.description ? ` · ${s.description}` : ""}</span>
                </span>
                {!s.visible && <EyeOff size={15} className="faint" />}
              </button>
            ))}
            {!list.length && <div className="faint small">{design.items.length ? "Ninguno coincide." : "Aún no hay objetos."}</div>}
          </div>
        </>
      )}
      {onDesign && !remove && (
        <>
          {!creating ? (
            <button type="button" className="btn btn-outline btn-block" onClick={() => { setCreating(true); setDraft({ ...draft, name: q }); }}>
              <Plus size={16} /> Crear nuevo aquí
            </button>
          ) : (
            <div className="rk-create">
              <div className="eyebrow">Nuevo objeto</div>
              <ItemForm draft={draft} onChange={setDraft} design={design} />
              <div className="row" style={{ gap: 8 }}>
                <button className="btn btn-ghost" onClick={() => setCreating(false)}>
                  Cancelar
                </button>
                <button className="btn btn-primary grow" disabled={!draft.name.trim()} onClick={create}>
                  Crear y dar
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
