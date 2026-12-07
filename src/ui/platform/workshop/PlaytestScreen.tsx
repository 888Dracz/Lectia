// Modo prueba: juega cualquier capítulo (publicado o no) sin guardar progreso,
// con un panel del autor para tocar estadísticas, habilidades y objetos en vivo.
import { Minus, Pencil, Plus, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { navigate } from "../../../lib/router";
import {
  allocate, choose, currentNode, designOf, enterChapter, enterNode, finishAllocation, needsAllocation, newGame, nextChapter, statValue, useItem,
  type GameDesign, type PlayState,
} from "../../../platform/gamebook";
import { nodeLabel } from "../../../platform/gameUi";
import { usePlatform } from "../../../platform/store";
import { Segmented, Switch } from "../../components/controls";
import { Sheet } from "../../components/Sheet";
import { GameView } from "../GameView";
import { Icon } from "../../icons";

// Sobrevive a "Editar esta sección" y volver (solo mientras la pestaña está abierta).
const sessions = new Map<string, PlayState>();

function fresh(d: GameDesign, chapterId: string): PlayState {
  const ps = newGame(d, Math.random, chapterId);
  return needsAllocation(d, ps) ? ps : enterNode(d, ps, ps.chapterId, ps.nodeId).state;
}

export function PlaytestScreen({ id, chapterId }: { id: string; chapterId: string }) {
  const story = usePlatform((s) => s.myStories.find((x) => x.id === id));
  const memo = `${id}/${chapterId}`;
  const [play, setPlayRaw] = useState<PlayState | null>(() => sessions.get(memo) ?? null);
  const [panel, setPanel] = useState(false);
  const d = story ? designOf(story) : null;
  const chapter = d?.chapters.find((c) => c.id === chapterId);

  if (!story || !d || !chapter) {
    return (
      <div className="screen">
        <div className="empty">
          <h2>Capítulo no encontrado</h2>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => navigate({ name: "writeStory", id }, { replace: true })}>
              Volver al taller
            </button>
          </div>
        </div>
      </div>
    );
  }

  const setPlay = (ps: PlayState) => {
    sessions.set(memo, ps);
    setPlayRaw(ps);
  };
  let cur = sessions.get(memo) ?? play;
  if (!cur || (cur.allocated && !currentNode(d, cur))) cur = fresh(d, chapterId);
  if (sessions.get(memo) !== cur) sessions.set(memo, cur);
  const live = cur;
  const finals = chapter.nodes.filter((n) => n.type === "final").length;
  const node = currentNode(d, live);
  const editHere = () => {
    if (!node) return;
    navigate({ name: "writeNode", id, chapterId: live.chapterId, nodeId: node.id });
  };

  return (
    <>
      <GameView
        design={d}
        play={live}
        title={`Prueba · ${story.title}`}
        endings={{ found: live.endings.length, total: finals }}
        includeDrafts
        onBack={() => navigate({ name: "writeRoute", id, chapterId })}
        onRestart={() => setPlay(fresh(d, chapterId))}
        onChoose={(choiceId) => {
          const r = choose(d, live, choiceId);
          setPlay(r.state);
          return r.roll;
        }}
        onUse={(itemId) => {
          const r = useItem(d, live, itemId);
          setPlay({ ...r.state, log: live.log });
          return r.cards;
        }}
        onAllocate={(statId, delta) => setPlay(allocate(d, live, statId, delta))}
        onBegin={() => setPlay(finishAllocation(d, live).state)}
        onContinue={() => {
          const next = nextChapter(d, live, true);
          if (next) setPlay(enterChapter(d, live, next).state);
        }}
        headerExtra={
          <button className="icon-btn accent" aria-label="Panel del autor" onClick={() => setPanel(true)}>
            <SlidersHorizontal size={20} />
          </button>
        }
        banner={
          <div className="gv-test-banner">
            <span><Icon name="flask-conical" size={15} /> Modo prueba · no se guarda</span>
            {node && (
              <button className="btn btn-sm btn-outline" onClick={editHere}>
                <Pencil size={14} /> Editar esta sección
              </button>
            )}
          </div>
        }
      />
      <AuthorPanel open={panel} onClose={() => setPanel(false)} design={d} play={live} chapterId={live.chapterId} onChange={setPlay} />
    </>
  );
}

function AuthorPanel({ open, onClose, design: d, play, chapterId, onChange }: { open: boolean; onClose: () => void; design: GameDesign; play: PlayState; chapterId: string; onChange: (p: PlayState) => void }) {
  const [tab, setTab] = useState<"stats" | "skills" | "items" | "go">("stats");
  const chapter = d.chapters.find((c) => c.id === chapterId);
  const setVar = (id: string, v: number) => onChange({ ...play, vars: { ...play.vars, [id]: v } });
  const setItem = (id: string, q: number) => onChange({ ...play, items: { ...play.items, [id]: Math.max(0, q) } });

  return (
    <Sheet open={open} onClose={onClose} title="Panel del autor" height="78dvh">
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "stats", label: "Valores" },
          { value: "skills", label: "Habil." },
          { value: "items", label: "Objetos" },
          { value: "go", label: "Ir a" },
        ]}
      />
      <div className="ap-list">
        {tab === "stats" &&
          d.stats.map((s) => {
            const derived = !!s.derived.trim();
            const eff = Math.round(statValue(d, play, s.id) * 100) / 100;
            return (
              <div key={s.id} className="ap-row">
                <span className="gv-stat-icon"><Icon name={s.icon} /></span>
                <span className="grow">
                  <b>{s.name || s.id}</b>
                  <span className="faint small">{derived ? "Calculada" : s.visible ? "Visible" : "Oculta"} · valor {eff}</span>
                </span>
                {!derived && (
                  <span className="gv-stepper">
                    <button className="icon-btn" aria-label={`Bajar ${s.name}`} onClick={() => setVar(s.id, (play.vars[s.id] ?? 0) - 1)}>
                      <Minus size={16} />
                    </button>
                    <input
                      className="field ap-num"
                      type="number"
                      inputMode="decimal"
                      value={play.vars[s.id] ?? 0}
                      onChange={(e) => setVar(s.id, Number(e.target.value) || 0)}
                      aria-label={`Valor de ${s.name}`}
                    />
                    <button className="icon-btn" aria-label={`Subir ${s.name}`} onClick={() => setVar(s.id, (play.vars[s.id] ?? 0) + 1)}>
                      <Plus size={16} />
                    </button>
                  </span>
                )}
              </div>
            );
          })}
        {tab === "skills" &&
          d.skills.map((s) => (
            <div key={s.id} className="ap-row">
              <span className="gv-stat-icon"><Icon name={s.icon} /></span>
              <span className="grow">
                <b>{s.name || s.id}</b>
                <span className="faint small">{s.visible ? "Visible" : "Oculta"}</span>
              </span>
              <Switch
                on={play.skills.includes(s.id)}
                label={s.name}
                onChange={(on) => onChange({ ...play, skills: on ? [...play.skills, s.id] : play.skills.filter((x) => x !== s.id) })}
              />
            </div>
          ))}
        {tab === "items" &&
          d.items.map((i) => (
            <div key={i.id} className="ap-row">
              <span className="gv-stat-icon"><Icon name={i.icon} /></span>
              <span className="grow">
                <b>{i.name || i.id}</b>
                <span className="faint small">{i.visible ? "Visible" : "Oculto"}</span>
              </span>
              <span className="gv-stepper">
                <button className="icon-btn" aria-label={`Quitar ${i.name}`} onClick={() => setItem(i.id, (play.items[i.id] ?? 0) - 1)}>
                  <Minus size={16} />
                </button>
                <b>{play.items[i.id] ?? 0}</b>
                <button className="icon-btn" aria-label={`Dar ${i.name}`} onClick={() => setItem(i.id, (play.items[i.id] ?? 0) + 1)}>
                  <Plus size={16} />
                </button>
              </span>
            </div>
          ))}
        {tab === "go" &&
          chapter?.nodes.map((n) => (
            <button
              key={n.id}
              className="ap-row ap-go"
              onClick={() => {
                onChange(enterNode(d, { ...play, allocated: true }, chapterId, n.id).state);
                onClose();
              }}
            >
              <span className="gv-stat-icon">{n.id === chapter.start ? "▶" : n.type === "final" ? "flag" : n.type === "salida" ? "➜" : "•"}</span>
              <span className="grow">
                <b>{nodeLabel(n)}</b>
              </span>
              <span className="faint small">Saltar aquí</span>
            </button>
          ))}
        {((tab === "stats" && !d.stats.length) || (tab === "skills" && !d.skills.length) || (tab === "items" && !d.items.length)) && <div className="faint small">Nada definido todavía en Reglas.</div>}
      </div>
    </Sheet>
  );
}
