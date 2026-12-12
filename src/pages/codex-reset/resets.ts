// Feed contract and pure derivation helpers for the Codex reset tracker page.
//
// This module owns the feed types, validation and derived statistics. The page
// (CodexResetPage.tsx) owns rendering only. The JSON feed defined here is the
// single interface between this page and the external hourly scraping agent
// (see openspec/changes/codex-reset-page/specs/codex-reset-feed/spec.md).

/** Fixed runtime location the page reads the feed from (stable endpoint). */
export const FEED_PATH = '/data/codex-resets.json';

/**
 * id of the inert <script type="application/json"> element the page renders to
 * persist the feed generation time and confirmed resets into the prerendered
 * HTML. At runtime the page reads it back as the initial state, so a failed
 * live fetch still shows the content captured at build time (see
 * specs/codex-reset-tracker: resilience).
 */
export const SNAPSHOT_ELEMENT_ID = 'codex-reset-snapshot';

export type ResetType = 'regular' | 'banked' | 'scheduled';
export type ResetSource = 'auto' | 'admin' | 'backfill';

export interface ResetRecord {
  id: string;
  type: ResetType;
  confirmed: boolean;
  /** UTC ISO-8601 announcement time (timing baseline). */
  announcedAt: string;
  /** UTC ISO-8601 effective time, or null when the reset is not time-bound. */
  effectiveAt: string | null;
  tweetUrl: string;
  textEn: string;
  textZh: string;
  machineTranslated: boolean;
  source?: ResetSource;
}

export interface Feed {
  schemaVersion: number;
  generatedAt: string;
  resets: ResetRecord[];
}

const RESET_TYPES: readonly ResetType[] = ['regular', 'banked', 'scheduled'];
const RESET_SOURCES: readonly ResetSource[] = ['auto', 'admin', 'backfill'];

// UTC ISO-8601 with a trailing Z (fractional seconds optional). Anything else
// is rejected: see specs/codex-reset-feed "Time representation".
const UTC_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
const MS_PER_DAY = 86_400_000;

const isUtcIso = (value: unknown): value is string =>
  typeof value === 'string' && UTC_ISO.test(value);

/** Validate one raw entry into a ResetRecord, or null when it is invalid. */
function normalizeRecord(raw: unknown): ResetRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;

  if (typeof r.id !== 'string' || r.id === '') return null;
  if (typeof r.type !== 'string' || !RESET_TYPES.includes(r.type as ResetType)) return null;
  if (typeof r.confirmed !== 'boolean') return null;
  if (!isUtcIso(r.announcedAt)) return null;
  if (typeof r.tweetUrl !== 'string' || r.tweetUrl === '') return null;
  if (typeof r.textEn !== 'string') return null;
  if (typeof r.textZh !== 'string') return null;
  if (typeof r.machineTranslated !== 'boolean') return null;

  // Optional effectiveAt: absent/null is allowed, but a present non-UTC value
  // invalidates the record (spec: time representation).
  let effectiveAt: string | null = null;
  if (r.effectiveAt !== undefined && r.effectiveAt !== null) {
    if (!isUtcIso(r.effectiveAt)) return null;
    effectiveAt = r.effectiveAt;
  }

  const source =
    typeof r.source === 'string' && RESET_SOURCES.includes(r.source as ResetSource)
      ? (r.source as ResetSource)
      : undefined;

  return {
    id: r.id,
    type: r.type as ResetType,
    confirmed: r.confirmed,
    announcedAt: r.announcedAt,
    effectiveAt,
    tweetUrl: r.tweetUrl,
    textEn: r.textEn,
    textZh: r.textZh,
    machineTranslated: r.machineTranslated,
    source,
  };
}

/**
 * Validate an array of raw entries, keep only confirmed records, drop invalid
 * and duplicate ids, and return them newest first.
 */
export function normalizeRecords(raw: unknown): ResetRecord[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, ResetRecord>();
  for (const item of raw) {
    const record = normalizeRecord(item);
    // Unconfirmed records stay in the feed but never reach the page (spec:
    // "Confirmed-only display and derivation").
    if (!record || !record.confirmed) continue;
    // Stable identity: the same id never appears twice (spec: deduplication).
    if (!byId.has(record.id)) byId.set(record.id, record);
  }
  return [...byId.values()].sort(
    (a, b) => Date.parse(b.announcedAt) - Date.parse(a.announcedAt),
  );
}

/**
 * Validate the feed document shape and return its generation time plus the
 * confirmed records. Throws on a structurally invalid feed so the caller can
 * fall back to its snapshot.
 */
export function parseFeedDoc(raw: unknown): { generatedAt: string; resets: ResetRecord[] } {
  if (!raw || typeof raw !== 'object') {
    throw new Error('codex-reset feed: not a JSON object');
  }
  const feed = raw as Record<string, unknown>;
  if (typeof feed.schemaVersion !== 'number') {
    throw new Error('codex-reset feed: missing numeric schemaVersion');
  }
  if (!isUtcIso(feed.generatedAt)) {
    throw new Error('codex-reset feed: generatedAt is not a UTC ISO-8601 string');
  }
  if (!Array.isArray(feed.resets)) {
    throw new Error('codex-reset feed: missing resets array');
  }
  return { generatedAt: feed.generatedAt, resets: normalizeRecords(feed.resets) };
}

/** Fetch and validate the live feed. Rejects on any failure. */
export async function fetchFeed(): Promise<{ generatedAt: string; resets: ResetRecord[] }> {
  const response = await fetch(FEED_PATH, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`codex-reset feed: HTTP ${response.status}`);
  }
  return parseFeedDoc(await response.json());
}

/** Content embedded in the prerendered HTML and read back as the initial state. */
export interface FeedSnapshot {
  /** Feed generation time, or null when no snapshot was captured. */
  generatedAt: string | null;
  resets: ResetRecord[];
}

/**
 * Read the snapshot embedded in the prerendered HTML. Returns an empty snapshot
 * in dev (no prerender) or when the element is absent/malformed.
 */
export function readPrerenderedSnapshot(): FeedSnapshot {
  const empty: FeedSnapshot = { generatedAt: null, resets: [] };
  if (typeof document === 'undefined') return empty;
  const text = document.getElementById(SNAPSHOT_ELEMENT_ID)?.textContent;
  if (!text) return empty;
  try {
    const parsed = JSON.parse(text) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return empty;
    return {
      generatedAt: isUtcIso(parsed.generatedAt) ? parsed.generatedAt : null,
      resets: normalizeRecords(parsed.resets),
    };
  } catch {
    return empty;
  }
}

// ---------------------------------------------------------------------------
// Pure derivation helpers (the feed never carries derived values).
// ---------------------------------------------------------------------------

/** Total number of confirmed resets. */
export const totalResets = (resets: ResetRecord[]): number => resets.length;

/** Consecutive announcement-time gaps in ms, oldest → newest. */
function intervalsMs(resets: ResetRecord[]): number[] {
  const asc = [...resets].sort(
    (a, b) => Date.parse(a.announcedAt) - Date.parse(b.announcedAt),
  );
  const gaps: number[] = [];
  for (let i = 1; i < asc.length; i += 1) {
    gaps.push(Date.parse(asc[i].announcedAt) - Date.parse(asc[i - 1].announcedAt));
  }
  return gaps;
}

/** Average interval between resets in ms, or null with fewer than two resets. */
export function averageIntervalMs(resets: ResetRecord[]): number | null {
  const gaps = intervalsMs(resets);
  if (gaps.length === 0) return null;
  return gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
}

/** Longest wait between consecutive resets in ms, or null with < 2 resets. */
export function longestWaitMs(resets: ResetRecord[]): number | null {
  const gaps = intervalsMs(resets);
  if (gaps.length === 0) return null;
  return Math.max(...gaps);
}

/** Fractional days since the latest reset, or null when there is none. */
export function daysSinceLast(resets: ResetRecord[], now: number): number | null {
  if (resets.length === 0) return null;
  // Records arrive newest first, so index 0 is the latest.
  return (now - Date.parse(resets[0].announcedAt)) / MS_PER_DAY;
}

/**
 * Today-status against the visitor's clock: whether the latest confirmed reset
 * was announced on the current UTC date, plus that latest record.
 */
export function todayStatus(
  resets: ResetRecord[],
  now: number,
): { hasResetToday: boolean; latest: ResetRecord | null } {
  const latest = resets[0] ?? null;
  if (!latest) return { hasResetToday: false, latest: null };
  const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return {
    hasResetToday: utcDay(Date.parse(latest.announcedAt)) === utcDay(now),
    latest,
  };
}

/**
 * A `scheduled` record is an announced-but-pending reset: the source publishes
 * it under `scheduled` with `effectiveAt` set to the announcement's deadline
 * ("reset lands by …"). It is therefore NOT a completed reset and must stay out
 * of the history, statistics and activity calendar (see specs: pending resets).
 */
export const isPendingReset = (record: ResetRecord): boolean => record.type === 'scheduled';

/** Completed resets only — drops announced-but-pending `scheduled` records. */
export const completedResets = (resets: ResetRecord[]): ResetRecord[] =>
  resets.filter((record) => !isPendingReset(record));

/**
 * The announced upcoming reset, or null when none is pending. Its
 * `effectiveAt` is the latest time it lands ("最晚"), not a past event.
 */
export const upcomingReset = (resets: ResetRecord[]): ResetRecord | null =>
  resets.find(isPendingReset) ?? null;
