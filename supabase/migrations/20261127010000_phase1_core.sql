-- Phase 1: profiles, magazines, members, issues, spreads, spread versions, assets.
--
-- Privacy rule: a member sees only their own spreads until the issue is published.
-- This is enforced here with row-level security, not in the UI.
--
-- Writes that must keep invariants (creating a magazine, joining, publishing, the cover
-- lock) go through SECURITY DEFINER functions that check auth.uid() themselves.
-- Direct table writes are limited with RLS policies plus column-level grants.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.magazine_type as enum ('group', 'solo');
create type public.magazine_visibility as enum ('private', 'public');
create type public.issue_status as enum ('draft', 'published');
create type public.asset_type as enum ('image', 'font');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique check (username ~ '^[a-z0-9_]{3,30}$'),
  display_name text not null check (char_length(display_name) between 1 and 60),
  avatar_url text,
  created_at timestamptz not null default now()
);

create table public.magazines (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  type public.magazine_type not null default 'group',
  owner_id uuid not null references public.profiles (id) on delete cascade,
  visibility public.magazine_visibility not null default 'private',
  -- Solo magazines have no invite code.
  invite_code text unique,
  created_at timestamptz not null default now()
);

create table public.magazine_members (
  magazine_id uuid not null references public.magazines (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (magazine_id, user_id)
);
create index magazine_members_user_idx on public.magazine_members (user_id);

create table public.issues (
  id uuid primary key default gen_random_uuid(),
  magazine_id uuid not null references public.magazines (id) on delete cascade,
  number integer not null check (number > 0),
  title text not null default '' check (char_length(title) <= 120),
  status public.issue_status not null default 'draft',
  edit_deadline timestamptz not null default (now() + interval '1 month'),
  published_at timestamptz,
  table_of_contents jsonb,
  -- The cover is designed by all members together, one person at a time.
  cover_design jsonb,
  cover_asset_ids uuid[] not null default '{}',
  cover_locked_by uuid references public.profiles (id) on delete set null,
  cover_locked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (magazine_id, number),
  check ((status = 'published') = (published_at is not null))
);
-- One open (draft) issue per magazine at a time.
create unique index issues_one_draft_per_magazine
  on public.issues (magazine_id) where status = 'draft';

create table public.spreads (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Set once, when the issue is published (1-based, in reading order).
  position integer check (position > 0),
  cover_thumbnail_asset_id uuid,
  unique (issue_id, position)
);
create index spreads_issue_idx on public.spreads (issue_id);
create index spreads_owner_idx on public.spreads (owner_id);

-- Each autosave adds a row; the newest row is the current design. Older rows are
-- pruned to the last 20 per spread (full version history comes in phase 3).
create table public.spread_versions (
  id uuid primary key default gen_random_uuid(),
  spread_id uuid not null references public.spreads (id) on delete cascade,
  design jsonb not null,
  -- Filled by a trigger from every "assetId" in the design, so asset access can follow
  -- spread access (see the assets policy).
  asset_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  check (octet_length(design::text) < 2000000)
);
create index spread_versions_spread_created_idx
  on public.spread_versions (spread_id, created_at desc);
create index spread_versions_asset_ids_idx on public.spread_versions using gin (asset_ids);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  type public.asset_type not null,
  -- The R2 key is derived from owner_id, id and ext (src/lib/r2/keys.ts), never stored
  -- as free text, so a row can only ever point into its owner's own folder.
  ext text not null check (ext ~ '^[a-z0-9]{1,5}$'),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  width integer,
  height integer,
  created_at timestamptz not null default now()
);
create index assets_owner_idx on public.assets (owner_id);
create index issues_cover_asset_ids_idx on public.issues using gin (cover_asset_ids);

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER so policies can use them without recursion)
-- ---------------------------------------------------------------------------

create function public.is_magazine_member(p_magazine_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.magazine_members
    where magazine_id = p_magazine_id and user_id = (select auth.uid())
  );
$$;

create function public.is_magazine_owner(p_magazine_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.magazines
    where id = p_magazine_id and owner_id = (select auth.uid())
  );
$$;

-- True when the issue is a draft and the caller is a member of its magazine.
create function public.can_contribute_to_issue(p_issue_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.issues i
    join public.magazine_members m on m.magazine_id = i.magazine_id
    where i.id = p_issue_id and i.status = 'draft' and m.user_id = (select auth.uid())
  );
$$;

-- True when the caller may read the finished issue (member, or public magazine).
create function public.can_read_published_issue(p_issue_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.issues i
    join public.magazines g on g.id = i.magazine_id
    where i.id = p_issue_id
      and i.status = 'published'
      and (
        g.visibility = 'public'
        or exists (
          select 1 from public.magazine_members m
          where m.magazine_id = g.id and m.user_id = (select auth.uid())
        )
      )
  );
$$;

-- Every "assetId" value anywhere in a Fabric.js design.
create function public.design_asset_ids(p_design jsonb)
returns uuid[]
language sql immutable set search_path = ''
as $$
  select coalesce(array_agg(distinct (v #>> '{}')::uuid), '{}')
  from jsonb_path_query(coalesce(p_design, '{}'::jsonb), 'lax $.**.assetId') as v
  where jsonb_typeof(v) = 'string'
    and (v #>> '{}') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- A profile for every new auth user.
create function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'New member'
    ), 60),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.spread_versions_before_insert()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.asset_ids := public.design_asset_ids(new.design);
  new.created_at := now();
  return new;
end;
$$;

create trigger spread_versions_set_asset_ids
  before insert on public.spread_versions
  for each row execute function public.spread_versions_before_insert();

create function public.spread_versions_prune()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.spread_versions
  where spread_id = new.spread_id
    and id not in (
      select id from public.spread_versions
      where spread_id = new.spread_id
      order by created_at desc, id desc
      limit 20
    );
  return null;
end;
$$;

create trigger spread_versions_keep_last_20
  after insert on public.spread_versions
  for each row execute function public.spread_versions_prune();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.magazines enable row level security;
alter table public.magazine_members enable row level security;
alter table public.issues enable row level security;
alter table public.spreads enable row level security;
alter table public.spread_versions enable row level security;
alter table public.assets enable row level security;

-- Profiles: names are not secret (needed for members lists and later group search).
create policy "profiles are readable by signed-in users"
  on public.profiles for select to authenticated using (true);
create policy "users update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Magazines: members (and anyone, for public ones) can read. Creating goes through
-- create_magazine(); only the owner edits the title and visibility.
create policy "members read their magazines"
  on public.magazines for select to authenticated
  using (visibility = 'public' or public.is_magazine_member(id));
create policy "owners update their magazines"
  on public.magazines for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owners delete their magazines"
  on public.magazines for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Members: you see the members of magazines you belong to. Joining and leaving go
-- through join_magazine() and leave_magazine().
create policy "members see co-members"
  on public.magazine_members for select to authenticated
  using (public.is_magazine_member(magazine_id));

-- Issues: members read; the owner edits title and deadline of a draft.
-- Status, positions and the table of contents only change in publish_issue().
create policy "members read issues"
  on public.issues for select to authenticated
  using (public.is_magazine_member(magazine_id) or public.can_read_published_issue(id));
create policy "owners edit draft issues"
  on public.issues for update to authenticated
  using (status = 'draft' and public.is_magazine_owner(magazine_id))
  with check (status = 'draft' and public.is_magazine_owner(magazine_id));

-- Spreads: your own, or any spread of a published issue you can read.
create policy "read own spreads or published spreads"
  on public.spreads for select to authenticated
  using (owner_id = (select auth.uid()) or public.can_read_published_issue(issue_id));
create policy "members claim spreads in draft issues"
  on public.spreads for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and position is null
    and public.can_contribute_to_issue(issue_id)
  );
create policy "owners delete their draft spreads"
  on public.spreads for delete to authenticated
  using (owner_id = (select auth.uid()) and public.can_contribute_to_issue(issue_id));

-- Spread versions follow their spread. Only the spread's owner writes, only while draft.
create policy "read versions of readable spreads"
  on public.spread_versions for select to authenticated
  using (
    exists (
      select 1 from public.spreads s
      where s.id = spread_id
        and (s.owner_id = (select auth.uid()) or public.can_read_published_issue(s.issue_id))
    )
  );
create policy "spread owners save versions while draft"
  on public.spread_versions for insert to authenticated
  with check (
    exists (
      select 1 from public.spreads s
      where s.id = spread_id
        and s.owner_id = (select auth.uid())
        and public.can_contribute_to_issue(s.issue_id)
    )
  );

-- Assets: the owner, plus anyone who can read a design or cover that uses the asset.
-- (The subqueries run with the reader's own RLS, so spread privacy carries over.)
create policy "read own or used assets"
  on public.assets for select to authenticated
  using (
    owner_id = (select auth.uid())
    or exists (select 1 from public.spread_versions v where assets.id = any (v.asset_ids))
    or exists (select 1 from public.issues i where assets.id = any (i.cover_asset_ids))
  );
create policy "users add their own assets"
  on public.assets for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "users delete their own assets"
  on public.assets for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Explicit grants (they don't rely on the project's "expose new tables" setting).
-- RLS decides which rows; these decide which operations and columns.
revoke all on public.profiles, public.magazines, public.magazine_members, public.issues,
  public.spreads, public.spread_versions, public.assets from anon, authenticated;
grant usage on schema public to authenticated;

grant select on public.profiles to authenticated;
grant update (username, display_name, avatar_url) on public.profiles to authenticated;

grant select, delete on public.magazines to authenticated;
grant update (title, visibility) on public.magazines to authenticated;

grant select on public.magazine_members to authenticated;

grant select on public.issues to authenticated;
grant update (title, edit_deadline) on public.issues to authenticated;

grant select, delete on public.spreads to authenticated;
grant insert (issue_id, owner_id) on public.spreads to authenticated;

grant select on public.spread_versions to authenticated;
grant insert (spread_id, design) on public.spread_versions to authenticated;

grant select, delete on public.assets to authenticated;
grant insert (id, owner_id, type, ext, mime_type, size_bytes, width, height)
  on public.assets to authenticated;

-- ---------------------------------------------------------------------------
-- RPC functions
-- ---------------------------------------------------------------------------

-- Creates a magazine, makes the caller its owner and first member, and opens issue 1.
create function public.create_magazine(p_title text, p_type public.magazine_type)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid;
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  insert into public.magazines (title, type, owner_id, invite_code)
  values (
    trim(p_title),
    p_type,
    v_user,
    case when p_type = 'group'
      then substr(replace(gen_random_uuid()::text, '-', ''), 1, 12) end
  )
  returning id into v_id;

  insert into public.magazine_members (magazine_id, user_id) values (v_id, v_user);
  insert into public.issues (magazine_id, number) values (v_id, 1);
  return v_id;
end;
$$;

-- What a not-yet-member may see about an invite: just the title.
create function public.magazine_by_invite(p_code text)
returns table (id uuid, title text, is_member boolean)
language sql stable security definer set search_path = ''
as $$
  select g.id, g.title, public.is_magazine_member(g.id)
  from public.magazines g
  where g.invite_code = p_code and g.type = 'group' and (select auth.uid()) is not null;
$$;

create function public.join_magazine(p_code text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid;
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  select id into v_id from public.magazines where invite_code = p_code and type = 'group';
  if v_id is null then
    raise exception 'Invite link is not valid' using errcode = 'P0002';
  end if;
  insert into public.magazine_members (magazine_id, user_id)
  values (v_id, v_user)
  on conflict do nothing;
  return v_id;
end;
$$;

-- New invite link (the old one stops working).
create function public.rotate_invite_code(p_magazine_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_code text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
begin
  update public.magazines set invite_code = v_code
  where id = p_magazine_id and owner_id = (select auth.uid()) and type = 'group';
  if not found then
    raise exception 'Only the owner can change the invite link' using errcode = '42501';
  end if;
  return v_code;
end;
$$;

-- Leaving deletes your spreads in unpublished issues; published pages stay.
create function public.leave_magazine(p_magazine_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if public.is_magazine_owner(p_magazine_id) then
    raise exception 'The owner cannot leave their own magazine' using errcode = '42501';
  end if;
  delete from public.spreads s
  using public.issues i
  where s.issue_id = i.id
    and i.magazine_id = p_magazine_id
    and i.status = 'draft'
    and s.owner_id = v_user;
  delete from public.magazine_members
  where magazine_id = p_magazine_id and user_id = v_user;
end;
$$;

-- The owner opens a new issue (only when none is open; publishing opens the next one).
create function public.create_issue(p_magazine_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_magazine_owner(p_magazine_id) then
    raise exception 'Only the owner can open an issue' using errcode = '42501';
  end if;
  insert into public.issues (magazine_id, number)
  select p_magazine_id, coalesce(max(number), 0) + 1
  from public.issues where magazine_id = p_magazine_id
  returning id into v_id;
  return v_id;
end;
$$;

-- Progress members may see while an issue is open, without seeing anyone's pages.
create function public.issue_progress(p_issue_id uuid)
returns table (spread_count integer, contributor_count integer)
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer, count(distinct s.owner_id)::integer
  from public.spreads s
  join public.issues i on i.id = s.issue_id
  where s.issue_id = p_issue_id and public.is_magazine_member(i.magazine_id);
$$;

-- What the owner needs to compute the page order and table of contents at publish
-- time: ids, owners and dates, never the designs themselves.
create function public.publish_candidates(p_issue_id uuid)
returns table (
  id uuid,
  owner_id uuid,
  owner_name text,
  created_at timestamptz,
  is_empty boolean
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.issues i
    where i.id = p_issue_id and i.status = 'draft' and public.is_magazine_owner(i.magazine_id)
  ) then
    raise exception 'Only the owner can publish an open issue' using errcode = '42501';
  end if;

  return query
  select
    s.id,
    s.owner_id,
    p.display_name,
    s.created_at,
    coalesce(jsonb_array_length(coalesce(latest.design -> 'objects', '[]'::jsonb)) = 0, true)
  from public.spreads s
  join public.profiles p on p.id = s.owner_id
  left join lateral (
    select v.design from public.spread_versions v
    where v.spread_id = s.id
    order by v.created_at desc, v.id desc
    limit 1
  ) latest on true
  where s.issue_id = p_issue_id;
end;
$$;

-- Publishes an issue: checks the given order, stores positions and the table of
-- contents, locks the issue, and opens the next one. The order is computed by the
-- app (src/features/magazines/page-order.ts); this function verifies it contains
-- every spread exactly once and keeps each member's spreads in creation order.
create function public.publish_issue(
  p_issue_id uuid,
  p_spread_ids uuid[],
  p_table_of_contents jsonb
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_issue public.issues;
  v_total integer;
  v_non_empty integer;
  v_next uuid;
begin
  select * into v_issue from public.issues where id = p_issue_id for update;
  if v_issue.id is null
    or v_issue.status <> 'draft'
    or not public.is_magazine_owner(v_issue.magazine_id) then
    raise exception 'Only the owner can publish an open issue' using errcode = '42501';
  end if;

  select count(*) into v_total from public.spreads where issue_id = p_issue_id;

  if coalesce(cardinality(p_spread_ids), 0) <> v_total
    or (select count(distinct x) from unnest(p_spread_ids) x) <> v_total
    or exists (
      select 1 from unnest(p_spread_ids) x
      where not exists (select 1 from public.spreads s where s.id = x and s.issue_id = p_issue_id)
    ) then
    raise exception 'The page order is out of date, please try again' using errcode = '40001';
  end if;

  -- Each member's spreads must keep the order they were made in.
  if exists (
    select 1
    from (
      select
        s.owner_id,
        o.ord,
        row_number() over (partition by s.owner_id order by o.ord) as by_position,
        row_number() over (partition by s.owner_id order by s.created_at, s.id) as by_creation
      from unnest(p_spread_ids) with ordinality as o (spread_id, ord)
      join public.spreads s on s.id = o.spread_id
    ) t
    where t.by_position <> t.by_creation
  ) then
    raise exception 'Each member''s pages must keep their order' using errcode = '22023';
  end if;

  -- A completely empty issue is not published.
  select count(*) into v_non_empty
  from public.spreads s
  where s.issue_id = p_issue_id
    and exists (
      select 1 from (
        select v.design from public.spread_versions v
        where v.spread_id = s.id
        order by v.created_at desc, v.id desc
        limit 1
      ) latest
      where jsonb_array_length(coalesce(latest.design -> 'objects', '[]'::jsonb)) > 0
    );
  if v_non_empty = 0
    and jsonb_array_length(coalesce(v_issue.cover_design -> 'objects', '[]'::jsonb)) = 0 then
    raise exception 'An empty issue cannot be published' using errcode = '22023';
  end if;

  update public.spreads s
  set position = o.ord
  from unnest(p_spread_ids) with ordinality as o (spread_id, ord)
  where s.id = o.spread_id;

  update public.issues
  set status = 'published',
      published_at = now(),
      table_of_contents = p_table_of_contents,
      cover_locked_by = null,
      cover_locked_at = null
  where id = p_issue_id;

  insert into public.issues (magazine_id, number)
  values (v_issue.magazine_id, v_issue.number + 1)
  returning id into v_next;

  return v_next;
end;
$$;

-- Cover lock: one editor at a time; a lock older than 5 minutes is free again.
create function public.acquire_cover_lock(p_issue_id uuid)
returns table (locked_by uuid, locked_by_name text, locked_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if not public.can_contribute_to_issue(p_issue_id) then
    raise exception 'You cannot edit this cover' using errcode = '42501';
  end if;

  update public.issues
  set cover_locked_by = v_user, cover_locked_at = now()
  where id = p_issue_id
    and (
      cover_locked_by is null
      or cover_locked_by = v_user
      or cover_locked_at < now() - interval '5 minutes'
    );

  return query
  select i.cover_locked_by, p.display_name, i.cover_locked_at
  from public.issues i
  left join public.profiles p on p.id = i.cover_locked_by
  where i.id = p_issue_id;
end;
$$;

create function public.release_cover_lock(p_issue_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  update public.issues
  set cover_locked_by = null, cover_locked_at = null
  where id = p_issue_id and cover_locked_by = (select auth.uid());
$$;

create function public.save_cover(p_issue_id uuid, p_design jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if octet_length(p_design::text) >= 2000000 then
    raise exception 'Cover design is too large' using errcode = '54000';
  end if;
  -- Allowed for the lock holder, or when nobody holds the lock (e.g. the last save
  -- of an editor that just closed and released it).
  update public.issues
  set cover_design = p_design,
      cover_asset_ids = public.design_asset_ids(p_design),
      cover_locked_at = case when cover_locked_by is null then null else now() end
  where id = p_issue_id
    and status = 'draft'
    and (cover_locked_by is null or cover_locked_by = (select auth.uid()))
    and public.can_contribute_to_issue(p_issue_id);
  if not found then
    raise exception 'Someone else is editing the cover' using errcode = '55P03';
  end if;
end;
$$;

-- Storage used by the caller, for the upload quota.
create function public.my_storage_bytes()
returns bigint
language sql stable security definer set search_path = ''
as $$
  select coalesce(sum(size_bytes), 0)::bigint from public.assets
  where owner_id = (select auth.uid());
$$;

-- Only signed-in users may call the RPC functions.
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.is_magazine_member(uuid),
  public.is_magazine_owner(uuid),
  public.can_contribute_to_issue(uuid),
  public.can_read_published_issue(uuid),
  public.design_asset_ids(jsonb),
  public.create_magazine(text, public.magazine_type),
  public.magazine_by_invite(text),
  public.join_magazine(text),
  public.rotate_invite_code(uuid),
  public.leave_magazine(uuid),
  public.create_issue(uuid),
  public.issue_progress(uuid),
  public.publish_candidates(uuid),
  public.publish_issue(uuid, uuid[], jsonb),
  public.acquire_cover_lock(uuid),
  public.release_cover_lock(uuid),
  public.save_cover(uuid, jsonb),
  public.my_storage_bytes()
to authenticated;
