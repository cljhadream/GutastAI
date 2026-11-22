import AppShell, { useOpenWechatModal, WechatIcon } from '../../shared/AppShell';

const repo = 'https://github.com/cljhadream/cleanup-claude';
const fixture = repo + '/blob/56c022fe9d79a19e892f8fff8b26d96d889038d2/tests/test_local_cleanup.py#L65-L81';
const link = 'font-semibold underline decoration-orange-400 underline-offset-4';

// Trace categories a banned account leaves behind on the local machine.
// Paths are examples only; the audit output is the source of truth.
const traces: Array<[string, string]> = [
  ['登录凭据', 'OAuth token 与凭据文件（如 ~/.claude/.credentials.json）'],
  ['会话历史', '~/.claude/projects/ 下的对话与项目记录'],
  ['缓存与遥测', '~/.claude/cache/ 等运行时数据'],
  ['Desktop 持久数据', 'Cowork 会话与附件等本地存储'],
];

function Guide() {
  const consult = useOpenWechatModal();
  return (
    <main className="mx-auto max-w-6xl px-5 pb-24 pt-10 sm:px-8 lg:pt-16">
      <nav aria-label="面包屑" className="mb-8 text-sm"><a href="/">Gutast AI</a> ／ 开源工具</nav>
      <section className="grid items-center gap-8 lg:grid-cols-2">
        <div>
          <p className="mb-3 font-mono text-sm text-orange-700 dark:text-orange-300">cleanup-claude · 开源</p>
          <h1 className="text-4xl font-black leading-tight sm:text-5xl">Claude 封号后，清理本地环境再换新号</h1>
          <p className="my-5 text-lg leading-8">被封的账号会在这台电脑留下登录凭据、会话历史和缓存。cleanup-claude 先只读盘点 Claude Code 与 Desktop 的本地痕迹，你逐项核对后再清理，避免旧号残留与新账号产生关联。Windows 和 macOS 均可运行。</p>
          <a href="#audit" className="inline-block rounded-xl bg-orange-700 px-5 py-3 font-bold text-white">开始只读检查</a>
          <a href="#why" className={'ml-5 ' + link}>为什么要清理？</a>
          <a href={repo} className={'ml-5 ' + link}>GitHub 源码</a>
        </div>
        <figure className="rounded-2xl bg-slate-950 p-6 text-slate-100 shadow-xl sm:p-8">
          <figcaption className="border-b border-slate-700 pb-4 font-semibold">换新号前的检查清单示例 · macOS 测试用例</figcaption>
          <dl className="space-y-5 py-5 font-mono text-sm">
            <div><dt className="text-orange-300">列入清理计划</dt><dd className="mt-1">~/.claude/cache/</dd></div>
            <div><dt className="text-emerald-300">保留会话文件</dt><dd className="mt-1 break-all">~/.claude/projects/history.jsonl</dd></div>
          </dl>
          <a className="text-sm text-slate-300 underline" href={fixture}>查看这两项在源码中的断言</a>
        </figure>
      </section>
      <section id="why" className="mt-14 scroll-mt-24 border-t border-slate-400/30 pt-8">
        <h2 className="text-2xl font-bold">为什么封号后要清理本地环境？</h2>
        <p className="my-4 leading-8">封号只针对账号，不针对电脑。换新号登录后，本机残留的旧号数据可能把两个账号关联到同一台设备，成为新号触发风控的隐患。cleanup-claude 负责把这些痕迹找出来：先只读盘点，再由你逐项确认后清理。</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {traces.map(([title, desc]) => <div key={title} className="rounded-xl border border-slate-400/40 p-5">
            <h3 className="font-bold">{title}</h3>
            <p className="mt-2 break-all font-mono text-sm leading-6 text-slate-600 dark:text-slate-300">{desc}</p>
          </div>)}
        </div>
        <p className="mt-4 text-sm leading-7 text-slate-600 dark:text-slate-300">示例路径以 audit 输出为准。工具只处理你确认过的路径，不会触碰代码仓库与工作目录；浏览器里的 claude.ai 登录状态建议退出登录或手动清除。</p>
      </section>
      <section id="audit" className="mt-14 scroll-mt-24 border-t border-slate-400/30 pt-8">
        <h2 className="text-2xl font-bold">换新号前，三步清理本机</h2>
        <p className="my-4 leading-8">只读盘点 → 备份保留项 → 确认清理。先<a className={link} href={repo + '/archive/refs/heads/main.zip'}>下载源码 ZIP</a> 并解压，在含有 scripts 文件夹的项目目录打开终端，使用 Python 3.10 或更新版本运行对应命令，生成检查清单：</p>
        <div className="grid gap-4 md:grid-cols-2">{[
          ['Windows · PowerShell', 'py -3 scripts/local_cleanup.py audit'],
          ['macOS · 终端', 'python3 scripts/local_cleanup.py audit'],
        ].map(([platform, command]) => <div key={platform} className="rounded-xl bg-slate-900 p-5 text-white">
          <h3 className="mb-3 text-sm font-semibold text-slate-300">{platform}</h3>
          <code className="break-all text-sm text-emerald-200">{command}</code>
        </div>)}</div>
        <p className="mt-4 leading-8">audit 只盘点、不删除。逐项核对路径，特别留意 Desktop 持久数据中的 Cowork 会话和附件——它们往往绑定旧账号。确认要保留的项并做好备份后，按<a className={link} href={repo + '/blob/main/使用说明.md'}>完整说明</a>执行清理；重新登录新号前，建议先用<a className={link} href="/claude-ip">浏览器出口 IP 检测</a>确认网络环境。</p>
      </section>
      <section id="kyc" className="scroll-mt-24 my-10 rounded-2xl border border-emerald-600/40 bg-emerald-500/10 p-6 sm:flex sm:items-center sm:justify-between sm:gap-8">
        <div><h2 className="text-2xl font-bold">遇到 Claude KYC 身份认证？</h2><p className="my-3">需要 KYC 认证协助？联系客服了解办理流程。认证失败，全额退还本次 KYC 服务费。</p></div>
        <button className="flex shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 font-bold text-white" onClick={() => consult('KYC 认证咨询')}><WechatIcon className="h-5 w-5"/>联系 KYC 客服</button>
      </section>
      <section className="space-y-4 leading-8"><h2 className="text-2xl font-bold">清理边界与账号状态</h2>
        <p>清理只作用于电脑上的数据：它不会改变账号状态，也无法解封账号。被封账号如需申诉，可查看<a className={link} href="/blog/claude-new-account-ban-appeal">申诉指南</a>。</p>
        <p>本地清理的目标，是让新账号在干净环境中登录使用——清掉旧号在本机的残留、确认出口 IP，减少新旧账号被关联的风控点。</p>
      </section>
    </main>
  );
}

export default function CleanupPage() {
  return <AppShell currentPage="claude-cleanup"><Guide /></AppShell>;
}
