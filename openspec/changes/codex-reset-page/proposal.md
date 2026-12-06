# Proposal

## Why

Codex users hit a 5-hour rolling / weekly usage cap and must wait for OpenAI to
reset it. The resets are announced by the Codex lead (Tibo, X: @thsottiaux) in a
high-volume English timeline, mixed into replies, so users easily miss whether a
reset happened today or whether a banked reset needs manual redemption. There is
no Chinese-first status page for this. Gutast already brands its ChatGPT line as
"ChatGPT Plus / Codex 官方充值", so a free, Chinese-first Codex reset tracker is a
natural traffic and trust tool for that product line.

## What Changes

- Add a new static landing page `/codex-reset` (Simplified Chinese only) that
  shows: whether a reset happened today (UTC), the latest reset (type, time, UTC
  and local relative time, Chinese translation, source link, banked-redemption
  hint), aggregate stats, the full reset history, and an SEO FAQ.
- Consume reset data from a single static JSON feed at a fixed endpoint
  (`/data/codex-resets.json`), fetched at runtime and parsed in the browser; the
  repository ships a seed file so the page renders and prerenders today.
- Define the JSON feed contract (schema, field semantics, dedupe and derivation
  rules) as the interface between the page and an external hourly scraping agent
  that is designed and maintained separately.
- Wire the page into the existing multi-page static site: HTML template, React
  page component, prerender route, shared nav/footer, and sitemap entry.

Explicit non-goals (out of scope for this change): the interactive "求重置"
regional leaderboard; the automated X pipeline (Workers AI classification,
Telegram review bot, Telegram channel); realtime transport (Durable Objects /
WebSocket); Web Push; non-Chinese locales; any new Cloudflare bindings.

## Capabilities

### New Capabilities
- `codex-reset-tracker`: Public static status page behavior for Codex resets —
  today-status banner, latest-reset detail, aggregate stats, history list, FAQ,
  and the client-side time/derivation rules.
- `codex-reset-feed`: The reset-data JSON contract the page consumes (schema,
  field semantics, dedupe and derivation rules) that the external scraping agent
  must satisfy at a stable endpoint.

### Modified Capabilities
- (none — no existing spec coverage changes)

## Impact

- New files: `codex-reset.html`, `src/pages/codex-reset/*`,
  `public/data/codex-resets.json`.
- Modified: `vite.config.ts` (MPA input + prerender route list),
  `src/shared/AppShell.tsx` (page id + nav/footer links), `public/sitemap.xml`.
- No backend, no new Cloudflare bindings, no external API calls, no new
  dependencies.
