import AppShell, { useOpenWechatModal, WechatIcon } from '../../shared/AppShell';
import {
  ANTIGRAVITY_FAQ,
  ANTIGRAVITY_NOTES,
  ANTIGRAVITY_PLANS,
  SHOP_URL,
} from '../../shared/data';

// Prices carry cents (e.g. ¥136.25), so render two decimals for consistency.
const fmtPrice = (n: number) => n.toFixed(2);

/**
 * Antigravity (反重力) recharge landing page ("/antigravity"): Google AI Pro /
 * Ultra monthly-card recharge that unlocks Antigravity usage quotas. Single H1
 * topic so this URL ranks for "Antigravity 充值 / 反重力 额度" queries.
 */
export default function AntigravityPage() {
  const openModal = useOpenWechatModal();

  return (
    <AppShell currentPage="antigravity">
      {/* ================= Hero ================= */}
      <section className="relative mx-auto max-w-4xl px-6 pb-10 pt-14 text-center">
        {/* Capability badges */}
        <div className="mb-8 flex flex-wrap items-center justify-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/20 bg-sky-500/10 px-4 py-2 font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-sky-500" />
            iOS 官方渠道 · 卡密直充 / 顾问代办
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            质保订阅 30 天 · 官方商城可直购
          </div>
        </div>

        {/* Single-topic H1: this page targets "反重力 / Antigravity 代充" queries */}
        <h1 className="mb-3 text-4xl font-black leading-[1.15] tracking-tight md:text-6xl">
          <span className="xa-gradient-text bg-gradient-to-r from-sky-500 via-cyan-400 to-hyper-violet bg-clip-text text-transparent">
            反重力 Antigravity 官方代充
          </span>
        </h1>

        {/* Subtitle */}
        <p className="mx-auto mb-8 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300 md:text-lg">
          Google AI Pro <strong className="font-bold font-mono text-hyper-orange">¥136.25</strong> /月、AI Ultra 5x{' '}
          <strong className="font-bold font-mono text-hyper-orange">¥576 起</strong>
          ，iOS 官方渠道月卡——开通后用同一 Google 账号即可解锁 Antigravity 与 Gemini 高级额度，卡密直充或顾问
          <strong className="font-bold text-slate-900 underline decoration-hyper-orange dark:text-white">全程代办</strong>
          ，官网商城下单或加客服咨询均可。
        </p>

        {/* Price highlight */}
        <div className="mb-8 inline-flex items-baseline gap-2 rounded-2xl border border-hyper-lightBorder bg-hyper-lightCard/60 px-6 py-3 shadow-sm backdrop-blur-md dark:border-hyper-darkBorder dark:bg-hyper-darkCard/60">
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400">套餐起价仅</span>
          <span className="font-mono text-4xl font-black text-hyper-orange">¥{fmtPrice(136.25)}</span>
        </div>

        {/* Primary CTA row: consult the WeChat consultant, or buy on the mall */}
        <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
          <button
            type="button"
            onClick={() => openModal('反重力 Antigravity 代充')}
            className="xa-btn-ignite-wechat flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-wechat to-wechat-dark px-8 py-4 text-base font-bold text-white shadow-glow-wechat active:scale-95 sm:w-auto"
          >
            <WechatIcon className="h-6 w-6" />
            <span>咨询 Antigravity 套餐</span>
            <span className="rounded-md bg-black/20 px-2 py-0.5 font-mono text-xs opacity-90">Pro ¥136.25/月起</span>
          </button>

          <a
            href={SHOP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-sky-500 to-hyper-violet px-8 py-4 text-base font-bold text-white shadow-lg active:scale-95 sm:w-auto"
          >
            <span>前往官方商城选购</span>
            <span className="rounded-md bg-black/20 px-2 py-0.5 font-mono text-xs opacity-90">支付宝 / 微信支付</span>
          </a>
        </div>

        <a
          href="#plans"
          className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-slate-400 transition hover:text-sky-500 dark:text-slate-500"
        >
          或先看两档价格与额度 ↓
        </a>
      </section>

      {/* ================= What is Antigravity ================= */}
      <section className="mx-auto max-w-5xl px-6 pb-4">
        <div className="overflow-hidden rounded-3xl border border-hyper-lightBorder bg-hyper-lightCard p-8 shadow-sm dark:border-hyper-darkBorder dark:bg-hyper-darkCard md:p-10">
          <div className="mb-8 text-center">
            <span className="mb-3 inline-flex items-center gap-2 rounded-md border border-sky-500/30 bg-sky-500/10 px-3 py-1 font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-sky-500" />
              ANTIGRAVITY 是什么
            </span>
            <h2 className="mb-3 text-2xl font-black tracking-tight md:text-3xl">
              更高额度，来自 Google AI Pro / Ultra 订阅
            </h2>
            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Antigravity 是 Google 推出的智能体（Agent）编程 IDE，能自主改代码、跑命令、看结果。更高的使用额度随 Google AI
              Pro / Ultra 订阅一起提供，因此开通订阅即可用同一 Google 账号解锁对应额度。
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-hyper-lightBorder bg-slate-50/60 p-6 dark:border-hyper-darkBorder dark:bg-white/[0.02]">
              <h3 className="mb-2 text-base font-black text-sky-600 dark:text-sky-400">Pro · 日常够用</h3>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                <li>✓ 20 美元官方正价月卡</li>
                <li>✓ 含 Antigravity 与 Gemini 高级模型额度</li>
                <li>✓ 卡密直充，即买即用</li>
              </ul>
            </div>
            <div className="rounded-2xl border-2 border-sky-500/40 bg-sky-500/[0.06] p-6 shadow-sm">
              <h3 className="mb-2 text-base font-black text-sky-600 dark:text-sky-400">Ultra 5x · 重度专属</h3>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <li>✓ 100 美元月卡，额度更高</li>
                <li>✓ 卡密直充或顾问人工代办二选一</li>
                <li>✓ 复杂 Agent 任务更从容</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-hyper-lightBorder bg-slate-50/60 p-6 dark:border-hyper-darkBorder dark:bg-white/[0.02]">
              <h3 className="mb-2 text-base font-black text-sky-600 dark:text-sky-400">官方渠道 · 稳定</h3>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                <li>✓ iOS 官方渠道月卡，非共享 / 中转</li>
                <li>✓ 额度生效在您自己的 Google 账号</li>
                <li>✓ 质保订阅 30 天，公司客户可开票</li>
              </ul>
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
            具体模型可用范围与额度以您账号内的计划页面为准。
          </p>
        </div>
      </section>

      {/* ================= Plans ================= */}
      <section
        id="plans"
        className="relative mx-auto max-w-5xl scroll-mt-24 overflow-hidden rounded-3xl border border-sky-500/30 bg-hyper-lightCard px-6 pb-10 shadow-glow-card dark:border-hyper-darkBorder dark:bg-hyper-darkCard md:px-10"
      >
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-500 via-cyan-400 to-hyper-violet" />

        {/* Section header */}
        <div className="mb-8 max-w-3xl pt-10">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              iOS 官方渠道 · 非共享 / 黑卡通道
            </span>
            <span className="rounded-md border border-hyper-lightBorder px-3 py-1 font-mono text-xs text-slate-500 dark:border-hyper-darkBorder dark:text-slate-400">
              Google AI Pro / AI Ultra 5x
            </span>
          </div>
          <h2 className="mb-3 text-2xl font-black tracking-tight md:text-3xl">
            两档套餐 · <span className="font-mono text-sky-600 dark:text-sky-400">明码标价</span>
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            按用量选档：日常对话与轻量编程选 Google AI Pro；重度 Agent 编程选 Google AI Ultra 5x，卡密直充即时或人工代充均可，官方渠道月卡，质保订阅 30 天。
          </p>
        </div>

        {/* Plan cards: sky accent, mirrors the sibling pricing layouts. */}
        <div className="mb-8 grid gap-6 md:grid-cols-2">
          {ANTIGRAVITY_PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`relative flex flex-col justify-between rounded-3xl bg-slate-50/60 p-7 transition duration-300 dark:bg-white/[0.02] ${
                plan.featured
                  ? 'border-2 border-sky-500 shadow-glow-card'
                  : 'group border border-hyper-lightBorder hover:border-sky-500/50 dark:border-hyper-darkBorder'
              }`}
            >
              {plan.badge && (
                <div className="absolute -top-3.5 right-6 rounded-full bg-gradient-to-r from-sky-500 to-hyper-violet px-3 py-1 font-mono text-[11px] font-black uppercase tracking-wider text-white shadow-md">
                  {plan.badge}
                </div>
              )}
              <div>
                <div className={`mb-2 font-mono text-xs uppercase tracking-wider ${plan.featured ? 'font-bold text-sky-600 dark:text-sky-400' : 'text-slate-400'}`}>
                  {plan.label}
                </div>
                <h3 className={`text-xl transition ${plan.featured ? 'font-black' : 'font-bold group-hover:text-sky-600 dark:group-hover:text-sky-400'}`}>
                  {plan.name}
                </h3>
                {/* Price block: SKU rows when `options` exist, single price otherwise */}
                {plan.options ? (
                  <div className="mb-3 mt-4 space-y-2">
                    {plan.options.map((opt) => (
                      <div
                        key={opt.name}
                        className="flex items-center justify-between gap-2 rounded-xl border border-hyper-lightBorder bg-white/60 px-3 py-2 dark:border-hyper-darkBorder dark:bg-white/[0.03]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white">{opt.name}</div>
                          <div className="text-[11px] leading-snug text-slate-400">{opt.desc}</div>
                        </div>
                        <span className={`shrink-0 font-mono text-lg font-black ${plan.featured ? 'text-sky-600 dark:text-sky-400' : ''}`}>
                          ¥{fmtPrice(opt.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mb-3 mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className={`font-mono text-4xl font-black tracking-tight ${plan.featured ? 'text-sky-600 dark:text-sky-400' : ''}`}>
                      ¥{fmtPrice(plan.price)}
                    </span>
                    <span className="text-xs font-normal text-slate-400">/ 月</span>
                    {plan.note && (
                      <span className="rounded-md bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400">
                        {plan.note}
                      </span>
                    )}
                  </div>
                )}
                {plan.desc && (
                  <p className="mb-6 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{plan.desc}</p>
                )}
              </div>
              {plan.featured ? (
                <button
                  type="button"
                  onClick={() => openModal(plan.service)}
                  className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-hyper-violet py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:from-hyper-violet hover:to-sky-500 active:scale-95"
                >
                  ⚡ {plan.cta}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openModal(plan.service)}
                  className="w-full rounded-xl border-2 border-slate-200 py-3 text-sm font-bold shadow-sm transition hover:border-sky-500 hover:text-sky-600 active:scale-95 dark:border-slate-800 dark:hover:text-sky-400"
                >
                  {plan.cta}
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Warranty & channel notices */}
        <div className="grid gap-4 sm:grid-cols-2">
          {ANTIGRAVITY_NOTES.map((note) => (
            <div
              key={note.title}
              className="rounded-2xl border border-hyper-lightBorder bg-slate-50/60 p-5 dark:border-hyper-darkBorder dark:bg-white/[0.02]"
            >
              <div className="mb-2 flex items-center gap-2">
                <span>{note.icon}</span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">{note.title}</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{note.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ================= FAQ (page-scoped) ================= */}
      <section className="mx-auto max-w-3xl px-6 py-16">
        <div className="mb-8 text-center">
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-sky-500">FAQ</span>
          <h2 className="mt-1 text-3xl font-extrabold tracking-tight">办理前常见问题</h2>
        </div>
        <div className="grid gap-4">
          {ANTIGRAVITY_FAQ.map((item) => (
            <details
              key={item.q}
              className="group rounded-2xl border border-hyper-lightBorder bg-hyper-lightCard px-6 py-4 shadow-sm transition open:border-sky-500/40 dark:border-hyper-darkBorder dark:bg-hyper-darkCard"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-slate-900 dark:text-white [&::-webkit-details-marker]:hidden">
                {item.q}
                <span className="font-mono text-lg text-sky-500 transition group-open:rotate-45">＋</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ================= Cross-link to sibling landing pages ================= */}
      <section className="mx-auto grid max-w-3xl gap-4 px-6 pb-16 sm:grid-cols-2">
        <a
          href="/chatgpt-plus"
          className="group relative block overflow-hidden rounded-3xl border border-hyper-orange/30 bg-gradient-to-br from-hyper-lightCard via-hyper-lightCard to-hyper-orange/5 p-7 shadow-sm transition hover:-translate-y-1 hover:border-hyper-orange dark:from-hyper-darkCard dark:via-hyper-darkCard dark:to-hyper-orange/10"
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-hyper-orange via-hyper-amber to-hyper-violet" />
          <div className="mb-1 font-mono text-xs font-bold uppercase tracking-widest text-hyper-orange">ALSO AVAILABLE</div>
          <h2 className="text-lg font-black tracking-tight">ChatGPT Plus / Codex 官方充值 · ¥129 起</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            自有账号零密码办理，附充值实录视频与防坑对比，附数电发票。
          </p>
        </a>
        <a
          href="/claude-code"
          className="group relative block overflow-hidden rounded-3xl border border-hyper-indigo/30 bg-gradient-to-br from-hyper-lightCard via-hyper-lightCard to-hyper-indigo/5 p-7 shadow-sm transition hover:-translate-y-1 hover:border-hyper-indigo dark:from-hyper-darkCard dark:via-hyper-darkCard dark:to-hyper-indigo/10"
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-hyper-indigo via-hyper-violet to-hyper-orange" />
          <div className="mb-1 font-mono text-xs font-bold uppercase tracking-widest text-hyper-indigo dark:text-indigo-400">
            ALSO AVAILABLE
          </div>
          <h2 className="text-lg font-black tracking-tight">Claude Pro / Max 会员代充 · ¥158 起</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            官方渠道正规充值，中转之外的稳定方案，已有会员可补差价升级。
          </p>
        </a>
      </section>

      {/* ================= Bottom CTA ================= */}
      <section className="mx-auto max-w-4xl px-6 pb-20">
        <div className="relative overflow-hidden rounded-3xl border border-sky-500/30 bg-gradient-to-r from-sky-500/10 via-transparent to-hyper-violet/10 p-10 text-center">
          <h2 className="mb-2 text-2xl font-black tracking-tight">开通反重力 Antigravity 额度</h2>
          <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">
            官网商城下单，或添加企微顾问咨询下单；卡密档直充，人工档顾问全程代办。
          </p>
          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
            <button
              type="button"
              onClick={() => openModal('反重力 Antigravity 代充')}
              className="xa-btn-ignite-wechat inline-flex items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-wechat to-wechat-dark px-8 py-4 text-base font-bold text-white shadow-glow-wechat active:scale-95"
            >
              <WechatIcon className="h-6 w-6" />
              <span>加客服咨询下单</span>
              <span className="rounded-md bg-black/20 px-2 py-0.5 font-mono text-xs opacity-90">顾问秒回 →</span>
            </button>

            <a
              href={SHOP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-3 rounded-2xl border border-sky-500/50 bg-sky-500/10 px-8 py-4 text-base font-bold text-sky-600 transition hover:bg-sky-500/20 active:scale-95 dark:text-sky-400"
            >
              <span>官网商城直接下单</span>
              <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-mono text-xs">安全可退 →</span>
            </a>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
