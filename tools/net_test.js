// フレンド対戦と観戦の確認。同じブラウザのタブ同士(#netlocal)で、部屋を作る人・入る人・観戦2人(開始前から/途中から)を動かし、
// AI「普通」の手を自動で打たせて最後まで対戦し、全員の操作数と盤面ハッシュが一致するかを見る
// 使い方: node tools/net_test.js test.html
const {chromium}=require('playwright'),path=require('path');
(async()=>{const U='file://'+path.resolve(process.argv[2]||'test.html')+'#netlocal';const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:800}});
await ctx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.fulfill({status:404,body:''}));
const errs=[];const mk=async n=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(n+': '+e.message));await p.goto(U);await p.waitForTimeout(600);await p.click('button[data-v="net"]');await p.waitForTimeout(150);return p};
const st=p=>p.evaluate(()=>({acts:G&&G.acts.length,over:!!(G&&G.over),h:G&&G.net?netHash():null}));
const A=await mk('作った人'),B=await mk('入った人'),S1=await mk('観戦1');
await A.click('button[data-net="create"]');await A.waitForSelector('.netcode',{timeout:30000});const code=await A.$eval('.netcode',e=>e.textContent.trim());
await B.fill('#netcode',code);await B.click('button[data-net="join"]');await S1.fill('#netcode',code);await S1.click('button[data-net="watch"]');await A.waitForSelector('button[data-net="start"]:not([disabled])',{timeout:30000});
await A.click('button[data-net="start"]');await A.waitForTimeout(1200);
for(const p of [A,B])await p.evaluate(()=>{cfg.spd=300;setInterval(()=>{try{if(G&&G.net&&!G.net.spec&&!G.over){G.ctl[G.net.me]="normal";aiSchedule()}}catch(e){}},150)});
await A.waitForTimeout(2500);const S2=await mk('観戦2');await S2.fill('#netcode',code);await S2.click('button[data-net="watch"]');
for(let i=0;i<120;i++){await A.waitForTimeout(1000);if((await st(A)).over)break}await A.waitForTimeout(4000);
const R=[await st(A),await st(B),await st(S1),await st(S2)];const ok=R[0].over&&R.every(x=>x.acts===R[0].acts&&x.h===R[0].h);
console.log('作った人/入った人/観戦1/観戦2:',R.map(x=>`${x.acts}手 ${x.over?'終了':'途中'}`).join(' | '));
console.log(ok?'フレンド対戦・観戦: 全員の盤面が一致':'フレンド対戦・観戦: 不一致あり');if(errs.length)console.log('ページのエラー:',errs);
await b.close();process.exit(ok&&!errs.length?0:1)})();
