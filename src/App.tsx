import { ChartColumn, Dumbbell, Library, NotebookText, Settings, Trophy } from "lucide-react";
import { lazy, Suspense, useEffect } from "react";
import { goBack, navigate, useRoute, type Route } from "./lib/router";
import { useCommunity } from "./community/store";
import { useStore } from "./store/store";
import { ShareHost } from "./ui/community/ShareSheet";
import { ReportHost } from "./ui/community/ReportSheet";
import { DialogHost } from "./ui/components/Dialog";
import { ErrorBoundary } from "./ui/components/ErrorBoundary";
import { BusyOverlay, Celebrations, Toasts } from "./ui/components/Overlays";
import { LegalHost } from "./ui/legal/LegalSheet";
import { LibraryScreen } from "./ui/library/LibraryScreen";
import { openBook } from "./ui/library/useOpenBook";
import { setPendingJump } from "./ui/reader/jump";

// La biblioteca se carga con la app; el resto de pantallas, al entrar en ellas
// (quedan guardadas para usarlas sin conexión).
const ReaderScreen = lazy(() => import("./ui/reader/ReaderScreen").then((m) => ({ default: m.ReaderScreen })));
const TrainScreen = lazy(() => import("./ui/games/TrainScreen").then((m) => ({ default: m.TrainScreen })));
const GameScreen = lazy(() => import("./ui/games/GameScreen").then((m) => ({ default: m.GameScreen })));
const CommunityScreen = lazy(() => import("./ui/community/CommunityScreen").then((m) => ({ default: m.CommunityScreen })));
const ProfileScreen = lazy(() => import("./ui/community/ProfileScreen").then((m) => ({ default: m.ProfileScreen })));
const ProgressScreen = lazy(() => import("./ui/progress/ProgressScreen").then((m) => ({ default: m.ProgressScreen })));
const NotebooksScreen = lazy(() => import("./ui/notebook/NotebooksScreen").then((m) => ({ default: m.NotebooksScreen })));
const NotebookView = lazy(() => import("./ui/notebook/NotebookView").then((m) => ({ default: m.NotebookView })));
const ReadingListScreen = lazy(() => import("./ui/readinglist/ReadingListScreen").then((m) => ({ default: m.ReadingListScreen })));
const SettingsScreen = lazy(() => import("./ui/settings/SettingsScreen").then((m) => ({ default: m.SettingsScreen })));
const LegalScreen = lazy(() => import("./ui/legal/LegalScreen").then((m) => ({ default: m.LegalScreen })));

function ScreenLoading() {
  return (
    <div className="screen-loading" role="status" aria-label="Cargando">
      <div className="spinner" />
    </div>
  );
}

function useAppTheme() {
  const theme = useStore((s) => s.app.theme);
  const accent = useStore((s) => s.app.accent);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const resolved = theme === "system" ? (mq.matches ? "dark" : "light") : theme;
      document.documentElement.dataset.theme = resolved;
      document.documentElement.dataset.accent = accent;
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#0d0f15" : "#f5f2ec");
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme, accent]);
}

const TABS: { route: Route; label: string; icon: React.ReactNode; match: Route["name"][] }[] = [
  { route: { name: "library" }, label: "Biblioteca", icon: <Library size={22} />, match: ["library", "readingList"] },
  { route: { name: "notebooks" }, label: "Cuadernos", icon: <NotebookText size={22} />, match: ["notebooks", "notebook"] },
  { route: { name: "train" }, label: "Entrenar", icon: <Dumbbell size={22} />, match: ["train", "game"] },
  { route: { name: "community", tab: "league" }, label: "Comunidad", icon: <Trophy size={22} />, match: ["community", "profile"] },
  { route: { name: "progress" }, label: "Progreso", icon: <ChartColumn size={22} />, match: ["progress"] },
  { route: { name: "settings" }, label: "Ajustes", icon: <Settings size={22} />, match: ["settings"] },
];

function TabBar({ route }: { route: Route }) {
  const badges = useCommunity((s) => s.badges);
  const pending = badges.requests + badges.posts;
  return (
    <nav className="tabbar" aria-label="Secciones">
      <div className="tabbar-inner">
        {TABS.map((t) => {
          const active = t.match.includes(route.name);
          return (
            <button
              key={t.label}
              className={`tab ${active ? "active" : ""}`}
              aria-current={active ? "page" : undefined}
              onClick={() => {
                if (active && route.name !== "profile") window.scrollTo({ top: 0, behavior: "smooth" });
                else navigate(t.route);
              }}
            >
              <span className="tab-icon">
                {t.icon}
                {t.label === "Comunidad" && pending > 0 && <span className="tab-dot" aria-label={`${pending} novedades`} />}
              </span>
              {t.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function NotebookRoute({ bookId }: { bookId: string }) {
  const exists = useStore((s) => !!s.books[bookId] || !!s.notebooks[bookId]);
  if (!exists) {
    return (
      <div className="screen">
        <div className="empty">
          <h2>Este cuaderno ya no existe</h2>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => navigate({ name: "notebooks" }, { replace: true })}>
              Ver mis cuadernos
            </button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <NotebookView
      bookId={bookId}
      onBack={() => goBack({ name: "notebooks" })}
      onGo={(target) => {
        setPendingJump(bookId, target);
        openBook(bookId);
      }}
    />
  );
}

export function App() {
  const hydrated = useStore((s) => s.hydrated);
  const route = useRoute();
  useAppTheme();

  const routeKey =
    route.name === "profile"
      ? `profile:${route.username ?? ""}`
      : route.name === "community"
        ? `community:${route.tab}`
        : route.name === "legal"
          ? `legal:${route.doc}`
          : route.name;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [routeKey]);

  // Con la app ya lista, se adelanta la carga del lector para abrir libros al instante.
  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => void import("./ui/reader/ReaderScreen").catch(() => undefined), 1500);
    return () => clearTimeout(t);
  }, [hydrated]);

  if (!hydrated) {
    return (
      <div className="splash">
        <img src={`${import.meta.env.BASE_URL}icon-512-v2.png`} alt="Lectia" />
      </div>
    );
  }

  const fullScreen = route.name === "reader" || route.name === "game" || route.name === "notebook" || route.name === "readingList" || route.name === "legal";

  return (
    <div className="app">
      <ErrorBoundary resetKey={routeKey}>
        <Suspense fallback={<ScreenLoading />}>
          {route.name === "library" && <LibraryScreen />}
          {route.name === "reader" && <ReaderScreen key={route.bookId} bookId={route.bookId} />}
          {route.name === "train" && <TrainScreen />}
          {route.name === "game" && <GameScreen key={route.game} game={route.game} />}
          {route.name === "community" && <CommunityScreen tab={route.tab} />}
          {route.name === "profile" && <ProfileScreen key={route.username ?? ""} username={route.username} />}
          {route.name === "progress" && <ProgressScreen />}
          {route.name === "notebooks" && <NotebooksScreen />}
          {route.name === "notebook" && <NotebookRoute key={route.bookId} bookId={route.bookId} />}
          {route.name === "readingList" && <ReadingListScreen />}
          {route.name === "settings" && <SettingsScreen />}
          {route.name === "legal" && <LegalScreen doc={route.doc} />}
        </Suspense>
      </ErrorBoundary>
      {!fullScreen && <TabBar route={route} />}
      <Toasts high={fullScreen} />
      <Celebrations />
      <BusyOverlay />
      <ShareHost />
      <ReportHost />
      <LegalHost />
      <DialogHost />
    </div>
  );
}
