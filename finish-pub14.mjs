const t=await taskSpace(2),p=t.page('p1');
await p.goto('https://zhuanlan.zhihu.com/p/2115749717363667731/edit');
await p.waitForSelector('.public-DraftEditor-content');
await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
console.log((await p.snapshot()).slice(-1400));
