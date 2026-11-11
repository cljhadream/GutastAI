#!/usr/bin/env node
// IndexNow instant URL submission (Bing / Seznam / Yandex — Google 不参与 IndexNow).
//
// 用法:
//   node scripts/indexnow-submit.mjs                # 提交 public/sitemap.xml 全部 URL
//   node scripts/indexnow-submit.mjs <url> [url...] # 只提交指定 URL
//
// 前置条件: 密钥文件 public/indexnow-<key>.txt 必须已随部署上线
// (https://www.gutast.com/indexnow-<key>.txt 返回 200), 否则引擎校验失败。
// 建议: 每次 deploy 验证通过后跑一次 npm run indexnow。

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const HOST = 'https://www.gutast.com';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const SITEMAP = new URL('../public/sitemap.xml', import.meta.url);

// 密钥保存在 public/indexnow-<key>.txt（文件内容 = 密钥本身），从文件名推导，
// 避免脚本与密钥两处维护。
const publicDir = new URL('../public/', import.meta.url);
const keyFile = readdirSync(publicDir).find((f) => /^indexnow-[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) {
  console.error('未找到 public/indexnow-<key>.txt 密钥文件');
  process.exit(1);
}
const key = keyFile.match(/^indexnow-([0-9a-f]{32})\.txt$/)[1];
const keyLocation = `${HOST}/${keyFile}`;

// 收集待提交 URL: 命令行参数优先，否则解析 sitemap 的全部 <loc>。
const args = process.argv.slice(2).filter((a) => /^https?:\/\//.test(a));
let urls = args;
if (urls.length === 0) {
  const xml = readFileSync(SITEMAP, 'utf8');
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  if (urls.length === 0) {
    console.error('sitemap.xml 中没有 <loc> 条目');
    process.exit(1);
  }
}

// IndexNow 单请求上限 10,000 条；本站量级远低于此，不做分批。
const res = await fetch(ENDPOINT, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(HOST).host, key, keyLocation, urlList: urls }),
});

const result = await res.text();
console.log(`HTTP ${res.status} ${res.statusText}${result ? `\n${result}` : ''}`);
if (res.status === 200 || res.status === 202) {
  console.log(`已提交 ${urls.length} 个 URL 到 IndexNow（Bing 等）。密钥: ${keyLocation}`);
  process.exit(0);
}

// 常见失败: 403 密钥文件未上线/不匹配; 422 urlList 与 host 不符; 429 频率超限。
process.exit(1);
