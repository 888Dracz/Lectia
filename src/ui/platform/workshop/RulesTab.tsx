// Pestaña Reglas del bookgame: estadísticas, habilidades y objetos con fórmulas.
import { AlertTriangle, Eye, EyeOff, Minus, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { designOf, ITEM_CATEGORIES, validateRules, type GameDesign, type ItemDef, type SkillDef, type StatDef } from "../../../platform/gamebook";
import { emptyItem, emptySkill, emptyStat, initialState } from "../../../platform/gameUi";
import { slugId } from "../../../platform/gamebook";
import { updateGame, usePlatform } from "../../../platform/store";
import { confirmDialog } from "../../components/Dialog";
import { Segmented } from "../../components/controls";
import { Sheet } from "../../components/Sheet";
import { CharacterSheet } from "../GameSheet";
import { ItemForm, SkillForm, StatForm } from "./RuleKit";
import { Icon } from "../../icons";

type Section = "stats" | "skills" | "items";

type Editing = { kind: "stat"; draft: StatDef; isNew: boolean; originalId: string } | { kind: "skill"; draft: SkillDef; isNew: boolean; originalId: string } | { kind: "item"; draft: ItemDef; isNew: boolean; originalId: string };

export function RulesTab({ storyId }: { storyId: string }) {
  const story = usePlatform((s) => s.myStories.find((x) => x.id === storyId));
  const [section, setSection] = useState<Section>("stats");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [preview, setPreview] = useState(false);
  const d = useMemo(() => (story ? designOf(story) : null), [story]);
  const issues = useMemo(() => (d ? validateRules(d) : []), [d]);
  if (!story || !d) return null;

  // Diseño con el borrador aplicado, para validar fórmulas mientras se escribe.
  const withDraft = (): GameDesign => {
    if (!editing) return d;
    const replace = <T extends { id: string }>(list: T[], draft: T) => (editing.isNew ? [...list, draft] : list.map((x) => (x.id === editing.originalId ? draft : x)));
    if (editing.kind === "stat") return { ...d, stats: replace(d.stats, editing.draft) };
    if (editing.kind === "skill") return { ...d, skills: replace(d.skills, editing.draft) };
    return { ...d, items: replace(d.items, editing.draft) };
  };

  const save = () => {
    if (!editing) return;
    const e = editing;
    updateGame(storyId, (g) => {
      const name = e.draft.name.trim() || "Sin nombre";
      if (e.kind === "stat") {
        const id = e.isNew ? slugId(name, g.stats.map((s) => s.id)) : e.originalId;
        const next = { ...e.draft, id, name };
        return { ...g, stats: e.isNew ? [...g.stats, next] : g.stats.map((s) => (s.id === id ? next : s)) };
      }
      if (e.kind === "skill") {
        const id = e.isNew ? slugId(name, g.skills.map((s) => s.id)) : e.originalId;
        const next = { ...e.draft, id, name };
        return { ...g, skills: e.isNew ? [...g.skills, next] : g.skills.map((s) => (s.id === id ? next : s)) };
      }
      const id = e.isNew ? slugId(name, g.items.map((s) => s.id)) : e.originalId;
      const next = { ...e.draft, id, name };
      return { ...g, items: e.isNew ? [...g.items, next] : g.items.map((s) => (s.id === id ? next : s)) };
    });
    setEditing(null);
  };

  const remove = async () => {
    if (!editing || editing.isNew) return;
    const e = editing;
    const ok = await confirmDialog(`¿Eliminar «${e.draft.name || e.draft.id}»?`, "Las fórmulas y secciones que lo usen quedarán marcadas como errores en la revisión.", "Eliminar", true);
    if (!ok) return;
    updateGame(storyId, (g) =>
      e.kind === "stat" ? { ...g, stats: g.stats.filter((s) => s.id !== e.originalId) } : e.kind === "skill" ? { ...g, skills: g.skills.filter((s) => s.id !== e.originalId) } : { ...g, items: g.items.filter((s) => s.id !== e.originalId) }
    );
    setEditing(null);
  };

  const addNew = () => {
    if (section === "stats") setEditing({ kind: "stat", draft: emptyStat(d), isNew: true, originalId: "" });
    else if (section === "skills") setEditing({ kind: "skill", draft: emptySkill(d), isNew: true, originalId: "" });
    else setEditing({ kind: "item", draft: emptyItem(d), isNew: true, originalId: "" });
  };

  const errors = issues.filter((i) => i.level === "error");
  const warns = issues.filter((i) => i.level === "aviso");
  const dd = editing ? withDraft() : d;
  const taken = (k: Editing["kind"]) => (k === "stat" ? d.stats : k === "skill" ? d.skills : d.items).map((x) => x.id);
  const onDraft = <T extends { id: string; name: string }>(x: T) => {
    if (!editing) return;
    const y = editing.isNew ? { ...x, id: slugId(x.name || "nuevo", taken(editing.kind)) } : x;
    setEditing({ ...editing, draft: y } as unknown as Editing);
  };

  return (
    <div className="rules">
      {issues.length > 0 && (
        <div className={`rules-banner ${errors.length ? "error" : "warn"}`} role="alert">
          <AlertTriangle size={18} />
          <div>
            <b>{errors.length ? `${errors.length} ${errors.length === 1 ? "error" : "errores"} en las reglas` : "Avisos en las reglas"}</b>
            <ul>
              {[...errors, ...warns].slice(0, 6).map((i, k) => (
                <li key={k}>{i.text}</li>
              ))}
            </ul>
            {issues.length > 6 && <span className="faint small">…y {issues.length - 6} más</span>}
            {errors.length > 0 && <div className="small">No podrás publicar capítulos hasta resolverlos.</div>}
          </div>
        </div>
      )}

      <div className="rules-points card-flat">
        <span className="grow">
          <b>Puntos para repartir al empezar</b>
          <span className="faint small">Los atributos marcados «se reparte al empezar» los reciben.</span>
        </span>
        <span className="gv-stepper">
          <button className="icon-btn" aria-label="Menos puntos" disabled={d.startPoints <= 0} onClick={() => updateGame(storyId, (g) => ({ ...g, startPoints: Math.max(0, g.startPoints - 1) }))}>
            <Minus size={16} />
          </button>
          <b>{d.startPoints}</b>
          <button className="icon-btn" aria-label="Más puntos" onClick={() => updateGame(storyId, (g) => ({ ...g, startPoints: Math.min(60, g.startPoints + 1) }))}>
            <Plus size={16} />
          </button>
        </span>
      </div>

      <Segmented<Section>
        value={section}
        onChange={setSection}
        options={[
          { value: "stats", label: `Estadísticas · ${d.stats.length}` },
          { value: "skills", label: `Habilidades · ${d.skills.length}` },
          { value: "items", label: `Objetos · ${d.items.length}` },
        ]}
      />

      <p className="faint small rules-intro">
        {section === "stats" && "Los números que mueven tu historia: vida, dinero, fama… Cada una tiene su función y puede calcularse con una fórmula."}
        {section === "skills" && "Dones que el lector gana en la aventura. Pueden ocultarse y servir de condición para abrir opciones."}
        {section === "items" && "Lo que el lector lleva encima: armas, llaves, pócimas… Pueden dar bonos o consumirse."}
      </p>

      <div className="rules-list">
        {section === "stats" &&
          d.stats.map((s) => (
            <button key={s.id} className="rules-item" onClick={() => setEditing({ kind: "stat", draft: { ...s }, isNew: false, originalId: s.id })}>
              <span className="rules-icon"><Icon name={s.icon} /></span>
              <span className="grow">
                <b>{s.name || s.id}</b>
                <span className="rules-meta">
                  <code>{s.id}</code>
                  {s.derived.trim() ? <em>= {s.derived}</em> : <em>inicia en {s.initial || "0"}</em>}
                </span>
                <span className="rules-tags">
                  {s.kind !== "numero" && <i>{s.kind === "par" ? "Par opuesto" : "Bandera"}</i>}
                  {s.derived.trim() && <i>Calculada</i>}
                  {s.assignable && <i className="on">Se reparte</i>}
                  {s.group && <i>{s.group}</i>}
                </span>
              </span>
              {s.visible ? <Eye size={16} className="faint" /> : <EyeOff size={16} className="faint" />}
            </button>
          ))}
        {section === "skills" &&
          d.skills.map((s) => (
            <button key={s.id} className="rules-item" onClick={() => setEditing({ kind: "skill", draft: { ...s, modifiers: s.modifiers.map((m) => ({ ...m })) }, isNew: false, originalId: s.id })}>
              <span className="rules-icon"><Icon name={s.icon} /></span>
              <span className="grow">
                <b>{s.name || s.id}</b>
                <span className="rules-meta">
                  <code>{s.id}</code>
                  {s.modifiers.length > 0 && <em>{s.modifiers.length} modificador{s.modifiers.length === 1 ? "" : "es"}</em>}
                </span>
                {s.description && <span className="faint small ellipsis">{s.description}</span>}
              </span>
              {s.visible ? <Eye size={16} className="faint" /> : <EyeOff size={16} className="faint" />}
            </button>
          ))}
        {section === "items" &&
          d.items.map((s) => (
            <button key={s.id} className="rules-item" onClick={() => setEditing({ kind: "item", draft: { ...s, modifiers: s.modifiers.map((m) => ({ ...m })), useEffects: [...s.useEffects] }, isNew: false, originalId: s.id })}>
              <span className="rules-icon"><Icon name={s.icon} /></span>
              <span className="grow">
                <b>{s.name || s.id}</b>
                <span className="rules-meta">
                  <code>{s.id}</code>
                  <em>{ITEM_CATEGORIES[s.category].label}</em>
                </span>
                <span className="rules-tags">
                  {s.consumable && <i>Se usa</i>}
                  {s.modifiers.length > 0 && <i>{s.modifiers.length} modificador{s.modifiers.length === 1 ? "" : "es"}</i>}
                </span>
              </span>
              {s.visible ? <Eye size={16} className="faint" /> : <EyeOff size={16} className="faint" />}
            </button>
          ))}
        {((section === "stats" && !d.stats.length) || (section === "skills" && !d.skills.length) || (section === "items" && !d.items.length)) && (
          <div className="rules-empty">Todavía no hay nada aquí. Empieza con el botón de abajo.</div>
        )}
      </div>

      <div className="rules-actions">
        <button className="btn btn-primary grow" onClick={addNew}>
          <Plus size={17} /> {section === "stats" ? "Nueva estadística" : section === "skills" ? "Nueva habilidad" : "Nuevo objeto"}
        </button>
        <button className="btn btn-outline" onClick={() => setPreview(true)}>
          Vista previa
        </button>
      </div>

      <Sheet
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? (editing.isNew ? (editing.kind === "stat" ? "Nueva estadística" : editing.kind === "skill" ? "Nueva habilidad" : "Nuevo objeto") : editing.draft.name || "Editar") : ""}
        height="92dvh"
      >
        {editing && (
          <>
            {editing.kind === "stat" && <StatForm draft={editing.draft as StatDef} design={dd} onChange={onDraft} />}
            {editing.kind === "skill" && <SkillForm draft={editing.draft as SkillDef} design={dd} onChange={onDraft} />}
            {editing.kind === "item" && <ItemForm draft={editing.draft as ItemDef} design={dd} onChange={onDraft} />}
            <div className="rk-footer">
              {!editing.isNew && (
                <button className="btn btn-danger" aria-label="Eliminar" onClick={remove}>
                  <Trash2 size={16} />
                </button>
              )}
              <button className="btn btn-primary grow" disabled={!editing.draft.name.trim()} onClick={save}>
                Guardar
              </button>
            </div>
          </>
        )}
      </Sheet>

      <Sheet open={preview} onClose={() => setPreview(false)} title="Así verá el lector su ficha" height="86dvh">
        <p className="faint small" style={{ marginBottom: 8 }}>
          Con los valores iniciales. Las estadísticas ocultas no aparecen.
        </p>
        {preview && <CharacterSheet design={d} play={initialState(d)} />}
      </Sheet>
    </div>
  );
}
