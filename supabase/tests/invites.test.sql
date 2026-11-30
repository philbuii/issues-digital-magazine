-- Invite-only sign-up: admins, sign-up invites and the before-user-created hook.
-- Runs in a transaction that is rolled back.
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

-- What Supabase Auth sends to the hook, with the given invite code (or none).
create function pg_temp.signup(p_code text) returns jsonb language sql as $$
  select public.hook_before_user_created(jsonb_build_object(
    'metadata', jsonb_build_object('name', 'before-user-created'),
    'user', jsonb_build_object(
      'email', 'new@example.com',
      'user_metadata', case when p_code is null then '{}'::jsonb
                            else jsonb_build_object('invite_code', p_code) end
    )
  ));
$$;

grant execute on all functions in schema pg_temp to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a9', 'admin@example.com', '{"display_name":"Ada"}'),
  ('00000000-0000-0000-0000-0000000000b9', 'friend@example.com', '{"display_name":"Ben"}');
insert into public.app_admins (user_id) values ('00000000-0000-0000-0000-0000000000a9');

create temp table k (key text primary key, value text);
grant all on k to anon, authenticated;

-- Ben is no admin: three single-use invites, 30 days, whatever he asks for.
select pg_temp.test_as('00000000-0000-0000-0000-0000000000b9');
do $$ begin
  perform pg_temp.expect(not public.is_app_admin(), 'Ben is not an admin');
  perform pg_temp.expect(public.my_invites_left() = 3, 'members start with 3 invites');
  perform pg_temp.expect(
    (select max_uses = 1 and expires_at < now() + interval '31 days'
     from public.create_signup_invite('for Kim', null, null)),
    'member invites are single-use and expire');
  perform public.create_signup_invite('for Lou');
  perform public.create_signup_invite('for Max');
  perform pg_temp.expect(public.my_invites_left() = 0, 'three used');
  perform pg_temp.expect_error('select public.create_signup_invite(''one more'')',
    'no fourth invite');
  perform public.revoke_signup_invite((select id from public.signup_invites where note = 'for Max'));
  perform pg_temp.expect(public.my_invites_left() = 1, 'revoking an unused invite gives it back');
end $$;
insert into k select 'ben_mag', public.create_magazine('Ben Club', 'group')::text;
insert into k select 'ben_code', invite_code from public.magazines
  where id = (select value::uuid from k where key = 'ben_mag');

-- Ada creates a single-use invite, an expired one, and a magazine.
select pg_temp.test_as('00000000-0000-0000-0000-0000000000a9');
insert into k select 'once', (public.create_signup_invite('for Kim', 1, null)).code;
insert into k select 'expired', (public.create_signup_invite(null, null, now() - interval '1 day')).code;
insert into k select 'open', (public.create_signup_invite('group chat', null, null)).code;
insert into k select 'ada_mag', public.create_magazine('Ada Club', 'group')::text;
insert into k select 'ada_code', invite_code from public.magazines
  where id = (select value::uuid from k where key = 'ada_mag');
do $$ begin
  perform pg_temp.expect(public.is_app_admin(), 'Ada is an admin');
  perform pg_temp.expect((select count(*) from public.signup_invites) = 6, 'admins see all invites');
  perform pg_temp.expect(public.my_invites_left() is null, 'admins have no limit');
end $$;

select pg_temp.test_as('00000000-0000-0000-0000-0000000000b9');
do $$ begin
  perform pg_temp.expect((select count(*) from public.signup_invites) = 3,
    'members see only their own invites');
  perform pg_temp.expect_error(format('select public.revoke_signup_invite(%L)',
    (select id from public.signup_invites where code = (select value from k where key = 'open'))),
    'members cannot revoke others'' invites');
  perform pg_temp.expect_error(
    'update public.signup_invites set max_uses = null', 'no direct writes');
end $$;

-- Anyone may ask whether a code is valid.
reset role;
set local role anon;
do $$ begin
  perform pg_temp.expect(public.signup_invite_is_valid((select value from k where key = 'once')),
    'a fresh invite is valid');
  perform pg_temp.expect(not public.signup_invite_is_valid((select value from k where key = 'expired')),
    'an expired invite is not valid');
  perform pg_temp.expect(public.signup_invite_is_valid((select value from k where key = 'ada_code')),
    'an admin''s magazine link counts as an invite');
  perform pg_temp.expect(not public.signup_invite_is_valid((select value from k where key = 'ben_code')),
    'other people''s magazine links do not');
  perform pg_temp.expect(not public.signup_invite_is_valid('nope'), 'unknown codes are not valid');
end $$;
reset role;

-- The hook.
do $$ begin
  perform pg_temp.expect(pg_temp.signup(null) ? 'error', 'no code: refused');
  perform pg_temp.expect(pg_temp.signup('nope') ? 'error', 'unknown code: refused');
  perform pg_temp.expect(pg_temp.signup((select value from k where key = 'expired')) ? 'error',
    'expired invite: refused');
  perform pg_temp.expect(pg_temp.signup((select value from k where key = 'ben_code')) ? 'error',
    'non-admin magazine link: refused');
  perform pg_temp.expect(pg_temp.signup((select value from k where key = 'once')) = '{}'::jsonb,
    'single-use invite: first sign-up allowed');
  perform pg_temp.expect(pg_temp.signup((select value from k where key = 'once')) ? 'error',
    'single-use invite: second sign-up refused');
  perform pg_temp.expect(pg_temp.signup((select value from k where key = 'open')) = '{}'::jsonb
    and pg_temp.signup((select value from k where key = 'open')) = '{}'::jsonb,
    'unlimited invite: allowed again');
  perform pg_temp.expect(
    (select use_count from public.signup_invites where code = (select value from k where key = 'open')) = 2,
    'uses are counted');
  perform pg_temp.expect(pg_temp.signup((select value from k where key = 'ada_code')) = '{}'::jsonb,
    'admin magazine link: allowed');
end $$;

-- Revoking.
select pg_temp.test_as('00000000-0000-0000-0000-0000000000a9');
select public.revoke_signup_invite(id) from public.signup_invites
  where code = (select value from k where key = 'open');
reset role;
do $$ begin
  perform pg_temp.expect(pg_temp.signup((select value from k where key = 'open')) ? 'error',
    'revoked invite: refused');
end $$;

-- Requests from the landing page.
set local role anon;
do $$ begin
  perform pg_temp.expect(public.request_invite('Kim', ' Kim@Example.com ', 'Hi!'), 'anyone can request');
  perform pg_temp.expect(not public.request_invite('Kim again', 'kim@example.com'),
    'a second request for the same email is ignored');
  perform pg_temp.expect_error('select public.request_invite('''', ''x@example.com'')',
    'a name is required');
  perform pg_temp.expect_error('select public.request_invite(''Lou'', ''not-an-email'')',
    'the email must look like one');
  perform pg_temp.expect_error('select * from public.invite_requests', 'anon cannot read requests');
end $$;
reset role;
insert into public.invite_requests (name, email) values ('Max', 'max@example.com');

select pg_temp.test_as('00000000-0000-0000-0000-0000000000b9');
do $$ begin
  perform pg_temp.expect((select count(*) from public.invite_requests) = 0, 'others see no requests');
  perform pg_temp.expect_error(format('select public.approve_invite_request(%L)',
    (select value from k where key = 'ben_mag')), 'non-admins cannot approve');
end $$;
reset role;
insert into k select 'kim_req', id::text from public.invite_requests where email = 'kim@example.com';
insert into k select 'max_req', id::text from public.invite_requests where email = 'max@example.com';

select pg_temp.test_as('00000000-0000-0000-0000-0000000000a9');
insert into k select 'kim_code', code
  from public.approve_invite_request((select value::uuid from k where key = 'kim_req'));
select public.decline_invite_request((select value::uuid from k where key = 'max_req'));
do $$ begin
  perform pg_temp.expect((select count(*) from public.invite_requests) = 0,
    'answered requests are deleted');
  perform pg_temp.expect(
    (select note = 'Kim' and max_uses = 1 and expires_at > now()
     from public.signup_invites where code = (select value from k where key = 'kim_code')),
    'approving creates a single-use invite in Kim''s name');
  perform pg_temp.expect_error(format('select public.approve_invite_request(%L)',
    (select value from k where key = 'kim_req')), 'a request is answered only once');
end $$;
reset role;
do $$ begin
  perform pg_temp.expect(pg_temp.signup((select value from k where key = 'kim_code')) = '{}'::jsonb,
    'Kim can sign up with the emailed invite');
end $$;

-- Only Supabase Auth may call the hook.
set local role authenticated;
do $$ begin
  perform pg_temp.expect_error('select public.hook_before_user_created(''{}''::jsonb)',
    'users cannot call the hook');
end $$;
reset role;

rollback;
