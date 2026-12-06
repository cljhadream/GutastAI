# Tasks

## 1. Serving function

- [x] 1.1 Add `functions/data/codex-resets.json.ts` reading KV (`CODEX_RESET_KV`,
      key `feed`) and falling back to `context.next()` on a miss. Verify with
      `wrangler pages functions build functions --outdir <tmp>` that the derived
      route is `/data/codex-resets.json`.
- [x] 1.2 Type the KV subset and context locally (no `@cloudflare/workers-types`)
      so `tsc` (which includes `functions/`) passes. Verify with `npm run build`.
- [x] 1.3 Set a short `Cache-Control` on the KV response and keep
      `content-type: application/json`.

## 2. Routing

- [x] 2.1 Add `public/_routes.json` including `/api/*` and
      `/data/codex-resets.json` so only those invoke Functions. Verify no other
      path is routed to Functions.

## 3. Hourly publish

- [x] 3.1 Add `--kv` / `--no-kv` / `--kv-key` to `refresh-feed.mjs`; publish via
      `wrangler kv key put --path --namespace-id --remote` using the package bin
      with `process.execPath`. Verify `--dry-run --kv` prints the publish line.
- [x] 3.2 Read the namespace id from `CODEX_RESET_KV_NAMESPACE_ID` and fail
      before writing when `--kv` is set without it. Verify the guard exits 1 and
      writes nothing.
- [x] 3.3 Write the local seed first, publish second, so a KV failure exits
      non-zero without discarding data.

## 4. Docs

- [x] 4.1 Update `SKILL.md`: KV serving section, one-time setup (create the
      namespace, bind it to the Pages project, set the env var, seed KV), and the
      hourly command with `--kv`.

## 5. Verification

- [x] 5.1 `node .trae/skills/codex-reset-feed/scripts/refresh-feed.mjs --dry-run`
      succeeds (fetches, maps, validates, writes nothing).
- [x] 5.2 `npm run build` passes (`tsc` over `functions/` + prerender).
- [ ] 5.3 After creating and binding the KV namespace, run
      `refresh-feed.mjs --kv` once and confirm the live `/data/codex-resets.json`
      serves the KV value.

## Workflow follow-up

- Create the KV namespace and bind it to the `gutast` Pages project.
- Deploy with `wrangler pages deploy dist` after review.
- Archive the change once the project's review requirements are satisfied.
