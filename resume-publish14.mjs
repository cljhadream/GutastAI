const t=await taskSpace('发布星环专栏');
const p=t.page('p1');
await p.goto('https://zhuanlan.zhihu.com/p/2115749717363667731/edit');
await p.waitForSelector('.public-DraftEditor-content');
console.log(t.spaceId);
console.log((await p.snapshot({scope:'full_page'})).split('\n').filter(x=>x.includes('封面')).slice(-8));
