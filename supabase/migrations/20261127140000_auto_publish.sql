-- Issues publish themselves when their edit deadline passes.
--
-- publish_due_issues() publishes every open issue whose deadline is over. It does the
-- same as the owner's publish button: shuffle the page order once (each member's
-- spreads keep their order), store the table of contents, lock the issue and open the
-- next one. An issue with nothing in it is not published; its deadline moves on by a
-- month instead.
--
-- pg_cron runs it every 5 minutes. On a database without pg_cron (the CI test
-- database) the schedule is skipped and the function can be called by hand.

-- Page order in SQL, matching shufflePublishOrder() in features/magazines/page-order.ts:
-- every spread gets a random key; within each member, the sorted keys go to that
-- member's spreads in the order they were made. Sorting by key then gives every
-- valid interleaving with equal chance.
create function public.auto_publish_issue(p_issue_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_issue public.issues;
  v_non_empty integer;
  v_spread_ids uuid[];
  v_toc jsonb;
begin
  select * into v_issue from public.issues where id = p_issue_id for update;
  if v_issue.id is null or v_issue.status <> 'draft' then
    return false;
  end if;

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
    update public.issues
    set edit_deadline = edit_deadline + interval '1 month'
    where id = p_issue_id;
    return false;
  end if;

  with by_creation as (
    select s.id, s.owner_id, s.title, p.display_name,
      row_number() over (partition by s.owner_id order by s.created_at, s.id) as n
    from public.spreads s
    join public.profiles p on p.id = s.owner_id
    where s.issue_id = p_issue_id
  ),
  keys as (
    select owner_id, k,
      row_number() over (partition by owner_id order by k) as n
    from (select owner_id, random() as k from by_creation) r
  ),
  ordered as (
    select b.id, b.owner_id, b.title, b.display_name,
      row_number() over (order by keys.k) as position
    from by_creation b
    join keys on keys.owner_id = b.owner_id and keys.n = b.n
  )
  select
    coalesce(array_agg(id order by position), '{}'),
    coalesce(jsonb_agg(jsonb_build_object(
      'position', position,
      'spreadId', id,
      'ownerId', owner_id,
      'ownerName', display_name,
      'title', btrim(title),
      'firstPage', position * 2,
      'lastPage', position * 2 + 1
    ) order by position), '[]')
  into v_spread_ids, v_toc
  from ordered;

  update public.spreads s
  set position = o.ord
  from unnest(v_spread_ids) with ordinality as o (spread_id, ord)
  where s.id = o.spread_id;

  update public.issues
  set status = 'published',
      published_at = now(),
      table_of_contents = v_toc,
      cover_locked_by = null,
      cover_locked_at = null
  where id = p_issue_id;

  insert into public.issues (magazine_id, number)
  values (v_issue.magazine_id, v_issue.number + 1);

  return true;
end;
$$;

create function public.publish_due_issues()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_count integer := 0;
begin
  for v_id in
    select id from public.issues
    where status = 'draft' and edit_deadline <= now()
    order by edit_deadline
  loop
    if public.auto_publish_issue(v_id) then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

-- Only the database itself (pg_cron) runs these; no API role may call them.
revoke execute on function public.auto_publish_issue(uuid) from public, anon, authenticated;
revoke execute on function public.publish_due_issues() from public, anon, authenticated;

-- The library: every published issue of the magazines the signed-in user belongs to.
-- The view runs with the caller's rights, so RLS on issues and magazines still applies.
create view public.library_issues
with (security_invoker = true)
as
  select
    i.id,
    i.magazine_id,
    m.title as magazine_title,
    i.number,
    i.title,
    i.published_at,
    jsonb_array_length(coalesce(i.table_of_contents, '[]'::jsonb)) as spread_count
  from public.issues i
  join public.magazines m on m.id = i.magazine_id
  where i.status = 'published' and public.is_magazine_member(i.magazine_id);

revoke all on public.library_issues from anon, authenticated;
grant select on public.library_issues to authenticated;

-- Schedule the job where pg_cron exists (Supabase: Database > Extensions > pg_cron).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('publish-due-issues', '*/5 * * * *', 'select public.publish_due_issues()');
  end if;
end;
$$;
