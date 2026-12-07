// Tus historias: crear novelas, editar sus datos, escribir y publicar
// capítulos (gratis o de pago) y el diseño de bookgames. La pantalla de una
// historia (el Taller) vive en workshop/WorkshopScreen.tsx.
import { ArrowLeft, BookUser, ClipboardList, Eye, Gamepad2, Heart, ImagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { chooseImage, isImageSrc } from "../../lib/image";
import { goBack, navigate } from "../../lib/router";
import { uid } from "../../lib/util";
import { emptyBible, emptyChapterMeta, findMentions } from "../../platform/bible";
import { designOf, TEMPLATE_INFO, type TemplateId } from "../../platform/gamebook";
import { GENRES } from "../../platform/seed";
import { becomeWriter, createStory, deleteChapter, saveChapter, usePlatform } from "../../platform/store";
import type { CoverArt, Story, StoryKind } from "../../platform/types";
import { toast } from "../../store/ui";
import { confirmWithPassword } from "./PasswordGuard";
import { Sheet } from "../components/Sheet";
import { Switch } from "../components/controls";
import { compact, StoryCover } from "./parts";
import { ChapterFicha, ChapterRefs } from "./workshop/ChapterTools";
import { Icon, STORY_ICONS } from "../icons";

export const PALETTES: [string, string][] = [
  ["#ff7aa2", "#6c58e0"],
  ["#3a1c4a", "#f07b3f"],
  ["#0f2027", "#2c5364"],
  ["#1a1a1a", "#7a1f2b"],
  ["#43cea2", "#185a9d"],
  ["#ffd98a", "#ff7aa2"],
  ["#0b1d3a", "#45d0c1"],
  ["#8e5b2f", "#f2b544"],
];
const EMOJIS = STORY_ICONS;

export function WriteScreen() {
  const account = usePlatform((s) => s.account);
  const mine = usePlatform((s) => s.myStories);
  const [creating, setCreating] = useState<StoryKind | null>(null);

  if (!account || account.role !== "writer") {
    return (
      <div className="screen write">
        <header className="screen-header">
          <h1 className="screen-title">Tus historias</h1>
        </header>
        <div className="writer-cta">
          <div className="writer-cta-art"><Icon name="pen-line" size={48} /></div>
          <h2>Comparte tus historias con Lectia</h2>
          <p>Publica tu novela por capítulos, crea bookgames donde el lector decide, recibe comentarios y gana Dracmas con capítulos de pago y donaciones.</p>
          {account ? (
            <button className="btn btn-primary btn-block" onClick={becomeWriter}>
              Convertirme en escritor
            </button>
          ) : (
            <button className="btn btn-primary btn-block" onClick={() => navigate({ name: "me" })}>
              Crear cuenta de escritor
            </button>
          )}
        </div>
      </div>
    );
  }

  const books = mine.filter((s) => s.kind === "book");
  const games = mine.filter((s) => s.kind === "bookgame");
  return (
    <div className="screen write">
      <header className="screen-header">
        <div>
          <div className="eyebrow">Escritorio</div>
          <h1 className="screen-title">Tus historias</h1>
        </div>
        <button className="icon-btn accent" aria-label="Nueva historia" onClick={() => setCreating("book")}>
          <Plus size={22} strokeWidth={2.4} />
        </button>
      </header>

      <div className="write-kinds">
        <button className="write-kind" onClick={() => setCreating("book")}>
          <span className="write-kind-icon"><Icon name="book-open" size={26} /></span>
          <b>Nueva novela</b>
          <span className="faint small">Por capítulos, como un libro</span>
        </button>
        <button className="write-kind" onClick={() => setCreating("bookgame")}>
          <span className="write-kind-icon">
            <Gamepad2 size={26} />
          </span>
          <b>Nuevo bookgame</b>
          <span className="faint small">Donde el lector decide</span>
        </button>
      </div>

      <div className="section-title" style={{ marginTop: 22 }}>
        Mis novelas ({books.length})
      </div>
      {books.length ? (
        <div className="story-list">
          {books.map((s) => (
            <button key={s.id} className="my-story" onClick={() => navigate({ name: "writeStory", id: s.id })}>
              <StoryCover story={s} size="s" />
              <span className="grow">
                <b className="ellipsis">{s.title}</b>
                <span className={`tag ${s.draft ? "" : "ok"}`}>{s.draft ? "Borrador" : "Publicada"}</span>
                <span className="faint small">
                  {s.chapters.length} capítulos · <Eye size={12} /> {compact(s.reads)} · <Heart size={12} /> {compact(s.likes)}
                </span>
              </span>
              <Pencil size={18} className="faint" />
            </button>
          ))}
        </div>
      ) : (
        <p className="faint">Aún no escribiste ninguna historia. Toca «Nueva novela» para empezar.</p>
      )}

      {games.length > 0 && (
        <>
          <div className="section-title" style={{ marginTop: 22 }}>
            Mis bookgames ({games.length})
          </div>
          <div className="story-list">
            {games.map((s) => {
              const d = designOf(s);
              const published = d.chapters.filter((c) => c.published).length;
              return (
                <button key={s.id} className="my-story" onClick={() => navigate({ name: "writeStory", id: s.id })}>
                  <StoryCover story={s} size="s" />
                  <span className="grow">
                    <b className="ellipsis">{s.title}</b>
                    <span className={`tag ${s.draft ? "" : "ok"}`}>{s.draft ? "Borrador" : "Publicado"}</span>
                    <span className="faint small">
                      {d.chapters.length} capítulos ({published} publicados) · <Eye size={12} /> {compact(s.reads)} · <Heart size={12} /> {compact(s.likes)}
                    </span>
                  </span>
                  <Pencil size={18} className="faint" />
                </button>
              );
            })}
          </div>
        </>
      )}

      <StoryForm
        key={creating ?? "cerrado"}
        open={creating !== null}
        kind={creating ?? "book"}
        onClose={() => setCreating(null)}
        onSave={(data) => {
          const s = createStory({ ...data, kind: creating ?? "book" });
          setCreating(null);
          navigate({ name: "writeStory", id: s.id });
        }}
      />
    </div>
  );
}

export interface StoryFormData {
  title: string;
  synopsis: string;
  genres: string[];
  tags: string[];
  cover: CoverArt;
  mature: boolean;
  template?: TemplateId;
}

export function StoryForm({
  open,
  onClose,
  onSave,
  initial,
  kind = initial?.kind ?? "book",
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (d: StoryFormData) => void;
  initial?: Story;
  kind?: StoryKind;
  onDelete?: () => void;
}) {
  const [template, setTemplate] = useState<TemplateId>("aventura");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [synopsis, setSynopsis] = useState(initial?.synopsis ?? "");
  const [genres, setGenres] = useState<string[]>(initial?.genres ?? []);
  const [tags, setTags] = useState(initial?.tags.join(", ") ?? "");
  const [cover, setCover] = useState<CoverArt>(initial?.cover ?? { from: PALETTES[0][0], to: PALETTES[0][1], emoji: "book-open", style: "serif" });
  const [mature, setMature] = useState(initial?.mature ?? false);
  const account = usePlatform((s) => s.account);

  return (
    <Sheet open={open} onClose={onClose} title={initial ? "Editar historia" : kind === "bookgame" ? "Nuevo bookgame" : "Nueva novela"} height="92vh">
      <div className="story-form">
        <div className="story-form-cover">
          <StoryCover story={{ title: title || "Tu título", authorId: account?.id ?? "", kind, cover }} />
          <div className="grow">
            <div className="field-label">Imagen de portada</div>
            <div className="row" style={{ gap: 8, marginBottom: 10 }}>
              <button type="button" className="btn btn-sm btn-outline" onClick={async () => { const img = await chooseImage("cover"); if (img) setCover({ ...cover, image: img }); }}>
                <ImagePlus size={15} /> {isImageSrc(cover.image) ? "Cambiar" : "Subir imagen"}
              </button>
              {isImageSrc(cover.image) && (
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setCover({ ...cover, image: undefined })}>
                  Quitar
                </button>
              )}
            </div>
            <div className="field-label">Colores</div>
            <div className="palette-row">
              {PALETTES.map(([a, b]) => (
                <button
                  key={a + b}
                  className={`palette ${cover.from === a && cover.to === b ? "on" : ""}`}
                  style={{ background: `linear-gradient(160deg, ${a}, ${b})` }}
                  onClick={() => setCover({ ...cover, from: a, to: b })}
                  aria-label="Elegir colores"
                />
              ))}
            </div>
            <div className="field-label">Ícono</div>
            <div className="emoji-row">
              {EMOJIS.map((e) => (
                <button key={e} className={cover.emoji === e ? "on" : ""} onClick={() => setCover({ ...cover, emoji: e })}>
                  <Icon name={e} />
                </button>
              ))}
            </div>
            <div className="field-label">Letra</div>
            <div className="chip-row">
              {(["serif", "sans", "script"] as const).map((st) => (
                <button key={st} className={`chip ${cover.style === st ? "active" : ""}`} onClick={() => setCover({ ...cover, style: st })}>
                  {st === "serif" ? "Clásica" : st === "sans" ? "Moderna" : "Manuscrita"}
                </button>
              ))}
            </div>
          </div>
        </div>
        {!initial && kind === "bookgame" && (
          <>
            <div className="field-label">Plantilla de reglas</div>
            <div className="template-picker">
              {TEMPLATE_INFO.map((t) => (
                <button key={t.id} className={`template-card ${template === t.id ? "on" : ""}`} onClick={() => setTemplate(t.id)} aria-pressed={template === t.id}>
                  <span className="template-emoji"><Icon name={t.emoji} /></span>
                  <span className="grow">
                    <b>{t.name}</b>
                    <span className="faint small">{t.description}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
        <label className="field-label">Título</label>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="El título de tu historia" />
        <label className="field-label">Sinopsis</label>
        <textarea className="input" rows={4} value={synopsis} onChange={(e) => setSynopsis(e.target.value)} maxLength={800} placeholder="¿De qué trata? Engancha a tus lectores." />
        <label className="field-label">Géneros (hasta 3)</label>
        <div className="chip-row wrap">
          {GENRES.map((g) => (
            <button
              key={g.id}
              className={`chip ${genres.includes(g.id) ? "active" : ""}`}
              onClick={() => setGenres(genres.includes(g.id) ? genres.filter((x) => x !== g.id) : genres.length < 3 ? [...genres, g.id] : genres)}
            >
              <Icon name={g.emoji} /> {g.label}
            </button>
          ))}
        </div>
        <label className="field-label">Etiquetas (separadas por comas)</label>
        <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="amor, dragones, misterio" />
        <div className="row" style={{ justifyContent: "space-between", marginTop: 14 }}>
          <span>Contenido para mayores de 16</span>
          <Switch on={mature} onChange={setMature} />
        </div>
        <button
          className="btn btn-primary btn-block"
          style={{ marginTop: 18 }}
          disabled={!title.trim() || !genres.length}
          onClick={() =>
            onSave({
              title,
              synopsis,
              genres,
              tags: tags
                .split(",")
                .map((t) => t.trim().toLowerCase().replace(/^#/, "").replace(/\s+/g, ""))
                .filter(Boolean)
                .slice(0, 8),
              cover,
              mature,
              template: !initial && kind === "bookgame" ? template : undefined,
            })
          }
        >
          {initial ? "Guardar cambios" : kind === "bookgame" ? "Crear y diseñar el primer capítulo" : "Crear y escribir el primer capítulo"}
        </button>
        {initial && onDelete && (
          <button className="btn btn-danger btn-block" style={{ marginTop: 10 }} onClick={onDelete}>
            <Trash2 size={16} /> Eliminar historia
          </button>
        )}
      </div>
    </Sheet>
  );
}

/** Imágenes del capítulo que siguen apareciendo en el texto. */
function usedImages(body: string, all: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/\[\[img:([\w-]+)\]\]/g)) if (all[m[1]]) out[m[1]] = all[m[1]];
  return out;
}

export function ChapterEditor({ id, chapterId }: { id: string; chapterId: string }) {
  const story = usePlatform((s) => s.myStories.find((x) => x.id === id));
  const existing = story?.chapters.find((c) => c.id === chapterId);
  const realId = useRef(existing?.id ?? uid("ch-"));
  const [title, setTitle] = useState(existing?.title ?? `Capítulo ${(story?.chapters.length ?? 0) + 1}`);
  const [body, setBody] = useState(existing?.body ?? "");
  const price = existing?.price ?? 0;
  const [images, setImages] = useState<Record<string, string>>(existing?.images ?? {});
  const area = useRef<HTMLTextAreaElement>(null);
  const dirty = useRef(false);
  const [ficha, setFicha] = useState(false);
  const [refs, setRefs] = useState(false);
  const bible = useMemo(() => story?.bible ?? emptyBible(), [story?.bible]);
  const deferred = useDeferredValue(`${title}\n${body}`);
  const mentions = useMemo(() => findMentions(deferred, bible), [deferred, bible]);

  // Autoguardado (solo si ya hay texto).
  useEffect(() => {
    if (!dirty.current || !body.trim()) return;
    const t = setTimeout(() => saveChapter(id, { id: realId.current, title, body, price, images: usedImages(body, images), partId: existing?.partId, publishedAt: existing?.publishedAt }), 800);
    return () => clearTimeout(t);
  }, [title, body, price, images, id, existing?.publishedAt, existing?.partId]);

  if (!story) return null;
  const words = body.split(/\s+/).filter(Boolean).length;
  const meta = bible.chapterMeta[realId.current] ?? emptyChapterMeta();
  const goal = meta.wordGoal;
  const edit = <T,>(fn: (v: T) => void) => (v: T) => {
    dirty.current = true;
    fn(v);
  };

  return (
    <div className="chapter-editor">
      <header className="sub-header">
        <button className="icon-btn" aria-label="Volver" onClick={() => goBack({ name: "writeStory", id })}>
          <ArrowLeft size={22} />
        </button>
        <span className="grow faint small ce-count" title="Se guarda solo">
          {words.toLocaleString("es")}
          {goal > 0 ? ` / ${goal.toLocaleString("es")}` : ""} palabras
        </span>
        <button className="icon-btn" aria-label="Ficha del capítulo" onClick={() => setFicha(true)}>
          <ClipboardList size={20} />
        </button>
        <button className="icon-btn ce-refs-btn" aria-label={`Referencias (${mentions.length})`} onClick={() => setRefs(true)}>
          <BookUser size={20} />
          {mentions.length > 0 && <span className="ce-badge">{mentions.length}</span>}
        </button>
        {existing && (
          <button
            className="icon-btn"
            aria-label="Eliminar capítulo"
            onClick={async () => {
              const ok = await confirmWithPassword({
                title: `Eliminar «${existing.title}»`,
                warning: "Este capítulo se borrará para siempre.",
                points: ["Se pierde su texto y no se puede recuperar.", "Los comentarios de los lectores en este capítulo dejarán de verse."],
              });
              if (ok) {
                deleteChapter(id, existing.id);
                goBack({ name: "writeStory", id });
              }
            }}
          >
            <Trash2 size={19} />
          </button>
        )}
        <button
          className="btn btn-sm btn-primary"
          disabled={!body.trim()}
          onClick={() => {
            const wasPublished = !!existing && !existing.draft;
            saveChapter(id, { id: realId.current, title, body, price, images: usedImages(body, images), partId: existing?.partId, publishedAt: existing?.publishedAt, draft: false });
            toast(wasPublished ? "Cambios guardados" : story.draft ? "Capítulo listo: se verá cuando publiques la historia" : "Capítulo publicado", { tone: "success" });
            goBack({ name: "writeStory", id });
          }}
        >
          {existing && !existing.draft ? "Guardar" : "Publicar"}
        </button>
      </header>
      {goal > 0 && (
        <div className={`ce-goal ${words >= goal ? "met" : ""}`} role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(words, goal)} aria-label="Meta de palabras">
          <i style={{ width: `${Math.min(100, (words / goal) * 100)}%` }} />
        </div>
      )}
      <input className="ce-title" value={title} onChange={(e) => edit(setTitle)(e.target.value)} placeholder="Título del capítulo" maxLength={100} />
      <textarea ref={area} className="ce-body" value={body} onChange={(e) => edit(setBody)(e.target.value)} placeholder="Había una vez…" autoFocus={!existing} />
      <div className="ce-tools">
        <button
          type="button"
          className="btn btn-sm btn-outline"
          onClick={async () => {
            const img = await chooseImage("inline");
            if (!img) return;
            const imgId = uid("im-").replace(/[^\w-]/g, "");
            const el = area.current;
            const at = el ? el.selectionStart : body.length;
            const before = body.slice(0, at).replace(/\s+$/, "");
            const after = body.slice(at).replace(/^\s+/, "");
            edit(setBody)(`${before}${before ? "\n\n" : ""}[[img:${imgId}]]${after ? "\n\n" : ""}${after}`);
            edit(setImages)({ ...images, [imgId]: img });
          }}
        >
          <ImagePlus size={15} /> Adjuntar imagen
        </button>
        <span className="faint small">Se inserta donde tienes el cursor.</span>
      </div>
      {Object.keys(usedImages(body, images)).length > 0 && (
        <div className="ce-images">
          {Object.entries(usedImages(body, images)).map(([k, src]) => (
            <span key={k} className="ce-img">
              <img src={src} alt="" />
              <button
                type="button"
                aria-label="Quitar imagen"
                onClick={() => {
                  edit(setBody)(body.replace(new RegExp(`\\n*\\[\\[img:${k}\\]\\]\\n*`), "\n\n").trim());
                  const { [k]: _gone, ...rest } = images;
                  edit(setImages)(rest);
                }}
              >
                <Trash2 size={13} />
              </button>
            </span>
          ))}
        </div>
      )}
      <ChapterFicha open={ficha} onClose={() => setFicha(false)} storyId={id} chapterId={realId.current} bible={bible} words={words} />
      <ChapterRefs open={refs} onClose={() => setRefs(false)} mentions={mentions} bible={bible} />
    </div>
  );
}
