# CLAUDE.md

Guidance for Claude Code (and humans) working in this repo.

**Issues** is a web app where friends make monthly magazine issues together. Each member
designs their own double pages (spreads) in a desktop editor, and the published issue is
read as a 3D magazine with flipping pages.

The full product and technical plan lives here:
https://claude.ai/artifact/GA3XzuMqeX3QoMGo4t4Cit ("Magazine editor: foundation plan").
Follow it. If a task conflicts with the plan, ask before deviating.

## Stack (do not swap without asking)

| Layer           | Choice                                                                     |
| --------------- | -------------------------------------------------------------------------- |
| Framework       | TanStack Start (React 19, TypeScript strict, file-based routes, SSR)       |
| 2D editor       | Fabric.js                                                                  |
| 3D viewer       | Three.js via React Three Fiber + drei                                      |
| UI              | Tailwind CSS v4 + shadcn/ui (`npx shadcn@latest add <component>`)          |
| State           | Zustand for editor state, TanStack Query for server data                   |
| Auth + database | Supabase (Postgres, Auth, row-level security), Frankfurt region            |
| File storage    | Cloudflare R2 (binding `ASSETS_BUCKET`), not Supabase Storage              |
| Hosting         | Cloudflare Workers (`@cloudflare/vite-plugin`, config in `wrangler.jsonc`) |
| Tests           | Vitest (logic), Playwright (one end-to-end smoke test)                     |

## Commands

```bash
npm run dev          # local dev server on http://localhost:3000 (runs in the Workers runtime)
npm run check        # lint + format check + typecheck + unit tests: run before every commit
npm run lint         # ESLint
npm run format       # Prettier (write)
npm run typecheck    # tsc --noEmit
npm test             # Vitest, once
npm run test:e2e     # Playwright smoke test (builds and previews the app)
npm run test:db      # migrations + RLS tests against Postgres (needs PG* env vars, see README)
npm run build        # production build
npm run cf-typegen   # regenerate worker-configuration.d.ts after editing wrangler.jsonc
```

## Folder rules

```
src/
  routes/                 pages (TanStack file routes). Keep thin: data loading + layout.
  features/editor/        2D editor: Fabric.js canvas, Zustand store, tools, autosave
  features/viewer3d/      3D magazine (reader view + editor side preview, same component)
  features/magazines/     magazines, members, issues, spreads, publishing logic
  components/ui/          shadcn/ui components (generated, edit sparingly)
  lib/                    shared: env, supabase/, r2/, page-format, utils
  test/                   Vitest setup
supabase/migrations/      SQL migrations (one per change, with RLS in the same file)
e2e/                      Playwright tests
```

- Import from `src` with the `~/` alias (`import { cn } from '~/lib/utils'`).
- Code used by one feature stays inside that feature. Move it to `lib/` only when a second feature needs it.
- Never edit `src/routeTree.gen.ts` or `worker-configuration.d.ts`; they are generated.
- Tests sit next to the code: `foo.ts` → `foo.test.ts`.

## Code rules

- TypeScript strict, no `any`, no non-null `!` outside tests. Let TanStack types infer; don't cast.
- Code in routes and loaders runs on **both** server and client. Put secrets, Supabase admin
  calls and R2 access in `createServerFn` handlers or server routes only.
  `src/lib/r2/bucket.ts` and `src/lib/supabase/server.ts` are server-only.
- Only `VITE_`-prefixed env vars reach the browser, and only public values may use that prefix.
  Server secrets go in `.dev.vars` locally and `wrangler secret put` in production.
- Check auth inside every private server function, not only in route `beforeLoad`.
- 3D and canvas code is browser-only: render it client-side (lazy import / `ssr: false` route).

## Product rules that must hold

- Privacy: members see only their own spreads until the issue is published. Enforce this
  with Supabase row-level security, not just the UI.
- A spread is one A4 double page (420 × 297 mm), see `src/lib/page-format.ts`. The cover is a
  double page too: right half = front cover, left half = back cover.
- Only a magazine's owner publishes by hand; otherwise the issue publishes itself when its
  deadline passes (pg_cron, `publish_due_issues()` in SQL). Publishing locks the issue,
  shuffles page order once (each member's spreads keep their order, see
  `features/magazines/page-order.ts` and its SQL twin `auto_publish_issue()`) and generates
  the table of contents. Nothing changes after that.
  The one exception is account deletion (GDPR): `delete_my_account()` removes the user's
  spreads from published issues too and renumbers the rest, unless the user chooses to keep
  them anonymously (then `spreads.owner_id` and `assets.owner_id` are null; R2 keys use
  `assets.folder_id`).
- Privacy law (DSGVO): no third-party requests from the browser (fonts are self-hosted,
  no analytics), only the auth cookies. Keep `/privacy` and `/datenschutz` in step with what the app does
  when you add a service or a new kind of personal data.
- Spread designs are stored as Fabric.js JSON; images and fonts are referenced by asset id, never embedded.
- Uploads: images up to 20 MB, fonts a few MB, about 100 MB per user on the free tier.

## Workflow

- One branch and one PR per feature, small enough to review in one sitting.
- Run `npm run check` before pushing. CI runs the same checks plus the build and smoke test.
- Database changes go through a new migration in `supabase/migrations/`; never edit an applied one.
  Add RLS tests for new rules in `supabase/tests/` and update `src/lib/supabase/database.types.ts`.
- Styling: use the design tokens in `src/styles/app.css` (via Tailwind classes like
  `bg-background`, `text-muted-foreground`), never hard-coded colors or fonts. The visual
  design is Philip's to define; keep UI neutral and functional until he does.
