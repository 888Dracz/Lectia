// Piezas compartidas de la plataforma: portadas, tarjetas, radar y Dracmas.
import { BookOpen, Eye, Gamepad2, Heart, Lock } from "lucide-react";
import type { ReactNode } from "react";
import { navigate } from "../../lib/router";
import { endingCount } from "../../platform/gamebook";
import { genreLabel } from "../../platform/seed";
import { authorOf, storyFraction, usePlatform } from "../../platform/store";
import type { StatAxis } from "../../platform/stats";
import type { CoverArt, Story } from "../../platform/types";
import { isImageSrc } from "../../lib/image";
import { Icon } from "../icons";

export function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 2).replace(".", ",")} M`;
  if (n >= 1000) return `${Math.round(n / 1000)} K`;
  return String(n);
}

export function StoryCover({ story, size = "m" }: { story: Pick<Story, "title" | "authorId" | "kind"> & { cover: CoverArt }; size?: "s" | "m" | "l" }) {
  const author = authorOf(story.authorId);
  const c = story.cover;
  return (
    <div className={`scover scover-${size} scover-${c.style} ${isImageSrc(c.image) ? "has-image" : ""}`} style={{ background: `linear-gradient(160deg, ${c.from}, ${c.to})` }} aria-hidden>
      {isImageSrc(c.image) ? (
        <img className="scover-img" src={c.image} alt="" draggable={false} />
      ) : (
        <>
          <span className="scover-emoji"><Icon name={c.emoji} /></span>
          <span className="scover-title">{story.title}</span>
          {size !== "s" && <span className="scover-author">{author?.name ?? ""}</span>}
        </>
      )}
      {story.kind === "bookgame" && (
        <span className="scover-badge">
          <Gamepad2 size={11} /> Bookgame
        </span>
      )}
    </div>
  );
}

/** Tarjeta vertical para los carruseles del inicio. */
export function StoryCard({ story, showProgress }: { story: Story; showProgress?: boolean }) {
  const progress = usePlatform((s) => s.progress[story.id]);
  const f = storyFraction(story, progress);
  return (
    <button className="story-card" onClick={() => navigate({ name: "story", id: story.id })}>
      <StoryCover story={story} />
      {showProgress && f > 0 ? (
        <div className="story-card-progress">
          <span style={{ width: `${Math.round(f * 100)}%` }} />
        </div>
      ) : null}
      <span className="story-card-tag">{story.tags[0] ? story.tags[0] : genreLabel(story.genres[0])}</span>
      <span className="story-card-reads">
        <Eye size={13} /> {compact(story.reads)}
      </span>
    </button>
  );
}

/** Fila horizontal (lista) con portada, título, autor y métricas. */
export function StoryRow({ story, right, sub }: { story: Story; right?: ReactNode; sub?: ReactNode }) {
  const author = authorOf(story.authorId);
  const locked = story.chapters.some((c) => c.price > 0);
  return (
    <div className="story-row">
      <button className="story-row-main" onClick={() => navigate({ name: "story", id: story.id })}>
        <StoryCover story={story} size="s" />
        <span className="story-row-text">
          <span className="story-row-title">{story.title}</span>
          <span className="story-row-author">{author?.name}</span>
          {sub ?? (
            <span className="story-row-meta">
              <Eye size={12} /> {compact(story.reads)} <Heart size={12} /> {compact(story.likes)}
              {story.kind === "book" ? (
                <>
                  <BookOpen size={12} /> {story.chapters.length}
                </>
              ) : (
                <>
                  <Gamepad2 size={12} /> {endingCount(story)} finales
                </>
              )}
              {locked && <Lock size={12} />}
            </span>
          )}
        </span>
      </button>
      {right}
    </div>
  );
}

export function Carousel({ eyebrow, title, children, onMore }: { eyebrow?: string; title: string; children: ReactNode; onMore?: () => void }) {
  return (
    <section className="carousel">
      <div className="carousel-head">
        <div>
          {eyebrow && <div className="carousel-eyebrow">{eyebrow}</div>}
          <h2 className="carousel-title">{title}</h2>
        </div>
        {onMore && (
          <button className="carousel-more" onClick={onMore}>
            Ver todo
          </button>
        )}
      </div>
      <div className="carousel-track">{children}</div>
    </section>
  );
}

export function DracmaIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="dracma-icon">
      <circle cx="12" cy="12" r="10.5" fill="#f2b544" stroke="#b7791f" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="7.2" fill="none" stroke="#fff3c4" strokeWidth="1" opacity=".7" />
      <path d="M8.2 16.6 L12 6.8 L15.8 16.6 Z" fill="none" stroke="#7a4a0c" strokeWidth="1.9" strokeLinejoin="round" />
    </svg>
  );
}

export function DracmaAmount({ value, className }: { value: number; className?: string }) {
  return (
    <span className={`dracma-amount ${className ?? ""}`}>
      <DracmaIcon /> {value.toLocaleString("es")}
    </span>
  );
}

/** Gráfico de radar de estadísticas (5 o 6 ejes). */
export function Radar({ axes, color = "var(--accent)", size = 260 }: { axes: StatAxis[]; color?: string; size?: number }) {
  const n = axes.length;
  const c = size / 2;
  const r = size / 2 - 42;
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [c + Math.cos(a) * r * v, c + Math.sin(a) * r * v] as const;
  };
  const ring = (v: number) => axes.map((_, i) => pt(i, v).join(",")).join(" ");
  const shape = axes.map((x, i) => pt(i, Math.max(0.04, x.value / 100)).join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="radar" role="img" aria-label={axes.map((a) => `${a.label} ${a.value}`).join(", ")}>
      {[0.25, 0.5, 0.75, 1].map((v) => (
        <polygon key={v} points={ring(v)} className="radar-ring" />
      ))}
      {axes.map((_, i) => {
        const [x, y] = pt(i, 1);
        return <line key={i} x1={c} y1={c} x2={x} y2={y} className="radar-spoke" />;
      })}
      <polygon points={shape} fill={color} fillOpacity={0.28} stroke={color} strokeWidth={2.2} strokeLinejoin="round" className="radar-shape" />
      {axes.map((x, i) => {
        const [px, py] = pt(i, Math.max(0.04, x.value / 100));
        return <circle key={x.id} cx={px} cy={py} r={3.6} fill={color} />;
      })}
      {axes.map((x, i) => {
        const [lx, ly] = pt(i, 1.24);
        return (
          <text key={x.id} x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" className="radar-label">
            <tspan x={lx} dy="-0.45em">
              {x.label}
            </tspan>
            <tspan x={lx} dy="1.2em" className="radar-value">
              {x.value}
            </tspan>
          </text>
        );
      })}
    </svg>
  );
}

export function ProgressLine({ value }: { value: number }) {
  return (
    <div className="pline" aria-label={`${Math.round(value * 100)} %`}>
      <span style={{ width: `${Math.round(Math.min(1, value) * 100)}%` }} />
    </div>
  );
}

export function UserAvatar({ avatar, color, size = 44 }: { avatar: string; color: string; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.52), ["--av" as string]: color }} aria-hidden>
      {isImageSrc(avatar) ? <img src={avatar} alt="" draggable={false} /> : <Icon name={avatar} />}
    </span>
  );
}
