// Jugar un bookgame publicado: guarda el progreso y delega la vista en GameView.
import { useEffect } from "react";
import { goBack, navigate } from "../../lib/router";
import { currentNode, designOf, endingKeys, useItem } from "../../platform/gamebook";
import { continueChapter, persistPlay, playAllocate, playBegin, playChoice, startGame, storyById, usePlatform } from "../../platform/store";
import { GameView } from "./GameView";
import { Icon } from "../icons";

export function BookgamePlayer({ id }: { id: string }) {
  const state = usePlatform();
  const story = storyById(id, state);
  const p = state.progress[id];
  const play = p?.game;

  useEffect(() => {
    if (story && !p?.game) startGame(story);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const d = story ? designOf(story) : null;

  if (!story || !d) {
    return (
      <div className="screen">
        <div className="empty">
          <h2>Bookgame no encontrado</h2>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => navigate({ name: "home" }, { replace: true })}>
              Ir al inicio
            </button>
          </div>
        </div>
      </div>
    );
  }
  // Si el diseño cambió y la sección guardada ya no existe, se reinicia.
  if (!play || (play.allocated && !currentNode(d, play))) {
    if (play) setTimeout(() => startGame(story), 0);
    return (
      <div className="screen">
        <div className="empty">
          <h2>{d.chapters.some((c) => c.published) ? "Preparando la aventura…" : "Este bookgame aún no tiene capítulos publicados"}</h2>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => goBack({ name: "story", id })}>
              Volver
            </button>
          </div>
        </div>
      </div>
    );
  }

  // El autor despublicó el capítulo en el que iba el lector: se conserva su avance.
  const chapter = d.chapters.find((c) => c.id === play.chapterId);
  if (chapter && !chapter.published) {
    return (
      <div className="screen">
        <div className="empty">
          <div className="empty-art"><Icon name="hourglass" size={44} /></div>
          <h2>Continuará…</h2>
          <p>El autor retiró «{chapter.title}» por ahora. Tu avance está guardado y podrás seguir cuando vuelva a publicarlo.</p>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => goBack({ name: "story", id })}>
              Volver
            </button>
            <button className="btn btn-ghost" onClick={() => startGame(story)}>
              Empezar de nuevo
            </button>
          </div>
        </div>
      </div>
    );
  }

  const keys = endingKeys(d);
  const found = (p?.endings ?? []).filter((e) => keys.includes(e)).length;

  return (
    <GameView
      design={d}
      play={play}
      title={story.title}
      endings={{ found, total: keys.length }}
      onBack={() => goBack({ name: "story", id })}
      onRestart={() => startGame(story)}
      onChoose={(choiceId, ms, words) => playChoice(story, choiceId, ms, words)}
      onUse={(itemId) => {
        const r = useItem(d, play, itemId);
        // Conserva las tarjetas de la sección que se está leyendo.
        persistPlay(story.id, { ...r.state, log: play.log });
        return r.cards;
      }}
      onAllocate={(statId, delta) => playAllocate(story, statId, delta)}
      onBegin={() => playBegin(story)}
      onContinue={() => continueChapter(story)}
      onComment={() => navigate({ name: "story", id }, { replace: true })}
    />
  );
}
