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
- `delete_my_account()` deletes the caller (GDPR Art. 17): group magazines with other
  members pass to the member who joined first, other owned magazines are deleted, all the
  caller's spreads are deleted (also in published issues, whose positions and table of
  contents are then renumbered), and finally the `auth.users` row, which cascades to the
  profile, memberships and asset rows. The R2 files are deleted by `DELETE /api/account`
  (`src/routes/api/account.ts`), which calls this function.

## Tests

`supabase/tests/rls.test.sql` acts as different users and checks the rules above.
`supabase/tests/auto-publish.test.sql` checks publishing at the deadline and the library.
`supabase/tests/account.test.sql` checks the data export and account deletion.
`supabase/tests/run.sh` applies all migrations to a fresh database (with a small stand-in for
Supabase's `auth` schema, `supabase-stub.sql`) and runs the tests. CI runs it on every PR.
