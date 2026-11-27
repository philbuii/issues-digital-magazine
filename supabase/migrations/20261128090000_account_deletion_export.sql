-- GDPR: users can download their data (Art. 15/20) and delete their account (Art. 17).
--
-- delete_my_account(p_keep_published) removes everything that belongs to the caller:
--   * Group magazines they own pass to the member who joined first; magazines with no
--     other member (and all solo magazines) are deleted with their issues.
--   * Spreads in open (draft) issues are always deleted.
--   * Spreads in published issues: by default deleted too. This is the one exception to
--     "nothing changes after publishing": the remaining pages close the gap and the
--     table of contents is rebuilt, so the issue still reads correctly.
--     With p_keep_published = true (the user's own choice) they stay anonymously instead:
--     owner_id becomes null, only the latest version is kept, the table of contents shows
--     "Former member" instead of the name, and the images and fonts those pages or
--     published covers use stay (also without an owner). Everything else is deleted.
--   * Finally the auth user is deleted; the profile, memberships and the other asset rows
--     go with it (on delete cascade / set null).
-- It returns the ids of the uploads that were kept. The server route that calls it
-- (src/routes/api/account.ts) deletes all other files in R2, which the database cannot reach.

-- Published spreads and their images can outlive their owner (anonymous pages).
alter table public.spreads alter column owner_id drop not null;
alter table public.spreads drop constraint spreads_owner_id_fkey;
alter table public.spreads add constraint spreads_owner_id_fkey
  foreign key (owner_id) references public.profiles (id) on delete set null;

alter table public.assets alter column owner_id drop not null;
alter table public.assets drop constraint assets_owner_id_fkey;
alter table public.assets add constraint assets_owner_id_fkey
  foreign key (owner_id) references public.profiles (id) on delete set null;

-- The R2 folder an asset lives in (users/<folder_id>/...). Equal to owner_id, but kept
-- when the owner is deleted, so anonymous pages still find their images.
alter table public.assets add column folder_id uuid;
update public.assets set folder_id = owner_id;
alter table public.assets alter column folder_id set not null;

create function public.assets_set_folder()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.folder_id := new.owner_id;
  return new;
end;
$$;

create trigger assets_set_folder
  before insert on public.assets
  for each row execute function public.assets_set_folder();

create function public.delete_my_account(p_keep_published boolean default false)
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

  delete from auth.users where id = v_user;
  return v_kept_assets;
end;
$$;

-- Everything stored about the caller, as one JSON document for the download.
-- Designs are the current version of each spread; image files are listed with the
-- path they can be downloaded from while signed in.
create function public.export_my_data()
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
    )
  );
end;
$$;

revoke execute on function public.delete_my_account(boolean), public.export_my_data()
  from public, anon;
grant execute on function public.delete_my_account(boolean), public.export_my_data()
  to authenticated;
