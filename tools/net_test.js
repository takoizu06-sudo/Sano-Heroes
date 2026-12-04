// フレンド対戦と観戦の確認。同じブラウザのタブ同士(#netlocal)で、部屋を作る人・入る人・観戦2人(開始前から/途中から)を動かし、
// AI「普通」の手を自動で打たせて最後まで対戦し、全員の操作数と盤面ハッシュが一致するかを見る
// 使い方: node tools/net_test.js test.html
const {chromium}=require('playwright'),path=require('path');
(async()=>{const U='file://'+path.resolve(process.argv[2]||'test.html')+'#netlocal';const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:800}});
await ctx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.fulfill({status:404,body:''}));
const errs=[];const mk=async n=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(n+': '+e.message));await p.goto(U);await p.waitForTimeout(600);await p.click('button[data-v="net"]');await p.waitForTimeout(150);return p};
const st=p=>p.evaluate(()=>({acts:G&&G.acts.length,over:!!(G&&G.over),h:G&&G.net?netPubHash():null}));
const A=await mk('作った人'),B=await mk('入った人'),S1=await mk('観戦1');
await A.click('button[data-net="create"]');await A.waitForSelector('.netcode',{timeout:30000});const code=await A.$eval('.netcode',e=>e.textContent.trim());
await B.fill('#netcode',code);await B.click('button[data-net="join"]');await S1.fill('#netcode',code);await S1.click('button[data-net="watch"]');await A.waitForSelector('button[data-net="start"]:not([disabled])',{timeout:30000});
await A.click('button[data-net="start"]');await A.waitForTimeout(1200);
for(const p of [A,B])await p.evaluate(()=>{cfg.spd=300;setInterval(()=>{try{if(G&&G.net&&!G.net.spec&&!G.over){G.ctl[G.net.me]="normal";aiSchedule()}}catch(e){}},150)});
await A.waitForTimeout(2500);const S2=await mk('観戦2');await S2.fill('#netcode',code);await S2.click('button[data-net="watch"]');
// のぞき見対策:入った人・観戦者のページに、見えてはいけないカードが届いていないか(試合の途中で調べる)
await A.waitForTimeout(3000);const leak=[];
const lk=(p,n,me)=>p.evaluate(me=>{if(!G||!G.p)return'盤面なし';const z=a=>(a||[]).every(c=>c===0),r=[];
 if(G.rs!=null||(G.init&&(G.init.seed!=null||G.init.d0||G.init.d1)))r.push('乱数の種・デッキ');
 G.p.forEach((p,i)=>{if(i!==me&&!z(p.hand))r.push('P'+(i+1)+'の手札');if(!z(p.deck))r.push('P'+(i+1)+'の山札');if(i!==me&&!z(p.life))r.push('P'+(i+1)+'のライフ')});return r.join('・')},me).then(x=>{if(x)leak.push(n+':'+x)});
await lk(B,'入った人',1);await lk(S1,'観戦1',-1);await lk(S2,'観戦2',-1);
console.log(leak.length?'のぞき見対策: 見えてはいけないカードが届いている '+leak.join(' / '):'のぞき見対策: 入った人・観戦者に相手の手札・山札・種は届いていない');
for(let i=0;i<240;i++){await A.waitForTimeout(1000);if((await st(A)).over)break}await A.waitForTimeout(4000);
const R=[await st(A),await st(B),await st(S1),await st(S2)];const ok=R[0].over&&R.every(x=>x.acts===R[0].acts&&x.h===R[0].h)&&!leak.length;
console.log('作った人/入った人/観戦1/観戦2:',R.map(x=>`${x.acts}手 ${x.over?'終了':'途中'}`).join(' | '));
console.log(ok?'フレンド対戦・観戦: 全員の盤面が一致':'フレンド対戦・観戦: 不一致あり');if(errs.length)console.log('ページのエラー:',errs);
await b.close();process.exit(ok&&!errs.length?0:1)})();
