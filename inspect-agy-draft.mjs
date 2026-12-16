const t=await taskSpace(10),p=t.page('p1');
await p.goto('https://www.zhihu.com/question/2108187168111908139');
await p.waitForSelector('h1');
console.log((await p.snapshot()).slice(0,1000));
console.log(await p.evaluate(()=>document.body.innerText.includes('我在 Gutast 做 AI 产品订阅与使用服务')));
