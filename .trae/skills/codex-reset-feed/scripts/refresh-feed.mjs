// Refresh the Codex reset feed consumed by the /codex-reset page.
//
// Source  : https://codex-resets.com/api/resets?locale=zh-CN  (free public API,
//           no key required; attribution required — see SKILL.md)
// Output  : <repo>/public/data/codex-resets.json  (feed contract defined in
//           src/pages/codex-reset/resets.ts,
//           spec openspec/changes/codex-reset-page/specs/codex-reset-feed/spec.md)
//           and, with --kv, the same JSON under the KV key served by
//           functions/data/codex-resets.json.ts at /data/codex-resets.json.
//
// Fails safe: on any fetch or validation error it exits non-zero and leaves the
// existing feed untouched, so the site keeps serving the last known-good data.
//
// Usage:
//   node refresh-feed.mjs                 # fetch, map, write
//   node refresh-feed.mjs --dry-run       # fetch, map, print summary, no write
//   node refresh-feed.mjs --out <path>    # override output path
//   node refresh-feed.mjs --url <api>     # override source endpoint
//   node refresh-feed.mjs --allow-empty   # permit writing an empty resets array
//   node refresh-feed.mjs --kv            # also publish to Cloudflare KV (wrangler)
//   node refresh-feed.mjs --no-kv         # force-disable the KV publish
//
// --kv reads the namespace id from the CODEX_RESET_KV_NAMESPACE_ID environment
// variable and writes with the locally authenticated wrangler (no API token).
//
// Portable: everything is resolved relative to this file, so the skill folder
// can be copied to another machine without the repo. Output default is the
// committed seed public/data/codex-resets.json inside the GutastAI repo, or
// <skill>/data/codex-resets.json anywhere else; override with --out.

import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Directory holding this script. Every path is resolved from here so the skill
// keeps working when the folder is copied to a machine without the repo.
const HERE = dirname(fileURLToPath(import.meta.url));

/** Walk up from `start` looking for the GutastAI repo (package.json name check). */
function findRepoRoot(start) {
  let dir = start;
  for (let depth = 0; depth < 6; depth += 1) {
    const pkg = resolve(dir, 'package.json');
    if (existsSync(pkg)) {
      try {
        if (JSON.parse(readFileSync(pkg, 'utf8')).name === 'gutast-ai') return dir;
      } catch {
        // unreadable/invalid package.json -> keep walking up
      }
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

const REPO_ROOT = findRepoRoot(HERE);

// Inside the repo the feed is the committed seed at public/data/codex-resets.json;
// in the portable bundle write next to the skill instead.
const DEFAULT_OUT = REPO_ROOT
  ? resolve(REPO_ROOT, 'public', 'data', 'codex-resets.json')
  : resolve(HERE, '..', 'data', 'codex-resets.json');

const DEFAULTS = {
  url: 'https://codex-resets.com/api/resets?locale=zh-CN',
  out: DEFAULT_OUT,
  timeoutMs: 20_000,
  retries: 3,
  kvKey: 'feed',
};

// Feed contract (mirrors src/pages/codex-reset/resets.ts).
const UTC_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
const RESET_TYPES = ['regular', 'banked', 'scheduled'];
const RESET_SOURCES = ['auto', 'admin', 'backfill'];
// codex-resets.com `source` string -> our ResetSource enum.
const SOURCE_MAP = { webhook: 'auto', auto: 'auto', admin: 'admin', backfill: 'backfill' };

const isUtcIso = (value) => typeof value === 'string' && UTC_ISO.test(value);
const nonEmptyString = (value) => typeof value === 'string' && value !== '';
const stripMs = (iso) => iso.replace(/\.\d{3}Z$/, 'Z');

function parseArgs(argv) {
  const opts = { ...DEFAULTS, dryRun: false, allowEmpty: false, kv: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--allow-empty') opts.allowEmpty = true;
    else if (arg === '--kv') opts.kv = true;
    else if (arg === '--no-kv') opts.kv = false;
    else if (arg === '--kv-key') opts.kvKey = argv[++i];
    else if (arg === '--out') opts.out = resolve(argv[++i]);
    else if (arg === '--url') opts.url = argv[++i];
    else if (arg === '--timeout') opts.timeoutMs = Number(argv[++i]);
    else if (arg === '--retries') opts.retries = Number(argv[++i]);
    else throw new Error(`unknown argument: ${arg}`);
  }
  return opts;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** GET JSON with a timeout and bounded retries (honours Retry-After on 429). */
async function fetchJson(url, { timeoutMs, retries }) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          accept: 'application/json',
          'user-agent': 'gutast-codex-reset-feed/1.0 (+https://www.gutast.com/codex-reset)',
        },
      });
      if (res.status === 429) {
        const retryAfter = Number(res.headers.get('retry-after')) || 5;
        throw Object.assign(new Error('HTTP 429 rate limited'), { retryAfter });
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        const waitMs = error.retryAfter ? error.retryAfter * 1000 : 1000 * 2 ** attempt;
        process.stderr.write(
          `[refresh-feed] attempt ${attempt + 1}/${retries + 1} failed: ${error.message}; retry in ${Math.round(waitMs / 1000)}s\n`,
        );
        await sleep(waitMs);
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}

/** Map one codex-resets.com announcement to a feed record, or null if unusable. */
function mapEvent(event) {
  if (!event || typeof event !== 'object') return null;
  const tweetId = event.tweet_id;
  const announcedAt = event.announced_at;
  const type = event.reset_type;
  if (!nonEmptyString(tweetId)) return null;
  if (!isUtcIso(announcedAt)) return null;
  // Top-level `scheduled` is the only source of the `scheduled` type.
  if (type !== 'regular' && type !== 'banked') return null;

  const textEn = typeof event.text === 'string' ? event.text : '';
  const textZh = nonEmptyString(event.display_text) ? event.display_text : textEn;
  const tweetUrl = nonEmptyString(event.tweet_url)
    ? event.tweet_url
    : `https://x.com/thsottiaux/status/${tweetId}`;

  return {
    id: `t-${tweetId}`,
    type,
    confirmed: true,
    announcedAt,
    effectiveAt: null,
    tweetUrl,
    textEn,
    textZh,
    machineTranslated: textZh !== textEn,
    source: SOURCE_MAP[event.source] ?? 'auto',
  };
}

/** Map the optional top-level `scheduled` object, or null when absent/invalid. */
function mapScheduled(scheduled) {
  if (!scheduled || typeof scheduled !== 'object') return null;
  const announcedAt = scheduled.announced_at ?? scheduled.scheduled_for;
  if (!isUtcIso(announcedAt)) return null;
  const rawId = nonEmptyString(scheduled.id)
    ? scheduled.id
    : nonEmptyString(scheduled.tweet_id)
      ? scheduled.tweet_id
      : null;
  if (!rawId) return null;

  const textEn = typeof scheduled.text === 'string' ? scheduled.text : '';
  // Same translation rule as mapEvent: prefer the API's Chinese rendering and
  // flag it as machine-translated only when it actually differs from the English.
  const textZh = nonEmptyString(scheduled.display_text) ? scheduled.display_text : textEn;
  const tweetUrl = nonEmptyString(scheduled.tweet_url)
    ? scheduled.tweet_url
    : /^\d+$/.test(rawId)
      ? `https://x.com/thsottiaux/status/${rawId}`
      : 'https://x.com/thsottiaux';

  return {
    id: `t-${rawId}`,
    type: 'scheduled',
    confirmed: true,
    announcedAt,
    effectiveAt: isUtcIso(scheduled.scheduled_for) ? scheduled.scheduled_for : null,
    tweetUrl,
    textEn,
    textZh,
    machineTranslated: textZh !== textEn,
    source: SOURCE_MAP[scheduled.source] ?? 'auto',
  };
}

/** Build the feed document from the API payload. Throws when the shape is wrong. */
function buildFeed(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('response is not a JSON object');
  }
  if (!Array.isArray(payload.events)) {
    throw new Error('response has no events array');
  }

  const records = [];
  for (const event of payload.events) {
    const record = mapEvent(event);
    if (record) records.push(record);
  }
  const scheduled = mapScheduled(payload.scheduled);
  if (scheduled) records.push(scheduled);

  // Stable identity: dedupe by id, then order newest first.
  const byId = new Map();
  for (const record of records) {
    if (!byId.has(record.id)) byId.set(record.id, record);
  }
  const resets = [...byId.values()].sort(
    (a, b) => Date.parse(b.announcedAt) - Date.parse(a.announcedAt),
  );

  return { schemaVersion: 1, generatedAt: stripMs(new Date().toISOString()), resets };
}

/** Re-check the built feed against the contract before writing it. */
function validateFeed(feed) {
  if (typeof feed.schemaVersion !== 'number') throw new Error('schemaVersion is not a number');
  if (!isUtcIso(feed.generatedAt)) throw new Error('generatedAt is not UTC ISO-8601');
  if (!Array.isArray(feed.resets)) throw new Error('resets is not an array');
  for (const r of feed.resets) {
    if (!nonEmptyString(r.id)) throw new Error('record id is empty');
    if (!RESET_TYPES.includes(r.type)) throw new Error(`record type is invalid: ${r.type}`);
    if (typeof r.confirmed !== 'boolean') throw new Error('record confirmed is not boolean');
    if (!isUtcIso(r.announcedAt)) throw new Error(`record announcedAt is not UTC ISO-8601: ${r.announcedAt}`);
    if (r.effectiveAt !== null && !isUtcIso(r.effectiveAt)) throw new Error('record effectiveAt is invalid');
    if (!nonEmptyString(r.tweetUrl)) throw new Error('record tweetUrl is empty');
    if (typeof r.textEn !== 'string') throw new Error('record textEn is not a string');
    if (typeof r.textZh !== 'string') throw new Error('record textZh is not a string');
    if (typeof r.machineTranslated !== 'boolean') throw new Error('record machineTranslated is not boolean');
    if (r.source !== undefined && !RESET_SOURCES.includes(r.source)) {
      throw new Error(`record source is invalid: ${r.source}`);
    }
  }
}

/** Write atomically so a crash never truncates the live feed. */
function writeAtomic(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}`;
  writeFileSync(tmp, content, 'utf8');
  try {
    renameSync(tmp, path);
  } catch {
    try {
      unlinkSync(path);
    } catch {
      // destination may not exist yet
    }
    renameSync(tmp, path);
  }
}

/**
 * Locate wrangler: walk up from the script for a node_modules that ships it
 * (the repo, or the bundle after `npm install`). Runs the bin entry with node so
 * no shell, PATH, or quoting is involved on any platform.
 */
function resolveWrangler() {
  let dir = HERE;
  for (let depth = 0; depth < 6; depth += 1) {
    const bin = resolve(dir, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
    if (existsSync(bin)) return { command: process.execPath, args: [bin] };
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error(
    'wrangler not found; run `npm install` in the skill folder (see SKILL.md, Environment) to enable --kv',
  );
}

/**
 * Publish the feed to Cloudflare KV via the locally authenticated wrangler (the
 * same login used for deploys) — no separate API token to manage.
 */
function publishToKv(filePath, { namespaceId, key }) {
  const wrangler = resolveWrangler();
  const result = spawnSync(
    wrangler.command,
    [
      ...wrangler.args,
      'kv', 'key', 'put',
      key,
      '--path', filePath,
      '--namespace-id', namespaceId,
      '--remote',
    ],
    { cwd: REPO_ROOT ?? HERE, stdio: 'inherit' },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(
      `wrangler kv key put exited ${result.status}; check that wrangler is logged in (npx wrangler login) and CODEX_RESET_KV_NAMESPACE_ID is correct`,
    );
  }
}

function histogram(resets) {
  const counts = {};
  for (const r of resets) counts[r.type] = (counts[r.type] || 0) + 1;
  return counts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  // Resolve the KV target up-front so a misconfigured run fails before writing.
  const namespaceId = opts.kv ? process.env.CODEX_RESET_KV_NAMESPACE_ID : undefined;
  if (opts.kv && !nonEmptyString(namespaceId)) {
    throw new Error('--kv requires the CODEX_RESET_KV_NAMESPACE_ID environment variable');
  }

  const payload = await fetchJson(opts.url, opts);
  const feed = buildFeed(payload);
  validateFeed(feed);

  if (feed.resets.length === 0 && !opts.allowEmpty) {
    throw new Error('mapped 0 records; refusing to overwrite (use --allow-empty to force)');
  }

  const latest = feed.resets[0] ?? null;
  const content = `${JSON.stringify(feed, null, 2)}\n`;

  process.stdout.write(
    [
      `[refresh-feed] source:  ${opts.url}`,
      `[refresh-feed] records: ${feed.resets.length} (${JSON.stringify(histogram(feed.resets))})`,
      `[refresh-feed] latest:  ${latest ? `${latest.announcedAt} ${latest.type}` : 'none'}`,
      `[refresh-feed] generatedAt: ${feed.generatedAt}`,
    ].join('\n') + '\n',
  );

  if (opts.dryRun) {
    process.stdout.write(`[refresh-feed] dry-run: would write ${opts.out} (${Buffer.byteLength(content)} bytes)\n`);
    if (opts.kv) {
      process.stdout.write(`[refresh-feed] dry-run: would publish KV key "${opts.kvKey}" (${Buffer.byteLength(content)} bytes)\n`);
    }
    return;
  }

  writeAtomic(opts.out, content);
  process.stdout.write(`[refresh-feed] wrote ${opts.out} (${Buffer.byteLength(content)} bytes)\n`);

  if (opts.kv) {
    publishToKv(opts.out, { namespaceId, key: opts.kvKey });
    process.stdout.write(`[refresh-feed] published KV key "${opts.kvKey}" via wrangler\n`);
  }
}

main().catch((error) => {
  process.stderr.write(`[refresh-feed] FAILED: ${error.message}\n`);
  process.exitCode = 1;
});
