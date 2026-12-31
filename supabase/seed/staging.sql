-- Sample data for the staging project (made-up people, never real user data).
-- How to run and reset it: docs/setup.md → "Staging".
--
-- Needs a password for the sample accounts, set in the same session. This repo is public,
-- so don't write it in here:
--   select set_config('seed.password', '<password>', false);
--
-- Refuses to run on a database that already has users, so it can't touch production.

do $$
begin
  if exists (select 1 from auth.users) then
    raise exception 'This database already has users. The seed only runs on an empty staging project.';
  end if;
  if coalesce(length(current_setting('seed.password', true)), 0) < 12 then
    raise exception 'Set seed.password (at least 12 characters) first, see the top of this file.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Helpers (only for this session): Fabric.js objects in design units, where a spread is
-- 1680 × 1188. Pictures come from public/example/, so no uploads are needed.
-- ---------------------------------------------------------------------------

create function pg_temp.box(p_left int, p_top int, p_width int, p_height int, p_fill text)
returns jsonb language sql as $$
  select jsonb_build_object('type', 'Rect', 'originX', 'left', 'originY', 'top', 'left', p_left,
    'top', p_top, 'width', p_width, 'height', p_height, 'fill', p_fill);
$$;

create function pg_temp.dot(p_left int, p_top int, p_radius int, p_fill text)
returns jsonb language sql as $$
  select jsonb_build_object('type', 'Circle', 'originX', 'left', 'originY', 'top', 'left', p_left,
    'top', p_top, 'radius', p_radius, 'fill', p_fill);
$$;

create function pg_temp.words(p_left int, p_top int, p_width int, p_text text, p_size int,
  p_fill text default '#111111', p_font text default 'Inter')
returns jsonb language sql as $$
  select jsonb_build_object('type', 'Textbox', 'originX', 'left', 'originY', 'top', 'left', p_left,
    'top', p_top, 'width', p_width, 'text', p_text, 'fontSize', p_size, 'fill', p_fill,
    'fontFamily', p_font, 'lineHeight', 1.2);
$$;

create function pg_temp.picture(p_file text, p_left int, p_top int, p_width int, p_px int, p_py int)
returns jsonb language sql as $$
  select jsonb_build_object('type', 'Image', 'src', '/example/' || p_file, 'originX', 'left',
    'originY', 'top', 'left', p_left, 'top', p_top, 'width', p_px, 'height', p_py,
    'scaleX', p_width::numeric / p_px, 'scaleY', p_width::numeric / p_px);
$$;

create function pg_temp.page(p_background text, variadic p_objects jsonb[])
returns jsonb language sql as $$
  select jsonb_build_object('background', p_background, 'objects', to_jsonb(p_objects));
$$;

-- One double page with a saved design.
create function pg_temp.add_spread(p_issue uuid, p_owner uuid, p_title text, p_age interval, p_design jsonb)
returns void language plpgsql as $$
declare
  v_id uuid;
begin
  insert into public.spreads (issue_id, owner_id, title, created_at)
  values (p_issue, p_owner, p_title, now() - p_age) returning id into v_id;
  insert into public.spread_versions (spread_id, design) values (v_id, p_design);
end;
$$;

-- Publishes with the same function as the deadline job, then moves the date back.
create function pg_temp.publish(p_issue uuid, p_age interval)
returns uuid language plpgsql as $$
declare
  v_next uuid;
begin
  if not public.auto_publish_issue(p_issue) then
    raise exception 'Issue % was not published', p_issue;
  end if;
  update public.issues set published_at = now() - p_age, edit_deadline = now() - p_age
  where id = p_issue;
  select n.id into v_next from public.issues n
  join public.issues i on i.magazine_id = n.magazine_id
  where i.id = p_issue and n.status = 'draft';
  return v_next;
end;
$$;

-- ---------------------------------------------------------------------------
-- Accounts: all four sign in with the same password. The profile comes from a trigger.
-- ---------------------------------------------------------------------------

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  -- Supabase Auth can't read null in these.
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated',
  lower(name) || '@example.com',
  extensions.crypt(current_setting('seed.password'), extensions.gen_salt('bf')), now(),
  '{"provider": "email", "providers": ["email"]}', jsonb_build_object('display_name', name),
  now() - interval '100 days', now(), '', '', '', ''
from (values
  ('00000000-0000-4000-8000-00000000000a'::uuid, 'Anna'),
  ('00000000-0000-4000-8000-00000000000b'::uuid, 'Ben'),
  ('00000000-0000-4000-8000-00000000000c'::uuid, 'Clara'),
  ('00000000-0000-4000-8000-00000000000d'::uuid, 'David')
) as people (id, name);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
select gen_random_uuid(), id, id::text, 'email',
  jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), now(), now()
from auth.users;

-- ---------------------------------------------------------------------------
-- Magazines, issues, comments and invites
-- ---------------------------------------------------------------------------

do $$
declare
  anna constant uuid := '00000000-0000-4000-8000-00000000000a';
  ben constant uuid := '00000000-0000-4000-8000-00000000000b';
  clara constant uuid := '00000000-0000-4000-8000-00000000000c';
  david constant uuid := '00000000-0000-4000-8000-00000000000d';
  v_magazine uuid;
  v_first uuid;
  v_issue uuid;
  v_comment uuid;
begin
  -- Anna is the admin (unlimited invites, answers requests).
  insert into public.app_admins (user_id) values (anna);

  -- A group magazine with two published issues and one in progress.
  insert into public.magazines (title, type, owner_id, invite_code, created_at)
  values ('Sunday Club', 'group', anna, substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
    now() - interval '95 days')
  returning id into v_magazine;
  insert into public.magazine_members (magazine_id, user_id, joined_at) values
    (v_magazine, anna, now() - interval '95 days'),
    (v_magazine, ben, now() - interval '94 days'),
    (v_magazine, clara, now() - interval '93 days'),
    (v_magazine, david, now() - interval '60 days');

  insert into public.issues (magazine_id, number, title, created_at, cover_design)
  values (v_magazine, 1, 'Autumn', now() - interval '95 days', pg_temp.page('#000000',
    pg_temp.picture('houses.jpg', 840, -71, 845, 1000, 1508),
    pg_temp.words(900, 60, 720, 'Sunday Club', 110, '#ff7b00', 'Poppins'),
    pg_temp.picture('neon.jpg', 194, 253, 466, 1000, 1508)))
  returning id into v_first;
  perform pg_temp.add_spread(v_first, anna, 'Hello', '90 days', pg_temp.page('#ffffff',
    pg_temp.words(60, 60, 680, 'Four friends, one magazine, every month.', 72),
    pg_temp.box(840, 0, 840, 1188, '#ff7b00')));
  perform pg_temp.add_spread(v_first, ben, 'Worn in', '88 days', pg_temp.page('#ff0000',
    pg_temp.words(60, 60, 600, 'Worn in, not worn out.', 64),
    pg_temp.picture('shoes.jpg', 878, 404, 504, 684, 706)));
  perform pg_temp.add_spread(v_first, clara, '', '85 days', pg_temp.page('#0011ff',
    pg_temp.box(120, 126, 297, 297, '#eeff00'), pg_temp.dot(1197, 730, 185, '#11ff00')));
  v_issue := pg_temp.publish(v_first, '62 days');

  update public.issues set title = 'First frost', created_at = now() - interval '62 days',
    cover_design = pg_temp.page('#dfe8ee',
      pg_temp.dot(1010, 330, 250, '#ffffff'),
      pg_temp.words(900, 60, 720, 'Sunday Club', 110, '#1b2a38', 'Poppins'),
      pg_temp.words(900, 1080, 720, 'First frost', 48, '#1b2a38'))
  where id = v_issue;
  perform pg_temp.add_spread(v_issue, ben, 'Sketchbook', '50 days', pg_temp.page('#3b3b3b',
    pg_temp.picture('drawing.png', 341, 290, 986, 1200, 816)));
  perform pg_temp.add_spread(v_issue, ben, 'Night walk', '45 days', pg_temp.page('#0b0b16',
    pg_temp.picture('neon.jpg', 60, 80, 680, 1000, 1508),
    pg_temp.words(920, 120, 640, 'The city is quieter than you think.', 80, '#ffffff')));
  perform pg_temp.add_spread(v_issue, clara, 'Soup, three ways', '44 days', pg_temp.page('#f4e3c1',
    pg_temp.words(60, 60, 700, 'Soup, three ways', 96, '#7a2e0e', 'Playfair Display'),
    pg_temp.words(900, 120, 680, E'1. Pumpkin and ginger\n2. Leek and potato\n3. Whatever is left', 48)));
  perform pg_temp.add_spread(v_issue, david, 'I just joined', '40 days', pg_temp.page('#ffffff',
    pg_temp.dot(200, 380, 220, '#111111'),
    pg_temp.words(920, 480, 640, 'Hi, I am David.', 72)));
  v_issue := pg_temp.publish(v_issue, '31 days');

  update public.issues set title = 'New year', edit_deadline = now() + interval '20 days',
    created_at = now() - interval '31 days'
  where id = v_issue;
  perform pg_temp.add_spread(v_issue, anna, 'Resolutions', '6 days', pg_temp.page('#ffe5f0',
    pg_temp.words(60, 60, 700, 'Fewer resolutions, more Sundays.', 72)));
  perform pg_temp.add_spread(v_issue, ben, 'Work in progress', '4 days', pg_temp.page('#ffffff',
    pg_temp.box(100, 100, 640, 980, '#d7d7d7')));
  -- A claimed page nobody has worked on yet.
  insert into public.spreads (issue_id, owner_id, created_at) values (v_issue, clara, now() - interval '2 days');

  -- Discussions: replies, reactions and a deleted comment.
  insert into public.issue_comments (issue_id, author_id, body)
  values (v_first, clara, 'Our first issue! I love the cover.') returning id into v_comment;
  insert into public.issue_comments (issue_id, author_id, parent_id, body)
  values (v_first, anna, v_comment, 'Printed it and put it on the fridge.');
  insert into public.issue_comment_reactions (comment_id, user_id, emoji)
  values (v_comment, anna, '❤️'), (v_comment, ben, '❤️'), (v_comment, ben, '🎉');
  insert into public.issue_comments (issue_id, author_id, body)
  values (v_issue, david, 'What is the theme this month?') returning id into v_comment;
  insert into public.issue_comments (issue_id, author_id, parent_id, body)
  values (v_issue, anna, v_comment, 'New year, but anything goes.');
  insert into public.issue_comments (issue_id, author_id, body)
  values (v_issue, ben, 'Never mind.') returning id into v_comment;
  update public.issue_comments set body = null, deleted_at = now() where id = v_comment;

  -- A solo magazine that was just started.
  insert into public.magazines (title, type, owner_id) values ('Ben''s notes', 'solo', ben)
  returning id into v_magazine;
  insert into public.magazine_members (magazine_id, user_id) values (v_magazine, ben);
  insert into public.issues (magazine_id, number) values (v_magazine, 1);

  -- A public magazine, readable by everyone who is signed in.
  insert into public.magazines (title, type, owner_id, visibility)
  values ('Open Studio', 'solo', clara, 'public') returning id into v_magazine;
  insert into public.magazine_members (magazine_id, user_id) values (v_magazine, clara);
  insert into public.issues (magazine_id, number, title, cover_design)
  values (v_magazine, 1, 'Shapes', pg_temp.page('#11ff00',
    pg_temp.words(900, 60, 720, 'Open Studio', 110, '#0011ff', 'Poppins')))
  returning id into v_issue;
  perform pg_temp.add_spread(v_issue, clara, 'Shapes', '12 days', pg_temp.page('#eeff00',
    pg_temp.dot(240, 400, 200, '#0011ff'), pg_temp.box(1050, 380, 420, 420, '#ff0000')));
  perform pg_temp.publish(v_issue, '10 days');

  -- Sign-up invites (codes are random) and open requests.
  insert into public.signup_invites (note, max_uses, created_by) values ('Testing', null, anna);
  insert into public.signup_invites (note, max_uses, expires_at, created_by)
  values ('A friend', 1, now() + interval '30 days', ben);
  insert into public.invite_requests (name, email, message) values
    ('Emma', 'emma@example.com', 'Ben told me about this. I would love to make a page!'),
    ('Felix', 'felix@example.com', null);
end;
$$;
