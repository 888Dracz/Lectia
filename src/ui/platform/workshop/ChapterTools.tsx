// Herramientas del editor de capítulo: ficha del capítulo y panel de referencias.
import { useState } from "react";
import { CHAPTER_STATUS_LABEL, emptyChapterMeta, ROLE_LABEL, type ChapterMeta, type ChapterStatus, type Mention, type StoryBible } from "../../../platform/bible";
import { updateBible } from "../../../platform/store";
import { Sheet } from "../../components/Sheet";
import { Lbl, plural } from "./BibleKit";
import { Icon } from "../../icons";

export function ChapterFicha({ open, onClose, storyId, chapterId, bible, words }: { open: boolean; onClose: () => void; storyId: string; chapterId: string; bible: StoryBible; words: number }) {
  const m = bible.chapterMeta[chapterId] ?? emptyChapterMeta();
  const upd = (patch: Partial<ChapterMeta>) => updateBible(storyId, (b) => ({ ...b, chapterMeta: { ...b.chapterMeta, [chapterId]: { ...(b.chapterMeta[chapterId] ?? emptyChapterMeta()), ...patch } } }));
  return (
    <Sheet open={open} onClose={onClose} height="88dvh" title="Ficha del capítulo">
      <Lbl>Estado</Lbl>
      <div className="chip-row wrap">
        {(Object.keys(CHAPTER_STATUS_LABEL) as ChapterStatus[]).map((s) => (
          <button key={s} className={`chip ${m.status === s ? "active" : ""}`} onClick={() => upd({ status: s })}>
            {CHAPTER_STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      <Lbl>Punto de vista</Lbl>
      <select className="input" value={m.pov ?? ""} onChange={(e) => upd({ pov: e.target.value || null })}>
        <option value="">Sin definir</option>
        {bible.characters.map((c) => (
          <option key={c.id} value={c.id}>
            <Icon name={c.avatar} /> {c.name || "Sin nombre"}
          </option>
        ))}
      </select>
      {!bible.characters.length && <p className="faint small">Crea personajes en el Taller para elegir quién narra.</p>}
      <Lbl>Objetivo del capítulo</Lbl>
      <textarea className="input" rows={2} value={m.goal} placeholder="¿Qué debe lograr este capítulo?" onChange={(e) => upd({ goal: e.target.value })} />
      <Lbl>Conflicto</Lbl>
      <textarea className="input" rows={2} value={m.conflict} placeholder="¿Qué se interpone?" onChange={(e) => upd({ conflict: e.target.value })} />
      <Lbl>Meta de palabras</Lbl>
      <div className="chip-row wrap">
        {[0, 500, 1000, 2000, 3000].map((v) => (
          <button key={v} className={`chip ${m.wordGoal === v ? "active" : ""}`} onClick={() => upd({ wordGoal: v })}>
            {v ? v.toLocaleString("es") : "Sin meta"}
          </button>
        ))}
      </div>
      <input className="input num" style={{ marginTop: 8 }} type="number" min={0} step={100} value={m.wordGoal} onChange={(e) => upd({ wordGoal: Math.max(0, Math.round(Number(e.target.value) || 0)) })} aria-label="Meta de palabras" />
      <p className="faint small" style={{ marginTop: 6 }}>Llevas {plural(words, "palabra", "palabras")}.</p>
      <Lbl>Notas</Lbl>
      <textarea className="input" rows={3} value={m.notes} placeholder="Recordatorios para ti" onChange={(e) => upd({ notes: e.target.value })} />
    </Sheet>
  );
}

export function ChapterRefs({ open, onClose, mentions, bible }: { open: boolean; onClose: () => void; mentions: Mention[]; bible: StoryBible }) {
  const [sel, setSel] = useState<string | null>(null);
  const summary = (m: Mention): string[] => {
    if (m.kind === "personaje") {
      const c = bible.characters.find((x) => x.id === m.id);
      return c ? [ROLE_LABEL[c.role], c.goal && `Objetivo: ${c.goal}`, c.appearance && `Aspecto: ${c.appearance}`].filter(Boolean) as string[] : [];
    }
    if (m.kind === "lugar") {
      const p = bible.places.find((x) => x.id === m.id);
      return p ? [p.kind, p.description].filter(Boolean) : [];
    }
    const w = bible.world.find((x) => x.id === m.id);
    return w ? [w.body.split("\n").slice(0, 3).join(" ").slice(0, 220) || "Sin descripción todavía."] : [];
  };
  const icon = (m: Mention) => (m.kind === "personaje" ? bible.characters.find((x) => x.id === m.id)?.avatar : m.kind === "lugar" ? "map-pin" : bible.world.find((x) => x.id === m.id)?.emoji) ?? "circle";
  return (
    <Sheet open={open} onClose={onClose} height="70dvh" title="Referencias">
      {!mentions.length ? (
        <p className="faint">
          Aquí aparecerán los personajes, lugares y entradas del mundo que menciones en el texto. Crea fichas en el Taller y se detectarán por nombre o alias.
        </p>
      ) : (
        <div className="ref-list">
          {mentions.map((m) => {
            const key = `${m.kind}:${m.id}`;
            const on = sel === key;
            return (
              <div key={key} className={`ref-item ${on ? "on" : ""}`}>
                <button className="ref-head" onClick={() => setSel(on ? null : key)} aria-expanded={on}>
                  <span className="ref-emoji"><Icon name={icon(m)} /></span>
                  <b className="grow text-left ellipsis">{m.name}</b>
                  <span className="ws-chip">{m.kind}</span>
                  <span className="faint small">×{m.count}</span>
                </button>
                {on && (
                  <div className="ref-body">
                    {summary(m).map((l, i) => (
                      <p key={i} className="small">{l}</p>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Sheet>
  );
}
