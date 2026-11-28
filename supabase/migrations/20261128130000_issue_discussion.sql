-- Discussion: one comment thread per issue, for the members of the magazine.
--
-- * Only members of the issue's magazine read and write comments, before and after
--   publishing (comments of public magazines are not public).
-- * Replies nest: parent_id points at the comment being answered (same issue).
-- * Authors edit their own comments (edited_at is set). Deleting, by the author or by
--   the magazine owner, goes through delete_issue_comment(): the text is removed but the
--   row stays as a "Comment deleted" placeholder, so replies keep their place.
-- * Reactions are a fixed set of emoji, one of each per member and comment.
-- * issue_comment_reads remembers when a member last opened a discussion, for the
--   unread badge (unread_comment_counts()).
-- * Account deletion removes the user's comments (placeholders where others replied),
--   or keeps them without a name when the user keeps their published pages.

create table public.issue_comments (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues (id) on delete cascade,
  parent_id uuid references public.issue_comments (id) on delete cascade,
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  body text check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  check ((deleted_at is null) = (body is not null))
);
create index issue_comments_issue_created_idx on public.issue_comments (issue_id, created_at);
create index issue_comments_parent_idx on public.issue_comments (parent_id);
create index issue_comments_author_idx on public.issue_comments (author_id);

create table public.issue_comment_reactions (
  comment_id uuid not null references public.issue_comments (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '😂', '🎉', '👀')),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id, emoji)
);
create index issue_comment_reactions_user_idx on public.issue_comment_reactions (user_id);

create table public.issue_comment_reads (
  issue_id uuid not null references public.issues (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (issue_id, user_id)
);
create index issue_comment_reads_user_idx on public.issue_comment_reads (user_id);

-- True when the caller is a member of the issue's magazine.
create function public.can_discuss_issue(p_issue_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.issues i
    join public.magazine_members m on m.magazine_id = i.magazine_id
    where i.id = p_issue_id and m.user_id = (select auth.uid())
  );
$$;

-- New comments: the server sets the times; a reply must answer a live comment of the
-- same issue.
create function public.issue_comments_before_insert()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.created_at := now();
  new.edited_at := null;
  new.deleted_at := null;
  if new.parent_id is not null and not exists (
    select 1 from public.issue_comments p
    where p.id = new.parent_id and p.issue_id = new.issue_id and p.deleted_at is null
  ) then
    raise exception 'You can only reply to a comment in the same discussion'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger issue_comments_before_insert
  before insert on public.issue_comments
  for each row execute function public.issue_comments_before_insert();

create function public.issue_comments_before_update()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.body is distinct from old.body and new.deleted_at is null then
    new.edited_at := now();
  end if;
  return new;
end;
$$;

create trigger issue_comments_before_update
  before update on public.issue_comments
  for each row execute function public.issue_comments_before_update();

alter table public.issue_comments enable row level security;
alter table public.issue_comment_reactions enable row level security;
alter table public.issue_comment_reads enable row level security;

create policy "members read the discussion"
  on public.issue_comments for select to authenticated
  using (public.can_discuss_issue(issue_id));
create policy "members write comments"
  on public.issue_comments for insert to authenticated
  with check (author_id = (select auth.uid()) and public.can_discuss_issue(issue_id));
create policy "authors edit their comments"
  on public.issue_comments for update to authenticated
  using (
    author_id = (select auth.uid()) and deleted_at is null and public.can_discuss_issue(issue_id)
  )
  with check (
    author_id = (select auth.uid()) and deleted_at is null and public.can_discuss_issue(issue_id)
  );

-- Reactions follow their comment (the subquery runs with the reader's own RLS).
create policy "members read reactions"
  on public.issue_comment_reactions for select to authenticated
  using (exists (select 1 from public.issue_comments c where c.id = comment_id));
create policy "members react to live comments"
  on public.issue_comment_reactions for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.issue_comments c where c.id = comment_id and c.deleted_at is null
    )
  );
create policy "members remove their reactions"
  on public.issue_comment_reactions for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "users read their own read markers"
  on public.issue_comment_reads for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.issue_comments, public.issue_comment_reactions, public.issue_comment_reads
  from anon, authenticated;
grant select on public.issue_comments to authenticated;
grant insert (issue_id, parent_id, body) on public.issue_comments to authenticated;
grant update (body) on public.issue_comments to authenticated;
grant select, delete on public.issue_comment_reactions to authenticated;
grant insert (comment_id, emoji) on public.issue_comment_reactions to authenticated;
grant select on public.issue_comment_reads to authenticated;

-- Deletes a comment (its author, or the magazine owner as moderation). The row stays as a
-- placeholder without text so its replies keep their place; its reactions go.
create function public.delete_issue_comment(p_comment_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.issue_comments c
  set body = null, deleted_at = now()
  from public.issues i
  where c.id = p_comment_id
    and i.id = c.issue_id
    and c.deleted_at is null
    and (
      (c.author_id = (select auth.uid()) and public.can_discuss_issue(c.issue_id))
      or public.is_magazine_owner(i.magazine_id)
    );
  if not found then
    raise exception 'You cannot delete this comment' using errcode = '42501';
  end if;
  delete from public.issue_comment_reactions where comment_id = p_comment_id;
end;
$$;

-- Remembers that the caller has seen the discussion up to now.
create function public.mark_issue_discussion_read(p_issue_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.can_discuss_issue(p_issue_id) then
    raise exception 'You are not a member of this magazine' using errcode = '42501';
  end if;
  insert into public.issue_comment_reads (issue_id, user_id, last_read_at)
  values (p_issue_id, (select auth.uid()), now())
  on conflict (issue_id, user_id) do update set last_read_at = excluded.last_read_at;
end;
$$;

-- New comments by others per issue of a magazine, since the caller last opened that
-- discussion (or joined the magazine). Runs with the caller's rights, so RLS applies.
create function public.unread_comment_counts(p_magazine_id uuid)
returns table (issue_id uuid, unread integer)
language sql stable set search_path = ''
as $$
  select c.issue_id, count(*)::integer
  from public.issue_comments c
  join public.issues i on i.id = c.issue_id
  join public.magazine_members m
    on m.magazine_id = i.magazine_id and m.user_id = (select auth.uid())
  left join public.issue_comment_reads r
    on r.issue_id = c.issue_id and r.user_id = (select auth.uid())
  where i.magazine_id = p_magazine_id
    and c.deleted_at is null
    and c.author_id is distinct from (select auth.uid())
    and c.created_at > greatest(m.joined_at, coalesce(r.last_read_at, '-infinity'))
  group by c.issue_id;
$$;

-- Account deletion also handles comments (same function as before, plus the comments
-- block before the auth user is deleted).
create or replace function public.delete_my_account(p_keep_published boolean default false)
returns uuid[]
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_issues uuid[];
  v_kept_assets uuid[] := '{}';
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  -- Hand over group magazines that still have other members.
  update public.magazines g
  set owner_id = heir.user_id
  from (
    select distinct on (m.magazine_id) m.magazine_id, m.user_id
    from public.magazine_members m
    join public.magazines own on own.id = m.magazine_id
    where own.owner_id = v_user and m.user_id <> v_user
    order by m.magazine_id, m.joined_at, m.user_id
  ) heir
  where g.id = heir.magazine_id;

  delete from public.magazines where owner_id = v_user;

  -- Open issues: always delete.
  delete from public.spreads s
  using public.issues i
  where s.issue_id = i.id and s.owner_id = v_user and i.status = 'draft';

  if p_keep_published then
    -- Keep only the latest version of each remaining (published) spread.
    delete from public.spread_versions v
    using public.spreads s
    where v.spread_id = s.id
      and s.owner_id = v_user
      and v.id <> (
        select v2.id from public.spread_versions v2
        where v2.spread_id = s.id
        order by v2.created_at desc, v2.id desc
        limit 1
      );

    -- Uploads still used by those pages or by published covers stay.
    select coalesce(array_agg(a.id), '{}') into v_kept_assets
    from public.assets a
    where a.owner_id = v_user
      and (
        exists (
          select 1 from public.spread_versions v
          join public.spreads s on s.id = v.spread_id
          where s.owner_id = v_user and a.id = any (v.asset_ids)
        )
        or exists (
          select 1 from public.issues i
          where i.status = 'published' and a.id = any (i.cover_asset_ids)
        )
      );
    delete from public.assets where owner_id = v_user and id <> all (v_kept_assets);

    -- Remove the name from the tables of contents.
    update public.issues i
    set table_of_contents = (
      select coalesce(jsonb_agg(
        case when e ->> 'ownerId' = v_user::text
          then e || jsonb_build_object('ownerId', '', 'ownerName', 'Former member')
          else e
        end
        order by ord
      ), '[]'::jsonb)
      from jsonb_array_elements(i.table_of_contents) with ordinality as t (e, ord)
    )
    where i.status = 'published'
      and jsonb_typeof(i.table_of_contents) = 'array'
      and exists (
        select 1 from jsonb_array_elements(i.table_of_contents) e
        where e ->> 'ownerId' = v_user::text
      );
    -- spreads.owner_id and the kept assets' owner_id become null with the profile below.
  else
    -- Published issues that will lose pages.
    select coalesce(array_agg(distinct s.issue_id), '{}') into v_issues
    from public.spreads s
    where s.owner_id = v_user;

    delete from public.spreads where owner_id = v_user;
    delete from public.assets where owner_id = v_user;

    -- Close the gaps (two steps, because positions are unique per issue).
    update public.spreads set position = position + 100000
    where issue_id = any (v_issues);
    update public.spreads s
    set position = r.new_position
    from (
      select id, row_number() over (partition by issue_id order by position) as new_position
      from public.spreads
      where issue_id = any (v_issues)
    ) r
    where s.id = r.id;

    -- Rebuild the table of contents from the remaining pages.
    update public.issues i
    set table_of_contents = (
      select coalesce(
        jsonb_agg(
          e || jsonb_build_object(
            'position', s.position,
            'firstPage', s.position * 2,
            'lastPage', s.position * 2 + 1
          )
          order by s.position
        ),
        '[]'::jsonb
      )
      from jsonb_array_elements(coalesce(i.table_of_contents, '[]'::jsonb)) e
      join public.spreads s on s.id::text = e ->> 'spreadId' and s.issue_id = i.id
    )
    where i.id = any (v_issues);
  end if;

  -- Comments: kept without a name together with the published pages, otherwise removed.
  -- A comment others replied to stays as a "Comment deleted" placeholder (no text).
  if not p_keep_published then
    update public.issue_comments c
    set body = null, deleted_at = coalesce(c.deleted_at, now())
    where c.author_id = v_user
      and exists (select 1 from public.issue_comments r where r.parent_id = c.id);
    delete from public.issue_comments c
    where c.author_id = v_user
      and not exists (select 1 from public.issue_comments r where r.parent_id = c.id);
  end if;
  -- issue_comments.author_id becomes null with the profile below.

  delete from auth.users where id = v_user;
  return v_kept_assets;
end;
$$;

-- The data export also lists comments and reactions.
create or replace function public.export_my_data()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'exported_at', now(),
    'account', (
      select jsonb_build_object('id', u.id, 'email', u.email)
      from auth.users u where u.id = v_user
    ),
    'profile', (
      select jsonb_build_object(
        'username', p.username,
        'display_name', p.display_name,
        'avatar_url', p.avatar_url,
        'created_at', p.created_at
      )
      from public.profiles p where p.id = v_user
    ),
    'magazines', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', g.id,
        'title', g.title,
        'type', g.type,
        'visibility', g.visibility,
        'role', case when g.owner_id = v_user then 'owner' else 'member' end,
        'joined_at', m.joined_at
      ) order by m.joined_at), '[]'::jsonb)
      from public.magazine_members m
      join public.magazines g on g.id = m.magazine_id
      where m.user_id = v_user
    ),
    'spreads', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id,
        'title', s.title,
        'magazine', g.title,
        'issue_number', i.number,
        'issue_status', i.status,
        'position', s.position,
        'created_at', s.created_at,
        'design', latest.design,
        'saved_at', latest.created_at
      ) order by s.created_at), '[]'::jsonb)
      from public.spreads s
      join public.issues i on i.id = s.issue_id
      join public.magazines g on g.id = i.magazine_id
      left join lateral (
        select v.design, v.created_at from public.spread_versions v
        where v.spread_id = s.id
        order by v.created_at desc, v.id desc
        limit 1
      ) latest on true
      where s.owner_id = v_user
    ),
    'uploads', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id,
        'type', a.type,
        'mime_type', a.mime_type,
        'size_bytes', a.size_bytes,
        'width', a.width,
        'height', a.height,
        'created_at', a.created_at,
        'download_path', case when a.type = 'image'
          then '/api/assets/' || a.id || '/original' end
      ) order by a.created_at), '[]'::jsonb)
      from public.assets a
      where a.owner_id = v_user
    ),
    'comments', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id,
        'magazine', g.title,
        'issue_number', i.number,
        'reply_to', c.parent_id,
        'text', c.body,
        'created_at', c.created_at,
        'edited_at', c.edited_at,
        'deleted_at', c.deleted_at
      ) order by c.created_at), '[]'::jsonb)
      from public.issue_comments c
      join public.issues i on i.id = c.issue_id
      join public.magazines g on g.id = i.magazine_id
      where c.author_id = v_user
    ),
    'comment_reactions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'comment_id', r.comment_id,
        'emoji', r.emoji,
        'created_at', r.created_at
      ) order by r.created_at), '[]'::jsonb)
      from public.issue_comment_reactions r
      where r.user_id = v_user
    )
  );
end;
$$;

revoke execute on function
  public.can_discuss_issue(uuid),
  public.issue_comments_before_insert(),
  public.issue_comments_before_update(),
  public.delete_issue_comment(uuid),
  public.mark_issue_discussion_read(uuid),
  public.unread_comment_counts(uuid)
from public, anon;
grant execute on function
  public.can_discuss_issue(uuid),
  public.delete_issue_comment(uuid),
  public.mark_issue_discussion_read(uuid),
  public.unread_comment_counts(uuid)
to authenticated;
