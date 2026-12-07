// Mundo: entradas por categoría (facciones, magia, historia…) con enlaces.
import { Plus, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { uid } from "../../../lib/util";
import { fold, WORLD_CATEGORIES, type WorldCategory, type WorldEntry } from "../../../platform/bible";
import { updateBible } from "../../../platform/store";
import { confirmDialog } from "../../components/Dialog";
import { Sheet } from "../../components/Sheet";
import { CsvInput, EmojiRow, EmptyState, Lbl, MultiPick, useStoryBible } from "./BibleKit";
import { Icon } from "../../icons";

const catOf = (id: WorldCategory) => WORLD_CATEGORIES.find((c) => c.id === id)!;
const EMOJIS = Array.from(new Set(["flag", "sparkles", "lamp", "drama", "scroll", "wand-sparkles", "key", "megaphone", "scale", "library", "swords", "gem", "crown", "mountain", "landmark", "wine", "flask-conical", "moon-star"]));

export function WorldTab({ storyId }: { storyId: string }) {
  const { bible } = useStoryBible(storyId);
  const [cat, setCat] = useState<WorldCategory | "todas">("todas");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const entries = bible.world;
  const nq = fold(q.trim());
  const shown = entries.filter((e) => (cat === "todas" || e.category === cat) && (!nq || fold(`${e.title} ${e.aliases.join(" ")} ${e.body} ${e.tags.join(" ")}`).includes(nq)));
  const label = (id: string) => bible.characters.find((c) => c.id === id)?.name || bible.places.find((c) => c.id === id)?.name || bible.world.find((c) => c.id === id)?.title || "";

  const add = () => {
    const category = cat === "todas" ? "facciones" : cat;
    const e: WorldEntry = { id: uid("w-"), category, title: "", aliases: [], emoji: catOf(category).emoji, body: "", tags: [], links: [] };
    updateBible(storyId, (b) => ({ ...b, world: [...b.world, e] }));
    setOpenId(e.id);
  };

  return (
    <>
      <div className="bk-toolbar">
        <div className="wd-search grow">
          <Search size={16} />
          <input className="input" value={q} placeholder="Buscar en el mundo…" onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn btn-sm btn-primary" onClick={add}>
          <Plus size={16} /> Entrada
        </button>
      </div>
      <div className="chip-row wd-cats">
        <button className={`chip ${cat === "todas" ? "active" : ""}`} onClick={() => setCat("todas")}>
          Todas <span className="count">{entries.length}</span>
        </button>
        {WORLD_CATEGORIES.map((c) => (
          <button key={c.id} className={`chip ${cat === c.id ? "active" : ""}`} onClick={() => setCat(c.id)}>
            <Icon name={c.emoji} /> {c.label} <span className="count">{entries.filter((e) => e.category === c.id).length}</span>
          </button>
        ))}
      </div>

      {!entries.length ? (
        <EmptyState emoji="globe" title="Tu mundo está por construir" text="Crea tu primera entrada: una facción, un sistema de magia, un idioma… Cada categoría te dará preguntas que te ayudan a desarrollarla." action={<button className="btn btn-primary" onClick={add}><Plus size={16} /> Crear primera entrada</button>} />
      ) : !shown.length ? (
        <p className="faint" style={{ textAlign: "center", padding: 24 }}>Nada coincide con ese filtro.</p>
      ) : (
        <div className="wd-list">
          {shown.map((e) => (
            <button key={e.id} className="wd-card" onClick={() => setOpenId(e.id)}>
              <span className="wd-emoji"><Icon name={e.emoji} /></span>
              <span className="grow text-left">
                <b className="ellipsis">{e.title || "Sin título"}</b>
                <span className="faint small">{catOf(e.category).label}</span>
                {e.body && <span className="wd-snip">{e.body}</span>}
                {(e.tags.length > 0 || e.links.length > 0) && (
                  <span className="ws-chips">
                    {e.tags.map((t) => <span key={t} className="ws-chip">#{t}</span>)}
                    {e.links.map((l) => label(l) && <span key={l} className="ws-chip"><Icon name="link" size={11} /> {label(l)}</span>)}
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
      )}
      <EntrySheet storyId={storyId} entryId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

function EntrySheet({ storyId, entryId, onClose }: { storyId: string; entryId: string | null; onClose: () => void }) {
  const { bible } = useStoryBible(storyId);
  const [last, setLast] = useState<string | null>(null);
  if (entryId && entryId !== last) setLast(entryId);
  const e = bible.world.find((x) => x.id === (entryId ?? last));
  const upd = (patch: Partial<WorldEntry>) => updateBible(storyId, (b) => ({ ...b, world: b.world.map((x) => (x.id === e?.id ? { ...x, ...patch } : x)) }));
  const cat = e ? catOf(e.category) : null;
  const linkables = e
    ? [
        ...bible.characters.map((c) => ({ id: c.id, label: c.name || "Sin nombre", emoji: c.avatar })),
        ...bible.places.map((c) => ({ id: c.id, label: c.name || "Sin nombre", emoji: "map-pin" })),
        ...bible.world.filter((w) => w.id !== e.id).map((w) => ({ id: w.id, label: w.title || "Sin título", emoji: w.emoji })),
      ]
    : [];
  return (
    <Sheet open={!!entryId && !!e} onClose={onClose} height="90dvh" title={e ? e.title || "Nueva entrada" : ""}>
      {e && cat && (
        <div>
          <Lbl>Categoría</Lbl>
          <div className="chip-row wrap">
            {WORLD_CATEGORIES.map((c) => (
              <button key={c.id} className={`chip ${e.category === c.id ? "active" : ""}`} onClick={() => upd({ category: c.id })}>
                <Icon name={c.emoji} /> {c.label}
              </button>
            ))}
          </div>
          <Lbl>Título</Lbl>
          <input className="input" value={e.title} maxLength={80} autoFocus={!e.title} onChange={(ev) => upd({ title: ev.target.value })} />
          <Lbl>Emoji</Lbl>
          <EmojiRow value={e.emoji} options={Array.from(new Set([cat.emoji, ...EMOJIS]))} onChange={(emoji) => upd({ emoji })} />
          <Lbl>Alias (separados por coma)</Lbl>
          <CsvInput value={e.aliases} onChange={(aliases) => upd({ aliases })} />
          <Lbl>Descripción</Lbl>
          <textarea className="input" rows={6} value={e.body} placeholder="Escribe lo que tus lectores (y tú) necesitan saber…" onChange={(ev) => upd({ body: ev.target.value })} />
          {!e.body.trim() && (
            <div className="wd-prompts">
              <b className="small"> Preguntas para empezar</b>
              <ul>
                {cat.prompts.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </div>
          )}
          <Lbl>Etiquetas (separadas por coma)</Lbl>
          <CsvInput value={e.tags} onChange={(tags) => upd({ tags })} />
          <Lbl>Enlaces</Lbl>
          <MultiPick items={linkables} selected={e.links} onChange={(links) => upd({ links })} empty="Crea personajes, lugares u otras entradas para enlazarlos." />
          <button
            className="btn btn-danger btn-block"
            style={{ marginTop: 22 }}
            onClick={async () => {
              if (!(await confirmDialog(`¿Eliminar “${e.title || "esta entrada"}”?`, undefined, "Eliminar", true))) return;
              updateBible(storyId, (b) => ({ ...b, world: b.world.filter((x) => x.id !== e.id).map((x) => ({ ...x, links: x.links.filter((l) => l !== e.id) })) }));
              onClose();
            }}
          >
            <Trash2 size={16} /> Eliminar entrada
          </button>
        </div>
      )}
    </Sheet>
  );
}
