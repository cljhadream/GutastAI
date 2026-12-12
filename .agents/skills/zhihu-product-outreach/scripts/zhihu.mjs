import { createHash } from 'node:crypto';

const editor = '.public-DraftEditor-content';
const clean = value => value.replace(/[\s\u200b]/gu, '');
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function target(url, kind) {
  const u = new URL(url);
  const patterns = {
    question: ['www.zhihu.com', /^\/question\/\d+$/],
    answer: ['www.zhihu.com', /^\/question\/\d+\/answer\/\d+$/],
    draft: ['zhuanlan.zhihu.com', /^\/p\/\d+\/edit$/],
    article: ['zhuanlan.zhihu.com', /^\/p\/\d+$/],
  };
  const [host, path] = patterns[kind];
  if (u.origin !== 'https://' + host || !path.test(u.pathname)) throw Error('目标链接类型错误：' + kind);
  return u.origin + u.pathname;
}

function material(content) {
  if (!Array.isArray(content?.paragraphs) || !content.paragraphs.length) throw Error('需要非空 paragraphs 数组');
  const links = [];
  const blocks = content.paragraphs.map(p => {
    if (typeof p !== 'string' || !p.trim()) throw Error('每段须为非空文字');
    return { html: '<p>' + escape(p).replaceAll('\n','<br>') + '</p>', text: p };
  });
  for (const l of content.links ?? []) {
    const url = new URL(l.url);
    if (url.protocol !== 'https:' || !l.label?.trim()) throw Error('链接需要 HTTPS 和标题');
    links.push(url.href);
    blocks.push({html: '<p><a href="' + escape(url.href) + '">' + escape(l.label) + '</a></p>', text:l.label});
  }
  return {html:blocks.map(b=>b.html).join(''),text:blocks.map(b=>b.text).join('\n'),links};
}

async function contents(p) {
  return p.evaluate(s => {
    const e = document.querySelector(s);
    if (!e) throw Error('未找到知乎正文编辑器');
    return { title:document.querySelector('textarea[placeholder*="标题"]')?.value ?? '', text:e.innerText, links:[...e.querySelectorAll('a')].map(a=>a.href) };
  },editor);
}

async function button(p, label) {
  const snap = await p.snapshot({scope:'full_page'});
  if (!snap.includes(label)) throw Error('页面缺少操作：'+label);
  await p.click('loc=role:button[name="'+label+'"]');
}

async function openAnswer(p, url, edit) {
  await p.goto(url);
  if (edit) {
    const own = await p.evaluate(()=>[...document.querySelectorAll('.AnswerItem')][0]?.querySelector('.RichContent')?.innerText);
    if (!own) throw Error('目标回答尚未加载');
  }
  const name = edit ? '编辑回答' : '写回答';
  const snap = await p.snapshot();
  if (!edit && /查看我的回答|编辑回答/.test(snap)) throw Error('该账号已回答，请检查原文');
  const lines = snap.split('\n');
  const i = lines.findIndex(line=>line.includes('text "'+name+'"'));
  const match = i<0 ? null : lines.slice(Math.max(0,i-3),i).join('\n').match(/(?:button|anchor)[^\n]*ref=(\d+)/g)?.at(-1);
  if (!match) throw Error('未找到'+name+'入口，请检查当前页面');
  await p.click('@'+match.match(/ref=(\d+)/)[1]);
  await p.waitForSelector(editor);
}

async function review(p) {
  const state = await contents(p);
  const url = await p.url();
  const digest = createHash('sha256').update(JSON.stringify([new URL(url).origin+new URL(url).pathname,state.title,state.text,state.links])).digest('hex');
  return {url,digest,title:state.title,length:state.text.length,preview:state.text.slice(0,90),links:state.links};
}

async function prepare(p,j) {
  const block = material(j.content);
  if (j.action==='draft') {
    if (!j.content.title?.trim()) throw Error('文章需要 title');
    await p.goto('https://zhuanlan.zhihu.com/write');
    await p.waitForSelector(editor);
  } else {
    await openAnswer(p,target(j.url,j.action==='append'?'answer':'question'),j.action==='append');
  }
  const before=await contents(p);
  if (j.action==='append') {
    if (!before.text.trim() || clean(before.text).includes(clean(block.text))) throw Error('原稿为空或补充段已存在');
    await p.click(editor);
    await p.keyboard.press('Control+End');
    await p.keyboard.press('Enter');
  } else {
    if (before.title || before.text.trim()) throw Error('已有草稿，请先核对');
    if (j.action==='draft') await p.fill('textarea[placeholder*="标题"]',j.content.title);
    await p.click(editor);
  }
  // Draft.js handles the same rich-text paste event without touching the system clipboard.
  await p.evaluate(({html,text,selector})=>{
    const data=new DataTransfer();
    data.setData('text/html',html);
    data.setData('text/plain',text);
    document.querySelector(selector).dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));
  },{...block,selector:editor});
  const after=await contents(p);
  if(clean(after.text)!==clean(before.text+block.text) || JSON.stringify(after.links)!==JSON.stringify([...before.links,...block.links])) throw Error('正文或链接校验失败，停留在草稿供核对');
  if(j.action==='draft') {
    await p.waitForFunction(()=>/^\/p\/\d+\/edit$/.test(location.pathname)&&document.body.innerText.includes('草稿'));
    if(after.title!==j.content.title) throw Error('标题校验失败');
  }
  return review(p);
}

async function publish(p,j) {
  const kind=j.kind==='article'?'draft':(new URL(j.url).pathname.includes('/answer/')?'answer':'question');
  const expected=target(j.url,kind);
  const current=await review(p);
  if(target(current.url,kind)!==expected || !j.digest || current.digest!==j.digest) throw Error('草稿或目标已变化，请 inspect 后核对');
  const old=await contents(p);
  // Apply the AI declaration before the single submit action.
  await button(p,'发布设置');
  const lines=(await p.snapshot({scope:'full_page'})).split('\n');
  const start=lines.findIndex(x=>x.includes('创作声明'));
  const options=start<0?[]:lines.slice(start,start+8);
  if(!options.some(x=>x.includes('包含 AI 辅助创作'))) {
    const ref=options.join('\n').match(/comboboxgrouping \[ref=(\d+)/);
    if(!ref) throw Error('未找到创作声明，请检查页面');
    await p.click('@'+ref[1]);
    await p.click('loc=role:option[name="包含 AI 辅助创作 作者对内容负责"]');
  }
  await button(p,{draft:'发布',answer:'提交修改',question:'发布回答'}[kind]);
  await p.waitForFunction(({kind,path})=>{
    const answer=kind!=='draft';
    const matches=kind==='question'?location.pathname.startsWith(path+'/answer/'):location.pathname===path.replace(/\/edit$/,'');
    return matches && !!document.querySelector(answer?'.AnswerItem .RichContent-inner':'.Post-RichTextContainer') && !document.querySelector('.public-DraftEditor-content');
  },{kind,path:new URL(expected).pathname},{timeout:20000});
  const publicText=await p.evaluate(article=>document.querySelector(article?'.Post-RichTextContainer':'.AnswerItem .RichContent-inner').innerText,kind==='draft');
  if(!clean(publicText).includes(clean(old.text))) throw Error('提交后正文待人工核对，请勿重复提交');
  return {url:await p.url(),status:'已核对正文'};
}

export async function run(encoded) {
  const j=JSON.parse(Buffer.from(encoded,'base64').toString('utf8'));
  const entry=(await listTaskSpaces()).find(x=>j.space?x.id===j.space:x.name===j.goal);
  if(j.space&&!entry) throw Error('该任务空间已关闭');
  if(entry?.ownership==='agentDelegatedToUser') throw Error('任务已交给用户，请等用户交还控制');
  if(entry?.ownership==='user' && !j.space) throw Error('空间已有使用者，请核对目标并指定原任务编号');
  const reclaimed=entry?.ownership==='user';
  if(reclaimed && j.action!=='inspect') throw Error('已保留的空间先用 inspect 恢复并核对草稿');
  const t=reclaimed?await claimTaskSpace(entry.id):await taskSpace(entry?.id ?? j.goal);
  if(j.action==='finish') {await t.finish({keep:j.keep?[j.page]:[]});return;}
  const p=reclaimed?await t.adopt((await t.tabs())[0].page):t.page(j.page);
  console.log(JSON.stringify({space:t.spaceId,page:p.label}));
  let result;
  if(j.action==='search') {
    if(!j.keywords?.length) throw Error('需要 -Keywords');
    const found=new Map();
    for(const keyword of j.keywords) {
      await p.goto('https://www.zhihu.com/search?type=content&q='+encodeURIComponent(keyword));
      await p.waitForFunction(()=>document.querySelector('h2 a,h3 a')||document.body?.innerText.includes('暂无搜索结果'));
      const rows=await p.evaluate(()=>[...document.querySelectorAll('h2 a,h3 a')].map(a=>({title:a.innerText,url:a.href.split('/answer/')[0]})).filter(a=>/^https:\/\/www\.zhihu\.com\/question\/\d+$/.test(a.url)));
      for(const row of rows) found.set(row.url,row);
    }
    result=[...found.values()];
  } else if(j.action==='metrics') {
    if(!Number.isInteger(j.pageNumber)||j.pageNumber<1) throw Error('页码需要为正整数');
    await p.goto('https://www.zhihu.com/creator/analytics/content-analysis/'+j.kind+'?tab=single&page='+j.pageNumber);
    await p.waitForFunction(()=>/\n阅读\n[\d,]+/.test(document.body?.innerText));
    result=await p.evaluate(()=>{
      const lines=document.body.innerText.split('\n');
      const rows=[];
      for(let i=2;i<lines.length;i++) {
        if(!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(lines[i])||lines[i+1]!=='阅读') continue;
        const row={title:lines[i-2],published:lines[i]};
        for(let k=i+1;['阅读','评论','收藏','赞同','喜欢'].includes(lines[k]);k+=2) row[lines[k]]=lines[k+1];
        rows.push(row);
      }
      return {pagination:document.body.innerText.match(/\n(\d+ \/ \d+)\n/)?.[1],rows};
    });
    if(!result.rows.length||result.pagination && Number(result.pagination.split('/')[0])!==j.pageNumber) throw Error('列表页码或数据未确认');
  } else if(j.action==='inspect') {
    if(j.url) await p.goto(target(j.url,'draft'));
    result=await review(p);
  } else if(j.action==='publish') result=await publish(p,j);
  else result=await prepare(p,j);
  console.log(JSON.stringify(result));
}
