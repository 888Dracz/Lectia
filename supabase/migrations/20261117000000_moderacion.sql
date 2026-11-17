-- Lectia · Comunidad: moderación
-- Bloquear personas, reportar perfiles o novedades y suspender cuentas.
-- Hace falta para publicar la app en Google Play (política de contenido
-- generado por usuarios): cualquiera puede reportar y bloquear desde la app,
-- y quien administra el proyecto revisa los reportes (ver supabase/README.md).
--
-- Se aplica después de 20261006000000_comunidad.sql y puede repetirse.

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

-- Suspensión de una cuenta (la pone quien modera, desde el panel de Supabase).
alter table public.profiles add column if not exists suspended_at timestamptz;
alter table public.profiles add column if not exists suspended_reason text not null default '';
-- Crear el perfil implica aceptar los términos y las normas de la comunidad.
alter table public.profiles add column if not exists terms_accepted_at timestamptz not null default now();

-- Novedad oculta por moderación (o sola, al juntar varios reportes).
alter table public.posts add column if not exists hidden_at timestamptz;

create table if not exists public.blocks (
  blocker uuid not null references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  constraint blocks_not_self check (blocker <> blocked)
);
create index if not exists blocks_blocked on public.blocks (blocked);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  -- Se conserva el reporte aunque quien reportó borre su cuenta.
  reporter uuid references public.profiles (id) on delete set null,
  target_user uuid not null references public.profiles (id) on delete cascade,
  post_id uuid references public.posts (id) on delete set null,
  reason text not null check (reason in ('spam', 'ofensivo', 'acoso', 'sexual', 'suplantacion', 'derechos', 'otro')),
  details text not null default '' check (char_length(details) <= 500),
  -- Copia de lo reportado, por si se edita o se borra antes de revisarlo.
  snapshot jsonb not null default '{}',
  status text not null default 'abierto' check (status in ('abierto', 'resuelto', 'descartado')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists reports_status_created on public.reports (status, created_at desc);
create index if not exists reports_target on public.reports (target_user);
create index if not exists reports_post on public.reports (post_id);

alter table public.blocks enable row level security;
alter table public.reports enable row level security;
revoke all on public.blocks, public.reports from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Utilidades internas
-- ---------------------------------------------------------------------------

-- Alguno de los dos bloqueó al otro.
create or replace function public.is_blocked(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from blocks
    where (blocker = a and blocked = b) or (blocker = b and blocked = a)
  )
$$;

-- Una cuenta suspendida no puede usar la comunidad.
create or replace function public.require_profile()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := require_user();
  v_suspended timestamptz;
  v_found boolean;
begin
  select true, suspended_at into v_found, v_suspended from profiles where id = uid;
  if v_found is not true then
    raise exception 'Primero crea tu perfil' using errcode = 'P0002';
  end if;
  if v_suspended is not null then
    raise exception 'Tu cuenta está suspendida por incumplir las normas de la comunidad' using errcode = '42501';
  end if;
  return uid;
end
$$;

-- ---------------------------------------------------------------------------
-- Perfiles y búsqueda: sin personas bloqueadas ni suspendidas
-- ---------------------------------------------------------------------------

create or replace function public.get_profile(p_username text, p_today date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := require_user();
  pr profiles;
  f friendships;
  rel text := 'none';
  since date;
begin
  select * into pr from profiles where username = lower(btrim(p_username));
  if not found then
    return null;
  end if;
  if pr.id = uid then
    rel := 'self';
  else
    -- Quien te bloqueó (o está suspendido) no aparece.
    if pr.suspended_at is not null or exists (select 1 from blocks where blocker = pr.id and blocked = uid) then
      return null;
    end if;
    if exists (select 1 from blocks where blocker = uid and blocked = pr.id) then
      -- A quien bloqueaste solo se le ve lo mínimo, para poder desbloquear.
      return jsonb_build_object(
        'id', pr.id, 'username', pr.username, 'display_name', pr.display_name,
        'avatar', pr.avatar, 'color', pr.color, 'bio', '', 'genres', '[]'::jsonb,
        'favorite_book', '', 'favorite_authors', '', 'reading_moment', '', 'yearly_goal', 0,
        'tz', pr.tz, 'total_xp', 0, 'level', 1, 'streak', 0, 'best_streak', 0,
        'last_active_day', null, 'books_finished', 0, 'books_this_year', 0, 'minutes_total', 0,
        'achievements', '[]'::jsonb, 'reading_now', null, 'division', 0, 'created_at', pr.created_at,
        'relation', 'blocked', 'friends_count', 0, 'week_xp', 0, 'friend_streak', 0
      );
    end if;
    select * into f from friendships
    where least(requester, addressee) = least(uid, pr.id) and greatest(requester, addressee) = greatest(uid, pr.id);
    if found then
      if f.status = 'accepted' then
        rel := 'friends';
        since := (f.accepted_at at time zone 'utc')::date - 1;
      elsif f.requester = uid then
        rel := 'pending_out';
      else
        rel := 'pending_in';
      end if;
    end if;
  end if;
  return profile_json(pr) || jsonb_build_object(
    'relation', rel,
    'friends_count', (select count(*) from friend_ids(pr.id)),
    'week_xp', coalesce((select xp from league_members where week = current_week() and user_id = pr.id), 0),
    'friend_streak', case when rel = 'friends' then friend_streak(uid, pr.id, p_today, since) else 0 end
  );
end
$$;

create or replace function public.search_users(p_query text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with q as (select lower(btrim(coalesce(p_query, ''))) as s, require_user() as me)
  select coalesce(jsonb_agg(x), '[]'::jsonb)
  from (
    select p.id, p.username, p.display_name, p.avatar, p.color, p.streak, p.last_active_day, p.tz, p.level
    from profiles p, q
    where char_length(q.s) >= 2
      and p.id <> q.me
      and p.suspended_at is null
      and not is_blocked(q.me, p.id)
      and (p.username like replace(replace(ltrim(q.s, '@'), '_', '\_'), '%', '\%') || '%'
           or lower(p.display_name) like '%' || replace(replace(q.s, '_', '\_'), '%', '\%') || '%')
    order by (p.username = ltrim(q.s, '@')) desc, p.username
    limit 20
  ) x
$$;

-- ---------------------------------------------------------------------------
-- Liga: a quien bloqueaste (o te bloqueó) se le oculta el nombre y el avatar
-- ---------------------------------------------------------------------------

create or replace function public.get_league()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := require_profile();
  w date := current_week();
  mem league_members;
  joined boolean;
  prev_week date;
  prev record;
  previous jsonb;
  members jsonb := '[]'::jsonb;
  z record;
  size int := 0;
begin
  select * into mem from league_members where week = w and user_id = uid;
  joined := found;
  if joined then
    select coalesce(jsonb_agg(x order by x.rank), '[]'::jsonb), count(*) into members, size
    from (
      select row_number() over (order by lm.xp desc, lm.reached_at, lm.user_id) as rank,
             lm.user_id as id, lm.xp,
             case when h.hide then '' else p.username end as username,
             case when h.hide then 'Lector oculto' else p.display_name end as display_name,
             case when h.hide then '🙈' else p.avatar end as avatar,
             case when h.hide then 'blue' else p.color end as color,
             case when h.hide then 0 else p.streak end as streak,
             case when h.hide then null else p.last_active_day end as last_active_day,
             p.tz
      from league_members lm
      join profiles p on p.id = lm.user_id
      cross join lateral (select (p.suspended_at is not null or is_blocked(uid, p.id)) as hide) h
      where lm.group_id = mem.group_id
    ) x;
  end if;

  select lm.week into prev_week
  from league_members lm
  where lm.user_id = uid and lm.week < w
  order by lm.week desc
  limit 1;
  if prev_week is not null then
    select * into prev from league_outcome(prev_week, uid);
    previous := jsonb_build_object(
      'week', prev_week, 'division', prev.division, 'rank', prev.rank,
      'size', prev.size, 'xp', prev.xp, 'outcome', prev.outcome
    );
  end if;

  select * into z from league_zones(case when joined then mem.division else next_division(uid) end, size);
  return jsonb_build_object(
    'week', w,
    'ends_at', ((w + 7)::timestamp at time zone 'utc'),
    'joined', joined,
    'division', case when joined then mem.division else next_division(uid) end,
    'promote', z.promote,
    'demote', z.demote,
    'members', members,
    'previous', previous
  );
end
$$;

-- ---------------------------------------------------------------------------
-- Amistad: no se puede pedir a quien bloqueaste, te bloqueó o está suspendido
-- ---------------------------------------------------------------------------

create or replace function public.request_friend(p_username text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := require_profile();
  target uuid;
  f friendships;
begin
  select id into target from profiles
  where username = lower(btrim(ltrim(btrim(p_username), '@'))) and suspended_at is null;
  if target is null or exists (select 1 from blocks where blocker = target and blocked = uid) then
    raise exception 'No encontramos a nadie con ese nombre de usuario' using errcode = 'P0002';
  end if;
  if target = uid then
    raise exception 'No puedes agregarte a ti' using errcode = '22023';
  end if;
  if exists (select 1 from blocks where blocker = uid and blocked = target) then
    raise exception 'Bloqueaste a esta persona. Desbloquéala para agregarla' using errcode = '42501';
  end if;
  select * into f from friendships
  where least(requester, addressee) = least(uid, target) and greatest(requester, addressee) = greatest(uid, target);
  if found then
    if f.status = 'accepted' then
      return 'friends';
    elsif f.requester = uid then
      return 'pending';
    end if;
    update friendships set status = 'accepted', accepted_at = now()
    where requester = target and addressee = uid;
    return 'accepted';
  end if;
  if (select count(*) from friendships where requester = uid and status = 'pending') >= 100 then
    raise exception 'Tienes demasiadas solicitudes sin responder' using errcode = '53400';
  end if;
  insert into friendships (requester, addressee) values (uid, target);
  return 'sent';
end
$$;

-- ---------------------------------------------------------------------------
-- Novedades: sin las ocultas por moderación ni las de cuentas suspendidas
-- ---------------------------------------------------------------------------

create or replace function public.get_feed(p_before timestamptz default null, p_limit int default 20, p_user uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := require_profile();
begin
  if p_user is not null and not can_see_posts_of(uid, p_user) then
    return '[]'::jsonb;
  end if;
  return (
    select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb)
    from (
      select po.id, po.kind, po.data, po.created_at, po.user_id,
             pr.username, pr.display_name, pr.avatar, pr.color,
             (select count(*) from post_likes l where l.post_id = po.id) as likes,
             exists (select 1 from post_likes l where l.post_id = po.id and l.user_id = uid) as liked,
             (
               select coalesce(jsonb_agg(jsonb_build_object(
                 'username', q.username, 'display_name', q.display_name, 'avatar', q.avatar, 'color', q.color)), '[]'::jsonb)
               from (
                 select lp.username, lp.display_name, lp.avatar, lp.color
                 from post_likes l2 join profiles lp on lp.id = l2.user_id
                 where l2.post_id = po.id
                   and lp.suspended_at is null
                   and not is_blocked(uid, lp.id)
                 order by l2.created_at desc
                 limit 3
               ) q
             ) as likers
      from posts po
      join profiles pr on pr.id = po.user_id
      where (case when p_user is null
                  then po.user_id = uid or po.user_id in (select friend_ids(uid))
                  else po.user_id = p_user end)
        and (po.user_id = uid or (po.hidden_at is null and pr.suspended_at is null))
        and (p_before is null or po.created_at < p_before)
      order by po.created_at desc
      limit greatest(1, least(coalesce(p_limit, 20), 50))
    ) x
  );
end
$$;

-- ---------------------------------------------------------------------------
-- Bloquear y reportar
-- ---------------------------------------------------------------------------

-- Bloquea a alguien: deja de ser tu amigo, no puede buscarte, ver tu perfil
-- ni enviarte solicitudes, y tú dejas de ver lo suyo.
create or replace function public.block_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := require_profile();
begin
  if p_user = uid then
    raise exception 'No puedes bloquearte a ti' using errcode = '22023';
  end if;
  if not exists (select 1 from profiles where id = p_user) then
    raise exception 'No encontramos a esa persona' using errcode = 'P0002';
  end if;
  if (select count(*) from blocks where blocker = uid) >= 500 then
    raise exception 'Llegaste al máximo de personas bloqueadas' using errcode = '53400';
  end if;
  insert into blocks (blocker, blocked) values (uid, p_user) on conflict do nothing;
  delete from friendships
  where least(requester, addressee) = least(uid, p_user) and greatest(requester, addressee) = greatest(uid, p_user);
  delete from post_likes l using posts po
  where l.post_id = po.id
    and ((l.user_id = uid and po.user_id = p_user) or (l.user_id = p_user and po.user_id = uid));
end
$$;

create or replace function public.unblock_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := require_profile();
begin
  delete from blocks where blocker = uid and blocked = p_user;
end
$$;

-- Personas que bloqueaste (para poder desbloquearlas).
create or replace function public.get_blocked()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := require_profile();
begin
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar', p.avatar,
      'color', p.color, 'streak', 0, 'last_active_day', null, 'tz', p.tz) order by b.created_at desc), '[]'::jsonb)
    from blocks b join profiles p on p.id = b.blocked
    where b.blocker = uid
  );
end
$$;

-- Reporta un perfil (p_post nulo) o una novedad. Una novedad reportada por
-- tres personas distintas se oculta sola hasta que se revise.
create or replace function public.report_content(p_user uuid, p_post uuid, p_reason text, p_details text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := require_profile();
  target profiles;
  po posts;
  snap jsonb;
begin
  if p_reason is null or p_reason not in ('spam', 'ofensivo', 'acoso', 'sexual', 'suplantacion', 'derechos', 'otro') then
    raise exception 'Elige un motivo' using errcode = '22023';
  end if;
  if p_post is not null then
    select * into po from posts where id = p_post;
    -- Solo se puede reportar lo que se puede ver.
    if not found or not can_see_posts_of(uid, po.user_id) then
      raise exception 'No encontramos esa novedad' using errcode = 'P0002';
    end if;
    p_user := po.user_id;
  end if;
  select * into target from profiles where id = p_user;
  if not found then
    raise exception 'No encontramos a esa persona' using errcode = 'P0002';
  end if;
  if target.id = uid then
    raise exception 'No puedes reportarte a ti' using errcode = '22023';
  end if;
  if (select count(*) from reports where reporter = uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Enviaste muchos reportes hoy. Vuelve mañana' using errcode = '53400';
  end if;
  -- Un solo reporte abierto por persona y contenido.
  if exists (
    select 1 from reports
    where reporter = uid and target_user = target.id and status = 'abierto'
      and post_id is not distinct from p_post
  ) then
    return;
  end if;
  snap := jsonb_build_object(
    'username', target.username, 'display_name', target.display_name, 'avatar', target.avatar,
    'bio', target.bio, 'favorite_book', target.favorite_book, 'favorite_authors', target.favorite_authors
  );
  if p_post is not null then
    snap := snap || jsonb_build_object('post_kind', po.kind, 'post', po.data - 'cover', 'post_created_at', po.created_at);
  end if;
  insert into reports (reporter, target_user, post_id, reason, details, snapshot)
  values (uid, target.id, p_post, p_reason, left(btrim(coalesce(p_details, '')), 500), snap);
  if p_post is not null
     and (select count(distinct reporter) from reports where post_id = p_post and status = 'abierto') >= 3 then
    update posts set hidden_at = coalesce(hidden_at, now()) where id = p_post;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Moderación (solo desde el panel de Supabase o con la clave de servicio)
-- ---------------------------------------------------------------------------

-- Suspende (o reactiva) una cuenta y oculta sus novedades.
create or replace function public.mod_suspend(p_username text, p_suspend boolean default true, p_reason text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target uuid;
begin
  select id into target from profiles where username = lower(btrim(ltrim(btrim(p_username), '@')));
  if target is null then
    raise exception 'No existe @%', p_username;
  end if;
  update profiles
  set suspended_at = case when p_suspend then coalesce(suspended_at, now()) else null end,
      suspended_reason = case when p_suspend then left(coalesce(p_reason, ''), 300) else '' end
  where id = target;
  if p_suspend then
    update reports set status = 'resuelto', resolved_at = now() where target_user = target and status = 'abierto';
  end if;
end
$$;

-- Cierra un reporte: con p_hide oculta la novedad; si no, la vuelve a mostrar.
create or replace function public.mod_resolve(p_report uuid, p_hide boolean default false)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r reports;
begin
  select * into r from reports where id = p_report;
  if not found then
    raise exception 'No existe ese reporte';
  end if;
  if r.post_id is not null then
    update posts set hidden_at = case when p_hide then coalesce(hidden_at, now()) else null end where id = r.post_id;
    update reports set status = case when p_hide then 'resuelto' else 'descartado' end, resolved_at = now()
    where post_id = r.post_id and status = 'abierto';
  else
    update reports set status = case when p_hide then 'resuelto' else 'descartado' end, resolved_at = now()
    where id = p_report;
  end if;
end
$$;

-- Reportes sin revisar, con lo reportado (para mirarlos en el editor SQL).
create or replace view public.reportes_abiertos
with (security_invoker = true) as
  select r.id, r.created_at, r.reason, r.details,
         t.username as reportado, rp.username as reporta,
         r.post_id, r.snapshot,
         (select count(*) from public.reports x where x.target_user = r.target_user and x.status = 'abierto') as reportes_de_la_persona
  from public.reports r
  join public.profiles t on t.id = r.target_user
  left join public.profiles rp on rp.id = r.reporter
  where r.status = 'abierto'
  order by r.created_at desc;
revoke all on public.reportes_abiertos from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------

revoke execute on function
  public.is_blocked(uuid, uuid),
  public.require_profile(),
  public.mod_suspend(text, boolean, text),
  public.mod_resolve(uuid, boolean)
from public, anon, authenticated;

revoke execute on function
  public.get_profile(text, date),
  public.search_users(text),
  public.get_league(),
  public.request_friend(text),
  public.get_feed(timestamptz, int, uuid),
  public.block_user(uuid),
  public.unblock_user(uuid),
  public.get_blocked(),
  public.report_content(uuid, uuid, text, text)
from public, anon;

grant execute on function
  public.get_profile(text, date),
  public.search_users(text),
  public.get_league(),
  public.request_friend(text),
  public.get_feed(timestamptz, int, uuid),
  public.block_user(uuid),
  public.unblock_user(uuid),
  public.get_blocked(),
  public.report_content(uuid, uuid, text, text)
to authenticated;
