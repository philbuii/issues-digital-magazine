# Migrations

SQL migrations for the Supabase database, applied in filename order. Never edit a migration
that has been applied; add a new one.

Apply them to the real project with the SQL Editor (paste each file in order) or with the CLI:
`npx supabase link --project-ref <ref>` and `npx supabase db push`.

Every table gets row-level security in the same migration that creates it.
Members must never be able to read another member's spreads before the issue is published.

## How access works (20261127010000_phase1_core.sql)

- **Reads** are filtered by RLS policies. Spreads, their versions and assets are visible to
  their owner, and to members (or, for public magazines, anyone signed in) only after the
  issue is published.
- **Writes** are limited by RLS plus column-level grants, so users can only change the
  columns listed in the migration (for example an issue's title and deadline, never its
  status or page order).
- **Actions with rules** run in `SECURITY DEFINER` functions that check `auth.uid()`
  themselves: `create_magazine`, `join_magazine`, `leave_magazine`, `rotate_invite_code`,
  `create_issue`, `publish_candidates`, `publish_issue`, the cover lock functions and
  `save_cover`.
- `publish_issue` re-checks the page order the app computed (every spread once, each
  member's spreads in creation order), refuses an empty issue, locks the issue and opens
  the next one, all in one transaction.

## Publishing at the deadline (20261127140000_auto_publish.sql)

- `publish_due_issues()` publishes every open issue whose `edit_deadline` has passed, the
  same way the owner's button does. The page order is shuffled in SQL with the same rule as
  `features/magazines/page-order.ts`. An issue with nothing in it stays open and its
  deadline moves on by a month.
- pg_cron runs it every 5 minutes (job `publish-due-issues`). The migration enables the
  extension itself where it is available, as on Supabase. Check the job under
  **Integrations → Cron** in the dashboard.
- Neither function can be called through the API.
- `library_issues` is a view (with the caller's rights) of the published issues of the
  user's magazines, for the library page.

## Data export and account deletion (20261128090000_account_deletion_export.sql)

- `export_my_data()` returns everything stored about the caller as JSON (account email,
  profile, magazines, spreads with their current design, uploads). The account page
  downloads it as a file (GDPR Art. 15/20).
- `delete_my_account(p_keep_published)` deletes the caller (GDPR Art. 17): group magazines
  with other members pass to the member who joined first, other owned magazines are
  deleted, spreads in open issues are deleted, and finally the `auth.users` row, which
  cascades to the profile and memberships.
  - Default: spreads in published issues are deleted too; positions and the table of
    contents are renumbered. All asset rows are deleted.
  - `p_keep_published = true` (the user's choice): published spreads stay with
    `owner_id = null`, only their latest version, listed as "Former member" in the table of
    contents. Uploads they (or published covers) use stay with `owner_id = null`;
    `assets.folder_id` still points at their R2 folder.
  - It returns the ids of the kept uploads. `DELETE /api/account`
    (`src/routes/api/account.ts`) deletes every other file in the user's R2 folder.

## Reader look (20261128110000_magazine_look.sql, 20261228140000_issue_look.sql)

- `issues.reader_look` holds the 3D reader's paper, page-turn and light settings as a JSON
  object, shared by everyone who reads the issue. Any member changes it with
  `set_issue_look()` until the issue is published; there is no direct write grant on the
  column. A new issue starts with the standard look. The app clamps every value to its range
  when it reads the object (`src/features/viewer3d/look.ts`).
- `magazines.reader_look` (one look for the whole magazine) is unused since 20261228140000.

## Issue discussion (20261128130000_issue_discussion.sql)

- `issue_comments`: one discussion per issue, readable and writable only by members of the
  magazine (`can_discuss_issue()`), before and after publishing. Public magazines do not make
  comments public. Replies nest through `parent_id` (same issue, live parent, checked by a
  trigger). Authors edit only `body`; `edited_at` is set by a trigger.
- `delete_issue_comment()`: the author or the magazine owner deletes a comment. The row
  stays without text (`deleted_at`) so its replies keep their place; its reactions go.
- `issue_comment_reactions`: a fixed set of emoji, one of each per member and comment.
- `issue_comment_reads` + `mark_issue_discussion_read()` + `unread_comment_counts()`: the
  unread badge (comments by others since you last opened the discussion or joined).
- `delete_my_account()` removes the user's comments (placeholders where others replied), or
  keeps them without a name with `p_keep_published = true`. `export_my_data()` lists comments
  and reactions.

## Tests

`supabase/tests/rls.test.sql` acts as different users and checks the rules above.
`supabase/tests/auto-publish.test.sql` checks publishing at the deadline and the library.
`supabase/tests/account.test.sql` checks the data export and account deletion.
`supabase/tests/discussion.test.sql` checks comments, replies, reactions and unread counts.
`supabase/tests/run.sh` applies all migrations to a fresh database (with a small stand-in for
Supabase's `auth` schema, `supabase-stub.sql`) and runs the tests. CI runs it on every PR.

## Invite-only sign-up (20261130120000_invite_only_signup.sql)

- New accounts need an invite code in their sign-up metadata (`invite_code`). The
  `hook_before_user_created` auth hook checks it and refuses everything else, including new
  Google/Apple accounts. It must be enabled in the dashboard (docs/setup.md, Supabase step 7).
- Valid codes: `signup_invites` that are not revoked, expired or used up, and the invite
  links of group magazines owned by an admin (`app_admins`).
- Every member can have 3 single-use invites (30 days) at a time; used ones keep counting,
  revoked or expired unused ones don't (`member_invite_limit()`). Admins have no limit.
- `invite_requests` holds requests from the start page until an admin accepts (creates a
  single-use invite) or declines; both delete the request.
