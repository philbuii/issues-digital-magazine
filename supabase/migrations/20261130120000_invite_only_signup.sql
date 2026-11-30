-- Invite-only sign-up for the friends-only phase.
--
-- New accounts need an invite code, checked by a "Before User Created" auth hook
-- (hook_before_user_created below). The hook has to be switched on once in the dashboard:
-- Authentication → Auth Hooks → "Before User Created" → Postgres → public.hook_before_user_created.
--
-- Accepted codes:
--   * a sign-up invite (signup_invites) while it is not revoked, expired or used up.
--     Admins create as many as they like; every member has 3 single-use links for friends.
--   * the invite link of a group magazine owned by an app admin, so a friend who gets
--     the admin's magazine link can create an account right away. (Only admins' magazines,
--     so members' magazine links don't bypass the 3-invite limit.)
-- The code travels in the new user's metadata (`invite_code`), set by the sign-up form.
-- Accounts without a valid code are refused, including new Google/Apple sign-ins;
-- existing accounts log in as before.

-- Admins create unlimited invites and answer invite requests. Add yourself once in the SQL editor:
--   insert into public.app_admins (user_id)
--   select id from auth.users where email = '<your email>';
create table public.app_admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
-- No policies: nobody reads or writes this table through the API. Use is_app_admin().

create function public.is_app_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.app_admins where user_id = (select auth.uid()));
$$;

create table public.signup_invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
  -- Who the link is for, only for the admin's overview.
  note text check (char_length(note) <= 80),
  -- null = any number of people.
  max_uses integer check (max_uses is null or max_uses > 0),
  use_count integer not null default 0,
  expires_at timestamptz,
  revoked_at timestamptz,
  -- Deleted with the account that created it.
  created_by uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.signup_invites enable row level security;
create policy "read own invites, admins all" on public.signup_invites
  for select to authenticated
  using (created_by = (select auth.uid()) or public.is_app_admin());
-- Writes only through the functions below.
revoke all on public.app_admins, public.signup_invites from anon, authenticated;
grant select on public.signup_invites to authenticated;

-- Whether a code currently lets someone create an account. Callable without signing in,
-- so the invite page can say early that a link no longer works. Reveals nothing else.
create function public.signup_invite_is_valid(p_code text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.signup_invites i
    where i.code = p_code
      and i.revoked_at is null
      and (i.expires_at is null or i.expires_at > now())
      and (i.max_uses is null or i.use_count < i.max_uses)
  ) or exists (
    select 1 from public.magazines g
    join public.app_admins a on a.user_id = g.owner_id
    where g.invite_code = p_code and g.type = 'group'
  );
$$;

-- How many people each member can invite. Change it with `create or replace` in a new migration.
create function public.member_invite_limit()
returns integer
language sql immutable set search_path = ''
as $$ select 3 $$;

-- How many of them a member has used. An invite takes a slot while it can still be
-- used or once someone signed up with it; revoked or expired unused ones give it back.
create function public.member_invite_slots_used(p_user uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer from public.signup_invites i
  where i.created_by = p_user
    and (i.use_count > 0 or (i.revoked_at is null and (i.expires_at is null or i.expires_at > now())));
$$;

-- What the invite page shows: how many links the caller may still create (null = no limit).
create function public.my_invites_left()
returns integer
language sql stable security definer set search_path = ''
as $$
  select case when public.is_app_admin() then null
    else greatest(0, public.member_invite_limit() - public.member_invite_slots_used((select auth.uid()))) end;
$$;

-- Admins choose freely. Everyone else gets single-use links valid for 30 days, 3 at a time.
create function public.create_signup_invite(
  p_note text default null,
  p_max_uses integer default 1,
  p_expires_at timestamptz default null
)
returns public.signup_invites
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_row public.signup_invites;
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if not public.is_app_admin() then
    -- One at a time per user, so two quick clicks can't both take the last slot.
    perform pg_advisory_xact_lock(hashtext(v_user::text));
    if public.member_invite_slots_used(v_user) >= public.member_invite_limit() then
      raise exception 'You have used all your invites' using errcode = '54000';
    end if;
    p_max_uses := 1;
    p_expires_at := now() + interval '30 days';
  end if;
  insert into public.signup_invites (note, max_uses, expires_at, created_by)
  values (nullif(trim(p_note), ''), p_max_uses, p_expires_at, v_user)
  returning * into v_row;
  return v_row;
end;
$$;

-- Admins revoke any invite, members their own.
create function public.revoke_signup_invite(p_invite_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.signup_invites set revoked_at = now()
  where id = p_invite_id and revoked_at is null
    and (created_by = (select auth.uid()) or public.is_app_admin());
  if not found then
    raise exception 'Invite not found' using errcode = 'P0002';
  end if;
end;
$$;

-- Requests from the public landing page. A row only lives until an admin answers it:
-- approving creates a single-use invite for that person and deletes the request,
-- declining just deletes it.
create table public.invite_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  email text not null check (char_length(email) between 3 and 254 and email like '%_@_%'),
  message text check (char_length(message) <= 500),
  created_at timestamptz not null default now()
);
create unique index invite_requests_email on public.invite_requests (lower(email));
alter table public.invite_requests enable row level security;
revoke all on public.invite_requests from anon, authenticated;
grant select on public.invite_requests to authenticated;
create policy "admins read requests" on public.invite_requests
  for select to authenticated using (public.is_app_admin());

-- Returns true for a new request, false if this email already has one waiting.
create function public.request_invite(p_name text, p_email text, p_message text default null)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  -- A cap against floods: nobody needs more than this many open requests.
  if (select count(*) from public.invite_requests) >= 200 then
    raise exception 'Too many open requests right now. Please try again later.'
      using errcode = '54000';
  end if;
  insert into public.invite_requests (name, email, message)
  values (trim(p_name), lower(trim(p_email)), nullif(trim(p_message), ''))
  on conflict (lower(email)) do nothing;
  return found;
end;
$$;

-- Creates a single-use invite (valid 30 days) for the request and removes the request.
-- Returns what the app needs to email the link.
create function public.approve_invite_request(p_request_id uuid)
returns table (code text, name text, email text)
language plpgsql security definer set search_path = ''
as $$
declare
  v_request public.invite_requests;
  v_code text;
begin
  if not public.is_app_admin() then
    raise exception 'Only admins can answer requests' using errcode = '42501';
  end if;
  delete from public.invite_requests r where r.id = p_request_id returning r.* into v_request;
  if v_request.id is null then
    raise exception 'This request was already answered' using errcode = 'P0002';
  end if;
  insert into public.signup_invites (note, max_uses, expires_at, created_by)
  values (v_request.name, 1, now() + interval '30 days', (select auth.uid()))
  returning signup_invites.code into v_code;
  return query select v_code, v_request.name, v_request.email;
end;
$$;

create function public.decline_invite_request(p_request_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_app_admin() then
    raise exception 'Only admins can answer requests' using errcode = '42501';
  end if;
  delete from public.invite_requests where id = p_request_id;
end;
$$;

-- The auth hook. Supabase Auth calls it (as supabase_auth_admin) before inserting a user.
create function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_code text := nullif(trim(event -> 'user' -> 'user_metadata' ->> 'invite_code'), '');
  v_invite_id uuid;
begin
  if v_code is not null then
    select i.id into v_invite_id
    from public.signup_invites i
    where i.code = v_code
      and i.revoked_at is null
      and (i.expires_at is null or i.expires_at > now())
      and (i.max_uses is null or i.use_count < i.max_uses)
    for update;
    if v_invite_id is not null then
      update public.signup_invites set use_count = use_count + 1 where id = v_invite_id;
      return '{}'::jsonb;
    end if;
    if exists (
      select 1 from public.magazines g
      join public.app_admins a on a.user_id = g.owner_id
      where g.invite_code = v_code and g.type = 'group'
    ) then
      return '{}'::jsonb;
    end if;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Issues is invite-only for now. Ask a friend for an invite link.'
  ));
end;
$$;

revoke execute on function
  public.is_app_admin(),
  public.signup_invite_is_valid(text),
  public.member_invite_limit(),
  public.member_invite_slots_used(uuid),
  public.my_invites_left(),
  public.create_signup_invite(text, integer, timestamptz),
  public.revoke_signup_invite(uuid),
  public.request_invite(text, text, text),
  public.approve_invite_request(uuid),
  public.decline_invite_request(uuid),
  public.hook_before_user_created(jsonb)
from public, anon, authenticated;
grant execute on function
  public.is_app_admin(),
  public.my_invites_left(),
  public.create_signup_invite(text, integer, timestamptz),
  public.revoke_signup_invite(uuid),
  public.approve_invite_request(uuid),
  public.decline_invite_request(uuid)
to authenticated;
grant execute on function
  public.signup_invite_is_valid(text),
  public.request_invite(text, text, text)
to anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
