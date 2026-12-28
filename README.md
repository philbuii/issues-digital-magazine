# Issues

Make a magazine with your friends. Everyone designs their own double page in a desktop
editor, and each month the finished issue opens as a 3D magazine you can flip through.

Plan: [Magazine editor: foundation plan](https://claude.ai/artifact/GA3XzuMqeX3QoMGo4t4Cit).
Conventions for contributors and Claude Code: [CLAUDE.md](./CLAUDE.md).

## Run it locally

Requires Node 22+.

```bash
npm install
npm run dev:secrets            # http://localhost:3000, values come from Infisical (see below)
```

Without Infisical: `cp .env.example .env.local`, fill in the Supabase values, then `npm run dev`.

The home page works without Supabase values; features that talk to the database need them.

```bash
npm run check      # lint, format, types, unit tests
npm run test:e2e   # Playwright smoke test (first time: npx playwright install chromium)
npm run test:db    # migrations + row-level security tests against a plain Postgres (see below)
```

### Secrets (Infisical)

All config values live in one [Infisical](https://infisical.com) project (free plan) instead
of `.env` files. Environments: `dev` (local) and `prod` (issuesmag.app).

| Name                            | Secret?                      | Where it is used                                        |
| ------------------------------- | ---------------------------- | ------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | no, public                   | browser bundle; Cloudflare build variable               |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | no, public (RLS protects it) | browser bundle; Cloudflare build variable               |
| `ANTHROPIC_API_KEY`             | **yes**                      | GitHub Actions (security review), synced from Infisical |
| server secrets (later)          | **yes**                      | Worker secrets, synced from Infisical (Cloudflare sync) |

Once per machine:

```bash
brew install infisical/get-cli/infisical   # macOS; other systems: infisical.com/docs/cli
infisical login                            # pick "Infisical Cloud (EU)" if the project is there
infisical init                             # in the repo; pick the project, writes .infisical.json
```

`.infisical.json` only holds the project id and is safe to commit. After that,
`npm run dev:secrets` injects the `dev` values into `vite dev`. Delete `.env.local` once it works.

`VITE_` values are baked into the browser bundle, so anyone can read them; Infisical just keeps
them in one place. The Supabase publishable key is meant to be public: row-level security is
what protects the data. Never put the Supabase **secret** (service role) key in a `VITE_` var.

### Local Supabase (optional, needs Docker)

The easiest way to try the whole app locally, without touching the real project:

```bash
npx supabase init            # once; creates supabase/config.* (don't commit secrets)
npx supabase start           # starts Postgres, Auth and the API, applies supabase/migrations
```

Put the printed `API_URL` and `PUBLISHABLE_KEY` into `.env.local` as `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY`, run `npm run dev`, and sign up with any email (local Auth
doesn't send confirmation mails). The full end-to-end test runs against it:

```bash
E2E_FULL_FLOW=1 npm run test:e2e -- full-flow
```

`npm run test:db` needs a Postgres you can reach with `psql` (set `PGHOST`, `PGUSER`,
`PGPASSWORD`); with the local Supabase running: `PGHOST=127.0.0.1 PGPORT=54322 PGUSER=postgres
PGPASSWORD=postgres npm run test:db`. CI runs it on every PR.

### Staging (PR previews)

PR previews run against their own Supabase project, `issues-digital-magazine-staging`
(Frankfurt), so testing a change never touches real users. `src/lib/staging-env.ts` holds its
URL and publishable key; `vite.config.ts` applies them to every Cloudflare build that is not
`main`. Production keeps using the Cloudflare build variables.

- **Database changes:** apply a new migration to staging first, test it in the PR preview, then
  apply it to production, then merge. Migrations should only add things; remove old columns and
  functions in a later PR, once no live version uses them.
- **Sample data:** `supabase/seed/staging.sql` creates four made-up accounts (`anna@`, `ben@`,
  `clara@` and `david@example.com`; Anna is the admin) with magazines, issues, comments and
  invites. In the staging project's SQL Editor, run it together with this first line:
  `select set_config('seed.password', '<password for all four>', false);`
  It refuses to run on a database that already has users.
- **Reset:** on staging only, run `delete from auth.users;` (this deletes every account with its
  magazines), then seed again.
- **Auth settings** are per project and not part of the migrations: repeat Supabase steps 4 and 7
  below for staging (URL configuration with the preview URL, and the sign-up hook).
- The free plan pauses a project after a week without use. Previews then can't log in until you
  press **Restore** in the Supabase dashboard.

## One-time setup (cloud accounts)

These steps need your own accounts, so they are not automated. No secrets go in the repo.

### 1. Supabase (database + auth)

1. Create a project at [supabase.com](https://supabase.com) in **Central EU (Frankfurt)**.
2. In **Project Settings → API**, copy the project URL and the **publishable** key into
   `.env.local` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. The URL is just
   `https://<ref>.supabase.co`, without `/rest/v1` or a trailing slash.
3. Apply the database migrations (tables, row-level security, functions). Either:
   - **Dashboard:** open **SQL Editor**, paste each file from `supabase/migrations/` in
     filename order, and run it. Or
   - **CLI:** `npx supabase login`, `npx supabase link --project-ref <ref>`, then
     `npx supabase db push`.
4. **Authentication → URL Configuration:**
   - Site URL: `https://issuesmag.app`.
   - Redirect URLs: add `https://issuesmag.app/**`,
     `https://*-issues-digital-magazine.philipbui1009.workers.dev/**` (PR previews) and
     `http://localhost:3000/**`.
5. **Authentication → Sign In / Providers:**
   - Email is on by default (password and magic link both use it). "Confirm email" can stay on.
     Keep "Allow new users to sign up" **on**: the invite check below decides who may.
   - Google and Apple sign-in are switched off in the app for now (`SOCIAL_PROVIDERS` in
     `src/routes/login.tsx`). To bring one back: Google needs an OAuth client in Google Cloud
     (type "Web application") with the redirect URI Supabase shows; Apple needs an Apple
     Developer account (99 $/year), a Services ID and a key. Update `/privacy` too.
6. Supabase's built-in email sender is rate-limited (a few mails per hour). Before inviting
   friends, add an SMTP provider under **Authentication → Emails → SMTP Settings**.
7. **Invite-only sign-up** (`20261130120000_invite_only_signup.sql`):
   - **Authentication → Auth Hooks → Add hook → "Before User Created"**, type **Postgres**,
     schema `public`, function `hook_before_user_created`. Without this hook anyone can sign up.
   - Make yourself admin once in the **SQL Editor**:
     `insert into public.app_admins (user_id) select id from auth.users where email = '<your email>';`
   - Copy `supabase/templates/reset-password.html` into **Emails → Templates → Reset password**.
   - For invite emails (to friends whose request you accept, and to you for each new request)
     the Worker needs a Resend API key: in Resend, **API Keys → Create** with "Sending access"
     for `issuesmag.app`. Put it in Infisical `prod` as `RESEND_API_KEY`, plus
     `INVITE_NOTIFY_EMAIL` (where request notifications go). Locally, `.dev.vars` works too.
     Without them everything still works; the app then shows you the link to send yourself.

### 2. Cloudflare R2 (images and fonts)

1. Create a Cloudflare account and enable R2 (free tier, needs a payment method on file).
2. Create the bucket in the EU jurisdiction:
   ```bash
   npx wrangler login
   npx wrangler r2 bucket create issues-assets --jurisdiction eu
   npx wrangler r2 bucket create issues-assets-preview --jurisdiction eu
   ```
   The names must match `wrangler.jsonc`. PR previews use the second bucket, so they never
   touch real uploads.

### 3. Deploy from GitHub (Cloudflare Workers Builds)

1. In the Cloudflare dashboard: **Workers & Pages → Create → Import a repository**, and pick
   `philbuii/issues-digital-magazine`.
2. Build command `npm run build`, deploy command `npx wrangler deploy`, production branch `main`.
3. Turn on **builds for non-production branches**, so every PR gets its own preview URL.
4. Under **Settings → Build → Variables**, add `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY` (they are baked in at build time). Copy them from
   Infisical `prod`; they are public, so a manual copy is fine.
   PR previews don't need them: they always use staging (see "Staging (PR previews)" above).
5. Runtime secrets for the Worker (`RESEND_API_KEY`, `INVITE_NOTIFY_EMAIL`, see Supabase step 7) come from Infisical's **Cloudflare Workers** secret
   sync (`prod` → Worker `issues-digital-magazine`), not from `wrangler secret put`.

After that, every merge to `main` deploys, and GitHub Actions runs lint, types, tests and the
smoke test on every PR.

### 4. Domain

The app runs at **https://issuesmag.app**. `wrangler.jsonc` attaches it to the Worker as a
custom domain on every deploy, so the domain must be a zone in the same Cloudflare account
(bought through Cloudflare Registrar, or added under **Add a domain** with Cloudflare's
nameservers). Cloudflare creates the DNS record and certificate itself. Production is only
served on the domain; PR previews get their own `*.workers.dev` URL (`preview_urls`).
