-- The look of the 3D reader (paper, page turns, light), shared by everyone who reads a
-- magazine. Any member can change it through set_magazine_look(); the app reads the
-- values as numbers and clamps them to their ranges, so unknown keys are harmless.

alter table public.magazines
  add column reader_look jsonb not null default '{}'::jsonb
    check (jsonb_typeof(reader_look) = 'object' and pg_column_size(reader_look) <= 4096);

create function public.set_magazine_look(p_magazine_id uuid, p_look jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_magazine_member(p_magazine_id) then
    raise exception 'Only members can change the look' using errcode = '42501';
  end if;
  update public.magazines set reader_look = coalesce(p_look, '{}'::jsonb)
  where id = p_magazine_id;
end;
$$;

revoke execute on function public.set_magazine_look(uuid, jsonb) from public, anon;
grant execute on function public.set_magazine_look(uuid, jsonb) to authenticated;
