// Taller del escritor: cabecera fija y pestañas según el tipo de historia.
import { ArrowLeft, Pencil } from "lucide-react";
import { useState } from "react";
import { goBack, navigate, type WorkshopTab } from "../../../lib/router";
import { deleteStory, updateStory, usePlatform } from "../../../platform/store";
import { confirmWithPassword } from "../PasswordGuard";
import { StoryCover } from "../parts";
import { StoryForm } from "../WriteScreens";
import { CharactersTab } from "./CharactersTab";
import { GameChaptersTab } from "./GameChaptersTab";
import { MapTab } from "./MapTab";
import { NovelChaptersTab } from "./NovelChaptersTab";
import { PlotTab } from "./PlotTab";
import { RulesTab } from "./RulesTab";
import { TimelineTab } from "./TimelineTab";
import { WorldTab } from "./WorldTab";

const LABELS: Record<WorkshopTab, string> = {
  capitulos: "Capítulos",
  reglas: "Reglas",
  personajes: "Personajes",
  mundo: "Mundo",
  mapa: "Mapa",
  cronologia: "Cronología",
  trama: "Trama",
};

export const NOVEL_TABS: WorkshopTab[] = ["capitulos", "trama", "personajes", "mundo", "mapa", "cronologia"];
export const GAME_TABS: WorkshopTab[] = ["capitulos", "reglas", "personajes", "mundo", "mapa", "cronologia", "trama"];

export function WorkshopScreen({ id, tab }: { id: string; tab?: WorkshopTab }) {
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
  const tabs = story.kind === "bookgame" ? GAME_TABS : NOVEL_TABS;
  const active: WorkshopTab = tab && tabs.includes(tab) ? tab : "capitulos";

  return (
    <div className="screen write-story workshop">
      <header className="ws-bar">
        <button className="icon-btn" aria-label="Volver" onClick={() => goBack({ name: "write" })}>
          <ArrowLeft size={22} />
        </button>
        <StoryCover story={story} size="s" />
        <span className="grow ws-bar-text">
          <b className="ellipsis">{story.title}</b>
          <span className={`tag ${story.draft ? "" : "ok"}`}>{story.draft ? "Borrador" : "Publicada"}</span>
        </span>
        <button className="btn btn-sm btn-ghost" onClick={() => setEditing(true)}>
          <Pencil size={15} /> Datos
        </button>
      </header>

      <nav className="lib-tabs ws-tabs" aria-label="Secciones del taller">
        {tabs.map((t) => (
          <button key={t} className={active === t ? "on" : ""} aria-current={active === t ? "page" : undefined} onClick={() => navigate({ name: "writeStory", id, tab: t }, { replace: true })}>
            {LABELS[t]}
          </button>
        ))}
      </nav>

      <div className="ws-body">
        {active === "capitulos" && (story.kind === "bookgame" ? <GameChaptersTab storyId={id} /> : <NovelChaptersTab storyId={id} />)}
        {active === "reglas" && <RulesTab storyId={id} />}
        {active === "personajes" && <CharactersTab storyId={id} />}
        {active === "mundo" && <WorldTab storyId={id} />}
        {active === "mapa" && <MapTab storyId={id} />}
        {active === "cronologia" && <TimelineTab storyId={id} />}
        {active === "trama" && <PlotTab storyId={id} />}
      </div>

      <StoryForm
        key={String(editing)}
        open={editing}
        initial={story}
        onClose={() => setEditing(false)}
        onSave={(d) => {
          updateStory(id, d);
          setEditing(false);
        }}
        onDelete={
          story.kind === "bookgame"
            ? async () => {
                setEditing(false);
                const chapters = story.game?.chapters.length ?? 0;
                const ok = await confirmWithPassword({
                  title: "Eliminar todo el bookgame",
                  warning: `«${story.title}» se borrará por completo y no se puede deshacer.`,
                  points: [
                    chapters === 1 ? "Se borra su capítulo con todas sus secciones." : `Se borran sus ${chapters} capítulos con todas sus secciones.`,
                    "Se borran sus reglas: estadísticas, habilidades y objetos.",
                    "Se borran tus personajes, mapa, mundo y notas de esta historia.",
                    "Desaparece de Lectia y las partidas de tus lectores se pierden.",
                  ],
                  confirm: "Eliminar bookgame",
                });
                if (ok) {
                  deleteStory(id);
                  setEditing(false);
                  navigate({ name: "write" }, { replace: true });
                }
              }
            : undefined
        }
      />
    </div>
  );
}
