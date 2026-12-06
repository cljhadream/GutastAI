# Design

## Context

See `proposal.md` — Why. The site is a React + Vite multi-page static build
(`appType: 'mpa'`) prerendered to flat `dist/<route>.html` files and deployed to
Cloudflare Pages via `wrangler pages deploy dist`. Each landing page is one flat
template plus a `src/pages/<route>/` entry mounted through `mountPage`, and all
pages share the `AppShell` chrome. The only backend today is `functions/` (Pages
Functions). Reset data is produced by an external hourly scraping agent that is
designed separately; this change only defines the feed contract and the page
that consumes it.

## Goals / Non-Goals

**Goals:**

- Add `/codex-reset` following the existing flat-MPA + prerender pattern, with no
  new backend and no new dependencies.
- Make the feed JSON the single interface between the page and the external
  agent, so the agent can change without touching page code.
- Keep the page correct after the UTC day rolls over and resilient to a
  runtime feed failure.

**Non-Goals:**

- The interactive "求重置" leaderboard, realtime transport, Web Push, the X
  auto-pipeline (Workers AI / Telegram), and non-Chinese locales.
- Any storage/serving decision for the feed beyond its fixed path (the agent's
  concern).

## Decisions

### 1. Deliver the page as a new flat MPA route `/codex-reset`

Follow the `/claude-ip` pattern exactly so the SEO flat-file prerender and
canonical form stay consistent. Concretely:

- New `codex-reset.html` template (title, description, canonical, OG/Twitter,
  JSON-LD), `src/pages/codex-reset/main.tsx`, `CodexResetPage.tsx`, `resets.ts`.
- Register the route in `vite.config.ts`: add to `rollupOptions.input`, to
  `prerenderRoutes`, and to the `landingPageIndexes([...])` dev list. The
  existing `urlModifier` already maps extensionless routes to flat `.html`, so
  no change is needed there.
- Add `'codex-reset'` to `AppShell`'s `PageId` and to the nav/footer link
  arrays; add the URL to `public/sitemap.xml`.

Alternative considered: a standalone subdomain or separate repo — rejected. The
site is already a multi-topic hub and a separate site breaks shared branding,
nav, and internal linking.

### 2. Runtime fetch of a fixed feed path, plus a prerender snapshot

The page fetches `/data/codex-resets.json` in the browser at runtime and renders
from it; the feed is the only artifact the external agent updates.

- Prerender/SEO: the prerender step runs the page against the built static
  server, so the same fetch resolves to the committed seed at
  `public/data/codex-resets.json`, producing a static snapshot with real content
  for crawlers.
- Runtime: the client re-fetches the fixed path. On failure it keeps the DOM
  captured at build time instead of blanking the page.
- The path is deliberately fixed so a future Pages Function + KV (serving the
  same path) can provide zero-redeploy updates with no page-code change.

Alternatives considered: build-time static import — rejected, hourly updates
would require a redeploy; Pages Function + KV now — deferred as out of scope for
v1 (the fixed path leaves the door open).

### 3. Feed JSON contract

The full behavioral rules live in `specs/codex-reset-feed/spec.md`. Concretely:

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-12-03T08:00:00Z",
  "resets": [
    {
      "id": "t-1893456789012345678",
      "type": "banked",
      "confirmed": true,
      "announcedAt": "2026-11-30T02:14:00Z",
      "effectiveAt": null,
      "tweetUrl": "https://x.com/thsottiaux/status/1893456789012345678",
      "textEn": "We just granted everyone a banked reset...",
      "textZh": "我们刚给所有人发放了一次备用重置……",
      "machineTranslated": true,
      "source": "auto"
    }
  ]
}
```

| Field | Type | Required | Meaning |
| :-- | :-- | :-- | :-- |
| `schemaVersion` | number | yes | Contract version; increment on shape change. |
| `generatedAt` | ISO-8601 UTC | yes | When the agent produced the file. |
| `resets` | array | yes | Reset records; empty array is valid. |
| `resets[].id` | string | yes | Stable unique key for dedupe. |
| `resets[].type` | `regular \| banked \| scheduled` | yes | Reset kind. |
| `resets[].confirmed` | boolean | yes | `false` = pending/observational; excluded from display and stats. |
| `resets[].announcedAt` | ISO-8601 UTC | yes | Announcement time (timing baseline). |
| `resets[].effectiveAt` | ISO-8601 UTC \| null | no | When the reset took effect. |
| `resets[].tweetUrl` | string | yes | Original announcement permalink. |
| `resets[].textEn` | string | yes | English original. |
| `resets[].textZh` | string | yes | Chinese translation. |
| `resets[].machineTranslated` | boolean | yes | Whether to label the translation as machine-translated. |
| `resets[].source` | `auto \| admin \| backfill` | no | Provenance. |

Derived values (totals, intervals, today-status) are computed by the page, never
stored in the feed.

### 4. Client-side time and derivation

`mountPage` renders with `createRoot` (no SSR hydration), so time-dependent text
is computed in the browser on mount with no hydration-mismatch risk. The page
computes today-status, relative times, and visitor-local times from `resets`,
and re-computes on a 60-second interval so the UTC-day boundary and relative
times stay correct without a reload. Only records with `confirmed === true` feed
the history and statistics.

### 5. SEO

Simplified Chinese only. Unique `<title>`/description and canonical
`/codex-reset`; JSON-LD `Organization` (reusing the site `@id`),
`BreadcrumbList`, and a `FAQPage` mirroring the visible FAQ; a `sitemap.xml`
entry with `lastmod`. This mirrors the `claude-ip` page conventions.

## Risks / Trade-offs

- [A committed static seed can only change via redeploy] → keep the path fixed so
  a later Function/KV can serve the same path with no page changes; the seed is
  a fallback, not the long-term source.
- [Prerender fetch would fail if the build machine had no network] → the seed is
  committed under `public/`, so the build resolves it locally and never depends
  on the network.
- [Malformed agent output could break rendering] → the page validates the feed,
  ignores unrecognized/invalid records, and falls back to the prerendered
  snapshot on failure.
- [UTC vs visitor-local wording can confuse] → a UTC/local toggle controls every
  displayed time, always shown alongside a relative time.
- [Scraping accuracy and X ToS compliance] → owned by the external agent, outside
  this page's contract.

## Migration Plan

Additive; no existing behavior changes. Add the files, register the route, deploy.
Rollback: remove the route registration and files, and drop the nav/footer and
sitemap entries. The feed path keeps serving the committed seed until the agent
goes live.

## Open Questions

- Which historical resets to ship in the initial seed (content only; no design or
  spec impact).
- Whether to later add a Pages Function + KV on the same path for zero-redeploy
  updates (future change).
