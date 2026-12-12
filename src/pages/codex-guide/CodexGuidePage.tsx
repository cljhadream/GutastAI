import { Fragment, type ReactNode } from 'react';
import AppShell, { useOpenWechatModal } from '../../shared/AppShell';
import { faqForPage } from '../../shared/data';

/**
 * Codex / ChatGPT install & usage guide ("/codex-guide").
 *
 * A documentation-style replica of the reference tutorial: a left table of
 * contents, a top anchor tab bar, then section cards holding numbered steps,
 * annotated screenshots, callouts and collapsible asides. The wording keeps
 * the original first-person voice; only the brand/theme and the outbound
 * links are ours (Webshare referral code, our 16688 marketplace, and the
 * in-site recharge flow).
 */

// ---------------------------------------------------------------------------
// Outbound links. Third-party recharge / relay sites in the source tutorial are
// replaced by Gutast's own channels; the only external recommendations are our
// Webshare referral code and our marketplace "相关工具" category.
// ---------------------------------------------------------------------------
const WEBSHARE_URL = 'https://www.webshare.io/?referral_code=r382aur0jyca';
const SMS_URL = 'https://www.16688.com.cn/shop/GUTAST';
const RECHARGE_URL = '/chatgpt-plus';

// Visible FAQ = the FAQPage JSON-LD on codex-guide.html (same filter).
const PAGE_FAQ = faqForPage('chatgpt-plus');

// Left sidebar table of contents, including second-level entries.
const SIDE_TOC: { id: string; label: string; sub?: boolean }[] = [
  { id: 'intro', label: '开场说明' },
  { id: 'fees', label: '费用一眼看懂' },
  { id: 'fee1', label: '① 网络工具费用', sub: true },
  { id: 'fee2', label: '② 手机号接码', sub: true },
  { id: 'fee3', label: '③ GPT 套餐费用', sub: true },
  { id: 'flow', label: '总流程三步' },
  { id: 's1', label: '步骤 1 · 网络工具' },
  { id: 's1a', label: '1A 下载与买流量', sub: true },
  { id: 's2', label: '步骤 2 · 注册账号' },
  { id: 's2a', label: '2A 邮箱 / 账号', sub: true },
  { id: 's2b', label: '2B 网页免费注册', sub: true },
  { id: 's2c', label: '2C 桌面端（含 Codex）', sub: true },
  { id: 's2d', label: '2D 国外手机号验证', sub: true },
  { id: 's3', label: '步骤 3 · 套餐充值' },
  { id: 'done', label: '使用技巧' },
  { id: 'network-first', label: '技巧 1 · 先连接网络', sub: true },
  { id: 'plan-refresh-tip', label: '技巧 2 · 还是免费模型', sub: true },
  { id: 'language-tip', label: '技巧 3 · 设置简体中文', sub: true },
  { id: 'remote-computer', label: '技巧 4 · 手机远程电脑', sub: true },
  { id: 'codex-start', label: '技巧 5 · 入口怎么选', sub: true },
  { id: 'project-folder', label: '技巧 6 · 创建项目文件夹', sub: true },
  { id: 'location-tip', label: '技巧 7 · 关闭定位', sub: true },
  { id: 'relay-cleanup', label: '技巧 8 · 切回官方', sub: true },
  { id: 'voice-input', label: '技巧 9 · 语音输入', sub: true },
  { id: 'common-errors', label: '技巧 10 · 常见报错', sub: true },
  { id: 'node-settings', label: '技巧 11 · 节点怎么选', sub: true },
  { id: 'web-image-tip', label: '技巧 12 · 网页版生图', sub: true },
  { id: 'note', label: '特别说明' },
  { id: 'faq', label: '常见问题' },
];

// ===========================================================================
// Small presentational helpers (kept local to this page).
// ===========================================================================

/** Outbound / inline emphasis link. */
function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold text-hyper-orange underline decoration-hyper-orange/40 underline-offset-4 transition hover:decoration-hyper-orange"
    >
      {children}
    </a>
  );
}

/** Action button that leads outside the site. */
function OutBtn({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-lg border border-hyper-orange/40 bg-hyper-orange/[0.06] px-3.5 py-2 text-xs font-bold text-hyper-orange transition hover:bg-hyper-orange/10"
    >
      {children}
      <span aria-hidden="true">↗</span>
    </a>
  );
}

/**
 * Restrained contact entry: opens the shared WeChat modal. Used instead of the
 * marketing chrome because this page is documentation, not a sales page.
 */
function ContactBtn({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="font-semibold text-hyper-orange underline decoration-hyper-orange/40 underline-offset-4 transition hover:decoration-hyper-orange"
    >
      {children}
    </button>
  );
}

/** Annotated screenshot: click to open the full-size image in a new tab. */
function Shot({ src, alt, caption }: { src: string; alt: string; caption: string }) {
  return (
    <figure className="my-3">
      <a
        href={src}
        target="_blank"
        rel="noopener noreferrer"
        className="block overflow-hidden rounded-xl border border-hyper-lightBorder bg-white/40 transition hover:border-hyper-orange dark:border-hyper-darkBorder"
      >
        <img src={src} alt={alt} loading="lazy" className="w-full" />
      </a>
      <figcaption className="mt-2 text-xs leading-relaxed text-slate-400 dark:text-slate-500">{caption}</figcaption>
    </figure>
  );
}

/** Inline callout. `tone` picks the border / background tint. */
const CALLOUT_TONES = {
  info: 'border-hyper-lightBorder bg-slate-50/70 text-slate-600 dark:border-hyper-darkBorder dark:bg-white/[0.02] dark:text-slate-300',
  ok: 'border-emerald-500/30 bg-emerald-500/[0.07] text-emerald-700 dark:text-emerald-400',
  warn: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  tip: 'border-hyper-orange/30 bg-hyper-orange/[0.06] text-slate-700 dark:text-slate-200',
} as const;

function Callout({ tone = 'info', children }: { tone?: keyof typeof CALLOUT_TONES; children: ReactNode }) {
  return <div className={`rounded-xl border px-4 py-3 text-xs leading-relaxed ${CALLOUT_TONES[tone]}`}>{children}</div>;
}

/** Collapsible aside, driven by the native <details> element. */
function Fold({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group rounded-xl border border-hyper-lightBorder bg-slate-50/60 px-4 py-3 dark:border-hyper-darkBorder dark:bg-white/[0.02]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs font-bold text-slate-700 [&::-webkit-details-marker]:hidden dark:text-slate-200">
        <span>{summary}</span>
        <span className="font-mono text-sm text-hyper-orange transition group-open:rotate-45">＋</span>
      </summary>
      <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{children}</div>
    </details>
  );
}

/** Section card wrapper with the sticky-header scroll offset applied. */
function Card({ id, children }: { id: string; children: ReactNode }) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-2xl border border-hyper-lightBorder bg-hyper-lightCard p-5 shadow-sm dark:border-hyper-darkBorder dark:bg-hyper-darkCard sm:p-7"
    >
      {children}
    </section>
  );
}

/** Card title (H2 level). */
function H2({ children }: { children: ReactNode }) {
  return <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">{children}</h2>;
}

/** Card sub-title (H3 level). */
function H3({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h3 id={id} className="mt-8 scroll-mt-24 text-base font-black tracking-tight text-slate-900 dark:text-white">
      {children}
    </h3>
  );
}

/** Numbered step: circled number + bold title + indented body. */
function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <div className="mt-5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-hyper-orange font-mono text-xs font-bold text-white">
          {n}
        </span>
        <h4 className="text-sm font-black text-slate-900 dark:text-white">{title}</h4>
      </div>
      <div className="mt-2 space-y-3 pl-9 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{children}</div>
    </div>
  );
}

/** Numbered tip: circled number + bold title + body (no indent). */
function Tip({ id, n, title, children }: { id: string; n: number; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-hyper-lightBorder pt-6 dark:border-hyper-darkBorder">
      <div className="flex items-center gap-2.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-hyper-orange/15 font-mono text-xs font-bold text-hyper-orange">
          {n}
        </span>
        <h3 className="text-sm font-black tracking-tight text-slate-900 dark:text-white sm:text-base">{title}</h3>
      </div>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{children}</div>
    </section>
  );
}

/** Text-only network diagram: computer → tool → overseas ChatGPT. */
function NetworkDiagram() {
  return (
    <div className="my-3 flex flex-col items-center gap-2 rounded-xl border border-dashed border-hyper-lightBorder bg-slate-50/60 p-4 text-center dark:border-hyper-darkBorder dark:bg-white/[0.02] sm:flex-row sm:justify-center sm:gap-4">
      {['你的电脑', '网络工具', '海外的 ChatGPT'].map((label, i) => (
        <Fragment key={label}>
          {i > 0 ? (
            <span aria-hidden="true" className="text-hyper-orange">
              →
            </span>
          ) : null}
          <span className="rounded-lg border border-hyper-lightBorder bg-hyper-lightCard px-3 py-1.5 text-xs font-bold text-slate-700 dark:border-hyper-darkBorder dark:bg-hyper-darkCard dark:text-slate-200">
            {label}
          </span>
        </Fragment>
      ))}
    </div>
  );
}

/** Simple two-column reference table. */
function RefTable({ head, rows }: { head: [string, string]; rows: [string, string][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[440px] border-collapse text-xs">
        <thead>
          <tr className="border-b border-hyper-lightBorder text-left font-mono uppercase tracking-wider text-slate-400 dark:border-hyper-darkBorder">
            <th className="py-2 pr-4 font-bold">{head[0]}</th>
            <th className="py-2 font-bold">{head[1]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([a, b]) => (
            <tr key={a} className="border-b border-hyper-lightBorder last:border-b-0 dark:border-hyper-darkBorder">
              <td className="py-2.5 pr-4 align-top font-semibold text-slate-700 dark:text-slate-200">{a}</td>
              <td className="py-2.5 align-top text-slate-500 dark:text-slate-400">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ===========================================================================

export default function CodexGuidePage() {
  const openModal = useOpenWechatModal();

  return (
    <AppShell currentPage="codex-guide" hideSalesChrome hideNavLinks hideFooter>
      {/* ================= Banner ================= */}
      <header className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-hyper-orange">TUTORIAL</p>
        <h1 className="mt-2 max-w-3xl text-2xl font-black leading-snug tracking-tight text-slate-900 dark:text-white sm:text-3xl md:text-4xl">
          Codex / ChatGPT 安装：跟着三步做完（70% 的人跟着教程都能搞定）
        </h1>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          第一次用，只要把「网络工具 → 注册账号 → 官方开通套餐」这三步走完，就能用上正宗的 Codex / ChatGPT。
          这份教程一次讲清，卡住时直接照着做。
        </p>
        <p className="mt-3 inline-flex items-center gap-2 rounded-lg border border-hyper-lightBorder bg-slate-50/60 px-3 py-2 font-mono text-xs text-slate-500 dark:border-hyper-darkBorder dark:bg-white/[0.02] dark:text-slate-400">
          <kbd className="rounded border border-hyper-lightBorder px-1.5 py-0.5 text-[11px] dark:border-hyper-darkBorder">
            Ctrl
          </kbd>
          +
          <kbd className="rounded border border-hyper-lightBorder px-1.5 py-0.5 text-[11px] dark:border-hyper-darkBorder">
            D
          </kbd>
          收藏本页，以后卡住了直接打开跟着做，不用重新找链接
        </p>
      </header>

      {/* ================= Sidebar (目录) + content ================= */}
      <div className="mx-auto mt-8 flex max-w-6xl gap-8 px-4 pb-20 sm:px-6">
        <aside className="hidden w-52 shrink-0 xl:block">
          <nav
            aria-label="目录导航"
            className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-6 pr-1 [scrollbar-width:thin]"
          >
            <p className="mb-3 font-mono text-[11px] font-bold uppercase tracking-widest text-slate-400">目录</p>
            <ul className="space-y-0.5 text-xs">
              {SIDE_TOC.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className={`block rounded-md py-1 pr-2 leading-snug transition hover:text-hyper-orange ${
                      item.sub ? 'pl-6 text-slate-400 dark:text-slate-500' : 'font-bold text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <div className="min-w-0 flex-1 space-y-6">
          {/* ============================================================
              #intro 开场说明
             ============================================================ */}
          <Card id="intro">
            <H2>开场说明</H2>
            <div className="mt-4 space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <p>
                首先说明，<strong className="font-bold text-slate-900 dark:text-white">Codex 和 GPT 本来就是同一家公司 OpenAI 的产品</strong>
                ：一个是装在电脑上干活的手脚，一个是大脑，都是目前世界顶级的模型。使用世界顶级大模型 ChatGPT 的过程中，
                <strong className="font-bold text-slate-900 dark:text-white">最有价值的其实就是接下来的下载安装过程</strong>
                ；真的用上来反而很简单——什么困难的问题直接丢给它处理，不懂的问它就行，很多课程其实都不用花钱去学。很多人一直没法用上，
                就是因为缺乏一份能照着做的教程，这也是信息差，是先一步用起来的人领先别人的原因。
              </p>
              <p>
                我在新加坡读书时，利用课余时间搜集资料，整理了这份教程。最初，我只把它分享给了身边的一位学妹。后来教程渐渐传开，
                许多人跟我说他们很喜欢、跟着做也确实有收获。听到这些反馈，我就一点点补充内容，慢慢写成了现在这个版本。
                今后我也会根据大家的反馈继续更新，希望这份教程能帮到你。
              </p>
            </div>

            <H3>GPT 最强的两项本领是什么？</H3>
            <ol className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <li className="rounded-xl border border-hyper-lightBorder bg-slate-50/60 p-4 dark:border-hyper-darkBorder dark:bg-white/[0.02]">
                <strong className="font-bold text-slate-900 dark:text-white">1. 生图。</strong>
                我最看重的是它能把真实感、细节和美感放进同一张图：比如做一张皮包的产品图，皮纹和缝线清楚，光影自然，整个画面也好看。
              </li>
              <li className="rounded-xl border border-hyper-lightBorder bg-slate-50/60 p-4 dark:border-hyper-darkBorder dark:bg-white/[0.02]">
                <strong className="font-bold text-slate-900 dark:text-white">2. 编程。</strong>
                你可以用自己的话说清楚想做什么，让 Codex 帮你写出一个能试用的版本，再边试边改。小程序、网站、App、游戏，
                或者能按步骤帮你干活的 AI 智能体，都可以这样开始。
              </li>
            </ol>

            <H3>哪些人最值得用起来？</H3>
            <ul className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <li className="flex gap-2.5">
                <span aria-hidden="true" className="text-hyper-orange">•</span>
                <span>
                  <strong className="font-bold text-slate-900 dark:text-white">做电商的人、自己卖货的小老板。</strong>
                  把商品实拍图交给 GPT，同一件商品可以做成白底主图、详情页里的使用场景图，也可以做成促销海报。
                </span>
              </li>
              <li className="flex gap-2.5">
                <span aria-hidden="true" className="text-hyper-orange">•</span>
                <span>
                  <strong className="font-bold text-slate-900 dark:text-white">做短视频、广告片的人。</strong>
                  做「图生视频」时，先用 GPT 做好视频的第一张图，再交给视频工具让画面动起来。第一张图里的人物、商品和光线越自然，
                  后面的视频就越容易做出真实感。
                </span>
              </li>
              <li className="flex gap-2.5">
                <span aria-hidden="true" className="text-hyper-orange">•</span>
                <span>
                  <strong className="font-bold text-slate-900 dark:text-white">想做 AI 智能体、把重复工作交给软件的老板和创业者。</strong>
                  比如每天都要翻订单、找出没发货的单子，就可以让 Codex 帮你做个小工具，读完订单表就列出今天要跟进的订单。
                </span>
              </li>
            </ul>

            <p className="mt-6 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              如果你跟着教程走到最后一步，你其实就胜过了 90% 的人，因为大部分人真正最大的困难是注册安装正宗的 ChatGPT（Codex），
              而不是使用，使用其实很简单。
            </p>

            <Callout tone="tip">
              <strong className="font-bold">预计用时：</strong>熟练使用电脑的人，整个过程大约 <strong>30～50 分钟</strong>；
              电脑基础较弱的人，大约 <strong>2～3 小时</strong>。如果不想花太多时间折腾安装、订阅，可以请身边懂计算机的朋友帮忙，
              把省下来的时间用在更重要的事情上。
            </Callout>
          </Card>
          {/* ============================================================
              #fees 费用一眼看懂
             ============================================================ */}
          <Card id="fees">
            <H2>整个流程下来的费用花销</H2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              先有个了解和判断。<strong className="font-bold text-slate-900 dark:text-white">不是强制全买，按你缺什么买什么。</strong>
              金额会变动，以下为手册口径。
            </p>

            <div id="fee1" className="mt-7 scroll-mt-24">
              <h3 className="text-sm font-black tracking-tight text-slate-900 dark:text-white">① 网络工具费用（月付，不自动续费）</h3>
              <div className="mt-2.5 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <p>
                  网络工具（VPN / 代理）跟 GPT 没有任何关系，市面上很多同类产品。本教程推荐的是
                  <strong className="font-bold text-slate-900 dark:text-white">Webshare</strong>
                  ：提供多国家的住宅与数据中心代理，节点多、比较抗断线，注册时填我们的推荐码即可开通。
                  如果你已经有了稳定的网络工具，可以继续用原来的；这里只是分享一个我长期用下来觉得省心的选择。
                </p>
                <p>
                  建议先按月购买合适的流量档位（够日常使用即可），追求更稳定线路的朋友再考虑更高档套餐。
                  另外提醒一句：尽量不要用特别便宜的「机场」，IP 可能不干净，容易断网，也可能影响你的账号。
                </p>
                <OutBtn href={WEBSHARE_URL}>用推荐码开通 Webshare</OutBtn>
              </div>
            </div>

            <div id="fee2" className="mt-7 scroll-mt-24">
              <h3 className="text-sm font-black tracking-tight text-slate-900 dark:text-white">② 手机号接码（一次性费用）</h3>
              <div className="mt-2.5 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <p>
                  GPT 注册是免费的，可用 QQ / 163 邮箱免费注册，有 Gmail 更推荐。但下载 ChatGPT 桌面 App 后，
                  确认环节需要国外手机号——接码平台相当于临时租一个国外号。
                </p>
                <p>
                  我们用商城「相关工具」里的接码服务，约 <strong className="font-bold text-slate-900 dark:text-white">¥6.8</strong>。
                  购买前，请先看清是<strong className="font-bold text-slate-900 dark:text-white">现货还是预定</strong>，
                  以及商家<strong className="font-bold text-slate-900 dark:text-white">是否承诺 100% 成功</strong>。
                  接码可能失败，看清商品说明、确认能接受后再决定是否购买。
                </p>
                <Fold summary="查看购买前提醒">
                  <p>1. 先确认库存与等待时间，再看商家的成功率说明。</p>
                  <p>2. 下单后到订单的「宝贝内容」里拿走：临时国外手机号 + 接码链接。</p>
                  <p>3. 手机号填到验证页；验证码 = 把接码链接放到浏览器打开后，中间出现的 6 位数字。</p>
                  <p>4. 若提示失效，换一条链接或重新下单即可，不要反复向同一个号码发送验证码。</p>
                </Fold>
                <p>
                  <strong className="font-bold text-slate-900 dark:text-white">接码是首次验证时的一次性费用，不是月费。</strong>
                  完成首次验证后，在同一台电脑上保持登录，通常可以直接继续使用。
                </p>
                <OutBtn href={SMS_URL}>进入商城 · 相关工具（¥6.8）</OutBtn>
              </div>
            </div>

            <div id="fee3" className="mt-7 scroll-mt-24">
              <h3 className="text-sm font-black tracking-tight text-slate-900 dark:text-white">③ GPT 套餐费用（月付，不自动续费）</h3>
              <div className="mt-2.5 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <p>
                  原装月度大致有 20 / 100 / 200 / 500 美金档。模型智力相同，差别主要是 Token 额度（类似手机流量）。
                  一般初次可用 20 美金（Plus）；要开发智能体、小程序或软件，建议直接上 Pro。
                  本站按官方渠道代为开通，Plus 约 <strong className="font-bold text-slate-900 dark:text-white">¥129 起 / 月</strong>。
                </p>
                <Callout tone="warn">
                  <strong className="font-bold">重要：</strong>Plus 没法直接升级到 Pro。已有朋友先买 Plus 觉得量不够再想升级，
                  就只能再新买一个套餐——所以打算写软件的直接上 Pro，免得到时尴尬。
                </Callout>
                <a
                  href={RECHARGE_URL}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-hyper-orange underline decoration-hyper-orange/40 underline-offset-4 transition hover:decoration-hyper-orange"
                >
                  查看套餐与充值方式
                  <span aria-hidden="true">→</span>
                </a>
              </div>
            </div>

            <p className="mt-7 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              以上就是全部费用情况。接下来进入安装使用流程。
            </p>
          </Card>
          {/* ============================================================
              #flow 总流程
             ============================================================ */}
          <Card id="flow">
            <H2>总流程：正宗 Codex（GPT）安装三步</H2>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {[
                { href: '#s1', n: '（1）网络工具', desc: '先能稳定访问外网' },
                { href: '#s2', n: '（2）GPT 账号注册', desc: '邮箱注册 + 桌面端 + 接码验证' },
                { href: '#s3', n: '（3）GPT 套餐充值', desc: '官方渠道开通进你的账号' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="rounded-xl border border-hyper-lightBorder bg-slate-50/60 p-4 transition hover:border-hyper-orange/50 dark:border-hyper-darkBorder dark:bg-white/[0.02]"
                >
                  <div className="text-sm font-black text-slate-900 dark:text-white">{item.n}</div>
                  <div className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{item.desc}</div>
                </a>
              ))}
            </div>
          </Card>

          {/* ============================================================
              #s1 步骤 1｜网络工具
             ============================================================ */}
          <Card id="s1">
            <H2>步骤 1｜网络工具（先能上网）</H2>

            <H3>为什么要先准备「网络工具」？</H3>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <p>
                你可以把 ChatGPT 理解成一位在海外的助手：你把问题发过去，它再把回答传回来。
                <strong className="font-bold text-slate-900 dark:text-white">所以，光把 App 装到电脑上还不够，电脑还得能连接到它。</strong>
              </p>
              <p>在中国大陆，普通网络通常不能直接使用 ChatGPT。本教程说的「网络工具」，就是帮助电脑连接海外服务的网络工具，可以把它理解成一座桥。</p>
              <p className="font-bold text-slate-900 dark:text-white">简单示意：</p>
              <NetworkDiagram />
              <p>
                <strong className="font-bold text-slate-900 dark:text-white">记住顺序：先连接好「网络工具」，再打开 ChatGPT。</strong>
                即使已经注册账号、购买套餐，网络没有连通，也用不了。
              </p>
              <p>
                网络连通只是第一步，实际使用还受 OpenAI 开放地区的限制（
                <Ext href="https://help.openai.com/en/articles/7947663-chatgpt-and-openai-api-supported-countries-and-territories">
                  官方说明
                </Ext>
                ）。
              </p>
              <p>
                作用：让你能访问全球的信息和网站，比如视频网站（
                <Ext href="https://www.youtube.com/">www.youtube.com</Ext>
                ）和谷歌搜索（
                <Ext href="https://www.google.com/">www.google.com</Ext>
                ）。用过之后记得不要乱发言，只做学习和研究，不要从事非法活动。
              </p>
              <p>
                第一次使用，先完成 <strong className="font-bold text-slate-900 dark:text-white">下载软件、购买套餐和网络配置</strong>
                ；套餐到期前记得续费，否则会连不上外网。
              </p>
            </div>

            <H3 id="s1a">1A. 下载软件和购买流量套餐</H3>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              注册网络工具、下载 Clash 客户端、购买流量套餐到导入订阅，我单独写成了一份带截图的完整教程，照着做即可：
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <Ext href="https://www.gutast.com/blog/claude-home-ip-setup-guide">
                Claude 怎么拿到美国住宅 IP：Webshare 静态住宅 + Clash Verge 全流程配置（2026 版）
              </Ext>
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              这不是我的产品，只是我用着感觉稳定所以分享；你有自己的网络工具、只要不是特别便宜的机场都可以用。
            </p>

          </Card>
          {/* ============================================================
              #s2 步骤 2｜GPT 账号注册
             ============================================================ */}
          <Card id="s2">
            <H2>步骤 2｜GPT 账号注册</H2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              使用网络工具之后，就可以去 GPT 官网注册账号了。账号注册包括两大块（前提都是你已经用了网络工具）：
              ① 用邮箱（或谷歌账号）免费注册网页版；② 安装桌面端并完成国外手机号短信验证（接码）。
            </p>

            <H3 id="s2a">2A. 邮箱 / 账号</H3>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              建议使用 Gmail 或 Outlook；QQ / 163 也可以。最推荐 Gmail，怕麻烦可直接用 QQ 或 163。
              如果有谷歌账号，也可以直接用谷歌账号登录。
            </p>

            <H3 id="s2b">2B. 网页免费注册</H3>
            <Step n={1} title="打开 ChatGPT 注册">
              <p>用你的邮箱去 ChatGPT 注册地址免费注册：打开后点右上角「免费注册」→ 输入邮箱 → 填写邮箱验证码。</p>
              <OutBtn href="https://chatgpt.com/">打开 ChatGPT 注册</OutBtn>
              <Shot
                src="/codex-guide/step-15.webp"
                alt="ChatGPT 首页，右上角红框标出「免费注册」按钮"
                caption="ChatGPT 首页，右上角红框标出「免费注册」按钮。"
              />
              <Shot
                src="/codex-guide/step-16.webp"
                alt="「检查你的收件箱」页面，输入发送到 Gmail 的六位数字验证码"
                caption="「检查你的收件箱」页面，输入发送到 Gmail 的六位数字验证码。"
              />
              <Shot
                src="/codex-guide/step-17.webp"
                alt="注册成功后的 ChatGPT 界面，左下角显示已登录的免费版账号"
                caption="注册成功后的 ChatGPT 界面，左下角显示已登录的免费版账号。"
              />
            </Step>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              注册成功后，网页版 GPT 可以跟你聊天、帮你处理资料，但没法操作你的电脑。要编程、改文件、用 Codex，需要装桌面端。
            </p>

            <H3 id="s2c">2C. 下载桌面端（含 Codex）</H3>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              独立 Codex App 已退役，功能并入 ChatGPT 桌面客户端。可在 ChatGPT 里直接问「我想用 Codex，哪里可以下载」，
              或打开官方下载页安装 Windows / Mac 版。
            </p>
            <div className="mt-3">
              <OutBtn href="https://chatgpt.com/zh-Hans-CN/codex/">打开 Codex / 桌面端下载页</OutBtn>
            </div>
            <div className="mt-3 space-y-3">
              <Shot
                src="/codex-guide/step-18.webp"
                alt="在 ChatGPT 里问「我想用 Codex，哪里可以下载」，回答给出官方下载地址，并介绍桌面版和命令行版两种方式"
                caption="在 ChatGPT 里问「我想用 Codex，哪里可以下载」，回答给出官方下载地址，并介绍桌面版和命令行版两种方式。"
              />
              <Shot
                src="/codex-guide/step-19.webp"
                alt="Codex 官方页面「同一款强大的编程智能体 — 现已入驻 ChatGPT」，有「下载 Windows 版」按钮"
                caption="Codex 官方页面「同一款强大的编程智能体 — 现已入驻 ChatGPT」，有「下载 Windows 版」按钮。"
              />
            </div>

            <H3 id="s2d">2D. 国外手机号短信验证（接码）</H3>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              下载并安装桌面端后，登录时常有短信验证：需要填写手机号码（不是中国大陆手机号），不要用 WhatsApp 验证。
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              说明一下，你的 GPT 账号是跟你的邮箱绑定的（QQ 邮箱、163 邮箱或 Gmail 等），跟你接码验证时填写的国外手机号没有关系；
              那个手机号只是临时一次性验证你所在国家是不是被支持，一般不会有二次验证。
            </p>
            <div className="mt-4">
              <Callout tone="warn">
                <strong className="font-bold">购买接码前，必须先进入本站商城并登录自己的账号（不可跳过）。</strong>
                接码也是在本站商城「相关工具」下单，所以第一次购买前，先按商城提示登录后再下单。
                这里注册的是商城账号，与前面注册的 GPT 账号不是同一个；后面购买 GPT 套餐时，继续用同一个商城账号即可。
              </Callout>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              确认已登录自己的商城账号，并看清库存、等待时间和成功率说明后，再决定是否购买接码服务。价格以商品页面为准。
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              下单后在订单「宝贝内容」里拿走两样东西：临时国外手机号 + 接码链接。手机号填到验证页；
              验证码 = 把接码链接放到浏览器打开后，中间出现的 6 位数字。
            </p>
            <div className="mt-3">
              <OutBtn href={SMS_URL}>进入商城 · 相关工具（¥6.8）</OutBtn>
            </div>
            <div className="mt-3 space-y-3">
              <Shot
                src="/codex-guide/step-20.webp"
                alt="Codex 登录时的电话号码验证页面：选择国家区号（美国 +1），填写电话号码，验证码通过短信发送"
                caption="Codex 登录时的电话号码验证页面：选择国家区号（美国 +1），填写电话号码，验证码通过短信发送。"
              />
              <Shot
                src="/codex-guide/step-21.webp"
                alt="商城 GPT 分类页，左侧红框标出 GPT 分类，红箭头指向实卡接码商品"
                caption="商城 GPT 分类页，左侧红框标出 GPT 分类，红箭头指向「实卡接码」商品（商品价格已打码）。"
              />
              <Shot
                src="/codex-guide/step-22.webp"
                alt="订单查询结果：已付款的实卡接码订单，「宝贝内容」里标出临时国外手机号和接码链接"
                caption="订单查询结果：已付款的实卡接码订单，「宝贝内容」里红箭头标出临时国外手机号和接码链接；验证码就是把这个链接放到浏览器打开后出现的数字。"
              />
              <Shot
                src="/codex-guide/step-23.webp"
                alt="「查看你的手机」页面，输入向 +1 (575) 号码发送的验证码"
                caption="「查看你的手机」页面，输入向 +1 (575) 号码发送的验证码；这个验证码就是把上面的链接放到浏览器地址中打开、中间的 6 个数字。"
              />
            </div>
            <p className="mt-4 text-sm font-bold text-slate-900 dark:text-white">过关标准：桌面端能登录进你的账号。</p>
          </Card>
          {/* ============================================================
              #s3 步骤 3｜GPT 套餐充值
             ============================================================ */}
          <Card id="s3">
            <H2>步骤 3｜GPT 套餐充值</H2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <p>
                因为 GPT 充值需要非中国大陆的信用卡，所以要走代充渠道。本站按官方渠道为你的账号开通套餐：
                付款后直接进你自己的账号，
                <strong className="font-bold text-slate-900 dark:text-white">全程用你自己的账号，不需要提供密码</strong>。
              </p>
              <p>
                GPT 有月度 Plus 20 美金、Pro 100 美金、Pro 200 美金等。差别是用量不同，类似手机流量套餐。
                建议刚开始可用 Plus；但自己编写软件等比较耗费 Token 的可以上 Pro。
                因为 <strong className="font-bold text-slate-900 dark:text-white">Plus 没法直接升级到 Pro</strong>，打算开发软件的直接上 Pro，免得到时候尴尬。
              </p>
              <p>
                注册 GPT 之后会有一个 free 额度，但很少，几乎只能简单聊天，而且高级模型不对 free 用户开放；free 用户只有最低级、智商最低的几个模型，
                几乎不可用来干活。建议直接充 Plus 或 Pro，尤其是想做智能体、小程序和软件类的直接上 Pro。
              </p>
            </div>

            <Step n={1} title="打开本站套餐页，选好档位">
              <p>进入本站充值页，按提示选择 Plus / Pro 等档位。第一次充值建议 Plus，做开发建议 Pro。</p>
              <a
                href={RECHARGE_URL}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-hyper-orange underline decoration-hyper-orange/40 underline-offset-4 transition hover:decoration-hyper-orange"
              >
                查看套餐与充值方式
                <span aria-hidden="true">→</span>
              </a>
            </Step>

            <Step n={2} title="填好 GPT 账号邮箱，完成付款">
              <p>
                下单时填好你要开通的 GPT 账号邮箱，按页面提示付款。整个过程用你自己的账号，
                不需要提供密码，也不需要粘贴任何登录凭证。
              </p>
            </Step>

            <Step n={3} title="回到 ChatGPT 核对套餐已到账">
              <p>付款后一般几分钟到账。回到 ChatGPT，打开左下角账号菜单，确认当前登录账号和订阅套餐已更新为对应档位。</p>
              <Shot
                src="/codex-guide/optimized/gpt-account-plan-1914-bddeb9cd0293.webp"
                alt="ChatGPT 官网账号菜单，红色箭头标注官网地址、当前登录账号与 Pro 套餐位置"
                caption="在 ChatGPT 官网打开账号菜单，可查看当前登录账号和订阅套餐；图中示例为 Pro。点击图片可放大查看。"
              />
              <p className="font-bold text-slate-900 dark:text-white">过关标准：回到 ChatGPT 账号里能看到对应套餐已到账。</p>
            </Step>

            <div className="mt-5">
              <Callout tone="info">
                看不懂页面，或长时间没有到账？可以把当前页面截图发给客服（
                <strong className="font-bold">截图时注意遮盖账号、邮箱等敏感信息</strong>
                ），我们会帮你核对。
                <ContactBtn onClick={() => openModal('教程答疑')}>联系我们</ContactBtn>
              </Callout>
            </div>
          </Card>
          {/* ============================================================
              #done 使用技巧
             ============================================================ */}
          <Card id="done">
            <H2>使用技巧</H2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              下面是安装完成之后，日常使用中最常遇到的 12 个问题与做法。遇到哪个看哪个即可。
            </p>

            <Tip id="network-first" n={1} title="技巧 1：先打开网络工具，再使用 ChatGPT">
              <p>ChatGPT 是海外的在线服务。在中国大陆，由于防火墙等网络限制，很多海外网站无法直接打开，ChatGPT 也通常不能直接访问。</p>
              <p>
                <strong className="font-bold text-slate-900 dark:text-white">网络工具的主要作用，就是帮助电脑访问外网。</strong>
                按前面的教程设置好后，先打开它并连通外网，再使用 ChatGPT。
              </p>
              <NetworkDiagram />
              <p>
                <strong className="font-bold text-slate-900 dark:text-white">先连通外网，再打开 ChatGPT。</strong>
                使用期间，网络工具保持开启。每次使用 ChatGPT 前，都要先打开并连接好节点，再打开 ChatGPT 桌面版 App 或网页版。
              </p>
              <Step n={1} title="先打开网络工具，连接好网络">
                <p>按前面的设置教程启动 Clash Party，选好可用节点。</p>
              </Step>
              <Step n={2} title="打开 ChatGPT 官网，检查能不能访问">
                <p>能正常显示 ChatGPT 首页或登录页面，就说明当前网络能够访问 ChatGPT。</p>
                <OutBtn href="https://chatgpt.com/">打开 ChatGPT 官网，检查连接</OutBtn>
              </Step>
              <Step n={3} title="检查通过后，再使用 ChatGPT">
                <p>打开 ChatGPT 桌面版 App；也可以直接在刚打开的官网上登录，使用网页版。</p>
                <p>
                  <strong className="font-bold text-slate-900 dark:text-white">官网打不开时，先检查网络工具和节点连接。</strong>
                  可以回看 <Ext href="https://www.gutast.com/blog/claude-home-ip-setup-guide">1A 的网络配置教程</Ext>，确认能正常打开官网后再继续。
                </p>
              </Step>
            </Tip>

            <Tip id="plan-refresh-tip" n={2} title="技巧 2｜为什么充值套餐后，Codex 还是显示免费的模型">
              <p>
                已经充值了官方订阅套餐，但 ChatGPT 桌面版 APP（Codex）里仍没有显示对应套餐可用的模型？如果套餐已经到账，
                <strong className="font-bold text-slate-900 dark:text-white">可能是桌面 APP 还没刷新套餐信息。</strong>
                可以先完全退出 APP，再重新打开。
              </p>
              <Shot
                src="/codex-guide/model-list-refresh-20261206.png"
                alt="用户提供的模型选择菜单截图，列表中显示 6 Luna 和 5.6 Luna"
                caption="问题示例：充值后，模型列表仍只显示图中的选项。点击图片可放大查看。"
              />
              <Step n={1} title="完全退出 ChatGPT 桌面版 APP（Codex）">
                <p>选择「退出 / Exit」，确保程序已经退出。不要只关闭聊天窗口或最小化。</p>
              </Step>
              <Step n={2} title="先开启网络工具，确认网络已连通">
                <p>按教程连接好网络，确认可以正常打开 ChatGPT 官网。使用期间保持网络工具运行。</p>
              </Step>
              <Step n={3} title="再打开桌面 APP，重新查看模型列表">
                <p>重新打开 ChatGPT 桌面版 APP（Codex），让它重新加载账号和套餐信息，再检查模型列表是否更新。</p>
              </Step>
              <Callout tone="info">
                重开后仍没有更新？请核对桌面 APP 登录的是否为充值的账号，并确认订阅已到账；仍有问题，可以参考{' '}
                <Ext href="https://help.openai.com/en/articles/20001056-troubleshooting-chatgpt-subscription-access-and-account-changes">
                  官方订阅排查说明
                </Ext>
                ，或 <ContactBtn onClick={() => openModal('教程答疑')}>联系我们</ContactBtn>。
              </Callout>
            </Tip>

            <Tip id="language-tip" n={3} title="技巧 3：把界面设置成简体中文">
              <p>界面是英文也没关系，按下面三步改成简体中文：</p>
              <ol className="space-y-1.5">
                <li className="flex gap-2.5">
                  <span aria-hidden="true" className="text-hyper-orange">1.</span>
                  <span><strong className="font-bold text-slate-900 dark:text-white">打开设置：</strong>点击左下角头像，再点 Settings（设置）。</span>
                </li>
                <li className="flex gap-2.5">
                  <span aria-hidden="true" className="text-hyper-orange">2.</span>
                  <span><strong className="font-bold text-slate-900 dark:text-white">选择简体中文：</strong>进入 General（常规）→ Language（语言）→ 简体中文。</span>
                </li>
                <li className="flex gap-2.5">
                  <span aria-hidden="true" className="text-hyper-orange">3.</span>
                  <span>
                    <strong className="font-bold text-slate-900 dark:text-white">完全退出，再重新打开：</strong>
                    在软件图标的右键菜单里选择 Exit（退出），然后重新打开 ChatGPT / Codex。不要只点窗口右上角的「×」。
                  </span>
                </li>
              </ol>
              <Shot
                src="/codex-guide/optimized/simplified-chinese-setup-1536-86f766ff493f.webp"
                alt="设置简体中文三步图：一、点击头像打开设置；二、常规、语言、简体中文；三、选择 Exit 完全退出并重新打开 Codex"
                caption="照着图中的 ① ② ③ 操作。点击图片可放大查看。"
              />
              <Callout tone="warn">
                <strong className="font-bold">以后每次启动，必须先开网络工具（Clash Party），确认连好外网，再打开 ChatGPT。</strong>
                顺序不能反，使用期间也要保持开启。如果 ChatGPT 已经自动打开了，就先完全退出，等网络连好后再重新打开。
              </Callout>
              <Fold summary="已经设置了中文，为什么有时又变成英文？">
                <p>
                  <strong className="font-bold text-slate-900 dark:text-white">先打开 ChatGPT、后连接网络工具，确实可能遇到这种情况。</strong>
                  App 启动时需要从网上获取一些设置，其中包括是否启用中文等语言。如果当时网络没连上，没拿到这些设置，又没有之前保存的设置可用，
                  界面就可能先显示默认的英文，即使你之前已经选过中文。
                </p>
                <p>所以要先打开网络工具（Clash Party），确认连好外网，再打开 ChatGPT。先把网络接通，让 App 一打开就能正常加载。如果 ChatGPT 随电脑自动启动了，就先完全退出，等网络连好后再重新打开。</p>
              </Fold>
            </Tip>

            <Tip id="remote-computer" n={4} title="技巧 4：人在外面，用手机远程操作自己的电脑">
              <Callout tone="warn">
                <strong className="font-bold">不建议用手机通过 VPN 访问外网或登录 ChatGPT，尤其不要在手机上安装来源不明或不合规的上网工具。</strong>
                更建议在自己的电脑上使用。这里表达的是个人顾虑，手机与电脑的监测程度差异尚未核实。
              </Callout>
              <p>
                人在外面又想使用 GPT，可以通过网易 UU 远程（
                <Ext href="https://uuyc.163.com/download/">官方下载</Ext>
                ）连接自己的电脑。比如家里的电脑已经开着 ChatGPT，你在外面就可以用手机远程操作这台电脑，继续使用电脑上的 GPT。
              </p>
              <ol className="space-y-1.5">
                <li className="flex gap-2.5">
                  <span aria-hidden="true" className="text-hyper-orange">1.</span>
                  <span><strong className="font-bold text-slate-900 dark:text-white">先装好：</strong>在自己的电脑和手机上分别安装网易 UU 远程，按提示登录并完成连接设置。</span>
                </li>
                <li className="flex gap-2.5">
                  <span aria-hidden="true" className="text-hyper-orange">2.</span>
                  <span><strong className="font-bold text-slate-900 dark:text-white">电脑保持在线：</strong>出门前，保持电脑开机、联网，UU 远程正在运行，不要让电脑进入睡眠，并打开电脑上的 ChatGPT。</span>
                </li>
                <li className="flex gap-2.5">
                  <span aria-hidden="true" className="text-hyper-orange">3.</span>
                  <span><strong className="font-bold text-slate-900 dark:text-white">手机连接电脑：</strong>在手机上打开 UU 远程，连接自己的电脑，点击「进入桌面」，就能操作电脑上的 ChatGPT。</span>
                </li>
              </ol>
              <p className="text-xs text-slate-400 dark:text-slate-500">这是使用方式上的建议，不代表电脑或远程连接不会被监测，也不能仅凭系统产地判断安全性。</p>
            </Tip>

            <Tip id="codex-start" n={5} title="技巧 5：ChatGPT、Codex、网页版和 App 怎么选">
              <p>桌面 App 左上角可以切换 <strong className="font-bold text-slate-900 dark:text-white">ChatGPT / Codex</strong>。ChatGPT 中如果有「Chat（聊天）」和「Work（工作）」模式，按下面的任务来选。</p>
              <p className="font-bold text-slate-900 dark:text-white">① 什么任务用 ChatGPT，什么任务用 Codex？</p>
              <RefTable
                head={['你要做什么', '优先选择']}
                rows={[
                  ['问问题、学知识、翻译、写文案、改文章', 'ChatGPT 的聊天模式，适合边聊边改。'],
                  ['生成图片', 'ChatGPT 网页版（见技巧 12）。'],
                  ['查资料、分析数据，做完整报告、表格或 PPT', 'ChatGPT 的 Work 模式，适合直接交付一份成果。'],
                  ['制作或修改网站、小程序，修报错、运行测试', 'Codex，适合围绕项目改文件、运行和检查。'],
                  ['批量处理本地文件，把重复操作做成自动化脚本', 'Codex，先选好要处理的项目文件夹。'],
                ]}
              />
              <p>这是按使用方便推荐：<strong className="font-bold text-slate-900 dark:text-white">Codex 也能做报告、表格和 PPT；ChatGPT 的 Work 也能处理多步任务。</strong></p>
              <p className="font-bold text-slate-900 dark:text-white">② 网页版和桌面 App 有什么区别？</p>
              <RefTable
                head={['入口', '适合怎样用']}
                rows={[
                  ['网页版 ChatGPT', '不用安装，换电脑时也能打开官网使用。适合问答、写作、查资料，也能上传文件后分析、做文档。'],
                  ['桌面版 App', '适合经常使用、处理本地文件和长期项目。在 Work / Codex 中选好本地文件夹、按提示授权后，可以处理其中的文件，并使用可用的桌面工具。'],
                ]}
              />
              <p>
                <strong className="font-bold text-slate-900 dark:text-white">装 App 不代表回答自动更聪明。</strong>
                主要区别是使用入口和可用工具，具体功能以账号和当前版本为准。
                <Ext href="https://help.openai.com/en/articles/20001275-chatgpt-work-and-codex">OpenAI 官方说明</Ext>
              </p>
              <Shot
                src="/codex-guide/step-30.webp"
                alt="ChatGPT 桌面 App 左上角点开「Codex」下拉菜单，可以在 ChatGPT（创建、学习和探索）和 Codex（构建、调试和发布）之间切换"
                caption="ChatGPT 桌面 App 左上角点开「Codex」下拉菜单，可以在 ChatGPT（创建、学习和探索）和 Codex（构建、调试和发布）之间切换。"
              />
            </Tip>

            <Tip id="project-folder" n={6} title="技巧 6：创建项目，把文件放到 D 盘 / E 盘">
              <p>
                准备长期用 Codex 做视频、写程序、整理资料时，建议先在电脑上建一个专门的文件夹，再把它添加为 Codex 的本地项目。
                以后在这个项目里新建聊天，并让 Codex 把生成的文件保存到这里，查找和备份都更方便，也能减少项目文件对 C 盘的占用。
              </p>
              <p><strong className="font-bold text-slate-900 dark:text-white">记住顺序：先建文件夹 → 添加为 Codex 项目 → 进入项目新建聊天。</strong></p>
              <Step n={1} title="在 D 盘或 E 盘新建一个文件夹">
                <p>
                  打开电脑的「文件资源管理器」，进入有足够空间的 D 盘或 E 盘，右键空白处 →「新建」→「文件夹」。
                  例如取名「Codex视频自动剪辑」，完整路径就是 D:\Codex视频自动剪辑。如果用 E 盘，就换成 E:\Codex视频自动剪辑。每项长期工作可以单独建一个文件夹。
                </p>
              </Step>
              <Step n={2} title="左上角切换到 Codex，把文件夹添加为项目">
                <p>
                  打开 ChatGPT 桌面 App，在左上角选择「Codex」。找到左侧「项目」旁的添加入口，打开「创建项目」。
                  填写项目名称，在「源文件夹」中选择「在此电脑上添加文件夹」，点击「添加」，选中刚才在 D 盘或 E 盘建好的文件夹，再点击「创建项目」。
                  不同版本的入口名称可能略有不同，关键是选中这个本地文件夹。
                </p>
                <Shot
                  src="/codex-guide/optimized/codex-project-1964-0faae67dbea6.webp"
                  alt="Codex 左侧项目入口与创建项目窗口：填写项目名称，在源文件夹中添加电脑上的文件夹，再创建项目；个人信息已打码"
                  caption="按图找到「创建项目」和「源文件夹」，选择自己在 D 盘或 E 盘建立的文件夹。点击图片可查看大图。"
                />
              </Step>
              <p><strong className="font-bold text-slate-900 dark:text-white">以后需要干活，就在左侧点开这个项目，再新建聊天。</strong></p>
            </Tip>
            <Tip id="location-tip" n={7} title="技巧 7：不用定位时，建议关闭">
              <p>
                网上有人说，开启定位可能会让 Codex 回答变差。
                <strong className="font-bold text-slate-900 dark:text-white">这个说法真假尚未核实，仅供参考。</strong>
              </p>
              <p>如果平时用不到定位功能，建议关掉：<strong className="font-bold text-slate-900 dark:text-white">设置 → 数据管理（或数据控制）→ 位置 → 关闭</strong>。已经关闭的，就不用再操作。</p>
              <Shot
                src="/codex-guide/optimized/location-tip-879-337731fd6197.webp"
                alt="用户提供的网上截图：数据管理页面红框标出位置设置及关闭按钮，图中文字关于 Codex 表现的说法尚未核实"
                caption="按图找到「数据管理」里的「位置」，点击「关闭」。图中网传说法未核实；点击图片可放大查看。"
              />
            </Tip>

            <Tip id="relay-cleanup" n={8} title="技巧 8：以前用过中转站？先切回官方，必要时再清理">
              <p>
                如果以前在电脑上配置过中转站，旧配置或旧启动器可能仍让 Codex 连接原来的中转服务。
                <strong className="font-bold text-slate-900 dark:text-white">可以先尝试切回官方；切换不了，或仍然连接中转站时，再清理旧配置。</strong>
              </p>
              <p>没有用过中转站的，可以跳过这一部分。</p>
              <p className="font-black text-slate-900 dark:text-white">用 CC Switch 的，先试这个办法</p>
              <ol className="space-y-1.5">
                <li className="flex gap-2.5">
                  <span aria-hidden="true" className="text-hyper-orange">1.</span>
                  <span>打开 CC Switch，选择上方的「Codex」，切换到「OpenAI Official（官方 OpenAI）」。</span>
                </li>
                <li className="flex gap-2.5">
                  <span aria-hidden="true" className="text-hyper-orange">2.</span>
                  <span>完全退出并重新打开 Codex，用自己的 ChatGPT 账号登录。</span>
                </li>
              </ol>
              <p>
                <strong className="font-bold text-slate-900 dark:text-white">成功切回官方后，就不用运行下面的清理工具。</strong>
                如果切换不了，先在 CC Switch 里点击「回到直连」再试。
              </p>
              <Shot
                src="/codex-guide/optimized/ccswitch-official-cb2edcec77a0.webp"
                alt="CC Switch 的 Codex 页面，供应商列表显示 OpenAI Official 官方选项"
                caption="在「Codex」页面找到「OpenAI Official」。已有这一项时，不需要点击右上角的「＋」；不同版本的界面可能稍有不同。点击图片可放大查看。"
              />
              <p className="font-black text-slate-900 dark:text-white">切换不了或仍然走中转站，再按下面清理</p>
              <Step n={1} title="保存工作，退出相关软件">
                <p>先保存正在做的文件，退出 ChatGPT、Codex，以及 CC Switch 等中转切换工具。</p>
              </Step>
              <Step n={2} title="选自己电脑的版本，下载后解压">
                <p>Windows 电脑选 Windows 版，苹果电脑选苹果电脑版。先把压缩包解压，再打开里面的文件。</p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href="/codex-guide/downloads/relay-cleanup-windows-1.2.2-c6b6c21c4933.zip"
                    download
                    className="inline-flex items-center gap-1.5 rounded-lg border border-hyper-orange/40 bg-hyper-orange/[0.06] px-3.5 py-2 text-xs font-bold text-hyper-orange transition hover:bg-hyper-orange/10"
                  >
                    下载 Windows 版（ZIP）
                  </a>
                  <a
                    href="/codex-guide/downloads/relay-cleanup-macos-1.2.3-05ea75ea91eb.zip"
                    download
                    className="inline-flex items-center gap-1.5 rounded-lg border border-hyper-orange/40 bg-hyper-orange/[0.06] px-3.5 py-2 text-xs font-bold text-hyper-orange transition hover:bg-hyper-orange/10"
                  >
                    下载苹果免安装版（ZIP）
                  </a>
                </div>
                <p className="text-xs text-slate-400 dark:text-slate-500">Windows v1.2.2 / 苹果免安装版 v1.2.3 · 下载后请先解压，再运行。</p>
                <Fold summary="首次打开遇到系统提示怎么办？">
                  <p>如果提示「无法验证开发者」或「Apple 无法检查」，确认文件来自本教程后，到「系统设置 → 隐私与安全性」找到本工具，点击「仍要打开」，再确认「打开」。</p>
                  <p>如果提示恶意软件、文件已损坏或仍无法打开，先不要运行，把提示截图发给客服。</p>
                </Fold>
              </Step>
              <Step n={3} title="清理完成后，重新打开官方 App 登录">
                <p>打开官方 ChatGPT / Codex，退出原来的登录状态，再用自己的官方账号登录。不要再打开原来的中转站启动器，也不要重新运行中转站安装包。</p>
                <p>清理报告会保存在电脑上，请自己保管。如果仍然进入中转站，把提示页面截图发给客服，记得先遮住账号、密钥和验证码。</p>
              </Step>
            </Tip>

            <Tip id="voice-input" n={9} title="技巧 9：用语音说清想法，再让 AI 总结确认">
              <p>
                打字时容易只写几句话，把背景和要求省略掉。
                <strong className="font-bold text-slate-900 dark:text-white">建议用语音输入把想法说充分：想到哪儿说到哪儿，不用一开始就组织得很完整。</strong>
                说完后，让 ChatGPT / Codex 帮你整理，再确认它有没有理解对。
              </p>
              <p>推荐用微信输入法的语音输入（<Ext href="https://z.weixin.qq.com/">下载微信输入法（官网）</Ext>）。</p>
              <Step n={1} title="点进聊天输入框，用语音把话变成文字">
                <p>
                  在 ChatGPT / Codex 的输入框里点一下，再按住微信输入法的语音快捷键说话。
                  <strong className="font-bold text-slate-900 dark:text-white">Windows 上，如果快捷键设为「右 Alt」，就是按住空格键右边的 Alt 键，说完松开。</strong>
                  不同版本的快捷键可能不同，以微信输入法设置里的提示为准。内容多可以分几次说，发送前看一眼转写文字，改掉明显的错字。
                </p>
              </Step>
              <Step n={2} title="让它先总结，确认后再动手">
                <p>最后加上下面这句话，核对它的总结；有遗漏就补充，理解错了就纠正。</p>
                <Callout tone="tip">
                  <strong className="font-bold">可以直接这样说：</strong>
                  「先不要开始做。请把我刚才说的内容整理成：我要做什么、具体要求、希望得到什么结果。不清楚的地方先问我，等我确认后再开始。」
                </Callout>
              </Step>
            </Tip>
            <Tip id="common-errors" n={10} title="技巧 10：常见报错与处理方法">
              <p>看到「正在重新连接」时，先点右边的小箭头，看看下面显示哪句英文。</p>
              <p className="font-black text-slate-900 dark:text-white">① 连接超时，先等一会儿</p>
              <p className="rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs text-slate-700 dark:bg-white/[0.05] dark:text-slate-200">
                request timed out
              </p>
              <p>这句话的意思是：这次连接等了太久，还没收到回复。先等一会儿再试，线路有时会自己恢复。</p>
              <p>
                如果反复超时，打开 Clash Party，在「手动切换」里点测速，换一个
                <strong className="font-bold text-slate-900 dark:text-white">显示绿色数字、没有「超时」</strong>
                的节点，再回到聊天里重试。
                <a href="#node-settings" className="font-semibold text-hyper-orange underline underline-offset-4">看技巧 11 的网络配置教程</a>
              </p>
              <Shot
                src="/codex-guide/optimized/reconnect-timeout.webp"
                alt="正在重新连接 5/5，右边小箭头已用红框标出，展开后显示 request timed out"
                caption="图中「正在重新连接 5/5」下方显示 request timed out，表示这次请求超时。点击图片可放大。"
              />
              <p className="font-black text-slate-900 dark:text-white">② 模型容量达到上限，换一个模型</p>
              <p className="rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs text-slate-700 dark:bg-white/[0.05] dark:text-slate-200">
                Selected model is at capacity. Please try a different model.
              </p>
              <p>
                <strong className="font-bold text-slate-900 dark:text-white">意思是：当前模型资源紧张，暂时接不了更多任务，请换一个模型。</strong>
                就像这个模型正在排长队，忙不过来了。
              </p>
              <p>处理方法：打开模型选择菜单，换成列表里另一个可用的模型，再继续刚才的任务。如果换了仍然出现同样的提示，就稍等一会儿再试。</p>
              <Shot
                src="/codex-guide/model-at-capacity-20261126.png"
                alt="正在重新连接旁边的小箭头被红框标出，展开后显示 Selected model is at capacity. Please try a different model."
                caption="点红框里的小箭头查看原因；出现这条英文提示时，先换一个模型再试。点击图片可放大查看。"
              />
            </Tip>

            <Tip id="node-settings" n={11} title="技巧 11：网络节点怎么选（手动与自动）">
              <p>
                「节点」就是访问外网时走的一条线路。想自己选定一条线路，用手动；想省心，让软件帮你选，用自动。
                这一步涉及「规则 + 虚拟网卡」、手动切换、测速、连通检查和自动选择，我把完整流程单独写成了一份带截图的教程：
              </p>
              <Ext href="https://www.gutast.com/blog/claude-home-ip-setup-guide">
                Claude 怎么拿到美国住宅 IP：Webshare 静态住宅 + Clash Verge 全流程配置（2026 版）
              </Ext>
            </Tip>

            <Tip id="web-image-tip" n={12} title="技巧 12｜只想生成图片？直接用 ChatGPT 网页版">
              <p>
                如果你只是想生成图片，比如做一张商品主图或海报，建议直接在浏览器里打开 ChatGPT 官网。
                按我的使用体验，只做图时，ChatGPT 网页版一般比 Codex 出图更快。
              </p>
              <p>登录后，在对话框里说清楚你想画什么就行，不用专门安装桌面 App，也不用打开 Codex。</p>
              <OutBtn href="https://chatgpt.com/">打开 ChatGPT 网页版</OutBtn>
            </Tip>
          </Card>

          {/* ============================================================
              #note 特别说明
             ============================================================ */}
          <Card id="note">
            <H2>特别说明（请认真看）</H2>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <p>
                网络工具不是本站的产品，我们只是把一份能照着做的教程整理出来分享，方便更多人少走弯路。
              </p>
              <p>
                用上 ChatGPT / Codex 之后，尽量不要到处张扬，把它当作学习和科研的工具，安静地用就好。
              </p>
              <p>
                到了外面世界，也请谨言慎行。尤其是有些 GPT 套餐用户是公职人员，更要谨慎：自己用没有问题，
                到处说反而可能给自己添麻烦。
              </p>
              <p>
                低调一点，用来提高自己的生产力就好。好好学习、认真做事，把时间花在真正有价值的地方。
              </p>
              <p>
                <strong className="font-bold text-slate-900 dark:text-white">再次强调：</strong>
                网络工具不是本站的产品，用上之后出去不要乱发言；好好学习，用它提高自己的生产力。
              </p>
            </div>
          </Card>

          {/* ============================================================
              #faq 常见问题
             ============================================================ */}
          <Card id="faq">
            <H2>常见问题</H2>
            <div className="mt-4 space-y-3">
              {PAGE_FAQ.map((item) => (
                <Fold key={item.q} summary={item.q}>
                  <p>{item.a}</p>
                </Fold>
              ))}
            </div>
            <p className="mt-6 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              还有别的问题？可以 <ContactBtn onClick={() => openModal('教程答疑')}>联系我们</ContactBtn>
              ，我们会根据大家的反馈继续补充这份教程。
            </p>
          </Card>
        </div>
      </div>

      {/* Minimal footer: one link back to the main site (mirrors /claude-ip). */}
      <footer className="mt-12 border-t border-hyper-lightBorder py-8 text-xs text-slate-400 dark:border-hyper-darkBorder">
        <div className="flex flex-wrap items-center justify-center gap-2 px-6">
          <span>© 2026 Gutast AI</span>
          <span aria-hidden="true">·</span>
          <a href="https://www.gutast.com" className="font-semibold transition hover:text-hyper-orange">
            访问官网
          </a>
        </div>
      </footer>
    </AppShell>
  );
}
