// Floating side-rail ad cards shared by the Gutast tool pages
// (/claude-ip, /codex-reset).
//
// Cross-sells the Kiword product family to the tool pages' audience (visitors
// who are troubleshooting their Claude / Codex account environment). Rendered
// as a fixed overlay so the two cards follow the scroll, pinned to the left and
// right gutters of the content column. Kept out of <main> flow so it never
// affects the tool's layout, and hidden below 1280px where the gutters are too
// narrow (1280px is reachable by common laptops once OS display scaling is
// applied).
//
// Copy / assets / links come from the marketing brief:
// Kiword-web/doc/marketing/side-rail-ads-content-brief.md

type RailAd = {
  /** Stable key for the list render. */
  key: string;
  /** Product name, kept in English per brand rules. */
  name: string;
  /** Transparent-background logo asset. */
  logo: string;
  logoAlt: string;
  /** Headline selling point. */
  title: string;
  /** One-line supporting copy. */
  subtitle: string;
  /** Small highlight pill. */
  badge: string;
  /** Tailwind classes tinting the badge. */
  badgeCls: string;
  /** Call-to-action label. */
  cta: string;
  /** Destination (new tab). */
  href: string;
};

const RAIL_ADS: RailAd[] = [
  {
    key: 'kiword',
    name: 'Kiword',
    logo: 'https://www.kiword.app/assets/logo.webp',
    logoAlt: 'Kiword',
    title: '开口即成文的听写软件',
    subtitle: '本地运行，隐私不上云',
    badge: '邀请好友，双方各得 3 个月会员',
    badgeCls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    cta: '分享得 3 个月会员',
    href: 'https://www.kiword.app/?utm_source=gutast.com&utm_medium=side_rail&utm_campaign=kiword_siderail',
  },
  {
    key: 'kiword-listen',
    name: 'Kiword Listen',
    logo: 'https://www.kiword.app/assets/listen-logo.webp',
    logoAlt: 'Kiword Listen',
    title: '会议、录课、面试录音转写软件',
    subtitle: 'MCP 一键接入 Claude / Codex',
    badge: '开源免费',
    badgeCls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    cta: '了解 Kiword Listen',
    href: 'https://www.kiword.app/listen?utm_source=gutast.com&utm_medium=side_rail&utm_campaign=listen_siderail',
  },
];

/**
 * A single vertical ad card. The whole card is one link so a click anywhere
 * opens the product in a new tab (per the brief), while the CTA is simply a
 * styled element inside it — no nested interactive controls.
 */
function RailCard({ ad }: { ad: RailAd }) {
  return (
    <a
      href={ad.href}
      target="_blank"
      rel="noopener"
      aria-label={`${ad.name}：${ad.title}`}
      className="group pointer-events-auto block w-40 rounded-2xl border border-hyper-lightBorder bg-hyper-lightCard p-4 shadow-lg transition duration-200 hover:border-hyper-orange/50 hover:shadow-xl 2xl:w-56 dark:border-hyper-darkBorder dark:bg-hyper-darkCard"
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
        className={`mt-3 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${ad.badgeCls}`}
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
