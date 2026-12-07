// Biblioteca: historias de Lectia con su progreso, historial, archivos propios
// (solo en este teléfono) y cuadernos.
import { History, MoreVertical, Trash2 } from "lucide-react";
import { useState } from "react";
import { navigate, type Route, type ShelfTab } from "../../lib/router";
import { formatRelative } from "../../lib/util";
import { clearHistory, removeFromLibrary, storiesMap, storyFraction, usePlatform } from "../../platform/store";
import { confirmDialog } from "../components/Dialog";
import { ProgressLine, StoryRow } from "./parts";
import { Icon } from "../icons";

const TABS: { key: string; label: string; route: Route }[] = [
  { key: "lectia", label: "Lectia", route: { name: "shelf", tab: "lectia" } },
  { key: "files", label: "Mis archivos", route: { name: "library" } },
  { key: "history", label: "Historial", route: { name: "shelf", tab: "history" } },
  { key: "notebooks", label: "Cuadernos", route: { name: "notebooks" } },
];

/** Pestañas superiores de la Biblioteca (se usan en todas sus pantallas). */
export function LibraryTabs({ active }: { active: "lectia" | "files" | "history" | "notebooks" }) {
  return (
    <nav className="lib-tabs" aria-label="Biblioteca">
      {TABS.map((t) => (
        <button key={t.key} className={t.key === active ? "on" : ""} aria-current={t.key === active ? "page" : undefined} onClick={() => navigate(t.route, { replace: true })}>
          {t.label}
        </button>
      ))}
    </nav>
  );
}

export function ShelfScreen({ tab }: { tab: ShelfTab }) {
  return (
    <div className="screen shelf">
      <header className="screen-header">
        <h1 className="screen-title">Biblioteca</h1>
      </header>
      <LibraryTabs active={tab} />
      {tab === "lectia" ? <LectiaShelf /> : <HistoryList />}
    </div>
  );
}

function LectiaShelf() {
  const state = usePlatform();
  const map = storiesMap(state);
  const [menu, setMenu] = useState<string | null>(null);
  const items = state.library.map((id) => map[id]).filter(Boolean);
  const reading = items.filter((s) => storyFraction(s, state.progress[s.id]) < 1);
  const done = items.filter((s) => storyFraction(s, state.progress[s.id]) >= 1);
  const removedWithProgress = Object.values(state.progress).filter((p) => !state.library.includes(p.storyId) && map[p.storyId]);

  if (!items.length && !removedWithProgress.length) {
    return (
      <div className="empty">
        <div className="empty-art"><Icon name="library" size={44} /></div>
        <h2>Tu biblioteca de Lectia está vacía</h2>
        <p>Las historias que leas o guardes desde el inicio aparecerán aquí con tu progreso.</p>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => navigate({ name: "home" })}>
            Descubrir historias
          </button>
        </div>
      </div>
    );
  }

  const row = (id: string) => {
    const s = map[id];
    const f = storyFraction(s, state.progress[id]);
    return (
      <StoryRow
        key={id}
        story={s}
        sub={
          <span className="shelf-sub">
            <ProgressLine value={f} />
            <span className="faint small">
              {Math.round(f * 100)} %{state.progress[id] ? ` · ${formatRelative(state.progress[id].lastAt)}` : " · sin empezar"}
            </span>
          </span>
        }
        right={
          <div className="row-menu">
            <button className="icon-btn" aria-label="Opciones" onClick={() => setMenu(menu === id ? null : id)}>
              <MoreVertical size={18} />
            </button>
            {menu === id && (
              <div className="row-menu-pop">
                <button
                  onClick={() => {
                    removeFromLibrary(id);
                    setMenu(null);
                  }}
                >
                  <Trash2 size={15} /> Quitar (se guarda el progreso)
                </button>
              </div>
            )}
          </div>
        }
      />
    );
  };

  return (
    <div className="shelf-lists">
      {reading.length > 0 && (
        <>
          <div className="section-title">Leyendo ({reading.length})</div>
          <div className="story-list">{reading.map((s) => row(s.id))}</div>
        </>
      )}
      {done.length > 0 && (
        <>
          <div className="section-title" style={{ marginTop: 20 }}>
            Terminadas ({done.length})
          </div>
          <div className="story-list">{done.map((s) => row(s.id))}</div>
        </>
      )}
      {removedWithProgress.length > 0 && (
        <>
          <div className="section-title" style={{ marginTop: 20 }}>
            Quitadas · progreso guardado
          </div>
          <div className="story-list dim">
            {removedWithProgress.map((p) => (
              <StoryRow key={p.storyId} story={map[p.storyId]} sub={<span className="faint small">{Math.round(storyFraction(map[p.storyId], p) * 100)} % · toca para retomar</span>} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function HistoryList() {
  const state = usePlatform();
  const map = storiesMap(state);
  const items = state.history.filter((h) => map[h.storyId]);
  if (!items.length) {
    return (
      <div className="empty">
        <div className="empty-art">
          <History size={40} />
        </div>
        <h2>Sin historial todavía</h2>
        <p>Aquí verás cada capítulo y bookgame que abras.</p>
      </div>
    );
  }
  return (
    <>
      <div className="section-title">
        Recientes
        <button
          className="link-btn"
          onClick={async () => {
            if (await confirmDialog("¿Borrar el historial?", "Tu progreso de lectura no se borra.", "Borrar", true)) clearHistory();
          }}
        >
          Borrar
        </button>
      </div>
      <div className="history-list">
        {items.map((h) => {
          const s = map[h.storyId];
          const idx = s.chapters.findIndex((c) => c.id === h.chapterId);
          return (
            <button
              key={`${h.storyId}-${h.chapterId}-${h.at}`}
              className="history-item"
              onClick={() => navigate(s.kind === "bookgame" ? { name: "play", id: s.id } : idx >= 0 ? { name: "chapter", id: s.id, index: idx } : { name: "story", id: s.id })}
            >
              <span className="history-dot" style={{ background: `linear-gradient(160deg, ${s.cover.from}, ${s.cover.to})` }}>
                <Icon name={s.cover.emoji} />
              </span>
              <span className="grow">
                <span className="history-title ellipsis">{s.title}</span>
                <span className="faint small ellipsis">{idx >= 0 ? `Cap. ${idx + 1} · ${s.chapters[idx].title}` : s.kind === "bookgame" ? "Bookgame" : "Ficha"}</span>
              </span>
              <span className="faint small">{formatRelative(h.at)}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
