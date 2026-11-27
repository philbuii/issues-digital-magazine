-- Profile names are visible to yourself, to people who share a magazine with you, and
-- for members of public magazines. Everyone else's profile stays hidden.
-- (Replaces "profiles are readable by signed-in users" from the phase 1 migration.)

create function public.can_see_profile(p_user_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_user_id = (select auth.uid())
    or exists (
      select 1
      from public.magazine_members mine
      join public.magazine_members theirs on theirs.magazine_id = mine.magazine_id
      where mine.user_id = (select auth.uid()) and theirs.user_id = p_user_id
    )
    or exists (
      select 1
      from public.magazine_members m
      join public.magazines g on g.id = m.magazine_id
      where m.user_id = p_user_id and g.visibility = 'public'
    );
$$;

revoke execute on function public.can_see_profile(uuid) from public, anon;
grant execute on function public.can_see_profile(uuid) to authenticated;

drop policy "profiles are readable by signed-in users" on public.profiles;
create policy "profiles of co-members and public members are readable"
  on public.profiles for select to authenticated
  using (public.can_see_profile(id));
