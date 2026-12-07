// Perfil con dinámica de rol: clase, estadísticas en radar (lector y
// escritor), Dracmas, colecciones, seguidos y accesos a comunidad y ajustes.
import { ArrowLeft, BarChart3, Check, ChevronRight, Info, Pencil, Settings, Trophy, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { goBack, navigate } from "../../lib/router";
import { formatRelative } from "../../lib/util";
import { AUTHORS, DRACMA_PACKS, SEED_STORIES } from "../../platform/seed";
import { readerStats, roleClass, writerStats, type StatAxis } from "../../platform/stats";
import {
  authorOf,
  becomeWriter,
  createAccount,
  deleteCollection,
  measuredWpm,
  recharge,
  sampleCollections,
  storiesMap,
  toggleFollow,
  updateAccount,
  updateCollection,
  usePlatform,
  writerInput,
} from "../../platform/store";
import type { AccountRole, Collection } from "../../platform/types";
import { useStore } from "../../store/store";
import { toast } from "../../store/ui";
import { hashPassword, MIN_PASSWORD, passwordProblem, verifyPassword } from "../../platform/security";
import { Sheet } from "../components/Sheet";
import { Segmented, Switch } from "../components/controls";
import { DonateSheet } from "./StoryScreen";
import { compact, DracmaAmount, DracmaIcon, Radar, StoryCard, UserAvatar } from "./parts";
import { AVATAR_ICONS, Icon } from "../icons";

const AVATARS = AVATAR_ICONS;
const COLORS = ["#f2b544", "#9b8cff", "#ff7aa2", "#45d0c1", "#6aa8ff", "#4fd68a", "#ff9f43", "#ff6b6b"];

function useReaderAxes(): StatAxis[] {
  const state = usePlatform();
  const local = useStore((s) => s.progress);
  return useMemo(() => {
    const samples = local.wpmHistory.slice(-5).map((w) => w.wpm);
    const localWpm = samples.length ? samples.reduce((a, b) => a + b, 0) / samples.length : 0;
    const appWpm = measuredWpm(state);
    const wpm = appWpm && localWpm ? (appWpm + localWpm) / 2 : appWpm || localWpm;
    const interactions: Record<string, number> = {};
    for (const c of state.comments) interactions[c.storyId] = (interactions[c.storyId] ?? 0) + 1;
    const map = storiesMap(state);
    for (const chId of state.likedChapters) {
      const st = Object.values(map).find((s) => s.chapters.some((c) => c.id === chId));
      if (st) interactions[st.id] = (interactions[st.id] ?? 0) + 1;
    }
    const age = state.account?.birthYear ? new Date().getFullYear() - state.account.birthYear : null;
    return readerStats({
      age,
      wpm,
      progress: Object.values(state.progress),
      stories: map,
      likedStories: state.likedStories,
      commentsWritten: state.comments.length,
      interactions,
      following: state.following.length,
      donations: state.txs.filter((t) => t.kind === "donation").length,
      localFinished: local.booksFinished,
    });
  }, [state, local]);
}

export function MeScreen() {
  const account = usePlatform((s) => s.account);
  if (!account) return <AccountSetup />;
  return <MyProfile />;
}

function AccountSetup() {
  const [role, setRole] = useState<AccountRole>("reader");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [birth, setBirth] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [creating, setCreating] = useState(false);
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [color, setColor] = useState(COLORS[0]);
  const year = Number(birth);
  const validYear = !birth || (year > 1900 && year <= new Date().getFullYear() - 5);
  return (
    <div className="screen me-setup">
      <header className="screen-header">
        <div>
          <div className="eyebrow">Únete a la comunidad</div>
          <h1 className="screen-title">Crea tu perfil</h1>
        </div>
      </header>
      <div className="role-pick">
        {(
          [
            ["reader", "library", "Lector", "Lee, comenta, sigue autores y apoya tus historias favoritas."],
            ["writer", "pen-line", "Escritor", "Todo lo del lector, y además publica tus novelas y bookgames."],
          ] as const
        ).map(([r, e, t, d]) => (
          <button key={r} className={`role-card ${role === r ? "on" : ""}`} onClick={() => setRole(r)}>
            <span className="role-emoji">{e}</span>
            <b>{t}</b>
            <span className="faint small">{d}</span>
            {role === r && <Check size={18} className="role-check" />}
          </button>
        ))}
      </div>
      <p className="faint small">Si empiezas como lector, puedes pasarte a escritor cuando quieras.</p>

      <div className="setup-avatar">
        <UserAvatar avatar={avatar} color={color} size={72} />
        <div className="grow">
          <div className="emoji-row">
            {AVATARS.map((a) => (
              <button key={a} className={avatar === a ? "on" : ""} onClick={() => setAvatar(a)}>
                <Icon name={a} />
              </button>
            ))}
          </div>
          <div className="palette-row">
            {COLORS.map((c) => (
              <button key={c} className={`palette ${color === c ? "on" : ""}`} style={{ background: c }} onClick={() => setColor(c)} aria-label="Color" />
            ))}
          </div>
        </div>
      </div>
      <label className="field-label">Nombre</label>
      <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Cómo quieres que te vean" />
      <label className="field-label">Usuario</label>
      <input className="input" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ""))} maxLength={24} placeholder="tu_usuario" />
      <label className="field-label">Año de nacimiento (opcional)</label>
      <input className="input" inputMode="numeric" value={birth} onChange={(e) => setBirth(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="2004" />
      <p className="faint small">Solo se usa para comparar tu velocidad de lectura con la de tu edad. No se muestra.</p>
      <label className="field-label">Contraseña</label>
      <input className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder={`Mínimo ${MIN_PASSWORD} caracteres`} />
      <label className="field-label">Repite la contraseña</label>
      <input className="input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      {pw && pw2 && passwordProblem(pw, pw2) && <p className="guard-error">{passwordProblem(pw, pw2)}</p>}
      <p className="faint small">Se te pedirá para confirmar acciones que no se pueden deshacer, como borrar capítulos o historias.</p>
      <button
        className="btn btn-primary btn-block"
        style={{ marginTop: 18 }}
        disabled={!name.trim() || username.length < 3 || !validYear || !!passwordProblem(pw, pw2) || creating}
        onClick={async () => {
          setCreating(true);
          try {
            createAccount({ name, username, role, birthYear: birth ? year : null, avatar, color, password: await hashPassword(pw) });
          } finally {
            setCreating(false);
          }
        }}
      >
        Crear cuenta de {role === "writer" ? "escritor" : "lector"}
      </button>
    </div>
  );
}

function MyProfile() {
  const state = usePlatform();
  const account = state.account!;
  const writer = account.role === "writer";
  const [view, setView] = useState<"reader" | "writer">(writer ? "writer" : "reader");
  const [editing, setEditing] = useState(false);
  const readerAxes = useReaderAxes();
  const writerAxes = useMemo(() => writerStats(writerInput(account.id, state)), [account.id, state]);
  const axes = view === "writer" && writer ? writerAxes : readerAxes;
  const cls = roleClass(axes, view === "writer");
  const published = state.myStories.filter((s) => !s.draft);
  const map = storiesMap(state);

  return (
    <div className="screen me">
      <header className="me-top">
        <span className="eyebrow">Perfil</span>
        <button className="icon-btn" aria-label="Ajustes" onClick={() => navigate({ name: "settings" })}>
          <Settings size={21} />
        </button>
      </header>

      <div className="me-card" style={{ ["--av" as string]: account.color }}>
        <UserAvatar avatar={account.avatar} color={account.color} size={84} />
        <h1 className="me-name">{account.name}</h1>
        <div className="faint">@{account.username}</div>
        <div className="me-badges">
          <span className={`role-badge ${account.role}`}>{writer ? <><Icon name="pen-line" size={13} /> Escritor</> : <><Icon name="library" size={13} /> Lector</>}</span>
          <span className="class-badge">
            <Icon name={cls.emoji} /> {cls.name} · Poder {cls.power}
          </span>
        </div>
        {account.bio && <p className="me-bio">{account.bio}</p>}
        <div className="me-counts">
          <div>
            <b>{published.length}</b>
            <span>Obras</span>
          </div>
          <div>
            <b>{state.collections.length}</b>
            <span>Colecciones</span>
          </div>
          <div>
            <b>0</b>
            <span>Seguidores</span>
          </div>
          <div>
            <b>{state.following.length}</b>
            <span>Siguiendo</span>
          </div>
        </div>
        <div className="me-card-actions">
          <button className="btn btn-sm btn-outline" onClick={() => setEditing(true)}>
            <Pencil size={14} /> Editar perfil
          </button>
          {!writer && (
            <button className="btn btn-sm btn-primary" onClick={becomeWriter}>
              <Icon name="pen-line" size={15} /> Pasar a escritor
            </button>
          )}
        </div>
      </div>

      <button className="wallet-card" onClick={() => navigate({ name: "wallet" })}>
        <DracmaIcon size={34} />
        <span className="grow">
          <span className="eyebrow">Tus Dracmas</span>
          <b className="wallet-balance">{state.balance.toLocaleString("es")}</b>
        </span>
        <span className="btn btn-sm btn-primary">Recargar</span>
      </button>

      <section className="section stats-section">
        <div className="section-title">Estadísticas</div>
        {writer && (
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: "writer", label: <><Icon name="pen-line" size={14} /> Escritor</> },
              { value: "reader", label: <><Icon name="library" size={14} /> Lector</> },
            ]}
          />
        )}
        <div className="radar-wrap">
          <Radar axes={axes} color={account.color} />
        </div>
        <div className="stat-list">
          {axes.map((a) => (
            <div key={a.id} className="stat-row">
              <span className="stat-name">{a.label}</span>
              <span className="stat-bar">
                <span style={{ width: `${a.value}%`, background: account.color }} />
              </span>
              <b>{a.value}</b>
              <span className="stat-hint">
                <Info size={12} /> {a.hint}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-title">
          Logros <Trophy size={15} />
        </div>
        <div className="card-flat achievements-soon">
          <span><Icon name="trophy" size={18} /></span>
          <div>
            <b>Muy pronto</b>
            <div className="faint small">Aquí aparecerán tus logros de Lectia.</div>
          </div>
        </div>
      </section>

      <CollectionsSection collections={state.collections} editable mapIds={(ids) => ids.map((i) => map[i]).filter(Boolean)} />

      {state.following.length > 0 && (
        <section className="section">
          <div className="section-title">Siguiendo</div>
          <div className="author-strip">
            {state.following.map((id) => {
              const a = AUTHORS.find((x) => x.id === id);
              return a ? (
                <button key={id} className="author-chip" onClick={() => navigate({ name: "author", id })}>
                  <UserAvatar avatar={a.avatar} color={a.color} size={52} />
                  <span>{a.name.split(" ")[0]}</span>
                </button>
              ) : null;
            })}
          </div>
        </section>
      )}

      <section className="section">
        <div className="list card-flat">
          <button className="list-item" onClick={() => navigate({ name: "community", tab: "league" })}>
            <span className="li-icon">
              <Users size={19} />
            </span>
            <span className="li-main">
              <div className="li-title">Comunidad</div>
              <div className="li-sub">Ligas, amigos y novedades</div>
            </span>
            <ChevronRight size={18} className="faint" />
          </button>
          <button className="list-item" onClick={() => navigate({ name: "progress" })}>
            <span className="li-icon">
              <BarChart3 size={19} />
            </span>
            <span className="li-main">
              <div className="li-title">Progreso de lectura</div>
              <div className="li-sub">Racha, nivel, metas y récords</div>
            </span>
            <ChevronRight size={18} className="faint" />
          </button>
          <button className="list-item" onClick={() => navigate({ name: "settings" })}>
            <span className="li-icon">
              <Settings size={19} />
            </span>
            <span className="li-main">
              <div className="li-title">Ajustes</div>
              <div className="li-sub">Tema, respaldo y más</div>
            </span>
            <ChevronRight size={18} className="faint" />
          </button>
        </div>
      </section>

      <EditProfileSheet open={editing} onClose={() => setEditing(false)} />
    </div>
  );
}

function EditProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const account = usePlatform((s) => s.account)!;
  const [name, setName] = useState(account.name);
  const [bio, setBio] = useState(account.bio);
  const [avatar, setAvatar] = useState(account.avatar);
  const [color, setColor] = useState(account.color);
  const [birth, setBirth] = useState(account.birthYear ? String(account.birthYear) : "");
  return (
    <Sheet open={open} onClose={onClose} title="Editar perfil">
      <div className="setup-avatar">
        <UserAvatar avatar={avatar} color={color} size={64} />
        <div className="grow">
          <div className="emoji-row">
            {AVATARS.map((a) => (
              <button key={a} className={avatar === a ? "on" : ""} onClick={() => setAvatar(a)}>
                <Icon name={a} />
              </button>
            ))}
          </div>
          <div className="palette-row">
            {COLORS.map((c) => (
              <button key={c} className={`palette ${color === c ? "on" : ""}`} style={{ background: c }} onClick={() => setColor(c)} aria-label="Color" />
            ))}
          </div>
        </div>
      </div>
      <label className="field-label">Nombre</label>
      <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
      <label className="field-label">Sobre ti</label>
      <textarea className="input" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={200} placeholder="Pulsa aquí para añadir una descripción sobre ti" />
      <label className="field-label">Año de nacimiento</label>
      <input className="input" inputMode="numeric" value={birth} onChange={(e) => setBirth(e.target.value.replace(/\D/g, "").slice(0, 4))} />
      <button
        className="btn btn-primary btn-block"
        style={{ marginTop: 16 }}
        disabled={!name.trim()}
        onClick={() => {
          const y = Number(birth);
          updateAccount({ name: name.trim(), bio: bio.trim(), avatar, color, birthYear: y > 1900 ? y : null });
          onClose();
        }}
      >
        Guardar
      </button>
      <PasswordSection />
    </Sheet>
  );
}

/** Crear o cambiar la contraseña de la cuenta (pide la actual si ya existe). */
function PasswordSection() {
  const record = usePlatform((s) => s.account?.password);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const reset = () => {
    setOpen(false);
    setCurrent("");
    setPw("");
    setPw2("");
    setError(null);
  };
  if (!open) {
    return (
      <button className="btn btn-ghost btn-block" style={{ marginTop: 8 }} onClick={() => setOpen(true)}>
        <Icon name="lock" size={15} /> {record ? "Cambiar contraseña" : "Crear contraseña"}
      </button>
    );
  }
  return (
    <form
      className="card-flat"
      style={{ marginTop: 14, padding: 14 }}
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        if (record && !(await verifyPassword(current, record))) return setError("La contraseña actual no es correcta");
        const problem = passwordProblem(pw, pw2);
        if (problem) return setError(problem);
        updateAccount({ password: await hashPassword(pw) });
        toast("Contraseña guardada", { tone: "success" });
        reset();
      }}
    >
      {record && (
        <>
          <label className="field-label">Contraseña actual</label>
          <input className="input" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </>
      )}
      <label className="field-label">Nueva contraseña</label>
      <input className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      <label className="field-label">Repite la nueva contraseña</label>
      <input className="input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      {error && <p className="guard-error">{error}</p>}
      <div className="guard-actions">
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={!pw || !pw2}>
          Guardar contraseña
        </button>
      </div>
    </form>
  );
}

function CollectionsSection({ collections, editable, mapIds }: { collections: Collection[]; editable?: boolean; mapIds: (ids: string[]) => ReturnType<typeof storiesMap>[string][] }) {
  const [open, setOpen] = useState<Collection | null>(null);
  const visible = editable ? collections : collections.filter((c) => c.public);
  if (!visible.length) return null;
  return (
    <section className="section">
      <div className="section-title">Colecciones</div>
      <div className="collections">
        {visible.map((c) => {
          const stories = mapIds(c.storyIds);
          return (
            <button key={c.id} className="collection" onClick={() => setOpen(c)}>
              <span className="collection-stack">
                {stories.slice(0, 3).map((s, i) => (
                  <span key={s.id} style={{ background: `linear-gradient(160deg, ${s.cover.from}, ${s.cover.to})`, zIndex: 3 - i, transform: `translateX(${i * 14}px) rotate(${i * 4}deg)` }}>
                    <Icon name={s.cover.emoji} />
                  </span>
                ))}
              </span>
              <b className="ellipsis">{c.name}</b>
              <span className="faint small">
                {stories.length} historias{editable ? ` · ${c.public ? "pública" : "privada"}` : ""}
              </span>
            </button>
          );
        })}
      </div>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.name}>
        {open && (
          <>
            {editable && (
              <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
                <span>Visible en tu perfil</span>
                <Switch
                  on={open.public}
                  onChange={(v) => {
                    updateCollection(open.id, { public: v });
                    setOpen({ ...open, public: v });
                  }}
                />
              </div>
            )}
            <div className="carousel-track wrap">
              {mapIds(open.storyIds).map((s) => (
                <StoryCard key={s.id} story={s} />
              ))}
            </div>
            {editable && (
              <button
                className="btn btn-danger btn-block"
                style={{ marginTop: 14 }}
                onClick={() => {
                  deleteCollection(open.id);
                  setOpen(null);
                }}
              >
                Eliminar colección
              </button>
            )}
          </>
        )}
      </Sheet>
    </section>
  );
}

export function AuthorScreen({ id }: { id: string }) {
  const state = usePlatform();
  const author = authorOf(id, state);
  const [gift, setGift] = useState(false);
  const axes = useMemo(() => writerStats(writerInput(id, state)), [id, state]);
  if (!author) {
    return (
      <div className="screen">
        <div className="empty">
          <h2>Perfil no encontrado</h2>
        </div>
      </div>
    );
  }
  const cls = roleClass(axes, true);
  const stories = SEED_STORIES.filter((s) => s.authorId === id);
  const following = state.following.includes(id);
  const map = storiesMap(state);
  return (
    <div className="screen me author">
      <header className="me-top">
        <button className="icon-btn" aria-label="Volver" onClick={() => goBack({ name: "home" })}>
          <ArrowLeft size={22} />
        </button>
      </header>
      <div className="me-card" style={{ ["--av" as string]: author.color }}>
        <UserAvatar avatar={author.avatar} color={author.color} size={84} />
        <h1 className="me-name">{author.name}</h1>
        <div className="faint">@{author.username}</div>
        <div className="me-badges">
          <span className="role-badge writer"><Icon name="pen-line" size={13} /> Escritor</span>
          <span className="class-badge">
            <Icon name={cls.emoji} /> {cls.name} · Poder {cls.power}
          </span>
        </div>
        <p className="me-bio">{author.bio}</p>
        <div className="me-counts">
          <div>
            <b>{stories.length}</b>
            <span>Obras</span>
          </div>
          <div>
            <b>{compact(author.followers + (following ? 1 : 0))}</b>
            <span>Seguidores</span>
          </div>
          <div>
            <b>{compact(author.following)}</b>
            <span>Siguiendo</span>
          </div>
        </div>
        <div className="me-card-actions">
          <button className={`btn btn-sm ${following ? "btn-ghost" : "btn-primary"}`} onClick={() => toggleFollow(id)}>
            {following ? "✓ Siguiendo" : "Seguir"}
          </button>
          <button className="btn btn-sm btn-outline" onClick={() => setGift(true)}>
            <DracmaIcon size={14} /> Donar
          </button>
        </div>
      </div>

      <section className="section stats-section">
        <div className="section-title">Estadísticas de escritor</div>
        <div className="radar-wrap">
          <Radar axes={axes} color={author.color} />
        </div>
      </section>

      <section className="section">
        <div className="section-title">Historias de {author.name.split(" ")[0]}</div>
        <div className="carousel-track wrap">
          {stories.map((s) => (
            <StoryCard key={s.id} story={s} />
          ))}
        </div>
      </section>

      <CollectionsSection collections={sampleCollections(id)} mapIds={(ids) => ids.map((i) => map[i]).filter(Boolean)} />
      <DonateSheet open={gift} onClose={() => setGift(false)} authorId={id} />
    </div>
  );
}

export function WalletScreen() {
  const state = usePlatform();
  const [confirm, setConfirm] = useState<(typeof DRACMA_PACKS)[number] | null>(null);
  return (
    <div className="screen wallet">
      <header className="sub-header">
        <button className="icon-btn" aria-label="Volver" onClick={() => goBack({ name: "me" })}>
          <ArrowLeft size={22} />
        </button>
        <span className="grow">Dracmas</span>
      </header>
      <div className="wallet-hero">
        <DracmaIcon size={54} />
        <div className="wallet-big">{state.balance.toLocaleString("es")}</div>
        <div className="faint">Dracmas disponibles</div>
        <p className="faint small">Úsalas para desbloquear capítulos y libros completos, y para apoyar a tus escritores favoritos.</p>
      </div>
      {!state.account && (
        <button className="btn btn-primary btn-block" onClick={() => navigate({ name: "me" })}>
          Crea tu cuenta para recargar
        </button>
      )}
      <div className="section-title" style={{ marginTop: 20 }}>
        Recargar
      </div>
      <div className="packs">
        {DRACMA_PACKS.map((p) => (
          <button key={p.id} className="pack" disabled={!state.account} onClick={() => setConfirm(p)}>
            <DracmaIcon size={28} />
            <b>{p.dracmas.toLocaleString("es")}</b>
            {p.bonus > 0 && <span className="pack-bonus">+{p.bonus} de regalo</span>}
            <span className="pack-price">{p.price}</span>
          </button>
        ))}
      </div>
      <p className="faint small">Equivalencia base: US$ 1 ≈ 100 Dracmas. Los paquetes grandes traen Dracmas de regalo.</p>

      <div className="section-title" style={{ marginTop: 22 }}>
        Movimientos
      </div>
      <div className="tx-list">
        {state.txs.map((t) => (
          <div key={t.id} className="tx">
            <span className="grow">
              <span className="ellipsis">{t.label}</span>
              <span className="faint small">{formatRelative(t.at)}</span>
            </span>
            <b className={t.amount >= 0 ? "pos" : "neg"}>
              {t.amount >= 0 ? "+" : ""}
              {t.amount}
            </b>
          </div>
        ))}
        {!state.txs.length && <p className="faint">Todavía no hay movimientos.</p>}
      </div>

      <Sheet open={!!confirm} onClose={() => setConfirm(null)} title="Confirmar recarga">
        {confirm && (
          <>
            <p>
              Vas a recargar <DracmaAmount value={confirm.dracmas + confirm.bonus} /> por <b>{confirm.price}</b>.
            </p>
            <p className="faint small">Modo de prueba: todavía no hay una pasarela de pago conectada, así que no se cobra dinero real.</p>
            <button
              className="btn btn-primary btn-block"
              onClick={() => {
                recharge(confirm.dracmas + confirm.bonus, confirm.price);
                setConfirm(null);
              }}
            >
              Pagar {confirm.price}
            </button>
          </>
        )}
      </Sheet>
    </div>
  );
}
