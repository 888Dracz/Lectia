// Pestaña "Capítulos" de una novela: lista, orden, estado, publicar y precio.
import { ArrowDown, ArrowUp, Coins, EyeOff, Eye, Layers, Plus, Trash2, UploadCloud } from "lucide-react";
import { useState } from "react";
import { navigate } from "../../../lib/router";
import { CHAPTER_STATUS_LABEL, emptyChapterMeta } from "../../../platform/bible";
import { addPart, canSetPrices, deleteChapter, deletePart, deleteStory, moveChapter, renamePart, setChapterPart, setChapterPrice, setChapterPublished, setStoryPublished, updateStory, usePlatform } from "../../../platform/store";
import { MonetizationPanel } from "./MonetizationPanel";
import { Sheet } from "../../components/Sheet";
import { toast } from "../../../store/ui";
import { confirmDialog } from "../../components/Dialog";
import { confirmWithPassword } from "../PasswordGuard";
import { Icon } from "../../icons";

export function NovelChaptersTab({ storyId: id }: { storyId: string }) {
  const story = usePlatform((s) => s.myStories.find((x) => x.id === id));
  const [priceFor, setPriceFor] = useState<string | null>(null);
  const [partsOpen, setPartsOpen] = useState(false);
  if (!story) return null;
  const sell = canSetPrices(story);
  const parts = story.parts ?? [];
  const meta = story.bible?.chapterMeta ?? {};
  const chars = story.bible?.characters ?? [];
  const newChapter = () => navigate({ name: "writeChapter", id, chapterId: "nuevo" });
  const published = story.chapters.filter((c) => !c.draft).length;

  return (
    <>
      <div className="ws-actions">
        {story.draft ? (
          <button
            className="btn btn-primary grow"
            disabled={!published}
            title={published ? undefined : "Publica al menos un capítulo"}
            onClick={() => {
              setStoryPublished(id, true);
              toast("¡Tu historia ya está publicada en Lectia!", { tone: "success" });
            }}
          >
            Publicar historia
          </button>
        ) : (
          <button className="btn btn-outline grow" onClick={() => navigate({ name: "story", id })}>
            <Eye size={16} /> Ver como lector
          </button>
        )}
        <button className="btn btn-ghost" onClick={() => updateStory(id, { status: story.status === "complete" ? "ongoing" : "complete" })}>
          {story.status === "complete" ? "Marcar en curso" : "Marcar completa"}
        </button>
      </div>
      {story.draft && !published && story.chapters.length > 0 && <p className="faint small">Publica al menos un capítulo para poder publicar la historia.</p>}
      {!story.draft && (
        <button
          className="btn btn-ghost btn-block"
          style={{ marginTop: 8 }}
          onClick={async () => {
            if (await confirmDialog("¿Despublicar la historia?", "Dejará de verse en Lectia hasta que la vuelvas a publicar. Los lectores conservan su progreso.", "Despublicar", true)) {
              setStoryPublished(id, false);
              toast("Historia despublicada");
            }
          }}
        >
          <EyeOff size={16} /> Despublicar historia
        </button>
      )}

      <section className="section">
        <div className="section-title">
          Capítulos ({story.chapters.length})
          <span className="row" style={{ gap: 12 }}>
            <button className="link-btn" onClick={() => setPartsOpen(true)}>
              <Layers size={15} /> Partes{parts.length ? ` (${parts.length})` : ""}
            </button>
            <button className="link-btn" onClick={newChapter}>
              <Plus size={15} /> Nuevo
            </button>
          </span>
        </div>
        <div className="chapter-list">
          {story.chapters.map((c, i) => {
            const m = meta[c.id] ?? emptyChapterMeta();
            const pov = m.pov ? chars.find((x) => x.id === m.pov) : undefined;
            return (
              <div key={c.id} className="chapter-item edit">
                <span className="chapter-num">{i + 1}</span>
                <button className="grow text-left" onClick={() => navigate({ name: "writeChapter", id, chapterId: c.id })}>
                  <span className="chapter-title">{c.title}</span>
                  <span className="faint small">
                    {c.words} palabras{c.price > 0 ? ` · ${c.price} Dracmas` : ""}
                  </span>
                  <span className="ws-chips">
                    <span className={`ws-chip ${c.draft ? "" : "pub"}`}>{c.draft ? "Sin publicar" : "Publicado"}</span>
                    <span className={`ws-chip status-${m.status}`}>{CHAPTER_STATUS_LABEL[m.status]}</span>
                    {pov && <span className="ws-chip"><Icon name={pov.avatar} /> {pov.name}</span>}
                    {parts.length > 0 && <span className="ws-chip">{parts.find((p) => p.id === c.partId)?.title ?? "Sin parte"}</span>}
                  </span>
                </button>
                {sell && (
                  <button className={`icon-btn ${c.price > 0 ? "on" : ""}`} aria-label="Precio del capítulo" title="Precio" onClick={() => setPriceFor(c.id)}>
                    <Coins size={16} />
                  </button>
                )}
                {c.draft ? (
                  <button className="icon-btn" aria-label="Publicar capítulo" title="Publicar" onClick={() => setChapterPublished(id, c.id, true)}>
                    <UploadCloud size={16} />
                  </button>
                ) : (
                  <button
                    className="icon-btn"
                    aria-label="Despublicar capítulo"
                    title="Despublicar"
                    onClick={async () => {
                      if (await confirmDialog(`¿Despublicar «${c.title}»?`, "Los lectores dejarán de verlo hasta que lo vuelvas a publicar.", "Despublicar", true)) setChapterPublished(id, c.id, false);
                    }}
                  >
                    <EyeOff size={16} />
                  </button>
                )}
                <button
                  className="icon-btn"
                  aria-label="Eliminar capítulo"
                  onClick={async () => {
                    const ok = await confirmWithPassword({
                      title: `Eliminar «${c.title}»`,
                      warning: "Este capítulo se borrará para siempre.",
                      points: ["Se pierde su texto y no se puede recuperar.", "Los comentarios de los lectores en este capítulo dejarán de verse."],
                    });
                    if (ok) {
                      deleteChapter(id, c.id);
                      toast("Capítulo eliminado");
                    }
                  }}
                >
                  <Trash2 size={16} />
                </button>
                <button className="icon-btn" aria-label="Subir" disabled={i === 0} onClick={() => moveChapter(id, c.id, -1)}>
                  <ArrowUp size={16} />
                </button>
                <button className="icon-btn" aria-label="Bajar" disabled={i === story.chapters.length - 1} onClick={() => moveChapter(id, c.id, 1)}>
                  <ArrowDown size={16} />
                </button>
              </div>
            );
          })}
        </div>
        {!story.chapters.length && (
          <button className="btn btn-primary btn-block" onClick={newChapter}>
            <Plus size={17} /> Escribir el primer capítulo
          </button>
        )}
      </section>

      <MonetizationPanel storyId={id} />

      <button
        className="btn btn-danger btn-block"
        style={{ marginTop: 26 }}
        onClick={async () => {
          const ok = await confirmWithPassword({
            title: "Eliminar toda la historia",
            warning: `«${story.title}» se borrará por completo y no se puede deshacer.`,
            points: [
              story.chapters.length === 1 ? "Se borra su capítulo." : `Se borran sus ${story.chapters.length} capítulos.`,
              "Se borran tus personajes, mapa, mundo, cronología y notas de esta historia.",
              "Desaparece de Lectia y de las bibliotecas de tus lectores.",
            ],
            confirm: "Eliminar historia",
          });
          if (ok) {
            deleteStory(id);
            navigate({ name: "write" }, { replace: true });
          }
        }}
      >
        <Trash2 size={16} /> Eliminar historia
      </button>
      <PriceSheet storyId={id} chapterId={priceFor} onClose={() => setPriceFor(null)} />
      <PartsSheet storyId={id} open={partsOpen} onClose={() => setPartsOpen(false)} />
    </>
  );
}

function PriceSheet({ storyId, chapterId, onClose }: { storyId: string; chapterId: string | null; onClose: () => void }) {
  const ch = usePlatform((s) => s.myStories.find((x) => x.id === storyId)?.chapters.find((c) => c.id === chapterId));
  return (
    <Sheet open={!!chapterId} onClose={onClose} title="Precio del capítulo">
      {ch && (
        <div className="ws-price-sheet">
          <p className="faint small">«{ch.title}». Los lectores lo desbloquean con Dracmas; tú recibes el pago.</p>
          <div className="chip-row wrap">
            {[0, 5, 10, 15, 25, 50].map((v) => (
              <button key={v} className={`chip ${ch.price === v ? "active" : ""}`} onClick={() => setChapterPrice(storyId, ch.id, v)}>
                {v ? v : "Gratis"}
              </button>
            ))}
          </div>
          <label className="field-label">Otro precio</label>
          <input className="input num" type="number" min={0} max={500} value={ch.price} onChange={(e) => setChapterPrice(storyId, ch.id, Number(e.target.value) || 0)} />
          <button className="btn btn-primary btn-block" style={{ marginTop: 14 }} onClick={onClose}>
            Listo
          </button>
        </div>
      )}
    </Sheet>
  );
}

/** Organiza el libro en partes y reparte los capítulos. */
function PartsSheet({ storyId, open, onClose }: { storyId: string; open: boolean; onClose: () => void }) {
  const story = usePlatform((s) => s.myStories.find((x) => x.id === storyId));
  const [name, setName] = useState("");
  if (!story) return null;
  const parts = story.parts ?? [];
  return (
    <Sheet open={open} onClose={onClose} title="Partes del libro" height="82vh">
      <p className="faint small">Agrupa los capítulos en partes (Parte 1, Parte 2…) para que los lectores empiecen o continúen desde donde quieran.</p>
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          addPart(storyId, name || `Parte ${parts.length + 1}`);
          setName("");
        }}
      >
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={`Parte ${parts.length + 1}`} maxLength={60} />
        <button className="btn btn-primary" type="submit">
          Añadir
        </button>
      </form>
      {parts.map((p) => (
        <div key={p.id} className="card-flat" style={{ marginTop: 10, padding: 12 }}>
          <div className="row" style={{ gap: 8 }}>
            <input className="input grow" defaultValue={p.title} maxLength={60} onBlur={(e) => renamePart(storyId, p.id, e.target.value)} aria-label="Nombre de la parte" />
            <button className="icon-btn" aria-label="Eliminar parte" onClick={() => deletePart(storyId, p.id)}>
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      ))}
      {parts.length > 0 && (
        <>
          <div className="section-title" style={{ marginTop: 18 }}>Repartir capítulos</div>
          {story.chapters.map((c, i) => (
            <div key={c.id} className="row" style={{ gap: 10, padding: "6px 0" }}>
              <span className="chapter-num">{i + 1}</span>
              <span className="grow ellipsis">{c.title}</span>
              <select className="field" style={{ width: 140 }} value={c.partId ?? ""} onChange={(e) => setChapterPart(storyId, c.id, e.target.value || undefined)} aria-label={`Parte de ${c.title}`}>
                <option value="">Sin parte</option>
                {parts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </>
      )}
    </Sheet>
  );
}
