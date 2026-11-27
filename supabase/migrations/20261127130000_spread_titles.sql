-- Spreads get an optional title, set by their owner while the issue is open. It is shown
-- in the table of contents next to the member's name.

alter table public.spreads
  add column title text not null default '' check (char_length(title) <= 120);

create policy "owners rename their draft spreads"
  on public.spreads for update to authenticated
  using (owner_id = (select auth.uid()) and public.can_contribute_to_issue(issue_id))
  with check (owner_id = (select auth.uid()) and public.can_contribute_to_issue(issue_id));

grant update (title) on public.spreads to authenticated;

-- publish_candidates also returns the title (the return type changes, so recreate it).
drop function public.publish_candidates(uuid);

create function public.publish_candidates(p_issue_id uuid)
returns table (
  id uuid,
  owner_id uuid,
  owner_name text,
  title text,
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
    s.title,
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

revoke execute on function public.publish_candidates(uuid) from public, anon;
grant execute on function public.publish_candidates(uuid) to authenticated;
