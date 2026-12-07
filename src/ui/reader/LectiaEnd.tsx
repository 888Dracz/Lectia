// Final de una historia de Lectia: me gusta, siguiente capítulo y libros
// parecidos para seguir leyendo dentro de la comunidad.
import { Heart, Flag } from "lucide-react";
import { openStoryInReader } from "../../books/lectia";
import { navigate } from "../../lib/router";
import { genreLabel } from "../../platform/seed";
import { similarStories, storyById, toggleLikeStory, topStories, usePlatform } from "../../platform/store";
import { StoryRow } from "../platform/parts";

export function LectiaEnd({ storyId, bookId, onClose }: { storyId: string; bookId: string; onClose: () => void }) {
  const state = usePlatform();
  const story = storyById(storyId, state);
  if (!story) return null;
  const liked = state.likedStories.includes(story.id);
  const done = state.progress[story.id];
  const lastRead = story.chapters.findIndex((c) => !done?.read.includes(c.id));
  const pool = similarStories(story, state, 6);
  const reco = pool.length ? pool : topStories(story.genres[0] ?? null, story.kind, state).filter((x) => x.id !== story.id).slice(0, 6);
  const main = story.genres[0];

  return (
    <div className="end-sheet-lectia">
      <div className="end-emoji"><Flag size={40} /></div>
      <h2 className="display">{story.status === "complete" ? "¡Llegaste al final!" : "Estás al día"}</h2>
      <p className="muted">
        {story.status === "complete" ? <>Terminaste <b>{story.title}</b>.</> : <>Leíste todo lo publicado de <b>{story.title}</b>. Vuelve pronto: habrá más capítulos.</>}
      </p>
      <div className="row" style={{ gap: 8 }}>
        <button className={`btn grow ${liked ? "btn-primary" : "btn-outline"}`} onClick={() => toggleLikeStory(story.id)}>
          <Heart size={17} fill={liked ? "currentColor" : "none"} /> {liked ? "Te gustó" : "Me gusta"}
        </button>
        <button
          className="btn btn-outline grow"
          onClick={() => {
            onClose();
            navigate({ name: "story", id: story.id });
          }}
        >
          Comentar
        </button>
      </div>
      {lastRead >= 0 && done && (
        <button
          className="btn btn-ghost btn-block"
          onClick={() => {
            onClose();
            void openStoryInReader(story, lastRead);
          }}
        >
          Te falta el capítulo {lastRead + 1}: seguir ahí
        </button>
      )}
      {reco.length > 0 && (
        <div className="end-reco">
          <div className="section-title">Para seguir leyendo</div>
          {reco.map((x) => (
            <StoryRow key={x.id} story={x} />
          ))}
          {main && (
            <button
              className="btn btn-outline btn-block"
              onClick={() => navigate({ name: "genre", id: main })}
            >
              Ver el top de {genreLabel(main)}
            </button>
          )}
        </div>
      )}
      <span hidden>{bookId}</span>
    </div>
  );
}
