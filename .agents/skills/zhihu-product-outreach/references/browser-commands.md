# 知乎浏览器命令

从 GutastAI 项目根目录在 PowerShell 执行。每次浏览器任务先运行 `ego-browser skill`。把本任务的目标名传给首次调用，后续用输出的 Space 和 Page 复用同一页。每条命令都是单独的一次浏览器调用。无须生成临时 mjs 或转录页面快照。

```powershell
$zh = '.\.agents\skills\zhihu-product-outreach\scripts\zhihu.ps1'
& $zh search -Goal 'Claude KYC 选题' -Keywords 'Claude KYC 入口','Claude 验证没有弹窗'
& $zh metrics -Space 7 -Kind article -PageNumber 1
& $zh metrics -Space 7 -Kind answer -PageNumber 2
```

示例的 7 替换为上一步输出的空间编号。metrics 提取单篇累计数据，每次一页；统计近七天或流量来源时进入单篇详情。search 返回去重的问题链接；需看原题、确认账号已答情况时再打开对应页面。

## 草稿和已确认的发布

把稿件保存在本次任务自己的 UTF-8 JSON 文件中。paragraphs 每项为一段，支持段内换行；links 按顺序附在正文末尾，title 仅文章需要。示例：

```json
{"title":"文章标题","paragraphs":["第一段","第二段"],"links":[{"label":"资料原文","url":"https://www.gutast.com/claude-ip"}]}
```

```powershell
& $zh draft -Goal '写知乎专栏' -ContentFile .\稿件.json
& $zh answer -Space 7 -Url $questionUrl -ContentFile .\回答.json
& $zh append -Space 7 -Url $answerUrl -ContentFile .\补充段.json
& $zh inspect -Space 7
```

draft、answer、append 每次只准备一份内容。append 在原回答文末追加，保留原文并校验原链接。指定段落中间插入、表格或复杂排版时，按当前页面单独处理。核对完整稿和目标后，按用户已有确认执行发布，命令使用同一页及准备步骤返回的 url、digest。摘要用于检测草稿变化。

```powershell
& $zh publish -Space 7 -Kind article -Url $draftUrl -Digest $digest
& $zh publish -Space 7 -Kind answer -Url $editorUrl -Digest $digest
& $zh finish -Space 7
```

上面两条 publish 是两种用途，运行匹配的那条。发布有结果但确认超时，先在原问题查看「我的回答」或核对文章正式页，再决定下一步。单次提交后脚本不会自动重发。若须把草稿交给用户，最后用 `finish -Space 7 -Keep`；返回本任务时先用 `inspect -Space 7` 核对正文和实际页标签。遇到登录、人机验证或权限提示，按 ego-browser 的 handOff 流程交给用户。