// Tus historias: crear novelas, editar sus datos, escribir y publicar
// capítulos (gratis o de pago). La creación de bookgames llegará después.
import { ArrowDown, ArrowLeft, ArrowUp, Eye, Gamepad2, Heart, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { goBack, navigate } from "../../lib/router";
import { uid } from "../../lib/util";
import { GENRES } from "../../platform/seed";
import { becomeWriter, createStory, deleteChapter, deleteStory, moveChapter, saveChapter, updateStory, usePlatform } from "../../platform/store";
import type { CoverArt, Story } from "../../platform/types";
import { toast } from "../../store/ui";
import { confirmDialog } from "../components/Dialog";
import { Sheet } from "../components/Sheet";
import { Switch } from "../components/controls";
import { compact, StoryCover } from "./parts";

const PALETTES: [string, string][] = [
  ["#ff7aa2", "#6c58e0"],
  ["#3a1c4a", "#f07b3f"],
  ["#0f2027", "#2c5364"],
  ["#1a1a1a", "#7a1f2b"],
  ["#43cea2", "#185a9d"],
  ["#ffd98a", "#ff7aa2"],
  ["#0b1d3a", "#45d0c1"],
  ["#8e5b2f", "#f2b544"],
];
const EMOJIS = ["📖", "💘", "🐉", "🕵️", "🚀", "🕯️", "🧭", "🎭", "😂", "✨", "🏛️", "🌙", "🔥", "🗡️", "🌊", "🦋"];

export function WriteScreen() {
  const account = usePlatform((s) => s.account);
  const mine = usePlatform((s) => s.myStories);
  const [creating, setCreating] = useState(false);

  if (!account || account.role !== "writer") {
    return (
      <div className="screen write">
        <header className="screen-header">
          <h1 className="screen-title">Tus historias</h1>
        </header>
        <div className="writer-cta">
          <div className="writer-cta-art">✍️</div>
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
  return (
    <div className="screen write">
      <header className="screen-header">
        <div>
          <div className="eyebrow">Escritorio</div>
          <h1 className="screen-title">Tus historias</h1>
        </div>
        <button className="icon-btn accent" aria-label="Nueva historia" onClick={() => setCreating(true)}>
          <Plus size={22} strokeWidth={2.4} />
        </button>
      </header>

      <div className="write-kinds">
        <button className="write-kind" onClick={() => setCreating(true)}>
          <span className="write-kind-icon">📖</span>
          <b>Nueva novela</b>
          <span className="faint small">Por capítulos, como un libro</span>
        </button>
        <button className="write-kind soon" onClick={() => toast("El editor de bookgames llegará pronto 🎲")}>
          <span className="write-kind-icon">
            <Gamepad2 size={26} />
          </span>
          <b>Nuevo bookgame</b>
          <span className="faint small">Próximamente</span>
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

      <StoryForm
        open={creating}
        onClose={() => setCreating(false)}
        onSave={(data) => {
          const s = createStory(data);
          setCreating(false);
          navigate({ name: "writeStory", id: s.id });
        }}
      />
    </div>
  );
}

interface StoryFormData {
  title: string;
  synopsis: string;
  genres: string[];
  tags: string[];
  cover: CoverArt;
  mature: boolean;
}

function StoryForm({ open, onClose, onSave, initial }: { open: boolean; onClose: () => void; onSave: (d: StoryFormData) => void; initial?: Story }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [synopsis, setSynopsis] = useState(initial?.synopsis ?? "");
  const [genres, setGenres] = useState<string[]>(initial?.genres ?? []);
  const [tags, setTags] = useState(initial?.tags.join(", ") ?? "");
  const [cover, setCover] = useState<CoverArt>(initial?.cover ?? { from: PALETTES[0][0], to: PALETTES[0][1], emoji: "📖", style: "serif" });
  const [mature, setMature] = useState(initial?.mature ?? false);
  const account = usePlatform((s) => s.account);

  return (
    <Sheet open={open} onClose={onClose} title={initial ? "Editar historia" : "Nueva novela"} height="92vh">
      <div className="story-form">
        <div className="story-form-cover">
          <StoryCover story={{ title: title || "Tu título", authorId: account?.id ?? "", kind: "book", cover }} />
          <div className="grow">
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
                  {e}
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
              {g.emoji} {g.label}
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
            })
          }
        >
          {initial ? "Guardar cambios" : "Crear y escribir el primer capítulo"}
        </button>
      </div>
    </Sheet>
  );
}

export function WriteStoryScreen({ id }: { id: string }) {
  const story = usePlatform((s) => s.myStories.find((x) => x.id === id));
  const [editing, setEditing] = useState(false);
  if (!story) {
    return (
      <div className="screen">
        <div className="empty">
          <h2>Historia no encontrada</h2>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => navigate({ name: "write" }, { replace: true })}>
              Tus historias
            </button>
          </div>
        </div>
      </div>
    );
  }
  const newChapter = () => navigate({ name: "writeChapter", id, chapterId: "nuevo" });
  return (
    <div className="screen write-story">
      <header className="sub-header">
        <button className="icon-btn" aria-label="Volver" onClick={() => goBack({ name: "write" })}>
          <ArrowLeft size={22} />
        </button>
        <span className="grow ellipsis">{story.title}</span>
        <button className="btn btn-sm btn-ghost" onClick={() => setEditing(true)}>
          <Pencil size={15} /> Datos
        </button>
      </header>

      <div className="ws-head">
        <StoryCover story={story} />
        <div className="grow">
          <h1 className="ws-title">{story.title}</h1>
          <p className="faint small">{story.synopsis || "Sin sinopsis"}</p>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <span className={`tag ${story.draft ? "" : "ok"}`}>{story.draft ? "Borrador" : "Publicada"}</span>
            <span className="tag">{story.status === "complete" ? "Completa" : "En curso"}</span>
          </div>
        </div>
      </div>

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
          {story.chapters.map((c, i) => (
            <div key={c.id} className="chapter-item edit">
              <span className="chapter-num">{i + 1}</span>
              <button className="grow text-left" onClick={() => navigate({ name: "writeChapter", id, chapterId: c.id })}>
                <span className="chapter-title">{c.title}</span>
                <span className="faint small">
                  {c.words} palabras · {c.price > 0 ? `${c.price} Dracmas` : "Gratis"}
                </span>
              </button>
              <button className="icon-btn" aria-label="Subir" disabled={i === 0} onClick={() => moveChapter(id, c.id, -1)}>
                <ArrowUp size={16} />
              </button>
              <button className="icon-btn" aria-label="Bajar" disabled={i === story.chapters.length - 1} onClick={() => moveChapter(id, c.id, 1)}>
                <ArrowDown size={16} />
              </button>
            </div>
          ))}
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

      <StoryForm
        key={String(editing)}
        open={editing}
        initial={story}
        onClose={() => setEditing(false)}
        onSave={(d) => {
          updateStory(id, d);
          setEditing(false);
        }}
      />
    </div>
  );
}

export function ChapterEditor({ id, chapterId }: { id: string; chapterId: string }) {
  const story = usePlatform((s) => s.myStories.find((x) => x.id === id));
  const existing = story?.chapters.find((c) => c.id === chapterId);
  const realId = useRef(existing?.id ?? uid("ch-"));
  const [title, setTitle] = useState(existing?.title ?? `Capítulo ${(story?.chapters.length ?? 0) + 1}`);
  const [body, setBody] = useState(existing?.body ?? "");
  const [price, setPrice] = useState(existing?.price ?? 0);
  const dirty = useRef(false);

  // Autoguardado (solo si ya hay texto).
  useEffect(() => {
    if (!dirty.current || !body.trim()) return;
    const t = setTimeout(() => saveChapter(id, { id: realId.current, title, body, price, publishedAt: existing?.publishedAt }), 800);
    return () => clearTimeout(t);
  }, [title, body, price, id, existing?.publishedAt]);

  if (!story) return null;
  const words = body.split(/\s+/).filter(Boolean).length;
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
        <span className="grow faint small">{words} palabras · se guarda solo</span>
        {existing && (
          <button
            className="icon-btn"
            aria-label="Eliminar capítulo"
            onClick={async () => {
              if (await confirmDialog("¿Eliminar este capítulo?", undefined, "Eliminar", true)) {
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
            saveChapter(id, { id: realId.current, title, body, price, publishedAt: existing?.publishedAt });
            toast(story.draft ? "Capítulo guardado" : "Capítulo publicado ✨", { tone: "success" });
            goBack({ name: "writeStory", id });
          }}
        >
          {story.draft ? "Guardar" : "Publicar"}
        </button>
      </header>
      <input className="ce-title" value={title} onChange={(e) => edit(setTitle)(e.target.value)} placeholder="Título del capítulo" maxLength={100} />
      <textarea className="ce-body" value={body} onChange={(e) => edit(setBody)(e.target.value)} placeholder="Había una vez…" autoFocus={!existing} />
      <div className="ce-price">
        <span>Precio del capítulo</span>
        <div className="chip-row">
          {[0, 5, 10, 15, 25].map((v) => (
            <button key={v} className={`chip ${price === v ? "active" : ""}`} onClick={() => edit(setPrice)(v)}>
              {v ? `${v} 🪙` : "Gratis"}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
