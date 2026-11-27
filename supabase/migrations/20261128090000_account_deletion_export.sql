-- GDPR: users can download their data (Art. 15/20) and delete their account (Art. 17).
--
-- delete_my_account() removes everything that belongs to the caller:
--   * Group magazines they own pass to the member who joined first; magazines with no
--     other member (and all solo magazines) are deleted with their issues.
--   * All their spreads are deleted, also in published issues. This is the one exception
--     to "nothing changes after publishing": the remaining pages close the gap and the
--     table of contents is rebuilt, so the issue still reads correctly.
--   * Finally the auth user is deleted; the profile, memberships and asset rows go with
--     it (on delete cascade).
-- The image and font files in R2 are deleted by the server route that calls this
-- (src/routes/api/account.ts), because the database cannot reach R2.

create function public.delete_my_account()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_issues uuid[];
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

  -- Published issues that will lose pages.
  select coalesce(array_agg(distinct s.issue_id), '{}') into v_issues
  from public.spreads s
  join public.issues i on i.id = s.issue_id
  where s.owner_id = v_user and i.status = 'published';

  delete from public.spreads where owner_id = v_user;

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

  delete from auth.users where id = v_user;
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

revoke execute on function public.delete_my_account(), public.export_my_data()
  from public, anon;
grant execute on function public.delete_my_account(), public.export_my_data()
  to authenticated;
