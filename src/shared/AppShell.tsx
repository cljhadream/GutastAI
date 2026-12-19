import { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import { QR_SRC, SHOP_URL } from './data';

/**
 * Shared page chrome for every landing page: theme switching, sticky header,
 * footer, floating CTA, mobile bottom bar and the WeChat contact modal.
 *
 * Page components render only their <main> content as `children` and open
 * the contact modal through the `useOpenWechatModal` hook.
 */

type Theme = 'dark' | 'light';

export type PageId =
  | 'claude-cleanup'
  | 'home'
  | 'chatgpt-plus'
  | 'claude-code'
  | 'antigravity'
  | 'faq'
  | 'claude-ip'
  | 'codex-reset'
  | 'codex-guide';

// Scoped styles: particle grid, flowing gradient text, ignite pulse, modal
// entrance. All keyframes are prefixed with `xa-` to avoid collisions with
// global CSS. Shared verbatim across all landing pages.
const SCOPED_CSS = `
  .xa-root {
    font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI',
      Roboto, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  }
  .xa-grid {
    background-size: 32px 32px;
    background-image:
      linear-gradient(to right, rgba(0, 0, 0, 0.04) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(0, 0, 0, 0.04) 1px, transparent 1px);
  }
  .dark .xa-grid,
  .dark.xa-grid {
    background-image:
      linear-gradient(to right, rgba(255, 255, 255, 0.03) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(255, 255, 255, 0.03) 1px, transparent 1px);
  }
  @keyframes xa-text-flow {
    0%, 100% { background-position: 0% 50%; }
    50% { background-position: 100% 50%; }
  }
  .xa-gradient-text {
    background-size: 200% 200%;
    animation: xa-text-flow 4s ease infinite;
  }
  @keyframes xa-pulse-ignite-wechat {
    0%, 100% { transform: scale(1); box-shadow: 0 0 18px -2px rgba(7, 193, 96, 0.45); }
    50% { transform: scale(1.02); box-shadow: 0 0 32px 2px rgba(7, 193, 96, 0.7); }
  }
  .xa-btn-ignite-wechat { animation: xa-pulse-ignite-wechat 3s infinite ease-in-out; }
  @keyframes xa-scale-up {
    from { opacity: 0; transform: scale(0.92); }
    to { opacity: 1; transform: scale(1); }
  }
  .xa-modal-card { animation: xa-scale-up 0.25s ease-out; }
  @media (prefers-reduced-motion: reduce) {
    .xa-gradient-text,
    .xa-btn-ignite-wechat,
    .xa-modal-card { animation: none; }
  }
  /* Blend the native scrollbar into the page surface.
     The scroll container is the document element, so this must live on <html>. */
  html.xa-page.xa-dark {
    color-scheme: dark;
    scrollbar-color: #1f2436 #06070b;
  }
  html.xa-page.xa-dark::-webkit-scrollbar { width: 12px; }
  html.xa-page.xa-dark::-webkit-scrollbar-track { background: #06070b; }
  html.xa-page.xa-dark::-webkit-scrollbar-thumb {
    background: #1f2436;
    border-radius: 8px;
    border: 3px solid #06070b;
  }
`;

// Cross-page navigation: each topic ranks on its own landing page, so the
// header and footer link between pages instead of same-page anchors.
//
// Desktop header (lg+): three product links, the external mall CTA, then a
// "工具" dropdown for the free self-check tools — the row stays a single clean
// line instead of five flat links. Mobile hamburger panel: one flat vertical
// list (it has room for everything the desktop header splits up).
type NavLink = { href: string; label: string; pulse?: boolean; external?: boolean };

const PRODUCT_NAV_LINKS: NavLink[] = [
  { href: '/chatgpt-plus', label: 'ChatGPT 充值' },
  { href: '/claude-code', label: 'Claude 充值', pulse: true },
  { href: '/antigravity', label: '反重力充值' },
];

// Official direct-purchase mall on a third-party marketplace: opens in a new
// tab so the visitor keeps this site as their fallback entry point.
const SHOP_NAV_LINK: NavLink = { href: SHOP_URL, label: '在线商城', external: true };

// Free self-check tools: grouped under the desktop "工具" dropdown so they
// don't crowd the product row.
const TOOL_NAV_LINKS: NavLink[] = [
  { href: '/claude-ip', label: 'Claude IP 检测' },
  { href: '/codex-reset', label: 'Codex 重置追踪' },
];

// Flat list for the mobile hamburger panel (a vertical list has room for all).
const NAV_LINKS: NavLink[] = [
  ...PRODUCT_NAV_LINKS,
  SHOP_NAV_LINK,
  ...TOOL_NAV_LINKS,
  // Product-scoped deep links: the demo video records the ChatGPT flow only,
  // so visitors on the Claude page don't expect a Claude recording there.
  { href: '/chatgpt-plus#video-section', label: 'ChatGPT 充值实录' },
  { href: '/chatgpt-plus#why-section', label: '防坑保障' },
  { href: '/faq', label: '常见问题' },
  { href: '/codex-guide', label: 'Codex 安装教程' },
];

// Footer directories: product links and legal pages keep their full keyword
// labels; blog articles are clustered by topic so the guide section reads as
// a scannable directory instead of one long wrapping link row. Group titles
// carry the "Claude" keyword, so per-link anchors can stay concise.
const FOOTER_PRODUCT_LINKS = [
  { href: '/claude-cleanup', label: 'Claude 封号清理工具' },
  { href: '/chatgpt-plus', label: 'ChatGPT Plus 充值' },
  { href: '/claude-code', label: 'Claude 会员代充' },
  { href: '/antigravity', label: '反重力 Antigravity 代充' },
  { href: '/claude-ip', label: 'Claude IP 检测' },
  { href: '/codex-guide', label: 'Codex 安装使用教程' },
  { href: '/codex-reset', label: 'Codex 重置追踪' },
  { href: '/faq', label: '常见问题' },
];

const FOOTER_LEGAL_LINKS = [
  { href: '/terms-of-service', label: '服务协议' },
  { href: '/refund-policy', label: '退款与质保政策' },
  { href: '/privacy-policy', label: '隐私声明' },
];

const GUIDE_GROUPS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: 'Claude 账号安全',
    links: [
      { href: '/blog/claude-ban-risk-guide', label: '封号机制与防封指南' },
      { href: '/blog/claude-account-longevity-guide', label: '成品号保号清单' },
      { href: '/blog/claude-new-account-ban-appeal', label: '新号被封申诉指南' },
      { href: '/blog/claude-account-safety-faq', label: '账号防封答疑手册' },
    ],
  },
  {
    title: 'Claude 订阅充值',
    links: [
      { href: '/blog/claude-subscription-plan-guide', label: '订阅套餐怎么选' },
      { href: '/blog/claude-pro-recharge-guide', label: 'Pro 充值攻略' },
      { href: '/blog/claude-pro-payment-guide', label: 'Pro 充值支付流程' },
      // One-stop tutorial targeting "Claude 充值教程" queries; hub-links the
      // two deep-dives above instead of repeating their detail sections.
      { href: '/blog/claude-pro-recharge-tutorial', label: 'Pro 充值教程' },
      { href: '/blog/claude-kyc-verification-guide', label: '充值 KYC 自查' },
      { href: '/blog/claude-after-sales-wechat-guide', label: '充值后售后与企微' },
    ],
  },
  {
    title: 'Claude 入门与使用',
    links: [
      { href: '/blog/claude-registration-guide', label: '注册与使用完整指南' },
      { href: '/blog/claude-home-ip-setup-guide', label: '美国住宅 IP 配置' },
      { href: '/blog/claude-phone-verification-guide', label: '手机号验证全解' },
      { href: '/blog/claude-chinese-ui-analysis', label: '中文版上线解读' },
      { href: '/blog/claude-code-ipv6-issue', label: 'Claude Code 关闭 IPv6 指南' },
      { href: '/blog/claude-code-timezone-risk-check', label: 'Claude Code 时区自查指南' },
      { href: '/blog/claude-session-key-guide', label: 'Session Key 提取指南' },
    ],
  },
  {
    // Codex is its own product line (the reset tracker + its subscription),
    // so it gets a dedicated group instead of sitting under a Claude heading.
    title: 'Codex 与 ChatGPT',
    links: [
      { href: '/codex-guide', label: 'Codex 安装使用教程' },
      { href: '/blog/codex-reset-tracker-guide', label: 'Codex 重置追踪上线' },
      { href: '/chatgpt-plus#pricing-section', label: 'Codex 订阅套餐' },
    ],
  },
];

// Trust badges shown as pills under the footer brand blurb (moved from the
// old copyright row so the bottom bar stays clean).
const TRUST_BADGES = ['安全正规渠道', '全程无密', '可开正规发票'];

// True when the nav link points at the current page (ignoring #hash).
const isActive = (href: string, page?: PageId) =>
  page !== undefined && href.split('#')[0] === (page === 'home' ? '/' : `/${page}`);

// Modal service names are provided by page components through this context.
const ModalContext = createContext<(service: string) => void>(() => {});

// Hook for page components to open the WeChat contact modal with a
// context-specific service label.
export const useOpenWechatModal = () => useContext(ModalContext);

// WeChat double-bubble glyph drawn with pure SVG primitives: two rounded
// bubbles whose "eyes" are punched via a mask, so it renders crisply at any
// size on any background. Filled with `currentColor`.
// Exported for page-level CTAs (the shell header/footer use it internally).
export const WechatIcon = ({ className }: { className?: string }) => {
  const maskId = useId();
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <mask id={maskId}>
        <rect width="24" height="24" fill="#fff" />
        {/* Eye holes: large bubble */}
        <circle cx="6.9" cy="7.6" r="1.1" fill="#000" />
        <circle cx="11.3" cy="7.6" r="1.1" fill="#000" />
        {/* Eye holes: small bubble */}
        <circle cx="13.7" cy="12.5" r="0.9" fill="#000" />
        <circle cx="17.3" cy="12.5" r="0.9" fill="#000" />
      </mask>
      <g mask={`url(#${maskId})`}>
        {/* Large bubble + tail */}
        <path d="M9.5 2.5C5.4 2.5 2 5.3 2 8.7c0 1.9 1 3.6 2.7 4.8L4 16.2l2.6-1.3c.9.3 1.9.4 2.9.4h.6a6.6 6.6 0 0 1-.6-2c0-3.4 3.3-6.1 7.5-6.1h.5C16.8 4.2 13.4 2.5 9.5 2.5Z" />
        {/* Small bubble + tail */}
        <path d="M22 13.4c0-3-2.9-5.4-6.5-5.4S9 10.4 9 13.4s2.9 5.4 6.5 5.4c.9 0 1.7-.1 2.5-.4l2.4 1.2-.6-1.7c1.3-1 2.2-2.6 2.2-4.5Z" />
      </g>
    </svg>
  );
};

interface AppShellProps {
  children: ReactNode;
  currentPage?: PageId;
  hideFooter?: boolean;
  hideSalesChrome?: boolean;
  /**
   * Tool-page mode: hide the cross-page product links (desktop nav + mobile
   * hamburger panel) and keep only the brand link back to the homepage. Mirrors
   * the standalone header used by /claude-ip, for pages that are tools rather
   * than marketing landings.
   */
  hideNavLinks?: boolean;
  /**
   * Gate for the build-time prerender "render-event". Defaults to true for
   * pages that render synchronously. A page whose content IS asynchronously
   * fetched passes false until its data has loaded, so the crawler snapshot is
   * not captured as an empty-state shell.
   */
  prerenderReady?: boolean;
}

export default function AppShell({
  children,
  currentPage,
  hideFooter = false,
  hideSalesChrome = false,
  hideNavLinks = false,
  prerenderReady = true,
}: AppShellProps) {
  // Initial theme: saved manual choice wins, otherwise follow the OS preference.
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === 'undefined') return 'dark';
    const saved = window.localStorage.getItem('xa-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  });
  // Service name of the currently open modal; null = closed.
  const [modalService, setModalService] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  // Mobile hamburger menu: the desktop nav is hidden below md, so this panel
  // is the only way to reach the product links on phones.
  const [navOpen, setNavOpen] = useState(false);

  // Signal the build-time prerenderer that React has committed the full DOM,
  // so the crawler-visible HTML snapshot is captured after render (SEO R1).
  // Gated by `prerenderReady` so pages with fetched content snapshot only once
  // their data has arrived (see AppShellProps).
  useEffect(() => {
    if (!prerenderReady) return;
    document.dispatchEvent(new Event('render-event'));
  }, [prerenderReady]);

  // Tag <html> while the page is mounted so the native scrollbar blends with
  // the page theme (a light scrollbar track reads as a blank strip on dark bg).
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add('xa-page');
    if (theme === 'dark') html.classList.add('xa-dark');
    return () => {
      html.classList.remove('xa-page');
      html.classList.remove('xa-dark');
    };
  }, [theme]);

  // Show the desktop floating CTA after the visitor scrolls past the hero.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 600);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Persist the theme choice for repeat visits.
  useEffect(() => {
    window.localStorage.setItem('xa-theme', theme);
  }, [theme]);

  // Lock body scroll while the modal is open.
  useEffect(() => {
    if (!modalService) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [modalService]);

  // Close the modal with the Escape key.
  useEffect(() => {
    if (!modalService) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalService(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalService]);

  const cleanupGuide = currentPage === "claude-cleanup";
  const stickyCta = cleanupGuide
    ? { service: 'KYC 认证咨询', label: '咨询 Claude KYC 下一步', detail: '先确认认证要求与处理方式' }
    : currentPage === 'chatgpt-plus'
      ? { service: 'ChatGPT Plus / Codex 套餐咨询', label: '咨询 Plus / Codex 套餐', detail: 'Plus ¥129/月起' }
      : currentPage === 'claude-code'
        ? { service: 'Claude Pro / Max 套餐咨询', label: '咨询 Claude Pro / Max', detail: 'Pro ¥158/月起 · 可选 Max' }
        : currentPage === 'antigravity'
          ? { service: 'Antigravity 充值咨询', label: '咨询 Antigravity 充值', detail: 'Pro ¥136.25/月起' }
          : { service: 'AI 订阅套餐咨询', label: '咨询 AI 订阅方案', detail: 'ChatGPT · Claude · Antigravity' };
  const openModal = (service: string) => setModalService(cleanupGuide ? "KYC 认证咨询" : service);
  const closeModal = () => setModalService(null);

  // The outer div only carries the `dark` class: Tailwind's class-based dark
  // mode compiles to descendant selectors (`.dark .dark\:*`), so the theme
  // carrier must be an ancestor of the styled root, never the same element.
  return (
    <ModalContext.Provider value={openModal}>
      <div className={theme === 'dark' ? 'dark' : ''}>
        <div
          className="xa-root xa-grid isolate relative min-h-screen overflow-x-hidden bg-hyper-lightBg text-slate-900 transition-colors duration-300 selection:bg-hyper-orange selection:text-white dark:bg-hyper-darkBg dark:text-slate-100"
        >
          <style>{SCOPED_CSS}</style>

          {/* Hero radial aura behind the first screen */}
          <div className="pointer-events-none absolute top-0 left-1/2 -z-10 h-[350px] w-[700px] -translate-x-1/2 bg-gradient-to-b from-hyper-orange/20 via-hyper-indigo/15 to-transparent blur-[120px]" />

          {/* ================= Header ================= */}
          {/* z-50 keeps the header above the z-40 sticky CTA chrome. Some mobile
              in-app WebViews (Android X5/TBS) mis-composite fixed, blurred
              layers on top of this sticky header; the higher stack order stops
              that stray layer from ever covering the brand row. */}
          <header className="sticky top-0 z-50 border-b border-hyper-lightBorder bg-hyper-lightBg/80 backdrop-blur-xl transition-colors dark:border-hyper-darkBorder dark:bg-hyper-darkBg/80">
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
              {/* Brand: always back to the hub page */}
              <a href="/" className="group flex items-center gap-2 sm:gap-3" aria-label="Gutast AI 首页">
                <span className="relative flex items-center justify-center">
                  <span className="absolute h-9 w-9 animate-ping rounded-full bg-hyper-orange opacity-20" />
                  <img
                    src="/UI/logo/72_72.webp"
                    alt="Gutast AI Logo"
                    className="relative h-8 w-8 rounded-lg object-contain transition group-hover:scale-105"
                  />
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text whitespace-nowrap text-base font-black tracking-tight text-transparent sm:text-lg dark:from-white dark:to-slate-300">
                    Gutast AI
                  </span>
                  <span className="hidden text-[10px] font-bold tracking-[0.3em] text-slate-400 uppercase xl:block dark:text-slate-500">
                    Good Taste, Top AI
                  </span>
                </span>
              </a>

              {/* Cross-page nav: three product links, the external mall CTA and
                  a "工具" dropdown for the free tools — one clean row. Hidden
                  in tool-page mode so only the brand/home link remains. */}
              {!hideNavLinks && (
                <nav className="hidden items-center gap-5 text-sm font-semibold text-slate-600 lg:flex dark:text-slate-300">
                  {PRODUCT_NAV_LINKS.map((link) => {
                    const active = isActive(link.href, currentPage);
                    return (
                      <a
                        key={link.href}
                        href={link.href}
                        aria-current={active ? 'page' : undefined}
                        className={`flex items-center gap-1.5 whitespace-nowrap transition hover:text-hyper-orange ${
                          active ? 'text-hyper-orange' : ''
                        }`}
                      >
                        <span>{link.label}</span>
                        {link.pulse && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
                      </a>
                    );
                  })}

                  {/* External mall CTA */}
                  <a
                    href={SHOP_NAV_LINK.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="whitespace-nowrap transition hover:text-hyper-orange"
                  >
                    {SHOP_NAV_LINK.label}
                  </a>

                  {/* "工具" dropdown: free self-check tools, revealed on
                      hover/focus. Sub-links stay in the DOM so crawlers still
                      see them; pt-3 forms a hover bridge to the panel. */}
                  <div className="group relative">
                    <button
                      type="button"
                      aria-haspopup="true"
                      className="flex items-center gap-1 whitespace-nowrap transition hover:text-hyper-orange"
                    >
                      <span>工具</span>
                      <span className="text-[10px] opacity-60 transition-transform group-hover:rotate-180">▾</span>
                    </button>
                    <div className="invisible absolute left-1/2 top-full z-50 w-48 -translate-x-1/2 pt-3 opacity-0 transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                      <div className="overflow-hidden rounded-2xl border border-hyper-lightBorder bg-hyper-lightBg/95 p-1.5 shadow-glow-card backdrop-blur-xl dark:border-hyper-darkBorder dark:bg-hyper-darkBg/95">
                        {TOOL_NAV_LINKS.map((link) => {
                          const active = isActive(link.href, currentPage);
                          return (
                            <a
                              key={link.href}
                              href={link.href}
                              aria-current={active ? 'page' : undefined}
                              className={`block whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-semibold transition hover:bg-hyper-orange/10 hover:text-hyper-orange ${
                                active ? 'text-hyper-orange' : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {link.label}
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </nav>
              )}

              {/* Controls: hamburger first so the CTA stays closest to the thumb */}
              <div className="flex items-center gap-2.5 sm:gap-3.5">
                <button
                  type="button"
                  onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                  className="rounded-xl border border-hyper-lightBorder p-2 text-slate-600 shadow-sm transition hover:border-hyper-orange/50 active:scale-95 sm:p-2.5 dark:border-hyper-darkBorder dark:text-slate-300"
                  title="切换深浅模式"
                  aria-label="切换深浅模式"
                >
                  {theme === 'dark' ? '🌙' : '☀️'}
                </button>

                {!hideSalesChrome && (
                  <button
                    type="button"
                    onClick={() => openModal('客服专席')}
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-wechat to-wechat-dark px-4 py-2.5 text-sm font-bold text-white shadow-glow-wechat transition hover:shadow-glow-wechat-lg active:scale-95 sm:px-5"
                  >
                    <WechatIcon className="h-5 w-5" />
                    {/* Label hidden on the narrowest screens to keep the header row from overflowing */}
                    <span className="hidden whitespace-nowrap sm:inline">微信扫码咨询</span>
                  </button>
                )}

                {/* Mobile-only hamburger toggling the product nav panel below */}
                {!hideNavLinks && (
                  <button
                    type="button"
                    onClick={() => setNavOpen((v) => !v)}
                    className="rounded-xl border border-hyper-lightBorder p-2 text-slate-600 shadow-sm transition hover:border-hyper-orange/50 active:scale-95 sm:p-2.5 lg:hidden dark:border-hyper-darkBorder dark:text-slate-300"
                    title={navOpen ? '关闭导航' : '打开导航'}
                    aria-label={navOpen ? '关闭导航' : '打开导航'}
                    aria-expanded={navOpen}
                  >
                    {navOpen ? '✕' : '☰'}
                  </button>
                )}
              </div>
            </div>

            {/* Mobile nav panel: mirrors the desktop links; tap a link to navigate
                and collapse. Rendered inside <header> so it sticks with it. */}
            {!hideNavLinks && navOpen && (
              <nav
                aria-label="产品导航"
                className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-hyper-lightBorder bg-hyper-lightBg/95 px-4 py-3 backdrop-blur-xl lg:hidden dark:border-hyper-darkBorder dark:bg-hyper-darkBg/95"
              >
                <ul className="space-y-1">
                  {NAV_LINKS.map((link) => {
                    const active = !link.external && isActive(link.href, currentPage);
                    return (
                      <li key={link.href}>
                        <a
                          href={link.href}
                          target={link.external ? '_blank' : undefined}
                          rel={link.external ? 'noopener noreferrer' : undefined}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => setNavOpen(false)}
                          className={`flex items-center justify-between gap-2 rounded-xl px-3 py-3 text-base font-semibold transition hover:bg-hyper-orange/10 hover:text-hyper-orange ${
                            active ? 'text-hyper-orange' : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <span>{link.label}</span>
                          {link.pulse && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            )}
          </header>

          <main>{children}</main>

          {/* ================= Footer ================= */}
          {!hideFooter && (
            <footer className="border-t border-hyper-lightBorder pb-28 text-xs text-slate-400 dark:border-hyper-darkBorder lg:pb-12">
            <div className="mx-auto max-w-6xl px-6">
              {/* Top row: brand blurb + product/legal directories */}
              <div className="grid grid-cols-2 gap-x-8 gap-y-10 py-12 md:grid-cols-12">
                {/* Brand: logo, one-line value prop and trust pills */}
                <div className="col-span-2 md:col-span-5">
                  <a href="/" className="inline-flex items-center gap-3" aria-label="Gutast AI 首页">
                    <img
                      src="/UI/logo/72_72.webp"
                      alt="Gutast AI Logo"
                      className="h-9 w-9 rounded-lg object-contain"
                    />
                    <span className="flex flex-col leading-tight">
                      <span className="bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-lg font-black tracking-tight text-transparent dark:from-white dark:to-slate-300">
                        Gutast AI
                      </span>
                      <span className="font-mono text-[10px] font-bold tracking-[0.3em] text-slate-400 uppercase dark:text-slate-500">
                        Good Taste, Top AI
                      </span>
                    </span>
                  </a>
                  <p className="mt-4 max-w-sm leading-relaxed text-slate-500 dark:text-slate-400">
                    官方正规渠道办理 ChatGPT Plus 与 Claude 会员，自有账号直接升级，全程无需提供账号密码。
                  </p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {TRUST_BADGES.map((badge) => (
                      <span
                        key={badge}
                        className="rounded-full border border-hyper-lightBorder px-3 py-1 font-mono text-[11px] text-slate-500 dark:border-hyper-darkBorder dark:text-slate-400"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Product directory */}
                <nav aria-label="产品服务" className="md:col-span-3">
                  <h2 className="font-mono text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                    产品服务
                  </h2>
                  <ul className="mt-4 space-y-2.5">
                    {FOOTER_PRODUCT_LINKS.map((link) => (
                      <li key={link.href}>
                        <a href={link.href} className="transition hover:text-hyper-orange">
                          {link.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>

                {/* Legal directory: verifiable trust anchors (E-E-A-T) */}
                <nav aria-label="支持与保障" className="md:col-span-4">
                  <h2 className="font-mono text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                    支持与保障
                  </h2>
                  <ul className="mt-4 space-y-2.5">
                    {FOOTER_LEGAL_LINKS.map((link) => (
                      <li key={link.href}>
                        <a href={link.href} className="transition hover:text-hyper-orange">
                          {link.label}
                        </a>
                      </li>
                    ))}
                    <li>
                      <a href="mailto:475290875@qq.com" className="transition hover:text-hyper-orange">
                        联系邮箱：475290875@qq.com
                      </a>
                    </li>
                    <li>
                      <a
                        href="https://github.com/cljhadream/GutastAI"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="transition hover:text-hyper-orange"
                      >
                        Gutast AI 开源项目（GitHub）
                      </a>
                    </li>
                  </ul>
                </nav>
              </div>

              {/* Guide directory: blog articles grouped by topic for scanability
                  (keyword-rich internal links, SEO) */}
              <div className="border-t border-hyper-lightBorder py-10 dark:border-hyper-darkBorder">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="font-mono text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                    开发者指南
                  </h2>
                  <a href="/blog" className="font-mono text-[11px] text-slate-500 transition hover:text-hyper-orange dark:text-slate-400">
                    全部 15 篇 →
                  </a>
                </div>
                <div className="mt-6 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                  {GUIDE_GROUPS.map((group) => (
                    <section key={group.title} aria-label={group.title}>
                      <h3 className="text-[13px] font-bold text-slate-500 dark:text-slate-300">
                        {group.title}
                      </h3>
                      <ul className="mt-3 space-y-2.5">
                        {group.links.map((link) => (
                          <li key={link.href}>
                            <a href={link.href} className="transition hover:text-hyper-orange">
                              {link.label}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              </div>

              {/* Bottom bar: legal entity disclosure (E-E-A-T) + copyright.
                  DUNS number can be cross-checked on the official D&B lookup. */}
              <div className="flex flex-col gap-2 border-t border-hyper-lightBorder py-6 leading-relaxed dark:border-hyper-darkBorder md:flex-row md:items-center md:justify-between">
                <div>
                  © 2026 Gutast AI (gutast.com) · <span className="font-semibold">Gutast = Good Taste</span> · 好品味，先用上顶尖 AI
                </div>
                <div className="text-slate-500 dark:text-slate-500">
                  运营主体：深圳市优品家居材料科技有限公司 · D-U-N-S® 编码 710229185（邓白氏官方渠道可核验）
                </div>
              </div>
            </div>
            </footer>
          )}

          {/* ================= Sticky conversion components ================= */}
          {/* Desktop floating CTA (appears after scrolling past the hero) */}
          {!hideSalesChrome && (
            <button
            type="button"
            onClick={() => openModal(stickyCta.service)}
            aria-label={stickyCta.label}
            aria-hidden={!scrolled}
            className={`fixed bottom-8 right-6 z-40 hidden items-center gap-2.5 rounded-full bg-gradient-to-r from-wechat to-wechat-dark px-6 py-3.5 text-sm font-bold text-white shadow-glow-wechat transition-all duration-300 hover:shadow-glow-wechat-lg active:scale-95 lg:flex ${
              scrolled ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'
            }`}
          >
            <WechatIcon className="h-5 w-5" />
            {cleanupGuide ? '联系 KYC 客服' : stickyCta.label}
            </button>
          )}

          {/* Mobile bottom bar. Rendered fully opaque on purpose: a blurred,
              translucent fixed layer is mis-composited by some mobile in-app
              WebViews (Android X5/TBS), which paints a second ghost copy of the
              bar at the top of the viewport and hides the header. Its stack
              order stays below the header (z-40 < z-50) for the same reason. */}
          {!hideSalesChrome && (
            <div className="fixed inset-x-0 bottom-0 z-40 border-t border-hyper-lightBorder bg-hyper-lightBg px-4 pb-[env(safe-area-inset-bottom)] pt-3 dark:border-hyper-darkBorder dark:bg-hyper-darkBg lg:hidden">
            <button
              type="button"
              onClick={() => openModal(stickyCta.service)}
              aria-label={stickyCta.label}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-wechat to-wechat-dark py-3.5 text-sm font-extrabold text-white shadow-glow-wechat active:scale-95"
            >
              <WechatIcon className="h-5 w-5" />
              {cleanupGuide ? '联系 KYC 客服' : stickyCta.label}
              <span className="rounded-md bg-black/20 px-2 py-0.5 font-mono text-[11px] font-medium opacity-90">{cleanupGuide ? '企业微信' : stickyCta.detail}</span>
            </button>
            </div>
          )}

          {/* ================= WeChat modal ================= */}
          {/* Kept independent of `hideSalesChrome`: tool pages hide the
              persistent sales bars but still open this modal from their own
              page-level CTAs. */}
          {modalService && (
            <div
              className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
              onClick={(e) => {
                if (e.target === e.currentTarget) closeModal();
              }}
              role="dialog"
              aria-modal="true"
              aria-label={cleanupGuide ? "联系 KYC 客服" : "扫码添加企业微信办理"}
            >
              <div className="xa-modal-card relative w-full max-w-sm rounded-3xl border-2 border-wechat/50 bg-hyper-lightCard p-6 text-center shadow-glow-wechat-lg dark:bg-hyper-darkCard">
                <button
                  type="button"
                  onClick={closeModal}
                  className="absolute right-4 top-4 rounded-full p-1 text-slate-400 transition hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label="关闭弹窗"
                >
                  ✕
                </button>

                <div className="mb-1 font-mono text-[11px] font-bold uppercase tracking-wider text-wechat">
                  {modalService}
                </div>
                <h3 className="mb-1 text-xl font-black">{cleanupGuide ? "扫码咨询 KYC 身份认证" : "扫码添加企业微信办理"}</h3>
                <p className="mb-5 text-xs text-slate-400">{cleanupGuide ? "认证失败，全额退还本次 KYC 服务费。证件请在平台官方认证页面提交。" : "办理全程不需要向客服提供账号密码 · 几分钟交付"}</p>

                {/* Glowing QR container */}
                <div className="mx-auto mb-5 flex h-48 w-48 items-center justify-center rounded-2xl border-2 border-wechat bg-white p-2.5 shadow-glow-wechat">
                  <img src={QR_SRC} alt="Gutast AI 企业微信二维码" className="h-full w-full rounded-xl object-contain" />
                </div>

                <div className="flex items-center justify-center gap-1.5 font-mono text-[11px] text-emerald-500">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  <span>{cleanupGuide ? "Gutast AI · 企业微信" : "专席顾问已在线（平均响应 < 30 秒）"}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </ModalContext.Provider>
  );
}
