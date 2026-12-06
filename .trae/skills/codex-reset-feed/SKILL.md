---
name: codex-reset-feed
description: Refresh the Codex reset feed from the free codex-resets.com public API and (optionally) publish it to Cloudflare KV. Self-contained: the folder can be copied to any machine with Node 18+ and run without the repo. Use when the user asks to update or refresh Codex reset data, run the hourly reset-feed job, or fix stale data on the /codex-reset page. Do not use for editing the page UI.
---

# Codex Reset Feed

Produce the JSON feed the `/codex-reset` page consumes. One run = fetch the
public API, map it to the feed contract, validate, and write the feed file —
and, with `--kv`, publish the same JSON to Cloudflare KV so it goes live with no
redeploy. Everything is resolved relative to this folder, so the skill runs from
the repo or from a bare copy on another machine.

## Run

```bash
node <skill-folder>/scripts/refresh-feed.mjs
```

In the GutastAI repo `<skill-folder>` is `.trae/skills/codex-reset-feed`; on a
copied bundle it is wherever you unzipped it.

Useful flags:

- `--dry-run` fetch and print a summary without writing.
- `--out <path>` override the output path (default: the repo seed
  `public/data/codex-resets.json` inside GutastAI, otherwise
  `<skill-folder>/data/codex-resets.json`).
- `--url <api>` override the source endpoint.
- `--allow-empty` permit writing an empty `resets` array (otherwise an empty
  result is treated as a failure so a broken source never wipes the feed).
- `--kv` also publish the feed to Cloudflare KV (see below); `--no-kv` forces it
  off; `--kv-key <key>` overrides the KV key (default `feed`).

The script prints a summary line per step and exits non-zero on failure. It
fails safe: a fetch or validation error leaves the existing file and KV value
untouched, so the site keeps serving the last known-good data. With `--kv` the
local file is written first and the KV publish second, so a KV failure still
exits non-zero (visible in the task log) without discarding the fetched data.

## Environment

The script is self-contained — it needs no repo checkout. Prepare the machine
once:

1. **Node.js ≥ 18** (it uses the global `fetch`); Node 20 LTS recommended. Check
   with `node --version`.
2. **wrangler** — only for `--kv`. Install it into the skill folder:

   ```bash
   cd <skill-folder>   # the folder holding this SKILL.md
   npm install
   ```

   The script finds `node_modules/wrangler` by walking up from itself, so no
   global install or PATH setup is required. Skip this step if you never pass
   `--kv`.
3. **Cloudflare auth** — only for `--kv`. Log in once:

   ```bash
   npx wrangler login
   ```

   or export `CLOUDFLARE_API_TOKEN` carrying **Workers KV Storage: Edit**.
4. **Namespace id** — the value from the one-time setup below:

   ```powershell
   setx CODEX_RESET_KV_NAMESPACE_ID "<namespace-id>"     # Windows (persists)
   export CODEX_RESET_KV_NAMESPACE_ID="<namespace-id>"   # macOS / Linux
   ```

### Running on another machine

Copy this skill folder over and follow Environment above. The code is portable,
but two things must match the GutastAI deployment — otherwise the run reports
success while the live site never updates:

- the **Cloudflare account**: `wrangler login` / `CLOUDFLARE_API_TOKEN` must
  reach the same account that owns the `gutast` Pages project;
- the **namespace id**: the same `CODEX_RESET_KV` namespace bound to that
  project.

Without `--kv` the run works anywhere: it only writes
`<skill-folder>/data/codex-resets.json` locally.

## Source

`https://codex-resets.com/api/resets?locale=zh-CN` — a free public API, no key.
It returns `{ scheduled, events[], watch, stats }`; each event carries
`tweet_id`, `tweet_url`, `text` (English), `announced_at`, `reset_type`
(`regular` / `banked`), `source`, and `display_text` (Chinese).

### Why this endpoint, not the documented `/api/v1/*`

The documented API at `https://codex-resets.com/api/docs` (OpenAPI at
`/api/openapi.json`) is not used because it carries **English only**, and the
feed contract needs `textZh`:

| | `/api/resets?locale=zh-CN` (used) | `/api/v1/resets` (documented) |
|---|---|---|
| Chinese text | `display_text` present | absent (`text` is English) |
| Tombstone / URL | `tweet_url` present | nested in `source.url` |
| Pagination | none, full list in one call | cursor-based, `limit` ≤ 100 |

The locale endpoint returns every record with the Chinese translation in a
single request, so no pagination and no translation step. It is the same
endpoint that backs the site's own `/zh-CN` page, and the docs confirm the API
is free with the same link-back requirement handled under Attribution below.
(For reference, `/api/v1/status` exposes `latest_reset`, `scheduled_reset`,
`active_watch`, and `stats`; `/api/v1/resets` adds ETag/Cache-Control/429
`Retry-After`. This script already honours 429; an ETag conditional request was
considered and skipped as pointless for an hourly poll.)

## Attribution (required)

The API is free **only if you link back**. Keep a visible credit on the page,
for example:

```html
数据来自 <a href="https://codex-resets.com" rel="noopener">Codex Resets</a>
```

Do not remove or hide this credit while the feed uses this API.

## Contract

The output must satisfy the feed contract in
`src/pages/codex-reset/resets.ts` (spec
`openspec/changes/codex-reset-page/specs/codex-reset-feed/spec.md`): fields
`id`, `type`, `confirmed`, `announcedAt`, `effectiveAt`, `tweetUrl`, `textEn`,
`textZh`, `machineTranslated`, optional `source`; timestamps UTC ISO-8601 with a
trailing `Z`. The script maps and self-validates against this contract before
writing.

## Serving fresh data (Pages Function + KV)

The feed is served at the fixed path `/data/codex-resets.json` by two pieces:

- `functions/data/codex-resets.json.ts` — a Pages Function returning the feed
  from the KV namespace bound as `CODEX_RESET_KV` (key `feed`). On a KV miss
  (empty namespace, no binding, or a read error) it falls through to the
  committed static seed at the same path, so the page always has data.
- `public/_routes.json` — routes only `/api/*` and `/data/codex-resets.json`
  through Functions; every other path stays a free static asset. Add any new
  non-`/api` Function route here, or it will silently fall back to static.

Because the function reads KV per request, an hourly run reaches production
without a rebuild or redeploy (which the Pages free tier's build limit rules
out).

### One-time setup

1. Create the namespace and note its id:

   ```bash
   npx wrangler kv namespace create CODEX_RESET_KV
   ```

2. Bind it to the Pages project so the function can read it: dashboard →
   Workers & Pages → `gutast` → Settings → Functions → KV namespace bindings →
   variable name `CODEX_RESET_KV` → select the namespace.

3. Make the id available to the hourly job (set it for the user that runs the
   task):

   ```powershell
   setx CODEX_RESET_KV_NAMESPACE_ID "<namespace-id>"
   ```

4. Seed KV once so the first visitor hits a populated feed (run from any
   prepared machine):

   ```bash
   node <skill-folder>/scripts/refresh-feed.mjs --kv
   ```

The publish uses the locally authenticated wrangler (the same login used for
`npm run deploy`); no separate API token is needed. That token/login must
include **Workers KV Storage: Edit**.

## Run it hourly

The script is a single idempotent run; schedule it every hour with `--kv`.

Windows (Task Scheduler), with `<skill-folder>` filled in:

```powershell
schtasks /Create /TN "GutastCodexResetFeed" /SC HOURLY /MO 1 /TR "node \"<skill-folder>\scripts\refresh-feed.mjs\" --kv" /F
```

macOS / Linux (cron), with the namespace id in the crontab environment:

```cron
CODEX_RESET_KV_NAMESPACE_ID=<namespace-id>
0 * * * * node /path/to/codex-reset-feed/scripts/refresh-feed.mjs --kv >> /tmp/codex-reset-feed.log 2>&1
```

The scheduled process must inherit `CODEX_RESET_KV_NAMESPACE_ID`; on Windows that
means the variable is set for the user the task runs as. An agent with a
scheduler can also run this command on an hourly trigger instead of the OS
scheduler.
