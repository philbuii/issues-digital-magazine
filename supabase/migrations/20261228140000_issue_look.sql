-- The look of the 3D reader belongs to one issue instead of the whole magazine: changing
-- it for the open issue leaves the others alone, and a new issue starts with the standard
-- look. Like everything else in an issue, it is fixed once the issue is published.

alter table public.issues
  add column reader_look jsonb not null default '{}'::jsonb
    check (jsonb_typeof(reader_look) = 'object' and pg_column_size(reader_look) <= 4096);

-- The magazine's look was set for the issue being made, so only the open issue takes it
-- over. Published issues go back to the standard look.
update public.issues i
set reader_look = g.reader_look
from public.magazines g
where g.id = i.magazine_id and i.status = 'draft';

create function public.set_issue_look(p_issue_id uuid, p_look jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.issues set reader_look = coalesce(p_look, '{}'::jsonb)
  where id = p_issue_id
    and status = 'draft'
    and public.can_contribute_to_issue(p_issue_id);
  if not found then
    raise exception 'Only members can change the look, and only before the issue is published'
      using errcode = '42501';
  end if;
end;
$$;

revoke execute on function public.set_issue_look(uuid, jsonb) from public, anon;
grant execute on function public.set_issue_look(uuid, jsonb) to authenticated;

-- magazines.reader_look is no longer used. It stays for now, so that the app version that
-- is live while this migration runs can still read it.
drop function public.set_magazine_look(uuid, jsonb);
comment on column public.magazines.reader_look is 'Unused: replaced by issues.reader_look.';
