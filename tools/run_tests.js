// ページ内の自動テスト(runTests、ルールとカード効果など 130件)をブラウザで実行する
// 使い方: node tools/run_tests.js test.html
const {chromium}=require('playwright'),path=require('path');
(async()=>{const f=path.resolve(process.argv[2]||'test.html');const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.fulfill({status:404,body:''}));
await p.goto('file://'+f);await p.waitForTimeout(800);
const r=await p.evaluate(async()=>{const x=await runTests();return{n:x.length,ok:x.filter(t=>t.ok).length,ng:x.filter(t=>!t.ok).map(t=>t.name||t.n||JSON.stringify(t).slice(0,80))}});
console.log(`runTests: ${r.ok} / ${r.n} 合格`);if(r.ng.length)console.log('不合格:',r.ng);if(errs.length)console.log('ページのエラー:',errs);
await b.close();process.exit(r.ok===r.n&&!errs.length?0:1)})();
