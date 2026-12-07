// Pestaña "Capítulos" de una novela: lista, orden, estado, publicar y precio.
import { ArrowDown, ArrowUp, EyeOff, Eye, Plus, Trash2, UploadCloud } from "lucide-react";
import { navigate } from "../../../lib/router";
import { CHAPTER_STATUS_LABEL, emptyChapterMeta } from "../../../platform/bible";
import { deleteChapter, deleteStory, moveChapter, setChapterPublished, setStoryPublished, updateStory, usePlatform } from "../../../platform/store";
import { toast } from "../../../store/ui";
import { confirmDialog } from "../../components/Dialog";
import { confirmWithPassword } from "../PasswordGuard";
import { Icon } from "../../icons";

export function NovelChaptersTab({ storyId: id }: { storyId: string }) {
  const story = usePlatform((s) => s.myStories.find((x) => x.id === id));
  if (!story) return null;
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
                    <span className={`ws-chip ${c.draft ? "" : "pub"}`}>{c.draft ? "Sin publicar" : "Publicado"}</span>
                    <span className={`ws-chip status-${m.status}`}>{CHAPTER_STATUS_LABEL[m.status]}</span>
                    {pov && <span className="ws-chip"><Icon name={pov.avatar} /> {pov.name}</span>}
                  </span>
                </button>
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
    </>
  );
}
