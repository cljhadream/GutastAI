// Cross-sell ad cards for the Kiword product family, shared by the Gutast tool
// pages (/claude-ip, /codex-reset).
//
// Two placements that never show at the same time, so a visitor sees the cards
// exactly once:
//   - `SideRailAds`: a fixed overlay pinning the cards to the left and right
//     gutters, shown from 1280px up where the gutters are wide enough (1280px
//     is reachable by common laptops once OS display scaling is applied).
//   - `InlineAds`: an in-flow card block rendered inside the content column
//     below 1280px, where there are no side gutters at all (phones, tablets,
//     split windows). Both cards stay in the flow and scroll with the page —
//     stacked on phones, side by side from 640px up.
//
// Content (copy, links, logos) lives in `adsContent.ts` so a single edit
// reaches the React pages AND the static pages under public/; only the markup
// differs, because those static pages ship no Tailwind build.
//
// Copy / assets / links come from the marketing brief:
// Kiword-web/doc/marketing/side-rail-ads-content-brief.md

import { RAIL_ADS, type AdTone, type RailAd } from './adsContent';

/** Tailwind tint per badge tone. */
const BADGE_CLS: Record<AdTone, string> = {
  amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
};

/**
 * A single vertical ad card. The whole card is one link so a click anywhere
 * opens the product in a new tab (per the brief), while the CTA is simply a
 * styled element inside it — no nested interactive controls.
 *
 * `fluid` switches the fixed rail width for the full-width inline placement.
 */
function RailCard({ ad, fluid = false }: { ad: RailAd; fluid?: boolean }) {
  const width = fluid ? 'w-full' : 'w-40 2xl:w-56';
  return (
    <a
      href={ad.href}
      target="_blank"
      rel="noopener"
      aria-label={`${ad.name}：${ad.title}`}
      className={`group pointer-events-auto block ${width} rounded-2xl border border-hyper-lightBorder bg-hyper-lightCard p-4 shadow-lg transition duration-200 hover:border-hyper-orange/50 hover:shadow-xl dark:border-hyper-darkBorder dark:bg-hyper-darkCard`}
    >
      {/* Logo + product name */}
      <div className="flex items-center gap-2">
        <img
          src={ad.logo}
          alt={ad.logoAlt}
          width={36}
          height={36}
          loading="lazy"
          className="h-9 w-9 shrink-0 object-contain"
        />
        <span className="min-w-0 text-[13px] font-black leading-tight tracking-tight text-slate-900 dark:text-white">
          {ad.name}
        </span>
      </div>

      {/* Headline + supporting copy */}
      <p className="mt-3 text-sm font-black leading-snug text-slate-900 dark:text-white">
        {ad.title}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {ad.subtitle}
      </p>

      {/* Highlight pill */}
      <span
        className={`mt-3 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${BADGE_CLS[ad.tone]}`}
      >
        {ad.badge}
      </span>

      {/* CTA */}
      <span className="mt-3 block rounded-xl bg-hyper-orange px-3 py-2 text-center text-xs font-black text-white shadow-sm transition group-hover:opacity-90">
        {ad.cta}
      </span>
    </a>
  );
}

/**
 * Fixed overlay holding both rail cards, vertically centred in the side
 * gutters of the page's max-w-4xl content column.
 */
export default function SideRailAds() {
  return (
    <div className="pointer-events-none fixed inset-0 z-30 hidden xl:block">
      <div className="relative mx-auto h-full max-w-[1440px]">
        <div className="absolute left-6 top-1/2 -translate-y-1/2">
          <RailCard ad={RAIL_ADS[0]} />
        </div>
        <div className="absolute right-6 top-1/2 -translate-y-1/2">
          <RailCard ad={RAIL_ADS[1]} />
        </div>
      </div>
    </div>
  );
}

/**
 * In-flow cross-sell block for the widths where `SideRailAds` is hidden
 * (below 1280px). Drop it inside the page's `max-w-4xl` content container, at
 * a natural reading break. Both ad cards scroll with the page: stacked on
 * phones, side by side from 640px up, so the two slots always stay together.
 */
export function InlineAds() {
  return (
    <div className="xl:hidden">
      <div className="grid gap-3 sm:grid-cols-2">
        <RailCard ad={RAIL_ADS[0]} fluid />
        <RailCard ad={RAIL_ADS[1]} fluid />
      </div>
    </div>
  );
}
