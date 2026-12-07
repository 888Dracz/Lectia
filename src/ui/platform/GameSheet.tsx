// Ficha del personaje (estadísticas, habilidades, inventario) para el jugador y la vista previa del autor.
import { useState } from "react";
import { ITEM_CATEGORIES, type Card, type GameDesign, type ItemCategory, type PlayState } from "../../platform/gamebook";
import { visibleGroups } from "../../platform/gameUi";
import { Icon } from "../icons";

export function EffectCards({ cards, className }: { cards: Card[]; className?: string }) {
  if (!cards.length) return null;
  return (
    <div className={`gv-cards ${className ?? ""}`}>
      {cards.map((c, i) => (
        <div key={i} className={`gv-card ${c.tone}`} style={{ animationDelay: `${i * 110}ms` }}>
          <span className="gv-card-icon"><Icon name={c.icon ?? (c.tone === "ganar" ? "trending-up" : c.tone === "perder" ? "trending-down" : "sparkle")} /></span>
          <span>{c.text}</span>
        </div>
      ))}
    </div>
  );
}

export function hasSheetContent(d: GameDesign): boolean {
  return d.stats.some((s) => s.visible) || d.skills.some((s) => s.visible) || d.items.some((i) => i.visible);
}

export function CharacterSheet({ design: d, play, onUse }: { design: GameDesign; play: PlayState; onUse?: (itemId: string) => Card[] }) {
  const [cards, setCards] = useState<Card[]>([]);
  const groups = visibleGroups(d, play);
  const skills = d.skills.filter((s) => s.visible && play.skills.includes(s.id));
  const items = d.items.filter((i) => i.visible && (play.items[i.id] ?? 0) > 0);
  const cats = (Object.keys(ITEM_CATEGORIES) as ItemCategory[]).filter((c) => items.some((i) => i.category === c));

  return (
    <div className="gv-sheet">
      {cards.length > 0 && <EffectCards cards={cards} key={cards.map((c) => c.text).join("|")} />}
      {groups.map((g) => (
        <section key={g.name} className="gv-group">
          <div className="eyebrow">{g.name}</div>
          <div className="gv-stats">
            {g.stats.map(({ def, value, max, bonus }) => {
              const v = Math.round(value * 100) / 100;
              if (def.kind === "par") {
                return (
                  <div key={def.id} className="gv-stat pair">
                    <div className="gv-pair-names">
                      <span>
                        <Icon name={def.icon} /> {def.name}
                      </span>
                      <span>{def.pairLabel || "Opuesto"}</span>
                    </div>
                    <div className="gv-pair-bar" aria-label={`${def.name} ${v} de 100`}>
                      <i style={{ left: `${Math.min(100, Math.max(0, value))}%` }} />
                      <span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
                    </div>
                  </div>
                );
              }
              if (def.kind === "bandera") {
                return (
                  <div key={def.id} className="gv-stat flag">
                    <span className="gv-stat-icon"><Icon name={def.icon} /></span>
                    <span className="grow gv-stat-name">{def.name}</span>
                    <span className={`gv-flag ${value ? "on" : ""}`}>{value ? "Sí" : "No"}</span>
                  </div>
                );
              }
              return (
                <div key={def.id} className="gv-stat">
                  <div className="gv-stat-top">
                    <span className="gv-stat-icon"><Icon name={def.icon} /></span>
                    <span className="grow gv-stat-name">{def.name}</span>
                    <b className="gv-stat-val">
                      {v}
                      {max !== null && <small> / {Math.round(max * 100) / 100}</small>}
                    </b>
                    {bonus !== 0 && <span className={`gv-bonus ${bonus > 0 ? "up" : "down"}`}>{bonus > 0 ? `+${Math.round(bonus * 100) / 100}` : Math.round(bonus * 100) / 100}</span>}
                  </div>
                  {max !== null && max > 0 && (
                    <div className="gv-bar">
                      <i style={{ width: `${Math.min(100, Math.max(0, (value / max) * 100))}%` }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {skills.length > 0 && (
        <section className="gv-group">
          <div className="eyebrow">Habilidades</div>
          <div className="gv-list">
            {skills.map((s) => (
              <div key={s.id} className="gv-skill">
                <span className="gv-stat-icon"><Icon name={s.icon} /></span>
                <span className="grow">
                  <b>{s.name}</b>
                  {s.description && <span className="faint small">{s.description}</span>}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="gv-group">
        <div className="eyebrow">Inventario</div>
        {!items.length && <div className="faint small">No llevas nada contigo.</div>}
        {cats.map((c) => (
          <div key={c} className="gv-inv-cat">
            <div className="gv-inv-title">
              <Icon name={ITEM_CATEGORIES[c].emoji} /> {ITEM_CATEGORIES[c].label}
            </div>
            <div className="gv-list">
              {items
                .filter((i) => i.category === c)
                .map((i) => (
                  <div key={i.id} className="gv-skill">
                    <span className="gv-stat-icon"><Icon name={i.icon} /></span>
                    <span className="grow">
                      <b>
                        {i.name}
                        {(play.items[i.id] ?? 0) > 1 ? ` ×${play.items[i.id]}` : ""}
                      </b>
                      {i.description && <span className="faint small">{i.description}</span>}
                    </span>
                    {onUse && (i.consumable || i.useEffects.length > 0) && (
                      <button className="btn btn-sm btn-primary" onClick={() => setCards(onUse(i.id))}>
                        Usar
                      </button>
                    )}
                  </div>
                ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
