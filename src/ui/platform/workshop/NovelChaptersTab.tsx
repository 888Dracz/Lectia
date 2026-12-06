// Pestaña "Capítulos" de una novela: lista, orden, estado, publicar y precio.
import { ArrowDown, ArrowUp, Eye, Plus, Trash2 } from "lucide-react";
import { navigate } from "../../../lib/router";
import { CHAPTER_STATUS_LABEL, emptyChapterMeta } from "../../../platform/bible";
import { deleteStory, moveChapter, updateStory, usePlatform } from "../../../platform/store";
import { toast } from "../../../store/ui";
import { confirmDialog } from "../../components/Dialog";

export function NovelChaptersTab({ storyId: id }: { storyId: string }) {
  const story = usePlatform((s) => s.myStories.find((x) => x.id === id));
  if (!story) return null;
  const meta = story.bible?.chapterMeta ?? {};
  const chars = story.bible?.characters ?? [];
  const newChapter = () => navigate({ name: "writeChapter", id, chapterId: "nuevo" });

  return (
    <>
      <div className="ws-actions">
        {story.draft ? (
          <button
            className="btn btn-primary grow"
            disabled={!story.chapters.length}
            onClick={() => {
              updateStory(id, { draft: false });
              toast("¡Tu historia ya está publicada en Lectia! 🎉", { tone: "success" });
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

      <section className="section">
        <div className="section-title">
          Capítulos ({story.chapters.length})
          <button className="link-btn" onClick={newChapter}>
            <Plus size={15} /> Nuevo
          </button>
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
                    {c.words} palabras · {c.price > 0 ? `${c.price} Dracmas` : "Gratis"}
                  </span>
                  <span className="ws-chips">
                    <span className={`ws-chip status-${m.status}`}>{CHAPTER_STATUS_LABEL[m.status]}</span>
                    {pov && <span className="ws-chip">{pov.avatar} {pov.name}</span>}
                  </span>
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

      <section className="section">
        <div className="section-title">Venta</div>
        <div className="card-flat ws-price">
          <div className="grow">
            <b>Precio del libro completo</b>
            <div className="faint small">0 = no se vende completo (solo por capítulo)</div>
          </div>
          <input
            className="input num"
            type="number"
            min={0}
            max={5000}
            value={story.fullPrice}
            onChange={(e) => updateStory(id, { fullPrice: Math.max(0, Math.min(5000, Math.round(Number(e.target.value) || 0))) })}
          />
        </div>
      </section>

      <button
        className="btn btn-danger btn-block"
        style={{ marginTop: 26 }}
        onClick={async () => {
          if (await confirmDialog("¿Eliminar esta historia?", "Se borran todos sus capítulos. No se puede deshacer.", "Eliminar", true)) {
            deleteStory(id);
            navigate({ name: "write" }, { replace: true });
          }
        }}
      >
        <Trash2 size={16} /> Eliminar historia
      </button>
    </>
  );
}
