// Navegación por hash (#/leer/<id>, #/entrenar…) y manejo del botón "atrás"
// de Android para cerrar hojas y diálogos antes de salir de la pantalla.
import { useEffect, useRef, useSyncExternalStore } from "react";

export type Route =
  | { name: "home"; q?: string }
  | { name: "story"; id: string }
  | { name: "chapter"; id: string; index: number }
  | { name: "play"; id: string }
  | { name: "author"; id: string }
  | { name: "genre"; id: string }
  | { name: "shelf"; tab: ShelfTab }
  | { name: "write" }
  | { name: "writeStory"; id: string; tab?: WorkshopTab }
  | { name: "writeChapter"; id: string; chapterId: string }
  | { name: "writeRoute"; id: string; chapterId: string }
  | { name: "writeNode"; id: string; chapterId: string; nodeId: string }
  | { name: "playtest"; id: string; chapterId: string }
  | { name: "me" }
  | { name: "wallet" }
  | { name: "library" }
  | { name: "reader"; bookId: string }
  | { name: "train" }
  | { name: "game"; game: string }
  | { name: "community"; tab: CommunityTab }
  | { name: "profile"; username?: string }
  | { name: "progress" }
  | { name: "settings" }
  | { name: "notebooks" }
  | { name: "notebook"; bookId: string }
  | { name: "readingList" };

export type ShelfTab = "lectia" | "history";

export type WorkshopTab = "capitulos" | "reglas" | "personajes" | "mundo" | "mapa" | "cronologia" | "trama";
export const WORKSHOP_TABS: WorkshopTab[] = ["capitulos", "reglas", "personajes", "mundo", "mapa", "cronologia", "trama"];

export type CommunityTab = "league" | "friends" | "feed";

const COMMUNITY_TABS: Record<string, CommunityTab> = { liga: "league", amigos: "friends", novedades: "feed" };
const COMMUNITY_SLUGS: Record<CommunityTab, string> = { league: "liga", friends: "amigos", feed: "novedades" };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  switch (parts[0]) {
    case "":
    case undefined:
      return { name: "home" };
    case "buscar":
      return { name: "home", q: parts[1] ?? "" };
    case "historia":
      if (!parts[1]) return { name: "home" };
      return parts[2] === "cap" ? { name: "chapter", id: parts[1], index: Math.max(0, Number(parts[3]) || 0) } : { name: "story", id: parts[1] };
    case "jugar":
      return parts[1] ? { name: "play", id: parts[1] } : { name: "home" };
    case "autor":
      return parts[1] ? { name: "author", id: parts[1] } : { name: "home" };
    case "genero":
    case "top":
      return { name: "genre", id: parts[1] ?? "todos" };
    case "biblioteca":
      if (parts[1] === "archivos") return { name: "library" };
      return { name: "shelf", tab: parts[1] === "historial" ? "history" : "lectia" };
    case "escribir":
      if (!parts[1]) return { name: "write" };
      if (parts[2] === "cap" && parts[3]) return { name: "writeChapter", id: parts[1], chapterId: parts[3] };
      if (parts[2] === "ruta" && parts[3]) {
        return parts[4] ? { name: "writeNode", id: parts[1], chapterId: parts[3], nodeId: parts[4] } : { name: "writeRoute", id: parts[1], chapterId: parts[3] };
      }
      if (parts[2] === "probar" && parts[3]) return { name: "playtest", id: parts[1], chapterId: parts[3] };
      if (parts[2] && (WORKSHOP_TABS as string[]).includes(parts[2])) return { name: "writeStory", id: parts[1], tab: parts[2] as WorkshopTab };
      return { name: "writeStory", id: parts[1] };
    case "yo":
      return parts[1] === "dracmas" ? { name: "wallet" } : { name: "me" };
    case "leer":
      return parts[1] ? { name: "reader", bookId: parts[1] } : { name: "library" };
    case "entrenar":
      return parts[1] ? { name: "game", game: parts[1] } : { name: "train" };
    case "comunidad":
      return { name: "community", tab: COMMUNITY_TABS[parts[1]] ?? "league" };
    case "perfil":
      return parts[1] ? { name: "profile", username: parts[1].toLowerCase() } : { name: "profile" };
    case "progreso":
      return { name: "progress" };
    case "ajustes":
      return { name: "settings" };
    case "cuadernos":
      return { name: "notebooks" };
    case "cuaderno":
      return parts[1] ? { name: "notebook", bookId: parts[1] } : { name: "notebooks" };
    case "por-leer":
      return { name: "readingList" };
    default:
      return { name: "home" };
  }
}

export function routeToHash(r: Route): string {
  switch (r.name) {
    case "home":
      return r.q !== undefined ? `#/buscar/${encodeURIComponent(r.q)}` : "#/";
    case "story":
      return `#/historia/${encodeURIComponent(r.id)}`;
    case "chapter":
      return `#/historia/${encodeURIComponent(r.id)}/cap/${r.index}`;
    case "play":
      return `#/jugar/${encodeURIComponent(r.id)}`;
    case "genre":
      return `#/genero/${encodeURIComponent(r.id)}`;
    case "author":
      return `#/autor/${encodeURIComponent(r.id)}`;
    case "shelf":
      return r.tab === "history" ? "#/biblioteca/historial" : "#/biblioteca";
    case "library":
      return "#/biblioteca/archivos";
    case "write":
      return "#/escribir";
    case "writeStory":
      return r.tab ? `#/escribir/${encodeURIComponent(r.id)}/${r.tab}` : `#/escribir/${encodeURIComponent(r.id)}`;
    case "writeRoute":
      return `#/escribir/${encodeURIComponent(r.id)}/ruta/${encodeURIComponent(r.chapterId)}`;
    case "writeNode":
      return `#/escribir/${encodeURIComponent(r.id)}/ruta/${encodeURIComponent(r.chapterId)}/${encodeURIComponent(r.nodeId)}`;
    case "playtest":
      return `#/escribir/${encodeURIComponent(r.id)}/probar/${encodeURIComponent(r.chapterId)}`;
    case "writeChapter":
      return `#/escribir/${encodeURIComponent(r.id)}/cap/${encodeURIComponent(r.chapterId)}`;
    case "me":
      return "#/yo";
    case "wallet":
      return "#/yo/dracmas";
    case "reader":
      return `#/leer/${encodeURIComponent(r.bookId)}`;
    case "train":
      return "#/entrenar";
    case "game":
      return `#/entrenar/${encodeURIComponent(r.game)}`;
    case "community":
      return r.tab === "league" ? "#/comunidad" : `#/comunidad/${COMMUNITY_SLUGS[r.tab]}`;
    case "profile":
      return r.username ? `#/perfil/${encodeURIComponent(r.username)}` : "#/perfil";
    case "progress":
      return "#/progreso";
    case "settings":
      return "#/ajustes";
    case "notebooks":
      return "#/cuadernos";
    case "notebook":
      return `#/cuaderno/${encodeURIComponent(r.bookId)}`;
    case "readingList":
      return "#/por-leer";
    default:
      return "#/";
  }
}

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return parseHash(hash);
}

const isTopLevel = (r: Route) =>
  (r.name === "home" && r.q === undefined) ||
  r.name === "shelf" ||
  r.name === "write" ||
  r.name === "me" ||
  r.name === "library" || r.name === "notebooks" || r.name === "train" || r.name === "community" || r.name === "progress" || r.name === "settings";

/** Navega. Entre pestañas reemplaza el historial; hacia adentro lo apila. */
export function navigate(r: Route, opts: { replace?: boolean } = {}): void {
  const hash = routeToHash(r);
  if (window.location.hash === hash) return;
  const current = parseHash(window.location.hash);
  if (opts.replace || (isTopLevel(r) && isTopLevel(current))) {
    window.history.replaceState(null, "", hash);
  } else {
    window.history.pushState({ campanitaFrom: true }, "", hash);
  }
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

/** Vuelve atrás dentro de la app; si se entró directo, va al destino por defecto. */
export function goBack(fallback: Route = { name: "home" }): void {
  if (window.history.state?.campanitaFrom) window.history.back();
  else navigate(fallback, { replace: true });
}

// --- Pila de "atrás" para hojas y diálogos -----------------------------------

interface BackEntry {
  id: number;
  close: () => void;
}

const stack: BackEntry[] = [];
let nextId = 1;
let ignorePops = 0;

if (typeof window !== "undefined") {
  window.addEventListener("popstate", (e) => {
    if (ignorePops > 0) {
      ignorePops--;
      return;
    }
    // Se cierran las hojas abiertas después de la entrada a la que se volvió.
    const landed = (e.state && e.state.campanitaSheet) || 0;
    for (let i = stack.length - 1; i >= 0; i--) {
      if (stack[i].id > landed) stack.splice(i, 1)[0].close();
    }
  });
}

/**
 * Mientras `open` sea verdadero, el botón "atrás" del teléfono llama a
 * `onClose` en lugar de salir de la pantalla.
 */
export function useBackClose(open: boolean, onClose: () => void): void {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const entry: BackEntry = { id: nextId++, close: () => closeRef.current() };
    stack.push(entry);
    window.history.pushState({ campanitaSheet: entry.id }, "", window.location.href);
    return () => {
      const i = stack.indexOf(entry);
      if (i < 0) return; // ya se cerró con "atrás"
      stack.splice(i, 1);
      // Cerrada desde la interfaz: si su entrada sigue arriba, se quita.
      if (window.history.state?.campanitaSheet === entry.id) {
        ignorePops++;
        window.history.back();
      }
    };
  }, [open]);
}
