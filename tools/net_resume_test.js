// フレンド対戦の接続が切れたときの確認(#netlocal、同じブラウザのタブ同士)
// 1) 対戦の途中で部屋を作った人がページを読み込み直す →「部屋を開き直す」→ 入った人が自動で入り直し、続きから再開
// 2) 対戦の途中で入った人がページを読み込み直す →「部屋に入り直す」→ 続きから再開
//    最後まで対戦して、作った人・入った人・観戦者の操作数と盤面ハッシュが一致するか
// 3) バージョンが違う相手は入る前に断られ、古い側に「ページを再読み込み」が出るか
// 使い方: node tools/net_resume_test.js test.html
// 3) は https の偽の場所で開く(フレンド対戦の暗号 crypto.subtle は https か file でしか使えないため)
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
(async()=>{const F=path.resolve(process.argv[2]||'test.html');const b=await chromium.launch();let ok=true;const errs=[];
const st=p=>p.evaluate(()=>({acts:G&&G.acts.length,over:!!(G&&G.over),h:G&&G.net?netPubHash():null,st:NET.st,msg:NET.msg}));
const auto=p=>p.evaluate(()=>{cfg.spd=300;setInterval(()=>{try{if(G&&G.net&&!G.net.spec&&!G.over&&NET.conn){G.ctl[G.net.me]="normal";aiSchedule()}}catch(e){}},150)});
const toNet=async p=>{if(!await p.$('[data-net="reopen"],[data-net="create"],[data-net="watch"]')){await p.click('button[data-v="net"]');await p.waitForTimeout(150)}};
// ---- 1・2 ----
{const U='file://'+F+'#netlocal';const ctx=await b.newContext({viewport:{width:1280,height:800}});
 await ctx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.fulfill({status:404,body:''}));
 const mk=async n=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(n+': '+e.message));await p.goto(U);await p.waitForTimeout(600);await toNet(p);return p};
 const A=await mk('作った人'),B=await mk('入った人'),S=await mk('観戦');
 await A.click('button[data-net="create"]');await A.waitForSelector('.netcode',{timeout:30000});const code=await A.$eval('.netcode',e=>e.textContent.trim());
 await B.fill('#netcode',code);await B.click('button[data-net="join"]');await S.fill('#netcode',code);await S.click('button[data-net="watch"]');
 await A.waitForSelector('button[data-net="start"]:not([disabled])',{timeout:30000});await A.click('button[data-net="start"]');await A.waitForTimeout(1200);
 await auto(A);await auto(B);await A.waitForTimeout(4000);
 // 1) 作った人がページを読み込み直す
 const before=(await st(A)).acts;await A.reload();await A.waitForTimeout(800);await toNet(A);
 const hasReopen=!!await A.$('[data-net="reopen"]');if(!hasReopen){ok=false;console.log('NG: 作った人に「部屋を開き直す」が出ない')}
 else{await A.click('[data-net="reopen"]');await A.waitForTimeout(300);await auto(A);
  let s;for(let i=0;i<30;i++){await A.waitForTimeout(500);s=await st(B);if(s.st==="play"&&(await st(A)).st==="play")break}
  const a=await st(A);console.log(`1) 作った人の読み込み直し: 前 ${before}手 → 開き直し後 作った人 ${a.st}/入った人 ${s.st}(${s.msg})`);
  if(a.st!=="play"||s.st!=="play"){ok=false;console.log('NG: 入った人が自動で入り直せていない')}}
 await A.waitForTimeout(3000);
 // 2) 入った人がページを読み込み直す
 if(!(await st(A)).over){await B.reload();await B.waitForTimeout(800);await toNet(B);
  if(!await B.$('[data-net="reopen"]')){ok=false;console.log('NG: 入った人に「部屋に入り直す」が出ない')}
  else{await B.click('[data-net="reopen"]');await auto(B);let s;for(let i=0;i<30;i++){await B.waitForTimeout(500);s=await st(B);if(s.st==="play"&&s.acts)break}
   console.log(`2) 入った人の読み込み直し: 入った人 ${s.st} ${s.acts}手(${s.msg})`);if(s.st!=="play"){ok=false;console.log('NG: 入った人が続きから再開できない')}}}
 for(let i=0;i<240;i++){await A.waitForTimeout(1000);const a=await st(A);if(a.over)break}await A.waitForTimeout(4000);
 const R=[await st(A),await st(B),await st(S)];const same=R[0].over&&R.every(x=>x.acts===R[0].acts&&x.h===R[0].h);
 console.log('   作った人/入った人/観戦:',R.map(x=>`${x.acts}手 ${x.over?'終了':'途中'}`).join(' | '),same?'→ 一致':'→ 不一致');if(!same)ok=false;
 await ctx.close()}
// ---- 3) バージョン違い ----
{const html=fs.readFileSync(F,'utf8'),html2=html.replace(/const APP_VER="[^"]*"/,'const APP_VER="2099.01.01"');
 const ctx=await b.newContext({viewport:{width:1280,height:800}});
 await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith('https://sano.test/a.html'))return r.fulfill({status:200,contentType:'text/html',body:html});
  if(u.startsWith('https://sano.test/b.html'))return r.fulfill({status:200,contentType:'text/html',body:html2});return r.fulfill({status:404,body:''})});
 const mk=async(n,f)=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(n+': '+e.message));await p.goto('https://sano.test/'+f+'#netlocal');await p.waitForTimeout(600);await toNet(p);return p};
 const A=await mk('古い版','a.html'),B=await mk('新しい版','b.html');
 await A.click('button[data-net="create"]');await A.waitForSelector('.netcode',{timeout:30000});const code=await A.$eval('.netcode',e=>e.textContent.trim());
 await B.fill('#netcode',code);await B.click('button[data-net="join"]');await B.waitForTimeout(2500);
 const a=await st(A),bb=await st(B),aRel=!!await A.$('[data-net="reload"]'),bRel=!!await B.$('[data-net="reload"]');
 console.log(`3) バージョン違い: 入る側 ${bb.st}「${bb.msg}」/ 作った側の再読み込みボタン ${aRel?'あり':'なし'}`);
 if(bb.st!=="idle"||!/バージョンが違う/.test(bb.msg)||bRel||!aRel||a.st!=="wait"){ok=false;console.log('NG: バージョン違いの扱いが想定と違う',a)}
 await ctx.close()}
if(errs.length){ok=false;console.log('ページのエラー:',errs)}
console.log(ok?'接続の切断・再開: すべて合格':'接続の切断・再開: 不合格あり');await b.close();process.exit(ok?0:1)})();
