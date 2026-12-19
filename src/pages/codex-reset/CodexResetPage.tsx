import { useEffect, useRef, useState } from 'react';
import AppShell, { WechatIcon } from '../../shared/AppShell';
import SideRailAds, { InlineAds } from '../../shared/SideRailAds';
import {
  SNAPSHOT_ELEMENT_ID,
  averageIntervalMs,
  completedResets,
  fetchFeed,
  longestWaitMs,
  readPrerenderedSnapshot,
  todayStatus,
  totalResets,
  upcomingReset,
  type ResetRecord,
  type ResetType,
} from './resets';

// ---------------------------------------------------------------------------
// Codex reset tracker page (/codex-reset)
//
// Chinese-first static page: whether a Codex usage reset happened today, the
// latest reset's details, aggregate statistics and the full history. It reads
// its data from the fixed feed path and re-derives every time-dependent value
// in the browser, so the UTC-day boundary stays correct without a reload.
// ---------------------------------------------------------------------------

const MS_PER_DAY = 86_400_000;

/** Announcements revealed per "load more" click. */
const ANNOUNCEMENTS_PAGE = 10;

const TYPE_LABEL: Record<ResetType, string> = {
  regular: '常规重置',
  banked: '备用重置',
  scheduled: '定时重置',
};

// Badge colours per reset type (Tailwind palette used across the site).
const TYPE_BADGE: Record<ResetType, string> = {
  regular: 'bg-hyper-orange/10 text-hyper-orange',
  banked: 'bg-hyper-indigo/10 text-hyper-indigo',
  scheduled: 'bg-hyper-amber/15 text-hyper-amber',
};

// Visible FAQ. Mirrored VERBATIM in codex-reset.html (FAQPage JSON-LD) — the
// structured data must match what a visitor can read; edit both together.
const FAQ: { q: string; a: string }[] = [
  {
    q: 'Codex 的重置是什么？',
    a: 'Codex 按 5 小时和每周窗口计算用量。OpenAI Codex 负责人 Tibo 会在额度异常或活动时，通过 X（@thsottiaux）宣布重置全体用户的额度窗口，这就是本页追踪的「重置」。',
  },
  {
    q: '备用重置（banked reset）怎么兑换？',
    a: '需手动兑换：Codex 应用内打开 个人资料 → Usage 点击兑换；或在 Codex CLI 执行 /usage。',
  },
  {
    q: '本页数据多久更新一次？',
    a: '本页会跟随最新公告自动更新，打开页面即为最新的重置状态与统计。',
  },
];

/** Serialize the snapshot for an inline <script>; escape "<" so text can't close it early. */
const serializeSnapshot = (generatedAt: string | null, resets: ResetRecord[]): string =>
  JSON.stringify({ generatedAt, resets }).replace(/</g, '\\u003c');

const pad = (n: number) => String(n).padStart(2, '0');

/** Zone announcement times are rendered in (visitor-selectable). */
type TimeZone = 'utc' | 'local';

/** Announcement time in the selected zone, explicitly labelled. */
function formatTime(iso: string, tz: TimeZone): string {
  const d = new Date(iso);
  if (tz === 'utc') {
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(
      d.getUTCHours(),
    )}:${pad(d.getUTCMinutes())} UTC`;
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())} 本地`;
}

/** Coarse relative time ("3 天前"), recomputed against the ticking clock. */
function formatRelative(iso: string, now: number): string {
  const diff = now - Date.parse(iso);
  if (diff < 60_000) return '刚刚';
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins} 分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小时前`;
  // Round to the nearest day (moment/dayjs convention) so 2.9 days reads "3 天前".
  return `${Math.round(hours / 24)} 天前`;
}

/** Human-readable duration for the interval statistics. */
function formatDuration(ms: number): string {
  const days = Math.floor(ms / MS_PER_DAY);
  const hours = Math.floor((ms % MS_PER_DAY) / 3_600_000);
  if (days > 0) return hours > 0 ? `${days} 天 ${hours} 小时` : `${days} 天`;
  if (hours > 0) return `${hours} 小时`;
  return `${Math.max(1, Math.round(ms / 60_000))} 分钟`;
}

/**
 * Countdown to a pending reset's deadline ("reset lands by …"), mirroring the
 * source's "约 X 小时内". Once the deadline has passed the completion event has
 * not been published yet, so the reset is simply imminent.
 */
function formatCountdown(effectiveAt: string | null, now: number): string {
  if (!effectiveAt) return '即将落地';
  const diff = Date.parse(effectiveAt) - now;
  if (diff <= 0) return '即将落地';
  const hours = diff / 3_600_000;
  if (hours >= 1) return `约 ${Math.max(1, Math.round(hours))} 小时内`;
  return `约 ${Math.max(1, Math.round(diff / 60_000))} 分钟内`;
}

interface CalendarDay {
  date: string;
  records: ResetRecord[];
  inRange: boolean;
}

interface CalendarWeek {
  days: CalendarDay[];
  monthLabel?: string;
}

/** Build a Monday-first UTC activity calendar for the trailing 365 days. */
function buildResetCalendar(resets: ResetRecord[], now: number): CalendarWeek[] {
  const recordsByDate = new Map<string, ResetRecord[]>();
  for (const record of resets) {
    const date = record.announcedAt.slice(0, 10);
    recordsByDate.set(date, [...(recordsByDate.get(date) ?? []), record]);
  }

  const end = new Date(now);
  end.setUTCHours(0, 0, 0, 0);
  const rangeStart = new Date(end);
  rangeStart.setUTCDate(rangeStart.getUTCDate() - 364);
  const gridStart = new Date(rangeStart);
  gridStart.setUTCDate(gridStart.getUTCDate() - ((gridStart.getUTCDay() + 6) % 7));

  const weeks: CalendarWeek[] = [];
  for (const cursor = new Date(gridStart); cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const weekIndex = Math.floor((cursor.getTime() - gridStart.getTime()) / (7 * MS_PER_DAY));
    const week = (weeks[weekIndex] ??= { days: [] });
    if (cursor.getUTCDate() === 1 || weekIndex === 0) {
      week.monthLabel = `${cursor.getUTCMonth() + 1}月`;
    }
    const date = cursor.toISOString().slice(0, 10);
    const inRange = cursor >= rangeStart;
    week.days.push({ date, records: inRange ? recordsByDate.get(date) ?? [] : [], inRange });
  }
  return weeks;
}

function TypeBadge({ type }: { type: ResetType }) {
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-bold ${TYPE_BADGE[type]}`}>
      {TYPE_LABEL[type]}
    </span>
  );
}

/** Segmented control switching every time on the page between UTC and local. */
function TimezoneToggle({ tz, onChange }: { tz: TimeZone; onChange: (tz: TimeZone) => void }) {
  const options: { value: TimeZone; label: string }[] = [
    { value: 'utc', label: 'UTC' },
    { value: 'local', label: '本地时间' },
  ];
  return (
    <div
      role="group"
      aria-label="时间显示时区"
      className="mt-6 inline-flex rounded-full border border-hyper-lightBorder bg-hyper-lightCard p-1 dark:border-hyper-darkBorder dark:bg-hyper-darkCard"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={tz === option.value}
          className={`rounded-full px-4 py-1.5 font-mono text-xs font-bold transition ${
            tz === option.value
              ? 'bg-hyper-orange text-white'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

// Page-level membership CTA. Links to the recharge page instead of opening the
// WeChat modal, so visitors land on the full purchase flow in one click.
function CodexSubscribeCta() {
  return (
    <section
      aria-label="Codex 会员代充"
      className="mt-5 flex flex-col items-start justify-between gap-4 rounded-2xl border border-hyper-orange/30 bg-hyper-orange/5 p-5 sm:flex-row sm:items-center sm:p-6"
    >
      <div>
        <h2 className="font-bold text-slate-900 dark:text-white">
          需要更多 Codex 额度？直接找我们办理会员订阅
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          正规渠道代充 Codex 会员，微信一对一办理，全程无密、几分钟交付。
        </p>
      </div>
      <a
        href="https://www.gutast.com/chatgpt-plus"
        className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-hyper-orange px-4 py-2.5 text-sm font-bold text-white transition hover:bg-hyper-orangeGlow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hyper-orange"
      >
        <WechatIcon className="h-5 w-5" />
        微信咨询办理
      </a>
    </section>
  );
}

export default function CodexResetPage() {
  // Initial state comes from the build-time snapshot embedded in the HTML, so a
  // failed live fetch still shows the content a crawler sees. In dev the
  // element is absent and this is simply empty.
  const [snapshot] = useState(readPrerenderedSnapshot);
  const [resets, setResets] = useState<ResetRecord[]>(snapshot.resets);
  // Feed generation time shown as "数据更新于 …"; mirrors the snapshot until the
  // live fetch succeeds (kept identical to the prerender so hydration matches).
  const [generatedAt, setGeneratedAt] = useState<string | null>(snapshot.generatedAt);
  const [now, setNow] = useState(() => Date.now());
  // Gates the prerender "render-event" (see AppShell): the build snapshot must
  // be captured only after the feed has loaded, otherwise crawlers get an
  // empty-state shell.
  const [loaded, setLoaded] = useState(false);
  // Zone announcement times are shown in; defaults to UTC so the prerendered
  // snapshot stays deterministic for crawlers (the visitor can switch it).
  const [tz, setTz] = useState<TimeZone>('utc');
  // Announcement list starts expanded with the first page, then loads 10 at a time.
  const [announcementsOpen, setAnnouncementsOpen] = useState(true);
  const [visibleAnnouncements, setVisibleAnnouncements] = useState(ANNOUNCEMENTS_PAGE);

  // Runtime refresh from the fixed feed path. On failure, keep the snapshot.
  useEffect(() => {
    let cancelled = false;
    fetchFeed()
      .then((feed) => {
        if (!cancelled) {
          setResets(feed.resets);
          setGeneratedAt(feed.generatedAt);
        }
      })
      .catch(() => {
        /* keep the prerendered snapshot */
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Re-derive every time-dependent value once a minute so the UTC-day boundary
  // and relative times stay correct while the page stays open.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // A pending `scheduled` reset is announced but not landed yet, so it drives
  // the "已安排重置" banner only; every statistic, the latest-reset card and the
  // history/calendar are derived from completed resets, matching the source.
  const upcoming = upcomingReset(resets);
  const completed = completedResets(resets);
  const total = totalResets(completed);
  const avgInterval = averageIntervalMs(completed);
  const longest = longestWaitMs(completed);
  const status = todayStatus(completed, now);
  const calendarWeeks = buildResetCalendar(completed, now);
  const calendarScroller = useRef<HTMLDivElement>(null);
  const calendarTotal = calendarWeeks.reduce(
    (sum, week) => sum + week.days.reduce((weekSum, day) => weekSum + day.records.length, 0),
    0,
  );

  useEffect(() => {
    const scroller = calendarScroller.current;
    if (scroller) scroller.scrollLeft = scroller.scrollWidth;
  }, [calendarWeeks.length]);

  return (
    <AppShell
      currentPage="codex-reset"
      hideFooter
      hideSalesChrome
      hideNavLinks
      prerenderReady={loaded}
    >
      {/* Floating cross-sell rails in the desktop side gutters */}
      <SideRailAds />

      {/* Build-time snapshot: the client reads this back as its initial state. */}
      <script
        type="application/json"
        id={SNAPSHOT_ELEMENT_ID}
        dangerouslySetInnerHTML={{ __html: serializeSnapshot(generatedAt, resets) }}
      />

      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        {/* ================= Hero ================= */}
        <header className="text-center">
          <p className="font-mono text-[11px] font-bold tracking-[0.3em] text-hyper-orange uppercase">
            Codex Reset Tracker
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Codex 重置追踪
          </h1>
          <p className="mx-auto mt-4 max-w-2xl leading-relaxed text-slate-500 dark:text-slate-400">
            追踪 OpenAI Codex 的额度重置：今天是否重置、最近一次详情、统计与历史。
          </p>
          <TimezoneToggle tz={tz} onChange={setTz} />
        </header>

        {/* ================= Today-status banner ================= */}
        <section
          aria-live="polite"
          className={`mt-10 rounded-3xl border p-6 text-center sm:p-8 ${
            completed.length === 0
              ? 'border-hyper-lightBorder bg-hyper-lightCard dark:border-hyper-darkBorder dark:bg-hyper-darkCard'
              : status.hasResetToday
                ? 'border-emerald-400/40 bg-emerald-400/10'
                : 'border-hyper-amber/40 bg-hyper-amber/10'
          }`}
        >
          {completed.length === 0 ? (
            <>
              <div className="text-2xl font-black text-slate-700 dark:text-slate-200">
                暂无重置记录
              </div>
            </>
          ) : status.hasResetToday && status.latest ? (
            <>
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                Codex 今天已重置
              </div>
              <div className="mt-3 flex items-center justify-center gap-3">
                <TypeBadge type={status.latest.type} />
                <span className="text-sm text-slate-600 dark:text-slate-300">
                  {formatRelative(status.latest.announcedAt, now)}
                </span>
              </div>
            </>
          ) : status.latest ? (
            <>
              <div className="text-2xl font-black text-hyper-amber">
                Codex 今天暂无新重置
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
                <span className="text-sm text-slate-600 dark:text-slate-300">最近一次：</span>
                <TypeBadge type={status.latest.type} />
                <span className="text-sm text-slate-600 dark:text-slate-300">
                  {formatRelative(status.latest.announcedAt, now)}
                </span>
              </div>
            </>
          ) : null}
        </section>

        {/* ================= Upcoming (announced) reset ================= */}
        {/* Mirrors the source's "已安排重置" card: the reset is announced but has
            not landed yet, so it is shown here with a live countdown to its
            deadline instead of being counted as a completed reset. */}
        {upcoming && (
          <section
            aria-label="已安排重置"
            className="mt-6 rounded-3xl border border-hyper-amber/40 bg-hyper-amber/10 p-6 text-left sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-hyper-amber">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
                已安排重置
              </span>
              <a
                href={upcoming.tweetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-hyper-amber transition hover:text-hyper-orangeGlow"
              >
                查看公告
                <span aria-hidden="true">↗</span>
              </a>
            </div>

            <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
              <span className="text-3xl font-black tracking-tight text-hyper-amber sm:text-4xl">
                {formatCountdown(upcoming.effectiveAt, now)}
              </span>
              {upcoming.effectiveAt && (
                <span className="font-mono text-xs text-slate-600 sm:text-sm dark:text-slate-300">
                  最晚 {formatTime(upcoming.effectiveAt, tz)}
                </span>
              )}
            </div>

            <p className="mt-4 leading-relaxed text-slate-700 dark:text-slate-200">
              {upcoming.textZh}
            </p>
            {upcoming.machineTranslated && (
              <p className="mt-2 font-mono text-[11px] text-slate-400">
                以上中文为机器翻译，仅供参考
              </p>
            )}
          </section>
        )}

        {/* ================= Latest-reset detail ================= */}
        {status.latest && (
          <section
            aria-label="最近一次重置详情"
            className="mt-6 rounded-3xl border border-hyper-lightBorder bg-hyper-lightCard p-6 text-center sm:p-8 dark:border-hyper-darkBorder dark:bg-hyper-darkCard"
          >
            <p className="font-mono text-[11px] font-bold tracking-[0.25em] text-slate-400 uppercase">
              最近一次重置
            </p>
            <div className="mt-3 text-5xl font-black tracking-tight text-slate-900 sm:text-6xl dark:text-white">
              {formatRelative(status.latest.announcedAt, now)}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <TypeBadge type={status.latest.type} />
              <time
                dateTime={status.latest.announcedAt}
                className="font-mono text-xs text-slate-500 dark:text-slate-400"
              >
                {formatTime(status.latest.announcedAt, tz)}
              </time>
            </div>
            {status.latest.effectiveAt && (
              <p className="mt-2 font-mono text-xs text-slate-400">
                生效：{formatTime(status.latest.effectiveAt, tz)}
              </p>
            )}

            {/* Author attribution: the avatar links to the source X account. */}
            <a
              href="https://x.com/thsottiaux"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2.5 rounded-full border border-hyper-lightBorder bg-hyper-lightBg py-1.5 pl-1.5 pr-4 transition hover:border-hyper-orange/40 dark:border-hyper-darkBorder dark:bg-hyper-darkBg"
            >
              <img
                src="/UI/codex/thsottiaux-avatar.webp"
                alt="Tibo Sottiaux"
                width={32}
                height={32}
                loading="lazy"
                decoding="async"
                className="h-8 w-8 rounded-full object-cover ring-1 ring-black/5 dark:ring-white/10"
              />
              <span className="text-left leading-tight">
                <span className="block text-xs font-bold text-slate-900 dark:text-white">
                  Tibo Sottiaux
                </span>
                <span className="block font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  @thsottiaux · OpenAI Codex 负责人
                </span>
              </span>
            </a>

            <div className="mt-6 rounded-2xl bg-hyper-lightBg p-4 text-left dark:bg-hyper-darkBg">
              <p className="leading-relaxed text-slate-700 dark:text-slate-200">
                {status.latest.textZh}
              </p>
              {status.latest.machineTranslated && (
                <p className="mt-2 font-mono text-[11px] text-slate-400">
                  以上中文为机器翻译，仅供参考
                </p>
              )}
              <details className="mt-3">
                <summary className="cursor-pointer text-xs font-semibold text-hyper-orange">
                  查看英文原文
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  {status.latest.textEn}
                </p>
              </details>
            </div>

            {status.latest.type === 'banked' && (
              <div className="mt-5 rounded-2xl border border-hyper-indigo/30 bg-hyper-indigo/5 p-4 text-left text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <span className="font-bold text-hyper-indigo">如何兑换：</span>
                Codex 应用内打开 个人资料 → Usage 点击兑换；或在 Codex CLI 执行{' '}
                <code className="font-mono">/usage</code>。
              </div>
            )}

            <a
              href={status.latest.tweetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-hyper-orange transition hover:text-hyper-orangeGlow"
            >
              查看原文公告 →
            </a>
          </section>
        )}

        {/* ================= Aggregate statistics ================= */}
        <section aria-label="重置统计" className="mt-6">
          <div className="grid grid-cols-3 divide-x divide-hyper-lightBorder rounded-2xl border border-hyper-lightBorder bg-hyper-lightCard py-5 text-center dark:divide-hyper-darkBorder dark:border-hyper-darkBorder dark:bg-hyper-darkCard">
            {[
              { label: '累计重置', value: `${total} 次` },
              { label: '平均间隔', value: avgInterval === null ? '—' : formatDuration(avgInterval) },
              { label: '最长等待', value: longest === null ? '—' : formatDuration(longest) },
            ].map((stat) => (
              <div key={stat.label} className="px-2">
                <div className="text-xl font-black text-slate-900 sm:text-2xl dark:text-white">
                  {stat.value}
                </div>
                <div className="mt-1 font-mono text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ================= History ================= */}
        <section aria-label="重置历史" className="mt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
              Codex 重置历史
            </h2>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              过去 12 个月 · 按 UTC 日期
            </span>
          </div>

          <div className="mt-5 rounded-2xl border border-hyper-lightBorder bg-hyper-lightCard p-4 sm:p-5 dark:border-hyper-darkBorder dark:bg-hyper-darkCard">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">重置活跃度</h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-hyper-orange" />
                  常规
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-[#f2a078]" />
                  备用
                </span>
              </div>
            </div>

            <div className="mt-5 flex gap-3">
              <div
                aria-hidden="true"
                className="grid shrink-0 grid-rows-7 gap-1 pt-5 font-mono text-[9px] leading-[11px] text-slate-400"
                style={{ gridTemplateRows: 'repeat(7, 11px)' }}
              >
                <span>周一</span>
                <span />
                <span>周三</span>
                <span />
                <span>周五</span>
                <span />
                <span />
              </div>
              <div ref={calendarScroller} className="min-w-0 flex-1 overflow-x-auto pb-2">
                <div className="w-max">
                  <div
                    aria-hidden="true"
                    className="mb-2 grid gap-1 font-mono text-[10px] leading-3 text-slate-500 dark:text-slate-400"
                    style={{ gridTemplateColumns: `repeat(${calendarWeeks.length}, 11px)` }}
                  >
                    {calendarWeeks.map((week, index) => (
                      <span key={index} className="whitespace-nowrap">
                        {week.monthLabel ?? ''}
                      </span>
                    ))}
                  </div>
                  <div
                    role="img"
                    aria-label={`过去 12 个月共有 ${calendarTotal} 次重置公告`}
                    className="grid auto-cols-[11px] grid-flow-col grid-rows-7 gap-1"
                    style={{ gridTemplateRows: 'repeat(7, 11px)' }}
                  >
                    {calendarWeeks.flatMap((week) =>
                      week.days.map((day) => {
                        const hasRegular = day.records.some((record) => record.type === 'regular');
                        const hasBanked = day.records.some((record) => record.type === 'banked');
                        const color = hasRegular
                          ? 'bg-hyper-orange'
                          : hasBanked
                            ? 'bg-[#f2a078]'
                            : 'bg-slate-200 dark:bg-white/10';
                        const types = [...new Set(day.records.map((record) => TYPE_LABEL[record.type]))];
                        return (
                          <span
                            key={day.date}
                            title={day.inRange ? `${day.date} · ${day.records.length ? `${day.records.length} 次：${types.join('、')}` : '无重置'}` : undefined}
                            aria-hidden="true"
                            className={`h-[11px] w-[11px] rounded-[3px] ${day.inRange ? color : 'bg-transparent'}`}
                          />
                        );
                      }),
                    )}
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-3 text-right font-mono text-[10px] text-slate-400">
              近一年 {calendarTotal} 次
            </p>
          </div>

          <CodexSubscribeCta />

          <h3 className="mt-9">
            <button
              type="button"
              onClick={() => {
                setAnnouncementsOpen((open) => !open);
                setVisibleAnnouncements(ANNOUNCEMENTS_PAGE);
              }}
              aria-expanded={announcementsOpen}
              aria-controls="codex-reset-announcements"
              className="group flex w-full flex-wrap items-center justify-between gap-2 text-left"
            >
              <span className="flex items-center gap-2.5">
                <img
                  src="/UI/codex/thsottiaux-avatar.webp"
                  alt="Tibo Sottiaux"
                  width={28}
                  height={28}
                  loading="lazy"
                  decoding="async"
                  className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-black/5 dark:ring-white/10"
                />
                <span className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
                  Codex 重置公告
                </span>
                <span className="font-mono text-[11px] font-normal text-slate-500 dark:text-slate-400">
                  共 {completed.length} 次
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5 text-xs text-slate-500 transition group-hover:text-hyper-orange dark:text-slate-400">
                每次公告，都留有记录
                <span
                  aria-hidden="true"
                  className={`text-lg text-hyper-orange transition-transform duration-200 ${
                    announcementsOpen ? 'rotate-45' : ''
                  }`}
                >
                  ＋
                </span>
              </span>
            </button>
          </h3>

          {announcementsOpen && (
            <div id="codex-reset-announcements">
              {completed.length === 0 ? (
                <p className="mt-5 rounded-2xl border border-dashed border-hyper-lightBorder p-6 text-center text-sm text-slate-400 dark:border-hyper-darkBorder">
                  暂无已确认的重置记录。
                </p>
              ) : (
                <>
                  <ol className="relative mt-5 space-y-4 before:absolute before:bottom-4 before:left-[5px] before:top-3 before:w-px before:bg-hyper-lightBorder dark:before:bg-hyper-darkBorder">
                    {completed.slice(0, visibleAnnouncements).map((record) => (
                      <li key={record.id} className="relative pl-6">
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-5 h-[11px] w-[11px] rounded-full border-2 border-hyper-lightBg bg-hyper-orange ring-1 ring-hyper-orange dark:border-hyper-darkBg"
                        />
                        <article className="rounded-2xl border border-hyper-lightBorder bg-hyper-lightCard p-4 sm:p-5 dark:border-hyper-darkBorder dark:bg-hyper-darkCard">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="rounded-full bg-hyper-amber px-3 py-1 text-xs font-black text-slate-950">
                              {formatRelative(record.announcedAt, now)}
                            </span>
                            <TypeBadge type={record.type} />
                            <time
                              dateTime={record.announcedAt}
                              className="font-mono text-[11px] text-slate-500 dark:text-slate-400"
                            >
                              {formatTime(record.announcedAt, tz)}
                            </time>
                          </div>
                          <p className="mt-3 text-sm font-medium leading-relaxed text-slate-700 dark:text-slate-200">
                            {record.textZh}
                          </p>
                          <a
                            href={record.tweetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex text-xs font-semibold text-hyper-orange underline decoration-hyper-orange/50 underline-offset-4 transition hover:text-hyper-orangeGlow"
                          >
                            在 X 查看 →
                          </a>
                        </article>
                      </li>
                    ))}
                  </ol>
                  {visibleAnnouncements < completed.length && (
                    <div className="mt-5 text-center">
                      <button
                        type="button"
                        onClick={() => setVisibleAnnouncements((count) => count + ANNOUNCEMENTS_PAGE)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-hyper-lightBorder px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-hyper-orange/40 hover:text-hyper-orange dark:border-hyper-darkBorder dark:text-slate-200"
                      >
                        查看更多（还有 {completed.length - visibleAnnouncements} 条）
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </section>

        {/* In-flow cross-sell cards for the widths where the side rails are
            hidden (<1280px): after the tracker content, before the FAQ */}
        <InlineAds />

        {/* ================= FAQ (collapsible) ================= */}
        <section aria-label="常见问题" className="mt-10">
          <h2 className="text-lg font-black text-slate-900 dark:text-white">常见问题</h2>
          <div className="mt-4 space-y-3">
            {FAQ.map((item) => (
              <details
                key={item.q}
                className="group rounded-2xl border border-hyper-lightBorder bg-hyper-lightCard p-5 dark:border-hyper-darkBorder dark:bg-hyper-darkCard"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold text-slate-900 [&::-webkit-details-marker]:hidden dark:text-white">
                  <span>{item.q}</span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-lg text-hyper-orange transition group-open:rotate-45"
                  >
                    ＋
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* ================= Data source note ================= */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 rounded-2xl border border-hyper-lightBorder bg-hyper-lightCard px-5 py-3.5 text-center text-xs leading-relaxed text-slate-600 dark:border-hyper-darkBorder dark:bg-hyper-darkCard dark:text-slate-300">
          <span className="shrink-0 rounded-full bg-hyper-amber px-2.5 py-0.5 text-[11px] font-black text-slate-950">
            数据来源
          </span>
          <span>
            数据来自公开的 X 公告，由{' '}
            <a
              href="https://codex-resets.com"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 transition hover:text-hyper-orange"
            >
              Codex Resets
            </a>{' '}
            汇总；重置以 OpenAI 官方为准。
          </span>
          {generatedAt && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span className="font-mono text-[11px]">
                数据更新于{' '}
                <time dateTime={generatedAt}>{formatTime(generatedAt, tz)}</time>
              </span>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
