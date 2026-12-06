# Proposal

## Why

The `/codex-reset` feed is currently a committed static file
(`public/data/codex-resets.json`), so a data refresh only reaches production
through a full rebuild + redeploy. The site deploys to Cloudflare Pages, whose
free tier caps build/deploy frequency, so an hourly refresh cannot be an hourly
redeploy. The page's design already fixed the feed path and explicitly reserved
"a future Pages Function + KV (serving the same path)" for zero-redeploy
updates.

## What Changes

- Add a Pages Function at the fixed feed path
  (`functions/data/codex-resets.json.ts`) that serves the feed from Cloudflare KV
  (`CODEX_RESET_KV`, key `feed`), falling back to the committed static seed on a
  KV miss so the page always has data.
- Add `public/_routes.json` so only `/api/*` and `/data/codex-resets.json` invoke
  Functions; every other path stays a free static asset.
- Extend the refresh script
  (`.trae/skills/codex-reset-feed/scripts/refresh-feed.mjs`) with a `--kv` mode
  that publishes the same JSON to KV via the locally authenticated wrangler, so
  the hourly job updates production with no redeploy.
- The feed contract, the page code, and the attribution credit are unchanged.

Explicit non-goals: changing the feed schema; moving the page off the static
build; any scheduling mechanism inside Cloudflare (the job stays a local
scheduled task).

## Capabilities

### New Capabilities
- `codex-reset-feed-serving`: How the fixed feed path is served at runtime — KV
  as the live source, the static-seed fallback, the freshness window, and the
  selective routing that keeps the rest of the site static.

### Modified Capabilities
- (none — the feed contract is unchanged; how the file is stored and published
  remains outside `codex-reset-feed`)

## Impact

- New files: `functions/data/codex-resets.json.ts`, `public/_routes.json`.
- Modified: `.trae/skills/codex-reset-feed/scripts/refresh-feed.mjs` (KV
  publish), `.trae/skills/codex-reset-feed/SKILL.md` (setup + hourly command).
- One-time Cloudflare setup: a KV namespace bound to the `gutast` Pages project
  as `CODEX_RESET_KV`, and `CODEX_RESET_KV_NAMESPACE_ID` available to the hourly
  job. No new dependencies; no page-code changes.
