// Vista de juego de un bookgame, compartida por el jugador y el modo prueba del autor.
import { ArrowLeft, Dices, Lock, RotateCcw, ScrollText, Trophy } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  choiceStates, currentNode, interpolate, needsAllocation, nextChapter, statValue,
  type Card, type GameDesign, type PlayState, type Roll,
} from "../../platform/gamebook";
import { conditionText, statMax } from "../../platform/gameUi";
import { Sheet } from "../components/Sheet";
import { CharacterSheet, EffectCards, hasSheetContent } from "./GameSheet";
import { Icon } from "../icons";

const ENDING = {
  bueno: { label: "Final feliz", icon: "sunrise", cls: "good" },
  malo: { label: "Mal final", icon: "skull", cls: "bad" },
  neutral: { label: "Un final", icon: "moon", cls: "neutral" },
} as const;

const OPS: Record<string, string> = { "<": "<", "<=": "≤", ">": ">", ">=": "≥", "==": "=", "!=": "≠" };
/** En un fallo se muestra la comparación que sí se cumple (10 < 12), para que no se lea como un éxito. */
const NOT_OPS: Record<string, string> = { "<": "≥", "<=": ">", ">": "≤", ">=": "<", "==": "≠", "!=": "=" };

export interface GameViewProps {
  design: GameDesign;
  play: PlayState;
  title: string;
  endings: { found: number; total: number };
  onBack: () => void;
  onRestart: () => void;
  onChoose: (choiceId: string, ms: number, words: number) => Roll | null;
  onUse: (itemId: string) => Card[];
  onAllocate: (statId: string, delta: number) => void;
  onBegin: () => void;
  onContinue: () => void;
  onComment?: () => void;
  /** Permite continuar a capítulos sin publicar (modo prueba). */
  includeDrafts?: boolean;
  /** Botones extra en la cabecera (panel del autor…). */
  headerExtra?: ReactNode;
  banner?: ReactNode;
  /** Contenido extra bajo las opciones (p. ej. "Editar esta sección"). */
  footerExtra?: ReactNode;
}

export function GameView(p: GameViewProps) {
  const { design: d, play } = p;
  const [held, setHeld] = useState<{ state: PlayState; roll: Roll } | null>(null);
  const [sheet, setSheet] = useState(false);
  const since = useRef(Date.now());
  const shown = held ? held.state : play;
  const key = `${shown.chapterId}/${shown.nodeId}`;

  useEffect(() => {
    since.current = Date.now();
    window.scrollTo(0, 0);
  }, [key]);

  const node = currentNode(d, shown);
  const chapter = d.chapters.find((c) => c.id === shown.chapterId);
  const chIndex = d.chapters.findIndex((c) => c.id === shown.chapterId);
  const states = useMemo(() => (node ? choiceStates(d, shown).filter((c) => c.visible) : []), [d, shown, node]);
  const alloc = needsAllocation(d, play);
  const hud = d.stats.filter((s) => s.visible && !s.derived.trim() && !s.assignable && s.kind === "numero").slice(0, 3);

  const header = (
    <header className="cr-bar">
      <button className="icon-btn" aria-label="Volver" onClick={p.onBack}>
        <ArrowLeft size={22} />
      </button>
      <div className="cr-bar-title">
        <span className="ellipsis">{p.title}</span>
        <span className="faint small ellipsis">
          {d.chapters.length > 1 && chapter ? `${chapter.title} · ` : ""}
          {p.endings.found}/{p.endings.total} finales
        </span>
      </div>
      {p.headerExtra}
      {!alloc && hasSheetContent(d) && (
        <button className="btn btn-sm btn-outline gv-sheet-btn" onClick={() => setSheet(true)}>
          <ScrollText size={16} /> Ficha
        </button>
      )}
      <button className="icon-btn" aria-label="Volver a empezar" onClick={p.onRestart}>
        <RotateCcw size={19} />
      </button>
    </header>
  );

  const fichaSheet = (
    <Sheet open={sheet} onClose={() => setSheet(false)} title="Tu ficha" height="86dvh">
      <CharacterSheet design={d} play={play} onUse={p.onUse} />
    </Sheet>
  );

  if (alloc) {
    const assignables = d.stats.filter((s) => s.assignable && !s.derived.trim());
    const results = d.stats.filter((s) => s.visible && !s.assignable && (s.derived.trim() || s.initial.trim()) && s.kind === "numero").slice(0, 6);
    return (
      <div className="bookgame">
        {header}
        <article className="gv-node gv-alloc">
          <div className="eyebrow accent">Antes de empezar</div>
          <h1>Crea a tu personaje</h1>
          <p className="gv-lead">Reparte tus puntos entre los atributos. Cada uno cambiará cómo se resuelven las pruebas.</p>
          <div className="gv-points" aria-live="polite">
            <b>{play.pointsLeft}</b>
            <span>{play.pointsLeft === 1 ? "punto por repartir" : "puntos por repartir"}</span>
          </div>
          <div className="gv-alloc-list">
            {assignables.map((s) => {
              const value = statValue(d, play, s.id);
              const max = statMax(d, play, s.id);
              return (
                <div key={s.id} className="gv-alloc-row">
                  <span className="gv-stat-icon"><Icon name={s.icon} /></span>
                  <span className="grow">
                    <b>{s.name}</b>
                    {s.description && <span className="faint small">{s.description}</span>}
                  </span>
                  <span className="gv-stepper">
                    <button className="icon-btn" aria-label={`Quitar punto de ${s.name}`} disabled={!((play.spent[s.id] ?? 0) > 0)} onClick={() => p.onAllocate(s.id, -1)}>
                      −
                    </button>
                    <b>{Math.round(value * 100) / 100}</b>
                    <button className="icon-btn" aria-label={`Añadir punto a ${s.name}`} disabled={play.pointsLeft <= 0 || (max !== null && (play.vars[s.id] ?? 0) >= max)} onClick={() => p.onAllocate(s.id, 1)}>
                      +
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
          {results.length > 0 && (
            <div className="gv-result">
              <div className="eyebrow">Así queda</div>
              <div className="gv-result-row">
                {results.map((s) => (
                  <span key={s.id} className="gv-pill">
                    <Icon name={s.icon} /> {s.name} <b>{Math.round(statValue(d, play, s.id) * 100) / 100}</b>
                  </span>
                ))}
              </div>
            </div>
          )}
          <button className="btn btn-primary btn-block" style={{ marginTop: 22 }} onClick={p.onBegin}>
            {play.pointsLeft > 0 ? `Comenzar (te sobran ${play.pointsLeft})` : "Comenzar la aventura"}
          </button>
        </article>
        {p.banner}
      </div>
    );
  }

  if (!node) {
    return (
      <div className="bookgame">
        {header}
        <article className="gv-node">
          <h1>Esta sección ya no existe</h1>
          <button className="btn btn-primary" onClick={p.onRestart}>
            Volver a empezar
          </button>
        </article>
      </div>
    );
  }

  const next = node.type === "salida" ? nextChapter(d, shown, p.includeDrafts) : null;
  const nextTitle = next ? d.chapters.find((c) => c.id === next)?.title : null;
  const words = node.body.split(/\s+/).length;
  const end = ENDING[node.ending ?? "neutral"];
  const cards = held ? [] : play.log;
  const paragraphs = interpolate(node.body, d, shown).split(/\n\s*\n/).filter((t) => t.trim());

  return (
    <div className="bookgame">
      {header}
      {hud.length > 0 && (
        <button className="gv-hud" onClick={() => hasSheetContent(d) && setSheet(true)} aria-label="Abrir ficha">
          {hud.map((s) => {
            const v = Math.round(statValue(d, shown, s.id) * 100) / 100;
            const m = statMax(d, shown, s.id);
            return (
              <span key={s.id} className="gv-hud-item">
                <span><Icon name={s.icon} /></span>
                <b>{v}</b>
                {m !== null && <small>/{Math.round(m * 100) / 100}</small>}
                {m !== null && m > 0 && (
                  <span className="gv-hud-bar">
                    <i style={{ width: `${Math.min(100, Math.max(0, (v / m) * 100))}%` }} />
                  </span>
                )}
              </span>
            );
          })}
        </button>
      )}
      {p.banner}
      <article className="gv-node" key={key}>
        {chapter && chIndex >= 0 && d.chapters.length > 1 && (
          <div className="eyebrow">
            Capítulo {chIndex + 1}
            {chapter.title ? ` · ${chapter.title}` : ""}
          </div>
        )}
        {chapter?.intro.trim() && node.id === chapter.start && <p className="gv-intro">{chapter.intro}</p>}
        {node.title && <h1>{interpolate(node.title, d, shown)}</h1>}
        {node.image && node.image.startsWith("data:image/") && <img className="gv-image" src={node.image} alt="" />}
        {paragraphs.map((t, i) => (
          <p key={i} className="gv-body">
            {t}
          </p>
        ))}
        <EffectCards cards={cards} key={`c-${key}-${cards.length}`} />

        {node.type === "final" ? (
          <div className={`gv-ending ${end.cls}`}>
            <span className="gv-ending-icon"><Icon name={end.icon} /></span>
            <b>{end.label}</b>
            <span className="gv-ending-sub">
              <Trophy size={14} /> Has descubierto {p.endings.found} de {p.endings.total} finales
            </span>
            <button className="btn btn-primary" onClick={p.onRestart}>
              <RotateCcw size={16} /> Jugar otra vez
            </button>
            {p.onComment && (
              <button className="btn btn-ghost" onClick={p.onComment}>
                Comentar y valorar
              </button>
            )}
          </div>
        ) : node.type === "salida" ? (
          <div className="gv-ending neutral">
            {next ? (
              <>
                <span className="gv-ending-icon"><Icon name="book-open" size={28} /></span>
                <b>Fin del capítulo</b>
                <button className="btn btn-primary" onClick={p.onContinue}>
                  Continuar{nextTitle ? ` · ${nextTitle}` : " al capítulo siguiente"}
                </button>
              </>
            ) : (
              <>
                <span className="gv-ending-icon"><Icon name="hourglass" size={28} /></span>
                <b>Continuará…</b>
                <span className="gv-ending-sub">El siguiente capítulo aún no está publicado.</span>
              </>
            )}
          </div>
        ) : (
          <div className="gv-choices" role="group" aria-label="Opciones">
            <div className="eyebrow">¿Qué haces?</div>
            {states.map((c, i) => (
              <button
                key={c.choice.id}
                className={`gv-choice ${c.available ? "" : "locked"}`}
                disabled={!c.available || !!held}
                onClick={() => {
                  const before = play;
                  const roll = p.onChoose(c.choice.id, Date.now() - since.current, words);
                  if (roll) setHeld({ state: before, roll });
                }}
              >
                <span className="gv-choice-key">{c.available ? String.fromCharCode(65 + i) : <Lock size={14} />}</span>
                <span className="grow gv-choice-text">
                  {interpolate(c.choice.label, d, shown)}
                  {!c.available && c.choice.condition.trim() && <small>{conditionText(d, c.choice.condition)}</small>}
                  {c.choice.check && c.available && (
                    <small className="gv-check-tag">
                      <Dices size={12} /> {c.choice.check.label || "Tirada de dados"}
                    </small>
                  )}
                </span>
              </button>
            ))}
            {!states.length && <div className="faint small">No hay ninguna opción disponible ahora mismo.</div>}
          </div>
        )}
        {p.footerExtra}
      </article>
      {fichaSheet}
      {held && <DiceModal roll={held.roll} onClose={() => setHeld(null)} />}
    </div>
  );
}

// --- Dados ------------------------------------------------------------------------------

function DiceModal({ roll, onClose }: { roll: Roll; onClose: () => void }) {
  const [done, setDone] = useState(false);
  const dice = roll.dice.length ? roll.dice : [roll.total];
  const [faces, setFaces] = useState<number[]>(() => dice.map(() => 1));
  const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (reduce) {
      setFaces(dice);
      setDone(true);
      return;
    }
    const maxFace = Math.max(6, ...dice.map((x) => Math.abs(x)));
    const iv = setInterval(() => setFaces(dice.map(() => 1 + Math.floor(Math.random() * maxFace))), 75);
    const t = setTimeout(() => {
      clearInterval(iv);
      setFaces(dice);
      setDone(true);
    }, 1050);
    return () => {
      clearInterval(iv);
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div className="gv-dice-wrap" role="dialog" aria-modal="true" aria-label="Tirada de dados">
      <div className="gv-dice-back" />
      <div className="gv-dice">
        <div className="eyebrow">{roll.label || "Tirada de dados"}</div>
        <div className="gv-dice-row">
          {faces.map((f, i) => (
            <div key={i} className={`gv-die ${done ? "done" : "rolling"}`} style={{ animationDelay: `${i * 70}ms` }}>
              <span>{f}</span>
            </div>
          ))}
        </div>
        <div className="gv-dice-result" aria-live="polite">
          {done ? (
            <>
              <div className="gv-dice-eq">
                <b>{Math.round(roll.total * 100) / 100}</b>
                {roll.op && roll.target !== null && (
                  <>
                    <span>{(roll.success ? OPS : NOT_OPS)[roll.op] ?? roll.op}</span>
                    <b>{Math.round(roll.target * 100) / 100}</b>
                  </>
                )}
              </div>
              <div className={`gv-verdict ${roll.success ? "ok" : "fail"}`}>{roll.success ? "¡Éxito!" : "Fallo"}</div>
            </>
          ) : (
            <div className="faint">Tirando…</div>
          )}
        </div>
        <button className="btn btn-primary btn-block" disabled={!done} onClick={onClose}>
          Continuar
        </button>
      </div>
    </div>,
    document.body
  );
}
