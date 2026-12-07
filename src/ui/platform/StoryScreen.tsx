// Ficha de una historia: portada, sinopsis, autor, capítulos (con precios en
// Dracmas), colecciones, donaciones y comentarios.
import { ArrowLeft, BookmarkCheck, BookmarkPlus, Check, Eye, FolderPlus, Gamepad2, Heart, List, Lock, Play, Share2 } from "lucide-react";
import { useState } from "react";
import { goBack, navigate } from "../../lib/router";
import { endingCount } from "../../platform/gamebook";
import { genreLabel } from "../../platform/seed";
import {
  authorOf,
  bestRanks,
  chaptersByPart,
  createCollection,
  donate,
  isUnlocked,
  similarStories,
  startGame,
  storyById,
  storyFraction,
  toggleFollow,
  toggleInCollection,
  toggleLibrary,
  toggleLikeStory,
  unlockChapter,
  unlockStory,
  usePlatform,
} from "../../platform/store";
import type { Chapter, Story } from "../../platform/types";
import { toast } from "../../store/ui";
import { Sheet } from "../components/Sheet";
import { Comments } from "./Comments";
import { openStoryInReader } from "../../books/lectia";
import { Carousel, compact, DracmaAmount, DracmaIcon, ProgressLine, StoryCard, StoryCover, UserAvatar } from "./parts";
import { Icon } from "../icons";

export function StoryScreen({ id }: { id: string }) {
  const state = usePlatform();
  const story = storyById(id, state);
  const [buy, setBuy] = useState<Chapter | null>(null);
  const [cols, setCols] = useState(false);
  const [gift, setGift] = useState(false);

  if (!story) {
    return (
      <div className="screen">
        <div className="empty">
          <h2>Esta historia ya no está disponible</h2>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => navigate({ name: "home" }, { replace: true })}>
              Ir al inicio
            </button>
          </div>
        </div>
      </div>
    );
  }
  const author = authorOf(story.authorId, state);
  const mine = story.authorId === state.account?.id;
  const p = state.progress[story.id];
  const f = storyFraction(story, p);
  const inLib = state.library.includes(story.id);
  const liked = state.likedStories.includes(story.id);
  const following = state.following.includes(story.authorId);
  const words = story.chapters.reduce((a, c) => a + c.words, 0);
  const allUnlocked = state.unlocked[story.id] === "all";
  const ranks = bestRanks(story, state);
  const similar = similarStories(story, state, 10);

  const read = (index: number) => {
    const ch = story.chapters[index];
    if (!ch) return;
    if (!isUnlocked(story, ch, state)) return setBuy(ch);
    void openStoryInReader(story, index);
  };

  const primary = () => {
    if (story.kind === "bookgame") {
      if (!p?.game) startGame(story);
      navigate({ name: "play", id: story.id });
    } else read(Math.min(p ? p.chapterIndex : 0, Math.max(0, story.chapters.length - 1)));
  };

  return (
    <div className="screen story-screen">
      <div className="story-hero" style={{ ["--c1" as string]: story.cover.from, ["--c2" as string]: story.cover.to }}>
        <div className="story-hero-bar">
          <button className="icon-btn" aria-label="Volver" onClick={() => goBack({ name: "home" })}>
            <ArrowLeft size={22} />
          </button>
          <button
            className="icon-btn"
            aria-label="Compartir"
            onClick={() => {
              const url = `${location.origin}${location.pathname}#/historia/${story.id}`;
              if (navigator.share) void navigator.share({ title: story.title, url }).catch(() => undefined);
              else void navigator.clipboard?.writeText(url).then(() => toast("Enlace copiado"));
            }}
          >
            <Share2 size={20} />
          </button>
        </div>
        <StoryCover story={story} size="l" />
        <h1 className="story-title">{story.title}</h1>
        <button className="story-author" onClick={() => !mine && navigate({ name: "author", id: story.authorId })}>
          <UserAvatar avatar={author?.avatar ?? "user"} color={author?.color ?? "#888"} size={26} /> {author?.name}
        </button>
        <div className="story-stats">
          <span>
            <Eye size={15} /> {compact(story.reads)} <small>lecturas</small>
          </span>
          <span>
            <Heart size={15} /> {compact(story.likes + (liked ? 1 : 0))} <small>me gusta</small>
          </span>
          {story.kind === "book" ? (
            <span>
              <List size={15} /> {story.chapters.length} <small>capítulos</small>
            </span>
          ) : (
            <span>
              <Gamepad2 size={15} /> {endingCount(story)} <small>finales</small>
            </span>
          )}
        </div>
      </div>

      <div className="story-actions">
        <button className="btn btn-primary story-read" onClick={primary} disabled={story.kind === "book" && !story.chapters.length}>
          <Play size={18} fill="currentColor" />
          {story.kind === "bookgame" ? (p?.path?.length ? "Seguir jugando" : "Jugar") : p ? `Continuar · cap. ${p.chapterIndex + 1}` : "Empezar a leer"}
        </button>
        <button className={`icon-btn round ${inLib ? "on" : ""}`} aria-label={inLib ? "Quitar de la biblioteca" : "Añadir a la biblioteca"} onClick={() => toggleLibrary(story.id)}>
          {inLib ? <BookmarkCheck size={20} /> : <BookmarkPlus size={20} />}
        </button>
        <button className={`icon-btn round ${liked ? "on liked" : ""}`} aria-label="Me gusta" onClick={() => toggleLikeStory(story.id)}>
          <Heart size={20} fill={liked ? "currentColor" : "none"} />
        </button>
        <button className="icon-btn round" aria-label="Añadir a una colección" onClick={() => setCols(true)}>
          <FolderPlus size={20} />
        </button>
      </div>

      {ranks.length > 0 && (
        <div className="rank-badges">
          {ranks.slice(0, 3).map((r) => (
            <button key={r.genre} className="rank-badge" onClick={() => navigate({ name: "genre", id: r.genre })}>
              <Icon name="trophy" size={13} /> #{r.rank} en {genreLabel(r.genre)}
            </button>
          ))}
        </div>
      )}

      {f > 0 && (
        <div className="story-progress">
          <ProgressLine value={f} />
          <span className="faint">{Math.round(f * 100)} % {story.kind === "bookgame" ? "de los finales descubiertos" : "leído"}</span>
        </div>
      )}

      <p className="story-synopsis">{story.synopsis}</p>
      <div className="story-tags">
        {story.status === "complete" ? <span className="tag ok">Completa</span> : <span className="tag">En curso</span>}
        {story.mature && <span className="tag warn">+16</span>}
        {story.genres.map((g) => (
          <button key={g} className="tag link" onClick={() => navigate({ name: "genre", id: g })}>
            {genreLabel(g)}
          </button>
        ))}
        {story.tags.map((t) => (
          <button key={t} className="tag link" onClick={() => navigate({ name: "home", q: t })}>
            #{t}
          </button>
        ))}
      </div>

      {!mine && author && (
        <div className="story-author-card">
          <UserAvatar avatar={author.avatar} color={author.color} size={46} />
          <div className="grow">
            <b>{author.name}</b>
            <div className="faint small">{compact(author.followers)} seguidores</div>
          </div>
          <button className="btn btn-sm btn-outline" onClick={() => setGift(true)}>
            <DracmaIcon size={14} /> Apoyar
          </button>
          <button className={`btn btn-sm ${following ? "btn-ghost" : "btn-primary"}`} onClick={() => toggleFollow(story.authorId)}>
            {following ? <Check size={15} /> : null} {following ? "Siguiendo" : "Seguir"}
          </button>
        </div>
      )}

      {story.kind === "book" && (
        <section className="section">
          <div className="section-title">
            Capítulos <span className="faint">{Math.round(words / 230)} min de lectura</span>
          </div>
          {story.fullPrice > 0 && !allUnlocked && !mine && (
            <button className="buy-all" onClick={() => unlockStory(story)}>
              <span>
                <b>Desbloquear el libro completo</b>
                <span className="faint small">Todos los capítulos de pago, para siempre</span>
              </span>
              <DracmaAmount value={story.fullPrice} />
            </button>
          )}
          {chaptersByPart(story).map((g) => (
            <div key={g.part?.id ?? "sueltos"} className="part-block">
              {g.part && (
                <div className="part-head">
                  <b className="grow">{g.part.title}</b>
                  <span className="faint small">{g.items.length} cap.</span>
                  <button className="btn btn-sm btn-outline" onClick={() => read(g.items[0].index)}>
                    Leer esta parte
                  </button>
                </div>
              )}
              <div className="chapter-list">
                {g.items.map(({ chapter: c, index: i }) => {
                  const open = isUnlocked(story, c, state);
                  const done = p?.read.includes(c.id);
                  return (
                    <button key={c.id} className={`chapter-item ${done ? "done" : ""}`} onClick={() => read(i)}>
                      <span className="chapter-num">{done ? <Check size={14} /> : i + 1}</span>
                      <span className="grow">
                        <span className="chapter-title">{c.title}</span>
                        <span className="faint small">{new Date(c.publishedAt).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" })}</span>
                      </span>
                      {!open ? (
                        <span className="chapter-price">
                          <Lock size={13} /> <DracmaAmount value={c.price} />
                        </span>
                      ) : c.price > 0 ? (
                        <span className="faint small">Desbloqueado</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      )}

      {similar.length > 0 && (
        <Carousel eyebrow="Si te gustó esto" title="Libros parecidos">
          {similar.map((x) => (
            <StoryCard key={x.id} story={x} />
          ))}
        </Carousel>
      )}

      <Comments storyId={story.id} chapterId={null} />

      <BuySheet story={story} chapter={buy} onClose={() => setBuy(null)} onDone={(i) => void openStoryInReader(story, i)} />
      <CollectionsSheet open={cols} onClose={() => setCols(false)} storyId={story.id} />
      <DonateSheet open={gift} onClose={() => setGift(false)} authorId={story.authorId} />
    </div>
  );
}

function BuySheet({ story, chapter, onClose, onDone }: { story: Story; chapter: Chapter | null; onClose: () => void; onDone: (i: number) => void }) {
  const balance = usePlatform((s) => s.balance);
  const account = usePlatform((s) => s.account);
  return (
    <Sheet open={!!chapter} onClose={onClose} title="Capítulo de pago">
      {chapter && (
        <div className="buy-sheet">
          <p>
            <b>{chapter.title}</b> cuesta <DracmaAmount value={chapter.price} />. El dinero va directo a quien lo escribió.
          </p>
          <p className="faint">
            Tu saldo: <DracmaAmount value={balance} />
          </p>
          {!account ? (
            <button className="btn btn-primary btn-block" onClick={() => navigate({ name: "me" })}>
              Crea tu cuenta para comprar
            </button>
          ) : balance < chapter.price ? (
            <button className="btn btn-primary btn-block" onClick={() => navigate({ name: "wallet" })}>
              Recargar Dracmas
            </button>
          ) : (
            <button
              className="btn btn-primary btn-block"
              onClick={() => {
                if (unlockChapter(story, chapter)) {
                  onClose();
                  onDone(story.chapters.findIndex((c) => c.id === chapter.id));
                }
              }}
            >
              Desbloquear por {chapter.price} Dracmas
            </button>
          )}
          {story.fullPrice > 0 && account && (
            <button className="btn btn-ghost btn-block" onClick={() => unlockStory(story) && onClose()}>
              O el libro completo por {story.fullPrice} Dracmas
            </button>
          )}
        </div>
      )}
    </Sheet>
  );
}

export function CollectionsSheet({ open, onClose, storyId }: { open: boolean; onClose: () => void; storyId: string }) {
  const cols = usePlatform((s) => s.collections);
  const [name, setName] = useState("");
  return (
    <Sheet open={open} onClose={onClose} title="Guardar en colección">
      <div className="list">
        {cols.map((c) => (
          <button key={c.id} className="list-item" onClick={() => toggleInCollection(c.id, storyId)}>
            <span className="li-icon"><Icon name="library" size={19} /></span>
            <span className="li-main">
              <div className="li-title">{c.name}</div>
              <div className="li-sub">
                {c.storyIds.length} historias · {c.public ? "pública" : "privada"}
              </div>
            </span>
            {c.storyIds.includes(storyId) && <Check size={18} className="accent" />}
          </button>
        ))}
      </div>
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          createCollection(name, [storyId]);
          setName("");
        }}
      >
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nueva colección" maxLength={40} />
        <button className="btn btn-primary" type="submit" disabled={!name.trim()}>
          Crear
        </button>
      </form>
    </Sheet>
  );
}

export function DonateSheet({ open, onClose, authorId }: { open: boolean; onClose: () => void; authorId: string }) {
  const state = usePlatform();
  const author = authorOf(authorId, state);
  const [amount, setAmount] = useState(50);
  return (
    <Sheet open={open} onClose={onClose} title={`Apoyar a ${author?.name ?? "este autor"}`}>
      <p className="faint">Las donaciones van completas a quien escribe. Tu saldo: <DracmaAmount value={state.balance} /></p>
      <div className="donate-grid">
        {[10, 50, 100, 250, 500, 1000].map((v) => (
          <button key={v} className={`donate-opt ${amount === v ? "on" : ""}`} onClick={() => setAmount(v)}>
            <DracmaAmount value={v} />
          </button>
        ))}
      </div>
      {!state.account ? (
        <button className="btn btn-primary btn-block" onClick={() => navigate({ name: "me" })}>
          Crea tu cuenta para donar
        </button>
      ) : state.balance < amount ? (
        <button className="btn btn-primary btn-block" onClick={() => navigate({ name: "wallet" })}>
          Recargar Dracmas
        </button>
      ) : (
        <button className="btn btn-primary btn-block" onClick={() => donate(authorId, amount, author?.name ?? "autor") && onClose()}>
          Donar {amount} Dracmas
        </button>
      )}
    </Sheet>
  );
}
