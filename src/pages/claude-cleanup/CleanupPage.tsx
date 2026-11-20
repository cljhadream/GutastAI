import AppShell, { useOpenWechatModal, WechatIcon } from '../../shared/AppShell';

const repo = 'https://github.com/cljhadream/cleanup-claude';
const fixture = repo + '/blob/56c022fe9d79a19e892f8fff8b26d96d889038d2/tests/test_local_cleanup.py#L65-L81';
const link = 'font-semibold underline decoration-orange-400 underline-offset-4';

function Guide() {
  const consult = useOpenWechatModal();
  return (
    <main className="mx-auto max-w-6xl px-5 pb-24 pt-10 sm:px-8 lg:pt-16">
      <nav aria-label="面包屑" className="mb-8 text-sm"><a href="/">Gutast AI</a> ／ 开源工具</nav>
      <section className="grid items-center gap-8 lg:grid-cols-2">
        <div>
          <p className="mb-3 font-mono text-sm text-orange-700 dark:text-orange-300">cleanup-claude</p>
          <h1 className="text-4xl font-black leading-tight sm:text-5xl">Claude Code 与 Desktop 本地清理指南</h1>
          <p className="my-5 text-lg leading-8">换电脑或停用账号时，先查清哪些缓存可以移走，哪些会话需要保留。Windows 和 macOS 都可以从一次只读检查开始。</p>
          <a href="#audit" className="inline-block rounded-xl bg-orange-700 px-5 py-3 font-bold text-white">开始只读检查</a>
          <a href={repo} className={'ml-5 ' + link}>GitHub 源码</a>
        </div>
        <figure className="rounded-2xl bg-slate-950 p-6 text-slate-100 shadow-xl sm:p-8">
          <figcaption className="border-b border-slate-700 pb-4 font-semibold">检查清单示例 · macOS 测试用例</figcaption>
          <dl className="space-y-5 py-5 font-mono text-sm">
            <div><dt className="text-orange-300">列入清理计划</dt><dd className="mt-1">~/.claude/cache/</dd></div>
            <div><dt className="text-emerald-300">保留会话文件</dt><dd className="mt-1 break-all">~/.claude/projects/history.jsonl</dd></div>
          </dl>
          <a className="text-sm text-slate-300 underline" href={fixture}>查看这两项在源码中的断言</a>
        </figure>
      </section>
      <section id="audit" className="mt-14 scroll-mt-24 border-t border-slate-400/30 pt-8">
        <h2 className="text-2xl font-bold">在自己的电脑上生成检查清单</h2>
        <p className="my-4 leading-8">先<a className={link} href={repo + '/archive/refs/heads/main.zip'}>下载源码 ZIP</a> 并解压。在含有 scripts 文件夹的项目目录打开终端，使用 Python 3.10 或更新版本运行对应命令。</p>
        <div className="grid gap-4 md:grid-cols-2">{[
          ['Windows · PowerShell', 'py -3 scripts/local_cleanup.py audit'],
          ['macOS · 终端', 'python3 scripts/local_cleanup.py audit'],
        ].map(([platform, command]) => <div key={platform} className="rounded-xl bg-slate-900 p-5 text-white">
          <h3 className="mb-3 text-sm font-semibold text-slate-300">{platform}</h3>
          <code className="break-all text-sm text-emerald-200">{command}</code>
        </div>)}</div>
        <p className="mt-4 leading-8">audit 只盘点本地数据。逐项核对路径，特别留意 Desktop 持久数据中的 Cowork 会话和附件。需要执行清理时，按<a className={link} href={repo + '/blob/main/使用说明.md'}>完整说明</a>核对备份位置并确认计划。</p>
      </section>
      <section id="kyc" className="scroll-mt-24 my-10 rounded-2xl border border-emerald-600/40 bg-emerald-500/10 p-6 sm:flex sm:items-center sm:justify-between sm:gap-8">
        <div><h2 className="text-2xl font-bold">遇到 Claude KYC 身份认证？</h2><p className="my-3">需要 KYC 认证协助？联系客服了解办理流程。认证失败，全额退还本次 KYC 服务费。</p></div>
        <button className="flex shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 font-bold text-white" onClick={() => consult('KYC 认证咨询')}><WechatIcon className="h-5 w-5"/>联系 KYC 客服</button>
      </section>
      <section className="space-y-4 leading-8"><h2 className="text-2xl font-bold">账号状态与工具来源</h2>
        <p>清理只影响电脑上的数据。账号停用后可查看<a className={link} href="/blog/claude-new-account-ban-appeal">申诉指南</a>；排查连接问题可使用<a className={link} href="/claude-ip">浏览器出口 IP 检测</a>。</p>
        <p>Gutast AI 整理本指南。工具适用范围与上游许可见<a className={link} href={repo + '/blob/main/references/sources.md'}>项目来源说明</a>。</p>
      </section>
    </main>
  );
}

export default function CleanupPage() {
  return <AppShell currentPage="claude-cleanup"><Guide /></AppShell>;
}
