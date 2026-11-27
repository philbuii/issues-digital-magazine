-- Row-level security tests. Run with supabase/tests/run.sh (plain Postgres + stubs).
-- Each block acts as one user: `select test_as('<uuid>')` switches role and auth.uid().

create function pg_temp.test_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), false);
  if p_user is null then
    execute 'set role anon';
  else
    execute 'set role authenticated';
  end if;
end;
$$;

create function pg_temp.expect(p_ok boolean, p_message text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then
    raise exception 'FAILED: %', p_message;
  end if;
end;
$$;

-- Runs a statement and expects it to fail (any error).
create function pg_temp.expect_error(p_sql text, p_message text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    return;
  end;
  raise exception 'FAILED (no error): %', p_message;
end;
$$;

grant execute on all functions in schema pg_temp to anon, authenticated;

-- Fixed ids for readability.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@example.com', '{"display_name":"Anna"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{}'),
  ('00000000-0000-0000-0000-00000000000c', 'cleo@example.com', '{"full_name":"Cleo C"}');

do $$ begin
  perform pg_temp.expect((select count(*) from public.profiles) = 3, 'profiles created by trigger');
  perform pg_temp.expect(
    (select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000b') = 'ben',
    'display name falls back to the email name');
end $$;

-- Anna creates a group magazine; issue 1 opens automatically.
select pg_temp.test_as('00000000-0000-0000-0000-00000000000a');
create temp table t (key text primary key, value text);
grant all on t to authenticated, anon;
insert into t select 'mag', public.create_magazine('Friends Monthly', 'group')::text;
insert into t select 'code', invite_code from public.magazines where id = (select value::uuid from t where key = 'mag');
insert into t select 'issue1', id::text from public.issues where magazine_id = (select value::uuid from t where key = 'mag');

do $$ begin
  perform pg_temp.expect((select count(*) from public.issues) = 1, 'issue 1 is open');
  perform pg_temp.expect((select value from t where key = 'code') is not null, 'group has an invite code');
  perform pg_temp.expect_error(
    $q$ insert into public.magazines (title, owner_id) values ('x', auth.uid()) $q$,
    'magazines cannot be inserted directly');
  perform pg_temp.expect_error(
    $q$ update public.issues set status = 'published', published_at = now() $q$,
    'issue status cannot be changed directly');
end $$;

-- Cleo is not a member: sees nothing, cannot claim.
select pg_temp.test_as('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform pg_temp.expect((select count(*) from public.magazines) = 0, 'non-member sees no magazine');
  perform pg_temp.expect((select count(*) from public.issues) = 0, 'non-member sees no issue');
  perform pg_temp.expect_error(
    format($q$ insert into public.spreads (issue_id, owner_id) values (%L, auth.uid()) $q$,
      (select value from t where key = 'issue1')),
    'non-member cannot claim a spread');
  perform pg_temp.expect(
    (select title from public.magazine_by_invite((select value from t where key = 'code'))) = 'Friends Monthly',
    'invite preview shows the title');
  perform pg_temp.expect(
    (select count(*) from public.magazine_by_invite('wrong-code')) = 0, 'wrong invite code finds nothing');
end $$;

-- Ben joins with the invite code.
select pg_temp.test_as('00000000-0000-0000-0000-00000000000b');
select public.join_magazine((select value from t where key = 'code'));
select public.join_magazine((select value from t where key = 'code')); -- twice is fine

do $$ begin
  perform pg_temp.expect((select count(*) from public.magazine_members) = 2, 'ben sees both members');
  perform pg_temp.expect(
    (select count(*) from public.profiles) = 2, 'ben sees his own and anna''s profile, not cleo''s');
  perform pg_temp.expect_error(
    format($q$ select public.publish_candidates(%L) $q$, (select value from t where key = 'issue1')),
    'non-owner cannot see publish candidates');
end $$;

-- Ben claims two spreads and saves designs.
insert into public.spreads (issue_id, owner_id)
  values ((select value::uuid from t where key = 'issue1'), '00000000-0000-0000-0000-00000000000b');
select pg_sleep(0.01);
insert into public.spreads (issue_id, owner_id)
  values ((select value::uuid from t where key = 'issue1'), '00000000-0000-0000-0000-00000000000b');
insert into t select 'ben1', id::text from public.spreads order by created_at limit 1;
insert into t select 'ben2', id::text from public.spreads order by created_at desc limit 1;
insert into public.spread_versions (spread_id, design)
  values ((select value::uuid from t where key = 'ben1'),
    '{"objects":[{"type":"Textbox","text":"Hi"},{"type":"Image","assetId":"11111111-1111-1111-1111-111111111111"}]}');

do $$ begin
  perform pg_temp.expect_error(
    format($q$ insert into public.spreads (issue_id, owner_id) values (%L, '00000000-0000-0000-0000-00000000000a') $q$,
      (select value from t where key = 'issue1')),
    'cannot claim a spread for someone else');
  perform pg_temp.expect(
    (select asset_ids from public.spread_versions limit 1) = '{11111111-1111-1111-1111-111111111111}',
    'asset ids extracted from the design');
end $$;

-- Ben names his first spread; nobody else can.
update public.spreads set title = 'Summer' where id = (select value::uuid from t where key = 'ben1');
do $$ begin
  perform pg_temp.expect(
    (select title from public.spreads where id = (select value::uuid from t where key = 'ben1')) = 'Summer',
    'owner sets a spread title');
  perform pg_temp.expect_error(
    format($q$ update public.spreads set position = 1 where id = %L $q$, (select value from t where key = 'ben1')),
    'position cannot be changed directly');
end $$;

-- Ben's image asset.
insert into public.assets (id, owner_id, type, ext, mime_type, size_bytes)
  values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000b', 'image', 'jpg', 'image/jpeg', 1000);

-- Anna claims a spread. She must not see Ben's spreads, versions or image.
select pg_temp.test_as('00000000-0000-0000-0000-00000000000a');
insert into public.spreads (issue_id, owner_id)
  values ((select value::uuid from t where key = 'issue1'), '00000000-0000-0000-0000-00000000000a');

do $$ begin
  perform pg_temp.expect((select count(*) from public.spreads) = 1, 'anna sees only her own spread');
  perform pg_temp.expect((select count(*) from public.spread_versions) = 0, 'anna sees no versions of ben');
  perform pg_temp.expect((select count(*) from public.assets) = 0, 'anna cannot see ben''s image yet');
  perform pg_temp.expect_error(
    format($q$ insert into public.spread_versions (spread_id, design) values (%L, '{}') $q$,
      (select value from t where key = 'ben1')),
    'anna cannot write ben''s spread');
  perform pg_temp.expect(
    (select spread_count from public.issue_progress((select value::uuid from t where key = 'issue1'))) = 3,
    'progress counts all spreads');
  perform pg_temp.expect(
    (select count(*) from public.publish_candidates((select value::uuid from t where key = 'issue1'))) = 3,
    'owner gets all publish candidates');
  perform pg_temp.expect(
    (select count(*) filter (where is_empty) from public.publish_candidates((select value::uuid from t where key = 'issue1'))) = 2,
    'empty spreads are flagged');
  perform pg_temp.expect(
    (select count(*) from public.publish_candidates((select value::uuid from t where key = 'issue1')) where title = 'Summer') = 1,
    'publish candidates include titles');
end $$;

-- Wrong orders are refused.
do $$
declare
  v_issue uuid := (select value::uuid from t where key = 'issue1');
  v_anna uuid := (select id from public.publish_candidates(v_issue) where owner_id = '00000000-0000-0000-0000-00000000000a');
  v_b1 uuid := (select value::uuid from t where key = 'ben1');
  v_b2 uuid := (select value::uuid from t where key = 'ben2');
begin
  perform pg_temp.expect_error(
    format('select public.publish_issue(%L, array[%L, %L]::uuid[], ''[]'')', v_issue, v_anna, v_b1),
    'missing spread refused');
  perform pg_temp.expect_error(
    format('select public.publish_issue(%L, array[%L, %L, %L]::uuid[], ''[]'')', v_issue, v_b2, v_anna, v_b1),
    'member order must be kept');
  perform pg_temp.expect_error(
    format('select public.publish_issue(%L, array[%L, %L, %L]::uuid[], ''[]'')', v_issue, v_b1, v_b1, v_anna),
    'duplicates refused');
end $$;

-- Ben cannot publish.
select pg_temp.test_as('00000000-0000-0000-0000-00000000000b');
do $$ begin
  perform pg_temp.expect_error(
    format('select public.publish_issue(%L, ''{}'', ''[]'')', (select value from t where key = 'issue1')),
    'non-owner cannot publish');
end $$;

-- Cover lock: Ben takes it, Anna cannot save.
select public.acquire_cover_lock((select value::uuid from t where key = 'issue1'));
select public.save_cover((select value::uuid from t where key = 'issue1'), '{"objects":[]}');
select pg_temp.test_as('00000000-0000-0000-0000-00000000000a');
do $$ begin
  perform pg_temp.expect(
    (select locked_by from public.acquire_cover_lock((select value::uuid from t where key = 'issue1')))
      = '00000000-0000-0000-0000-00000000000b',
    'cover stays locked by ben');
  perform pg_temp.expect_error(
    format($q$ select public.save_cover(%L, '{"objects":[]}') $q$, (select value from t where key = 'issue1')),
    'anna cannot save while ben holds the lock');
end $$;

-- After Ben releases the lock, a late save (closing editor) still goes through.
select pg_temp.test_as('00000000-0000-0000-0000-00000000000b');
select public.release_cover_lock((select value::uuid from t where key = 'issue1'));
select public.save_cover((select value::uuid from t where key = 'issue1'), '{"objects":[]}');
select pg_temp.test_as('00000000-0000-0000-0000-00000000000a');

-- Anna publishes with a valid order.
select public.publish_issue(
  (select value::uuid from t where key = 'issue1'),
  array[
    (select value::uuid from t where key = 'ben1'),
    (select id from public.spreads where owner_id = '00000000-0000-0000-0000-00000000000a'),
    (select value::uuid from t where key = 'ben2')
  ],
  '[{"position":1,"ownerName":"ben"}]'
);

do $$ begin
  perform pg_temp.expect((select status from public.issues where number = 1) = 'published', 'issue 1 published');
  perform pg_temp.expect((select count(*) from public.issues where status = 'draft') = 1, 'issue 2 opened');
  perform pg_temp.expect((select count(*) from public.spreads) = 3, 'after publishing anna sees all spreads');
  perform pg_temp.expect((select count(*) from public.assets) = 1, 'and ben''s image');
  perform pg_temp.expect(
    (select array_agg(position order by created_at) from public.spreads) = '{1,3,2}', 'positions stored');
  perform pg_temp.expect_error(
    format($q$ select public.publish_issue(%L, '{}', '[]') $q$, (select value from t where key = 'issue1')),
    'cannot publish twice');
  execute format($q$ update public.issues set title = 'changed' where id = %L $q$, (select value from t where key = 'issue1'));
  perform pg_temp.expect(
    (select count(*) from public.issues where title = 'changed') = 0, 'published issue unchanged');
end $$;

-- Ben cannot change his published spread any more.
select pg_temp.test_as('00000000-0000-0000-0000-00000000000b');
update public.spreads set title = 'changed' where id = (select value::uuid from t where key = 'ben1');
do $$ begin
  perform pg_temp.expect(
    (select title from public.spreads where id = (select value::uuid from t where key = 'ben1')) = 'Summer',
    'published spread title is locked');
  perform pg_temp.expect_error(
    format($q$ insert into public.spread_versions (spread_id, design) values (%L, '{}') $q$,
      (select value from t where key = 'ben1')),
    'published spreads are locked');
end $$;
do $$ begin
  delete from public.spreads where id = (select value::uuid from t where key = 'ben1');
  perform pg_temp.expect((select count(*) from public.spreads) = 3, 'delete of published spread had no effect');
end $$;

-- Issue 2: empty issue cannot be published; leaving removes only draft spreads.
insert into public.spreads (issue_id, owner_id)
  select id, '00000000-0000-0000-0000-00000000000b' from public.issues where status = 'draft';
select pg_temp.test_as('00000000-0000-0000-0000-00000000000a');
do $$
declare
  v_issue uuid := (select id from public.issues where status = 'draft');
begin
  perform pg_temp.expect_error(
    format('select public.publish_issue(%L, array(select id from public.publish_candidates(%L)), ''[]'')', v_issue, v_issue),
    'empty issue cannot be published');
  perform pg_temp.expect_error(
    format('select public.leave_magazine(%L)', (select value from t where key = 'mag')),
    'owner cannot leave');
end $$;

select pg_temp.test_as('00000000-0000-0000-0000-00000000000b');
select public.leave_magazine((select value::uuid from t where key = 'mag'));
reset role;
do $$ begin
  perform pg_temp.expect(
    (select count(*) from public.spreads where owner_id = '00000000-0000-0000-0000-00000000000b') = 2,
    'leaving keeps published spreads and deletes the draft one');
  perform pg_temp.expect(
    (select count(*) from public.magazine_members) = 1, 'ben left');
end $$;

-- Versions are pruned to the last 20.
select pg_temp.test_as('00000000-0000-0000-0000-00000000000a');
insert into public.spreads (issue_id, owner_id)
  select id, '00000000-0000-0000-0000-00000000000a' from public.issues where status = 'draft';
do $$
declare
  v_spread uuid := (select s.id from public.spreads s join public.issues i on i.id = s.issue_id where i.status = 'draft');
begin
  for n in 1..25 loop
    insert into public.spread_versions (spread_id, design) values (v_spread, jsonb_build_object('n', n));
  end loop;
  perform pg_temp.expect(
    (select count(*) from public.spread_versions where spread_id = v_spread) = 20, 'versions pruned to 20');
end $$;

-- Profiles: strangers stay hidden until someone is in a public magazine.
select pg_temp.test_as('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform pg_temp.expect((select count(*) from public.profiles) = 1, 'cleo sees only herself');
end $$;
select pg_temp.test_as('00000000-0000-0000-0000-00000000000a');
update public.magazines set visibility = 'public' where id = (select value::uuid from t where key = 'mag');
select pg_temp.test_as('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform pg_temp.expect(
    (select count(*) from public.profiles) = 2, 'cleo sees anna, a member of a public magazine');
end $$;

-- Anonymous visitors see nothing.
select pg_temp.test_as(null);
do $$ begin
  perform pg_temp.expect_error('select count(*) from public.magazines', 'anon has no access to magazines');
  perform pg_temp.expect_error('select count(*) from public.spreads', 'anon has no access to spreads');
  perform pg_temp.expect_error($q$ select public.create_magazine('x', 'solo') $q$, 'anon cannot create');
end $$;
reset role;

select 'rls tests passed' as result;
