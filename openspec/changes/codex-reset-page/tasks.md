# Tasks

## 1. Feed contract and data module

- [x] 1.1 Create `src/pages/codex-reset/resets.ts` with the feed types
      (`Feed`, `ResetRecord`, type union) and a `fetchResets()` that fetches
      `/data/codex-resets.json`, validates required fields / UTC `Z` timestamps /
      the type vocabulary, drops invalid and unconfirmed records, and returns the
      confirmed list. Verify with `npm run build` (tsc passes) and a console
      check that the seed parses into the expected shape.
- [x] 1.2 Add the seed feed `public/data/codex-resets.json` with real historical
      resets that conform to the contract. Verify the file is valid JSON and every
      record has `id`, `type`, `confirmed`, `announcedAt` (UTC `Z`), `tweetUrl`,
      `textEn`, `textZh`, and `machineTranslated`.
- [x] 1.3 Add pure derivation helpers in `resets.ts` (total count, average
      interval, days since last, longest wait, and today-status for a given UTC
      date). Verify the values computed from the seed match hand-calculated
      results for at least the total count and days-since-last.

## 2. Page UI and client logic

- [x] 2.1 Build `src/pages/codex-reset/CodexResetPage.tsx` (inside `AppShell`)
      rendering the today-status banner, the latest-reset card, the statistics
      row, the history list, and the FAQ. Verify it renders at `/codex-reset`
      under `npm run dev` with real seed values.
- [x] 2.2 Implement the client-side time logic: UTC and visitor-local times,
      relative time, and today-status, re-computed on a 60-second interval so the
      UTC day boundary and relative times update without a reload. Verify by
      setting a record's `announcedAt` to yesterday and confirming the banner
      flips within ~60s after the UTC day rolls over.
- [x] 2.3 Implement resilience and edge states: on a failed runtime fetch keep
      the prerendered content; render a friendly empty state when there are no
      confirmed resets; render interval statistics as unavailable with fewer than
      two resets. Verify by temporarily renaming the seed path (fetch failure) and
      by emptying `resets`.
- [x] 2.4 Add `src/pages/codex-reset/main.tsx` that calls `mountPage(CodexResetPage)`.
      Verify the page mounts without console errors under `npm run dev`.

## 3. Route integration

- [x] 3.1 Add `codex-reset.html` with the page `<title>`, meta description,
      canonical `/codex-reset`, OG/Twitter tags, and JSON-LD `Organization`
      (reusing the site `@id`), `BreadcrumbList`, and `FAQPage` mirroring the
      visible FAQ. Verify the canonical link and JSON-LD are present and valid.
- [x] 3.2 Register the route in `vite.config.ts`: add to `rollupOptions.input`,
      to `prerenderRoutes`, and to the `landingPageIndexes([...])` list. Verify
      `npm run build` succeeds and the prerender writeback emits
      `dist/codex-reset.html` (non-empty, no empty `#root`).
- [x] 3.3 Add `'codex-reset'` to `AppShell`'s `PageId` and to the nav/footer
      link arrays. Verify the link appears in the header/footer and navigates to
      `/codex-reset`.

## 4. SEO and content

- [x] 4.1 Add the `/codex-reset` URL to `public/sitemap.xml` with a `lastmod`
      date. Verify the URL is present with its `lastmod`.
- [x] 4.2 Update `README.md` to list the new page (project convention: content
      additions update sitemap, nav, and README). Verify the README references the
      page.

## 5. Integration verification

- [x] 5.1 Run `npm run build` and confirm the prerender assertions pass for every
      route (the build fails on a missing or empty snapshot), then inspect
      `dist/codex-reset.html` for the status, history, and FAQ content.
- [x] 5.2 Run `npm run preview` and verify the built `/codex-reset` page: banner,
      latest-reset card (UTC + local + relative + translation + source link),
      statistics, history order, FAQ, and the fetch-failure and empty states.
- [x] 5.3 Spot-check the built page for SEO: unique title/description, canonical,
      JSON-LD validity, and mobile Lighthouse performance on the built output.

## Workflow follow-up

- Deploy with `wrangler pages deploy dist` after review.
- Archive the change once the project's review requirements are satisfied.
