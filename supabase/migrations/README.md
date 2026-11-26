# Migrations

SQL migrations for the Supabase database, applied in filename order.

Create one with `npx supabase migration new <name>` and apply it with
`npx supabase db push` (after `npx supabase link --project-ref <ref>`).

Every table gets row-level security in the same migration that creates it.
Members must never be able to read another member's spreads before the issue is published.
