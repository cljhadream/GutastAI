import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import SideRailAds, { InlineAds } from '../../shared/SideRailAds';
import { SUPPORTED_REGIONS } from './supportedRegions';
import {
  API_HOST,
  CF_HOST,
  CLAUDE_HOST,
  COUNTRY_LANGUAGES,
  clearHistory,
  collectWebRtcIps,
  compositeFingerprint,
  fetchClaudeStatus,
  fetchDomesticIp,
  fetchIpv6Exit,
  fetchTrace,
  isAutomation,
  isSoftwareRenderer,
  loadFingerprintBaseline,
  loadHistory,
  lookupIp,
  maskIp,
  osRendererMismatch,
  readAudioFingerprint,
  readEnvironment,
  recordHistory,
  regionName,
  saveFingerprintBaseline,
  timeTrace,
  type ClaudeStatus,
  type DomesticIp,
  type EnvironmentInfo,
  type HistoryEntry,
  type IpInfo,
  type Trace,
} from './detect';

// ---------------------------------------------------------------------------
// Standalone shell (viral distribution)
//
// This page is designed to be shared as a standalone tool, so it deliberately
// skips the marketing AppShell (nav links, WeChat CTA, floating bars). It
// keeps only: theme switching, the prerender "render-event" signal and a
// minimal footer linking back to the main site.
// ---------------------------------------------------------------------------

// Scoped styles: particle grid, flowing gradient text. Keyframes are prefixed
// with `xa-` to avoid collisions with global CSS. Subset of AppShell's CSS.
const SHELL_CSS = `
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
  @media (prefers-reduced-motion: reduce) {
    .xa-gradient-text { animation: none; }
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

type Theme = 'dark' | 'light';

function StandaloneShell({ children }: { children: ReactNode }) {
  // Initial theme: saved manual choice wins, otherwise follow the OS preference.
  // Shares the AppShell "xa-theme" key so the choice carries across pages.
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === 'undefined') return 'dark';
    const saved = window.localStorage.getItem('xa-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  });

  // Signal the build-time prerenderer that React has committed the full DOM,
  // so the crawler-visible HTML snapshot is captured after render (SEO R1).
  useEffect(() => {
    document.dispatchEvent(new Event('render-event'));
  }, []);

  // Tag <html> while the page is mounted so the native scrollbar blends with
  // the page theme.
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add('xa-page');
    if (theme === 'dark') html.classList.add('xa-dark');
    return () => {
      html.classList.remove('xa-page');
      html.classList.remove('xa-dark');
    };
  }, [theme]);

  // Persist the theme choice for repeat visits.
  useEffect(() => {
    window.localStorage.setItem('xa-theme', theme);
  }, [theme]);

  // The outer div only carries the `dark` class: Tailwind's class-based dark
  // mode compiles to descendant selectors, so the theme carrier must be an
  // ancestor of the styled root, never the same element.
  return (
    <div className={theme === 'dark' ? 'dark' : ''}>
      <div className="xa-root xa-grid isolate relative min-h-screen overflow-x-hidden bg-hyper-lightBg text-slate-900 transition-colors duration-300 selection:bg-hyper-orange selection:text-white dark:bg-hyper-darkBg dark:text-slate-100">
        <style>{SHELL_CSS}</style>

        {/* Hero radial aura behind the first screen */}
        <div className="pointer-events-none absolute top-0 left-1/2 -z-10 h-[350px] w-[700px] -translate-x-1/2 bg-gradient-to-b from-hyper-orange/20 via-hyper-indigo/15 to-transparent blur-[120px]" />

        {/* Minimal header: brand only — no nav links, no conversion buttons */}
        <header className="sticky top-0 z-40 border-b border-hyper-lightBorder bg-hyper-lightBg/80 backdrop-blur-xl transition-colors dark:border-hyper-darkBorder dark:bg-hyper-darkBg/80">
          <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-6">
            <a href="https://www.gutast.com" className="group flex items-center gap-3" aria-label="Gutast AI 官网">
              <span className="relative flex items-center justify-center">
                <span className="absolute h-9 w-9 animate-ping rounded-full bg-hyper-orange opacity-20" />
                <img
                  src="/UI/logo/72_72.webp"
                  alt="Gutast AI Logo"
                  className="relative h-8 w-8 rounded-lg object-contain transition group-hover:scale-105"
                />
              </span>
              <span className="flex flex-col leading-tight">
                <span className="bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text whitespace-nowrap text-lg font-black tracking-tight text-transparent dark:from-white dark:to-slate-300">
                  Gutast AI
                </span>
                <span className="hidden text-[10px] font-bold tracking-[0.3em] text-slate-400 uppercase sm:block dark:text-slate-500">
                  Good Taste, Top AI
                </span>
              </span>
            </a>

            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="rounded-xl border border-hyper-lightBorder p-2.5 text-slate-600 shadow-sm transition hover:border-hyper-orange/50 active:scale-95 dark:border-hyper-darkBorder dark:text-slate-300"
              title="切换深浅模式"
              aria-label="切换深浅模式"
            >
              {theme === 'dark' ? '🌙' : '☀️'}
            </button>
          </div>
        </header>

        <main>{children}</main>

        {/* Minimal footer: single link back to the main site */}
        <footer className="border-t border-hyper-lightBorder py-8 text-xs text-slate-400 dark:border-hyper-darkBorder">
          <div className="flex flex-wrap items-center justify-center gap-2 px-6">
            <span>© 2026 Gutast AI</span>
            <span aria-hidden="true">·</span>
            <a
              href="https://www.gutast.com"
              className="font-semibold transition hover:text-hyper-orange"
            >
              访问官网
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared UI helpers
// ---------------------------------------------------------------------------

// Card pattern shared with FaqPage (light/dark tokens).
const CARD_CLS =
  'rounded-2xl border border-hyper-lightBorder bg-hyper-lightCard p-6 shadow-sm dark:border-hyper-darkBorder dark:bg-hyper-darkCard';

type Tone = 'good' | 'warn' | 'bad' | 'muted';

// Every status is conveyed by text as well as colour (NFR-4).
const TONE_CLS: Record<Tone, string> = {
  good: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  warn: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  bad: 'bg-red-500/10 text-red-600 dark:text-red-400',
  muted: 'bg-slate-500/10 text-slate-500 dark:text-slate-400',
};

function Badge({
  tone,
  children,
  className,
}: {
  tone: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${TONE_CLS[tone]} ${className ?? ''}`}
    >
      {children}
    </span>
  );
}

function Pending() {
  return <span className="font-sans text-slate-400">检测中…</span>;
}

function Failed() {
  return <span className="font-sans text-slate-400">获取失败</span>;
}

/**
 * Accessible ⓘ tooltip: hover / focus / tap reveals the hint in a floating
 * panel anchored above the icon. Keeps rows copy-free (high info density)
 * while the "how to fix" advice stays one click away.
 */
function InfoTip({ tip }: { tip: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={tip}
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-slate-400/70 text-[10px] font-black leading-none text-slate-400 transition hover:border-hyper-orange hover:text-hyper-orange dark:border-slate-500/70 dark:text-slate-500 dark:hover:text-hyper-orange"
      >
        ⓘ
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full right-0 z-30 mb-1.5 w-56 rounded-lg bg-slate-900 px-3 py-2 text-left text-xs font-normal leading-relaxed text-white shadow-xl dark:bg-slate-700"
        >
          {tip}
        </span>
      )}
    </span>
  );
}

/** Label / value row used inside the result cards. Optional ⓘ carries the advice. */
function Row({
  label,
  tip,
  children,
}: {
  label: string;
  tip?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-hyper-lightBorder/60 py-2.5 text-sm last:border-b-0 dark:border-hyper-darkBorder/60">
      <span className="flex shrink-0 items-center gap-1.5 text-slate-500 dark:text-slate-400">
        {label}
        {tip && <InfoTip tip={tip} />}
      </span>
      <span className="text-right font-mono font-semibold text-slate-900 dark:text-slate-100">
        {children}
      </span>
    </div>
  );
}

/** Dashboard card with the compact competitor-style uppercase header. */
function DashCard({
  title,
  accent,
  children,
}: {
  title: string;
  accent?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col rounded-2xl border border-hyper-lightBorder bg-hyper-lightCard p-5 shadow-sm dark:border-hyper-darkBorder dark:bg-hyper-darkCard">
      <h2 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        {accent && <span className={`h-3 w-1 rounded-full ${accent}`} aria-hidden="true" />}
        {title}
      </h2>
      {children}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Static copy
// ---------------------------------------------------------------------------

// FAQ copy mirrors the FAQPage JSON-LD in claude-ip/index.html
// VERBATIM (Google requires marked-up Q&A to be visible) — edit both together.
const FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: '检测的是哪个 IP？',
    a: '浏览器访问 claude.ai 时实际使用的出口 IP。走代理时是代理节点的 IP，直连时是本机宽带的公网 IP。',
  },
  {
    q: '为什么会显示三个不同的 IP？',
    a: '代理软件通常按规则分流：国内网站直连、Claude 走代理。三个 IP 分别对应国内直连、Cloudflare 默认线路和 Claude 线路。',
  },
  {
    q: '风险评分准吗？',
    a: '评分根据第三方 IP 情报（机房、VPN、代理、Tor、滥用记录）估算，仅供参考；Claude 的实际风控规则不公开。',
  },
  {
    q: 'IP 会影响 Claude 封号吗？',
    a: 'IP 是风控参考的因素之一：出口不在支持地区、被标记为 VPN / 代理 / 滥用，或与浏览器时区、语言明显不一致，都会增加风险。账号的注册方式、付款方式和使用行为同样重要，本页只检测网络环境，结果仅供参考。',
  },
  {
    q: '什么是原生 IP？',
    a: '出口 IP 的注册国家或地区与机房实际所在地一致，即为原生 IP；跨地区广播使用的属于广播 IP，部分平台对广播 IP 风控更严。本页按该 IP 在区域互联网注册机构（RIR）登记的国家与定位国家是否一致来判定。',
  },
  {
    q: '住宅 IP 和机房 IP 有什么区别？',
    a: '住宅 IP（家庭宽带 IP）由运营商分配给家庭用户；机房 IP 属于云服务器和 IDC，常被代理、爬虫和自动化程序使用，各平台对它的风控通常更严，本页把机房 IP 记为风险项。',
  },
  {
    q: '风控值多少算安全？',
    a: '业界通行参考：15% 以内为极度纯净，25% 以内为纯净，40% 以内为中性，50% 以上风险较高，70% 以上多数平台会直接拦截。评分仅供参考，以 Claude 实际风控为准。',
  },
  {
    q: '检测会记录我的 IP 吗？',
    a: '只有 Claude 出口 IP 会发送到本站接口查询 IP 情报，查询结果缓存 24 小时、不做其他保存；国内 IP 不会发送到本站，历史记录只保存在你的浏览器里。',
  },
  {
    q: 'Claude Code 也走这个出口吗？',
    a: '不一定。本页测的是浏览器的线路；Claude Code 命令行默认不读系统代理，需要设置 HTTPS_PROXY 或使用 TUN 模式才会走同一出口。',
  },
  {
    q: '一个 IP 背后有多少人共用，能查出来吗？',
    a: '本站不提供共享人数统计——那需要运营商级流量数据，外部工具给出的也只是估算。可以用两个间接信号判断：第三方情报里的滥用记录，以及出口是否属于机房段。要长期稳定使用，静态独享住宅 IP 比共享池可控得多。',
  },
  {
    q: '和 ping0.cc、IPPure 这类工具有什么区别？',
    a: 'ping0.cc 强在 IP 库规模与历史数据（ASN、BGP、注册地、共享人数估算），适合查 IP 归属；IPPure 提供单一的纯净度系数，本页已嵌入其官方卡片作参考。本页的差异是围绕 Claude 场景做浏览器侧检测：三条线路的出口对照、时区与语言一致性、WebRTC 泄露。三者不冲突，可以组合使用。',
  },
  {
    q: '什么是 IPv6 泄露？',
    a: '代理软件通常只接管 IPv4 流量。如果你的网络有独立的 IPv6 出口，浏览器可能用本地 IPv6 直接访问部分网站，绕过代理并暴露真实地址。本页会探测独立 IPv6 出口并与 Claude 出口对比：无 IPv6 路由或两者一致即安全，不一致建议开启代理的 TUN 模式或关闭系统 IPv6。',
  },
  {
    q: '指纹稳定是什么意思？',
    a: 'Canvas / WebGL 指纹由你的显卡和浏览器生成，同一设备重复检测应当完全一致。若与上次检测不同，可能是浏览器升级、换了设备，或开启了指纹随机化功能——后者会向网站暴露「你在刻意隐藏指纹」，反而更显眼。本页的基线只保存在你的浏览器里，不会上传。',
  },
  {
    q: '怎么查账号要不要 KYC？',
    a: '最快方式：登录 claude.ai 在「设置 → 个人资料」里复制组织 ID，粘贴到本页「KYC 状态自查」卡片，点按钮直接打开 kyc_status 接口，把返回 JSON 复制回来即可本地解析：not_required 表示无需实名，created 表示已创建身份验证任务，verified 表示实名已通过。解析在你的浏览器完成，不会发送任何数据。',
  },
];

// "检测原理" section: one short paragraph per check, prerendered for crawlers.
const PRINCIPLES: { title: string; body: string }[] = [
  {
    title: '检测结论怎么判定',
    body: '出口地区、IP 类型、风险标记、原生 IP、分流一致、IPv6 出口、WebRTC、节点漂移、时区、语言、指纹稳定、系统一致、软件渲染、自动化痕迹 14 项核心检测全部通过，才会显示「全部通过：未发现已知风险」；机房 IP 按风险处理，任一项未完成都会显示检测不完整。延迟、ASN、Canvas 随机化、音频指纹等信息只作参考，不计入结论。',
  },
  {
    title: '出口 IP 是怎么测的',
    body: '浏览器向 claude.ai、api.anthropic.com 和 1.1.1.1 的 /cdn-cgi/trace 发起请求，Cloudflare 在响应中返回它看到的来源 IP 和国家。代理软件按域名分流，所以三个请求可能走三条不同的线路；my.ip.cn 是国内站点、通常直连，用它看到真实的国内出口。',
  },
  {
    title: '风险评分是怎么算的',
    body: '只有 Claude 出口 IP 会被发送到本站 /api/ip 接口，由接口查询第三方 IP 情报（ipapi.is）的机房、VPN、代理、Tor、滥用与爬虫标记并扣分，同时查询 AbuseIPDB 近 90 天的公众举报记录（举报置信度越高，扣分越多），并通过 RIPEstat 查询该 IP 的 RIR 注册国家用于原生 IP 判定；查询结果在边缘缓存 24 小时，本站不做其他保存。',
  },
  {
    title: '连接延迟是怎么测的',
    body: '对 claude.ai 和 api.anthropic.com 各发两次 /cdn-cgi/trace，第一次预热连接，第二次计时，测得的大约是到 Cloudflare 边缘节点的一个往返延迟，不代表模型响应速度。',
  },
  {
    title: 'WebRTC 泄露是怎么测的',
    body: '向 Google 与 Cloudflare 的 STUN 服务器发起 ICE 探测，收集最多 5 秒内的公网候选地址。若出现与 Claude 出口不同的公网地址（尤其是真实国内 IP），说明 UDP 流量绕过了代理。',
  },
  {
    title: 'IPv6 与节点漂移是怎么测的',
    body: 'IPv6：向仅支持 IPv6 的回显服务（ipify、ident.me）发起请求——连不上说明本机没有 IPv6 出口、无从泄露；拿到了地址则与 Claude 出口对比，不一致说明存在独立 IPv6 线路，部分流量可能绕过代理。节点漂移：把本次出口与浏览器本地保存的检测历史（最多 6 条、同一 IP 24 小时内去重）对比——跨地区跳换会提示，近几次检测出现 3 个以上不同出口 IP 也会扣分（IP 频繁轮换是风控信号之一）。历史只保存在你的浏览器本地，点击 Claude 出口卡片下方的「查看检测历史」可查看完整记录。',
  },
  {
    title: '指纹与环境一致性是怎么测的',
    body: 'Canvas / WebGL 指纹由显卡与浏览器渲染同一张图、同一段音频的微小差异生成，同一设备重复检测应当一致：把本次指纹与浏览器本地保存的上次基线对比，可发现指纹随机化插件或环境突变；连续画两次 Canvas 哈希不同说明开启了随机化。再用 UA 里的系统与 WebGL 渲染器交叉验证（如 Windows 却渲染出 Apple GPU 即为伪装痕迹），并检查 SwiftShader 软件渲染、chrome 全局对象缺失、插件数为 0 等自动化特征。以上全部在你的浏览器本地完成，不会发送到任何服务器。',
  },
  {
    title: '环境信息会外发吗',
    body: '时区、语言、操作系统、浏览器、Cookie 状态与 Canvas / WebGL / 音频指纹都只在你的浏览器本地读取，用于核对环境指纹与出口是否一致，不会发送到任何服务器。',
  },
  {
    title: 'KYC 状态是怎么查的',
    body: 'kyc 接口需要 claude.ai 登录态，第三方页面受跨域与 Cookie 限制无法代查，因此采用手动方式：推荐登录 claude.ai 后在「设置 → 个人资料」里复制组织 ID，在本页点按钮直接打开 kyc_status 接口；也可以在设置页用开发者工具筛选 kyc 复制返回。粘贴到本页后解析全部在浏览器本地完成、不上传任何数据。status 为 not_required 表示无需实名，created 表示平台已创建身份验证任务，verified 表示实名已通过。',
  },
];

// "IP 类型 × 适用场景" matrix (static, prerendered). Editorial reference
// content only — every row is industry-level knowledge, no per-visitor data.
const IP_TYPE_ROWS: { type: string; feature: string; impact: string; scene: string }[] = [
  {
    type: '原生住宅 IP（静态独享）',
    feature: '运营商直接分配给家庭宽带用户，注册国家与实际所在地一致，地址长期固定、只归你使用',
    impact: '可信度最高，各项风控信号与真实家庭用户一致',
    scene: 'Claude / ChatGPT 等 AI 应用、TikTok 与跨境电商店铺后台、支付类账号',
  },
  {
    type: '住宅 IP（共享池 / 动态）',
    feature: '同样来自家庭宽带，但同一 IP 背后有多个用户轮换使用',
    impact: '本身可信，但同池其他用户的滥用记录会连累整段信誉',
    scene: '流媒体解锁、社媒浏览、多账号矩阵起步阶段',
  },
  {
    type: '双 ISP / 家宽机房混合',
    feature: '机房托管但登记在 ISP 网段，属性介于住宅与机房之间',
    impact: '部分平台按机房处理，风险中等，取决于 IP 段的历史记录',
    scene: '预算有限的长期代理、对稳定性要求高于纯净度的场景',
  },
  {
    type: '机房 IP / IDC',
    feature: '云服务器、VPS、CDN 等数据中心网段，常被代理与自动化程序使用',
    impact: '多数平台重点风控，登录或注册时更容易触发验证与限制',
    scene: '爬虫、跨境电商比价、API 中转（不适合注册与支付）',
  },
  {
    type: '移动 IP（4G / 5G）',
    feature: '运营商蜂窝网络出口，IP 池大、切换频繁',
    impact: '单次可信度尚可，但短时间内跳变过多本身就会成为异常信号',
    scene: '移动端页面测试、短时任务，不适合长期固定登录',
  },
  {
    type: 'VPN / 公开代理 / Tor',
    feature: '公开售卖或免费的代理出口，滥用率与扫描记录集中',
    impact: '命中即高风险，多数平台直接拦截或强制人机验证',
    scene: '临时查资料；注册、支付、长期使用都不建议',
  },
];

// Capability comparison against the two tools visitors most often ask about.
// Only public, verifiable claims — "未在公开页面提供" means just that.
const TOOL_COMPARISON: {
  capability: string;
  ours: string;
  ping0: string;
  ippure: string;
}[] = [
  {
    capability: '风控值 / 纯净度评分',
    ours: '风险评分 0–100（第三方情报推算）',
    ping0: '风控值百分比 + 纯净度标签',
    ippure: 'IPPure 系数（官方卡片）',
  },
  {
    capability: '原生 IP / 广播 IP 判定',
    ours: '有（RIR 注册地与定位比对）',
    ping0: '有',
    ippure: '未在公开页面展示',
  },
  {
    capability: 'IP 类型（住宅 / 机房 / 移动）',
    ours: '有，并计入检测结论',
    ping0: '有',
    ippure: '以系数结果体现',
  },
  {
    capability: '共享人数估算',
    ours: '不提供（缺运营商级数据，不猜）',
    ping0: '有（区间估算）',
    ippure: '不提供',
  },
  {
    capability: 'ASN / BGP / 注册地历史',
    ours: '仅显示当前 ASN 与所有者',
    ping0: '有（历史时间线）',
    ippure: '不提供',
  },
  {
    capability: 'WebRTC 泄露检测',
    ours: '有',
    ping0: '未在公开页面提供',
    ippure: '不提供',
  },
  {
    capability: '时区 / 语言与出口一致性',
    ours: '有',
    ping0: '未在公开页面提供',
    ippure: '不提供',
  },
  {
    capability: 'Claude 三线路出口对照',
    ours: '有（国内直连 / CF 默认 / Claude）',
    ping0: '不提供',
    ippure: '不提供',
  },
  {
    capability: '使用门槛',
    ours: '免费、无需登录，仅 Claude 出口 IP 发到本站接口',
    ping0: '免费、无需登录',
    ippure: '免费、第三方官方卡片',
  },
];

const STATUS_LABELS: Record<ClaudeStatus, string> = {
  none: '全部正常',
  minor: '轻微故障',
  major: '重大故障',
  critical: '严重故障',
  maintenance: '维护中',
};

// ipapi.is company.abuser_score level → Chinese labels.
const ABUSER_LEVEL_LABELS: Record<string, string> = {
  'Very Low': '极低',
  Low: '低',
  Elevated: '偏高',
  High: '高',
  'Very High': '极高',
};

// ipapi.is location.accuracy → human-readable Chinese labels.
const ACCURACY_LABELS: Record<string, string> = {
  VERY_HIGH: '极高',
  HIGH: '高',
  MEDIUM: '中',
  LOW: '低',
};

// R12 flags (datacenter is conveyed through the IP type row instead).
const FLAGS: { key: keyof NonNullable<IpInfo['risk']>; label: string }[] = [
  { key: 'vpn', label: 'VPN' },
  { key: 'proxy', label: '代理' },
  { key: 'tor', label: 'Tor' },
  { key: 'abuser', label: '滥用记录' },
  { key: 'crawler', label: '爬虫' },
];

// ---------------------------------------------------------------------------
// Pure helpers for the derived verdicts (all run in the browser only)
// ---------------------------------------------------------------------------

// ok-phase data may still be null (e.g. collectWebRtcIps → null when
// RTCPeerConnection is unavailable); read sites null-check explicitly.
type CheckState<T> =
  | { phase: 'pending' | 'failed'; data: null }
  | { phase: 'ok'; data: T | null };

/** Current UTC offset of an IANA time zone in minutes (standard tz-offset trick). */
function tzOffsetMinutes(timeZone: string): number | null {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(now);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const asUtc = Date.UTC(
      get('year'),
      get('month') - 1,
      get('day'),
      get('hour'),
      get('minute'),
      get('second'),
    );
    return Math.round((asUtc - now.getTime()) / 60000);
  } catch {
    return null;
  }
}

function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

// ipapi.is abuser_score comes as "0.0195 (Elevated)" — a ratio plus a level tag
// (which may contain a space, e.g. "Very Low"). Convert the ratio to a percentage.
function abuserScoreView(raw: string): { pct: number; level: string | null } | null {
  const m = /^([\d.]+)(?:\s*\(([^)]+)\))?$/.exec(raw.trim());
  if (!m) return null;
  const ratio = Number(m[1]);
  if (!Number.isFinite(ratio)) return null;
  return { pct: Math.round(ratio * 1000) / 10, level: m[2] ?? null };
}

// Current wall-clock time in an IANA time zone, computed in the browser so it
// never goes stale behind the API cache (e.g. "2026/10/21 17:53:14").
function timeInZone(timeZone: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date());
}

// 原生 IP: the IP block's RIR registration country matches where the IP is
// located; otherwise it is a broadcast IP (registered in one country,
// announced in another). The ASN's country is not used: leased blocks and
// multinational operators would be misjudged. Null when either side is unknown.
function nativeVerdict(
  registeredCountry: string | null,
  geoCountry: string | null,
): { text: string; tone: Tone } | null {
  if (!registeredCountry || !geoCountry) return null;
  if (registeredCountry === geoCountry.toUpperCase()) return { text: '原生 IP', tone: 'good' };
  return { text: `广播 IP（注册地：${regionName(registeredCountry) ?? registeredCountry}）`, tone: 'warn' };
}

/** Human-readable direction, e.g. "Claude 慢 15 小时" when the exit lags local time. */
function tzDiffLabel(localOffset: number, exitOffset: number): string {
  const hours = Math.round((exitOffset - localOffset) / 60);
  if (hours === 0) return '与本地时区相同';
  return hours < 0 ? `Claude 慢 ${Math.abs(hours)} 小时` : `Claude 快 ${hours} 小时`;
}

// R18: compare the browser's current UTC offset with the Claude exit time zone.
function timezoneVerdict(
  env: EnvironmentInfo,
  exitTimezone: string | null,
  exitCc: string | null,
): { text: string; tone: Tone } | null {
  if (!exitTimezone) return null;
  const exitOffset = tzOffsetMinutes(exitTimezone);
  if (exitOffset === null) return null;
  const diff = Math.abs(env.offsetMinutes - exitOffset);
  if (diff <= 60) return { text: '与出口一致', tone: 'good' };
  const isCnBrowser = env.timeZone === 'Asia/Shanghai' || env.timeZone === 'Asia/Urumqi';
  const hours = Math.round(diff / 60);
  if (isCnBrowser && exitCc !== 'CN') {
    return { text: `浏览器为北京时间，与出口地区不一致（相差约 ${hours} 小时）`, tone: 'bad' };
  }
  return { text: `与出口不一致（相差约 ${hours} 小时）`, tone: 'bad' };
}

// R19: compare the primary language subtag with the exit country's languages.
function languageVerdict(
  languages: readonly string[],
  exitCc: string | null,
): { text: string; tone: Tone } | null {
  const common = exitCc ? COUNTRY_LANGUAGES[exitCc] : undefined;
  if (!common) return null;
  const primary = languages[0]?.split('-')[0]?.toLowerCase() ?? '';
  if (!primary) return null;
  return common.includes(primary)
    ? { text: '与出口匹配', tone: 'good' }
    : { text: '与出口常用语言不一致', tone: 'warn' };
}

// R17: interpret the collected WebRTC candidate addresses.
function webrtcVerdict(
  ips: string[] | null,
  claudeIp: string | null,
  domesticIp: string | null,
): { text: string; tone: Tone } | null {
  // Disabled WebRTC cannot leak, so it passes.
  if (ips === null) return { text: 'WebRTC 已禁用（不会泄露）', tone: 'good' };
  // Without the Claude exit IP only an exposed domestic IP is a certain leak.
  if (claudeIp === null) {
    return domesticIp !== null && ips.includes(domesticIp)
      ? { text: '检测到泄露：UDP 直连暴露了真实国内 IP', tone: 'bad' }
      : { text: '无法判定：未获取到 Claude 出口 IP', tone: 'muted' };
  }
  const leaked = ips.filter((ip) => ip !== claudeIp);
  if (leaked.length === 0) return { text: '未检测到泄露', tone: 'good' };
  const exposesDomestic = domesticIp !== null && leaked.includes(domesticIp);
  return {
    text: exposesDomestic
      ? '检测到泄露：UDP 直连暴露了真实国内 IP'
      : '检测到泄露：存在与出口不同的公网地址',
    tone: 'bad',
  };
}

// P0: interpret the IPv6-only echo result. null = no IPv6 route, which cannot
// leak; a v6 exit identical to the Claude exit is proxied; anything else is an
// independent v6 route that may bypass the proxy.
function ipv6Verdict(v6: string | null, claudeIp: string | null): Verdict | null {
  if (!claudeIp) return null;
  if (v6 === null) return { text: '无 IPv6 出口，不存在 IPv6 泄露', tone: 'good' };
  if (v6 === claudeIp) return { text: 'IPv6 出口与 Claude 出口一致', tone: 'good' };
  return { text: '存在独立 IPv6 出口，IPv6 流量可能绕过代理', tone: 'warn' };
}

// P0: cross-session fingerprint stability against the localStorage baseline.
type FingerprintOutcome = 'match' | 'changed' | 'first';
function fingerprintVerdict(outcome: FingerprintOutcome): Verdict {
  switch (outcome) {
    case 'match':
      return { text: '与上次检测指纹一致', tone: 'good' };
    case 'changed':
      return { text: '与上次检测指纹不同（环境变化或被随机化）', tone: 'warn' };
    case 'first':
      return { text: '首次检测，已记录指纹基线', tone: 'good' };
  }
}

// P0: node drift against the stored history. Two signals, strongest first:
// 1) IP churn — many distinct exit IPs across recent checks (same-IP entries
//    within 24 h are deduped by recordHistory, so each entry is a real
//    checkpoint). >= 4 distinct IPs fails, 3 warns; that covers the
//    "exit IP keeps rotating" case even when every region is supported.
// 2) Region drift — the exit moved to a different country since the last
//    check. Same IP = no drift; a changed IP within the same region is fine.
function driftVerdict(
  prev: HistoryEntry | null,
  history: HistoryEntry[],
  ip: string | null,
  loc: string | null,
): Verdict | null {
  if (!ip || !loc) return null;
  if (!prev) return { text: '首次检测，暂无历史对比', tone: 'good' };

  const distinctIps = new Set([ip, ...history.map((h) => h.ip)]);
  if (distinctIps.size >= 4) {
    return {
      text: `近期出口 IP 频繁变化：近 ${history.length + 1} 次检测出现 ${distinctIps.size} 个不同 IP`,
      tone: 'bad',
    };
  }
  if (distinctIps.size >= 3) {
    return { text: `近期出口 IP 变化较多：已出现 ${distinctIps.size} 个不同 IP`, tone: 'warn' };
  }

  if (prev.ip === ip) return { text: '节点与上次检测一致', tone: 'good' };
  if (!prev.cc) return { text: '节点 IP 已变化，且上次未记录地区', tone: 'warn' };
  if (prev.cc === loc) {
    return { text: `节点已变更，但地区与上次一致（${regionName(loc) ?? loc}）`, tone: 'good' };
  }
  return {
    text: `节点地区漂移：上次 ${regionName(prev.cc) ?? prev.cc} → 本次 ${regionName(loc) ?? loc}`,
    tone: 'warn',
  };
}

// P0: UA-reported OS vs GPU renderer cross-check (spoofed UA detection).
function consistencyVerdict(env: EnvironmentInfo): Verdict | null {
  if (!env.webglRenderer) return null;
  const mismatch = osRendererMismatch(env.os, env.webglRenderer);
  return mismatch
    ? { text: mismatch, tone: 'bad' }
    : { text: '系统与渲染器匹配', tone: 'good' };
}

// P0: software rendering (SwiftShader / llvmpipe) — VM / headless signal.
function softwareVerdict(env: EnvironmentInfo): Verdict | null {
  const software = isSoftwareRenderer(env.webglRenderer);
  if (software === null) return null;
  return software
    ? { text: '软件渲染（无 GPU 硬件加速）', tone: 'warn' }
    : { text: '硬件渲染（GPU 正常）', tone: 'good' };
}

// P0: residual automation signals (navigator.webdriver is excluded — the page
// already skips everything when it is true, so reaching here implies false).
function automationVerdict(env: EnvironmentInfo): Verdict {
  const reasons: string[] = [];
  if (env.chromeGlobalPresent === false) {
    reasons.push('Chromium 浏览器缺少 chrome 全局对象（无头浏览器特征）');
  }
  if (env.pluginsCount === 0) {
    reasons.push('桌面浏览器未枚举到任何插件（自动化环境特征）');
  }
  return reasons.length === 0
    ? { text: '未检测到自动化痕迹', tone: 'good' }
    : { text: `疑似自动化环境：${reasons.join('；')}`, tone: 'warn' };
}

// ---------------------------------------------------------------------------
// Core checks behind the summary verdict ("全部通过：未发现已知风险")
// ---------------------------------------------------------------------------

type Verdict = { text: string; tone: Tone };

type CheckStatus = 'pass' | 'warn' | 'fail' | 'unknown' | 'pending';

interface CoreCheck {
  label: string;
  status: CheckStatus;
  result: string;
  fix: string | null; // how to turn the check green; set for warn / fail only
}

const TONE_STATUS: Record<Tone, CheckStatus> = {
  good: 'pass',
  warn: 'warn',
  bad: 'fail',
  muted: 'unknown',
};

/** One core check from its verdict; a null verdict means it could not be determined. */
function coreCheck(label: string, pending: boolean, verdict: Verdict | null, fix: string): CoreCheck {
  if (pending) return { label, status: 'pending', result: '检测中…', fix: null };
  if (!verdict) return { label, status: 'unknown', result: '无法检测', fix: null };
  const status = TONE_STATUS[verdict.tone];
  return { label, status, result: verdict.text, fix: status === 'warn' || status === 'fail' ? fix : null };
}

// R11: supported-region verdict from the claude.ai trace `loc`.
function regionVerdict(loc: string | null): Verdict | null {
  if (!loc) return null;
  const name = regionName(loc) ?? loc;
  return SUPPORTED_REGIONS.has(loc)
    ? { text: `在 Claude 支持地区（${name}）`, tone: 'good' }
    : { text: `不在 Claude 支持地区（${name}）`, tone: 'bad' };
}

// 机房 IP is a red risk; residential and mobile networks pass.
function ipTypeVerdict(type: IpInfo['type']): Verdict | null {
  switch (type) {
    case 'residential':
      return { text: '家庭宽带', tone: 'good' };
    case 'mobile':
      return { text: '移动网络', tone: 'good' };
    case 'datacenter':
      return { text: '机房 IP', tone: 'bad' };
    case 'other':
      return { text: '其他网络（企业、教育等）', tone: 'warn' };
    default:
      return null;
  }
}

function flagsVerdict(risk: IpInfo['risk']): Verdict | null {
  if (!risk) return null;
  const hits = FLAGS.filter((flag) => risk[flag.key]).map((flag) => flag.label);
  return hits.length === 0
    ? { text: 'VPN、代理、Tor、滥用、爬虫均未命中', tone: 'good' }
    : { text: `命中：${hits.join('、')}`, tone: 'bad' };
}

// R15: claude.ai and api.anthropic.com should leave through the same exit.
function routeVerdict(claudeIp: string | null, apiIp: string | null): Verdict | null {
  if (!claudeIp || !apiIp) return null;
  return claudeIp === apiIp
    ? { text: 'claude.ai 与 api.anthropic.com 同一出口', tone: 'good' }
    : { text: 'claude.ai 与 api.anthropic.com 出口不同', tone: 'warn' };
}

/** Flag emoji from an ISO-2 code (falls back to the two-letter code on Windows fonts). */
function flagEmoji(cc: string | null | undefined): string {
  if (!cc || !/^[A-Za-z]{2}$/.test(cc)) return '';
  return String.fromCodePoint(
    ...[...cc.toUpperCase()].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65),
  );
}

/**
 * Small country flag rendered as a real image from flagcdn (free, no key).
 * Windows fonts do not draw flag emoji — they degrade to two letters — so
 * the image keeps the page consistent across platforms; if the image cannot
 * load (blocked, offline) it falls back to the emoji text.
 */
function Flag({ cc, large }: { cc: string | null | undefined; large?: boolean }) {
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const code = cc && /^[A-Za-z]{2}$/.test(cc) ? cc.toLowerCase() : null;
  if (!code) return null;
  if (failedFor === code) {
    // Graceful fallback: emoji glyph (or letters on Windows).
    return (
      <span
        aria-hidden="true"
        className={`mr-1.5 inline-block ${large ? 'align-[-2px] text-base' : ''}`}
      >
        {flagEmoji(code)}
      </span>
    );
  }
  return (
    <img
      src={`https://flagcdn.com/w40/${code}.png`}
      srcSet={`https://flagcdn.com/w80/${code}.png 2x`}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailedFor(code)}
      className={`mr-1.5 inline-block rounded-[2px] object-cover ring-1 ring-black/10 align-[-2px] dark:ring-white/15 ${
        large ? 'h-4 w-[21px]' : 'h-3 w-4'
      }`}
    />
  );
}

// The domestic echo services only return a Chinese-language location text
// (the exit IP itself is never sent to our API — privacy promise), so the
// flag is derived from that text and shown only when it clearly means China.
function domesticFlagCc(location: string | null | undefined): string | null {
  return location && location.includes('中国') ? 'CN' : null;
}

/** Environment card row: bold label left, mono value right. */
function EnvRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
      <span className="text-sm font-bold text-slate-900 dark:text-white">{label}</span>
      <span className="text-right font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
        {children}
      </span>
    </div>
  );
}

/** IP protocol version label from the address shape ('v6' addresses contain ':'). */
function ipVersion(ip: string): 'IPv4' | 'IPv6' | null {
  if (!ip) return null;
  if (ip.includes(':')) return 'IPv6';
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) ? 'IPv4' : null;
}

/** Timing cell for the connectivity card (R14). */
function TimingCell({ state }: { state: CheckState<number> }) {
  if (state.phase === 'pending') return <Pending />;
  if (state.phase === 'failed' || state.data === null) return <Badge tone="bad">无法访问</Badge>;
  const slow = state.data >= 500;
  return (
    <span className="inline-flex items-center gap-2">
      <Badge tone={slow ? 'warn' : 'good'}>{slow ? '较慢' : '正常'}</Badge>
      <span>{state.data} ms</span>
    </span>
  );
}

// Severity order: problems first once every check has finished.
const STATUS_ORDER: CheckStatus[] = ['fail', 'warn', 'unknown', 'pass', 'pending'];

const STATUS_STYLE: Record<CheckStatus, { glyph: string; label: string; icon: string; text: string; bar: string }> = {
  pass: { glyph: '✓', label: '通过', icon: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', bar: 'bg-emerald-500' },
  warn: { glyph: '!', label: '注意', icon: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400', bar: 'bg-amber-500' },
  fail: { glyph: '✕', label: '风险', icon: 'bg-red-500', text: 'text-red-600 dark:text-red-400', bar: 'bg-red-500' },
  unknown: { glyph: '?', label: '未知', icon: 'bg-slate-400', text: 'text-slate-500 dark:text-slate-400', bar: 'bg-slate-400' },
  pending: { glyph: '…', label: '检测中', icon: 'bg-slate-300 dark:bg-slate-600', text: 'text-slate-400', bar: 'bg-slate-200 dark:bg-slate-700' },
};

function StatusIcon({ status, small }: { status: CheckStatus; small?: boolean }) {
  const style = STATUS_STYLE[status];
  return (
    <span
      role="img"
      aria-label={style.label}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-black text-white ${style.icon} ${
        small ? 'h-4 w-4 text-[10px]' : 'mt-0.5 h-5 w-5 text-[11px]'
      }`}
    >
      {style.glyph}
    </span>
  );
}

// Short badge word per verdict tone — long verdict texts stay in the tooltip
// and the card's small print, keeping grid rows single-line (dense layout).
const TONE_SHORT: Record<Tone, string> = {
  good: '正常',
  warn: '注意',
  bad: '风险',
  muted: '未知',
};

/**
 * Compact status badge for the core-check grid: icon-coloured short word
 * instead of the full verdict sentence. The full result is one hover / tap
 * away via the row's InfoTip.
 */
function CheckBadge({ status }: { status: CheckStatus }) {
  const tone: Tone =
    status === 'pass' ? 'good' : status === 'warn' ? 'warn' : status === 'fail' ? 'bad' : 'muted';
  const word = status === 'pending' ? '检测中' : status === 'unknown' ? '未知' : STATUS_STYLE[status].label;
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${TONE_CLS[tone]}`}>
      {word}
    </span>
  );
}

/** Collapsed block for informational rows that never affect the verdict. */
function Details({ children }: { children: ReactNode }) {
  return (
    <details className="group/details mt-2 border-t border-hyper-lightBorder/60 pt-1 dark:border-hyper-darkBorder/60">
      <summary className="flex cursor-pointer list-none items-center justify-between py-2 text-sm font-bold text-slate-500 dark:text-slate-400 [&::-webkit-details-marker]:hidden">
        详细信息（不计入检测结论）
        <span className="font-mono text-lg text-hyper-orange transition group-open/details:rotate-45">＋</span>
      </summary>
      {children}
    </details>
  );
}

/** Full-width card over the fourteen core checks: headline verdict, colour
 *  bar, and a dense two-column grid where every row is icon + name + badge,
 *  with the full result and the fix advice tucked into the row's InfoTip. */
function CoreChecksCard({
  checks,
  checkedAt,
  onRecheck,
}: {
  checks: CoreCheck[];
  checkedAt: Date | null;
  onRecheck: () => void;
}) {
  const count = (status: CheckStatus) => checks.filter((check) => check.status === status).length;
  const pass = count('pass');
  const warn = count('warn');
  const fail = count('fail');
  const unknown = count('unknown');
  const pending = count('pending');

  // "全部通过" only when every core check passed; anything unfinished or
  // undeterminable keeps the verdict away from green.
  const headline =
    pending > 0
      ? { text: `检测中 ${checks.length - pending}/${checks.length}`, cls: 'text-slate-500 dark:text-slate-400' }
      : fail > 0
        ? { text: `${fail + warn} 项需处理，处理前不建议登录 Claude`, cls: STATUS_STYLE.fail.text }
        : warn > 0
          ? { text: `${warn} 项需注意`, cls: STATUS_STYLE.warn.text }
          : unknown > 0
            ? { text: `检测不完整：${unknown} 项未能完成`, cls: STATUS_STYLE.unknown.text }
            : { text: '全部通过：未发现已知风险', cls: STATUS_STYLE.pass.text };

  // Keep the fixed order while running so rows don't jump around.
  const rows =
    pending > 0
      ? checks
      : [...checks].sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status));

  return (
    <section className={CARD_CLS} aria-live="polite">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className={`text-lg font-black tracking-tight md:text-xl ${headline.cls}`}>{headline.text}</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {checks.length} 项核心检测：{pass} 项通过 · {warn} 项注意 · {fail} 项风险
            {unknown > 0 && ` · ${unknown} 项未完成`}
            {checkedAt && ` · ${checkedAt.toLocaleTimeString('zh-CN', { hour12: false })} 检测`}
          </p>
        </div>
        <button
          type="button"
          onClick={onRecheck}
          className="shrink-0 rounded-xl border border-hyper-lightBorder px-3.5 py-1.5 text-xs font-bold text-slate-600 transition hover:border-hyper-orange/50 hover:text-hyper-orange active:scale-95 dark:border-hyper-darkBorder dark:text-slate-300"
        >
          重新检测
        </button>
      </div>

      <div className="mt-4 flex gap-1" aria-hidden="true">
        {rows.map((check) => (
          <div key={check.label} className={`h-1.5 flex-1 rounded-full ${STATUS_STYLE[check.status].bar}`} />
        ))}
      </div>

      <ul className="mt-2 grid gap-x-10 sm:grid-cols-2">
        {rows.map((check) => (
          <li key={check.label} className="flex items-center gap-2 py-1.5 text-sm">
            <StatusIcon status={check.status} small />
            <span className="shrink-0 text-slate-500 dark:text-slate-400">{check.label}</span>
            <span className="ml-auto flex min-w-0 items-center gap-1.5">
              <CheckBadge status={check.status} />
              <InfoTip
                tip={check.fix ? `${check.result}。怎么变绿：${check.fix}` : check.result}
              />
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
        全部通过表示当前网络环境未命中已知风险项，不代表 Claude 官方判定；账号的注册、支付与使用方式同样会影响风控。
      </p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// KYC status self-check (manual paste, parsed locally — never sent anywhere)
//
// The claude.ai kyc endpoint requires the user's session, and third-party
// pages are blocked by CORS + SameSite cookies, so this check cannot be
// automated. Instead the user copies the response from DevTools and this
// card parses it fully in the browser (same privacy model as detect.ts).
// ---------------------------------------------------------------------------

interface KycParsed {
  status: string;
  checkKind: string | null;
  vendorInquiryId: string | null;
  shouldPoll: boolean | null;
  createdAt: string | null;
  completedAt: string | null;
}

type KycParseResult = { ok: true; data: KycParsed } | { ok: false; error: string };

/**
 * Parse the pasted kyc response JSON. Tolerates surrounding text by extracting
 * the outermost {...} block when a direct parse fails (DevTools copies often
 * carry prefixes). Only the status field drives the verdict; unknown values
 * are surfaced verbatim instead of guessed.
 */
function parseKycResponse(text: string): KycParseResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: '请先粘贴 kyc 请求返回的 JSON 内容。' };
  let obj: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      obj = parsed as Record<string, unknown>;
    }
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        const parsed: unknown = JSON.parse(trimmed.slice(start, end + 1));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          obj = parsed as Record<string, unknown>;
        }
      } catch {
        obj = null;
      }
    }
  }
  if (!obj) {
    return {
      ok: false,
      error: '未能识别 JSON：请在 Network 面板点中名称含 kyc 的请求，复制 Preview（预览）里的完整内容。',
    };
  }
  const status = typeof obj.status === 'string' ? obj.status.trim() : '';
  if (!status) {
    return {
      ok: false,
      error: '返回里没有 status 字段：确认复制的是名称含 kyc 的请求，而不是别的请求。',
    };
  }
  return {
    ok: true,
    data: {
      status,
      checkKind: typeof obj.check_kind === 'string' ? obj.check_kind : null,
      vendorInquiryId: typeof obj.vendor_inquiry_id === 'string' ? obj.vendor_inquiry_id : null,
      shouldPoll: typeof obj.should_poll === 'boolean' ? obj.should_poll : null,
      createdAt: typeof obj.created_at === 'string' ? obj.created_at : null,
      completedAt: typeof obj.completed_at === 'string' ? obj.completed_at : null,
    },
  };
}

// Local-only history of past KYC checks (same privacy model as detect.ts).
interface KycHistoryEntry {
  status: string;
  t: string; // ISO timestamp
}

const KYC_HISTORY_KEY = 'gutast-claude-kyc-history';
const KYC_HISTORY_MAX = 6;

function loadKycHistory(): KycHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(KYC_HISTORY_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as KycHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

function recordKycHistory(status: string): KycHistoryEntry[] {
  const next = [{ status, t: new Date().toISOString() }, ...loadKycHistory()].slice(0, KYC_HISTORY_MAX);
  try {
    window.localStorage.setItem(KYC_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Storage full / disabled: history is best-effort.
  }
  return next;
}

function clearKycHistory(): KycHistoryEntry[] {
  try {
    window.localStorage.removeItem(KYC_HISTORY_KEY);
  } catch {
    // Ignore storage errors.
  }
  return [];
}

/** ISO timestamp → local "yyyy/m/d hh:mm:ss"; falls back to the raw string. */
function formatIso(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

// Known check_kind values; anything else is shown verbatim.
const KYC_CHECK_KIND_LABELS: Record<string, string> = {
  identity_verification: '身份验证（证件 + 实时自拍）',
};

// Direct kyc_status endpoint (fast path, no DevTools needed): the
// Organization ID lives in claude.ai Settings → Profile and is a plain UUID.
const KYC_ORG_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kycStatusUrl = (orgId: string) => `https://claude.ai/api/organizations/${orgId}/kyc_status`;

// Verdict per status: the known states get full interpretations; anything
// else is shown verbatim with a neutral note (never guessed).
function kycStatusView(status: string): { label: string; tone: Tone; headline: string; note: string } {
  if (status === 'not_required') {
    return {
      label: '无需 KYC',
      tone: 'good',
      headline: '当前账号不需要 KYC 实名认证',
      note: '可以继续正常的充值流程。该状态会随账号行为与环境变化，不是永久免检，充值前建议再查一次。',
    };
  }
  if (status === 'created') {
    return {
      label: '需要 KYC',
      tone: 'bad',
      headline: 'Claude 已为该账号创建身份验证任务',
      note: '充值 / 续费前需要先完成实名认证（上传证件 + 实时自拍）。建议只走官方流程、不提交任何伪造材料；没有支持地区证件的，可以考虑现成成品号。',
    };
  }
  // Verified on 2026-11-17: after passing identity verification the same
  // endpoint returns verified with completed_at set and should_poll false.
  if (status === 'verified') {
    return {
      label: '已通过验证',
      tone: 'good',
      headline: '该账号已完成 KYC 实名认证',
      note: '身份验证任务已通过，账号可以正常充值 / 续费。verified 是长期状态，一般无需重复自查。',
    };
  }
  return {
    label: status,
    tone: 'muted',
    headline: `未收录的状态：${status}`,
    note: 'Claude 返回了本工具未收录的 status 值，含义请以 claude.ai 页面实际提示为准。',
  };
}

/**
 * The KYC self-check interactions, mounted once — inside the hero modal.
 * The DevTools fallback (a collapsed <details>) and the local history live
 * here too, so the modal is the single complete surface for the feature.
 */
function KycSelfCheckBody() {
  const [pasted, setPasted] = useState('');
  const [result, setResult] = useState<KycParseResult | null>(null);
  const [history, setHistory] = useState<KycHistoryEntry[]>([]);
  const [orgId, setOrgId] = useState('');
  const [orgIdError, setOrgIdError] = useState(false);
  const [openedTip, setOpenedTip] = useState(false);
  const pasteRef = useRef<HTMLTextAreaElement | null>(null);

  // Local-only read, deferred to an effect so the prerendered snapshot (R3)
  // never carries build-machine data. The modal remounts on every open, so a
  // plain load here is always fresh.
  useEffect(() => {
    setHistory(loadKycHistory());
  }, []);

  const handleParse = () => {
    const parsed = parseKycResponse(pasted);
    setResult(parsed);
    if (parsed.ok) setHistory(recordKycHistory(parsed.data.status));
  };

  // Method 1: assemble the endpoint locally and open claude.ai in a new tab;
  // the Organization ID never leaves the browser.
  const openKycEndpoint = () => {
    const id = orgId.trim();
    if (!KYC_ORG_ID_RE.test(id)) {
      setOrgIdError(true);
      return;
    }
    setOrgIdError(false);
    // claude.ai blocks iframe embedding (X-Frame-Options + COEP + SameSite
    // cookies), so a new tab is the only way — bring the user back with a
    // visible tip instead of letting them wander.
    window.open(kycStatusUrl(id), '_blank', 'noopener,noreferrer');
    setOpenedTip(true);
  };

  // Bring the paste box into view so the "copy then come back" loop is short.
  const focusPaste = () => {
    pasteRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    pasteRef.current?.focus({ preventScroll: true });
  };

  const data = result?.ok ? result.data : null;
  const view = data ? kycStatusView(data.status) : null;

  return (
    <>
      {/* Method 1 (recommended): open the kyc_status endpoint directly with the
          Organization ID — no DevTools needed. All local, nothing submitted. */}
      <div className="mb-4 rounded-xl border border-hyper-lightBorder/70 bg-hyper-lightBg/60 p-3.5 dark:border-hyper-darkBorder/70 dark:bg-hyper-darkBg/60">
        <p className="text-sm font-black text-slate-700 dark:text-slate-200">
          方式一（推荐）· 输入组织 ID，直接打开接口
        </p>
        <ol className="mt-1.5 space-y-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          <li>1. 登录 claude.ai，在「设置 → 个人资料」里复制你的组织 ID（不知道在哪看？展开下方图文指南）</li>
          <li>2. 粘贴到下面的输入框，点按钮即可在新标签页打开 kyc_status 接口</li>
          <li>3. 全选复制页面显示的 JSON，回到本页粘贴到输入框点「解析」</li>
        </ol>
        <div className="mt-2.5 flex flex-wrap items-stretch gap-2">
          <input
            value={orgId}
            onChange={(e) => {
              setOrgId(e.target.value);
              setOrgIdError(false);
            }}
            placeholder="粘贴组织 ID，形如 xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
            spellCheck={false}
            className="min-w-0 flex-1 basis-64 rounded-xl border border-hyper-lightBorder bg-hyper-lightBg px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-hyper-orange/60 focus:outline-none dark:border-hyper-darkBorder dark:bg-hyper-darkBg dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={openKycEndpoint}
            disabled={!orgId.trim()}
            className="rounded-xl bg-hyper-orange px-4 py-2 text-sm font-black text-white shadow transition hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            打开 kyc_status 接口 ↗
          </button>
        </div>
        {orgIdError && (
          <p className="mt-1.5 text-xs font-semibold text-red-500">
            组织 ID 格式不对：应为一串带 4 个连字符的 32 位字符（如 977019f2-23a8-4669-80f7-ca2725ea7296 这种形状），请重新复制。
          </p>
        )}
        {/* Return-flow tip: claude.ai can't be iframed, so after opening the
            endpoint in a new tab, guide the user back to the paste box. */}
        {openedTip && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-emerald-300/60 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-300">
            <span>接口已在新标签页打开：在 claude.ai 页面里 Ctrl+A 全选、Ctrl+C 复制那段 JSON，然后回这里粘贴解析。</span>
            <button
              type="button"
              onClick={focusPaste}
              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-black text-white transition hover:opacity-90 active:scale-95"
            >
              已复制，定位到粘贴框 ↓
            </button>
          </div>
        )}
        <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
          组织 ID 只是账号标识、不是密码，且仅用于在你的浏览器本地拼接 claude.ai 地址，不会发送给任何服务器。
        </p>

        {/* Collated visual guides: where to find the Organization ID, and what
            a passed (verified) response looks like. */}
        <details className="group/kycguide mt-2.5 rounded-xl border border-hyper-lightBorder/70 px-3.5 py-2.5 dark:border-hyper-darkBorder/70">
          <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300 [&::-webkit-details-marker]:hidden">
            图文指南：组织 ID 在哪看？验证通过后接口长什么样？
            <span className="font-mono text-base text-hyper-orange transition group-open/kycguide:rotate-45">＋</span>
          </summary>
          <ol className="mt-3 space-y-4">
            <li>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <span className="font-bold">找组织 ID（3 步）</span>
                ：① 登录 claude.ai，点左下角你的头像 → ② 点「设置」→ ③ 在「个人资料」里查看「组织 ID」，点击复制。
              </p>
              <img
                src="/claude_get_orgonization_id_guide.webp"
                alt="登录 Claude 后点击左下角头像，打开设置，在个人资料里复制组织 ID"
                width={1024}
                height={576}
                loading="lazy"
                className="mt-2 h-auto w-full rounded-lg border border-hyper-lightBorder dark:border-hyper-darkBorder"
              />
            </li>
            <li>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <span className="font-bold">通过验证后的返回示例</span>
                ：已过 KYC 的账号打开接口会看到 status 为 verified，把这段 JSON 复制回本页粘贴解析即可。
              </p>
              <img
                src="/blog/img/kyc_status_verified.png"
                alt="浏览器直接打开 kyc_status 接口，返回 status 为 verified，说明该账号已通过实名验证"
                width={1024}
                height={249}
                loading="lazy"
                className="mt-2 h-auto w-full rounded-lg border border-hyper-lightBorder dark:border-hyper-darkBorder"
              />
            </li>
          </ol>
        </details>
      </div>

      {/* Method 2 (fallback): the original DevTools capture flow, collapsed
          by default so the modal's primary path stays scannable. */}
      <details className="group/kyc mb-4 rounded-xl border border-hyper-lightBorder/70 px-4 py-3 dark:border-hyper-darkBorder/70">
        <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold text-slate-600 dark:text-slate-300 [&::-webkit-details-marker]:hidden">
          方式二（备选）· F12 抓包三步图文
          <span className="font-mono text-lg text-hyper-orange transition group-open/kyc:rotate-45">＋</span>
        </summary>
        <ol className="mt-3 space-y-4">
          <li>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <span className="font-bold">第 1 步</span>
              ：用 Chrome 登录你要充值的 Claude 账号（未登录看不到该请求），打开设置页{' '}
              <a
                href="https://claude.ai/settings/general"
                target="_blank"
                rel="noreferrer"
                className="text-hyper-orange hover:underline"
              >
                claude.ai/settings/general
              </a>
              。
            </p>
            <img
              src="/blog/img/how-to-check-kyc-status-check-account.webp"
              alt="登录 Claude 后打开账号设置页 claude.ai/settings/general"
              width={830}
              height={360}
              loading="lazy"
              className="mt-2 h-auto w-full max-w-md rounded-lg border border-hyper-lightBorder dark:border-hyper-darkBorder"
            />
          </li>
          <li>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <span className="font-bold">第 2 步</span>
              ：按 F12 打开开发者工具，切到 Network（网络）标签，在筛选框输入 kyc；没出现就刷新一次设置页。
            </p>
            <img
              src="/blog/img/how-to-check-kyc-status.webp"
              alt="在开发者工具 Network 标签筛选 kyc，只保留名称含 kyc 的请求"
              width={576}
              height={434}
              loading="lazy"
              className="mt-2 h-auto w-full max-w-md rounded-lg border border-hyper-lightBorder dark:border-hyper-darkBorder"
            />
          </li>
          <li>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <span className="font-bold">第 3 步</span>
              ：点中名称含 kyc 的请求，切到 Preview（预览）面板，全选复制返回内容，粘贴到下面的输入框点「解析」。
            </p>
            <img
              src="/blog/img/kyc_status_created.webp"
              alt="kyc 请求返回 status 为 created，说明该账号已被要求实名验证"
              width={1510}
              height={299}
              loading="lazy"
              className="mt-2 h-auto w-full rounded-lg border border-hyper-lightBorder dark:border-hyper-darkBorder"
            />
          </li>
        </ol>
      </details>

      {/* Paste box + actions */}
      <textarea
        ref={pasteRef}
        value={pasted}
        onChange={(e) => setPasted(e.target.value)}
        rows={5}
        spellCheck={false}
        placeholder={'把 kyc 请求的返回 JSON 粘贴到这里，例如：\n{\n  "status": "not_required"\n}'}
        className="w-full resize-y rounded-xl border border-hyper-lightBorder bg-hyper-lightBg p-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-hyper-orange/60 focus:outline-none dark:border-hyper-darkBorder dark:bg-hyper-darkBg dark:text-slate-100 dark:placeholder:text-slate-500"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleParse}
          disabled={!pasted.trim()}
          className="rounded-xl bg-hyper-orange px-5 py-2 text-sm font-black text-white shadow transition hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          解析
        </button>
        <button
          type="button"
          onClick={() => {
            setPasted('');
            setResult(null);
          }}
          disabled={!pasted && !result}
          className="rounded-xl border border-hyper-lightBorder px-3.5 py-2 text-xs font-bold text-slate-600 transition hover:border-hyper-orange/50 hover:text-hyper-orange active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 dark:border-hyper-darkBorder dark:text-slate-300"
        >
          清空
        </button>
      </div>

      {/* Result */}
      {result && !result.ok && (
        <p className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-600 dark:text-red-400">
          {result.error}
        </p>
      )}
      {data && view && (
        <div className="mt-4 rounded-xl border border-hyper-lightBorder/70 p-4 dark:border-hyper-darkBorder/70" aria-live="polite">
          <div className="mb-2 flex flex-wrap items-center gap-2.5">
            <Badge tone={view.tone}>{view.label}</Badge>
            <span
              className={`text-sm font-black ${
                view.tone === 'good'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : view.tone === 'bad'
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {view.headline}
            </span>
          </div>
          <p className="mb-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{view.note}</p>
          <div>
            <Row label="status">
              <span className="font-mono">{data.status}</span>
            </Row>
            {data.checkKind && (
              <Row label="验证类型">
                {KYC_CHECK_KIND_LABELS[data.checkKind] ?? (
                  <span className="font-mono">{data.checkKind}</span>
                )}
              </Row>
            )}
            {data.shouldPoll !== null && (
              <Row label="需轮询进度">
                {data.shouldPoll ? '是 — 完成验证后官方会更新该接口' : '否'}
              </Row>
            )}
            {data.createdAt && <Row label="任务创建时间">{formatIso(data.createdAt)}</Row>}
            {data.completedAt && <Row label="任务完成时间">{formatIso(data.completedAt)}</Row>}
            {data.vendorInquiryId && (
              <Row label="验证单号">
                <span className="font-mono text-xs break-all">{data.vendorInquiryId}</span>
              </Row>
            )}
          </div>
          {/* Contextual CTA: push finished-account plans when blocked by KYC,
              push the recharge guide when clear. */}
          <div className="mt-3 flex flex-wrap items-stretch gap-2.5">
            {data.status === 'created' ? (
              <>
                <a
                  href="/claude-code"
                  className="flex flex-col justify-center rounded-xl bg-hyper-orange px-5 py-2 text-white shadow-lg transition hover:opacity-90"
                >
                  <span className="text-[11px] font-semibold opacity-85">不想提交证件？可以绕开这一环</span>
                  <span className="text-sm font-black leading-snug">成品号开箱即用 · 免本人实名</span>
                </a>
                <a
                  href="/blog/claude-kyc-verification-guide"
                  className="flex flex-col justify-center rounded-xl border-2 border-slate-300 px-4 py-2 transition hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
                >
                  <span className="text-[11px] font-semibold text-slate-400">想自己走官方流程</span>
                  <span className="text-sm font-bold leading-snug text-slate-600 dark:text-slate-300">
                    KYC 验证完整流程详解
                  </span>
                </a>
              </>
            ) : (
              <>
                <a
                  href="/blog/claude-pro-recharge-guide"
                  className="flex flex-col justify-center rounded-xl bg-hyper-orange px-5 py-2 text-white shadow-lg transition hover:opacity-90"
                >
                  <span className="text-[11px] font-semibold opacity-85">账号状态正常，下一步</span>
                  <span className="text-sm font-black leading-snug">查看充值完整攻略</span>
                </a>
                <a
                  href="/claude-code"
                  className="flex flex-col justify-center rounded-xl border-2 border-slate-300 px-4 py-2 transition hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
                >
                  <span className="text-[11px] font-semibold text-slate-400">也支持</span>
                  <span className="text-sm font-bold leading-snug text-slate-600 dark:text-slate-300">成品号套餐 · 免实名</span>
                </a>
              </>
            )}
          </div>
        </div>
      )}

      {/* Local history */}
      <div className="mt-4 border-t border-hyper-lightBorder/60 pt-3 dark:border-hyper-darkBorder/60">
        <div className="mb-1 flex items-center justify-between gap-4">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">自查记录（仅保存在你的浏览器）</span>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setHistory(clearKycHistory())}
              className="rounded-lg border border-hyper-lightBorder px-2.5 py-1 text-[11px] font-bold text-slate-500 transition hover:border-red-400/60 hover:text-red-500 dark:border-hyper-darkBorder dark:text-slate-400"
            >
              清除
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="text-xs text-slate-400 dark:text-slate-500">暂无记录。解析一次后，这里会按时间保留最近 6 条。</p>
        ) : (
          <ul className="divide-y divide-hyper-lightBorder/60 dark:divide-hyper-darkBorder/60">
            {history.map((entry) => {
              const entryView = kycStatusView(entry.status);
              return (
                <li key={entry.t} className="flex flex-wrap items-center justify-between gap-x-4 py-2 text-sm">
                  <Badge tone={entryView.tone}>{entryView.label}</Badge>
                  <span className="font-mono text-xs text-slate-400">
                    {new Date(entry.t).toLocaleString('zh-CN', { hour12: false })}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}

/**
 * In-place modal hosting the KYC self-check flow (the feature's single
 * surface, opened straight from the hero entry). An overlay instead of an
 * anchor jump means the user never leaves the viewport — no scroll past the
 * checks above, and closing returns them to the exact spot they left.
 */
function KycSelfCheckModal({ onClose }: { onClose: () => void }) {
  // Escape closes; page scroll is locked while open so the background cannot
  // drift under the overlay.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="KYC 状态自查"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm sm:p-8"
    >
      {/* my-auto centers short content; tall content still scrolls within
          the overlay instead of getting cut off. */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="my-auto w-full max-w-2xl rounded-2xl border border-hyper-lightBorder bg-hyper-lightBg p-5 shadow-2xl dark:border-hyper-darkBorder dark:bg-hyper-darkBg sm:p-6"
      >
        <div className="mb-1 flex items-start justify-between gap-4">
          <h2 className="flex items-center gap-2.5 text-lg font-black tracking-tight">
            <span className="h-4 w-1 rounded-full bg-fuchsia-500" />
            KYC 状态自查
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭 KYC 自查弹层"
            className="shrink-0 rounded-lg border border-hyper-lightBorder px-2.5 py-1 text-sm font-bold text-slate-500 transition hover:border-red-400/60 hover:text-red-500 dark:border-hyper-darkBorder dark:text-slate-400"
          >
            关闭 ✕
          </button>
        </div>
        <p className="mb-4 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
          充值 / 续费前确认账号是否被要求实名认证。kyc 接口需要 claude.ai 登录态，第三方页面受跨域与 Cookie
          限制无法代查，所以由你拿到返回 JSON、本地解析——推荐用「输入组织 ID 直接打开接口」方式，无需开发者工具。
          粘贴的内容与组织 ID 都不会发送到任何服务器；关闭弹层后页面位置不变，上方各项检测不受影响。
        </p>
        <KycSelfCheckBody />
      </div>
    </div>
  );
}

/**
 * Detection-history overlay (opened from the Claude exit card): the same
 * localStorage-only data the old inline section showed (R21), now behind a
 * modal so the page body stays focused on the checks themselves.
 */
function HistoryModal({
  history,
  hideIp,
  onClose,
  onClear,
}: {
  history: HistoryEntry[];
  hideIp: boolean;
  onClose: () => void;
  onClear: () => void;
}) {
  // Escape closes; page scroll is locked while open (same UX as KYC modal).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="检测历史"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm sm:p-8"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="my-auto w-full max-w-2xl rounded-2xl border border-hyper-lightBorder bg-hyper-lightBg p-5 shadow-2xl dark:border-hyper-darkBorder dark:bg-hyper-darkBg sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="flex items-center gap-2.5 text-lg font-black tracking-tight">
            <span className="h-4 w-1 rounded-full bg-slate-400" />
            检测历史
          </h2>
          <div className="flex shrink-0 items-center gap-2">
            {history.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="rounded-xl border border-hyper-lightBorder px-3.5 py-1.5 text-xs font-bold text-slate-500 transition hover:border-red-400/60 hover:text-red-500 dark:border-hyper-darkBorder dark:text-slate-400"
              >
                清除
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭检测历史弹层"
              className="rounded-lg border border-hyper-lightBorder px-2.5 py-1 text-sm font-bold text-slate-500 transition hover:border-red-400/60 hover:text-red-500 dark:border-hyper-darkBorder dark:text-slate-400"
            >
              关闭 ✕
            </button>
          </div>
        </div>
        {history.length === 0 ? (
          <p className="text-sm text-slate-400">
            暂无记录。历史只保存在你的浏览器里，不会发送到任何服务器。
          </p>
        ) : (
          <ul className="divide-y divide-hyper-lightBorder/60 dark:divide-hyper-darkBorder/60">
            {history.map((entry) => (
              <li
                key={entry.t}
                className="flex flex-wrap items-center justify-between gap-x-4 py-2.5 text-sm"
              >
                <span className="font-mono font-semibold">
                  {hideIp ? maskIp(entry.ip) : entry.ip}
                  {entry.cc ? (
                    <span className="ml-2 font-sans text-xs text-slate-400">
                      <Flag cc={entry.cc} />
                      {regionName(entry.cc) ?? entry.cc}
                    </span>
                  ) : null}
                </span>
                <span className="font-mono text-xs text-slate-400">
                  {new Date(entry.t).toLocaleString('zh-CN', { hour12: false })}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
          历史只保存在你的浏览器本地，不会发送到任何服务器。出口 IP 频繁轮换或跨地区跳换是风控信号之一，
          建议 Claude 固定使用同一节点登录。
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

/**
 * Claude IP risk check landing page ("/claude-ip"): three exit IPs,
 * risk assessment of the Claude exit, connectivity, WebRTC leak, local
 * environment, KYC self-check, history — plus static explainer + FAQ for SEO.
 */
export default function ClaudeRiskCheckPage() {
  const [hideIp, setHideIp] = useState(false);
  const [claudeTrace, setClaudeTrace] = useState<CheckState<Trace>>({ phase: 'pending', data: null });
  const [cfTrace, setCfTrace] = useState<CheckState<Trace>>({ phase: 'pending', data: null });
  const [apiTrace, setApiTrace] = useState<CheckState<Trace>>({ phase: 'pending', data: null });
  const [domestic, setDomestic] = useState<CheckState<DomesticIp>>({ phase: 'pending', data: null });
  const [ipInfo, setIpInfo] = useState<IpInfo | null>(null);
  const [ipInfoPhase, setIpInfoPhase] = useState<'pending' | 'ok'>('pending');
  const [claudeTiming, setClaudeTiming] = useState<CheckState<number>>({ phase: 'pending', data: null });
  const [apiTiming, setApiTiming] = useState<CheckState<number>>({ phase: 'pending', data: null });
  const [status, setStatus] = useState<CheckState<ClaudeStatus>>({ phase: 'pending', data: null });
  const [webrtc, setWebrtc] = useState<CheckState<string[]>>({ phase: 'pending', data: null });
  // P0: independent IPv6 exit probe (null = no IPv6 route, which cannot leak).
  const [ipv6, setIpv6] = useState<CheckState<string>>({ phase: 'pending', data: null });
  // P0: audio fingerprint — informational only, rendered in the env details.
  const [audioFp, setAudioFp] = useState<CheckState<string>>({ phase: 'pending', data: null });
  // P0: cross-session fingerprint stability ('first' | 'match' | 'changed').
  const [fpOutcome, setFpOutcome] = useState<FingerprintOutcome | null>(null);
  // History snapshot taken BEFORE this run records, for the drift / churn
  // check (driftPrev = driftHistory[0]).
  const [driftHistory, setDriftHistory] = useState<HistoryEntry[]>([]);
  // Environment and history are local-only reads; skipped under automation so
  // the prerendered snapshot never carries build-machine data (R3).
  const [env, setEnv] = useState<EnvironmentInfo | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [cardFailed, setCardFailed] = useState(false);
  // KYC self-check modal (opened from the hero entry): an in-place overlay
  // instead of an anchor jump, so the user never scrolls past the checks.
  const [kycModalOpen, setKycModalOpen] = useState(false);
  // Detection-history modal (opened from the Claude exit card): same overlay
  // pattern as the KYC modal; data is the localStorage-only history (R21).
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  // Bumped on every (re-)run; results from an older run are dropped so a
  // re-check never mixes data from two runs.
  const runRef = useRef(0);

  const runChecks = useCallback(() => {
    const run = ++runRef.current;
    const live = () => runRef.current === run;
    const pending = { phase: 'pending' as const, data: null };

    setClaudeTrace(pending);
    setCfTrace(pending);
    setApiTrace(pending);
    setDomestic(pending);
    setIpInfo(null);
    setIpInfoPhase('pending');
    setClaudeTiming(pending);
    setApiTiming(pending);
    setStatus(pending);
    setWebrtc(pending);
    setIpv6(pending);
    setAudioFp(pending);
    setFpOutcome(null);
    // Snapshot the stored history BEFORE this run records into it, so the
    // drift check compares against the previous visit (not this one).
    const prevHistory = loadHistory();
    setDriftHistory(prevHistory);
    const nextEnv = readEnvironment();
    setEnv(nextEnv);
    setHistory(prevHistory);
    setCheckedAt(new Date());
    setCardFailed(false);

    // P0: cross-session fingerprint stability. Compare the composite against
    // the localStorage baseline, then refresh it for the next visit
    // (localStorage only, never sent anywhere — same privacy model as R21).
    const fp = compositeFingerprint(nextEnv);
    const baseline = loadFingerprintBaseline();
    setFpOutcome(baseline === null ? 'first' : baseline === fp ? 'match' : 'changed');
    saveFingerprintBaseline(fp);

    // Independent checks start in parallel (NFR-1); each fails on its own (R9).
    fetchTrace(CLAUDE_HOST).then(
      (trace) => {
        if (!live()) return;
        setClaudeTrace({ phase: 'ok', data: trace });
        // History is localStorage-only, never sent anywhere (R21).
        setHistory(recordHistory(trace.ip, trace.loc));
        // The only server call: enrich the Claude exit IP (R12).
        lookupIp(trace.ip).then((info) => {
          if (!live()) return;
          setIpInfo(info);
          setIpInfoPhase('ok');
        });
      },
      () => live() && setClaudeTrace({ phase: 'failed', data: null }),
    );

    fetchTrace(CF_HOST).then(
      (trace) => live() && setCfTrace({ phase: 'ok', data: trace }),
      () => live() && setCfTrace({ phase: 'failed', data: null }),
    );

    fetchDomesticIp().then(
      (data) => live() && setDomestic({ phase: 'ok', data }),
      () => live() && setDomestic({ phase: 'failed', data: null }),
    );

    fetchTrace(API_HOST).then(
      (trace) => live() && setApiTrace({ phase: 'ok', data: trace }),
      () => live() && setApiTrace({ phase: 'failed', data: null }),
    );

    timeTrace(CLAUDE_HOST).then(
      (ms) => live() && setClaudeTiming({ phase: 'ok', data: ms }),
      () => live() && setClaudeTiming({ phase: 'failed', data: null }),
    );

    timeTrace(API_HOST).then(
      (ms) => live() && setApiTiming({ phase: 'ok', data: ms }),
      () => live() && setApiTiming({ phase: 'failed', data: null }),
    );

    // R16: the row is hidden when the status endpoint fails.
    fetchClaudeStatus().then(
      (indicator) => live() && setStatus({ phase: 'ok', data: indicator }),
      () => live() && setStatus({ phase: 'failed', data: null }),
    );

    collectWebRtcIps().then(
      (ips) => live() && setWebrtc({ phase: 'ok', data: ips }),
      () => live() && setWebrtc({ phase: 'failed', data: null }),
    );

    // P0: IPv6-only echo endpoints. The fetch helper resolves null (never
    // rejects) when there is no IPv6 route, and null cannot leak.
    fetchIpv6Exit().then(
      (v6) => live() && setIpv6({ phase: 'ok', data: v6 }),
      () => live() && setIpv6({ phase: 'ok', data: null }),
    );

    // P0: audio fingerprint (informational only). Null = unsupported / blocked.
    readAudioFingerprint().then(
      (fp) => live() && setAudioFp({ phase: 'ok', data: fp }),
      () => live() && setAudioFp({ phase: 'ok', data: null }),
    );
  }, []);

  useEffect(() => {
    // Prerender / automation: placeholders only, no detection runs (R3).
    if (isAutomation()) return;
    runChecks();
  }, [runChecks]);

  // ----------------------------- Derived state -----------------------------

  const claudeIp = claudeTrace.data?.ip ?? null;
  const claudeLoc = claudeTrace.data?.loc ?? null;
  const cfIp = cfTrace.data?.ip ?? null;
  const apiIp = apiTrace.data?.ip ?? null;
  const domesticIp = domestic.data?.ip ?? null;
  const exitTz = ipInfo?.timezone ?? null;
  const exitOffset = exitTz ? tzOffsetMinutes(exitTz) : null;
  const native = ipInfo ? nativeVerdict(ipInfo.registeredCountry, ipInfo.countryCode) : null;
  const typeVerdict = ipInfo ? ipTypeVerdict(ipInfo.type) : null;

  // R11: supported-region verdict from the trace `loc` (null = unknown).
  const regionSupported: boolean | null =
    claudeTrace.phase !== 'ok' || claudeLoc === null ? null : SUPPORTED_REGIONS.has(claudeLoc);

  // R13 + R11: API score, forced to 0 when the exit region is unsupported.
  const apiScore = ipInfo?.score ?? null;
  const score = apiScore !== null && regionSupported === false ? 0 : apiScore;
  // Trust-score tiers (higher = cleaner); only 80+ is green.
  const scoreLabel =
    score === null
      ? null
      : score >= 95
        ? '极度纯净'
        : score >= 80
          ? '纯净'
          : score >= 50
            ? '一般'
            : '高风险';

  // R10: route note across the three exits.
  let routeNote: string | null = null;
  if (claudeIp && cfIp && claudeIp !== cfIp) {
    routeNote = 'Claude 出口与 Cloudflare 默认出口不同：Claude 流量走了单独的分流线路。';
  } else if (claudeIp && cfIp && domesticIp && claudeIp === domesticIp) {
    routeNote = '三个出口相同：当前所有流量都从同一个出口出去（全局代理模式或未开代理）。';
  }

  // R15: api.anthropic.com exit consistency with the claude.ai exit.
  const apiMismatch = claudeIp !== null && apiIp !== null && apiIp !== claudeIp;

  const tzVerdict = env && claudeTrace.phase === 'ok' ? timezoneVerdict(env, exitTz, claudeLoc) : null;
  const langVerdict = env && claudeLoc ? languageVerdict(env.languages, claudeLoc) : null;
  const wbVerdict =
    webrtc.phase === 'ok' ? webrtcVerdict(webrtc.data, claudeIp, domesticIp) : null;
  // Shared between the connectivity card's row and the core-check grid.
  const routeV = routeVerdict(claudeIp, apiIp);

  // P0 verdicts for the six additional core checks.
  const ipv6Ver = claudeTrace.phase === 'ok' ? ipv6Verdict(ipv6.data, claudeIp) : null;
  const driftV =
    claudeTrace.phase === 'ok'
      ? driftVerdict(driftHistory[0] ?? null, driftHistory, claudeIp, claudeLoc)
      : null;
  const fpVer = fpOutcome ? fingerprintVerdict(fpOutcome) : null;
  const consV = env ? consistencyVerdict(env) : null;
  const softV = env ? softwareVerdict(env) : null;
  const autoV = env ? automationVerdict(env) : null;

  const risk = ipInfo?.risk ?? null;

  // The fourteen core checks behind the summary verdict (network group first,
  // then the local-environment group). Informational rows (ASN domain,
  // company, coordinates, canvas randomization, audio fingerprint, latency)
  // never count.
  const exitPending =
    claudeTrace.phase === 'pending' || (claudeTrace.phase === 'ok' && ipInfoPhase === 'pending');
  const exitLangs = claudeLoc ? COUNTRY_LANGUAGES[claudeLoc] : undefined;
  const checks: CoreCheck[] = [
    coreCheck(
      '出口地区',
      claudeTrace.phase === 'pending',
      regionVerdict(claudeLoc),
      '换用美国、日本、新加坡等支持地区的节点（香港节点不在支持范围）',
    ),
    coreCheck('IP 类型', exitPending, typeVerdict, '换用家庭宽带或原生住宅 IP 节点'),
    coreCheck('风险标记', exitPending, flagsVerdict(risk), '该 IP 已被 IP 情报库标记，建议更换节点'),
    coreCheck('原生 IP', exitPending, native, '选择注册地与出口地一致的节点'),
    coreCheck(
      '分流一致',
      claudeTrace.phase === 'pending' || apiTrace.phase === 'pending',
      routeV,
      '把 claude.ai 与 anthropic.com 放进同一条代理规则',
    ),
    coreCheck(
      'IPv6 出口',
      ipv6.phase === 'pending' || claudeTrace.phase === 'pending',
      ipv6Ver,
      '在代理中开启 TUN 模式接管 IPv6 流量，或在系统设置里关闭 IPv6',
    ),
    coreCheck(
      'WebRTC',
      webrtc.phase === 'pending' || claudeTrace.phase === 'pending' || domestic.phase === 'pending',
      wbVerdict,
      '在浏览器中禁用 WebRTC，或改用 TUN 模式让 UDP 流量也走代理',
    ),
    coreCheck(
      '节点漂移',
      claudeTrace.phase === 'pending',
      driftV,
      '固定使用同一节点登录，避免出口 IP 频繁轮换或跨地区跳换',
    ),
    coreCheck(
      '时区',
      !env || exitPending,
      tzVerdict,
      `把系统时区改成出口所在地时区${exitTz ? `（${exitTz}）` : ''}`,
    ),
    coreCheck(
      '语言',
      !env || claudeTrace.phase === 'pending',
      langVerdict,
      `把浏览器首选语言改成出口所在地常用语言${exitLangs ? `（${exitLangs.join(' / ')}）` : ''}`,
    ),
    coreCheck(
      '指纹稳定',
      false, // computed synchronously at env read; no async pending phase
      fpVer,
      '固定用同一浏览器登录 Claude，避免开启指纹随机化功能或频繁换设备',
    ),
    coreCheck(
      '系统一致',
      !env,
      consV,
      '不要用插件伪装 User-Agent，保持浏览器与真实系统信息一致',
    ),
    coreCheck(
      '软件渲染',
      !env,
      softV,
      '虚拟机与云电脑多为软件渲染，建议换真实设备登录 Claude',
    ),
    coreCheck(
      '自动化痕迹',
      !env,
      autoV,
      '关闭无头浏览器与自动化脚本，用正常浏览器访问 Claude',
    ),
  ];

  // ------------------------------- Render ---------------------------------

  return (
    <StandaloneShell>
      {/* Floating cross-sell rails in the desktop side gutters */}
      <SideRailAds />

      {/* ================= Hero ================= */}
      <section className="relative mx-auto max-w-4xl px-6 pb-8 pt-14 text-center">
        {/* Single-topic H1: this page targets "Claude IP 检测 / IP 纯净度" queries */}
        <h1 className="mb-3 text-4xl font-black leading-[1.15] tracking-tight md:text-6xl">
          <span className="xa-gradient-text bg-gradient-to-r from-hyper-orange via-hyper-amber to-hyper-violet bg-clip-text text-transparent">
            Claude IP 风险检测
          </span>
        </h1>
        <p className="mx-auto mb-6 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300 md:text-lg">
          免费检测 Claude 出口 IP 质量：风控值与纯净度评分、原生 IP 判定、机房还是家庭宽带、VPN /
          代理 / Tor 风险、WebRTC 与 IPv6 泄露、环境指纹一致性，还支持自查账号 KYC
          实名状态，无需登录。
        </p>

        {/* R22: hide-IP toggle, default off, not persisted */}
        <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300">
          <span className="relative inline-block">
            <input
              type="checkbox"
              checked={hideIp}
              onChange={(e) => setHideIp(e.target.checked)}
              className="peer sr-only"
            />
            <span className="block h-6 w-11 rounded-full bg-slate-300 transition peer-checked:bg-hyper-orange dark:bg-slate-600" />
            <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
          </span>
          隐藏 IP
        </label>

        {/* KYC entry (top of page): most accounts now trigger KYC before
            recharge, so surface it right below the hero. Opens an in-place
            modal — no anchor scroll, no skipped checks, position preserved. */}
        <button
          type="button"
          onClick={() => setKycModalOpen(true)}
          className="group mx-auto mt-6 flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-400/70 bg-amber-500/10 px-5 py-4 text-left transition hover:bg-amber-500/20"
        >
          <span className="min-w-0 flex-1 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
            <span className="font-black">充值 / 续费前先查 KYC：</span>
            目前账号（尤其新注册）基本都会被要求 KYC 实名认证，触发后无法继续充值。登录 claude.ai
            后复制组织 ID，粘贴进来即可本地自查，不用离开本页。
          </span>
          <span className="shrink-0 rounded-xl bg-amber-500 px-4 py-2 text-xs font-black text-white shadow transition group-hover:opacity-90">
            立即自查 KYC 状态
          </span>
        </button>

        {/* Cross-sell line under the KYC entry: registering a fresh account
            pairs well with the cleanup guide; opens in a new tab. */}
        <p className="mx-auto mt-2 max-w-2xl px-1 text-xs text-slate-500 dark:text-slate-400">
          注册新号？{' '}
          <a
            href="/claude-cleanup/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-hyper-orange transition hover:underline"
          >
            清除旧号混迹会更稳 ↗
          </a>
        </p>

        {/* The in-place modal: overlay keeps the page (and the checks above)
            exactly where the user left them when closed. */}
        {kycModalOpen && <KycSelfCheckModal onClose={() => setKycModalOpen(false)} />}
        {historyModalOpen && (
          <HistoryModal
            history={history}
            hideIp={hideIp}
            onClose={() => setHistoryModalOpen(false)}
            onClear={() => setHistory(clearHistory())}
          />
        )}
      </section>

      <div className="mx-auto max-w-4xl space-y-6 px-6 pb-16">
        {/* ===== Hero: trust score as the full-width header card. Three
              zones on desktop (score | gauge + region | CTAs), stacked on
              mobile; the overall check verdict (CoreChecksCard) follows
              right below so both headline answers read first. ===== */}
        <section className={CARD_CLS + ' lg:flex lg:items-center lg:gap-8'}>
          {/* Zone 1: the headline score. */}
          <div className="shrink-0">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              <span className="h-3 w-1 rounded-full bg-hyper-orange" aria-hidden="true" />
              Claude AI 信任评分
            </h2>
            <div className="mt-2 flex items-baseline gap-3">
              {claudeTrace.phase === 'pending' ? (
                <span className="text-2xl font-black">
                  <Pending />
                </span>
              ) : claudeTrace.phase === 'failed' ? (
                <span className="text-2xl font-black text-slate-400">无法检测</span>
              ) : ipInfoPhase === 'pending' ? (
                <span className="text-2xl font-black">
                  <Pending />
                </span>
              ) : score === null ? (
                <span className="text-2xl font-black text-slate-400">暂无数据</span>
              ) : (
                <>
                  <span
                    className={`text-7xl font-black leading-none ${
                      score >= 80 ? 'text-emerald-500' : score >= 50 ? 'text-amber-500' : 'text-red-500'
                    }`}
                  >
                    {score}
                  </span>
                  <Badge tone={score >= 80 ? 'good' : score >= 50 ? 'warn' : 'bad'}>
                    {scoreLabel}
                  </Badge>
                </>
              )}
            </div>
            {score !== null && (
              <p className="mt-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                {score >= 95
                  ? '该 IP 信誉极好'
                  : score >= 80
                    ? '该 IP 信誉良好'
                    : score >= 50
                      ? '该 IP 存在一定风险'
                      : '该 IP 风险较高'}
              </p>
            )}
          </div>

          {/* Zone 2: risk gauge + supported region (the elastic middle). */}
          <div className="mt-5 min-w-0 flex-1 lg:mt-0">
            {regionSupported === false && (
              <p className="mb-3 rounded-xl bg-red-500/10 px-3 py-2 text-xs font-bold text-red-600 dark:text-red-400">
                当前出口不在 Claude 支持地区
                {claudeLoc ? `（${regionName(claudeLoc) ?? claudeLoc}）` : ''}，评分已按最高风险处理。
              </p>
            )}
            {score !== null && (
              <>
                {/* Gradient risk gauge: red (0, risky) to green (100, trusted). */}
                <div>
                  <div className="relative h-2.5 rounded-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-500">
                    <div
                      className="absolute top-1/2 h-4 w-1.5 -translate-y-1/2 rounded-full bg-white shadow-md ring-1 ring-black/10"
                      style={{ left: `calc(${Math.min(Math.max(score, 0), 100)}% - 3px)` }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between text-[10px] text-slate-400 dark:text-slate-500">
                    <span>0 高危</span>
                    <span>50</span>
                    <span>100 可信</span>
                  </div>
                </div>
              </>
            )}
            <div className="mt-1">
              <Row
                label="Claude 支持地区"
                tip="出口 IP 所在地必须在 Claude 支持列表内（香港不在支持范围），否则评分按最高风险处理"
              >
                {regionSupported === null ? (
                  <Badge tone="muted">未知</Badge>
                ) : regionSupported ? (
                  <Badge tone="good">在支持地区</Badge>
                ) : (
                  <Badge tone="bad">不支持</Badge>
                )}
              </Row>
            </div>
          </div>

          {/* Zone 3: the recommendation CTAs. */}
          <div className="mt-5 shrink-0 lg:mt-0 lg:w-72">

              {/* Dual CTA, always both buttons; primary swaps by tier:
                  score < 60 pushes home-IP guide, otherwise recharge
                  (60+ is good enough to buy, per conversion tuning).
                  Two-line buttons: small status line + action line. The arrow
                  sits in a circular badge (plain "→" glyphs did not read as
                  clickable), and each line leads with a verb so the pair
                  reads as recommendations rather than decoration. */}
              {score !== null && (
                <div>
                  <p className="text-[11px] font-black uppercase tracking-widest text-hyper-orange">
                    为你推荐
                  </p>
                  <div className="mt-1.5 flex flex-col items-stretch gap-2.5">
                    {score < 60 ? (
                      <>
                        <a
                          href="/blog/claude-home-ip-setup-guide"
                          className="group flex flex-col justify-center rounded-xl border-2 border-transparent bg-hyper-orange px-5 py-2 text-white shadow-lg shadow-hyper-orange/30 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-hyper-orange/40"
                        >
                          <span className="text-[11px] font-semibold opacity-85">分数低不一定是 IP，先对症解决</span>
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-black leading-snug">
                            打开修复指南，逐项解决
                            <span
                              aria-hidden
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/25 text-xs transition group-hover:translate-x-1 group-hover:bg-white/40"
                            >
                              →
                            </span>
                          </span>
                        </a>
                        <a
                          href="/claude-code"
                          className="group flex flex-col justify-center rounded-xl border-2 border-hyper-orange/35 bg-hyper-orange/5 px-4 py-2 transition hover:-translate-y-0.5 hover:border-hyper-orange/60 hover:bg-hyper-orange/10 hover:shadow-md hover:shadow-hyper-orange/20 dark:border-hyper-orange/40 dark:bg-hyper-orange/10 dark:hover:border-hyper-orange/60 dark:hover:bg-hyper-orange/15"
                        >
                          <span className="text-[11px] font-semibold text-hyper-orange/70">不想折腾环境？</span>
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-bold leading-snug text-hyper-orange">
                            直接代充 · 可开发票
                            <span
                              aria-hidden
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-hyper-orange/15 text-xs transition group-hover:translate-x-1 group-hover:bg-hyper-orange/25"
                            >
                              →
                            </span>
                          </span>
                        </a>
                      </>
                    ) : (
                      <>
                        <a
                          href="/claude-code"
                          className="group flex flex-col justify-center rounded-xl border-2 border-transparent bg-hyper-orange px-5 py-2 text-white shadow-lg shadow-hyper-orange/30 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-hyper-orange/40"
                        >
                          <span className="text-[11px] font-semibold opacity-85">
                            {score >= 80 ? '出口纯净，放心上号' : '出口基本达标，可以尝试上号'}
                          </span>
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-black leading-snug">
                            立即代充 · 可开发票
                            <span
                              aria-hidden
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/25 text-xs transition group-hover:translate-x-1 group-hover:bg-white/40"
                            >
                              →
                            </span>
                          </span>
                        </a>
                        <a
                          href="/blog/claude-home-ip-setup-guide"
                          className="group flex flex-col justify-center rounded-xl border-2 border-hyper-orange/35 bg-hyper-orange/5 px-4 py-2 transition hover:-translate-y-0.5 hover:border-hyper-orange/60 hover:bg-hyper-orange/10 hover:shadow-md hover:shadow-hyper-orange/20 dark:border-hyper-orange/40 dark:bg-hyper-orange/10 dark:hover:border-hyper-orange/60 dark:hover:bg-hyper-orange/15"
                        >
                          <span className="text-[11px] font-semibold text-hyper-orange/70">进阶推荐：独享住宅 IP</span>
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-bold leading-snug text-hyper-orange">
                            Webshare · 低至 $2/月
                            <span
                              aria-hidden
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-hyper-orange/15 text-xs transition group-hover:translate-x-1 group-hover:bg-hyper-orange/25"
                            >
                              →
                            </span>
                          </span>
                        </a>
                      </>
                    )}
                  </div>
                </div>
              )}
              <p className="mt-2 text-balance text-xs text-slate-400 dark:text-slate-500">
                估算值，仅供参考，以 Claude 实际风控为准
              </p>
          </div>
        </section>

        {/* ================= Three exit IPs at a glance (R6-R10).
              Surfaced up from the collapsed details — proxy software routes
              per-domain, so the domestic / Cloudflare / Claude exits often
              differ and the user needs to see all three side by side. ================= */}
        <div className="grid gap-4 md:grid-cols-3">
          {/* Domestic (direct) exit: my.ip.cn — usually bypasses the proxy. */}
          <section className={CARD_CLS}>
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              <span className="h-3 w-1 rounded-full bg-slate-400" aria-hidden="true" />
              国内直连出口
            </h2>
            <div className="mt-3 flex items-start gap-2">
              {domestic.phase === 'pending' ? (
                <span className="text-2xl font-black"><Pending /></span>
              ) : domestic.phase === 'failed' ? (
                <span className="text-2xl font-black text-slate-400">—</span>
              ) : domesticIp ? (
                <span
                  className={`inline-flex flex-wrap items-start gap-1 font-black leading-tight ${domesticIp.length > 18 ? 'text-xl' : 'text-2xl'}`}
                  title={domesticIp}
                >
                  <Flag cc={domesticFlagCc(domestic.data?.location)} />
                  {ipVersion(domesticIp) && (
                    <span className="shrink-0 whitespace-nowrap mr-1.5 mt-0.5 rounded bg-slate-200/80 px-1.5 py-0.5 align-middle font-sans text-[10px] font-bold text-slate-500 dark:bg-white/10 dark:text-slate-400">
                      {ipVersion(domesticIp)}
                    </span>
                  )}
                  <span className="break-all">{hideIp ? maskIp(domesticIp) : domesticIp}</span>
                </span>
              ) : (
                <span className="text-2xl font-black text-slate-400">—</span>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              {domestic.phase === 'ok' ? (domestic.data?.location ?? '未知归属地') : ''}
            </p>
          </section>

          {/* Cloudflare default route: 1.1.1.1 / cdn-cgi/trace. */}
          <section className={CARD_CLS}>
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              <span className="h-3 w-1 rounded-full bg-hyper-indigo" aria-hidden="true" />
              Cloudflare 出口
            </h2>
            <div className="mt-3 flex items-start gap-2">
              {cfTrace.phase === 'pending' ? (
                <span className="text-2xl font-black"><Pending /></span>
              ) : cfTrace.phase === 'failed' ? (
                <span className="text-2xl font-black text-slate-400">—</span>
              ) : cfIp ? (
                <span
                  className={`inline-flex flex-wrap items-start gap-1 font-black leading-tight ${cfIp.length > 18 ? 'text-xl' : 'text-2xl'}`}
                  title={cfIp}
                >
                  <Flag cc={cfTrace.data?.loc ?? null} />
                  {ipVersion(cfIp) && (
                    <span className="shrink-0 whitespace-nowrap mr-1.5 mt-0.5 rounded bg-slate-200/80 px-1.5 py-0.5 align-middle font-sans text-[10px] font-bold text-slate-500 dark:bg-white/10 dark:text-slate-400">
                      {ipVersion(cfIp)}
                    </span>
                  )}
                  <span className="break-all">{hideIp ? maskIp(cfIp) : cfIp}</span>
                </span>
              ) : (
                <span className="text-2xl font-black text-slate-400">—</span>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              {cfIp ? (regionName(cfTrace.data?.loc ?? '') ?? cfTrace.data?.loc ?? '未知') : ''}
            </p>
          </section>

          {/* Claude exit: claude.ai / cdn-cgi/trace — the one that matters. */}
          <section className={CARD_CLS}>
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              <span className="h-3 w-1 rounded-full bg-hyper-orange" aria-hidden="true" />
              Claude AI 出口
            </h2>
            <div className="mt-3 flex items-start gap-2">
              {claudeTrace.phase === 'pending' ? (
                <span className="text-2xl font-black"><Pending /></span>
              ) : claudeTrace.phase === 'failed' ? (
                <span className="text-2xl font-black text-slate-400">—</span>
              ) : claudeIp ? (
                <span
                  className={`inline-flex flex-wrap items-start gap-1 font-black leading-tight ${claudeIp.length > 18 ? 'text-xl' : 'text-2xl'}`}
                  title={claudeIp}
                >
                  <Flag cc={claudeLoc} />
                  {ipVersion(claudeIp) && (
                    <span className="shrink-0 whitespace-nowrap mr-1.5 mt-0.5 rounded bg-slate-200/80 px-1.5 py-0.5 align-middle font-sans text-[10px] font-bold text-slate-500 dark:bg-white/10 dark:text-slate-400">
                      {ipVersion(claudeIp)}
                    </span>
                  )}
                  <span className="break-all">{hideIp ? maskIp(claudeIp) : claudeIp}</span>
                </span>
              ) : (
                <span className="text-2xl font-black text-slate-400">—</span>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              {claudeIp
                ? [ipInfo?.country, ipInfo?.region, ipInfo?.city].filter(Boolean).join(' · ') ||
                  regionName(claudeLoc ?? '') ||
                  claudeLoc ||
                  '未知'
                : ''}
            </p>
          </section>
        </div>

        {/* ================= Core checks summary right under the hero, so
              both headline answers (score + overall verdict) read first ================= */}
        <CoreChecksCard checks={checks} checkedAt={checkedAt} onRecheck={runChecks} />

        {/* ================= Detail grid: supporting cards, one glance ================= */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* -- Card 2: exit attributes -- */}
          <DashCard title="Claude AI 出口属性" accent="bg-hyper-indigo">
            {claudeTrace.phase === 'failed' && (
              <p className="mb-3 rounded-xl bg-slate-500/10 px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
                无法检测：获取 Claude 出口 IP 失败。
              </p>
            )}
            {ipInfo?.degraded && (
              <p className="mb-3 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                IP 情报源暂时不可用，部分信息缺失，稍后重新检测即可恢复完整结果。
              </p>
            )}
            <Row label="出口 IP" tip="浏览器访问 claude.ai 时实际使用的公网出口；走代理时就是代理节点的 IP">
              {claudeTrace.phase === 'pending' ? (
                <Pending />
              ) : claudeIp ? (
                <span className="inline-flex items-center">
                  <Flag cc={claudeLoc} />
                  {ipVersion(claudeIp) && (
                    <span className="mr-1.5 rounded bg-slate-200/80 px-1.5 py-0.5 align-middle font-sans text-[10px] font-bold text-slate-500 dark:bg-white/10 dark:text-slate-400">
                      {ipVersion(claudeIp)}
                    </span>
                  )}
                  {hideIp ? maskIp(claudeIp) : claudeIp}
                </span>
              ) : (
                '—'
              )}
            </Row>
            <Row label="地区 / 城市">
              {claudeTrace.phase === 'pending' ? (
                <Pending />
              ) : ipInfo && (ipInfo.countryCode || ipInfo.region || ipInfo.city) ? (
                <span>
                  <Flag cc={ipInfo.countryCode} />
                  {[ipInfo.country, ipInfo.region, ipInfo.city].filter(Boolean).join(' · ') || '—'}
                </span>
              ) : (
                '—'
              )}
            </Row>
            <Row label="IP 类型" tip="住宅 IP 由运营商分配给家庭用户；机房 IP 属于云服务器和 IDC，各平台风控更严">
              {claudeTrace.phase === 'pending' ? (
                <Pending />
              ) : typeVerdict ? (
                <Badge tone={typeVerdict.tone}>{typeVerdict.text}</Badge>
              ) : (
                <Badge tone="muted">未知</Badge>
              )}
            </Row>
            <Row label="ASN / 运营商" tip="自治系统号与运营组织；机房类 ASN 通常被平台重点风控">
              {claudeTrace.phase === 'pending' ? (
                <Pending />
              ) : ipInfo && (ipInfo.asn !== null || ipInfo.org) ? (
                `${ipInfo.asn !== null ? `AS${ipInfo.asn}` : '—'}${
                  ipInfo.org ? ` · ${ipInfo.org}` : ''
                }`
              ) : (
                '—'
              )}
            </Row>
            <Row label="原生 IP" tip="注册地与实际所在地一致为原生 IP；跨地区广播的广播 IP 部分平台风控更严">
              {claudeTrace.phase === 'pending' ? (
                <Pending />
              ) : native ? (
                <Badge tone={native.tone}>{native.text}</Badge>
              ) : (
                <Badge tone="muted">未知</Badge>
              )}
            </Row>

            {/* Informational rows: shown on demand, never coloured, never counted */}
            <Details>
              <Row label="ASN 注册地">
                {claudeTrace.phase === 'pending' ? (
                  <Pending />
                ) : ipInfo?.asnCountry ? (
                  <span>
                    <Flag cc={ipInfo.asnCountry} />
                    {regionName(ipInfo.asnCountry) ?? ipInfo.asnCountry}
                  </span>
                ) : (
                  '—'
                )}
              </Row>
              <Row label="ASN 域名">
                {claudeTrace.phase === 'pending' ? (
                  <Pending />
                ) : ipInfo?.asnDomain ? (
                  <a
                    href={`https://${ipInfo.asnDomain}`}
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-slate-400/50 underline-offset-4 transition hover:text-hyper-orange"
                  >
                    {ipInfo.asnDomain}
                  </a>
                ) : (
                  '—'
                )}
              </Row>
              <Row label="企业">
                {claudeTrace.phase === 'pending' ? (
                  <Pending />
                ) : ipInfo?.company?.name ? (
                  `${ipInfo.company.name}${
                    ipInfo.company.type ? ` (${ipInfo.company.type})` : ''
                  }`
                ) : (
                  '—'
                )}
              </Row>
              <Row label="企业域名">
                {claudeTrace.phase === 'pending' ? (
                  <Pending />
                ) : ipInfo?.company?.domain ? (
                  ipInfo.company.domain
                ) : (
                  '—'
                )}
              </Row>
              <Row label="企业风控值">
                {claudeTrace.phase === 'pending' ? (
                  <Pending />
                ) : ipInfo?.company?.abuserScore ? (
                  (() => {
                    // Render the ratio as a percentage with ipapi.is's own level, e.g. "2%（偏高）".
                    const view = abuserScoreView(ipInfo.company.abuserScore);
                    if (!view) return ipInfo.company.abuserScore;
                    const level = view.level ? (ABUSER_LEVEL_LABELS[view.level] ?? view.level) : null;
                    return `${view.pct}%${level ? `（${level}）` : ''}`;
                  })()
                ) : (
                  '—'
                )}
              </Row>
              <Row label="IDC">
                {claudeTrace.phase === 'pending' ? (
                  <Pending />
                ) : ipInfo?.datacenterName ? (
                  ipInfo.datacenterName
                ) : (
                  '—'
                )}
              </Row>
            </Details>

            {/* History entry point: kept directly under the Claude exit IP. */}
            <button
              type="button"
              onClick={() => setHistoryModalOpen(true)}
              className="mt-auto pt-3 text-left text-xs font-bold text-slate-500 transition hover:text-hyper-orange dark:text-slate-400"
            >
              查看检测历史{history.length > 0 ? `（${history.length} 条）` : ''} →
            </button>
          </DashCard>

          {/* -- Card 3: security flags -- */}
          <DashCard title="Claude AI 出口安全检测" accent="bg-red-500">
            {FLAGS.map((flag) => (
              <Row
                key={flag.key}
                label={flag.label}
                tip="命中表示该 IP 被第三方情报库标记为此类用途，Claude 风控会更严，建议更换节点"
              >
                {risk ? (
                  <Badge tone={risk[flag.key] ? 'bad' : 'good'}>{risk[flag.key] ? '命中' : '未检出'}</Badge>
                ) : (
                  <Badge tone="muted">未知</Badge>
                )}
              </Row>
            ))}

            <Details>
              <Row label="滥用举报（90 天）">
                {claudeTrace.phase === 'pending' ? (
                  <Pending />
                ) : ipInfo?.abuse ? (
                  (() => {
                    // Clean IP (zero reports in the window) vs report details.
                    if (ipInfo.abuse.totalReports === 0) return '无举报记录';
                    // Compact one-liner: "置信 100% · 12 次举报 · 最近 2026-10-01".
                    const parts: string[] = [`置信 ${ipInfo.abuse.confidence}%`, `${ipInfo.abuse.totalReports} 次举报`];
                    if (ipInfo.abuse.lastReportedAt) parts.push(`最近 ${ipInfo.abuse.lastReportedAt.slice(0, 10)}`);
                    return parts.join(' · ');
                  })()
                ) : (
                  '—'
                )}
              </Row>
              <Row label="连接类型">
                {claudeTrace.phase === 'pending' ? (
                  <Pending />
                ) : ipInfo ? (
                  ipInfo.isMobile
                    ? '移动网络'
                    : ipInfo.isSatellite
                      ? '卫星网络'
                      : ipInfo.isAnycast
                        ? 'Anycast'
                        : '—'
                ) : (
                  '—'
                )}
              </Row>
              <Row label="置信度">
                {claudeTrace.phase === 'pending' ? (
                  <Pending />
                ) : ipInfo?.accuracy ? (
                  ACCURACY_LABELS[ipInfo.accuracy] ?? ipInfo.accuracy
                ) : (
                  '—'
                )}
              </Row>
              <Row label="经纬度">
                {claudeTrace.phase === 'pending' ? (
                  <Pending />
                ) : ipInfo && ipInfo.latitude !== null && ipInfo.longitude !== null ? (
                  `${ipInfo.latitude.toFixed(4)}, ${ipInfo.longitude.toFixed(4)}`
                ) : (
                  '—'
                )}
              </Row>
              <Row label="出口当地时间">
                {claudeTrace.phase === 'pending' ? (
                  <Pending />
                ) : exitTz && exitOffset !== null ? (
                  `${timeInZone(exitTz)} ${formatOffset(exitOffset)}（${tzDiffLabel(
                    -new Date().getTimezoneOffset(),
                    exitOffset,
                  )}）`
                ) : (
                  '—'
                )}
              </Row>
            </Details>
          </DashCard>

          {/* -- Card 4: availability -- */}
          <DashCard title="可用性检测" accent="bg-hyper-indigo">
            <Row label="claude.ai" tip="从当前网络建立到 claude.ai 连接的耗时；≥500ms 标记为较慢">
              <TimingCell state={claudeTiming} />
            </Row>
            <Row label="api.anthropic.com" tip="Claude Code 等 API 调用的线路，应与 claude.ai 走同一出口">
              <TimingCell state={apiTiming} />
            </Row>
            {/* R16: the row is hidden when the status endpoint fails */}
            {status.phase !== 'failed' && (
              <Row label="官方服务状态" tip="status.claude.com 的实时故障与维护公告">
                {status.phase === 'pending' || status.data === null ? (
                  <Pending />
                ) : (
                  <a
                    href="https://status.claude.com"
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-slate-400/50 underline-offset-4 transition hover:text-hyper-orange"
                  >
                    <Badge
                      tone={
                        status.data === 'none'
                          ? 'good'
                          : status.data === 'maintenance'
                            ? 'muted'
                            : status.data === 'minor'
                              ? 'warn'
                              : 'bad'
                      }
                    >
                      {STATUS_LABELS[status.data]}
                    </Badge>
                  </a>
                )}
              </Row>
            )}
            <Row label="分流一致" tip="claude.ai 与 api.anthropic.com 应从同一出口访问，否则网页版与 Claude Code 的 IP 不同">
              {claudeTrace.phase === 'pending' || apiTrace.phase === 'pending' ? (
                <Pending />
              ) : routeV ? (
                <Badge tone={routeV.tone}>{routeV.tone === 'good' ? '同一出口' : '出口不同'}</Badge>
              ) : (
                <Badge tone="muted">未知</Badge>
              )}
            </Row>
            {apiMismatch && (
              <p className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                api.anthropic.com 出口与 claude.ai 不一致：Claude Code 与网页版可能从不同 IP 访问。
              </p>
            )}

            {/* Route note only — the three exit IPs are now surfaced at the
                top of the page in their own three-column row. */}
            {routeNote && (
              <p className="mt-3 text-xs leading-relaxed text-slate-400 dark:text-slate-500">{routeNote}</p>
            )}
          </DashCard>

          {/* -- Card 5: leaks -- */}
          <DashCard title="泄露检测" accent="bg-red-500">
            <Row label="WebRTC" tip="系统代理通常只代理 TCP 流量；若 STUN 探测到国内 IP，说明 UDP 绕过了代理，可能暴露真实地址">
              {webrtc.phase === 'pending' ? (
                <Pending />
              ) : webrtc.phase === 'failed' ? (
                <Failed />
              ) : (
                <Badge tone={wbVerdict?.tone ?? 'muted'}>
                  {wbVerdict ? (wbVerdict.tone === 'bad' ? '已泄露' : TONE_SHORT[wbVerdict.tone]) : '未知'}
                </Badge>
              )}
            </Row>
            {webrtc.phase === 'ok' && webrtc.data && webrtc.data.length > 0 && (
              <p className="py-1 text-right font-mono text-xs break-all text-slate-400 dark:text-slate-500">
                候选地址：
                {webrtc.data.map((ip, i) => (
                  <span key={`${ip}-${i}`}>
                    {i > 0 && '，'}
                    <span className="font-sans text-[10px] font-bold text-slate-400 dark:text-slate-500">
                      [{ipVersion(ip) ?? '?'}]
                    </span>
                    {hideIp ? maskIp(ip) : ip}
                  </span>
                ))}
              </p>
            )}
            <Row label="IPv6 出口" tip="代理通常只接管 IPv4；若存在与 Claude 出口不同的独立 IPv6 出口，部分流量会绕过代理，建议开启 TUN 模式或关闭系统 IPv6">
              {ipv6.phase === 'pending' ? (
                <Pending />
              ) : ipv6Ver ? (
                <Badge tone={ipv6Ver.tone}>
                  {ipv6Ver.tone === 'warn' ? '独立出口' : TONE_SHORT[ipv6Ver.tone]}
                </Badge>
              ) : (
                <Badge tone="muted">未知</Badge>
              )}
            </Row>
            {ipv6.data && (
              <p className="py-1 text-right font-mono text-xs break-all text-slate-400 dark:text-slate-500">
                IPv6：{hideIp ? maskIp(ipv6.data) : ipv6.data}
              </p>
            )}
            <p className="mt-auto pt-2 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
              WebRTC 与 IPv6 是代理最常见的两条绕过通道，命中任意一条都会在核心检测中记为风险。
            </p>
          </DashCard>

          {/* -- Card 6: local environment -- */}
          <DashCard title="本地环境" accent="bg-emerald-500">
            {/* Time zone — badge + the comparison evidence in small print. */}
            <div className="py-2">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
                  时区
                  <InfoTip
                    tip={`时区与出口地区明显不一致是常见风控信号。${
                      exitTz ? `建议把系统时区改为 ${exitTz}` : ''
                    }`}
                  />
                </span>
                {tzVerdict ? (
                  <Badge tone={tzVerdict.tone}>{TONE_SHORT[tzVerdict.tone]}</Badge>
                ) : (
                  <Badge tone="muted">未知</Badge>
                )}
              </div>
              <div className="mt-1 space-y-0.5 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
                <div>本地：{env ? `${env.timeZone} (${formatOffset(env.offsetMinutes)})` : '检测中…'}</div>
                <div>
                  出口：
                  {exitTz
                    ? `${exitTz} (${formatOffset(tzOffsetMinutes(exitTz) ?? 0)})${
                        env ? ` — ${tzDiffLabel(env.offsetMinutes, tzOffsetMinutes(exitTz) ?? 0)}` : ''
                      }`
                    : '未知'}
                </div>
              </div>
            </div>
            {/* Language — same comparison style. */}
            <div className="border-t border-hyper-lightBorder/60 py-2 dark:border-hyper-darkBorder/60">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
                  语言
                  <InfoTip
                    tip={`语言与出口地区常用语言不一致会被风控注意。${
                      exitLangs ? `建议把浏览器首选语言改为 ${exitLangs.join(' / ')}` : ''
                    }`}
                  />
                </span>
                {langVerdict ? (
                  <Badge tone={langVerdict.tone}>{TONE_SHORT[langVerdict.tone]}</Badge>
                ) : (
                  <Badge tone="muted">未知</Badge>
                )}
              </div>
              <div className="mt-1 space-y-0.5 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
                <div>本地：{env ? env.languages.join('，') : '检测中…'}</div>
                {claudeLoc && COUNTRY_LANGUAGES[claudeLoc] && (
                  <div>出口常用：{COUNTRY_LANGUAGES[claudeLoc].join('、')}</div>
                )}
              </div>
            </div>

            {/* Informational rows: shown on demand, never counted */}
            <Details>
              <div className="divide-y divide-hyper-lightBorder/60 dark:divide-hyper-darkBorder/60">
                <EnvRow label="操作系统 / 浏览器">
                  {env ? `${env.os} / ${env.browser}` : <Pending />}
                </EnvRow>
                <EnvRow label="Cookie">
                  {env ? (env.cookiesEnabled ? '已启用' : '已禁用') : <Pending />}
                </EnvRow>
                <EnvRow label="WebGL 渲染器">
                  {env ? (env.webglRenderer ?? '不支持') : <Pending />}
                </EnvRow>
                <EnvRow label="Canvas 随机化">
                  {env ? (
                    env.canvasRandomized === null
                      ? '无法检测'
                      : env.canvasRandomized
                        ? '已开启（指纹每次都不同）'
                        : '未开启'
                  ) : (
                    <Pending />
                  )}
                </EnvRow>
                <EnvRow label="浏览器插件数">
                  {env ? (env.pluginsCount === null ? '移动端 UA（不检测）' : `${env.pluginsCount} 个`) : <Pending />}
                </EnvRow>
                <EnvRow label="window.chrome">
                  {env
                    ? env.chromeGlobalPresent === null
                      ? '非 Chromium（不检测）'
                      : env.chromeGlobalPresent
                        ? '存在'
                        : '缺失'
                    : (
                      <Pending />
                    )}
                </EnvRow>
                <EnvRow label="音频指纹">
                  {audioFp.phase === 'pending' ? <Pending /> : (audioFp.data ?? '不支持')}
                </EnvRow>
                <EnvRow label="Canvas 指纹">
                  {env ? (env.canvasFingerprint ?? '不支持') : <Pending />}
                </EnvRow>
                <EnvRow label="WebGL 指纹">
                  {env ? (env.webglFingerprint ?? '不支持') : <Pending />}
                </EnvRow>
              </div>
            </Details>
          </DashCard>
        </div>

        {/* ===== Affiliate / third-party reference cards: moved to the bottom,
              out of the decision path (per conversion layout tuning) ===== */}
        <div className="grid gap-4 lg:grid-cols-2">
          {/* IPPure reference: only the official card's "risk score + labels"
              band is shown. The image is loaded by the visitor's browser (so
              IPPure still measures the browser's own line, same semantics as
              before), then CSS-cropped to the y 230-310 band of the 720x340
              card — which contains exactly the IP风险系数 and IP标签 rows and
              never the IP / ASN / location fields, so it is safe to show even
              with the hide-IP toggle on. A server-side proxy is not viable:
              IPPure measures the caller's IP and ignores spoofing headers,
              so proxying would report the Cloudflare edge IP instead. */}
          <DashCard title="IPPure 系数与标签（第三方参考）" accent="bg-sky-500">
            <p className="text-xs leading-relaxed text-balance text-slate-400 dark:text-slate-500">
              数据来自 IPPure（ippure.com）实时查询，仅展示这两项；测的是浏览器线路，与 Claude
              出口可能不同，以 Claude 出口为准。
            </p>
            {!checkedAt ? (
              // Only loaded once checks run, so the prerendered HTML never fetches it.
              <Pending />
            ) : cardFailed ? (
              <Failed />
            ) : (
              // ?r= busts the in-page image cache so a re-check reloads the card.
              // The crop window (aspect 720:80) reveals the card band y 230-310;
              // negative margin-top (-230/720 of the width) slides the card up.
              <a
                href="https://ippure.com"
                target="_blank"
                rel="noreferrer"
                title="数据来源：ippure.com"
                className="mt-3 block overflow-hidden rounded-xl"
                style={{ aspectRatio: '720 / 80' }}
              >
                <img
                  src={`https://my.ippure.com/v1/card?r=${checkedAt.getTime()}`}
                  alt="IPPure 返回的 IP 风险系数与 IP 标签"
                  width={720}
                  height={340}
                  onError={() => setCardFailed(true)}
                  className="block h-auto w-full max-w-none"
                  style={{ marginTop: '-31.94%' }}
                />
              </a>
            )}
          </DashCard>

          {/* Webshare referral card: disclosed affiliate placement */}
          <DashCard title="出口不是住宅 IP？先换再注册" accent="bg-emerald-500">
            <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              如果上面的检测显示出口是机房 IP，或风险评分偏高，注册 Claude
              前建议先换成静态住宅 IP。我们自己用的是 Webshare 的 Static
              Residential，1 个 IP 的最小套餐每月约 2～6 美元，可
              <a
                href="https://www.webshare.io/?referral_code=r382aur0jyca"
                target="_blank"
                rel="nofollow sponsored noopener"
                className="font-bold text-hyper-orange hover:underline"
              >
                通过邀请链接注册
              </a>
              （推广链接，对你无任何加价）。买好之后的配置方法，见
              <a href="/blog/claude-home-ip-setup-guide" className="text-hyper-orange hover:underline">
                美国住宅 IP 配置全流程
              </a>
              。
            </p>
          </DashCard>
        </div>

        {/* ===== In-flow cross-sell cards for the widths where the side rails
            are hidden (<1280px). Sits right after the detector output, where a
            risky exit IP makes the residential-IP pitch most relevant ===== */}
        <InlineAds />

        {/* ===== IP 类型 × 适用场景 matrix: static reference content, prerendered
            for crawlers and for readers deciding whether to swap the exit ===== */}
        <section className={CARD_CLS}>
          <h2 className="mb-2 flex items-center gap-2.5 text-lg font-black tracking-tight">
            <span className="h-4 w-1 rounded-full bg-sky-500" />
            IP 类型与适用场景对照
          </h2>
          <p className="mb-4 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            同样是「能上网的 IP」，平台给的风控待遇差得很远。下面这张表把常见 IP
            类型、它们在 Claude 等平台眼里的可信度，以及各自适合的场景列在一起，方便你对着上面的检测结果判断要不要换出口。
          </p>
          <div className="-mx-2 overflow-x-auto px-2">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 dark:text-slate-400">
                  <th className="border-b border-hyper-lightBorder py-2 pr-4 font-bold dark:border-hyper-darkBorder">
                    IP 类型
                  </th>
                  <th className="border-b border-hyper-lightBorder py-2 pr-4 font-bold dark:border-hyper-darkBorder">
                    特征
                  </th>
                  <th className="border-b border-hyper-lightBorder py-2 pr-4 font-bold dark:border-hyper-darkBorder">
                    对 Claude 的影响
                  </th>
                  <th className="border-b border-hyper-lightBorder py-2 font-bold dark:border-hyper-darkBorder">
                    适用场景
                  </th>
                </tr>
              </thead>
              <tbody className="align-top">
                {IP_TYPE_ROWS.map((row) => (
                  <tr key={row.type} className="border-b border-hyper-lightBorder/60 last:border-b-0 dark:border-hyper-darkBorder/60">
                    <td className="py-2.5 pr-4 font-bold text-slate-900 dark:text-white">{row.type}</td>
                    <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">{row.feature}</td>
                    <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">{row.impact}</td>
                    <td className="py-2.5 text-slate-500 dark:text-slate-400">{row.scene}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
            关于「共享人数」：一个 IP 背后同时有多少人在用，取决于代理商是否独享。本站不去估算这个数字——那需要运营商级流量数据，外部工具给出的也只是推断值；可以看两个间接信号：第三方情报中的滥用记录，以及出口是否属于机房段。长期使用的话，静态独享住宅 IP 比共享池可控得多。
          </p>
        </section>

        {/* ===== How it works (static, prerendered; collapsed by default — text-heavy) ===== */}
        <details className={`group/principles ${CARD_CLS}`}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
            <h2 className="flex items-center gap-2.5 text-lg font-black tracking-tight">
              <span className="h-4 w-1 rounded-full bg-hyper-violet" />
              检测原理
            </h2>
            <span className="font-mono text-lg text-hyper-orange transition group-open/principles:rotate-45">＋</span>
          </summary>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            {PRINCIPLES.map((item) => (
              <div key={item.title}>
                <h3 className="mb-1.5 text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3>
                <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">{item.body}</p>
              </div>
            ))}
          </div>
        </details>

        {/* ===== Tool comparison: static reference content, prerendered ===== */}
        <section className={CARD_CLS}>
          <h2 className="mb-2 flex items-center gap-2.5 text-lg font-black tracking-tight">
            <span className="h-4 w-1 rounded-full bg-sky-500" />
            和通用 IP 查询工具怎么选
          </h2>
          <p className="mb-4 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            查 IP 归属地、看历史记录，和判断「这个出口能不能放心登录 Claude」是两件事。下面按能力把本站与 ping0.cc、IPPure
            放在一起对照，你需要哪一项就取哪一项，不必二选一。
          </p>
          <div className="-mx-2 overflow-x-auto px-2">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 dark:text-slate-400">
                  <th className="border-b border-hyper-lightBorder py-2 pr-4 font-bold dark:border-hyper-darkBorder">能力</th>
                  <th className="border-b border-hyper-lightBorder py-2 pr-4 font-bold dark:border-hyper-darkBorder">本站</th>
                  <th className="border-b border-hyper-lightBorder py-2 pr-4 font-bold dark:border-hyper-darkBorder">ping0.cc</th>
                  <th className="border-b border-hyper-lightBorder py-2 font-bold dark:border-hyper-darkBorder">IPPure</th>
                </tr>
              </thead>
              <tbody className="align-top">
                {TOOL_COMPARISON.map((row) => (
                  <tr key={row.capability} className="border-b border-hyper-lightBorder/60 last:border-b-0 dark:border-hyper-darkBorder/60">
                    <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-white">{row.capability}</td>
                    <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">{row.ours}</td>
                    <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">{row.ping0}</td>
                    <td className="py-2.5 text-slate-500 dark:text-slate-400">{row.ippure}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
            怎么用最省事：先用 ping0.cc 这类通用库确认 IP 本身干净（归属地、原生 IP、是否命中滥用记录），再回本页确认浏览器侧没有露馅——时区、语言、WebRTC 和三条线路的出口必须互相自洽。两边都过，才算真正干净。
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
            对照基于各工具公开页面（2026 年 11 月核对），功能以官方实际提供为准；本页不评价工具的收费与商业条款。
          </p>
        </section>

        {/* ================= FAQ (mirrors the JSON-LD verbatim) ================= */}
        <section>
          <h2 className="mb-5 flex items-center gap-2.5 text-xl font-black tracking-tight">
            <span className="h-4 w-1 rounded-full bg-hyper-orange" />
            <span className="text-hyper-orange">常见问题</span>
          </h2>
          <div className="grid gap-4">
            {FAQ_ITEMS.map((item) => (
              <details
                key={item.q}
                className="group rounded-2xl border border-hyper-lightBorder bg-hyper-lightCard px-6 py-4 shadow-sm transition open:border-hyper-orange/40 dark:border-hyper-darkBorder dark:bg-hyper-darkCard"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-slate-900 dark:text-white [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span className="font-mono text-lg text-hyper-orange transition group-open:rotate-45">＋</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{item.a}</p>
              </details>
            ))}
          </div>
          {/* Related deep-dive guides: internal links to the blog articles
              covering IPv6 proxy bypass and the timezone risk check. */}
          <div className="mt-5 rounded-2xl border border-hyper-lightBorder bg-hyper-lightCard px-6 py-4 text-sm leading-relaxed shadow-sm dark:border-hyper-darkBorder dark:bg-hyper-darkCard">
            <span className="font-bold text-slate-900 dark:text-white">相关阅读：</span>
            <a href="/blog/claude-code-ipv6-issue" className="ml-2 text-hyper-orange hover:underline">
              Claude Code 关闭 IPv6 指南
            </a>
            <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
            <a href="/blog/claude-code-timezone-risk-check" className="text-hyper-orange hover:underline">
              Claude Code 时区自查指南
            </a>
            <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
            <a href="/blog/claude-kyc-verification-guide" className="text-hyper-orange hover:underline">
              Claude KYC 验证指南
            </a>
          </div>
        </section>

      </div>
    </StandaloneShell>
  );
}
