// ---------------------------------------------------------------------------
// Single source of truth for the Kiword cross-sell ad slots.
//
// The exact same content is shipped two ways, so copy / links / logos live
// here once:
//   - React landing pages (/claude-ip, /codex-reset) render it through
//     `src/shared/SideRailAds.tsx` (Tailwind markup).
//   - Hand-written static pages under `public/` keep two comment markers,
//     `<!-- kiword-ads:rail -->` and `<!-- kiword-ads:inline -->`, which the
//     build-time plugin in `vite.config.ts` replaces with the HTML built here
//     (the static pages cannot import React, hence the plain-string renderer).
//
// Placement contract, identical on both sides:
//   - rail  : fixed overlay in the left/right gutters, shown from 1280px up.
//   - inline: in-flow block, shown below 1280px (stacked on phones, two
//             columns from 640px), so the two slots scroll with the page.
// Below 1280px the gutters are too narrow, so only the inline block shows —
// a visitor always sees exactly one placement.
//
// Copy / assets / links come from the marketing brief:
// Kiword-web/doc/marketing/side-rail-ads-content-brief.md
// ---------------------------------------------------------------------------

/** Badge colour family, mapped to Tailwind classes / CSS classes per renderer. */
export type AdTone = 'amber' | 'emerald';

export type RailAd = {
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
  /** Tint of the highlight pill. */
  tone: AdTone;
  /** Call-to-action label. */
  cta: string;
  /** Destination (new tab). */
  href: string;
};

export const RAIL_ADS: RailAd[] = [
  {
    key: 'kiword',
    name: 'Kiword',
    logo: 'https://www.kiword.app/assets/logo.webp',
    logoAlt: 'Kiword',
    title: '开口即成文的听写软件',
    subtitle: '本地运行，隐私不上云',
    badge: '邀请好友，双方各得 3 个月会员',
    tone: 'amber',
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
    tone: 'emerald',
    cta: '了解 Kiword Listen',
    href: 'https://www.kiword.app/listen?utm_source=gutast.com&utm_medium=side_rail&utm_campaign=listen_siderail',
  },
];

// ---------------------------------------------------------------------------
// Plain-HTML renderer for the static pages (no React, no Tailwind).
// Classes are namespaced `rail-*` and defined in ADS_CSS below.
// ---------------------------------------------------------------------------

/** Escape the five characters that must not appear raw in an HTML attribute. */
const esc = (s: string): string =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** One `<a>` card. `extra` carries the rail positioning class (`left` / `right`). */
function cardHtml(ad: RailAd, extra = ''): string {
  return `      <a class="rail-card${extra ? ` ${extra}` : ''}" href="${esc(ad.href)}" target="_blank" rel="noopener" aria-label="${esc(`${ad.name}：${ad.title}`)}">
        <span class="rail-brand">
          <img src="${esc(ad.logo)}" alt="${esc(ad.logoAlt)}" width="36" height="36" loading="lazy">
          <span class="rail-name">${esc(ad.name)}</span>
        </span>
        <span class="rail-title">${esc(ad.title)}</span>
        <span class="rail-sub">${esc(ad.subtitle)}</span>
        <span class="rail-badge ${ad.tone}">${esc(ad.badge)}</span>
        <span class="rail-cta">${esc(ad.cta)}</span>
      </a>`;
}

/** Fixed overlay for the desktop side gutters (from 1280px up). */
export function renderRailAdsHtml(): string {
  return `<div class="rail">
    <div class="rail-inner">
${cardHtml(RAIL_ADS[0], 'left')}
${cardHtml(RAIL_ADS[1], 'right')}
    </div>
  </div>`;
}

/** In-flow block for every width where the side gutters are too narrow. */
export function renderInlineAdsHtml(): string {
  return `<div class="rail-inline">
    <div class="rail-inline-grid">
${cardHtml(RAIL_ADS[0])}
${cardHtml(RAIL_ADS[1])}
    </div>
  </div>`;
}

/**
 * Stylesheet injected into the static pages that carry the ad markers.
 * Mirrors the Tailwind classes used by SideRailAds.tsx, hand-written because
 * those pages ship no Tailwind build.
 */
export const ADS_CSS = `/* ---- Kiword cross-sell cards (injected by the build) ---- */
.rail{display:none}
.rail-card{display:block;border:1px solid #1F2436;background:#0D0F17;border-radius:16px;padding:16px;color:inherit;text-decoration:none;box-shadow:0 10px 30px -12px rgba(0,0,0,.8);transition:border-color .2s,box-shadow .2s}
.rail-card:hover{text-decoration:none;border-color:rgba(255,94,30,.5);box-shadow:0 16px 40px -14px rgba(255,94,30,.35)}
.rail-brand{display:flex;align-items:center;gap:8px}
.rail-brand img{display:block;width:36px;height:36px;flex:0 0 36px;object-fit:contain}
.rail-name{font-size:13px;font-weight:900;letter-spacing:-.01em;line-height:1.25;color:#F1F5F9}
.rail-title{display:block;margin-top:12px;font-size:14px;font-weight:900;line-height:1.4;color:#F1F5F9}
.rail-sub{display:block;margin-top:4px;font-size:12px;line-height:1.7;color:#94A3B8}
.rail-badge{display:inline-block;margin-top:12px;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:700}
.rail-badge.amber{background:rgba(255,184,0,.10);color:#FFB800}
.rail-badge.emerald{background:rgba(52,211,153,.10);color:#34D399}
.rail-cta{display:block;margin-top:12px;border-radius:12px;background:#FF5E1E;padding:8px 12px;text-align:center;font-size:12px;font-weight:900;color:#fff;transition:opacity .2s}
.rail-card:hover .rail-cta{opacity:.9}

/* In-flow block: both cards scroll with the article, one column on phones. */
.rail-inline{margin:26px 0 30px}
.rail-inline-grid{display:grid;gap:12px}

@media(min-width:640px){
  .rail-inline-grid{grid-template-columns:1fr 1fr}
}

/* From 1280px the side gutters fit the cards, so the rails take over and the
   in-flow block steps aside — one placement per visitor. */
@media(min-width:1280px){
  .rail{display:block;position:fixed;inset:0;z-index:30;pointer-events:none}
  .rail-inner{position:relative;height:100%;max-width:1440px;margin:0 auto}
  .rail .rail-card{position:absolute;top:50%;transform:translateY(-50%);width:224px;pointer-events:auto}
  .rail .rail-card.left{left:24px}
  .rail .rail-card.right{right:24px}
  .rail-inline{display:none}
}`;
