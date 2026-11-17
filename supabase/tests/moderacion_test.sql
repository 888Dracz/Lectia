-- Pruebas de la moderación (bloquear, reportar y suspender). Se ejecutan
-- después de comunidad_test.sql, en la misma base (ver scripts/test-sql.sh).
\set ON_ERROR_STOP 1
\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set D '''dddddddd-0000-0000-0000-000000000004'''
\set E '''eeeeeeee-0000-0000-0000-000000000005'''
\set F '''ffffffff-0000-0000-0000-000000000006'''

reset role;
insert into auth.users (id, email) values (:D, 'd@x.com'), (:E, 'e@x.com'), (:F, 'f@x.com');
set timezone = 'UTC';

set role authenticated;
select set_config('request.jwt.claim.sub', :D, false);
select public.save_profile('{"username":"dario","display_name":"Darío"}');
select set_config('request.jwt.claim.sub', :E, false);
select public.save_profile('{"username":"elena","display_name":"Elena"}');
select set_config('request.jwt.claim.sub', :F, false);
select public.save_profile('{"username":"fabi","display_name":"Fabi"}');

-- Ana es amiga de Beto, Darío, Elena y Fabi.
select set_config('request.jwt.claim.sub', :A, false);
select public.request_friend('beto');
select public.request_friend('dario');
select public.request_friend('elena');
select public.request_friend('fabi');
select set_config('request.jwt.claim.sub', :B, false);
select public.respond_friend(:A, true);
select set_config('request.jwt.claim.sub', :D, false);
select public.respond_friend(:A, true);
select set_config('request.jwt.claim.sub', :E, false);
select public.respond_friend(:A, true);
select set_config('request.jwt.claim.sub', :F, false);
select public.respond_friend(:A, true);

select set_config('request.jwt.claim.sub', :A, false);
select public.create_post('share_quote', '{"quote":"Una cita cualquiera","title":"Libro","note":"mi nota"}');

reset role;
create or replace function public.posts_for_test()
returns table (id uuid)
language sql
security definer
set search_path = public
as $f$
  select id from posts where kind = 'share_quote' and user_id = 'aaaaaaaa-0000-0000-0000-000000000001' order by created_at desc limit 1
$f$;
grant execute on function public.posts_for_test() to authenticated;
set role authenticated;

-- ---------------------------------------------------------------- reportar
select set_config('request.jwt.claim.sub', :B, false);
select tests.expect_error($$select public.report_content(null, null, 'porque sí')$$, 'Elige un motivo');
select tests.expect_error(format($$select public.report_content(%L, null, 'spam')$$, 'bbbbbbbb-0000-0000-0000-000000000002'), 'No puedes reportarte');
select tests.expect_error($$select public.report_content(null, gen_random_uuid(), 'spam')$$, 'No encontramos esa novedad');

do $$
declare
  post uuid := (select id from public.posts_for_test());
begin
  assert exists (select 1 from jsonb_array_elements(public.get_feed()) x where (x->>'id')::uuid = post), 'Beto ve la cita de Ana';
  perform public.toggle_like(post);
  perform public.report_content(null, post, 'ofensivo', '  no me gustó  ');
  -- Repetir el reporte no lo duplica.
  perform public.report_content(null, post, 'spam');
end
$$;
-- Reportar un perfil.
select public.report_content(:A, null, 'suplantacion');

reset role;
do $$
declare
  r reports;
begin
  assert (select count(*) from reports) = 2, 'un reporte por novedad y otro por perfil';
  select * into r from reports where post_id is not null;
  assert r.reason = 'ofensivo' and r.details = 'no me gustó', 'motivo y detalle';
  assert r.snapshot->'post'->>'quote' = 'Una cita cualquiera', 'copia de lo reportado';
  assert r.snapshot->>'username' = 'ana_lee';
  assert (select hidden_at from posts where id = r.post_id) is null, 'un reporte no oculta';
  assert (select count(*) from reportes_abiertos) = 2;
end
$$;

-- Con tres personas distintas la novedad se oculta sola.
set role authenticated;
select set_config('request.jwt.claim.sub', :D, false);
select public.report_content(null, (select id from public.posts_for_test()), 'ofensivo');
select set_config('request.jwt.claim.sub', :E, false);
select tests.ok(exists (select 1 from jsonb_array_elements(public.get_feed()) x where (x->>'id')::uuid = (select id from public.posts_for_test())), 'visible_con_dos_reportes');
select public.report_content(null, (select id from public.posts_for_test()), 'acoso');
select tests.ok(not exists (select 1 from jsonb_array_elements(public.get_feed()) x where (x->>'id')::uuid = (select id from public.posts_for_test())), 'oculta_con_tres_reportes');
-- Quien la publicó la sigue viendo.
select set_config('request.jwt.claim.sub', :A, false);
select tests.ok(exists (select 1 from jsonb_array_elements(public.get_feed()) x where (x->>'id')::uuid = (select id from public.posts_for_test())), 'la_autora_la_ve');

-- Quien modera descarta los reportes: vuelve a verse.
reset role;
select public.mod_resolve((select id from reports where post_id is not null limit 1), false);
do $$
begin
  assert (select count(*) from reports where status = 'abierto' and post_id is not null) = 0, 'reportes de la novedad cerrados';
  assert (select count(*) from posts where hidden_at is not null) = 0, 'novedad visible otra vez';
end
$$;

-- Las funciones de moderación no se pueden llamar desde la app.
set role authenticated;
select tests.expect_error($$select public.mod_suspend('ana_lee')$$, 'permission denied');
select tests.expect_error($$select * from public.reportes_abiertos$$, 'permission denied');
select tests.expect_error($$select * from public.reports$$, 'permission denied');
select tests.expect_error($$select * from public.blocks$$, 'permission denied');

-- ---------------------------------------------------------------- bloquear
select set_config('request.jwt.claim.sub', :B, false);
select tests.expect_error(format($$select public.block_user(%L)$$, 'bbbbbbbb-0000-0000-0000-000000000002'), 'No puedes bloquearte');
select tests.expect_error($$select public.block_user(gen_random_uuid())$$, 'No encontramos');
select public.block_user(:A);
select public.block_user(:A);

do $$
declare
  p jsonb := public.get_profile('ana_lee', current_date);
  blocked jsonb := public.get_blocked();
begin
  assert p->>'relation' = 'blocked', 'relación bloqueada';
  assert p->>'bio' = '' and jsonb_array_length(p->'genres') = 0, 'sin datos del perfil bloqueado';
  assert jsonb_array_length(blocked) = 1 and blocked->0->>'username' = 'ana_lee', 'lista de bloqueados';
  assert not exists (select 1 from jsonb_array_elements(public.get_feed()) x where x->>'username' = 'ana_lee'), 'sin sus novedades';
  assert not exists (select 1 from jsonb_array_elements(public.search_users('ana')) x), 'no aparece al buscar';
  assert not exists (select 1 from jsonb_array_elements(public.get_friends(current_date)->'friends') x where x->>'username' = 'ana_lee'), 'ya no es amiga';
end
$$;
select tests.expect_error($$select public.request_friend('ana_lee')$$, 'Bloqueaste');

-- Para la persona bloqueada, quien la bloqueó deja de existir.
select set_config('request.jwt.claim.sub', :A, false);
select tests.ok(public.get_profile('beto', current_date) is null, 'perfil_invisible');
select tests.ok(not exists (select 1 from jsonb_array_elements(public.search_users('beto')) x), 'no_lo_encuentra');
select tests.expect_error($$select public.request_friend('beto')$$, 'No encontramos a nadie');
select tests.ok(jsonb_array_length(public.get_blocked()) = 0, 'ella_no_bloqueo_a_nadie');

reset role;
do $$
begin
  assert not exists (
    select 1 from post_likes l join posts po on po.id = l.post_id
    where l.user_id = 'bbbbbbbb-0000-0000-0000-000000000002' and po.user_id = 'aaaaaaaa-0000-0000-0000-000000000001'
  ), 'se quitan los me gusta entre ambos';
end
$$;

-- En la liga, a la persona bloqueada se le oculta el nombre.
insert into league_groups (id, week, division) values ('99999999-0000-0000-0000-000000000009', public.current_week(), 0)
on conflict do nothing;
delete from league_members where week = public.current_week() and user_id in (:A, :B);
insert into league_members (week, user_id, group_id, division, xp) values
  (public.current_week(), :A, '99999999-0000-0000-0000-000000000009', 0, 50),
  (public.current_week(), :B, '99999999-0000-0000-0000-000000000009', 0, 40);
set role authenticated;
select set_config('request.jwt.claim.sub', :B, false);
do $$
declare
  m jsonb := public.get_league()->'members';
begin
  assert jsonb_array_length(m) = 2, 'siguen los dos en la tabla';
  assert m->0->>'username' = '' and m->0->>'display_name' = 'Lector oculto', 'bloqueada sin nombre';
  assert m->1->>'username' = 'beto';
end
$$;

-- Desbloquear.
select public.unblock_user(:A);
select tests.ok((public.get_profile('ana_lee', current_date)->>'relation') = 'none', 'desbloqueada');
select tests.ok(jsonb_array_length(public.get_blocked()) = 0, 'lista_vacia');
select tests.ok(public.request_friend('ana_lee') = 'sent', 'puede_volver_a_pedir');

-- ---------------------------------------------------------------- suspender
reset role;
select public.mod_suspend('@Ana_Lee', true, 'spam');
do $$
begin
  assert (select suspended_at from profiles where username = 'ana_lee') is not null;
  assert (select count(*) from reports where target_user = 'aaaaaaaa-0000-0000-0000-000000000001' and status = 'abierto') = 0, 'reportes resueltos';
end
$$;

set role authenticated;
select set_config('request.jwt.claim.sub', :A, false);
select tests.expect_error($$select public.get_feed()$$, 'suspendida');
select tests.expect_error($$select public.create_post('streak', '{"days":7}')$$, 'suspendida');

select set_config('request.jwt.claim.sub', :D, false);
select tests.ok(public.get_profile('ana_lee', current_date) is null, 'suspendida_sin_perfil');
select tests.ok(not exists (select 1 from jsonb_array_elements(public.search_users('ana')) x), 'suspendida_sin_busqueda');
select tests.ok(not exists (select 1 from jsonb_array_elements(public.get_feed()) x where x->>'username' = 'ana_lee'), 'suspendida_sin_novedades');
select tests.expect_error($$select public.request_friend('ana_lee')$$, 'No encontramos a nadie');

reset role;
select public.mod_suspend('ana_lee', false);
set role authenticated;
select set_config('request.jwt.claim.sub', :D, false);
select tests.ok(public.get_profile('ana_lee', current_date) is not null, 'reactivada');

-- Al borrar la cuenta se van sus bloqueos; los reportes que hizo se conservan.
select set_config('request.jwt.claim.sub', :D, false);
select public.block_user(:E);
select public.report_content(:F, null, 'spam');
select public.delete_account();
reset role;
do $$
begin
  assert not exists (select 1 from blocks where blocker = 'dddddddd-0000-0000-0000-000000000004');
  assert exists (select 1 from reports where reporter is null and target_user = 'ffffffff-0000-0000-0000-000000000006'), 'reporte conservado';
end
$$;
