// Personajes: fichas, relaciones y árbol de relaciones.
import { Network, Plus, Shuffle, Trash2, Users } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { navigate } from "../../../lib/router";
import { uid } from "../../../lib/util";
import {
  emptyCharacter, findMentions, RELATION_STYLES, relationGraphLayout, ROLE_LABEL,
  type CharacterSheet, type CharRole, type Relation, type RelationType,
} from "../../../platform/bible";
import { updateBible } from "../../../platform/store";
import { confirmDialog } from "../../components/Dialog";
import { Sheet } from "../../components/Sheet";
import { Segmented } from "../../components/controls";
import { UserAvatar } from "../parts";
import { chapterList, ColorRow, CsvInput, EmojiRow, EmptyState, Fold, Lbl, plural, useStoryBible } from "./BibleKit";

const AVATARS = ["🙂", "😎", "🧙", "🧝", "🧛", "🧟", "🥷", "🦸", "🦹", "🤴", "👸", "🧑‍🚀", "👩‍🔬", "🕵️", "👨‍🌾", "🧑‍🍳", "👴", "👵", "🧒", "🐺", "🐉", "🦊", "🐱", "🤖"];
const COLORS = ["#6c58e0", "#e05a8d", "#e0a458", "#4cae7a", "#45b5c4", "#6c8be0", "#d94b4b", "#a07ad9", "#8e8e9a", "#e8863a"];
const ROLES = Object.keys(ROLE_LABEL) as CharRole[];
const REL_TYPES = Object.keys(RELATION_STYLES) as RelationType[];
const GW = 360;
const GH = 440;

export function CharactersTab({ storyId }: { storyId: string }) {
  const { bible } = useStoryBible(storyId);
  const [view, setView] = useState<"fichas" | "arbol">("fichas");
  const [openId, setOpenId] = useState<string | null>(null);
  const chars = bible.characters;

  const add = () => {
    const c = emptyCharacter(uid("c-"), "");
    updateBible(storyId, (b) => ({ ...b, characters: [...b.characters, c] }));
    setOpenId(c.id);
  };

  return (
    <>
      <div className="bk-toolbar">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "fichas", label: <><Users size={15} /> Fichas</> },
            { value: "arbol", label: <><Network size={15} /> Árbol</> },
          ]}
        />
        <button className="btn btn-sm btn-primary" onClick={add}>
          <Plus size={16} /> Personaje
        </button>
      </div>

      {!chars.length ? (
        <EmptyState
          emoji="🧑‍🎤"
          title="Aún no hay personajes"
          text="Crea tu primer personaje: dale un nombre, un objetivo y un defecto. Después podrás unirlos con relaciones y ver el árbol."
          action={
            <button className="btn btn-primary" onClick={add}>
              <Plus size={16} /> Crear primer personaje
            </button>
          }
        />
      ) : view === "fichas" ? (
        <div className="cx-grid">
          {chars.map((c) => (
            <button key={c.id} className="cx-card" onClick={() => setOpenId(c.id)}>
              <span className="cx-card-bg" style={{ background: `linear-gradient(160deg, ${c.color}, color-mix(in srgb, ${c.color} 40%, var(--surface)))` }}>
                <span className="cx-emoji">{c.avatar}</span>
              </span>
              <b className="ellipsis">{c.name || "Sin nombre"}</b>
              <span className="faint small">{ROLE_LABEL[c.role]}</span>
            </button>
          ))}
        </div>
      ) : (
        <RelationTree storyId={storyId} onOpen={setOpenId} />
      )}

      <CharacterSheetView storyId={storyId} charId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

// --- Árbol de relaciones ---------------------------------------------------------

function RelationTree({ storyId, onOpen }: { storyId: string; onOpen: (id: string) => void }) {
  const { bible } = useStoryBible(storyId);
  const [hidden, setHidden] = useState<RelationType[]>([]);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const info = useRef<{ id: string; moved: boolean; sx: number; sy: number } | null>(null);

  const layout = useMemo(() => relationGraphLayout(bible.characters, bible.relations, GW, GH), [bible.characters, bible.relations]);
  const pos = (id: string) => (drag && drag.id === id ? { x: drag.x, y: drag.y } : layout[id]);
  const used = REL_TYPES.filter((t) => bible.relations.some((r) => r.type === t));
  const visible = bible.relations.filter((r) => !hidden.includes(r.type) && layout[r.from] && layout[r.to]);

  const toSvg = (e: React.PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * GW, y: ((e.clientY - r.top) / r.height) * GH };
  };
  const down = (e: React.PointerEvent, id: string) => {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    info.current = { id, moved: false, sx: e.clientX, sy: e.clientY };
  };
  const move = (e: React.PointerEvent) => {
    const i = info.current;
    if (!i) return;
    if (!i.moved && Math.hypot(e.clientX - i.sx, e.clientY - i.sy) < 5) return;
    i.moved = true;
    const p = toSvg(e);
    setDrag({ id: i.id, x: Math.max(24, Math.min(GW - 24, p.x)), y: Math.max(24, Math.min(GH - 30, p.y)) });
  };
  const up = () => {
    const i = info.current;
    info.current = null;
    if (!i) return;
    if (!i.moved || !drag) {
      onOpen(i.id);
      return;
    }
    const d = drag;
    setDrag(null);
    // Fija todas las posiciones actuales para que el resto no salte al reordenar.
    updateBible(storyId, (b) => ({
      ...b,
      characters: b.characters.map((c) => {
        if (c.id === d.id) return { ...c, gx: Math.round(d.x), gy: Math.round(d.y) };
        const l = layout[c.id];
        return c.gx === undefined && l ? { ...c, gx: l.x, gy: l.y } : c;
      }),
    }));
  };

  // Aristas paralelas entre el mismo par: se curvan para no solaparse.
  const seen = new Map<string, number>();

  return (
    <>
      {used.length > 0 && (
        <div className="cx-legend" aria-label="Leyenda y filtro de relaciones">
          {used.map((t) => {
            const off = hidden.includes(t);
            const st = RELATION_STYLES[t];
            return (
              <button key={t} className={`chip cx-leg ${off ? "off" : ""}`} aria-pressed={!off} onClick={() => setHidden(off ? hidden.filter((x) => x !== t) : [...hidden, t])}>
                <i style={{ background: st.color }} className={st.dashed ? "dashed" : ""} />
                {st.label}
              </button>
            );
          })}
        </div>
      )}
      <div className="cx-graph">
        <svg ref={svgRef} viewBox={`0 0 ${GW} ${GH}`} role="img" aria-label="Árbol de relaciones">
          {visible.map((r) => {
            const a = pos(r.from);
            const b = pos(r.to);
            if (!a || !b) return null;
            const key = [r.from, r.to].sort().join("|");
            const n = seen.get(key) ?? 0;
            seen.set(key, n + 1);
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.hypot(dx, dy) || 1;
            const bend = n === 0 ? 0 : (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 26;
            const cx = mx + (-dy / len) * bend * 2;
            const cy = my + (dx / len) * bend * 2;
            const lx = (a.x + 2 * cx + b.x) / 4;
            const ly = (a.y + 2 * cy + b.y) / 4;
            const st = RELATION_STYLES[r.type];
            return (
              <g key={r.id}>
                <path d={`M${a.x},${a.y} Q${cx},${cy} ${b.x},${b.y}`} fill="none" stroke={st.color} strokeWidth={2.4} strokeDasharray={st.dashed ? "6 4" : undefined} opacity={0.9} />
                {r.label && (
                  <text x={lx} y={ly - 3} className="cx-edge-label" textAnchor="middle">
                    {r.label}
                  </text>
                )}
              </g>
            );
          })}
          {bible.characters.map((c) => {
            const p = pos(c.id);
            if (!p) return null;
            return (
              <g
                key={c.id}
                className={`cx-node ${drag?.id === c.id ? "dragging" : ""}`}
                transform={`translate(${p.x},${p.y})`}
                onPointerDown={(e) => down(e, c.id)}
                onPointerMove={move}
                onPointerUp={up}
                onPointerCancel={() => {
                  info.current = null;
                  setDrag(null);
                }}
                role="button"
                aria-label={c.name || "Personaje"}
              >
                <circle r={c.role === "protagonista" ? 27 : 22} fill={c.color} stroke={c.role === "protagonista" ? "var(--accent)" : "var(--surface)"} strokeWidth={3} />
                <text className="cx-node-emoji" textAnchor="middle" dy="0.35em" fontSize={c.role === "protagonista" ? 26 : 22}>
                  {c.avatar}
                </text>
                <text className="cx-node-name" textAnchor="middle" y={c.role === "protagonista" ? 43 : 38}>
                  {c.name || "?"}
                </text>
              </g>
            );
          })}
        </svg>
        {!bible.relations.length && bible.characters.length > 0 && <p className="cx-graph-hint faint small">Abre una ficha y añade relaciones para ver cómo se conectan.</p>}
      </div>
      <div className="bk-toolbar" style={{ marginTop: 10 }}>
        <span className="faint small grow">Arrastra los nodos · toca uno para abrir su ficha</span>
        <button
          className="btn btn-sm btn-ghost"
          onClick={() => updateBible(storyId, (b) => ({ ...b, characters: b.characters.map((c) => ({ ...c, gx: undefined, gy: undefined })) }))}
        >
          <Shuffle size={15} /> Reordenar
        </button>
      </div>
    </>
  );
}

// --- Ficha ------------------------------------------------------------------------

function CharacterSheetView({ storyId, charId, onClose }: { storyId: string; charId: string | null; onClose: () => void }) {
  const { story, bible } = useStoryBible(storyId);
  const [lastId, setLastId] = useState<string | null>(null);
  if (charId && charId !== lastId) setLastId(charId);
  const id = charId ?? lastId;
  const c = bible.characters.find((x) => x.id === id);
  const chapters = chapterList(story);

  const upd = (patch: Partial<CharacterSheet>) =>
    updateBible(storyId, (b) => ({ ...b, characters: b.characters.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));

  const appearances = useMemo(() => {
    if (!c) return [];
    return chapterList(story)
      .map((ch, i) => {
        const m = findMentions(`${ch.title}\n${ch.body}`, { characters: [c], places: [], world: [] })[0];
        return m ? { n: i + 1, id: ch.id, title: ch.title, count: m.count } : null;
      })
      .filter((x): x is NonNullable<typeof x> => !!x);
  }, [c, story]);

  const [rel, setRel] = useState<{ other: string; type: RelationType; label: string }>({ other: "", type: "amistad", label: "" });

  const remove = async () => {
    if (!c) return;
    if (!(await confirmDialog(`¿Eliminar a ${c.name || "este personaje"}?`, "Se borran también sus relaciones y su presencia en la cronología.", "Eliminar", true))) return;
    updateBible(storyId, (b) => ({
      ...b,
      characters: b.characters.filter((x) => x.id !== c.id),
      relations: b.relations.filter((r) => r.from !== c.id && r.to !== c.id),
      timeline: b.timeline.map((t) => ({ ...t, characters: t.characters.filter((x) => x !== c.id) })),
      chapterMeta: Object.fromEntries(Object.entries(b.chapterMeta).map(([k, m]) => [k, m.pov === c.id ? { ...m, pov: null } : m])),
    }));
    onClose();
  };

  const myRels = c ? bible.relations.filter((r) => r.from === c.id || r.to === c.id) : [];
  const others = bible.characters.filter((x) => x.id !== c?.id);
  const setRelation = (rid: string, patch: Partial<Relation>) =>
    updateBible(storyId, (b) => ({ ...b, relations: b.relations.map((r) => (r.id === rid ? { ...r, ...patch } : r)) }));
  const nameOf = (x: string) => bible.characters.find((k) => k.id === x)?.name || "Sin nombre";

  const text = (label: string, key: "appearance" | "personality" | "goal" | "flaw" | "arc" | "backstory" | "notes", ph: string) => (
    <>
      <Lbl>{label}</Lbl>
      <textarea className="input" rows={3} value={c![key]} placeholder={ph} onChange={(e) => upd({ [key]: e.target.value })} />
    </>
  );

  return (
    <Sheet open={!!charId && !!c} onClose={onClose} height="92dvh" title={c ? c.name || "Nuevo personaje" : ""}>
      {c && (
        <div className="cx-sheet">
          <div className="cx-head">
            <UserAvatar avatar={c.avatar} color={c.color} size={64} />
            <div className="grow">
              <input className="input" value={c.name} placeholder="Nombre" maxLength={60} autoFocus={!c.name} onChange={(e) => upd({ name: e.target.value })} />
            </div>
          </div>

          <Fold title="Básico" defaultOpen>
            <Lbl>Alias (separados por coma)</Lbl>
            <CsvInput value={c.aliases} onChange={(aliases) => upd({ aliases })} placeholder="Ej.: El Zorro, Lía" />
            <Lbl>Rol</Lbl>
            <div className="chip-row wrap">
              {ROLES.map((r) => (
                <button key={r} className={`chip ${c.role === r ? "active" : ""}`} onClick={() => upd({ role: r })}>
                  {ROLE_LABEL[r]}
                </button>
              ))}
            </div>
            <div className="bk-row2">
              <div>
                <Lbl>Facción</Lbl>
                <input className="input" value={c.faction} onChange={(e) => upd({ faction: e.target.value })} />
              </div>
              <div>
                <Lbl>Edad</Lbl>
                <input className="input" value={c.age} onChange={(e) => upd({ age: e.target.value })} />
              </div>
            </div>
            <Lbl>Avatar</Lbl>
            <EmojiRow value={c.avatar} options={AVATARS} onChange={(avatar) => upd({ avatar })} />
            <Lbl>Color</Lbl>
            <ColorRow value={c.color} options={COLORS} onChange={(color) => upd({ color })} />
          </Fold>

          <Fold title="Apariencia">{text("Cómo se ve", "appearance", "Rasgos, ropa, gestos que lo distinguen…")}</Fold>
          <Fold title="Personalidad">{text("Cómo es", "personality", "Virtudes, manías, cómo habla…")}</Fold>
          <Fold title="Objetivo y defecto">
            {text("Objetivo (qué quiere)", "goal", "¿Qué desea más que nada?")}
            {text("Miedo o defecto", "flaw", "¿Qué le impide conseguirlo?")}
          </Fold>
          <Fold title="Arco">{text("Cómo cambia", "arc", "De quién es al empezar a quién llega a ser…")}</Fold>
          <Fold title="Historia previa">{text("Pasado", "backstory", "Lo que ocurrió antes de la primera página…")}</Fold>

          <Fold title="Campos propios" count={c.fields.length}>
            {c.fields.map((f, i) => (
              <div key={i} className="bk-kv">
                <input className="input" value={f.k} placeholder="Campo (ej. Altura)" onChange={(e) => upd({ fields: c.fields.map((x, j) => (j === i ? { ...x, k: e.target.value } : x)) })} />
                <input className="input" value={f.v} placeholder="Valor" onChange={(e) => upd({ fields: c.fields.map((x, j) => (j === i ? { ...x, v: e.target.value } : x)) })} />
                <button className="icon-btn" aria-label="Quitar campo" onClick={() => upd({ fields: c.fields.filter((_, j) => j !== i) })}>
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <button className="btn btn-sm btn-outline" onClick={() => upd({ fields: [...c.fields, { k: "", v: "" }] })}>
              <Plus size={15} /> Añadir campo
            </button>
          </Fold>

          <Fold title="Relaciones" count={myRels.length}>
            {myRels.map((r) => {
              const otherId = r.from === c.id ? r.to : r.from;
              return (
                <div key={r.id} className="cx-rel">
                  <div className="cx-rel-top">
                    <i style={{ background: RELATION_STYLES[r.type].color }} />
                    <b className="grow ellipsis">{nameOf(otherId)}</b>
                    <button className="icon-btn" aria-label="Quitar relación" onClick={() => updateBible(storyId, (b) => ({ ...b, relations: b.relations.filter((x) => x.id !== r.id) }))}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="bk-row2">
                    <select className="input" value={r.type} onChange={(e) => setRelation(r.id, { type: e.target.value as RelationType })}>
                      {REL_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {RELATION_STYLES[t].label}
                        </option>
                      ))}
                    </select>
                    <input className="input" value={r.label} placeholder="Etiqueta (ej. hermano)" onChange={(e) => setRelation(r.id, { label: e.target.value })} />
                  </div>
                </div>
              );
            })}
            {others.length === 0 ? (
              <p className="faint small">Crea otro personaje para poder relacionarlos.</p>
            ) : (
              <div className="cx-rel add">
                <b className="small">Añadir relación</b>
                <select className="input" aria-label="Con quién" value={rel.other} onChange={(e) => setRel({ ...rel, other: e.target.value })}>
                  <option value="">Elige un personaje…</option>
                  {others.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name || "Sin nombre"}
                    </option>
                  ))}
                </select>
                <div className="bk-row2">
                  <select className="input" aria-label="Tipo" value={rel.type} onChange={(e) => setRel({ ...rel, type: e.target.value as RelationType })}>
                    {REL_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {RELATION_STYLES[t].label}
                      </option>
                    ))}
                  </select>
                  <input className="input" value={rel.label} placeholder="Etiqueta (opcional)" onChange={(e) => setRel({ ...rel, label: e.target.value })} />
                </div>
                <button
                  className="btn btn-sm btn-primary"
                  disabled={!rel.other}
                  onClick={() => {
                    updateBible(storyId, (b) => ({ ...b, relations: [...b.relations, { id: uid("r-"), from: c.id, to: rel.other, type: rel.type, label: rel.label.trim() }] }));
                    setRel({ other: "", type: rel.type, label: "" });
                  }}
                >
                  <Plus size={15} /> Añadir
                </button>
              </div>
            )}
          </Fold>

          <Fold title="Evolución" count={c.evolution.length}>
            <p className="faint small">Cómo cambia el personaje capítulo a capítulo.</p>
            {c.evolution.map((ev, i) => (
              <div key={i} className="cx-rel">
                <div className="cx-rel-top">
                  <select className="input" value={ev.chapterId} onChange={(e) => upd({ evolution: c.evolution.map((x, j) => (j === i ? { ...x, chapterId: e.target.value } : x)) })}>
                    <option value="">Sin capítulo</option>
                    {chapters.map((ch, k) => (
                      <option key={ch.id} value={ch.id}>
                        {k + 1}. {ch.title}
                      </option>
                    ))}
                  </select>
                  <button className="icon-btn" aria-label="Quitar" onClick={() => upd({ evolution: c.evolution.filter((_, j) => j !== i) })}>
                    <Trash2 size={16} />
                  </button>
                </div>
                <textarea className="input" rows={2} value={ev.text} placeholder="¿Qué cambia en este punto?" onChange={(e) => upd({ evolution: c.evolution.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} />
              </div>
            ))}
            <button className="btn btn-sm btn-outline" onClick={() => upd({ evolution: [...c.evolution, { chapterId: chapters[0]?.id ?? "", text: "" }] })}>
              <Plus size={15} /> Añadir etapa
            </button>
          </Fold>

          <Fold title="Apariciones" count={appearances.length}>
            {appearances.length === 0 ? (
              <p className="faint small">Todavía no se menciona en ningún capítulo. Se detecta por su nombre o alias.</p>
            ) : (
              appearances.map((a) => (
                <button
                  key={a.id}
                  className="cx-appear"
                  onClick={() => {
                    onClose();
                    navigate({ name: "writeChapter", id: storyId, chapterId: a.id });
                  }}
                >
                  <span className="chapter-num">{a.n}</span>
                  <span className="grow text-left ellipsis">{a.title}</span>
                  <span className="faint small">{plural(a.count, "mención", "menciones")}</span>
                </button>
              ))
            )}
          </Fold>

          <Fold title="Notas">{text("Notas libres", "notes", "Cualquier cosa que no encaje arriba…")}</Fold>

          <button className="btn btn-danger btn-block" style={{ marginTop: 22 }} onClick={remove}>
            <Trash2 size={16} /> Eliminar personaje
          </button>
        </div>
      )}
    </Sheet>
  );
}
