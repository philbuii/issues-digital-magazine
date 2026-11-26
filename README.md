# Issues

Make a magazine with your friends. Everyone designs their own double page in a desktop
editor, and each month the finished issue opens as a 3D magazine you can flip through.

Plan: [Magazine editor: foundation plan](https://claude.ai/artifact/GA3XzuMqeX3QoMGo4t4Cit).
Conventions for contributors and Claude Code: [CLAUDE.md](./CLAUDE.md).

## Run it locally

Requires Node 22+.

```bash
npm install
cp .env.example .env.local     # then fill in the Supabase values
npm run dev                    # http://localhost:3000
```

The home page works without Supabase values; features that talk to the database need them.

```bash
npm run check      # lint, format, types, unit tests
npm run test:e2e   # Playwright smoke test (first time: npx playwright install chromium)
```

## One-time setup (cloud accounts)

These steps need your own accounts, so they are not automated. No secrets go in the repo.

### 1. Supabase (database + auth)

1. Create a project at [supabase.com](https://supabase.com) in **Central EU (Frankfurt)**.
2. In **Project Settings → API**, copy the project URL and the **publishable** key into
   `.env.local` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Login providers (email, magic link, Google, Apple) are set up in Phase 1.

### 2. Cloudflare R2 (images and fonts)

1. Create a Cloudflare account and enable R2 (free tier, needs a payment method on file).
2. Create the bucket in the EU jurisdiction:
   ```bash
   npx wrangler login
   npx wrangler r2 bucket create issues-assets --jurisdiction eu
   ```
   The name must match `wrangler.jsonc`.

### 3. Deploy from GitHub (Cloudflare Workers Builds)

1. In the Cloudflare dashboard: **Workers & Pages → Create → Import a repository**, and pick
   `philbuii/issues-digital-magazine`.
2. Build command `npm run build`, deploy command `npx wrangler deploy`, production branch `main`.
3. Turn on **builds for non-production branches**, so every PR gets its own preview URL.
4. Under **Settings → Build → Variables**, add `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY` (they are baked in at build time).

After that, every merge to `main` deploys, and GitHub Actions runs lint, types, tests and the
smoke test on every PR.

### 4. Domain

Not chosen yet. Once bought, add it under the Worker's **Settings → Domains & Routes**.
