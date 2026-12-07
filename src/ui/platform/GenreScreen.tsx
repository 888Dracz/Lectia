// Pestaña de un género: todos sus libros ordenados como un top, con su posición.
// «todos» muestra el top general. Se llega desde el buscador, el inicio y las fichas.
import { ArrowLeft, BookOpen, Crown, Eye, Gamepad2, Heart } from "lucide-react";
import { useState } from "react";
import { goBack, navigate } from "../../lib/router";
import { GENRES, genreLabel } from "../../platform/seed";
import { authorOf, topStories, usePlatform } from "../../platform/store";
import type { StoryKind } from "../../platform/types";
import { Icon } from "../icons";
import { compact, StoryCover } from "./parts";

export function GenreScreen({ id }: { id: string }) {
  const state = usePlatform();
  const genre = id === "todos" ? null : GENRES.find((g) => g.id === id) ?? null;
  const [kind, setKind] = useState<StoryKind | null>(state.homeKind);
  const list = topStories(genre?.id ?? null, kind, state);
  const title = genre ? genre.label : "Todos los géneros";

  return (
    <div className="screen genre-screen">
      <header className="sub-header">
        <button className="icon-btn" aria-label="Volver" onClick={() => goBack({ name: "home" })}>
          <ArrowLeft size={22} />
        </button>
        <div className="grow">
          <div className="eyebrow">Top por categoría</div>
          <h1 className="screen-title">{title}</h1>
        </div>
        {genre && (
          <span className="genre-hero-icon">
            <Icon name={genre.emoji} size={22} />
          </span>
        )}
      </header>

      <div className="chip-row genre-chips">
        <button className={`chip ${!genre ? "active" : ""}`} onClick={() => navigate({ name: "genre", id: "todos" }, { replace: true })}>
          Todos
        </button>
        {GENRES.map((g) => (
          <button key={g.id} className={`chip ${genre?.id === g.id ? "active" : ""}`} onClick={() => navigate({ name: "genre", id: g.id }, { replace: true })}>
            <Icon name={g.emoji} /> {g.label}
          </button>
        ))}
      </div>

      <div className="kind-switch" role="tablist" aria-label="Tipo de historia">
        <button role="tab" aria-selected={kind === "book"} className={kind === "book" ? "on" : ""} onClick={() => setKind("book")}>
          <BookOpen size={17} /> Books
        </button>
        <button role="tab" aria-selected={kind === "bookgame"} className={kind === "bookgame" ? "on" : ""} onClick={() => setKind("bookgame")}>
          <Gamepad2 size={17} /> Bookgame
        </button>
      </div>

      {list.length ? (
        <ol className="top-list">
          {list.map((s, i) => (
            <li key={s.id}>
              <button className="top-row" onClick={() => navigate({ name: "story", id: s.id })}>
                <span className={`top-rank r${i < 3 ? i + 1 : 0}`}>{i === 0 ? <Crown size={16} /> : null}{i + 1}</span>
                <StoryCover story={s} size="s" />
                <span className="top-text">
                  <b className="ellipsis">{s.title}</b>
                  <span className="faint small ellipsis">{authorOf(s.authorId, state)?.name}</span>
                  <span className="faint small">
                    <Eye size={12} /> {compact(s.reads)} · <Heart size={12} /> {compact(s.likes)}
                    {!genre && s.genres[0] ? ` · ${genreLabel(s.genres[0])}` : ""}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="faint" style={{ marginTop: 24 }}>
          Todavía no hay {kind === "book" ? "libros" : "bookgames"} en {genre ? `«${genre.label}»` : "Lectia"}. ¡Sé quien abra el género!
        </p>
      )}
    </div>
  );
}
