# Gutast AI (gutast.com) 部署指南

**文档状态：** 已实施 V1.0（SEO P0/P1 优化：构建时预渲染、robots/sitemap、JSON-LD、社交分享图、FAQ）；V1.1 新增 Claude IP 风险检测（`/claude-ip` + `/api/ip/*` Pages Function，含密钥与 WAF 配置）；V1.2 更新构建自检命令（多页面预渲染断言）；V1.3 新增 canonical 一致性重写（`public/_redirects`）与 Bing IndexNow 即时提交（`npm run indexnow`）；V1.4 修复 Rollup 4 预渲染快照丢失（`prerenderSnapshotWriteback` 插件，见第 1 节）；V1.5 新增 Bing 站点认证文件与 IndexNow 密钥的托管规范、首次配置与更换流程（见第 5.1 节）；V1.6 **落地页输出平面化**（`dist/<route>.html`，根因与推导见第 1、7 节；第 7 节的 200 rewrite 方案已废弃）并下架 Claude Max 成品号页面（`/claude-max` 301 → `/claude-code`，见第 7 节）
**更新日期：** 2026年11月30日
**部署目标：** https://www.gutast.com/
**关联变更集：** `openspec/changes/seo-p0-p1-optimization/` · `openspec/changes/claude-risk-check/`

## 1. 构建与预渲染

本项目为 React 18 + Vite 5 多页应用（`/`、`/chatgpt-plus`、`/claude-code`、`/faq`、`/claude-ip`），通过 `@prerenderer/rollup-plugin` + Puppeteer 在**构建时**将各页面完整渲染 DOM 快照进对应 `dist/<route>.html`（V1.6 起为**平面文件**，不再有 `<route>/index.html` 目录结构），爬虫无需执行 JavaScript 即可抓取标题、H1、定价、对比表、流程与 FAQ。

- **为什么必须平面输出（V1.6 根因）**：Cloudflare Pages 对「目录 + index.html」形式的资产，无斜杠请求会被平台隐式 **308 重定向**到带斜杠形式，且该隐式跳转**优先于** `_redirects` 的 200 rewrite（V1.3 方案因此失效）；而「平面 `<route>.html`」资产的无斜杠请求由平台 pretty-URL 直接返回 200，与 canonical 无斜杠形式天然一致。因此：
  - 每个落地页模板必须是根目录平面文件 `<route>.html`（不再是 `<route>/index.html`），并加入 `vite.config.ts` 的 `rollupOptions.input`；
  - 预渲染插件的 `urlModifier` 把插件默认解析出的 `<route>/index.html` bundle key 映射回 `<route>.html`（否则插件 catch-all 找不到该 key，会回退渲染**首页**——表现为所有快照字节数相同且 `<title>` 全是首页标题，构建必查此项）；
  - 预渲染 `postProcess` 中将 `renderedRoute.outputPath` 设为平面路径，避免插件默认 emit `<route>/index.html` 目录残留（残留一旦部署即退回 308 问题）；
  - dev 环境由 `landingPageIndexes` 中间件把无斜杠 URL 映射到平面模板（`appType: 'mpa'` 关闭 SPA fallback，防止开发时误渲染首页）。

```bash
npm ci
npm run build    # tsc && vite build（预渲染已内置于 vite build 生命周期）
```

- 渲染完成信号：`src/App.tsx` 首次 commit 后 `document.dispatchEvent(new Event('render-event'))`，`vite.config.ts` 的 `rendererOptions.renderAfterDocumentEvent` 监听同一事件。
- 快照写入保障（V1.4）：Rollup 4 对 bundle 中**已存在同名文件**的重复 asset emit 会静默丢弃新内容（只合并元数据），导致各落地页快照被模板空壳顶替（仅首页因插件先 delete 而幸免）。`vite.config.ts` 的 `prerenderSnapshotWriteback` 插件在渲染完成后将全部路由快照**强制回写**进 bundle，并对「快照缺失 / 空 HTML / `#root` 未挂载」直接抛错使构建失败；构建日志逐页输出 `[prerender] <file> ← snapshot (N bytes)`。**构建日志缺任何一行该输出即视为异常**。
- 构建后自检（无 JS 内容断言，覆盖全部 6 个预渲染页面，任一页失败则退出码非 0；V1.6 起检查平面路径，并额外断言 dist 中**不得存在** `<route>/index.html` 目录残留）：

```bash
node -e "const fs=require('fs');const pages=['claude-cleanup','chatgpt-plus','claude-code','faq','claude-ip'];let fail=0;const s=fs.readFileSync('dist/index.html','utf8');const kb=Math.round(s.length/102.4)/10;const ok=kb>15&&s.indexOf('<div id=\"root\"></div>')<0;fail+=ok?0:1;console.log('/'.padEnd(15),kb+' KB',ok?'OK':'FAIL (pre-render missing)');for(const p of pages){const t=fs.readFileSync('dist/'+p+'.html','utf8');const kb=Math.round(t.length/102.4)/10;const ok=kb>15&&t.indexOf('<div id=\"root\"></div>')<0;fail+=ok?0:1;console.log(('/'+p).padEnd(15),kb+' KB',ok?'OK':'FAIL (pre-render missing)')}for(const p of pages){if(fs.existsSync('dist/'+p+'/index.html')){console.log('STALE DIR:',p+'/index.html');fail++}}process.exit(fail)"
```

- **快照独立性断言（V1.6）**：构建日志中 6 行 `[prerender] <file> ← snapshot (N bytes)` 的字节数**必须互不相同**（若全部相同，说明 urlModifier 未生效、所有快照都是首页副本）。

- 首页关键词断言：

```bash
node -e "const s=require('fs').readFileSync('dist/index.html','utf8'); console.log(['Gutast AI','ChatGPT Plus','代充','¥145','极简'].every(k=>s.includes(k)))"
```

输出应为 `true`（当前各页约 27–60 kB，若为 CSR 空壳则仅 ~2 kB 且上方脚本输出 FAIL）。

### 1.1 构建环境要求（CI）

- Node 18+；Puppeteer 构建期需要可运行的**无头 Chromium**（`npm ci` 时自动下载到 `~/.cache/puppeteer`，仅 dev 依赖，不进生产产物）。
- Linux CI（如 GitHub Actions ubuntu-latest）需安装 Chromium 系统依赖，或在 job 中使用 `puppeteer browsers install chrome` 前置步骤；Windows 本地构建无需额外配置。
- 若构建环境**无法运行无头浏览器**（部分受限 CI）：预渲染会失败。备选方案为在 `<div id="root">` 内手写静态语义镜像（React mount 后替换），但存在内容漂移风险，仅作应急。

## 2. 域名与 301 重定向（R10）

- **canonical 域名为 `https://www.gutast.com/`**（index.html、sitemap.xml、JSON-LD、og:url 全部使用 www 主机）。
- 托管层必须配置：**裸域 `gutast.com` → `https://www.gutast.com/` 301 永久重定向**，避免双主机重复内容稀释权重。若托管于 Vercel/Netlify，在域名设置中将 apex domain 重定向到 www（Vercel: Domains → Redirect to www.gutast.com，选择 308/301 Permanent）。
- HTTP → HTTPS 301 亦为必须项。
- 验证：`curl -sI https://gutast.com/ | grep -i location` 应返回 `https://www.gutast.com/`。

## 3. JSON-LD 价格同步（发布检查清单）

结构化数据中的价格**手工维护在 `index.html`** 的 `<script type="application/ld+json">`（Product.offers），与 `src/App.tsx` 的 `CHATGPT_PLANS` 是两个来源：

| Offer | 价格（CNY） |
| --- | --- |
| Codex Plus | 145 |
| Codex Pro 5X | 680 |
| Codex Pro 20X | 1280 |

**改价时必须同步两处**：`src/App.tsx` `CHATGPT_PLANS` + `index.html` JSON-LD offers，并检查首屏价格锚点文案与 og-cover.png 上的价格角标是否过期。
**FAQ 同步**：`src/App.tsx` `FAQ_ITEMS` 与 `index.html` FAQPage.mainEntity 需逐字镜像（当前 6 条已同步）。
改完后本地校验 JSON-LD 语法：构建后在 `dist/index.html` 提取 `application/ld+json` 用任意 JSON parser 验证，或部署后用 Google Rich Results Test / Schema Markup Validator 在线复检。

## 4. 部署后验证清单

1. **爬虫可见性**：`curl -s https://www.gutast.com/ | grep -c "代充"` ≥ 1（0 = CSR 空壳上线，检查构建日志中预渲染是否被跳过）。
2. **robots.txt 可达**：`https://www.gutast.com/robots.txt` 返回 200，含 `Sitemap: https://www.gutast.com/sitemap.xml`。
3. **sitemap.xml 可达**：`https://www.gutast.com/sitemap.xml` 返回 200。
4. **canonical 一致性（V1.6 平面输出）**：`curl -s -o NUL -w "%{http_code}" https://www.gutast.com/chatgpt-plus` 应返回 **200**（而非 308）。四个落地页 `/chatgpt-plus` `/claude-code` `/faq` `/claude-ip` 全部检查；带斜杠形式（`/chatgpt-plus/`）应 308 到无斜杠 canonical（方向正确，无需处理）。
5. **下架产品重定向**：`curl -s -o NUL -w "%{http_code} %{redirect_url}" https://www.gutast.com/claude-max` 应返回 **301 → https://www.gutast.com/claude-code**（带斜杠 `/claude-max/` 同样 301）。
6. **搜索引擎提交**：Google Search Console 提交 sitemap；Bing Webmaster Tools 导入 GSC 站点并提交 sitemap（站点所有权用 `BingSiteAuth.xml` 认证，见第 5.1 节）；百度搜索资源平台提交链接（可配合 API/手动推送）。
7. **Bing IndexNow（V1.3）**：确认 `https://www.gutast.com/d88838edc35a41209b05dfadd23dfda0.txt` 返回 200 后运行 `npm run indexnow`，将全站 URL 即时推送给 Bing（详见第 8 节）。
8. **Lighthouse SEO 审计**：目标 ≥ 95；同时确认 LCP 元素为首屏文字块而非视频（已通过 video `poster` + `preload="metadata"` 将视频移出 LCP 路径）。
9. **分享卡片预览**：Slack / Telegram / X 贴链接，确认 1200x630 og-cover.png 与标题正常展示（分享缓存可用各平台 Post Inspector / Card Validator 刷新）。

## 5. 静态资产索引

| 文件 | 规格 | 用途 |
| --- | --- | --- |
| `public/UI/og-cover.png` | 1200x630 | og:image / twitter:image 分享封面 |
| `public/UI/video-poster.webp` | 1280x720 | 首屏视频封面（LCP 优化，WebP ~16 KB） |
| `public/UI/apple-touch-icon.png` | 180x180 | iOS 桌面图标 |
| `public/UI/favicon-48.png` | 48x48 | PNG favicon 回退（webp 之外的浏览器） |
| `public/robots.txt` / `public/sitemap.xml` | — | 爬虫指引；lastmod 随内容更新手动维护 |
| `public/BingSiteAuth.xml` | Bing 生成的 XML 原文 | Bing Webmaster Tools 站点所有权认证 |
| `public/d88838edc35a41209b05dfadd23dfda0.txt` | 32 字节，内容 = 密钥本身 | IndexNow 密钥校验 |

### 5.1 Bing 认证文件与 IndexNow 密钥

这两个文件都是「搜索引擎发给你的一次性凭证」，原样放进 `public/` 根目录即可，构建时由 Vite 原样复制进 `dist/`，**不需要改 `vite.config.ts`**。

| 文件 | 校验地址 | 期望响应 |
| --- | --- | --- |
| `public/BingSiteAuth.xml` | `https://www.gutast.com/BingSiteAuth.xml` | 200，返回 XML 原文 |
| `public/<key>.txt` | `https://www.gutast.com/<key>.txt` | 200，返回 32 位密钥 |

**写入规则**（违反任何一条，Bing 验证都会失败）：

- 必须放在 `public/` 根目录，不能改名、不能放子目录；
- `BingSiteAuth.xml` 内容必须是 Bing 后台给出的 XML 原文（`<users><user>…</user></users>`），逐字节一致，不要格式化、不要加注释；
- IndexNow 密钥文件名严格等于 `<32 位十六进制>.txt`，文件内容就是这 32 位密钥本身，**不要带换行、引号或 BOM**；
- 生成方式：`printf '%s' '<key>' > public/<key>.txt`（`echo` 会多一个换行，虽然多数引擎能容忍，但没必要冒险）。

**首次配置流程**：

```bash
# 1. Bing Webmaster Tools → 添加站点 → 下载 BingSiteAuth.xml
cp ~/Downloads/BingSiteAuth.xml public/BingSiteAuth.xml

# 2. 同一后台 → IndexNow → 生成 API Key
printf '%s' '<key>' > public/<key>.txt

# 3. 构建部署
npm run build && npm run deploy

# 4. 两个地址都必须 200 且内容正确
curl -s https://www.gutast.com/BingSiteAuth.xml
curl -s https://www.gutast.com/<key>.txt
```

**更换凭证流程**（Bing 后台重新生成时）：

1. 认证文件：直接覆盖 `public/BingSiteAuth.xml`，文件名不变；
2. IndexNow 密钥：**新增** `public/<新key>.txt` 后，**必须删除旧 key 文件**——`scripts/indexnow-submit.mjs` 只识别一个 `<32位hex>.txt`，同时存在时 `readdirSync().find()` 返回哪一个取决于目录顺序，可能拿旧密钥去提交；
3. 重新 `npm run build && npm run deploy`，再按上表两个地址复查。

**注意 `_redirects` 顺序**：当前 `public/_redirects` 没有命中这两个路径的规则，所以正常返回。若将来添加通配规则（如 `/* /index.html 200`），必须把它写在 `_redirects` **最后**，且把 `BingSiteAuth.xml`、`<key>.txt` 的规则置于其前，否则会被重写吞掉、验证直接 404。

## 6. Claude IP 风险检测（/claude-ip + /api/ip/*）

页面在浏览器端完成出口 IP / 连通性 / WebRTC / 环境检测；唯一的服务端依赖是 Pages Function `functions/api/ip/[ip].ts`：它把 Claude 出口 IP 转发给 ipapi.is 查询情报并在边缘缓存 24 h（成功响应浏览器缓存 1 h；错误响应一律 `no-store`；无 CORS 头，仅同源可用）。同时并行查询 RIPEstat 的 `rir-stats-country`（免费、无需 key，按合理使用原则调用）取 IP 的 RIR 注册国家，用于原生 IP 判定；RIPEstat 查不到时原生 IP 显示"未知"，该结果只缓存 10 分钟以便尽快重试。

### 6.1 `IPAPI_KEY` 密钥

- **注册**：https://ipapi.is 注册免费账号（1,000 次/天；仅查询 Claude 出口 IP 且有 24 h 边缘缓存，量级足够；不足时升级付费档）。
- **生产环境**：Cloudflare Dashboard → Workers & Pages → `gutast` 项目 → Settings → Environment variables → **Production** → Add variable：名称 `IPAPI_KEY`，值填 API Key，选择 **Encrypt**（加密），保存后需要**重新部署**一次才生效。
- **本地环境**：项目根目录创建 `.dev.vars` 文件（已被 `.gitignore` 排除，严禁提交）：

  ```ini
  IPAPI_KEY=你的key
  ```

  `wrangler pages dev` 会自动加载该文件注入 `env.IPAPI_KEY`。
- **无 Key 也能跑**：Function 在缺失 `IPAPI_KEY` 时回退到 ipapi.is 匿名档（无风险标记、score 为 null），页面风险卡显示"暂无数据"，其余卡片不受影响——这是预期行为，不是故障。

### 6.2 WAF 限流规则（防白嫖代理）

Function 无 CORS 头且校验严格，但仍在 Cloudflare 层加一道限流（建议 10 次 / 10 秒 / 客户端 IP）：

Dashboard → Security → WAF → Rate limiting rules → Create rule：

- **Match requests**（表达式编辑器）：

  ```
  (http.request.uri.path starts_with "/api/ip/")
  ```

- **With the same characteristics**: IP address
- **Period**: 10 seconds；**Requests more than**: 10
- **Action**: Block（10 秒冷却后自动放行）

免费版 Rate limiting（1 条规则额度）可覆盖该路径；若额度被其它规则占用，可退化为 WAF Custom Rule 直接对 `/api/ip/` 的非浏览器 UA 或异常 UA 拒绝（弱化方案，优先用 Rate limiting）。

### 6.3 本地测试

```bash
npm run build                                   # tsc + vite build（预渲染含 /claude-ip）
npx wrangler pages dev dist --port 8788         # 静态产物 + functions/ 本地运行，自动读 .dev.vars
```

- 打开 `http://127.0.0.1:8788/claude-ip`：各卡片应显示真实数据或明确失败态。
- 接口自检：

  ```bash
  curl -si "http://127.0.0.1:8788/api/ip/8.8.8.8" | head -n 15   # 200 + cache-control: public, max-age=3600
  curl -si "http://127.0.0.1:8788/api/ip/192.168.1.1"            # 400 invalid_ip（内网拒绝）
  curl -si -X POST "http://127.0.0.1:8788/api/ip/8.8.8.8"        # 405 method_not_allowed
  ```

- 注意：wrangler 4 需要 Node 20+；本机默认 Node 18 时用 nvm 的 node 直跑（例：`& "C:\Documents\tools\nvm4\nodejs\node.exe" node_modules\wrangler\bin\wrangler.js pages dev dist --port 8788`），若 workerd 报 compatibility date 不支持，追加 `--compatibility-date=2026-05-03`。

### 6.4 部署后检查清单

1. 页面可达且预渲染完整：`curl -s https://www.gutast.com/claude-ip | grep -c "检测原理"` ≥ 1。
2. Function 正常：`curl -si "https://www.gutast.com/api/ip/8.8.8.8"` 返回 200 且带 `cache-control: public, max-age=3600`；页面风险卡显示评分（而非"暂无数据"）。
3. 异常路径：`/api/ip/192.168.1.1` → 400；POST → 405。
4. sitemap 含新 URL：`curl -s https://www.gutast.com/sitemap.xml | grep -c "claude-ip"` = 1。
5. header / footer 导航出现"Claude IP 检测"且在该页为激活态。
6. 搜索引擎提交：Google Search Console 与百度搜索资源平台提交 `https://www.gutast.com/claude-ip`。
7. 隐私声明第八节（IP 风险检测工具）随本版本一同上线。

## 7. canonical 一致性与 `_redirects`（V1.6 重写）

**问题背景**：站点所有 canonical 标签、sitemap.xml、内链统一使用**无斜杠 URL**（如 `https://www.gutast.com/chatgpt-plus`），但 Cloudflare Pages 对「目录 + index.html」形式的资产，无斜杠请求会被平台隐式 **308 重定向**到带斜杠版本。V1.3 曾用 `_redirects` 200 rewrite 解决，但 **V1.4 部署实测：平台隐式 308 优先于 `_redirects` 的 200 rewrite，rewrite 根本不生效**（`/chatgpt-plus` 仍 308）。

**最终方案（V1.6）**：不靠重定向规则，直接把全部落地页构建为**平面文件** `dist/<route>.html`。平面资产的无斜杠请求由平台 pretty-URL 直接返回 **200**（canonical 形式零跳转）；带斜杠请求则被平台 308 到 canonical 无斜杠形式（方向正确：非 canonical → canonical，属规范跳转，SEO 无损）。此时 `_redirects` 只承担**下架产品的永久重定向**：

```
# Canonical URL consistency (SEO): the extensionless URL is the canonical
# form used in <link rel="canonical">, sitemap.xml and every internal link.
# Landing pages are built as FLAT files (dist/<route>.html), which Cloudflare
# Pages serves at the extensionless URL with a direct 200 — no redirect hop.
# (Directory index files cannot be used here: the platform 308-redirects
# extensionless requests to the trailing-slash form BEFORE evaluating
# _redirects, so 200 rewrites like "/route /route/index.html 200" never win.)
#
# Product taken down 2026-11-30: permanent-redirect the retired claude-max
# landing page to the current Claude recharge page (both URL forms).
/claude-max /claude-code 301
/claude-max/ /claude-code 301
```

- **新增落地页**：新建根目录平面模板 `<route>.html` → 加入 `rollupOptions.input` 与 `prerenderRoutes` →（dev 兼容）加入 `landingPageIndexes` 路由列表。**无需**再改 `_redirects`。
- **下架产品页**：不要直接删文件了事——保留一条 `/<retired> /<replacement> 301` 规则（两种斜杠形式都要写），把已收录 URL 的权重导流到替代页；同时清理 sitemap.xml、内链与 JSON-LD 中的相关条目。
- **注意 wrangler 本地 dev 依然验证不了上述行为**（本地资产层与生产处理顺序不同），**以部署后线上验证为准**：

  ```bash
  curl -s -o NUL -w "%{http_code} %{redirect_url}" https://www.gutast.com/chatgpt-plus   # 期望 200（无跳转）
  curl -s -o NUL -w "%{http_code} %{redirect_url}" https://www.gutast.com/claude-max    # 期望 301 → /claude-code
  ```

## 8. Bing IndexNow 即时提交（V1.3）

IndexNow 是 Bing（及 Yandex、Seznam 等）支持的**即时 URL 提交协议**，可在发布/改版后秒级通知 Bing 抓取，替代被动等待爬虫发现（Google 不参与该协议，Google 侧仍走 Search Console）。

**站点配置**：

- 密钥文件：`public/d88838edc35a41209b05dfadd23dfda0.txt`，内容为密钥本身（密钥由 Bing Webmaster Tools 生成）。构建时拷贝进 `dist/`，部署后必须可访问——这是 Bing 验证站点所有权的依据。文件名必须严格等于 `<key>.txt` 且位于站点根目录，这是 Bing 后台的校验路径。
- 提交脚本：`scripts/indexnow-submit.mjs`
  - 密钥从 `public/` 目录的 `<32位十六进制>.txt` 文件名**自动推导**，无需在脚本里重复维护；
  - 无参数运行：解析 `public/sitemap.xml` 全部 `<loc>`，提交全站 URL；
  - 带 URL 参数：只提交指定页面，适合单篇新文章/新页面发布后即时推送（如 `node scripts/indexnow-submit.mjs https://www.gutast.com/claude-ip`）。
  - 更换密钥：见第 5.1 节「更换凭证流程」，旧 key 文件必须删除，脚本不做多密钥选择。

**发布流程**：

```bash
npm run deploy        # 构建并部署（含密钥文件与 _redirects）
curl -s -o /dev/null -w "%{http_code}" https://www.gutast.com/d88838edc35a41209b05dfadd23dfda0.txt
# 必须返回 200（首次部署后、首次提交前必查）
npm run indexnow      # 全站提交给 Bing
```

**常见错误码**：

| 状态码 | 含义 | 处理 |
| --- | --- | --- |
| 200 / 202 | 已受理 | 无需处理 |
| 400 | 请求格式错误 | 检查 urlList 是否为合法绝对 URL |
| 403 | 密钥文件验证失败 | 确认密钥文件已部署且 URL 可 200 访问 |
| 422 | 提交的 URL 不属于 keyLocation 所在 host | 确认全部 URL 以 `https://www.gutast.com` 开头 |
| 429 | 提交过于频繁 | 稍后重试；全站提交每天一次足够 |

**频率建议**：全量提交在每次正式发布后执行一次即可；日常增量（新博客、新页面）用单 URL 模式。重复提交相同 URL 不会惩罚，但无意义。
