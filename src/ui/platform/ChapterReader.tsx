// Lector de capítulos de la plataforma. Mide el tiempo y el avance de lectura
// (para la velocidad y el enfoque del perfil) y termina con me gusta,
// comentarios y el siguiente capítulo.
import { ArrowLeft, ChevronLeft, ChevronRight, Heart, Lock, Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { goBack, navigate } from "../../lib/router";
import { authorOf, isUnlocked, logReading, openChapter, storyById, toggleLikeChapter, usePlatform } from "../../platform/store";
import { Comments } from "./Comments";
import { DracmaAmount } from "./parts";

export function ChapterReader({ id, index }: { id: string; index: number }) {
  const state = usePlatform();
  const story = storyById(id, state);
  const chapter = story?.chapters[index];
  const [size, setSize] = useState(() => Number(localStorage.getItem("lectia-cap-size")) || 19);
  const [frac, setFrac] = useState(0);
  const fracRef = useRef(0);
  const startRef = useRef(Date.now());
  const activeMs = useRef(0);
  const unlocked = story && chapter ? isUnlocked(story, chapter, state) : false;

  useEffect(() => {
    localStorage.setItem("lectia-cap-size", String(size));
  }, [size]);

  useEffect(() => {
    if (!story || !chapter || !unlocked) return;
    openChapter(story, index);
    const startFrac = state.progress[story.id]?.chapterIndex === index ? state.progress[story.id]?.chapterFraction ?? 0 : 0;
    fracRef.current = startFrac;
    // Restaurar la posición.
    requestAnimationFrame(() => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      if (startFrac > 0.02 && startFrac < 0.98) window.scrollTo(0, h * startFrac);
    });
    startRef.current = Date.now();
    activeMs.current = 0;
    let fromFrac = startFrac;
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      const f = h <= 0 ? 1 : Math.min(1, window.scrollY / h);
      fracRef.current = Math.max(fracRef.current, f);
      setFrac(f);
    };
    const onVis = () => {
      if (document.hidden) {
        activeMs.current += Date.now() - startRef.current;
      } else startRef.current = Date.now();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVis);
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVis);
      const ms = activeMs.current + (document.hidden ? 0 : Date.now() - startRef.current);
      const wordsRead = Math.max(0, fracRef.current - fromFrac) * chapter.words;
      fromFrac = fracRef.current;
      logReading(story, index, fracRef.current, ms, wordsRead);
    };
    // Solo al cambiar de capítulo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, index, unlocked]);

  if (!story || !chapter) {
    return (
      <div className="screen">
        <div className="empty">
          <h2>Capítulo no encontrado</h2>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => navigate({ name: "home" }, { replace: true })}>
              Ir al inicio
            </button>
          </div>
        </div>
      </div>
    );
  }

  const author = authorOf(story.authorId, state);
  const next = story.chapters[index + 1];
  const prev = story.chapters[index - 1];
  const liked = state.likedChapters.includes(chapter.id);

  return (
    <div className="chapter-reader">
      <header className="cr-bar">
        <button className="icon-btn" aria-label="Volver" onClick={() => goBack({ name: "story", id })}>
          <ArrowLeft size={22} />
        </button>
        <button className="cr-bar-title" onClick={() => navigate({ name: "story", id }, { replace: true })}>
          <span className="ellipsis">{story.title}</span>
          <span className="faint small ellipsis">
            Cap. {index + 1} de {story.chapters.length}
          </span>
        </button>
        <button className="icon-btn" aria-label="Letra más chica" onClick={() => setSize((s) => Math.max(14, s - 1))}>
          <Minus size={18} />
        </button>
        <button className="icon-btn" aria-label="Letra más grande" onClick={() => setSize((s) => Math.min(30, s + 1))}>
          <Plus size={18} />
        </button>
        <div className="cr-progress" style={{ width: `${Math.round(frac * 100)}%` }} />
      </header>

      {!unlocked ? (
        <div className="cr-locked">
          <Lock size={36} />
          <h2>{chapter.title}</h2>
          <p>
            Este capítulo cuesta <DracmaAmount value={chapter.price} />
          </p>
          <button className="btn btn-primary" onClick={() => navigate({ name: "story", id }, { replace: true })}>
            Desbloquear
          </button>
        </div>
      ) : (
        <article className="cr-text" style={{ fontSize: size }}>
          <div className="cr-eyebrow">Capítulo {index + 1}</div>
          <h1>{chapter.title}</h1>
          <div className="cr-by">por {author?.name}</div>
          {chapter.body.split(/\n\s*\n/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          <div className="cr-end">
            <button className={`cr-like ${liked ? "on" : ""}`} onClick={() => toggleLikeChapter(chapter.id)}>
              <Heart size={20} fill={liked ? "currentColor" : "none"} /> {liked ? "Te gustó" : "Me gusta"}
            </button>
            <div className="cr-nav">
              {prev ? (
                <button className="btn btn-ghost" onClick={() => navigate({ name: "chapter", id, index: index - 1 }, { replace: true })}>
                  <ChevronLeft size={18} /> Anterior
                </button>
              ) : (
                <span />
              )}
              {next ? (
                <button className="btn btn-primary" onClick={() => navigate(isUnlocked(story, next, state) ? { name: "chapter", id, index: index + 1 } : { name: "story", id }, { replace: true })}>
                  {isUnlocked(story, next, state) ? "Siguiente" : <><Lock size={15} /> Siguiente</>} <ChevronRight size={18} />
                </button>
              ) : (
                <span className="faint small">{story.status === "complete" ? "Fin 🎉" : "Pronto habrá más capítulos"}</span>
              )}
            </div>
          </div>
        </article>
      )}
      {unlocked && (
        <div className="cr-comments">
          <Comments storyId={story.id} chapterId={chapter.id} title="Comentarios del capítulo" />
        </div>
      )}
    </div>
  );
}
