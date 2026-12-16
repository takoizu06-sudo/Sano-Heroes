// カードバランスの自動分析:AI同士の対戦をたくさん回して、試合ごとの記録を作る(計画は非公開リポジトリ sano-heroes-docs の docs/balance-plan.md)
// ブラウザは使わず、ページのゲーム処理(連続対戦の Web Worker と同じもの)を node の vm で読み込み、コアの数だけ並列に回す。
// 使い方: node tools/balance_run.js test.html [--minutes 120] [--workers コア数] [--out 出力先フォルダ] [--level strong] [--rand 4] [--games 上限] [--champs 王者デッキのファイル] [--chal 2]
//   --champs があるとき(王者モード):プロジェクトごとの王者デッキ1つと、王者を1〜2枚入れ替えた挑戦デッキ(--chal 個)だけで対戦する。
//     相手はいつも「ほかのプロジェクトの王者」。王者の入れ替えは tools/balance_report.js が行い、同じファイルに書き戻す。
//     ファイル(非公開リポジトリ sano-heroes-balance の decks/champions.json)の形:
//     {"pj":{"<プロジェクト番号>":{"code":"SH1-…","gen":1,"since":"YYYY-MM-DD","cands":[{"code","name"}](任意。あれば挑戦デッキの代わりに使う)}},"history":[…]}
//   --champs が無いとき:おすすめデッキ+研究のデッキ+ランダムなデッキ(前の方式)
//   出力:<出力先>/games.jsonl(1行1試合)と <出力先>/meta.json(版・デッキの集まり・試合数など)
// 集計と報告は tools/balance_report.js
const fs=require('fs'),path=require('path'),vm=require('vm'),os=require('os'),crypto=require('crypto');
const {Worker,isMainThread,parentPort,workerData}=require('worker_threads');

// ページから、ゲーム処理の入ったスクリプトを取り出す(描画は止める)
function gameSrc(html){const re=/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;let m;
 while((m=re.exec(html))){let t=m[1];if(!t.includes('const C=['))continue;
  const i=t.lastIndexOf('\nrender();');if(i>=0)t=t.slice(0,i)+'\n'+t.slice(i+10);
  return t.replace('function render(){','function render(){return;')}
 throw new Error('ゲーム処理のスクリプトが見つかりません')}
// vm にページの処理を読み込む。場に出したカード・与えたダメージを数えるため、関数を包む(先読み SIM 中は数えない)
function load(html){const ctx={console,setTimeout,clearTimeout,setInterval:()=>0,clearInterval(){},performance,navigator:{hardwareConcurrency:1}};ctx.self=ctx;
 vm.createContext(ctx);vm.runInContext(gameSrc(html)+'\n;BATCH=1;',ctx,{filename:'game.js'});
 vm.runInContext(`var BREC=null;
 {const F=place;place=function(pi,c,s,eff){if(!SIM&&BREC&&G&&!(c in BREC.p[pi]))BREC.p[pi][c]=G.t;return F.apply(this,arguments)}}
 {const F=itemEffect;itemEffect=function(pi,c){if(!SIM&&BREC&&G&&!(c in BREC.p[pi]))BREC.p[pi][c]=G.t;return F.apply(this,arguments)}}
 {const F=fx;fx=function(o){if(!SIM&&BREC&&o&&o.k==="dmg"&&o.v>0&&(o.pi===0||o.pi===1))BREC.dm[1-o.pi]+=o.v;return F.apply(this,arguments)}}`,ctx);
 return ctx}

if(!isMainThread){
 // ===== 並列に回す側 =====
 const ctx=load(workerData.html);ctx.__lv=workerData.level;
 const play=vm.runInContext(`(function(a,b,first,fdraw,lv){cfg={p0:a.pj,p1:b.pj,d0:a.cards,d1:b.cards,first,fdraw,ctl:[lv,lv]};G=null;BREC={p:[{},{}],dm:[0,0]};
  let r;try{newGame();G.steps=0;while(!G.over&&G.steps++<5000)btStep();
   r=G.over?{w:G.over.w,t:G.t,why:String(G.over.why).replace(/\\(.*\\)/,"")}:{w:-1,t:G.t,why:"打ち切り"}}
  catch(err){r={w:-1,t:G?G.t:0,why:"エラー",err:String(err&&err.message||err).slice(0,200)}}
  r.p=BREC.p;r.dm=BREC.dm;BREC=null;return JSON.parse(JSON.stringify(r))})`,ctx);
 parentPort.on('message',m=>{if(m.stop)return process.exit(0);const t0=Date.now();const r=play(m.a,m.b,m.first,m.fdraw,workerData.level);r.ms=Date.now()-t0;r.k=m.k;parentPort.postMessage(r)});
 parentPort.postMessage({ready:1});
 return}

// ===== まとめる側 =====
const A=process.argv.slice(2),opt=(k,d)=>{const i=A.indexOf('--'+k);return i>=0?A[i+1]:d};
const file=path.resolve(A[0]&&!A[0].startsWith('--')?A[0]:'test.html');
const minutes=+opt('minutes',120),nw=Math.max(1,+opt('workers',os.cpus().length)),level=opt('level','strong'),nRand=+opt('rand',4),maxGames=+opt('games',1e9);
// --quiet:画面(GitHub Actions の記録は誰でも見られる)には何も出さない。結果は --out のファイルだけ
// --research <md>:デッキ研究の記録(非公開リポジトリ sano-heroes-docs の docs/deck-research.md)。無ければ研究のデッキは使わない
const quiet=process.argv.includes('--quiet');if(quiet)console.log=()=>{};
const research=opt('research','');
const out=path.resolve(opt('out','balance-out'));fs.mkdirSync(out,{recursive:true});
const html=fs.readFileSync(file,'utf8');
const ctx=load(html);
const info=vm.runInContext(`({ver:APP_VER,pj:PJ.map(c=>({n:c.n,name:c.name})),recd:RECD.map(r=>({name:r.name,code:r.code})),cards:C.filter(c=>c.t!=="PROJECT").map(c=>({imp:IMP.has(c.n)||IMPI.includes(c.n),n:c.n,name:c.name,t:c.t,a:c.a,cost:c.cost,ok:PJ.filter(p=>legal(p.n,c)).map(p=>p.n)})),data:JSON.stringify({C,R})})`,ctx);
// 王者モード:使えるカード(実装済み)の一覧。報告の「使われないカード」に使う
const allCards=info.cards.filter(c=>c.imp).map(({imp,...c})=>c);
const hash=crypto.createHash('sha256').update(info.data).digest('hex').slice(0,10);
const {fromCode,toCode,validate}=vm.runInContext('({fromCode,toCode,validate})',ctx);

// デッキの集まり:おすすめデッキ(RECD)+デッキ研究の主要デッキ+プロジェクトごとのランダムなデッキ(毎晩作り直す)
const decks=[],seen=new Set();
function add(code,name,src){const d=fromCode(code);if(!d)return console.log(`読めないデッキコード(${name}): ${code}`);
 const e=validate(d.pj,d.cards);if(e&&e.length)return console.log(`ルールに合わないので除外(${name}): ${e.join(' / ')}`);
 const c=toCode(d);if(seen.has(c))return;seen.add(c);decks.push({code:c,name,src,pj:d.pj,cards:[...d.cards]})}
const champF=opt('champs',''),nChal=+opt('chal',2);
const CH=champF&&fs.existsSync(champF)?JSON.parse(fs.readFileSync(champF,'utf8')):null;
const pick=a=>a[Math.floor(Math.random()*a.length)];
// 王者のカードを1〜2枚、そのプロジェクトで使える別のカードに入れ替える(ルールに合うものだけ)
function mutate(pj,cards){const pool=allCards.filter(c=>c.ok.includes(pj)).map(c=>c.n);
 for(let tr=0;tr<300;tr++){const d=[...cards],k=Math.random()<0.5?1:2;for(let i=0;i<k;i++)d[Math.floor(Math.random()*d.length)]=pick(pool);
  const e=validate(pj,d);if(e&&e.length)continue;const code=toCode({pj,cards:d});if(seen.has(code))continue;
  const cnt={};cards.forEach(n=>cnt[n]=(cnt[n]||0)+1);const inn=[];d.forEach(n=>{if(cnt[n])cnt[n]--;else inn.push(n)});const out=[];for(const n in cnt)for(let i=0;i<cnt[n];i++)out.push(+n);
  if(!inn.length)continue;return{cards:d,out,inn}}
 return null}
const nmC=n=>{const c=info.cards.find(x=>x.n===n);return c?c.name:'No.'+n};
if(CH){
 for(const p of info.pj){const e=CH.pj&&CH.pj[p.n];let code=e&&e.code;
  if(!code){for(let tr=0;tr<50&&!code;tr++){const cards=vm.runInContext(`mkDeck(${p.n})`,ctx);const v=validate(p.n,cards);if(!v||!v.length)code=toCode({pj:p.n,cards})}}
  const n0=decks.length;add(code,`王者(${p.name})${e&&e.gen?' 第'+e.gen+'代':''}`,'champ');
  if(decks.length===n0)throw new Error(`王者デッキが読めません(プロジェクト No.${p.n})`);
  const ch=decks[n0];
  if(e&&e.cands&&e.cands.length)e.cands.forEach(c=>add(c.code,c.name,'chal'));
  else for(let k=0;k<nChal;k++){const m=mutate(p.n,ch.cards);if(!m)continue;
   add(toCode({pj:p.n,cards:m.cards}),`挑戦${k+1}(${p.name}):${m.out.map(n=>'−'+nmC(n)).join(' ')} ${m.inn.map(n=>'+'+nmC(n)).join(' ')}`,'chal')}}
}else{
info.recd.forEach(r=>add(r.code,r.name,'rec'));
{const md=research?path.resolve(research):path.join(path.dirname(file),'docs/deck-research.md');
 if(fs.existsSync(md)){let bold='';for(const ln of fs.readFileSync(md,'utf8').split('\n')){const b=[...ln.matchAll(/\*\*(.+?)\*\*/g)].map(x=>x[1]);
  for(const m of ln.matchAll(/SH1-\d+-[\d.]+/g)){let nm;if(ln.startsWith('|'))nm=ln.split('|')[1].trim();else nm=(b[0]||bold).replace(/^.*=\s*/,'').trim();add(m[0].replace(/\.$/,''),'研究:'+nm,'res')}
  if(b.length)bold=b[b.length-1]}}}
for(const p of info.pj)for(let k=0;k<nRand;k++){let ok=false;for(let tr=0;tr<50&&!ok;tr++){const cards=vm.runInContext(`mkDeck(${p.n})`,ctx);const e=validate(p.n,cards);if(!e||!e.length){const n0=decks.length;add(toCode({pj:p.n,cards}),`ランダム${k+1}(${p.name})`,'rand');ok=decks.length>n0}}}
}
{const used=new Set(decks.flatMap(d=>d.cards));info.cards=info.cards.filter(c=>c.imp||used.has(c.n)).map(({imp,...c})=>c)}
const byPj={};decks.forEach((d,i)=>(byPj[d.pj]=byPj[d.pj]||[]).push(i));const pjs=Object.keys(byPj).map(Number);
const champOf={};decks.forEach((d,i)=>{if(d.src==='champ')champOf[d.pj]=i});
console.log(CH?`版 ${info.ver}(カードデータ ${hash})/ 王者モード:王者 ${Object.keys(champOf).length}・挑戦 ${decks.filter(d=>d.src==='chal').length} / AI ${level} / ${nw}並列 / ${minutes}分`
 :`版 ${info.ver}(カードデータ ${hash})/ デッキ ${decks.length}(おすすめ ${decks.filter(d=>d.src==='rec').length}・研究 ${decks.filter(d=>d.src==='res').length}・ランダム ${decks.filter(d=>d.src==='rand').length})/ AI ${level} / ${nw}並列 / ${minutes}分`);

// 組み合わせ:プロジェクトを均等に選び、その中のデッキを均等に選ぶ。先攻・後攻と先攻1ターン目のドローあり・なしは4試合で一巡
// 王者モード:プロジェクトを均等に選び、その中のデッキ(王者か挑戦)を均等に選んで、ほかのプロジェクトの王者と戦わせる
let k=0;const nextGame=()=>{const pa=pick(pjs),a=pick(byPj[pa]),b=CH?champOf[pick(pjs.filter(p=>p!==pa))]:pick(byPj[pick(pjs)]),g={k,ai:a,bi:b,a:{pj:decks[a].pj,cards:decks[a].cards},b:{pj:decks[b].pj,cards:decks[b].cards},first:k%2,fdraw:(k>>1)%2};k++;return g};
const gf=fs.openSync(path.join(out,'games.jsonl'),'w');
const night=new Date(Date.now()+9*3600e3).toISOString().slice(0,10);
const t0=Date.now(),tEnd=t0+minutes*60e3;let done=0,errs=0,cut=0,busy=0;const errMsgs=[];
const meta=()=>({ver:info.ver,hash,night,level,workers:nw,minutes,games:done,errors:errs,cut,sec:Math.round((Date.now()-t0)/1000),decks:decks.map(d=>({code:d.code,name:d.name,src:d.src})),pj:info.pj,cards:info.cards,errMsgs,
 ...(CH?{mode:'champ',allCards}:{})});
let last=0;const prog=()=>{if(Date.now()-last<30e3)return;last=Date.now();console.log(`  ${Math.round((Date.now()-t0)/60e3)}分 ${done}試合(エラー ${errs}・打ち切り ${cut})`)};
const fin=()=>{fs.closeSync(gf);fs.writeFileSync(path.join(out,'meta.json'),JSON.stringify(meta(),null,1));
 console.log(`終了:${done}試合(エラー ${errs}・打ち切り ${cut})/ ${Math.round((Date.now()-t0)/1000)}秒 → ${out}`);if(errMsgs.length)console.log(errMsgs.join('\n'));process.exit(0)};
for(let w=0;w<nw;w++){const W=new Worker(__filename,{workerData:{html,level}});busy++;const cur={};
 const send=()=>{if(Date.now()>=tEnd||k>=maxGames){W.postMessage({stop:1});return}const g=nextGame();cur.g=g;W.postMessage(g)};
 W.on('message',r=>{if(!r.ready){const g=cur.g;if(r.why==='エラー'){errs++;if(errMsgs.length<5)errMsgs.push(r.err)}if(r.why==='打ち切り')cut++;done++;
   fs.writeSync(gf,JSON.stringify({d:[decks[g.ai].code,decks[g.bi].code],f:g.first,fd:g.fdraw,w:r.w,t:r.t,why:r.why,p:r.p,dm:r.dm,ms:r.ms})+'\n');prog()}
  send()});
 W.on('exit',()=>{if(--busy===0)fin()});
 W.on('error',e=>{errs++;errMsgs.push(String(e&&e.message||e).slice(0,200))})}
