import { BookOpen, ChevronDown, ChevronRight, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { navigate } from "../../lib/router";
import { dayKey } from "../../lib/util";
import { dailyQuests, levelFromXp } from "../../store/gamification";
import { useStore } from "../../store/store";
import { Cover } from "../components/Cover";
import { Bar } from "../components/controls";
import { storiesMap, usePlatform } from "../../platform/store";
import { Sheet } from "../components/Sheet";
import { GAMES } from "./catalog";
import { Icon } from "../icons";

export function TrainScreen() {
  const progress = useStore((s) => s.progress);
  const books = useStore((s) => s.books);
  const app = useStore((s) => s.app);
  const setApp = useStore((s) => s.setApp);
  const platform = usePlatform();
  const [pickSource, setPickSource] = useState(false);
  const lvl = levelFromXp(progress.xp);
  const quests = dailyQuests(progress.days[dayKey()], app.dailyGoalMin);
  const doneQuests = progress.days[dayKey()]?.quests ?? [];
  const questsDone = quests.filter((q) => doneQuests.includes(q.id) || q.progress >= q.target).length;
  const [showQuests, setShowQuests] = useState(false);
  const readable = useMemo(
    () => Object.values(books).filter((b) => b.format !== "cbz").sort((a, b) => (b.lastOpenedAt ?? b.addedAt) - (a.lastOpenedAt ?? a.addedAt)),
    [books]
  );
  const map = storiesMap(platform);
  const lectia = Object.values(platform.progress)
    .sort((a, b) => b.lastAt - a.lastAt)
    .map((p) => map[p.storyId])
    .filter(Boolean);
  const src = app.trainingSource;
  const storySrc = src.startsWith("story:") ? map[src.slice(6)] : undefined;
  const bookSrc = books[src];
  const sourceLabel = storySrc?.title ?? bookSrc?.title ?? "Textos clásicos";
  const pick = (id: string) => {
    setApp({ trainingSource: id });
    setPickSource(false);
  };

  return (
    <div className="screen train train-min">
      <header className="screen-header">
        <h1 className="screen-title">Juegos</h1>
        <button className="train-level" onClick={() => navigate({ name: "progress" })} aria-label="Ver progreso">
          <span><Icon name={lvl.rank.emoji} /></span>
          <span>Nv. {lvl.level}</span>
          <span className="train-level-bar">
            <span style={{ width: `${Math.round(lvl.progress * 100)}%` }} />
          </span>
        </button>
      </header>

      <button className="train-source" onClick={() => setPickSource(true)}>
        <BookOpen size={16} />
        <span className="faint">Texto:</span>
        <b className="ellipsis">{sourceLabel}</b>
        <ChevronDown size={16} className="faint" />
      </button>

      <div className="train-list">
        {GAMES.map((g) => {
          const best = g.id === "rsvp" ? progress.bestRsvpWpm : progress.games[g.id]?.best ?? 0;
          return (
            <button key={g.id} className="train-item" onClick={() => navigate({ name: "game", game: g.id })}>
              <span className="train-icon" style={{ background: g.gradient }}>
                <Icon name={g.emoji} />
              </span>
              <span className="train-text">
                <b>{g.title}</b>
                <span className="faint small">{g.short}</span>
              </span>
              <span className="train-best">{best ? g.bestLabel(best).replace(/^Récord: |^Mejor tiempo: /, "") : ""}</span>
              <ChevronRight size={18} className="faint" />
            </button>
          );
        })}
      </div>

      <button className="train-quests-toggle" onClick={() => setShowQuests((v) => !v)} aria-expanded={showQuests}>
        <Sparkles size={16} />
        <span className="grow">Retos de hoy</span>
        <span className="faint">
          {questsDone}/{quests.length}
        </span>
        <ChevronDown size={16} className={`faint ${showQuests ? "rot" : ""}`} />
      </button>
      {showQuests && <QuestList quests={quests} done={doneQuests} />}

      <Sheet open={pickSource} onClose={() => setPickSource(false)} title="Practicar con">
        <div className="list">
          <button className="list-item" onClick={() => pick("classics")}>
            <span className="li-icon"><Icon name="scroll" size={19} /></span>
            <span className="li-main">
              <div className="li-title">Textos clásicos</div>
              <div className="li-sub">Fragmentos de dominio público y relatos de Lectia</div>
            </span>
            {!storySrc && !bookSrc && <span className="accent-dot" />}
          </button>
        </div>
        {lectia.length > 0 && (
          <>
            <div className="section-title" style={{ marginTop: 14 }}>
              Historias de Lectia
            </div>
            <div className="list">
              {lectia.map((st) => (
                <button key={st.id} className="list-item" onClick={() => pick(`story:${st.id}`)}>
                  <span className="li-icon emoji" style={{ background: `linear-gradient(160deg, ${st.cover.from}, ${st.cover.to})` }}>
                    <Icon name={st.cover.emoji} />
                  </span>
                  <span className="li-main">
                    <div className="li-title ellipsis">{st.title}</div>
                    <div className="li-sub">{st.kind === "bookgame" ? "Bookgame" : "Desde tu capítulo actual"}</div>
                  </span>
                  {src === `story:${st.id}` && <span className="accent-dot" />}
                </button>
              ))}
            </div>
          </>
        )}
        {readable.length > 0 && (
          <>
            <div className="section-title" style={{ marginTop: 14 }}>
              Mis archivos
            </div>
            <div className="list">
              {readable.map((b) => (
                <button key={b.id} className="list-item" onClick={() => pick(b.id)}>
                  <span className="li-cover">
                    <Cover book={b} />
                  </span>
                  <span className="li-main">
                    <div className="li-title ellipsis">{b.title}</div>
                    <div className="li-sub">{b.author || "Autor desconocido"}</div>
                  </span>
                  {src === b.id && <span className="accent-dot" />}
                </button>
              ))}
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}

export function QuestList({ quests, done }: { quests: ReturnType<typeof dailyQuests>; done: string[] }) {
  return (
    <div className="quests">
      {quests.map((q) => {
        const complete = done.includes(q.id) || q.progress >= q.target;
        return (
          <div key={q.id} className={`quest ${complete ? "done" : ""}`}>
            <div className="quest-icon"><Icon name={complete ? "circle-check" : q.icon} /></div>
            <div className="quest-main">
              <div className="quest-title">{q.title}</div>
              <Bar value={q.progress / q.target} />
            </div>
            <div className="quest-xp">+{q.xp} <Icon name="sparkles" size={13} /></div>
          </div>
        );
      })}
    </div>
  );
}
