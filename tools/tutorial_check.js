// チュートリアルの全章を、実際の画面で最後まで操作して確かめる(反映前の検証用)
// 使い方: node tools/tutorial_check.js <ページのHTMLファイル> [幅x高さ ...]
// 各ステップで、光っている操作(allow)をクリックし、それ以外は「次へ」を押す。章の最後まで進めなければ失敗。
const {chromium}=require('playwright');const path=require('path');
const file=path.resolve(process.argv[2]||'index.html');const sizes=(process.argv.slice(3).length?process.argv.slice(3):['1440x900','390x844']).map(s=>s.split('x').map(Number));
(async()=>{const b=await chromium.launch();let fails=0;
for(const [w,h] of sizes){const p=await b.newPage({viewport:{width:w,height:h}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.fulfill({status:404,body:''}));
 await p.goto('file://'+file);await p.waitForTimeout(800);
 const n=await p.evaluate(()=>TUT.length);
 for(let ch=0;ch<n;ch++){
  await p.evaluate(c=>{try{localStorage.clear()}catch(e){}tutStart(c)},ch);await p.waitForTimeout(300);
  let ok=false,last='',same=0,steps=0,why='';
  for(let k=0;k<80;k++){
   const st=await p.evaluate(()=>{if(!TUTS)return{gone:1};const s=tutStep();return s?{i:TUTS.step,end:!!s.end,allow:s.allow||null,auto:!!s.auto&&!s.wait,drag:s.drag&&!tutSp()?s.drag:null,s:s.s.slice(0,30)}:{none:1}});
   if(st.gone||st.none){why='途中でチュートリアルが終わった';break}
   if(st.end){ok=true;steps=st.i+1;break}
   const key=st.i+'|'+st.s;if(key===last){if(++same>=4){why=`ステップ${st.i+1}「${st.s}」から進まない`;break}}else{same=0;last=key}
   if(st.auto){await p.waitForTimeout(2400);continue}
   // ドラッグ&ドロップのステップ(PC):手札のカードをマウスで置き場所まで動かして離す
   if(st.drag){const r=await p.evaluate(d=>{const g=q=>{const e=document.querySelector(q);if(!e)return null;e.scrollIntoView({block:"center"});const b=e.getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2}};const f=g(d.from),t=g(d.to);return f&&t?{f:g(d.from),t}:null},st.drag);
    if(!r){why=`ステップ${st.i+1}「${st.s}」:ドラッグの場所が画面にない`;break}
    await p.mouse.move(r.f.x,r.f.y);await p.mouse.down();for(let k=1;k<=8;k++)await p.mouse.move(r.f.x+(r.t.x-r.f.x)*k/8,r.f.y+(r.t.y-r.f.y)*k/8);await p.mouse.up();await p.waitForTimeout(1100);
    const ok2=await p.evaluate(()=>!TUTS||tutStep()===null||!tutStep().drag);if(!ok2){why=`ステップ${st.i+1}「${st.s}」:ドラッグ&ドロップで進まない`;break}continue}
   if(st.allow){
    // 人と同じように、ほかの表示に隠れない位置までスクロールしてから、見えている点を押す
    const pt=await p.evaluate(sel=>{const els=[...document.querySelectorAll(sel)].filter(e=>e.offsetParent!==null);if(!els.length)return{none:1};
     for(const el of els)for(const blk of ["center","start","end","nearest"]){el.scrollIntoView({block:blk,inline:"center"});const r=el.getBoundingClientRect();
      for(const [fx,fy] of [[.5,.5],[.5,.25],[.5,.75],[.25,.5],[.75,.5]]){const x=r.x+r.width*fx,y=r.y+r.height*fy;if(x<0||y<0||x>innerWidth||y>innerHeight)continue;const t=document.elementFromPoint(x,y);if(t&&(t===el||el.contains(t)))return{x,y}}}
     return{covered:1}},st.allow);
    if(pt.none){why=`ステップ${st.i+1}「${st.s}」:光らせる場所(${st.allow})が画面にない`;break}
    if(pt.covered){why=`ステップ${st.i+1}「${st.s}」:光らせる場所がほかの表示に隠れていて押せない`;break}
    await p.mouse.click(pt.x,pt.y);await p.waitForTimeout(1100);continue}
   const nx=await p.$('[data-tnext]');if(!nx){why=`ステップ${st.i+1}「${st.s}」:次へボタンがない`;break}
   // 説明が自動で切り替わる途中で吹き出しが作り直されると、つかんだボタンが消えていることがある。そのときは次の回でやり直す
   try{await nx.click({timeout:3000})}catch(e){}await p.waitForTimeout(250)}
  const t=await p.evaluate(c=>TUT[c].t,ch);
  console.log(`${w}x${h} 第${ch+1}章 ${t}: ${ok?'OK('+steps+'ステップ)':'失敗 - '+why}`);if(!ok)fails++}
 if(errs.length){console.log(`${w}x${h} ページのエラー:`,errs.slice(0,3));fails++}
 await p.close()}
await b.close();console.log(fails?`失敗 ${fails}件`:'すべて合格');process.exit(fails?1:0)})();
