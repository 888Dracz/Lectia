// Inicio: buscador, anuncios, selector Books / Bookgame y recomendaciones según
// los géneros y el tipo de historia que la persona suele elegir.
import { BookOpen, Gamepad2, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { navigate } from "../../lib/router";
import { ANNOUNCEMENTS, AUTHORS, GENRES, genreLabel } from "../../platform/seed";
import { allStories, recommend, searchCatalog, setHomeKind, storiesMap, topGenres, usePlatform } from "../../platform/store";
import type { Story, StoryKind } from "../../platform/types";
import { Carousel, DracmaAmount, StoryCard, StoryRow, UserAvatar } from "./parts";
import { Icon } from "../icons";

export function HomeScreen({ q }: { q?: string }) {
  const state = usePlatform();
  const kind = state.homeKind;
  const searching = q !== undefined;

  return (
    <div className="screen home">
      <header className="home-top">
        <div className="home-brand">
          <img src={`${import.meta.env.BASE_URL}icon-512-v2.png`} alt="Lectia" />
        </div>
        <button className="home-wallet" onClick={() => navigate({ name: state.account ? "wallet" : "me" })} aria-label="Mis Dracmas">
          <DracmaAmount value={state.balance} />
        </button>
        <button className="home-me" onClick={() => navigate({ name: "me" })} aria-label="Perfil">
          {state.account ? <UserAvatar avatar={state.account.avatar} color={state.account.color} size={34} /> : <span className="home-me-empty"><Icon name="user-round" size={18} /></span>}
        </button>
      </header>

      <SearchBar q={q} />

      {searching ? (
        <SearchResults q={q ?? ""} />
      ) : (
        <>
          <Announcements />
          <KindSwitch kind={kind} />
          <Feed kind={kind} />
        </>
      )}
    </div>
  );
}

function SearchBar({ q }: { q?: string }) {
  const [value, setValue] = useState(q ?? "");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (q !== undefined && !value) ref.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const update = (v: string) => {
    setValue(v);
    navigate({ name: "home", q: v }, { replace: q !== undefined });
  };
  return (
    <div className="home-search">
      <Search size={18} />
      <input
        ref={ref}
        value={value}
        placeholder="Buscar historias, autores o etiquetas"
        onChange={(e) => update(e.target.value)}
        onFocus={() => q === undefined && navigate({ name: "home", q: value })}
        enterKeyHint="search"
      />
      {q !== undefined && (
        <button
          aria-label="Cerrar búsqueda"
          onClick={() => {
            setValue("");
            navigate({ name: "home" }, { replace: true });
          }}
        >
          <X size={18} />
        </button>
      )}
    </div>
  );
}

function SearchResults({ q }: { q: string }) {
  const state = usePlatform();
  const res = useMemo(() => searchCatalog(q, state), [q, state]);
  if (!q.trim()) {
    return (
      <div className="search-suggest">
        <div className="section-title">Explorar géneros</div>
        <div className="genre-grid">
          {GENRES.map((g) => (
            <button key={g.id} className="genre-tile" onClick={() => navigate({ name: "genre", id: g.id })}>
              <span><Icon name={g.emoji} /></span>
              {g.label}
            </button>
          ))}
        </div>
        <div className="section-title" style={{ marginTop: 22 }}>
          Autores populares
        </div>
        <div className="author-strip">
          {AUTHORS.map((a) => (
            <button key={a.id} className="author-chip" onClick={() => navigate({ name: "author", id: a.id })}>
              <UserAvatar avatar={a.avatar} color={a.color} size={52} />
              <span>{a.name.split(" ")[0]}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="search-results">
      {res.genres.length > 0 && (
        <>
          <div className="section-title">Géneros</div>
          <div className="search-genres">
            {res.genres.map((g) => (
              <button key={g.id} className="search-genre" onClick={() => navigate({ name: "genre", id: g.id })}>
                <Icon name={g.emoji} /> {g.label} · ver todos los libros
              </button>
            ))}
          </div>
        </>
      )}
      {res.authors.length > 0 && (
        <>
          <div className="section-title" style={{ marginTop: 10 }}>Autores</div>
          <div className="author-strip">
            {res.authors.map((a) => (
              <button key={a.id} className="author-chip" onClick={() => navigate({ name: "author", id: a.id })}>
                <UserAvatar avatar={a.avatar} color={a.color} size={52} />
                <span>{a.name}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <div className="section-title" style={{ marginTop: 16 }}>
        Historias ({res.stories.length})
      </div>
      {res.stories.length ? (
        <div className="story-list">
          {res.stories.map((s) => (
            <StoryRow key={s.id} story={s} />
          ))}
        </div>
      ) : (
        <p className="faint">No encontramos nada con «{q}». Prueba con un género o el nombre de un autor.</p>
      )}
    </div>
  );
}

function Announcements() {
  const [i, setI] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = setInterval(() => {
      const el = trackRef.current;
      if (!el) return;
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % ANNOUNCEMENTS.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    }, 6000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="ads">
      <div className="ads-track" ref={trackRef} onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {ANNOUNCEMENTS.map((a) => (
          <button
            key={a.id}
            className="ad"
            style={{ background: `linear-gradient(135deg, ${a.from}, ${a.to})` }}
            onClick={() => navigate(a.storyId ? { name: "story", id: a.storyId } : { name: "write" })}
          >
            <span className="ad-text">
              <span className="ad-eyebrow">{a.eyebrow}</span>
              <span className="ad-title">{a.title}</span>
              <span className="ad-sub">{a.text}</span>
              <span className="ad-cta">{a.cta}</span>
            </span>
            <span className="ad-emoji"><Icon name={a.emoji} /></span>
          </button>
        ))}
      </div>
      <div className="ads-dots">
        {ANNOUNCEMENTS.map((a, k) => (
          <span key={a.id} className={k === i ? "on" : ""} />
        ))}
      </div>
    </div>
  );
}

function KindSwitch({ kind }: { kind: StoryKind }) {
  return (
    <div className="kind-switch" role="tablist" aria-label="Tipo de historia">
      <button role="tab" aria-selected={kind === "book"} className={kind === "book" ? "on" : ""} onClick={() => setHomeKind("book")}>
        <BookOpen size={17} /> Books
      </button>
      <button role="tab" aria-selected={kind === "bookgame"} className={kind === "bookgame" ? "on" : ""} onClick={() => setHomeKind("bookgame")}>
        <Gamepad2 size={17} /> Bookgame
      </button>
    </div>
  );
}

function Feed({ kind }: { kind: StoryKind }) {
  const state = usePlatform();
  const map = storiesMap(state);
  const stories = allStories(state).filter((s) => s.kind === kind);
  const forYou = recommend(kind, state, 10);
  const tops = topGenres(state, 3);
  const continuing = Object.values(state.progress)
    .filter((p) => map[p.storyId]?.kind === kind && !p.finishedAt)
    .sort((a, b) => b.lastAt - a.lastAt)
    .map((p) => map[p.storyId])
    .filter(Boolean) as Story[];
  const followed = stories.filter((s) => state.following.includes(s.authorId));
  const popular = [...stories].sort((a, b) => b.reads - a.reads);
  const fresh = [...stories].sort((a, b) => b.updatedAt - a.updatedAt);
  const complete = stories.filter((s) => s.status === "complete");
  const byGenre = GENRES.map((g) => ({ g, list: stories.filter((s) => s.genres.includes(g.id)) })).filter((x) => x.list.length >= 2);

  if (!stories.length) {
    return <p className="faint" style={{ marginTop: 20 }}>Todavía no hay historias de este tipo.</p>;
  }

  return (
    <div className="feed">
      {continuing.length > 0 && (
        <Carousel title="Seguir leyendo">
          {continuing.map((s) => (
            <StoryCard key={s.id} story={s} showProgress />
          ))}
        </Carousel>
      )}
      <Carousel eyebrow={tops.length ? `Porque te gusta ${tops.map(genreLabel).join(", ").toLowerCase()}` : "Elegidas para ti"} title="Las mejores selecciones para ti">
        {(forYou.length ? forYou : popular).map((s) => (
          <StoryCard key={s.id} story={s} />
        ))}
      </Carousel>
      {followed.length > 0 && (
        <Carousel eyebrow="De autores que sigues" title="Novedades de tus autores">
          {followed.map((s) => (
            <StoryCard key={s.id} story={s} />
          ))}
        </Carousel>
      )}
      <Carousel eyebrow="Explora por categoría" title="Tops por género" onMore={() => navigate({ name: "genre", id: "todos" })}>
        {GENRES.map((g) => (
          <button key={g.id} className="genre-tile top-tile" onClick={() => navigate({ name: "genre", id: g.id })}>
            <span><Icon name={g.emoji} /></span>
            {g.label}
            <small>{stories.filter((s) => s.genres.includes(g.id)).length} libros</small>
          </button>
        ))}
      </Carousel>
      <Carousel eyebrow="Revisa los favoritos de los fans" title={kind === "book" ? "Lo más leído en Lectia" : "Los bookgames más jugados"} onMore={() => navigate({ name: "genre", id: "todos" })}>
        {popular.map((s) => (
          <StoryCard key={s.id} story={s} />
        ))}
      </Carousel>
      <Carousel title="Prueba algo nuevo">
        {fresh.map((s) => (
          <StoryCard key={s.id} story={s} />
        ))}
      </Carousel>
      {byGenre.map(({ g, list }) => (
        <Carousel key={g.id} eyebrow={g.label} title={GENRE_TITLES[g.id] ?? g.label}>
          {list.map((s) => (
            <StoryCard key={s.id} story={s} />
          ))}
        </Carousel>
      ))}
      {complete.length > 0 && (
        <Carousel eyebrow="Para leer de corrido" title="Historias completas">
          {complete.map((s) => (
            <StoryCard key={s.id} story={s} />
          ))}
        </Carousel>
      )}
    </div>
  );
}

const GENRE_TITLES: Record<string, string> = {
  romance: "Corazones en juego",
  fantasia: "Lore épico y de otro mundo",
  misterio: "Pistas, crímenes y secretos",
  cienciaficcion: "Futuros posibles",
  terror: "No leas esto de noche",
  aventura: "Mapas y peligros",
  drama: "Para llorar un poquito",
  humor: "Risas aseguradas",
};
