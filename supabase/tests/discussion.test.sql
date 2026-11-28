-- Issue discussion: comments, replies, reactions, unread counts and what account
-- deletion does to them. Runs in a transaction that is rolled back.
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

-- Olga owns the magazine, Pia and Quentin are members, Rita is not.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 'olga@example.com', '{"display_name":"Olga"}'),
  ('00000000-0000-0000-0000-0000000000d2', 'pia@example.com', '{"display_name":"Pia"}'),
  ('00000000-0000-0000-0000-0000000000d3', 'quentin@example.com', '{"display_name":"Quentin"}'),
  ('00000000-0000-0000-0000-0000000000d4', 'rita@example.com', '{"display_name":"Rita"}');

create temp table k (key text primary key, value text);
grant all on k to authenticated;

select pg_temp.test_as('00000000-0000-0000-0000-0000000000d1');
insert into k select 'mag', public.create_magazine('Talk', 'group')::text;
insert into k select 'issue', id::text from public.issues
  where magazine_id = (select value::uuid from k where key = 'mag');
insert into k select 'code', invite_code from public.magazines
  where id = (select value::uuid from k where key = 'mag');
-- Even a public magazine keeps its discussion to members.
update public.magazines set visibility = 'public'
  where id = (select value::uuid from k where key = 'mag');

select pg_temp.test_as('00000000-0000-0000-0000-0000000000d2');
select public.join_magazine((select value from k where key = 'code'));
select pg_temp.test_as('00000000-0000-0000-0000-0000000000d3');
select public.join_magazine((select value from k where key = 'code'));

reset role;
update public.magazine_members set joined_at = now() - interval '1 day'
  where magazine_id = (select value::uuid from k where key = 'mag');
-- Another magazine's issue, for cross-issue checks.
insert into public.magazines (id, title, owner_id)
  values ('00000000-0000-0000-0000-00000000aaaa', 'Other', '00000000-0000-0000-0000-0000000000d4');
insert into public.magazine_members (magazine_id, user_id)
  values ('00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000000d4');
insert into public.issues (id, magazine_id, number)
  values ('00000000-0000-0000-0000-00000000bbbb', '00000000-0000-0000-0000-00000000aaaa', 1);

-- Pia starts the discussion.
select pg_temp.test_as('00000000-0000-0000-0000-0000000000d2');
insert into public.issue_comments (issue_id, body)
  values ((select value::uuid from k where key = 'issue'), 'Which paper look do we want?');
insert into k select 'c1', id::text from public.issue_comments;
select pg_temp.expect(
  (select author_id from public.issue_comments) = '00000000-0000-0000-0000-0000000000d2',
  'the author is the caller');
select pg_temp.expect_error(
  $$insert into public.issue_comments (issue_id, body, author_id) values (
    (select value::uuid from k where key = 'issue'), 'x', '00000000-0000-0000-0000-0000000000d3')$$,
  'nobody writes in someone else''s name');
select pg_temp.expect_error(
  $$insert into public.issue_comments (issue_id, body) values (
    (select value::uuid from k where key = 'issue'), '')$$,
  'empty comments are refused');
select pg_temp.expect_error(
  $$insert into public.issue_comments (issue_id, body) values (
    '00000000-0000-0000-0000-00000000bbbb', 'hi')$$,
  'members cannot write in other magazines');

-- Rita, not a member, sees nothing and cannot write.
select pg_temp.test_as('00000000-0000-0000-0000-0000000000d4');
select pg_temp.expect(
  (select count(*) from public.issue_comments) = 0, 'outsiders do not see comments');
select pg_temp.expect_error(
  $$insert into public.issue_comments (issue_id, body) values (
    (select value::uuid from k where key = 'issue'), 'hi')$$,
  'outsiders cannot comment');
select pg_temp.expect_error(
  $$select public.mark_issue_discussion_read((select value::uuid from k where key = 'issue'))$$,
  'outsiders have no read marker');

-- Olga sees one unread comment and replies to it; Quentin replies to her reply.
select pg_temp.test_as('00000000-0000-0000-0000-0000000000d1');
select pg_temp.expect(
  (select unread from public.unread_comment_counts((select value::uuid from k where key = 'mag'))) = 1,
  'the owner has one unread comment');
insert into public.issue_comments (issue_id, parent_id, body)
  values ((select value::uuid from k where key = 'issue'),
          (select value::uuid from k where key = 'c1'), 'Matte, please');
insert into k select 'c2', id::text from public.issue_comments
  where parent_id = (select value::uuid from k where key = 'c1');
select public.mark_issue_discussion_read((select value::uuid from k where key = 'issue'));
select pg_temp.expect(
  (select count(*) from public.unread_comment_counts((select value::uuid from k where key = 'mag'))) = 0,
  'nothing unread after opening the discussion');

select pg_temp.test_as('00000000-0000-0000-0000-0000000000d3');
insert into public.issue_comments (issue_id, parent_id, body)
  values ((select value::uuid from k where key = 'issue'),
          (select value::uuid from k where key = 'c2'), 'Agreed');
select pg_temp.expect(
  (select unread from public.unread_comment_counts((select value::uuid from k where key = 'mag'))) = 2,
  'Quentin has two unread comments from others');
select pg_temp.expect_error(
  $$insert into public.issue_comments (issue_id, parent_id, body) values (
    '00000000-0000-0000-0000-00000000bbbb', (select value::uuid from k where key = 'c1'), 'x')$$,
  'a reply stays in its own discussion');

-- Editing: only your own comment, and only its text.
select pg_temp.test_as('00000000-0000-0000-0000-0000000000d3');
update public.issue_comments set body = 'Hacked'
  where id = (select value::uuid from k where key = 'c1');
select pg_temp.test_as('00000000-0000-0000-0000-0000000000d2');
select pg_temp.expect(
  (select body from public.issue_comments where id = (select value::uuid from k where key = 'c1'))
    = 'Which paper look do we want?',
  'others cannot edit a comment');
update public.issue_comments set body = 'Which paper look should we use?'
  where id = (select value::uuid from k where key = 'c1');
select pg_temp.expect(
  (select edited_at is not null from public.issue_comments
   where id = (select value::uuid from k where key = 'c1')),
  'an edit is marked');
select pg_temp.expect_error(
  $$update public.issue_comments set deleted_at = now()
    where id = (select value::uuid from k where key = 'c1')$$,
  'only the text can be changed directly');
select pg_temp.expect_error(
  $$delete from public.issue_comments where id = (select value::uuid from k where key = 'c1')$$,
  'comments are not deleted directly');

-- Reactions.
select public.mark_issue_discussion_read((select value::uuid from k where key = 'issue'));
insert into public.issue_comment_reactions (comment_id, emoji)
  values ((select value::uuid from k where key = 'c2'), '👍');
select pg_temp.expect_error(
  $$insert into public.issue_comment_reactions (comment_id, emoji)
    values ((select value::uuid from k where key = 'c2'), '👍')$$,
  'one reaction of each kind per member');
select pg_temp.expect_error(
  $$insert into public.issue_comment_reactions (comment_id, emoji)
    values ((select value::uuid from k where key = 'c2'), '💩')$$,
  'only the fixed emoji');
select pg_temp.test_as('00000000-0000-0000-0000-0000000000d4');
select pg_temp.expect(
  (select count(*) from public.issue_comment_reactions) = 0, 'outsiders see no reactions');
select pg_temp.expect_error(
  $$insert into public.issue_comment_reactions (comment_id, emoji)
    values ((select value::uuid from k where key = 'c2'), '🎉')$$,
  'outsiders cannot react');

-- Deleting: Quentin cannot delete Pia's comment, the owner can.
select pg_temp.test_as('00000000-0000-0000-0000-0000000000d3');
select pg_temp.expect_error(
  $$select public.delete_issue_comment((select value::uuid from k where key = 'c1'))$$,
  'members cannot delete others'' comments');
select pg_temp.test_as('00000000-0000-0000-0000-0000000000d1');
select public.delete_issue_comment((select value::uuid from k where key = 'c2'));
select pg_temp.expect(
  (select body is null and deleted_at is not null from public.issue_comments
   where id = (select value::uuid from k where key = 'c2')),
  'a deleted comment loses its text but keeps its place');
select pg_temp.expect(
  (select count(*) from public.issue_comments
   where parent_id = (select value::uuid from k where key = 'c2')) = 1,
  'replies to a deleted comment stay');
select pg_temp.expect(
  (select count(*) from public.issue_comment_reactions) = 0, 'its reactions are gone');
select pg_temp.expect_error(
  $$insert into public.issue_comments (issue_id, parent_id, body) values (
    (select value::uuid from k where key = 'issue'), (select value::uuid from k where key = 'c2'), 'x')$$,
  'nobody replies to a deleted comment');

-- The discussion continues after publishing.
reset role;
update public.issues set status = 'published', published_at = now()
  where id = (select value::uuid from k where key = 'issue');
select pg_temp.test_as('00000000-0000-0000-0000-0000000000d2');
insert into public.issue_comments (issue_id, body)
  values ((select value::uuid from k where key = 'issue'), 'Looks great printed!');

-- The export lists Pia's comments.
select pg_temp.expect(
  jsonb_array_length(public.export_my_data() -> 'comments') = 2, 'the export lists comments');

-- Pia deletes her account: the comment Olga answered stays as a placeholder, the other goes.
select public.delete_my_account(false);
reset role;
select pg_temp.expect(
  (select body is null and author_id is null from public.issue_comments
   where id = (select value::uuid from k where key = 'c1')),
  'a deleted account''s answered comment becomes a placeholder');
select pg_temp.expect(
  not exists (select 1 from public.issue_comments where body = 'Looks great printed!'),
  'a deleted account''s other comments are removed');

-- Quentin deletes his account but keeps his pages: his comment stays without a name.
select pg_temp.test_as('00000000-0000-0000-0000-0000000000d3');
select public.delete_my_account(true);
reset role;
select pg_temp.expect(
  (select author_id is null from public.issue_comments where body = 'Agreed'),
  'kept comments lose their author');

rollback;
