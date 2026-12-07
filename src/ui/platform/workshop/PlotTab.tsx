// Trama: escaleta por estructura y tablero de ideas.
import { Check, ChevronDown, Pin, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { uid } from "../../../lib/util";
import { beatsFor, STRUCTURES, type Beat, type IdeaNote, type StructureId } from "../../../platform/bible";
import { updateBible } from "../../../platform/store";
import { confirmDialog } from "../../components/Dialog";
import { Sheet } from "../../components/Sheet";
import { Bar, Segmented } from "../../components/controls";
import { ColorRow, chapterList, EmptyState, Lbl, MultiPick, useStoryBible } from "./BibleKit";
import { Icon } from "../../icons";

const NOTE_COLORS = ["#ffe58a", "#ffb4c8", "#a9e5bb", "#a8d4ff", "#d9c2ff", "#ffcfa0"];

export function PlotTab({ storyId }: { storyId: string }) {
  const [sec, setSec] = useState<"escaleta" | "ideas">("escaleta");
  return (
    <>
      <Segmented value={sec} onChange={setSec} options={[{ value: "escaleta", label: "Escaleta" }, { value: "ideas", label: "Tablero de ideas" }]} />
      <div style={{ height: 14 }} />
      {sec === "escaleta" ? <Outline storyId={storyId} /> : <Ideas storyId={storyId} />}
    </>
  );
}

function Outline({ storyId }: { storyId: string }) {
  const { story, bible } = useStoryBible(storyId);
  const [open, setOpen] = useState<string | null>(null);
  const chapters = chapterList(story);
  const beats = bible.beats;
  const done = beats.filter((b) => b.done).length;

  const setBeat = (id: string, patch: Partial<Beat>) => updateBible(storyId, (b) => ({ ...b, beats: b.beats.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));

  const pick = async (s: StructureId) => {
    if (s === bible.structure) return;
    const hasWork = beats.some((b) => b.notes.trim() || b.chapterIds.length || b.done);
    if (hasWork && !(await confirmDialog("¿Cambiar de estructura?", "Perderás las notas, capítulos asignados y marcas de los beats actuales.", "Cambiar", true))) return;
    updateBible(storyId, (b) => ({ ...b, structure: s, beats: beatsFor(s, () => uid("b-")) }));
    setOpen(null);
  };

  return (
    <>
      <div className="pl-structs">
        {(Object.keys(STRUCTURES) as StructureId[]).map((s) => (
          <button key={s} className={`chip ${bible.structure === s ? "active" : ""}`} aria-pressed={bible.structure === s} onClick={() => pick(s)}>
            {STRUCTURES[s].name}
          </button>
        ))}
      </div>

      {beats.length > 0 && (
        <div className="pl-progress">
          <Bar value={done / beats.length} />
          <span className="faint small">{done} de {beats.length} hechos</span>
        </div>
      )}

      {!beats.length ? (
        <EmptyState
          emoji="compass"
          title={bible.structure === "libre" ? "Escaleta libre" : "Sin beats"}
          text="Elige una estructura arriba (Tres actos, Viaje del héroe…) para tener una guía, o crea tus propios beats."
          action={<button className="btn btn-primary" onClick={() => { const b: Beat = { id: uid("b-"), title: "", hint: "", notes: "", chapterIds: [], done: false }; updateBible(storyId, (x) => ({ ...x, beats: [...x.beats, b] })); setOpen(b.id); }}><Plus size={16} /> Añadir beat</button>}
        />
      ) : (
        <div className="pl-beats">
          {beats.map((b, i) => {
            const isOpen = open === b.id;
            return (
              <div key={b.id} className={`pl-beat ${b.done ? "done" : ""}`}>
                <div className="pl-beat-head">
                  <button className={`pl-check ${b.done ? "on" : ""}`} role="checkbox" aria-checked={b.done} aria-label={`Hecho: ${b.title}`} onClick={() => setBeat(b.id, { done: !b.done })}>
                    {b.done && <Check size={15} />}
                  </button>
                  <button className="grow text-left pl-beat-title" onClick={() => setOpen(isOpen ? null : b.id)} aria-expanded={isOpen}>
                    <span className="faint small">Beat {i + 1}</span>
                    <b>{b.title || "Sin título"}</b>
                    {!isOpen && b.hint && <span className="faint small">{b.hint}</span>}
                  </button>
                  <ChevronDown size={18} className={`bk-chev ${isOpen ? "up" : ""}`} />
                </div>
                {!isOpen && (b.chapterIds.length > 0 || b.notes) && (
                  <div className="pl-beat-sum">
                    {b.notes && <span className="pl-snip">{b.notes}</span>}
                    <span className="ws-chips">
                      {b.chapterIds.map((id) => { const n = chapters.findIndex((c) => c.id === id); return n >= 0 ? <span key={id} className="ws-chip">Cap. {n + 1}</span> : null; })}
                    </span>
                  </div>
                )}
                {isOpen && (
                  <div className="pl-beat-body">
                    {b.hint && <p className="faint small"> {b.hint}</p>}
                    <Lbl>Título</Lbl>
                    <input className="input" value={b.title} onChange={(e) => setBeat(b.id, { title: e.target.value })} />
                    <Lbl>Notas</Lbl>
                    <textarea className="input" rows={4} value={b.notes} placeholder="¿Qué ocurre en este punto de tu historia?" onChange={(e) => setBeat(b.id, { notes: e.target.value })} />
                    <Lbl>Capítulos</Lbl>
                    <MultiPick items={chapters.map((c, k) => ({ id: c.id, label: `${k + 1}. ${c.title}` }))} selected={b.chapterIds} onChange={(chapterIds) => setBeat(b.id, { chapterIds })} empty="Aún no hay capítulos para asignar." />
                    <button className="btn btn-sm btn-ghost" style={{ marginTop: 12 }} onClick={() => { updateBible(storyId, (x) => ({ ...x, beats: x.beats.filter((k) => k.id !== b.id) })); setOpen(null); }}>
                      <Trash2 size={15} /> Quitar beat
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          <button className="btn btn-sm btn-outline" onClick={() => { const b: Beat = { id: uid("b-"), title: "", hint: "", notes: "", chapterIds: [], done: false }; updateBible(storyId, (x) => ({ ...x, beats: [...x.beats, b] })); setOpen(b.id); }}>
            <Plus size={15} /> Añadir beat propio
          </button>
        </div>
      )}
    </>
  );
}

function Ideas({ storyId }: { storyId: string }) {
  const { bible } = useStoryBible(storyId);
  const [editId, setEditId] = useState<string | null>(null);
  const notes = [...bible.notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at - a.at);
  const add = () => {
    const n: IdeaNote = { id: uid("n-"), text: "", color: NOTE_COLORS[bible.notes.length % NOTE_COLORS.length], pinned: false, at: Date.now() };
    updateBible(storyId, (b) => ({ ...b, notes: [n, ...b.notes] }));
    setEditId(n.id);
  };
  const upd = (id: string, patch: Partial<IdeaNote>) => updateBible(storyId, (b) => ({ ...b, notes: b.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }));
  const cur = bible.notes.find((n) => n.id === editId);
  const close = () => {
    // Descarta notas vacías.
    if (cur && !cur.text.trim()) updateBible(storyId, (b) => ({ ...b, notes: b.notes.filter((n) => n.id !== cur.id) }));
    setEditId(null);
  };
  return (
    <>
      <button className="btn btn-primary btn-block" onClick={add}>
        <Plus size={16} /> Nueva idea
      </button>
      {!notes.length ? (
        <EmptyState emoji="lightbulb" title="Tu tablero está en blanco" text="Apunta aquí ideas sueltas, giros, frases o dudas. Fija con el chincheta las más importantes." />
      ) : (
        <div className="pl-board">
          {notes.map((n, i) => (
            <button key={n.id} className={`pl-note ${n.pinned ? "pinned" : ""}`} style={{ background: n.color, transform: `rotate(${((i % 5) - 2) * 0.8}deg)` }} onClick={() => setEditId(n.id)}>
              {n.pinned && <span className="pl-pin" aria-label="Fijada"><Icon name="pin" size={14} /></span>}
              <span>{n.text || "…"}</span>
            </button>
          ))}
        </div>
      )}
      <Sheet open={!!cur} onClose={close} title="Idea">
        {cur && (
          <div>
            <textarea className="input" rows={6} autoFocus value={cur.text} placeholder="¿Qué se te ocurre?" onChange={(e) => upd(cur.id, { text: e.target.value })} />
            <Lbl>Color</Lbl>
            <ColorRow value={cur.color} options={NOTE_COLORS} onChange={(color) => upd(cur.id, { color })} />
            <div className="bk-toolbar" style={{ marginTop: 18 }}>
              <button className={`btn btn-sm ${cur.pinned ? "btn-primary" : "btn-outline"}`} onClick={() => upd(cur.id, { pinned: !cur.pinned })}>
                <Pin size={15} /> {cur.pinned ? "Fijada" : "Fijar arriba"}
              </button>
              <span className="grow" />
              <button className="btn btn-sm btn-danger" onClick={() => { updateBible(storyId, (b) => ({ ...b, notes: b.notes.filter((n) => n.id !== cur.id) })); setEditId(null); }}>
                <Trash2 size={15} /> Borrar
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </>
  );
}
