// Cronología: eventos ordenados, con personajes, lugar y capítulo.
import { ArrowDown, ArrowUp, MapPin, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { uid } from "../../../lib/util";
import type { TimelineEvent } from "../../../platform/bible";
import { updateBible } from "../../../platform/store";
import { confirmDialog } from "../../components/Dialog";
import { Sheet } from "../../components/Sheet";
import { chapterList, EmptyState, Lbl, MultiPick, useStoryBible } from "./BibleKit";
import { Icon } from "../../icons";

export function TimelineTab({ storyId }: { storyId: string }) {
  const { story, bible } = useStoryBible(storyId);
  const [who, setWho] = useState<string>("");
  const [openId, setOpenId] = useState<string | null>(null);
  const chapters = chapterList(story);
  const all = [...bible.timeline].sort((a, b) => a.order - b.order);
  const shown = who ? all.filter((e) => e.characters.includes(who)) : all;

  const add = () => {
    const e: TimelineEvent = { id: uid("e-"), when: "", order: all.length ? Math.max(...all.map((x) => x.order)) + 1 : 0, title: "", description: "", characters: who ? [who] : [], placeId: null, chapterId: null };
    updateBible(storyId, (b) => ({ ...b, timeline: [...b.timeline, e] }));
    setOpenId(e.id);
  };
  const move = (id: string, dir: -1 | 1) => {
    const i = shown.findIndex((e) => e.id === id);
    const other = shown[i + dir];
    if (!other) return;
    updateBible(storyId, (b) => {
      const arr = [...b.timeline].sort((x, y) => x.order - y.order);
      const a = arr.findIndex((e) => e.id === id);
      const c = arr.findIndex((e) => e.id === other.id);
      [arr[a], arr[c]] = [arr[c], arr[a]];
      return { ...b, timeline: arr.map((e, k) => ({ ...e, order: k })) };
    });
  };

  return (
    <>
      <div className="bk-toolbar">
        {bible.characters.length > 0 ? (
          <select className="input grow" aria-label="Filtrar por personaje" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">Todos los personajes</option>
            {bible.characters.map((c) => <option key={c.id} value={c.id}><Icon name={c.avatar} /> {c.name || "Sin nombre"}</option>)}
          </select>
        ) : (
          <span className="grow faint small">{all.length} eventos</span>
        )}
        <button className="btn btn-sm btn-primary" onClick={add}>
          <Plus size={16} /> Evento
        </button>
      </div>

      {!all.length ? (
        <EmptyState emoji="hourglass" title="La cronología está vacía" text="Añade tu primer evento: cuándo ocurre, quién está y dónde. Ordénalos para ver la historia de un vistazo y detectar incoherencias." action={<button className="btn btn-primary" onClick={add}><Plus size={16} /> Crear primer evento</button>} />
      ) : !shown.length ? (
        <p className="faint" style={{ textAlign: "center", padding: 24 }}>Ese personaje no aparece en ningún evento.</p>
      ) : (
        <ol className="tl-line">
          {shown.map((e, i) => {
            const place = bible.places.find((p) => p.id === e.placeId);
            const ch = chapters.findIndex((c) => c.id === e.chapterId);
            return (
              <li key={e.id} className="tl-item">
                <i className="tl-dot" />
                <div className="tl-card">
                  <button className="tl-main" onClick={() => setOpenId(e.id)}>
                    {e.when && <span className="tl-when">{e.when}</span>}
                    <b>{e.title || "Sin título"}</b>
                    {e.description && <span className="faint small tl-desc">{e.description}</span>}
                    <span className="ws-chips">
                      {e.characters.map((id) => {
                        const c = bible.characters.find((x) => x.id === id);
                        return c ? <span key={id} className="ws-chip"><Icon name={c.avatar} /> {c.name}</span> : null;
                      })}
                      {place && <span className="ws-chip"><MapPin size={10} /> {place.name || "Lugar"}</span>}
                      {ch >= 0 && <span className="ws-chip">Cap. {ch + 1}</span>}
                    </span>
                  </button>
                  <div className="tl-move">
                    <button className="icon-btn" aria-label="Subir" disabled={i === 0} onClick={() => move(e.id, -1)}><ArrowUp size={16} /></button>
                    <button className="icon-btn" aria-label="Bajar" disabled={i === shown.length - 1} onClick={() => move(e.id, 1)}><ArrowDown size={16} /></button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <EventSheet storyId={storyId} eventId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

function EventSheet({ storyId, eventId, onClose }: { storyId: string; eventId: string | null; onClose: () => void }) {
  const { story, bible } = useStoryBible(storyId);
  const [last, setLast] = useState<string | null>(null);
  if (eventId && eventId !== last) setLast(eventId);
  const e = bible.timeline.find((x) => x.id === (eventId ?? last));
  const upd = (patch: Partial<TimelineEvent>) => updateBible(storyId, (b) => ({ ...b, timeline: b.timeline.map((x) => (x.id === e?.id ? { ...x, ...patch } : x)) }));
  const chapters = chapterList(story);
  return (
    <Sheet open={!!eventId && !!e} onClose={onClose} height="86dvh" title={e ? e.title || "Nuevo evento" : ""}>
      {e && (
        <div>
          <Lbl>Título</Lbl>
          <input className="input" value={e.title} maxLength={100} autoFocus={!e.title} onChange={(ev) => upd({ title: ev.target.value })} />
          <Lbl>Cuándo</Lbl>
          <input className="input" value={e.when} placeholder="Ej.: Año 312, invierno · Tres días antes" onChange={(ev) => upd({ when: ev.target.value })} />
          <Lbl>Qué ocurre</Lbl>
          <textarea className="input" rows={4} value={e.description} onChange={(ev) => upd({ description: ev.target.value })} />
          <Lbl>Personajes</Lbl>
          <MultiPick items={bible.characters.map((c) => ({ id: c.id, label: c.name || "Sin nombre", emoji: c.avatar }))} selected={e.characters} onChange={(characters) => upd({ characters })} empty="Crea personajes en la pestaña Personajes." />
          <Lbl>Lugar</Lbl>
          <select className="input" value={e.placeId ?? ""} onChange={(ev) => upd({ placeId: ev.target.value || null })}>
            <option value="">Sin lugar</option>
            {bible.places.map((p) => <option key={p.id} value={p.id}>{p.name || "Sin nombre"}</option>)}
          </select>
          <Lbl>Capítulo</Lbl>
          <select className="input" value={e.chapterId ?? ""} onChange={(ev) => upd({ chapterId: ev.target.value || null })}>
            <option value="">Sin capítulo</option>
            {chapters.map((c, i) => <option key={c.id} value={c.id}>{i + 1}. {c.title}</option>)}
          </select>
          <button
            className="btn btn-danger btn-block"
            style={{ marginTop: 22 }}
            onClick={async () => {
              if (!(await confirmDialog("¿Eliminar este evento?", undefined, "Eliminar", true))) return;
              updateBible(storyId, (b) => ({ ...b, timeline: b.timeline.filter((x) => x.id !== e.id) }));
              onClose();
            }}
          >
            <Trash2 size={16} /> Eliminar evento
          </button>
        </div>
      )}
    </Sheet>
  );
}
