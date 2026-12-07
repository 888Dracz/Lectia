import { Dumbbell, House, Library, PenLine, UserRound } from "lucide-react";
import { useEffect } from "react";
import { goBack, navigate, useRoute, type Route } from "./lib/router";
import { useCommunity } from "./community/store";
import { useStore } from "./store/store";
import { CommunityScreen } from "./ui/community/CommunityScreen";
import { ProfileScreen } from "./ui/community/ProfileScreen";
import { ShareHost } from "./ui/community/ShareSheet";
import { DialogHost } from "./ui/components/Dialog";
import { PasswordGuardHost } from "./ui/platform/PasswordGuard";
import { useAuth } from "./platform/auth";
import { AuthFlow, RecoveryCodeScreen } from "./ui/auth/AuthFlow";
import { BusyOverlay, Celebrations, Toasts } from "./ui/components/Overlays";
import { GameScreen } from "./ui/games/GameScreen";
import { TrainScreen } from "./ui/games/TrainScreen";
import { LibraryScreen } from "./ui/library/LibraryScreen";
import { openBook } from "./ui/library/useOpenBook";
import { NotebooksScreen } from "./ui/notebook/NotebooksScreen";
import { NotebookView } from "./ui/notebook/NotebookView";
import { setPendingJump } from "./ui/reader/jump";
import { ReadingListScreen } from "./ui/readinglist/ReadingListScreen";
import { ProgressScreen } from "./ui/progress/ProgressScreen";
import { ReaderScreen } from "./ui/reader/ReaderScreen";
import { SettingsScreen } from "./ui/settings/SettingsScreen";
import { BookgamePlayer } from "./ui/platform/BookgamePlayer";
import { storyById } from "./platform/store";
import { openStoryInReader } from "./books/lectia";
import { HomeScreen } from "./ui/platform/HomeScreen";
import { GenreScreen } from "./ui/platform/GenreScreen";
import { AuthorScreen, MeScreen, WalletScreen } from "./ui/platform/ProfileScreens";
import { ShelfScreen } from "./ui/platform/ShelfScreen";
import { StoryScreen } from "./ui/platform/StoryScreen";
import { ChapterEditor, WriteScreen } from "./ui/platform/WriteScreens";
import { NodeEditor } from "./ui/platform/workshop/NodeEditor";
import { PlaytestScreen } from "./ui/platform/workshop/PlaytestScreen";
import { RouteScreen } from "./ui/platform/workshop/RouteScreen";
import { WorkshopScreen } from "./ui/platform/workshop/WorkshopScreen";
import { usePlatform } from "./platform/store";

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
  { route: { name: "home" }, label: "Inicio", icon: <House size={22} />, match: ["home", "story", "author", "genre"] },
  { route: { name: "train" }, label: "Juegos", icon: <Dumbbell size={22} />, match: ["train", "game"] },
  { route: { name: "shelf", tab: "lectia" }, label: "Biblioteca", icon: <Library size={22} />, match: ["shelf", "library", "readingList", "notebooks", "notebook"] },
  { route: { name: "write" }, label: "Tus historias", icon: <PenLine size={22} />, match: ["write", "writeStory", "writeChapter", "writeRoute", "writeNode", "playtest"] },
  { route: { name: "me" }, label: "Perfil", icon: <UserRound size={22} />, match: ["me", "wallet", "community", "profile", "progress", "settings"] },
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
                if (active && t.route.name === route.name) window.scrollTo({ top: 0, behavior: "smooth" });
                else navigate(t.route);
              }}
            >
              <span className="tab-icon">
                {t.icon}
                {t.label === "Perfil" && pending > 0 && <span className="tab-dot" aria-label={`${pending} novedades`} />}
              </span>
              {t.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/** Los capítulos de Lectia se leen en el lector principal: los enlaces antiguos redirigen. */
function ChapterRedirect({ id, index }: { id: string; index: number }) {
  useEffect(() => {
    const story = storyById(id);
    if (!story || !story.chapters.length) {
      navigate({ name: "story", id }, { replace: true });
      return;
    }
    void openStoryInReader(story, index, 0, true);
  }, [id, index]);
  return <div className="splash"><span className="spinner" /></div>;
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
  const storeReady = useStore((s) => s.hydrated);
  const platformReady = usePlatform((s) => s.hydrated);
  const hydrated = storeReady && platformReady;
  const session = useAuth((s) => s.session);
  // Sin sesión y sin haber elegido explorar sin cuenta: pantalla de bienvenida.
  const needsAuth = !session.id && !session.guest;
  const route = useRoute();
  useAppTheme();

  const routeKey = "id" in route ? `${route.name}:${route.id}:${"index" in route ? route.index : ""}` : route.name === "profile" ? `profile:${route.username ?? ""}` : route.name === "community" ? `community:${route.tab}` : route.name;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [routeKey]);

  if (!hydrated) {
    return (
      <div className="splash">
        <img src={`${import.meta.env.BASE_URL}icon-512-v2.png`} alt="Lectia" />
      </div>
    );
  }

  const fullScreen =
    route.name === "reader" ||
    route.name === "game" ||
    route.name === "notebook" ||
    route.name === "readingList" ||
    route.name === "chapter" ||
    route.name === "play" ||
    route.name === "writeChapter" ||
    route.name === "writeRoute" ||
    route.name === "writeNode" ||
    route.name === "playtest";

  return (
    <div className="app">
      {route.name === "home" && <HomeScreen q={route.q} />}
      {route.name === "story" && <StoryScreen key={route.id} id={route.id} />}
      {route.name === "chapter" && <ChapterRedirect key={`${route.id}-${route.index}`} id={route.id} index={route.index} />}
      {route.name === "play" && <BookgamePlayer key={route.id} id={route.id} />}
      {route.name === "genre" && <GenreScreen key={route.id} id={route.id} />}
      {route.name === "author" && <AuthorScreen key={route.id} id={route.id} />}
      {route.name === "shelf" && <ShelfScreen tab={route.tab} />}
      {route.name === "write" && <WriteScreen />}
      {route.name === "writeStory" && <WorkshopScreen key={route.id} id={route.id} tab={route.tab} />}
      {route.name === "writeRoute" && <RouteScreen key={`${route.id}-${route.chapterId}`} id={route.id} chapterId={route.chapterId} />}
      {route.name === "writeNode" && <NodeEditor key={`${route.id}-${route.chapterId}-${route.nodeId}`} id={route.id} chapterId={route.chapterId} nodeId={route.nodeId} />}
      {route.name === "playtest" && <PlaytestScreen key={`${route.id}-${route.chapterId}`} id={route.id} chapterId={route.chapterId} />}
      {route.name === "writeChapter" && <ChapterEditor key={`${route.id}-${route.chapterId}`} id={route.id} chapterId={route.chapterId} />}
      {route.name === "me" && <MeScreen />}
      {route.name === "wallet" && <WalletScreen />}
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
      {!fullScreen && <TabBar route={route} />}
      <Toasts high={fullScreen} />
      <Celebrations />
      <BusyOverlay />
      <ShareHost />
      {needsAuth && <AuthFlow gate />}
      <RecoveryCodeScreen />
      <DialogHost />
      <PasswordGuardHost />
    </div>
  );
}
