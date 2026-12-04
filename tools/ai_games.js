// AI「普通」同士の対戦を回して、エラー・打ち切り(終わらない試合)がないか確かめる
// 使い方: node tools/ai_games.js test.html [試合数=200]
const {chromium}=require('playwright'),path=require('path');
(async()=>{const f=path.resolve(process.argv[2]||'test.html'),N=+(process.argv[3]||200);const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.fulfill({status:404,body:''}));
await p.goto('file://'+f);await p.waitForTimeout(800);
const r=await p.evaluate(N=>{const pj=PJ.map(c=>c.n);let done=0,err=0,cut=0;const msgs=[];window.render=()=>{};
 for(let g=0;g<N;g++){try{cfg={p0:pj[g%pj.length],p1:pj[(g*5+2)%pj.length],first:g%2,ctl:["normal","normal"],d0:null,d1:null,spd:1,fdraw:g%4<2?0:1};newGame();let n=0;
  while(!G.over&&n++<20000){if(G.ph==="standby"&&!G.pend.length&&!aiCtl(G))toMain();else aiStep()}if(G.over)done++;else cut++}catch(e){err++;if(msgs.length<5)msgs.push(String(e&&e.stack||e).slice(0,300))}}
 return{done,err,cut,msgs}},N);
console.log(`AI同士 ${N}戦: 終了 ${r.done} / エラー ${r.err} / 打ち切り ${r.cut}`);if(r.msgs.length)console.log(r.msgs.join('\n'));if(errs.length)console.log('ページのエラー:',errs.slice(0,5));
await b.close();process.exit(r.err||r.cut?1:0)})();
