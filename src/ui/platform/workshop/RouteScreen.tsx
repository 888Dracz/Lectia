// Mapa de ruta de un capítulo: grafo de secciones, revisión de problemas y publicación.
import { ArrowLeft, CheckCircle2, ChevronDown, ChevronUp, List, Map as MapIcon, Play, Plus, TriangleAlert, ZoomIn, ZoomOut } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { navigate } from "../../../lib/router";
import {
  blankNode, canPublish, designOf, ROUTE_NODE_H, ROUTE_NODE_W, routeLayout, statusFrom, validateChapter,
  type GNode, type NodeStatus,
} from "../../../platform/gamebook";
import { nodeLabel, outgoingNodes } from "../../../platform/gameUi";
import { publishGameChapter, updateGame, usePlatform } from "../../../platform/store";
import { Icon } from "../../icons";

const PAD = 22;
const RIGHT = 64;

const TYPE_ICON = (n: GNode, status: NodeStatus) =>
  status === "inicio" ? "▶" : n.type === "final" ? (n.ending === "bueno" ? "sunrise" : n.ending === "malo" ? "skull" : "moon") : n.type === "salida" ? "➜" : "";

const STATUS_NOTE: Partial<Record<NodeStatus, string>> = { abierta: "Sin salida", rota: "Revisar", huerfana: "Suelta" };

const LEGEND: { cls: string; label: string }[] = [
  { cls: "s-inicio", label: "Inicio" },
  { cls: "s-ok", label: "Sección" },
  { cls: "s-abierta", label: "Ruta abierta" },
  { cls: "s-rota", label: "Error" },
  { cls: "s-final f-bueno", label: "Final bueno" },
  { cls: "s-final f-malo", label: "Final malo" },
  { cls: "s-final f-neutral", label: "Final neutro" },
  { cls: "s-salida", label: "Salida" },
];

export function RouteScreen({ id, chapterId }: { id: string; chapterId: string }) {
  const story = usePlatform((s) => s.myStories.find((x) => x.id === id));
  const [zoom, setZoom] = useState(1);
  const [view, setView] = useState<"mapa" | "lista">("mapa");
  const [panel, setPanel] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const fitted = useRef(false);

  const d = useMemo(() => (story ? designOf(story) : null), [story]);
  const chapter = d?.chapters.find((c) => c.id === chapterId);
  const layout = useMemo(() => (chapter ? routeLayout(chapter) : null), [chapter]);
  const issues = useMemo(() => (d && chapter ? validateChapter(d, chapterId) : []), [d, chapter, chapterId]);

  const W = layout ? layout.width + PAD * 2 + RIGHT : 0;
  const H = layout ? layout.height + PAD * 2 : 0;

  useLayoutEffect(() => {
    if (fitted.current || !scroller.current || !W) return;
    fitted.current = true;
    const cw = scroller.current.clientWidth;
    if (cw && W > cw) setZoom(Math.max(0.8, Math.floor((cw / W) * 20) / 20));
  }, [W]);

  if (!story || !d || !chapter || !layout) {
    return (
      <div className="screen">
        <div className="empty">
          <h2>Capítulo no encontrado</h2>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => navigate({ name: "writeStory", id, tab: "capitulos" }, { replace: true })}>
              Volver al taller
            </button>
          </div>
        </div>
      </div>
    );
  }

  const errors = issues.filter((i) => i.level === "error");
  const warns = issues.filter((i) => i.level === "aviso");
  const can = canPublish(d, chapterId);
  const open = (nodeId: string) => navigate({ name: "writeNode", id, chapterId, nodeId });
  const addNode = () => {
    const n = blankNode(undefined, "");
    updateGame(id, (g) => ({ ...g, chapters: g.chapters.map((c) => (c.id === chapterId ? { ...c, nodes: [...c.nodes, n] } : c)) }));
    open(n.id);
  };
  const statusOf = (n: GNode) => statusFrom(chapter, n, issues);
  const cls = (n: GNode) => {
    const st = statusOf(n);
    return `s-${st}${st === "final" ? ` f-${n.ending ?? "neutral"}` : ""}`;
  };

  // Aristas: se reparten los puntos de salida y llegada para que no se pisen.
  const outCount: Record<string, number> = {};
  const inCount: Record<string, number> = {};
  const outIdx: Record<string, number> = {};
  const inIdx: Record<string, number> = {};
  for (const e of layout.edges) {
    outCount[e.from] = (outCount[e.from] ?? 0) + 1;
    inCount[e.to] = (inCount[e.to] ?? 0) + 1;
  }
  const paths = layout.edges.map((e, k) => {
    const a = layout.pos[e.from];
    const b = layout.pos[e.to];
    const oi = (outIdx[e.from] = (outIdx[e.from] ?? -1) + 1);
    const ii = (inIdx[e.to] = (inIdx[e.to] ?? -1) + 1);
    const ox = (oi - (outCount[e.from] - 1) / 2) * 14;
    const ix = (ii - (inCount[e.to] - 1) / 2) * 14;
    const ax = a.x + PAD;
    const ay = a.y + PAD;
    const bx = b.x + PAD;
    const by = b.y + PAD;
    let dPath: string;
    let mx: number;
    let my: number;
    if (e.from === e.to) {
      const x = ax + ROUTE_NODE_W;
      const y = ay + ROUTE_NODE_H / 2;
      dPath = `M ${x} ${y - 8} C ${x + 44} ${y - 30}, ${x + 44} ${y + 30}, ${x} ${y + 8}`;
      mx = x + 34;
      my = y;
    } else if (e.back && b.row < a.row) {
      const sx = ax + ROUTE_NODE_W;
      const sy = ay + ROUTE_NODE_H / 2 + ox / 2;
      const tx = bx + ROUTE_NODE_W;
      const ty = by + ROUTE_NODE_H / 2 + ix / 2;
      const off = 36 + Math.min(24, (a.row - b.row) * 6);
      dPath = `M ${sx} ${sy} C ${sx + off} ${sy}, ${tx + off} ${ty}, ${tx} ${ty}`;
      mx = Math.max(sx, tx) + off * 0.75;
      my = (sy + ty) / 2;
    } else if (e.back) {
      // Misma fila: arco por debajo.
      const sx = ax + ROUTE_NODE_W / 2 + ox;
      const sy = ay + ROUTE_NODE_H;
      const tx = bx + ROUTE_NODE_W / 2 + ix;
      const ty = by + ROUTE_NODE_H;
      dPath = `M ${sx} ${sy} C ${sx} ${sy + 38}, ${tx} ${ty + 38}, ${tx} ${ty}`;
      mx = (sx + tx) / 2;
      my = sy + 30;
    } else {
      const sx = ax + ROUTE_NODE_W / 2 + ox;
      const sy = ay + ROUTE_NODE_H;
      const tx = bx + ROUTE_NODE_W / 2 + ix;
      const ty = by;
      const dy = Math.max(26, (ty - sy) / 2);
      dPath = `M ${sx} ${sy} C ${sx} ${sy + dy}, ${tx} ${ty - dy}, ${tx} ${ty}`;
      mx = (sx + tx) / 2;
      my = (sy + ty) / 2;
    }
    return { k, e, d: dPath, mx, my };
  });

  const nodes = chapter.nodes;

  return (
    <div className="rt">
      <header className="cr-bar rt-bar">
        <button className="icon-btn" aria-label="Volver" onClick={() => navigate({ name: "writeStory", id, tab: "capitulos" })}>
          <ArrowLeft size={22} />
        </button>
        <div className="cr-bar-title">
          <span className="ellipsis">{chapter.title}</span>
          <span className="faint small ellipsis">
            Mapa de ruta · {nodes.length} {nodes.length === 1 ? "sección" : "secciones"}
            {chapter.published ? " · Publicado" : ""}
          </span>
        </div>
        <div className="rt-view" role="radiogroup" aria-label="Vista">
          <button role="radio" aria-checked={view === "mapa"} className={view === "mapa" ? "on" : ""} onClick={() => setView("mapa")} aria-label="Ver mapa">
            <MapIcon size={17} />
          </button>
          <button role="radio" aria-checked={view === "lista"} className={view === "lista" ? "on" : ""} onClick={() => setView("lista")} aria-label="Ver lista">
            <List size={17} />
          </button>
        </div>
      </header>

      <div className="rt-legend" aria-label="Leyenda">
        {LEGEND.map((l) => (
          <span key={l.label} className="rt-leg">
            <i className={`rt-swatch ${l.cls}`} />
            {l.label}
          </span>
        ))}
        <span className="rt-leg">
          <i className="rt-line fail" /> Si falla
        </span>
        <span className="rt-leg">
          <i className="rt-line back" /> Vuelve atrás
        </span>
      </div>

      {view === "mapa" ? (
        <div className="rt-wrap">
        <div className="rt-canvas" ref={scroller}>
          <div style={{ width: W * zoom, height: H * zoom }}>
            <div className="rt-stage" style={{ width: W, height: H, transform: `scale(${zoom})` }}>
              <svg width={W} height={H} className="rt-svg" aria-hidden>
                <defs>
                  {["opcion", "fallo", "back"].map((k) => (
                    <marker key={k} id={`rt-arrow-${k}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                      <path d="M 0 1 L 9 5 L 0 9 z" className={`rt-arrow ${k}`} />
                    </marker>
                  ))}
                </defs>
                {paths.map(({ k, e, d: p }) => (
                  <path key={k} d={p} className={`rt-edge ${e.kind} ${e.back ? "back" : ""}`} fill="none" markerEnd={`url(#rt-arrow-${e.kind === "fallo" ? "fallo" : e.back ? "back" : "opcion"})`} />
                ))}
                {paths
                  .filter((p) => p.e.kind === "fallo")
                  .map(({ k, mx, my }) => (
                    <g key={`t${k}`} transform={`translate(${mx - 7} ${my - 7})`} stroke="currentColor" fill="none" strokeWidth="2">
                      <Icon name="dices" size={14} />
                    </g>
                  ))}
                {layout.looseRow >= 0 && (
                  <text x={PAD} y={layout.pos[Object.keys(layout.pos).find((k) => layout.pos[k].row === layout.looseRow) ?? ""]?.y + PAD - 8} className="rt-loose-label">
                    Secciones sueltas
                  </text>
                )}
              </svg>
              {nodes.map((n) => {
                const p = layout.pos[n.id];
                if (!p) return null;
                const st = statusOf(n);
                return (
                  <button key={n.id} className={`rt-node ${cls(n)}`} style={{ left: p.x + PAD, top: p.y + PAD, width: ROUTE_NODE_W, height: ROUTE_NODE_H }} onClick={() => open(n.id)} aria-label={`Abrir sección ${nodeLabel(n)}`}>
                    <span className="rt-node-title">
                      {TYPE_ICON(n, st) && <span className="rt-node-icon">{TYPE_ICON(n, st)}</span>}
                      <span>{nodeLabel(n)}</span>
                    </span>
                    <span className="rt-node-meta">
                      {STATUS_NOTE[st] ? <b>{STATUS_NOTE[st]}</b> : <span>{n.choices.length ? `↪ ${n.choices.length}` : ""}</span>}
                      {n.effects.length > 0 && <span>✦ {n.effects.length}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
          <div className="rt-zoom">
            <button className="icon-btn filled" aria-label="Acercar" disabled={zoom >= 1.5} onClick={() => setZoom((z) => Math.min(1.5, Math.round((z + 0.15) * 100) / 100))}>
              <ZoomIn size={19} />
            </button>
            <button className="icon-btn filled" aria-label="Alejar" disabled={zoom <= 0.5} onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.15) * 100) / 100))}>
              <ZoomOut size={19} />
            </button>
          </div>
        </div>
      ) : (
        <div className="rt-list">
          {nodes.map((n) => {
            const out = outgoingNodes(chapter, n);
            return (
              <button key={n.id} className={`rt-row ${cls(n)}`} onClick={() => open(n.id)}>
                <i className={`rt-swatch ${cls(n)}`} />
                <span className="grow">
                  <b>
                    {TYPE_ICON(n, statusOf(n))} {nodeLabel(n)}
                  </b>
                  <span className="faint small ellipsis">{out.length ? `→ ${out.map(nodeLabel).join(", ")}` : n.type === "normal" ? "Sin salidas todavía" : n.type === "final" ? "Final" : "Salida al siguiente capítulo"}</span>
                </span>
                {STATUS_NOTE[statusOf(n)] && <span className="rt-tag">{STATUS_NOTE[statusOf(n)]}</span>}
              </button>
            );
          })}
        </div>
      )}

      <section className={`rt-review ${panel ? "open" : ""}`}>
        <button className="rt-review-head" onClick={() => setPanel(!panel)} aria-expanded={panel}>
          {errors.length ? <TriangleAlert size={18} className="bad" /> : <CheckCircle2 size={18} className="good" />}
          <b>Revisión</b>
          <span className="faint small grow">
            {errors.length ? `${errors.length} ${errors.length === 1 ? "error" : "errores"}` : "Todas las rutas cerradas"}
            {warns.length ? ` · ${warns.length} ${warns.length === 1 ? "aviso" : "avisos"}` : ""}
          </span>
          {panel ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </button>
        {panel && (
          <div className="rt-issues">
            {!issues.length && <div className="faint small">Nada que revisar. ¡Buen trabajo!</div>}
            {[...errors, ...warns].map((i, k) => (
              <button key={k} className={`rt-issue ${i.level}`} disabled={!i.nodeId} onClick={() => i.nodeId && open(i.nodeId)}>
                <span><Icon name={i.level === "error" ? "ban" : "triangle-alert"} size={15} /></span>
                <span className="grow">
                  {i.text}
                  {i.nodeId && <small>{nodeLabel(nodes.find((n) => n.id === i.nodeId) ?? { title: "", body: "" })}</small>}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <footer className="rt-actions">
        <div className="rt-buttons">
          <button className="btn btn-outline" onClick={addNode}>
            <Plus size={17} /> Sección
          </button>
          <button className="btn btn-outline" onClick={() => navigate({ name: "playtest", id, chapterId })}>
            <Play size={16} /> Probar
          </button>
          {chapter.published ? (
            <span className="rt-published grow">
              <CheckCircle2 size={16} /> Publicado
            </span>
          ) : (
            <button className="btn btn-primary grow" disabled={!can.ok} onClick={() => publishGameChapter(id, chapterId)}>
              Publicar capítulo
            </button>
          )}
        </div>
        {!chapter.published && !can.ok && <div className="rt-reason">{errors.length ? "Cierra todas las rutas para publicar" : can.reason}</div>}
      </footer>
    </div>
  );
}
