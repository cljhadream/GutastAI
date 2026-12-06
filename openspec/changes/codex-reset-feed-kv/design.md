# Design

## Context

The tracker page fetches a fixed path `/data/codex-resets.json`, validated
against the feed contract in `src/pages/codex-reset/resets.ts`. Today that path
is a committed static file, so publishing a refresh needs a rebuild + redeploy,
which the Cloudflare Pages free tier's build limit makes unsuitable for hourly
updates. The original change explicitly reserved "a future Pages Function + KV
(serving the same path)" for this. The site already runs a Pages Function
(`functions/api/ip/[ip].ts`) and deploys with `wrangler pages deploy dist`.

## Goals / Non-Goals

**Goals:**

- Publish an hourly feed update to production with no rebuild or redeploy.
- Never leave the page without data, even when KV is empty or unavailable.
- Keep the page code, the feed contract, and the attribution credit unchanged.
- Keep the rest of the site on free unlimited static requests.

**Non-Goals:**

- Changing the feed schema or the page.
- Running the schedule inside Cloudflare (the job stays a local scheduled task).
- Serving anything other than the feed from KV.

## Decisions

### 1. Serve the feed from KV through a Pages Function

`functions/data/codex-resets.json.ts` maps to the exact route
`/data/codex-resets.json` (Pages strips the trailing `.ts` extension; verified
with `wrangler pages functions build`, which emitted `routePath:
"/data/codex-resets.json"`). Pages Functions take precedence over static assets
at the same path, so the function serves the path while the built static file
remains the fallback. The function reads the namespace bound as `CODEX_RESET_KV`
under the key `feed` and returns it as `application/json`.

### 2. Fall back to the committed static seed

On a KV miss — unbound namespace, empty value, or a read error — the function
calls `context.next()`, which serves the committed static seed at the same path.
This keeps local `vite dev` / `vite preview` (no binding) and a cold start (empty
namespace) working, and prevents a KV outage from taking the page down.

### 3. Short revalidation window

A KV-served response sets `Cache-Control: public, max-age=0,
s-maxage=300, must-revalidate`. The page already fetches with `cache:
'no-cache'`, so a new generation is picked up within minutes while the edge is
shielded from a KV read per page view.

### 4. Route only the feed (and `/api/*`) to Functions

`public/_routes.json` includes `/api/*` and `/data/codex-resets.json` and
excludes nothing else, so every other path stays a free static asset (the
documented way to keep unlimited free static requests). New non-`/api` Function
routes must be added here.

### 5. Publish from the hourly job with wrangler

`refresh-feed.mjs --kv` writes the local seed first, then runs
`wrangler kv key put feed --path <file> --namespace-id <id> --remote` using the
package's own bin with `process.execPath` (no shell, so no quoting concerns).
This reuses the wrangler login already used for deploys, so no separate API token
is needed. The namespace id comes from `CODEX_RESET_KV_NAMESPACE_ID`; the run
fails before writing when `--kv` is set without it.

Alternatives considered: an hourly redeploy — rejected (Pages free-tier build
limit). A Cloudflare cron Worker pulling the source — rejected (the user chose a
local scheduled task). A scoped REST API token — rejected in favour of reusing
the existing wrangler auth.

## Risks / Trade-offs

- [KV is eventually consistent across edge locations] → acceptable for an
  hourly-updated feed; the short s-maxage window bounds staleness.
- [The publish token must include Workers KV Storage: Edit] → documented in
  `SKILL.md`; a missing permission surfaces as a non-zero exit in the task log.
- [`_routes.json` must list new Function routes] → documented in the Function
  header, `_routes.json`, and `SKILL.md`; omitting a route degrades gracefully to
  the static asset rather than erroring.
- [A KV read failure would blank the feed] → the function treats any read error
  as a miss and serves the static seed.

## Migration Plan

Deploy is additive: the function and `_routes.json` ship with the next normal
deploy; until KV is seeded the path serves the committed seed exactly as today.
Roll back by deleting the two new files and redeploying — the static seed keeps
serving.

## Open Questions

- (none)
