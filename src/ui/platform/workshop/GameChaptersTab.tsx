// Pestaña Capítulos de un bookgame: estado, mapa de ruta, publicar, renombrar y ordenar.
import { ArrowDown, ArrowUp, CheckCircle2, EyeOff, Map as MapIcon, Pencil, Play, Plus, Trash2, TriangleAlert, UploadCloud } from "lucide-react";
import { useState } from "react";
import { navigate } from "../../../lib/router";
import { blankChapter, canPublish, designOf, validateChapter, validateRules, type GChapter } from "../../../platform/gamebook";
import { deleteGameChapter, publishGameChapter, unpublishGameChapter, updateGame, usePlatform } from "../../../platform/store";
import { toast } from "../../../store/ui";
import { confirmWithPassword } from "../PasswordGuard";
import { confirmDialog } from "../../components/Dialog";
import { Sheet } from "../../components/Sheet";

export function GameChaptersTab({ storyId }: { storyId: string }) {
  const story = usePlatform((s) => s.myStories.find((x) => x.id === storyId));
  const [edit, setEdit] = useState<{ id: string; title: string; intro: string } | null>(null);
  if (!story) return null;
  const d = designOf(story);
  const ruleErrors = validateRules(d).filter((i) => i.level === "error");

  const add = () => {
    const ch = blankChapter(`Capítulo ${d.chapters.length + 1}`);
    updateGame(storyId, (g) => ({ ...g, chapters: [...g.chapters, ch] }));
    navigate({ name: "writeRoute", id: storyId, chapterId: ch.id });
  };
  const move = (i: number, dir: number) =>
    updateGame(storyId, (g) => {
      const list = [...g.chapters];
      [list[i], list[i + dir]] = [list[i + dir], list[i]];
      return { ...g, chapters: list };
    });
  const lastPublished = [...d.chapters].reverse().find((c) => c.published);
  const del = async (c: GChapter) => {
    const ok = await confirmWithPassword({
      title: `Eliminar «${c.title}»`,
      warning: "Este capítulo se borrará para siempre.",
      points: [
        c.nodes.length === 1 ? "Se pierde su sección, con sus opciones y efectos." : `Se pierden sus ${c.nodes.length} secciones, opciones y efectos.`,
        ...(c.published ? ["Está publicado: los lectores que iban por él volverán a «Continuará…»."] : []),
        "Las habilidades, objetos y estadísticas de las Reglas no se borran.",
      ],
    });
    if (ok && deleteGameChapter(storyId, c.id)) toast("Capítulo eliminado");
  };
  const unpublish = async (c: GChapter) => {
    if (await confirmDialog(`¿Despublicar «${c.title}»?`, "Los lectores dejarán de verlo. Quienes iban por él verán «Continuará…» y conservan su avance.", "Despublicar", true))
      unpublishGameChapter(storyId, c.id);
  };

  return (
    <div className="gch">
      {ruleErrors.length > 0 && (
        <div className="rules-banner error" role="alert">
          <TriangleAlert size={18} />
          <div>
            <b>Hay errores en las reglas</b>
            <div className="small">{ruleErrors[0].text}</div>
            <button className="link-btn" onClick={() => navigate({ name: "writeStory", id: storyId, tab: "reglas" })}>
              Abrir Reglas
            </button>
          </div>
        </div>
      )}
      <div className="section-title">
        Capítulos ({d.chapters.length})
        <button className="link-btn" onClick={add}>
          <Plus size={15} /> Nuevo
        </button>
      </div>
      <p className="faint small gch-intro">
        Un capítulo se publica cuando todas sus rutas llegan a un final o a una salida. Se publican en orden. Para no romper la historia, solo se puede despublicar el último capítulo publicado y eliminar el último capítulo; para borrarlo todo, elimina el bookgame desde «Datos».
      </p>

      <div className="gch-list">
        {d.chapters.map((c, i) => {
          const errs = validateChapter(d, c.id).filter((x) => x.level === "error");
          const can = canPublish(d, c.id);
          const status = c.published ? "pub" : errs.length ? "bad" : "ready";
          const prev = d.chapters[i - 1];
          const next = d.chapters[i + 1];
          // Los capítulos publicados no se mueven: cambiar su orden rompería las partidas de los lectores.
          const canUp = i > 0 && !c.published && !prev?.published;
          const canDown = i < d.chapters.length - 1 && !c.published && !next?.published;
          const isLast = i === d.chapters.length - 1;
          return (
            <article key={c.id} className={`gch-card ${status}`}>
              <div className="gch-head">
                <span className="chapter-num">{i + 1}</span>
                <span className="grow">
                  <b className="gch-title">{c.title}</b>
                  <span className="faint small">
                    {c.nodes.length} {c.nodes.length === 1 ? "sección" : "secciones"}
                  </span>
                </span>
                <span className={`gch-status ${status}`}>
                  {status === "pub" && (
                    <>
                      <CheckCircle2 size={14} /> Publicado
                    </>
                  )}
                  {status === "ready" && "Listo para publicar"}
                  {status === "bad" && (
                    <>
                      <TriangleAlert size={14} /> {errs.length} {errs.length === 1 ? "problema" : "problemas"}
                    </>
                  )}
                </span>
              </div>
              <div className="gch-actions">
                <button className="btn btn-sm btn-outline" onClick={() => navigate({ name: "writeRoute", id: storyId, chapterId: c.id })}>
                  <MapIcon size={15} /> Mapa de ruta
                </button>
                <button className="btn btn-sm btn-ghost" onClick={() => navigate({ name: "playtest", id: storyId, chapterId: c.id })}>
                  <Play size={15} /> Probar
                </button>
                {!c.published && (
                  <button className="btn btn-sm btn-primary" disabled={!can.ok} onClick={() => publishGameChapter(storyId, c.id)}>
                    <UploadCloud size={15} /> Publicar
                  </button>
                )}
                {c.published && lastPublished?.id === c.id && (
                  <button className="btn btn-sm btn-ghost" onClick={() => unpublish(c)}>
                    <EyeOff size={15} /> Despublicar
                  </button>
                )}
                <span className="grow" />
                <button className="icon-btn" aria-label="Subir capítulo" disabled={!canUp} onClick={() => move(i, -1)}>
                  <ArrowUp size={17} />
                </button>
                <button className="icon-btn" aria-label="Bajar capítulo" disabled={!canDown} onClick={() => move(i, 1)}>
                  <ArrowDown size={17} />
                </button>
                <button className="icon-btn" aria-label="Renombrar capítulo" onClick={() => setEdit({ id: c.id, title: c.title, intro: c.intro })}>
                  <Pencil size={17} />
                </button>
                {d.chapters.length > 1 && (
                  <button
                    className="icon-btn"
                    aria-label="Eliminar capítulo"
                    disabled={!isLast}
                    title={isLast ? undefined : "Solo se puede eliminar el último capítulo"}
                    onClick={() => del(c)}
                  >
                    <Trash2 size={17} />
                  </button>
                )}
              </div>
              {!c.published && !can.ok && <div className="gch-reason">{can.reason}</div>}
            </article>
          );
        })}
      </div>

      <Sheet open={!!edit} onClose={() => setEdit(null)} title="Capítulo">
        {edit && (
          <div className="rk-form">
            <label className="rk-label">Título</label>
            <input className="field" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} autoFocus />
            <label className="rk-label">Introducción (opcional)</label>
            <textarea className="field" value={edit.intro} onChange={(e) => setEdit({ ...edit, intro: e.target.value })} placeholder="Una frase que se muestra al empezar el capítulo" />
            <button
              className="btn btn-primary btn-block"
              disabled={!edit.title.trim()}
              onClick={() => {
                updateGame(storyId, (g) => ({ ...g, chapters: g.chapters.map((c) => (c.id === edit.id ? { ...c, title: edit.title.trim(), intro: edit.intro } : c)) }));
                setEdit(null);
              }}
            >
              Guardar
            </button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
