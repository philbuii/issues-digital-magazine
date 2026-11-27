-- Auto-publishing at the deadline and the library view. Runs in a transaction that is
-- rolled back, so it leaves nothing behind for the other test files.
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

grant execute on all functions in schema pg_temp to authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 'dora@example.com', '{"display_name":"Dora"}'),
  ('00000000-0000-0000-0000-0000000000e1', 'emil@example.com', '{"display_name":"Emil"}'),
  ('00000000-0000-0000-0000-0000000000f1', 'fynn@example.com', '{"display_name":"Fynn"}');

-- Dora owns a group magazine with Emil. Dora makes 2 spreads, Emil 3, all with content.
create temp table a (key text primary key, value text);
grant all on a to authenticated;

select pg_temp.test_as('00000000-0000-0000-0000-0000000000d1');
insert into a select 'mag', public.create_magazine('Deadline Club', 'group')::text;
insert into a select 'issue', id::text from public.issues
  where magazine_id = (select value::uuid from a where key = 'mag');
insert into a select 'code', invite_code from public.magazines
  where id = (select value::uuid from a where key = 'mag');

select pg_temp.test_as('00000000-0000-0000-0000-0000000000e1');
select public.join_magazine((select value from a where key = 'code'));

reset role;
-- Spreads with distinct creation times so the per-member order is well defined.
insert into public.spreads (issue_id, owner_id, created_at, title)
select (select value::uuid from a where key = 'issue'), owner, now() - (n || ' minutes')::interval, t
from (values
  ('00000000-0000-0000-0000-0000000000d1'::uuid, 50, 'D1'),
  ('00000000-0000-0000-0000-0000000000d1'::uuid, 40, 'D2 '),
  ('00000000-0000-0000-0000-0000000000e1'::uuid, 45, 'E1'),
  ('00000000-0000-0000-0000-0000000000e1'::uuid, 35, 'E2'),
  ('00000000-0000-0000-0000-0000000000e1'::uuid, 30, 'E3')
) v (owner, n, t);
insert into public.spread_versions (spread_id, design)
select id, '{"version":"7","objects":[{"type":"Rect"}]}'::jsonb
from public.spreads where issue_id = (select value::uuid from a where key = 'issue');

-- Not due yet: nothing happens.
do $$ begin
  perform pg_temp.expect(public.publish_due_issues() = 0, 'an issue before its deadline stays open');
end $$;

-- Deadline passes: it publishes.
update public.issues set edit_deadline = now() - interval '1 minute'
where id = (select value::uuid from a where key = 'issue');

do $$
declare
  v_issue uuid := (select value::uuid from a where key = 'issue');
  v_toc jsonb;
begin
  perform pg_temp.expect(public.publish_due_issues() = 1, 'the due issue is published');
  perform pg_temp.expect(
    (select status from public.issues where id = v_issue) = 'published', 'status is published');
  perform pg_temp.expect(
    (select array_agg(position order by position) from public.spreads where issue_id = v_issue)
      = array[1, 2, 3, 4, 5],
    'every spread gets a position');
  perform pg_temp.expect(
    (select array_agg(title order by position) from public.spreads
      where issue_id = v_issue and owner_id = '00000000-0000-0000-0000-0000000000d1') = array['D1', 'D2 '],
    'Dora''s spreads keep their order');
  perform pg_temp.expect(
    (select array_agg(title order by position) from public.spreads
      where issue_id = v_issue and owner_id = '00000000-0000-0000-0000-0000000000e1')
      = array['E1', 'E2', 'E3'],
    'Emil''s spreads keep their order');

  select table_of_contents into v_toc from public.issues where id = v_issue;
  perform pg_temp.expect(jsonb_array_length(v_toc) = 5, 'table of contents has every spread');
  perform pg_temp.expect(
    not exists (
      select 1 from jsonb_array_elements(v_toc) e
      join public.spreads s on s.id = (e ->> 'spreadId')::uuid
      where s.position <> (e ->> 'position')::integer
        or (e ->> 'firstPage')::integer <> s.position * 2
        or (e ->> 'lastPage')::integer <> s.position * 2 + 1
        or e ->> 'title' <> btrim(s.title)
        or e ->> 'ownerId' <> s.owner_id::text
    ),
    'table of contents matches the page order');
  perform pg_temp.expect(
    (select count(*) from jsonb_array_elements(v_toc) e where e ->> 'ownerName' = 'Emil') = 3,
    'table of contents names the owners');
  perform pg_temp.expect(
    exists (select 1 from public.issues
      where magazine_id = (select value::uuid from a where key = 'mag') and number = 2 and status = 'draft'),
    'the next issue opens');
  perform pg_temp.expect(public.publish_due_issues() = 0, 'a published issue is not published again');
end $$;

-- An empty issue at its deadline stays open and gets another month.
update public.issues set edit_deadline = now() - interval '1 minute'
where magazine_id = (select value::uuid from a where key = 'mag') and number = 2;

do $$
declare
  v_issue uuid := (select id from public.issues
    where magazine_id = (select value::uuid from a where key = 'mag') and number = 2);
begin
  perform pg_temp.expect(public.publish_due_issues() = 0, 'an empty issue is not published');
  perform pg_temp.expect(
    (select status from public.issues where id = v_issue) = 'draft', 'the empty issue stays open');
  perform pg_temp.expect(
    (select edit_deadline from public.issues where id = v_issue) > now() + interval '27 days',
    'its deadline moves on by a month');
end $$;

-- Nobody can call the publishing functions through the API.
select pg_temp.test_as('00000000-0000-0000-0000-0000000000d1');
do $$ begin
  perform pg_temp.expect(
    not has_function_privilege('authenticated', 'public.publish_due_issues()', 'execute'),
    'publish_due_issues is not callable by users');
  perform pg_temp.expect(
    not has_function_privilege('authenticated', 'public.auto_publish_issue(uuid)', 'execute'),
    'auto_publish_issue is not callable by users');
  perform pg_temp.expect(
    not has_function_privilege('anon', 'public.publish_due_issues()', 'execute'),
    'publish_due_issues is not callable anonymously');
end $$;

-- Library: members see the published issue, outsiders don't.
do $$ begin
  perform pg_temp.expect(
    (select count(*) from public.library_issues where magazine_title = 'Deadline Club') = 1,
    'Dora sees the published issue in her library');
  perform pg_temp.expect(
    (select spread_count from public.library_issues where magazine_title = 'Deadline Club') = 5,
    'the library counts the double pages');
end $$;

select pg_temp.test_as('00000000-0000-0000-0000-0000000000f1');
do $$ begin
  perform pg_temp.expect(
    (select count(*) from public.library_issues) = 0, 'Fynn has nothing in the library');
end $$;

rollback;
