// Editor de sección: texto, efectos al entrar y opciones (con condición, efectos y tirada).
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ChevronLeft, ChevronRight, Dices, ImagePlus, Map as MapIcon, PanelRight, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chooseImage } from "../../../lib/image";
import { navigate, useBackClose } from "../../../lib/router";
import { blankChoice, blankNode, designOf, validateChapter, type Choice, type Effect, type GameDesign, type GNode } from "../../../platform/gamebook";
import { incomingNodes, nodeLabel, outgoingNodes } from "../../../platform/gameUi";
import { updateGame, usePlatform } from "../../../platform/store";
import { confirmDialog } from "../../components/Dialog";
import { Segmented, Switch } from "../../components/controls";
import { Sheet } from "../../components/Sheet";
import { Fold } from "./BibleKit";
import { FormulaInput } from "./FormulaInput";
import { EffectList, EffectSheet, Field } from "./RuleKit";
import { Icon } from "../../icons";

type ToolMode = "habilidad" | "objeto" | "estadistica" | "nota";
const NEW = "__new__";

export function NodeEditor({ id, chapterId, nodeId }: { id: string; chapterId: string; nodeId: string }) {
  const story = usePlatform((s) => s.myStories.find((x) => x.id === id));
  const d = useMemo(() => (story ? designOf(story) : null), [story]);
  const chapter = d?.chapters.find((c) => c.id === chapterId);
  const node = chapter?.nodes.find((n) => n.id === nodeId);

  const [title, setTitle] = useState(node?.title ?? "");
  const [body, setBody] = useState(node?.body ?? "");
  const [saved, setSaved] = useState(true);
  const [tool, setTool] = useState<ToolMode | null>(null);
  const [values, setValues] = useState(false);
  const [panel, setPanel] = useState(false);
  const [pickNav, setPickNav] = useState<{ title: string; list: GNode[] } | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<[number, number]>([0, 0]);
  const dirty = useRef<{ title: string; body: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const patchNode = useCallback(
    (fn: (n: GNode) => GNode) =>
      updateGame(id, (g) => ({ ...g, chapters: g.chapters.map((c) => (c.id !== chapterId ? c : { ...c, nodes: c.nodes.map((n) => (n.id === nodeId ? fn(n) : n)) })) })),
    [id, chapterId, nodeId]
  );
  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const v = dirty.current;
    if (!v) return;
    dirty.current = null;
    patchNode((n) => ({ ...n, title: v.title, body: v.body }));
    setSaved(true);
  }, [patchNode]);
  useEffect(() => () => flush(), [flush]);

  const edit = (t: string, b: string) => {
    setTitle(t);
    setBody(b);
    setSaved(false);
    dirty.current = { title: t, body: b };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 450);
  };

  if (!story || !d || !chapter || !node) {
    return (
      <div className="screen">
        <div className="empty">
          <h2>Sección no encontrada</h2>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => navigate({ name: "writeRoute", id, chapterId }, { replace: true })}>
              Volver al mapa
            </button>
          </div>
        </div>
      </div>
    );
  }

  const design: GameDesign = d;
  const nodeIds = new Set(chapter.nodes.map((n) => n.id));
  const incoming = incomingNodes(chapter, nodeId);
  const outgoing = outgoingNodes(chapter, node);
  const issues = validateChapter(d, chapterId).filter((i) => i.nodeId === nodeId);
  const go = (nid: string) => {
    flush();
    navigate({ name: "writeNode", id, chapterId, nodeId: nid }, { replace: true });
  };
  const nav = (list: GNode[], label: string) => {
    if (list.length === 1) go(list[0].id);
    else if (list.length > 1) setPickNav({ title: label, list });
  };
  const onDesign = (fn: (g: GameDesign) => GameDesign) => updateGame(id, fn);
  const addEffect = (e: Effect) => patchNode((n) => ({ ...n, effects: [...n.effects, e] }));

  const createNode = (label: string): string => {
    const nn = blankNode(undefined, label.trim() || "Nueva sección");
    updateGame(id, (g) => ({ ...g, chapters: g.chapters.map((c) => (c.id === chapterId ? { ...c, nodes: [...c.nodes, nn] } : c)) }));
    return nn.id;
  };
  const patchChoice = (cid: string, p: Partial<Choice>) => patchNode((n) => ({ ...n, choices: n.choices.map((c) => (c.id === cid ? { ...c, ...p } : c)) }));
  const moveChoice = (i: number, dir: number) =>
    patchNode((n) => {
      const list = [...n.choices];
      [list[i], list[i + dir]] = [list[i + dir], list[i]];
      return { ...n, choices: list };
    });

  const insertValue = (stat: string) => {
    const [a, b] = caret.current;
    const text = `{${stat}}`;
    const nb = body.slice(0, a) + text + body.slice(b);
    edit(title, nb);
    setValues(false);
    const pos = a + text.length;
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(pos, pos);
    });
  };
  const remember = () => {
    const el = area.current;
    if (el) caret.current = [el.selectionStart, el.selectionEnd];
  };

  const del = async () => {
    if (!(await confirmDialog(`¿Eliminar esta sección?`, "Las opciones que llevaban a ella quedarán rotas hasta que las corrijas.", "Eliminar", true))) return;
    dirty.current = null;
    updateGame(id, (g) => ({ ...g, chapters: g.chapters.map((c) => (c.id === chapterId ? { ...c, nodes: c.nodes.filter((n) => n.id !== nodeId) } : c)) }));
    navigate({ name: "writeRoute", id, chapterId }, { replace: true });
  };

  const isStart = chapter.start === nodeId;

  const typeLabel = node.type === "final" ? "Final" : node.type === "salida" ? "Salida" : "";

  const drawer = (
    <Drawer open={panel} onClose={() => setPanel(false)} title="Más de esta sección">
      <Fold title="Insertar en el texto" defaultOpen>
        <div className="ne-toolbar ne-toolbar-wrap" role="toolbar" aria-label="Herramientas de escritura">
          <button type="button" onClick={() => { setPanel(false); setTool("habilidad"); }}>
            <Sparkles size={15} /> Habilidad
          </button>
          <button type="button" onClick={() => { setPanel(false); setTool("objeto"); }}>
            <Icon name="backpack" size={15} /> Objeto
          </button>
          <button type="button" onClick={() => { setPanel(false); setTool("estadistica"); }}>
            ± Estadística
          </button>
          <button type="button" onClick={() => { setPanel(false); setValues(true); }}>
            {"{ }"} Valor
          </button>
          <button type="button" onClick={() => { setPanel(false); setTool("nota"); }}>
            <Icon name="notebook-pen" size={15} /> Nota
          </button>
          <button
            type="button"
            onClick={async () => {
              const img = await chooseImage("inline");
              if (img) patchNode((n) => ({ ...n, image: img }));
            }}
          >
            <ImagePlus size={15} /> {node.image ? "Cambiar imagen" : "Imagen"}
          </button>
          {node.image && (
            <button type="button" onClick={() => patchNode((n) => ({ ...n, image: undefined }))}>
              Quitar imagen
            </button>
          )}
        </div>
        <div className="faint small rk-hint">Usa {"{vida}"} para mostrar el valor de una estadística dentro del texto.</div>
      </Fold>

      <Fold title="Tipo de sección" count={node.type === "normal" ? 0 : 1}>
        <Segmented<GNode["type"]>
          value={node.type}
          onChange={(type) => patchNode((n) => ({ ...n, type, ending: type === "final" ? (n.ending ?? "neutral") : null }))}
          options={[
            { value: "normal", label: "Normal" },
            { value: "final", label: "Final" },
            { value: "salida", label: "Salida" },
          ]}
        />
        {node.type === "final" && (
          <div style={{ marginTop: 8 }}>
            <Segmented<"bueno" | "malo" | "neutral">
              value={node.ending ?? "neutral"}
              onChange={(ending) => patchNode((n) => ({ ...n, ending }))}
              options={[
                { value: "bueno", label: <><Icon name="sunrise" size={14} /> Bueno</> },
                { value: "malo", label: <><Icon name="skull" size={14} /> Malo</> },
                { value: "neutral", label: <><Icon name="moon" size={14} /> Neutro</> },
              ]}
            />
          </div>
        )}
        <div className="faint small rk-hint">
          {node.type === "normal" && "Una sección con decisiones para seguir."}
          {node.type === "final" && "Cierra una ruta. Cada final cuenta como un final descubierto."}
          {node.type === "salida" && "Cierra el capítulo y continúa en el siguiente."}
        </div>
      </Fold>

      <Fold title="Efectos al entrar" count={node.effects.length}>
        {!node.effects.length && <div className="faint small" style={{ marginBottom: 8 }}>Ninguno. Aquí puedes dar objetos, habilidades o cambiar estadísticas.</div>}
        <EffectList design={design} effects={node.effects} onChange={(effects) => patchNode((n) => ({ ...n, effects }))} onDesign={onDesign} />
      </Fold>

      <Fold title="Conexiones" count={incoming.length + outgoing.length}>
        <div className="ne-links">
          <div>
            <span className="faint small">Llega desde</span>
            <div className="ne-chips">
              {isStart && <span className="chip active">▶ Inicio del capítulo</span>}
              {incoming.map((n) => (
                <button key={n.id} className="chip" onClick={() => { setPanel(false); go(n.id); }}>
                  {nodeLabel(n)}
                </button>
              ))}
              {!incoming.length && !isStart && <span className="faint small">Nadie: sección suelta</span>}
            </div>
          </div>
          <div>
            <span className="faint small">Sale hacia</span>
            <div className="ne-chips">
              {outgoing.map((n) => (
                <button key={n.id} className="chip" onClick={() => { setPanel(false); go(n.id); }}>
                  {nodeLabel(n)}
                </button>
              ))}
              {!outgoing.length && <span className="faint small">—</span>}
            </div>
          </div>
        </div>
      </Fold>

      <Fold title="Avisos" count={issues.length}>
        {issues.length ? (
          <div className="ne-issues">
            {issues.map((i, k) => (
              <div key={k} className={i.level}>
                <Icon name={i.level === "error" ? "ban" : "triangle-alert"} size={15} /> {i.text}
              </div>
            ))}
          </div>
        ) : (
          <div className="faint small">Todo en orden en esta sección.</div>
        )}
      </Fold>

      <Fold title="Acciones">
        <div className="ne-more">
          {!isStart && (
            <button className="btn btn-sm btn-outline" onClick={() => updateGame(id, (g) => ({ ...g, chapters: g.chapters.map((c) => (c.id === chapterId ? { ...c, start: nodeId } : c)) }))}>
              Hacer inicio del capítulo
            </button>
          )}
          <button className="btn btn-sm btn-ghost" onClick={() => { flush(); navigate({ name: "playtest", id, chapterId }); }}>
            Probar capítulo
          </button>
          {!isStart && (
            <button className="btn btn-sm btn-danger" onClick={del}>
              <Trash2 size={14} /> Eliminar sección
            </button>
          )}
        </div>
      </Fold>
    </Drawer>
  );

  return (
    <div className="ne">
      <header className="cr-bar">
        <button className="icon-btn" aria-label="Volver al mapa de ruta" onClick={() => { flush(); navigate({ name: "writeRoute", id, chapterId }); }}>
          <ArrowLeft size={22} />
        </button>
        <div className="cr-bar-title">
          <span className="ellipsis">{nodeLabel({ title, body })}</span>
          <span className="faint small ellipsis">
            {chapter.title}
            {isStart ? " · Inicio" : ""}
            {typeLabel ? ` · ${typeLabel}` : ""}
          </span>
        </div>
        <span className={`ne-saved ${saved ? "" : "pending"}`} aria-live="polite">
          {saved ? <><Check size={14} /> Guardado</> : "Guardando…"}
        </span>
        <button className="icon-btn ne-panel-btn" aria-label="Más opciones de la sección" onClick={() => setPanel(true)}>
          <PanelRight size={21} />
          {issues.some((i) => i.level === "error") && <span className="ce-badge">!</span>}
        </button>
      </header>

      <div className="ne-body">
        <input className="ne-title" value={title} onChange={(e) => edit(e.target.value, body)} placeholder="Título de la sección" maxLength={100} aria-label="Título de la sección" />
        <textarea
          ref={area}
          className="field ne-text"
          value={body}
          onChange={(e) => edit(title, e.target.value)}
          onSelect={remember}
          onBlur={remember}
          placeholder="Escribe lo que ve y vive el lector. Una línea en blanco separa párrafos."
          aria-label="Texto de la sección"
        />
        {node.image && (
          <div className="ne-image">
            <img src={node.image} alt="" />
            <button type="button" aria-label="Quitar imagen" onClick={() => patchNode((n) => ({ ...n, image: undefined }))}>
              <Trash2 size={14} />
            </button>
          </div>
        )}

        {node.type === "normal" ? (
          <section className="ne-section">
            <div className="ne-sec-title">Decisiones</div>
            <div className="faint small">Escribe lo que el lector puede elegir y a qué sección lo lleva.</div>
            {!node.choices.length && <div className="ne-warn">Sin decisiones esta ruta queda abierta y no podrás publicar.</div>}
            {node.choices.map((c, i) => (
              <ChoiceCard
                key={c.id}
                choice={c}
                index={i}
                count={node.choices.length}
                design={design}
                nodes={chapter.nodes}
                nodeIds={nodeIds}
                currentId={nodeId}
                onPatch={(p) => patchChoice(c.id, p)}
                onRemove={() => patchNode((n) => ({ ...n, choices: n.choices.filter((x) => x.id !== c.id) }))}
                onMove={(dir) => moveChoice(i, dir)}
                onCreate={createNode}
                onOpen={go}
                onDesign={onDesign}
              />
            ))}
            <button className="btn btn-outline btn-block" onClick={() => patchNode((n) => ({ ...n, choices: [...n.choices, blankChoice()] }))}>
              <Plus size={17} /> Añadir decisión
            </button>
          </section>
        ) : (
          <div className="faint small ne-final-note">
            {node.type === "final" ? "Esta sección es un final: no tiene decisiones." : "Esta sección es una salida: lleva al siguiente capítulo."} Puedes cambiarlo en el panel <PanelRight size={13} style={{ verticalAlign: -2 }} />.
          </div>
        )}
      </div>

      <footer className="ne-nav">
        <button className="btn btn-outline" disabled={!incoming.length} onClick={() => nav(incoming, "Sección anterior")}>
          <ChevronLeft size={17} /> Anterior
        </button>
        <button className="btn btn-outline" onClick={() => { flush(); navigate({ name: "writeRoute", id, chapterId }); }}>
          <MapIcon size={16} /> Mapa
        </button>
        <button className="btn btn-outline" disabled={!outgoing.length} onClick={() => nav(outgoing, "Siguiente sección")}>
          Siguiente <ChevronRight size={17} />
        </button>
      </footer>

      {drawer}
      <EffectSheet open={!!tool} mode={tool ?? "nota"} design={design} onDesign={onDesign} onClose={() => setTool(null)} onSubmit={(e) => { addEffect(e); setTool(null); }} />

      <Sheet open={values} onClose={() => setValues(false)} title="Insertar valor">
        <p className="faint small">Mostrará el valor actual de la estadística dentro del texto.</p>
        <div className="rk-pick">
          {design.stats.map((s) => (
            <button key={s.id} className="rk-pick-item" onClick={() => insertValue(s.id)}>
              <span className="rk-pick-icon"><Icon name={s.icon} /></span>
              <span className="grow">
                <b>{s.name || s.id}</b>
                <span className="faint small">
                  <code>{`{${s.id}}`}</code>
                </span>
              </span>
            </button>
          ))}
          {!design.stats.length && <div className="faint small">Aún no hay estadísticas.</div>}
        </div>
      </Sheet>

      <Sheet open={!!pickNav} onClose={() => setPickNav(null)} title={pickNav?.title}>
        <div className="rk-pick">
          {pickNav?.list.map((n) => (
            <button key={n.id} className="rk-pick-item" onClick={() => { setPickNav(null); go(n.id); }}>
              <span className="grow">
                <b>{nodeLabel(n)}</b>
              </span>
              <ArrowRight size={16} />
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

function ChoiceCard({
  choice: c, index, count, design, nodes, nodeIds, currentId, onPatch, onRemove, onMove, onCreate, onOpen, onDesign,
}: {
  choice: Choice;
  index: number;
  count: number;
  design: GameDesign;
  nodes: GNode[];
  nodeIds: Set<string>;
  currentId: string;
  onPatch: (p: Partial<Choice>) => void;
  onRemove: () => void;
  onMove: (dir: number) => void;
  onCreate: (title: string) => string;
  onOpen: (id: string) => void;
  onDesign: (fn: (g: GameDesign) => GameDesign) => void;
}) {
  const [adv, setAdv] = useState(!!(c.condition || c.effects.length || c.once || c.check));
  const dest = (value: string, set: (v: string) => void, label: string) => (
    <select
      className="field"
      value={value}
      onChange={(e) => {
        if (e.target.value === NEW) set(onCreate(label));
        else set(e.target.value);
      }}
      aria-label="Destino"
    >
      <option value="">— Elegir destino —</option>
      {nodes.map((n) => (
        <option key={n.id} value={n.id}>
          {nodeLabel(n)}
          {n.id === currentId ? " (esta)" : ""}
        </option>
      ))}
      <option value={NEW}>＋ Nueva sección</option>
    </select>
  );
  return (
    <div className="ne-choice">
      <div className="ne-choice-head">
        <span className="gv-choice-key">{String.fromCharCode(65 + index)}</span>
        <input className="field grow" value={c.label} onChange={(e) => onPatch({ label: e.target.value })} placeholder="Si el lector elige…" aria-label="Lo que elige el lector" />
      </div>
      <div className="ne-field">
        <span className="rk-label">→ lo lleva a</span>
        {dest(c.to, (to) => onPatch({ to }), c.label)}
        {c.to && nodeIds.has(c.to) && c.to !== currentId && (
          <button className="link-btn" onClick={() => onOpen(c.to)}>
            Abrir esa sección <ArrowRight size={13} />
          </button>
        )}
      </div>
      <button className="ne-adv-toggle" onClick={() => setAdv(!adv)} aria-expanded={adv}>
        {adv ? "Ocultar ajustes" : "Ajustes: condición, efectos y tirada"}
        <span className="ne-adv-tags">
          {c.condition && <i>condición</i>}
          {c.check && <i><Icon name="dices" size={13} /></i>}
          {c.effects.length > 0 && <i>efectos</i>}
          {c.once && <i>1 vez</i>}
        </span>
      </button>
      {adv && (
        <div className="ne-adv">
          <FormulaInput label="Condición para mostrarla" kind="condicion" design={design} nodeIds={nodeIds} value={c.condition} onChange={(condition) => onPatch({ condition })} placeholder='fuerza >= 5 y tiene(sigilo)' />
          {c.condition.trim() && (
            <Segmented<"ocultar" | "bloquear">
              value={c.whenLocked}
              onChange={(whenLocked) => onPatch({ whenLocked })}
              options={[
                { value: "ocultar", label: "Si no se cumple: ocultar" },
                { value: "bloquear", label: "Mostrar bloqueada" },
              ]}
            />
          )}
          <Field label="Efectos al elegirla" hint="Por ejemplo, pagar 10 de dinero.">
            <EffectList design={design} effects={c.effects} onChange={(effects) => onPatch({ effects })} onDesign={onDesign} />
          </Field>
          <div className="rk-switch">
            <span className="grow">
              <b>Solo una vez</b>
              <span className="faint small">Desaparece después de elegirla.</span>
            </span>
            <Switch on={c.once} onChange={(once) => onPatch({ once })} label="Solo una vez" />
          </div>
          <div className="rk-switch">
            <span className="grow">
              <b>
                <Dices size={14} style={{ verticalAlign: -2 }} /> Tirada de dados
              </b>
              <span className="faint small">El resultado decide a qué sección va.</span>
            </span>
            <Switch
              on={!!c.check}
              onChange={(on) => onPatch({ check: on ? { formula: "dado(1,20) + agilidad >= 12", failTo: "", label: "Prueba de Agilidad" } : null })}
              label="Tirada de dados"
            />
          </div>
          {c.check && (
            <div className="ne-check">
              <Field label="Nombre de la prueba">
                <input className="field" value={c.check.label} onChange={(e) => onPatch({ check: { ...c.check!, label: e.target.value } })} placeholder="Prueba de Agilidad" />
              </Field>
              <FormulaInput label="Éxito si…" kind="condicion" design={design} nodeIds={nodeIds} value={c.check.formula} onChange={(formula) => onPatch({ check: { ...c.check!, formula } })} placeholder="dado(1,20) + agilidad >= 12" hint="Compara una tirada con un número" />
              <div className="ne-field">
                <span className="rk-label">Si falla, va a</span>
                {dest(c.check.failTo, (failTo) => onPatch({ check: { ...c.check!, failTo } }), `Fallo: ${c.check.label}`)}
              </div>
            </div>
          )}
        </div>
      )}
      <div className="ne-choice-foot">
        <button className="icon-btn" aria-label="Subir opción" disabled={index === 0} onClick={() => onMove(-1)}>
          <ArrowUp size={17} />
        </button>
        <button className="icon-btn" aria-label="Bajar opción" disabled={index === count - 1} onClick={() => onMove(1)}>
          <ArrowDown size={17} />
        </button>
        <span className="grow" />
        <button className="btn btn-sm btn-ghost" onClick={onRemove}>
          <Trash2 size={15} /> Quitar decisión
        </button>
      </div>
    </div>
  );
}

/** Barra lateral desplegable: guarda lo secundario para que escribir quede limpio. */
function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  useBackClose(open, onClose);
  return (
    <>
      <div className={`ne-scrim ${open ? "open" : ""}`} onClick={onClose} aria-hidden />
      <aside className={`ne-drawer ${open ? "open" : ""}`} aria-hidden={!open} aria-label={title}>
        <div className="ne-drawer-head">
          <b className="grow">{title}</b>
          <button className="icon-btn" aria-label="Cerrar panel" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div className="ne-drawer-body">{children}</div>
      </aside>
    </>
  );
}
