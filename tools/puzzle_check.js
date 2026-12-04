// 詰めトレカの全問が今のルールで解けるかを確かめる(正解の手順を再生して、自分の勝ちで終わるか)
// 使い方: node tools/puzzle_check.js test.html
// 解けない問題があれば失敗。ルールを変えたときは tools/puzzle_gen.js で作り直す
const {chromium}=require('playwright'),path=require('path');
(async()=>{const f=path.resolve(process.argv[2]||'test.html');const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.fulfill({status:404,body:''}));
await p.goto('file://'+f);await p.waitForTimeout(800);
const r=await p.evaluate(()=>{const ng=[];const lv=[0,0,0,0];
 for(const z of PUZ){lv[z.lv]++;let g=null,e=null;try{g=pzBuild(z.sp,z.sol)}catch(x){e=x}
  // 正解の手順は1ターンの中で勝つこと(ターンを終える操作を含まない)
  if(e||!g||!g.over||g.over.w!==0||g.t!==(()=>{try{pzSet(z.sp);return G.t}catch(x){return -1}})())ng.push(z.id+(e?" "+String(e.message||e).slice(0,60):""))}
 G=null;return{n:PUZ.length,lv,ng}});
console.log(`詰めトレカ: ${r.n-r.ng.length} / ${r.n} 問が解ける(初級${r.lv[0]}・中級${r.lv[1]}・上級${r.lv[2]}・山札切れ${r.lv[3]})`);if(r.ng.length)console.log('解けない問題:',r.ng);if(errs.length)console.log('ページのエラー:',errs);
await b.close();process.exit(r.n>0&&!r.ng.length&&!errs.length?0:1)})();
