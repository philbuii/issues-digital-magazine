-- The reader look of an issue. Runs in a transaction that is rolled back.
begin;

create function pg_temp.expect(p_ok boolean, p_message text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then
    raise exception 'FAILED: %', p_message;
  end if;
end;
$$;

create function pg_temp.test_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), true);
  execute 'set local role authenticated';
end;
$$;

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

grant execute on all functions in schema pg_temp to authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a8', 'jo@example.com', '{"display_name":"Jo"}'),
  ('00000000-0000-0000-0000-0000000000b8', 'kim@example.com', '{"display_name":"Kim"}'),
  ('00000000-0000-0000-0000-0000000000c8', 'lou@example.com', '{"display_name":"Lou"}');

create temp table k (key text primary key, value text);
grant all on k to authenticated;

-- Jo owns a group magazine; Kim joins; Lou stays outside.
select pg_temp.test_as('00000000-0000-0000-0000-0000000000a8');
insert into k select 'mag', public.create_magazine('Look Club', 'group')::text;
insert into k select 'code', invite_code from public.magazines
  where id = (select value::uuid from k where key = 'mag');
insert into k select 'issue1', id::text from public.issues
  where magazine_id = (select value::uuid from k where key = 'mag');
do $$ begin
  perform pg_temp.expect(
    (select reader_look from public.issues where id = (select value::uuid from k where key = 'issue1'))
      = '{}'::jsonb,
    'a new issue has the default look');
end $$;

select pg_temp.test_as('00000000-0000-0000-0000-0000000000b8');
select public.join_magazine((select value from k where key = 'code'));
select public.set_issue_look((select value::uuid from k where key = 'issue1'), '{"curl": 1.5}');
do $$ begin
  perform pg_temp.expect(
    (select reader_look ->> 'curl' from public.issues
      where id = (select value::uuid from k where key = 'issue1')) = '1.5',
    'any member can change the look');
  perform pg_temp.expect_error(
    format($q$ update public.issues set reader_look = '{}' where id = %L $q$,
      (select value from k where key = 'issue1')),
    'the look cannot be written directly');
  perform pg_temp.expect_error(
    format($q$ select public.set_issue_look(%L, '[1, 2]') $q$, (select value from k where key = 'issue1')),
    'the look must be an object');
end $$;

select pg_temp.test_as('00000000-0000-0000-0000-0000000000c8');
do $$ begin
  perform pg_temp.expect_error(
    format($q$ select public.set_issue_look(%L, '{}') $q$, (select value from k where key = 'issue1')),
    'outsiders cannot change the look');
end $$;

-- Jo publishes issue 1: its look is fixed, and issue 2 has a look of its own.
select pg_temp.test_as('00000000-0000-0000-0000-0000000000a8');
select public.save_cover((select value::uuid from k where key = 'issue1'), '{"objects": [{}]}');
insert into k select 'issue2',
  public.publish_issue((select value::uuid from k where key = 'issue1'), '{}', '[]')::text;
do $$ begin
  perform pg_temp.expect(
    (select reader_look from public.issues where id = (select value::uuid from k where key = 'issue2'))
      = '{}'::jsonb,
    'the next issue starts with the default look');
  perform pg_temp.expect_error(
    format($q$ select public.set_issue_look(%L, '{}') $q$, (select value from k where key = 'issue1')),
    'the look of a published issue is fixed');
end $$;
select public.set_issue_look((select value::uuid from k where key = 'issue2'), '{"curl": 0.5}');
do $$ begin
  perform pg_temp.expect(
    (select reader_look ->> 'curl' from public.issues
      where id = (select value::uuid from k where key = 'issue1')) = '1.5',
    'changing one issue leaves the others alone');
end $$;

rollback;
select 'look tests passed' as result;
