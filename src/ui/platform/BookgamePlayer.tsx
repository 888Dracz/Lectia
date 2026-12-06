// Jugar un bookgame: cada fragmento termina con decisiones que llevan a otros.
import { ArrowLeft, RotateCcw, Trophy } from "lucide-react";
import { useEffect, useRef } from "react";
import { goBack, navigate } from "../../lib/router";
import { chooseNode, startBookgame, storyById, usePlatform } from "../../platform/store";

const ENDING_LABEL = { good: "Final feliz", bad: "Mal final", neutral: "Un final" } as const;

export function BookgamePlayer({ id }: { id: string }) {
  const state = usePlatform();
  const story = storyById(id, state);
  const p = state.progress[id];
  const since = useRef(Date.now());
  const nodeId = p?.path?.[p.path.length - 1] ?? story?.nodes?.[0]?.id;
  const node = story?.nodes?.find((n) => n.id === nodeId);

  useEffect(() => {
    if (story && !p?.path?.length) startBookgame(story);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    since.current = Date.now();
    window.scrollTo(0, 0);
  }, [nodeId]);

  if (!story || !node) {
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

  const endings = story.nodes!.filter((n) => n.ending);
  const found = p?.endings ?? [];
  const step = p?.path?.length ?? 1;

  return (
    <div className="bookgame">
      <header className="cr-bar">
        <button className="icon-btn" aria-label="Volver" onClick={() => goBack({ name: "story", id })}>
          <ArrowLeft size={22} />
        </button>
        <div className="cr-bar-title">
          <span className="ellipsis">{story.title}</span>
          <span className="faint small">
            Paso {step} · {found.length}/{endings.length} finales
          </span>
        </div>
        <button className="icon-btn" aria-label="Volver a empezar" onClick={() => startBookgame(story)}>
          <RotateCcw size={19} />
        </button>
      </header>
      <article className="bg-node" key={node.id}>
        {node.title && <h1>{node.title}</h1>}
        {node.body.split(/\n\s*\n/).map((t, i) => (
          <p key={i}>{t}</p>
        ))}
        {node.ending ? (
          <div className={`bg-ending ${node.ending}`}>
            <Trophy size={28} />
            <b>{ENDING_LABEL[node.ending]}</b>
            <span>
              Descubriste {found.length} de {endings.length} finales
            </span>
            <button className="btn btn-primary" onClick={() => startBookgame(story)}>
              <RotateCcw size={16} /> Jugar otra vez
            </button>
            <button className="btn btn-ghost" onClick={() => navigate({ name: "story", id }, { replace: true })}>
              Comentar y valorar
            </button>
          </div>
        ) : (
          <div className="bg-choices">
            <div className="eyebrow">¿Qué haces?</div>
            {node.choices.map((c, i) => (
              <button
                key={c.to + i}
                className="bg-choice"
                onClick={() => chooseNode(story, c.to, Date.now() - since.current, node.body.split(/\s+/).length)}
              >
                <span className="bg-choice-key">{String.fromCharCode(65 + i)}</span>
                {c.label}
              </button>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
