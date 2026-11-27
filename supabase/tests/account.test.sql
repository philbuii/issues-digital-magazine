-- Data export and account deletion (GDPR). Runs in a transaction that is rolled back,
-- so it leaves nothing behind for the other test files.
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
  ('00000000-0000-0000-0000-0000000000a7', 'gina@example.com', '{"display_name":"Gina"}'),
  ('00000000-0000-0000-0000-0000000000b7', 'hans@example.com', '{"display_name":"Hans"}'),
  ('00000000-0000-0000-0000-0000000000c7', 'ida@example.com', '{"display_name":"Ida"}');

create temp table k (key text primary key, value text);
grant all on k to authenticated;

-- Gina owns a group magazine (Hans joins before Ida) and a solo magazine.
select pg_temp.test_as('00000000-0000-0000-0000-0000000000a7');
insert into k select 'club', public.create_magazine('Club', 'group')::text;
insert into k select 'solo', public.create_magazine('Solo', 'solo')::text;
insert into k select 'issue', id::text from public.issues
  where magazine_id = (select value::uuid from k where key = 'club');
insert into k select 'code', invite_code from public.magazines
  where id = (select value::uuid from k where key = 'club');

select pg_temp.test_as('00000000-0000-0000-0000-0000000000b7');
select public.join_magazine((select value from k where key = 'code'));
-- Hans owns a magazine of his own, with Gina as a member.
insert into k select 'hans_mag', public.create_magazine('Hans Mag', 'group')::text;
insert into k select 'hans_code', invite_code from public.magazines
  where id = (select value::uuid from k where key = 'hans_mag');

select pg_temp.test_as('00000000-0000-0000-0000-0000000000c7');
select public.join_magazine((select value from k where key = 'code'));

select pg_temp.test_as('00000000-0000-0000-0000-0000000000a7');
select public.join_magazine((select value from k where key = 'hans_code'));

reset role;
-- Make Hans's join clearly earlier than Ida's.
update public.magazine_members set joined_at = now() - interval '2 days'
where user_id = '00000000-0000-0000-0000-0000000000b7'
  and magazine_id = (select value::uuid from k where key = 'club');

-- Issue 1: Gina 2 spreads, Hans 1, Ida 1, then it publishes at the deadline.
insert into public.spreads (issue_id, owner_id, created_at, title)
select (select value::uuid from k where key = 'issue'), owner, now() - (n || ' minutes')::interval, t
from (values
  ('00000000-0000-0000-0000-0000000000a7'::uuid, 50, 'G1'),
  ('00000000-0000-0000-0000-0000000000a7'::uuid, 40, 'G2'),
  ('00000000-0000-0000-0000-0000000000b7'::uuid, 45, 'H1'),
  ('00000000-0000-0000-0000-0000000000c7'::uuid, 35, 'I1')
) v (owner, n, t);
insert into public.spread_versions (spread_id, design)
select id, '{"version":"7","objects":[{"type":"Rect"}]}'::jsonb
from public.spreads where issue_id = (select value::uuid from k where key = 'issue');
update public.issues set edit_deadline = now() - interval '1 minute'
where id = (select value::uuid from k where key = 'issue');
select public.publish_due_issues();

-- Gina also has a spread in the new open issue and one upload.
insert into public.spreads (issue_id, owner_id)
select id, '00000000-0000-0000-0000-0000000000a7' from public.issues
where magazine_id = (select value::uuid from k where key = 'club') and status = 'draft';
insert into public.assets (owner_id, type, ext, mime_type, size_bytes)
values ('00000000-0000-0000-0000-0000000000a7', 'image', 'png', 'image/png', 1000);

-- Export.
select pg_temp.test_as(null);
select pg_temp.expect_error('select public.export_my_data()', 'export needs a signed-in user');
select pg_temp.expect_error('select public.delete_my_account()', 'deletion needs a signed-in user');

select pg_temp.test_as('00000000-0000-0000-0000-0000000000a7');
do $$
declare
  v jsonb := public.export_my_data();
begin
  perform pg_temp.expect(v #>> '{account,email}' = 'gina@example.com', 'export has the email');
  perform pg_temp.expect(v #>> '{profile,display_name}' = 'Gina', 'export has the profile');
  perform pg_temp.expect(jsonb_array_length(v -> 'magazines') = 3, 'export lists 3 magazines');
  perform pg_temp.expect(jsonb_array_length(v -> 'spreads') = 3, 'export lists Gina''s 3 spreads');
  perform pg_temp.expect(
    (select count(*) from jsonb_array_elements(v -> 'spreads') e where e ? 'design' and e -> 'design' <> 'null') = 2,
    'export includes the saved designs');
  perform pg_temp.expect(jsonb_array_length(v -> 'uploads') = 1, 'export lists the upload');
  perform pg_temp.expect(
    v #>> '{uploads,0,download_path}' like '/api/assets/%/original', 'uploads have a download path');
  perform pg_temp.expect(
    not exists (select 1 from jsonb_array_elements(v -> 'spreads') e where e ->> 'title' in ('H1', 'I1')),
    'export has no one else''s spreads');
end $$;

-- Delete.
select public.delete_my_account();

reset role;
do $$
declare
  v_gina uuid := '00000000-0000-0000-0000-0000000000a7';
  v_issue uuid := (select value::uuid from k where key = 'issue');
  v_toc jsonb := (select table_of_contents from public.issues where id = v_issue);
begin
  perform pg_temp.expect(not exists (select 1 from auth.users where id = v_gina), 'auth user is deleted');
  perform pg_temp.expect(not exists (select 1 from public.profiles where id = v_gina), 'profile is deleted');
  perform pg_temp.expect(not exists (select 1 from public.magazine_members where user_id = v_gina), 'memberships are deleted');
  perform pg_temp.expect(not exists (select 1 from public.spreads where owner_id = v_gina), 'all spreads are deleted');
  perform pg_temp.expect(not exists (select 1 from public.assets where owner_id = v_gina), 'asset rows are deleted');

  perform pg_temp.expect(
    (select owner_id from public.magazines where id = (select value::uuid from k where key = 'club'))
      = '00000000-0000-0000-0000-0000000000b7',
    'the group magazine passes to the member who joined first');
  perform pg_temp.expect(
    not exists (select 1 from public.magazines where id = (select value::uuid from k where key = 'solo')),
    'the solo magazine is deleted');
  perform pg_temp.expect(
    exists (select 1 from public.magazines where id = (select value::uuid from k where key = 'hans_mag')),
    'magazines Gina only belonged to stay');

  perform pg_temp.expect(
    (select array_agg(position order by position) from public.spreads where issue_id = v_issue) = array[1, 2],
    'the published issue closes the gaps');
  perform pg_temp.expect(jsonb_array_length(v_toc) = 2, 'the table of contents drops Gina''s pages');
  perform pg_temp.expect(
    not exists (select 1 from jsonb_array_elements(v_toc) e where e ->> 'ownerId' = v_gina::text),
    'Gina''s name is gone from the table of contents');
  perform pg_temp.expect(
    (select bool_and((e ->> 'position')::int = s.position
        and (e ->> 'firstPage')::int = s.position * 2
        and (e ->> 'lastPage')::int = s.position * 2 + 1)
     from jsonb_array_elements(v_toc) e
     join public.spreads s on s.id::text = e ->> 'spreadId'),
    'table of contents positions and pages match the spreads');
end $$;

rollback;
