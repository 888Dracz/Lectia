// Jugar un bookgame con el motor (gamebook.ts). Versión básica: texto, tarjetas
// de efectos, opciones con candado, finales y salida al capítulo siguiente.
// Se rediseñará por completo más adelante (ficha, inventario, dados).
import { ArrowLeft, Lock, RotateCcw, Trophy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { goBack, navigate } from "../../lib/router";
import { choiceStates, currentNode, designOf, endingKeys, interpolate, needsAllocation, nextChapter, statValue, type Roll } from "../../platform/gamebook";
import { continueChapter, playAllocate, playBegin, playChoice, startGame, storyById, usePlatform } from "../../platform/store";

const ENDING_LABEL = { bueno: "Final feliz", malo: "Mal final", neutral: "Un final" } as const;
const ENDING_CLASS = { bueno: "good", malo: "bad", neutral: "neutral" } as const;

export function BookgamePlayer({ id }: { id: string }) {
  const state = usePlatform();
  const story = storyById(id, state);
  const p = state.progress[id];
  const play = p?.game;
  const since = useRef(Date.now());
  const [roll, setRoll] = useState<Roll | null>(null);

  useEffect(() => {
    if (story && !p?.game) startGame(story);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const key = play ? `${play.chapterId}/${play.nodeId}` : "";
  useEffect(() => {
    since.current = Date.now();
    window.scrollTo(0, 0);
  }, [key]);

  const d = story ? designOf(story) : null;
  const node = d && play ? currentNode(d, play) : undefined;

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
  if (!play || !node) {
    return (
      <div className="screen">
        <div className="empty">
          <h2>Este bookgame aún no tiene capítulos publicados</h2>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => goBack({ name: "story", id })}>
              Volver
            </button>
          </div>
        </div>
      </div>
    );
  }

  const total = endingKeys(d).length;
  const found = (p?.endings ?? []).filter((e) => endingKeys(d).includes(e)).length;
  const step = p?.path?.length ?? 1;
  const chapter = d.chapters.find((c) => c.id === play.chapterId);

  const header = (
    <header className="cr-bar">
      <button className="icon-btn" aria-label="Volver" onClick={() => goBack({ name: "story", id })}>
        <ArrowLeft size={22} />
      </button>
      <div className="cr-bar-title">
        <span className="ellipsis">{story.title}</span>
        <span className="faint small">
          {d.chapters.length > 1 ? `${chapter?.title ?? ""} · ` : ""}Paso {step} · {found}/{total} finales
        </span>
      </div>
      <button className="icon-btn" aria-label="Volver a empezar" onClick={() => startGame(story)}>
        <RotateCcw size={19} />
      </button>
    </header>
  );

  if (needsAllocation(d, play)) {
    return (
      <div className="bookgame">
        {header}
        <article className="bg-node">
          <h1>Crea a tu personaje</h1>
          <p>Reparte {play.pointsLeft} puntos entre tus atributos.</p>
          <div className="bg-choices">
            {d.stats
              .filter((s) => s.assignable && !s.derived.trim())
              .map((s) => (
                <div key={s.id} className="bg-choice" style={{ justifyContent: "space-between" }}>
                  <span>
                    {s.icon} {s.name}: <b>{statValue(d, play, s.id)}</b>
                  </span>
                  <span className="row" style={{ gap: 6 }}>
                    <button className="btn btn-sm" disabled={!(play.spent[s.id] > 0)} onClick={() => playAllocate(story, s.id, -1)}>
                      −
                    </button>
                    <button className="btn btn-sm" disabled={play.pointsLeft <= 0} onClick={() => playAllocate(story, s.id, 1)}>
                      +
                    </button>
                  </span>
                </div>
              ))}
          </div>
          <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} onClick={() => playBegin(story)}>
            Comenzar
          </button>
        </article>
      </div>
    );
  }

  const states = choiceStates(d, play).filter((c) => c.visible);
  const words = node.body.split(/\s+/).length;
  const next = node.type === "salida" ? nextChapter(d, play) : null;

  return (
    <div className="bookgame">
      {header}
      <article className="bg-node" key={key}>
        {node.title && <h1>{interpolate(node.title, d, play)}</h1>}
        {interpolate(node.body, d, play)
          .split(/\n\s*\n/)
          .map((t, i) => (
            <p key={i}>{t}</p>
          ))}
        {play.log.length > 0 && (
          <div className="bg-cards">
            {play.log.map((c, i) => (
              <div key={i} className={`bg-card ${c.tone}`}>
                {c.icon ? `${c.icon} ` : ""}
                {c.text}
              </div>
            ))}
          </div>
        )}
        {roll && (
          <p className="faint small">
            Tirada{roll.label ? ` (${roll.label})` : ""}: {roll.total}
            {roll.target !== null ? ` ${roll.op} ${roll.target}` : ""} — {roll.success ? "¡Éxito!" : "Fallo"}
          </p>
        )}
        {node.type === "final" ? (
          <div className={`bg-ending ${ENDING_CLASS[node.ending ?? "neutral"]}`}>
            <Trophy size={28} />
            <b>{ENDING_LABEL[node.ending ?? "neutral"]}</b>
            <span>
              Descubriste {found} de {total} finales
            </span>
            <button className="btn btn-primary" onClick={() => startGame(story)}>
              <RotateCcw size={16} /> Jugar otra vez
            </button>
            <button className="btn btn-ghost" onClick={() => navigate({ name: "story", id }, { replace: true })}>
              Comentar y valorar
            </button>
          </div>
        ) : node.type === "salida" ? (
          <div className="bg-ending neutral">
            {next ? (
              <button className="btn btn-primary" onClick={() => continueChapter(story)}>
                Continuar al capítulo siguiente
              </button>
            ) : (
              <b>Continuará…</b>
            )}
          </div>
        ) : (
          <div className="bg-choices">
            <div className="eyebrow">¿Qué haces?</div>
            {states.map((c, i) => (
              <button
                key={c.choice.id}
                className="bg-choice"
                disabled={!c.available}
                onClick={() => setRoll(playChoice(story, c.choice.id, Date.now() - since.current, words))}
              >
                <span className="bg-choice-key">{c.available ? String.fromCharCode(65 + i) : <Lock size={13} />}</span>
                {c.choice.label}
              </button>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
