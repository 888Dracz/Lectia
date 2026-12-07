// Mapa: lienzo con lugares y caminos, calculadora de viajes y lista de lugares.
import { ImagePlus, Maximize2, Route as RouteIcon, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { uid } from "../../../lib/util";
import {
  KM_PER_DAY, pathKm, PLACE_EMOJI, shortestRoute, TRAVEL_LABEL,
  type MapPath, type Place, type PlaceKind, type TravelMode,
} from "../../../platform/bible";
import { updateBible } from "../../../platform/store";
import { toast } from "../../../store/ui";
import { confirmDialog } from "../../components/Dialog";
import { Sheet } from "../../components/Sheet";
import { Segmented } from "../../components/controls";
import { CsvInput, EmptyState, Lbl, useStoryBible } from "./BibleKit";
import { Icon } from "../../icons";

const W = 1000;
const H = 700;
const KINDS = Object.keys(PLACE_EMOJI) as PlaceKind[];
const MODES = Object.keys(TRAVEL_LABEL) as TravelMode[];
type Mode = "mover" | "anadir" | "conectar";

const fmtKm = (km: number) => (km >= 100 ? Math.round(km).toLocaleString("es") : (Math.round(km * 10) / 10).toLocaleString("es"));
function fmtDays(d: number): string {
  if (d <= 0) return "al instante";
  if (d < 1) return "menos de un día";
  const r = Math.round(d * 10) / 10;
  return `${r.toLocaleString("es")} ${r === 1 ? "día" : "días"}`;
}

/** Reduce una imagen a ≤1600 px de ancho y la devuelve como JPEG 0,8 (dataURL). */
export function downscaleImage(file: File, maxW = 1600, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxW / img.naturalWidth);
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const ctx = c.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("canvas"));
        return;
      }
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("img"));
    };
    img.src = url;
  });
}

export function MapTab({ storyId }: { storyId: string }) {
  const { bible } = useStoryBible(storyId);
  const [mode, setMode] = useState<Mode>("mover");
  const [zoom, setZoom] = useState(0.8);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [pathId, setPathId] = useState<string | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const [trip, setTrip] = useState<{ a: string; b: string }>({ a: "", b: "" });
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const info = useRef<{ id: string; moved: boolean; sx: number; sy: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Ajusta el zoom al ancho disponible la primera vez.
  useEffect(() => {
    const w = wrapRef.current?.clientWidth;
    if (w) setZoom(Math.max(0.5, Math.min(1.2, w / W)) );
  }, []);

  const k = 1 / Math.max(0.55, Math.min(1.5, zoom));
  const places = bible.places;
  const pos = (p: Place) => (drag && drag.id === p.id ? { x: drag.x, y: drag.y } : { x: p.x, y: p.y });
  const byId = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);

  const route = useMemo(() => (trip.a && trip.b ? shortestRoute(bible, trip.a, trip.b) : null), [bible, trip]);
  const routePaths = new Set(route?.paths.map((p) => p.id));
  const routePlaces = new Set(route?.placeIds);

  const toMap = (e: { clientX: number; clientY: number }) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  const addPlaceAt = (x: number, y: number) => {
    const p: Place = { id: uid("pl-"), name: "", aliases: [], kind: "ciudad", x: Math.round(x), y: Math.round(y), region: "", description: "", climate: "", notes: "" };
    updateBible(storyId, (b) => ({ ...b, places: [...b.places, p] }));
    setPlaceId(p.id);
  };

  const connect = (a: string, b: string) => {
    const exist = bible.paths.find((p) => (p.from === a && p.to === b) || (p.from === b && p.to === a));
    if (exist) {
      setPathId(exist.id);
      return;
    }
    const p: MapPath = { id: uid("pa-"), from: a, to: b, km: null, mode: "caballo", notes: "" };
    updateBible(storyId, (bb) => ({ ...bb, paths: [...bb.paths, p] }));
    setPathId(p.id);
  };

  const placeDown = (e: React.PointerEvent, p: Place) => {
    e.stopPropagation();
    if (mode === "mover") (e.currentTarget as Element).setPointerCapture(e.pointerId);
    info.current = { id: p.id, moved: false, sx: e.clientX, sy: e.clientY };
  };
  const placeMove = (e: React.PointerEvent) => {
    const i = info.current;
    if (!i || mode !== "mover") return;
    if (!i.moved && Math.hypot(e.clientX - i.sx, e.clientY - i.sy) < 5) return;
    i.moved = true;
    const m = toMap(e);
    setDrag({ id: i.id, x: Math.max(0, Math.min(W, m.x)), y: Math.max(0, Math.min(H, m.y)) });
  };
  const placeUp = (e: React.PointerEvent, p: Place) => {
    e.stopPropagation();
    const i = info.current;
    info.current = null;
    if (!i) return;
    if (i.moved && drag) {
      const d = drag;
      setDrag(null);
      updateBible(storyId, (b) => ({ ...b, places: b.places.map((x) => (x.id === d.id ? { ...x, x: Math.round(d.x), y: Math.round(d.y) } : x)) }));
      return;
    }
    setDrag(null);
    if (mode === "conectar") {
      if (!from) setFrom(p.id);
      else if (from === p.id) setFrom(null);
      else {
        connect(from, p.id);
        setFrom(null);
      }
    } else setPlaceId(p.id);
  };

  const upload = async (f: File | undefined) => {
    if (!f) return;
    try {
      let url = await downscaleImage(f);
      if (url.length > 2_200_000) url = await downscaleImage(f, 1100, 0.7);
      updateBible(storyId, (b) => ({ ...b, mapImage: url }));
    } catch {
      toast("No se pudo leer esa imagen", { tone: "error" });
    }
  };

  const hint =
    mode === "mover" ? "Arrastra un lugar para moverlo o tócalo para editarlo." : mode === "anadir" ? "Toca el mapa para crear un lugar." : from ? `Ahora toca el lugar de destino (desde ${byId.get(from)?.name || "sin nombre"}).` : "Toca el lugar de origen y luego el de destino.";

  return (
    <>
      <Segmented
        value={mode}
        onChange={(m) => {
          setMode(m);
          setFrom(null);
        }}
        options={[
          { value: "mover", label: "Mover" },
          { value: "anadir", label: "Añadir lugar" },
          { value: "conectar", label: "Conectar" },
        ]}
      />
      <p className="faint small mp-hint">{hint}</p>

      <div className="mp-frame">
        <div className="mp-tools">
          <button className="icon-btn" aria-label="Acercar" onClick={() => setZoom((z) => Math.min(2.4, Math.round((z + 0.2) * 10) / 10))}>
            <ZoomIn size={18} />
          </button>
          <button className="icon-btn" aria-label="Alejar" onClick={() => setZoom((z) => Math.max(0.4, Math.round((z - 0.2) * 10) / 10))}>
            <ZoomOut size={18} />
          </button>
          <button className="icon-btn" aria-label="Ajustar al ancho" onClick={() => setZoom(Math.max(0.4, (wrapRef.current?.clientWidth ?? 360) / W))}>
            <Maximize2 size={17} />
          </button>
        </div>
        <div className="mp-wrap" ref={wrapRef}>
          <svg
            ref={svgRef}
            className={`mp-canvas ${bible.mapImage ? "img" : "parchment"} mode-${mode}`}
            viewBox={`0 0 ${W} ${H}`}
            style={{ width: W * zoom, height: H * zoom }}
            onClick={(e) => {
              if (mode !== "anadir") return;
              const m = toMap(e);
              addPlaceAt(m.x, m.y);
            }}
          >
            {bible.mapImage && <image href={bible.mapImage} x={0} y={0} width={W} height={H} preserveAspectRatio="xMidYMid slice" />}
            {!bible.mapImage && (
              <g className="mp-grid">
                {Array.from({ length: 9 }, (_, i) => (
                  <line key={`v${i}`} x1={(i + 1) * 100} y1={0} x2={(i + 1) * 100} y2={H} />
                ))}
                {Array.from({ length: 6 }, (_, i) => (
                  <line key={`h${i}`} x1={0} y1={(i + 1) * 100} x2={W} y2={(i + 1) * 100} />
                ))}
              </g>
            )}

            {bible.paths.map((p) => {
              const a = byId.get(p.from);
              const b = byId.get(p.to);
              if (!a || !b) return null;
              const pa = pos(a);
              const pb = pos(b);
              const on = routePaths.has(p.id);
              const mx = (pa.x + pb.x) / 2;
              const my = (pa.y + pb.y) / 2;
              return (
                <g key={p.id} className={`mp-path ${on ? "on" : ""} ${route && !on ? "dim" : ""}`} onClick={(e) => { e.stopPropagation(); setPathId(p.id); }}>
                  <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} className="mp-hit" strokeWidth={22 * k} />
                  <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} className="mp-line" strokeWidth={(on ? 5 : 3) * k} strokeDasharray={p.mode === "barco" || p.mode === "vuelo" || p.mode === "magia" ? `${9 * k} ${7 * k}` : undefined} />
                  <g transform={`translate(${mx},${my})`}>
                    <rect className="mp-tag" x={-34 * k} y={-10 * k} width={68 * k} height={20 * k} rx={10 * k} />
                    <text className="mp-tag-text" textAnchor="middle" dy="0.34em" fontSize={11.5 * k}>
                      <Icon name={TRAVEL_LABEL[p.mode].emoji} /> {fmtKm(pathKm(bible, p))} km
                    </text>
                  </g>
                </g>
              );
            })}

            {places.map((p) => {
              const q = pos(p);
              const on = routePlaces.has(p.id);
              return (
                <g
                  key={p.id}
                  className={`mp-place ${on ? "on" : ""} ${from === p.id ? "from" : ""} ${route && !on ? "dim" : ""}`}
                  transform={`translate(${q.x},${q.y})`}
                  onPointerDown={(e) => placeDown(e, p)}
                  onPointerMove={placeMove}
                  onPointerUp={(e) => placeUp(e, p)}
                  onPointerCancel={() => {
                    info.current = null;
                    setDrag(null);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  role="button"
                  aria-label={p.name || "Lugar sin nombre"}
                >
                  <circle r={21 * k} className="mp-dot" strokeWidth={3 * k} />
                  <text textAnchor="middle" dy="0.36em" fontSize={21 * k} className="mp-emoji">
                    <Icon name={PLACE_EMOJI[p.kind]} />
                  </text>
                  <text textAnchor="middle" y={36 * k} fontSize={14 * k} className="mp-name" strokeWidth={4 * k}>
                    {p.name || "Sin nombre"}
                  </text>
                </g>
              );
            })}
          </svg>
          {!places.length && (
            <div className="mp-empty">
              <b>Tu mapa está vacío</b>
              <span>Elige “Añadir lugar” y toca el lienzo para crear tu primer lugar.</span>
            </div>
          )}
        </div>
      </div>

      <div className="mp-bg-row">
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
        <button className="btn btn-sm btn-outline" onClick={() => fileRef.current?.click()}>
          <ImagePlus size={15} /> {bible.mapImage ? "Cambiar fondo" : "Subir imagen de fondo"}
        </button>
        {bible.mapImage && (
          <button className="btn btn-sm btn-ghost" onClick={() => updateBible(storyId, (b) => ({ ...b, mapImage: null }))}>
            Quitar fondo
          </button>
        )}
        <span className="grow" />
        <label className="mp-scale small">
          100 unidades =
          <input className="input num" type="number" min={1} max={100000} value={bible.kmPer100} onChange={(e) => updateBible(storyId, (b) => ({ ...b, kmPer100: Math.max(1, Number(e.target.value) || 1) }))} />
          km
        </label>
      </div>

      <section className="section">
        <div className="section-title">
          <span>
            <RouteIcon size={15} style={{ verticalAlign: -2 }} /> Calcular viaje
          </span>
        </div>
        {places.length < 2 ? (
          <p className="faint small">Crea al menos dos lugares unidos por un camino para calcular distancias y días de viaje.</p>
        ) : (
          <div className="card-flat mp-trip">
            <div className="bk-row2">
              <select className="input" aria-label="Origen" value={trip.a} onChange={(e) => setTrip({ ...trip, a: e.target.value })}>
                <option value="">Desde…</option>
                {places.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name || "Sin nombre"}
                  </option>
                ))}
              </select>
              <select className="input" aria-label="Destino" value={trip.b} onChange={(e) => setTrip({ ...trip, b: e.target.value })}>
                <option value="">Hasta…</option>
                {places.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name || "Sin nombre"}
                  </option>
                ))}
              </select>
            </div>
            {trip.a && trip.b && (
              <div className="mp-result" aria-live="polite">
                {route ? (
                  route.paths.length === 0 ? (
                    <span>Es el mismo lugar.</span>
                  ) : (
                    <>
                      <b>
                        {fmtKm(route.km)} km · ≈ {fmtDays(route.days)}
                      </b>
                      <span className="faint small">
                        {route.placeIds.map((id) => byId.get(id)?.name || "Sin nombre").join(" → ")}
                      </span>
                      <span className="faint small">{tripModes(route.paths)}</span>
                    </>
                  )
                ) : (
                  <span className="faint">No hay camino que conecte esos dos lugares. Usa “Conectar”.</span>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-title">Lugares ({places.length})</div>
        {!places.length ? (
          <EmptyState emoji="map" title="Aún no hay lugares" text="Crea tu primer lugar: una ciudad, un bosque, una cueva… Luego únelos con caminos." action={<button className="btn btn-primary" onClick={() => addPlaceAt(W / 2, H / 2)}>Añadir primer lugar</button>} />
        ) : (
          <div className="mp-list">
            {places.map((p) => (
              <button key={p.id} className="mp-item" onClick={() => setPlaceId(p.id)}>
                <span className="mp-item-emoji"><Icon name={PLACE_EMOJI[p.kind]} /></span>
                <span className="grow text-left">
                  <b className="ellipsis">{p.name || "Sin nombre"}</b>
                  <span className="faint small">
                    {p.kind}
                    {p.region ? ` · ${p.region}` : ""}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <PlaceSheet storyId={storyId} placeId={placeId} onClose={() => setPlaceId(null)} />
      <PathSheet storyId={storyId} pathId={pathId} onClose={() => setPathId(null)} />
    </>
  );
}

function tripModes(paths: MapPath[]): string {
  const modes = Array.from(new Set(paths.map((p) => p.mode)));
  if (modes.length === 1) return modes[0] === "magia" ? "Viaje mágico: sin tiempo." : `Viaje ${TRAVEL_LABEL[modes[0]].verb} (≈ ${KM_PER_DAY[modes[0]]} km al día).`;
  return `Según el medio de cada tramo: ${modes.map((m) => TRAVEL_LABEL[m].label.toLowerCase()).join(", ")}.`;
}

function PlaceSheet({ storyId, placeId, onClose }: { storyId: string; placeId: string | null; onClose: () => void }) {
  const { bible } = useStoryBible(storyId);
  const [last, setLast] = useState<string | null>(null);
  if (placeId && placeId !== last) setLast(placeId);
  const p = bible.places.find((x) => x.id === (placeId ?? last));
  const upd = (patch: Partial<Place>) => updateBible(storyId, (b) => ({ ...b, places: b.places.map((x) => (x.id === p?.id ? { ...x, ...patch } : x)) }));
  const myPaths = p ? bible.paths.filter((x) => x.from === p.id || x.to === p.id) : [];
  return (
    <Sheet open={!!placeId && !!p} onClose={onClose} height="86dvh" title={p ? p.name || "Nuevo lugar" : ""}>
      {p && (
        <div>
          <Lbl>Nombre</Lbl>
          <input className="input" value={p.name} maxLength={60} autoFocus={!p.name} onChange={(e) => upd({ name: e.target.value })} />
          <Lbl>Tipo</Lbl>
          <div className="chip-row wrap">
            {KINDS.map((kd) => (
              <button key={kd} className={`chip ${p.kind === kd ? "active" : ""}`} onClick={() => upd({ kind: kd })}>
                <Icon name={PLACE_EMOJI[kd]} /> {kd}
              </button>
            ))}
          </div>
          <Lbl>Alias (separados por coma)</Lbl>
          <CsvInput value={p.aliases} onChange={(aliases) => upd({ aliases })} />
          <div className="bk-row2">
            <div>
              <Lbl>Región</Lbl>
              <input className="input" value={p.region} onChange={(e) => upd({ region: e.target.value })} />
            </div>
            <div>
              <Lbl>Clima</Lbl>
              <input className="input" value={p.climate} onChange={(e) => upd({ climate: e.target.value })} />
            </div>
          </div>
          <Lbl>Descripción</Lbl>
          <textarea className="input" rows={4} value={p.description} placeholder="¿Qué se ve, se huele y se oye aquí?" onChange={(e) => upd({ description: e.target.value })} />
          <Lbl>Notas</Lbl>
          <textarea className="input" rows={2} value={p.notes} onChange={(e) => upd({ notes: e.target.value })} />
          {myPaths.length > 0 && (
            <>
              <Lbl>Caminos ({myPaths.length})</Lbl>
              <p className="faint small">
                {myPaths.map((x) => bible.places.find((o) => o.id === (x.from === p.id ? x.to : x.from))?.name || "Sin nombre").join(" · ")}
              </p>
            </>
          )}
          <button
            className="btn btn-danger btn-block"
            style={{ marginTop: 22 }}
            onClick={async () => {
              if (!(await confirmDialog(`¿Eliminar ${p.name || "este lugar"}?`, "También se borran los caminos que parten de él.", "Eliminar", true))) return;
              updateBible(storyId, (b) => ({
                ...b,
                places: b.places.filter((x) => x.id !== p.id),
                paths: b.paths.filter((x) => x.from !== p.id && x.to !== p.id),
                timeline: b.timeline.map((t) => (t.placeId === p.id ? { ...t, placeId: null } : t)),
              }));
              onClose();
            }}
          >
            Eliminar lugar
          </button>
        </div>
      )}
    </Sheet>
  );
}

function PathSheet({ storyId, pathId, onClose }: { storyId: string; pathId: string | null; onClose: () => void }) {
  const { bible } = useStoryBible(storyId);
  const [last, setLast] = useState<string | null>(null);
  if (pathId && pathId !== last) setLast(pathId);
  const p = bible.paths.find((x) => x.id === (pathId ?? last));
  const upd = (patch: Partial<MapPath>) => updateBible(storyId, (b) => ({ ...b, paths: b.paths.map((x) => (x.id === p?.id ? { ...x, ...patch } : x)) }));
  const name = (id: string) => bible.places.find((x) => x.id === id)?.name || "Sin nombre";
  const auto = p ? pathKm({ places: bible.places, kmPer100: bible.kmPer100 }, { ...p, km: null }) : 0;
  return (
    <Sheet open={!!pathId && !!p} onClose={onClose} title={p ? `${name(p.from)} ↔ ${name(p.to)}` : ""}>
      {p && (
        <div>
          <Lbl>Distancia</Lbl>
          <Segmented
            value={p.km === null ? "auto" : "manual"}
            onChange={(v) => upd({ km: v === "auto" ? null : Math.round(auto) })}
            options={[
              { value: "auto", label: "Automática" },
              { value: "manual", label: "Manual" },
            ]}
          />
          {p.km === null ? (
            <p className="faint small" style={{ marginTop: 8 }}>
              Calculada por la escala del mapa: ≈ {fmtKm(auto)} km.
            </p>
          ) : (
            <label className="mp-scale" style={{ marginTop: 10 }}>
              <input className="input num" type="number" min={0} value={p.km} onChange={(e) => upd({ km: Math.max(0, Number(e.target.value) || 0) })} /> km
            </label>
          )}
          <Lbl>Medio de transporte</Lbl>
          <div className="chip-row wrap">
            {MODES.map((m) => (
              <button key={m} className={`chip ${p.mode === m ? "active" : ""}`} onClick={() => upd({ mode: m })}>
                <Icon name={TRAVEL_LABEL[m].emoji} /> {TRAVEL_LABEL[m].label}
              </button>
            ))}
          </div>
          <p className="faint small" style={{ marginTop: 8 }}>
            {p.mode === "magia" ? "Sin tiempo de viaje." : `≈ ${fmtDays(pathKm(bible, p) / KM_PER_DAY[p.mode])} en este tramo.`}
          </p>
          <Lbl>Notas</Lbl>
          <textarea className="input" rows={2} value={p.notes} placeholder="Peligros, peajes, paisaje…" onChange={(e) => upd({ notes: e.target.value })} />
          <button
            className="btn btn-danger btn-block"
            style={{ marginTop: 22 }}
            onClick={() => {
              updateBible(storyId, (b) => ({ ...b, paths: b.paths.filter((x) => x.id !== p.id) }));
              onClose();
            }}
          >
            Eliminar camino
          </button>
        </div>
      )}
    </Sheet>
  );
}
