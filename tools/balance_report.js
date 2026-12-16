// カードバランスの自動分析:その晩の試合(tools/balance_run.js の出力)を結果のリポジトリに積み増し、報告を作る(計画は非公開リポジトリ sano-heroes-docs の docs/balance-plan.md)
// 使い方: node tools/balance_report.js --run <balance_run.js の出力先> --repo <結果のリポジトリ(sano-heroes-balance)のフォルダ>
// 作るもの(結果のリポジトリの中):
//   data/<版>/games.jsonl.gz  試合ごとの記録(同じ版のあいだは積み増す)
//   data/<版>/meta.json       版・カードデータ・晩ごとの試合数・デッキの名前
//   data/index.json           版の一覧(前の版との比較に使う)
//   reports/YYYY-MM-DD.md     その晩の報告
//   README.md                 最新の要約(その晩の報告と同じ中身)
//   decks/champions.json      王者モード(balance_run.js --champs)のとき:プロジェクトごとの王者デッキと入れ替えの記録。
//                             挑戦デッキが王者より、はっきり(片側95%で)勝ち越したら、いちばん良いものを次の王者にする
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const A=process.argv.slice(2),opt=(k,d)=>{const i=A.indexOf('--'+k);return i>=0?A[i+1]:d};
const runDir=path.resolve(opt('run','balance-out')),repo=path.resolve(opt('repo','balance-repo'));
const rd=f=>JSON.parse(fs.readFileSync(f,'utf8')),wr=(f,s)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s)};
const readGz=f=>fs.existsSync(f)?zlib.gunzipSync(fs.readFileSync(f)).toString('utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l)):[];

// ===== 1. 積み増す =====
const M=rd(path.join(runDir,'meta.json'));
const tonight=fs.readFileSync(path.join(runDir,'games.jsonl'),'utf8').split('\n').filter(Boolean).map(l=>({...JSON.parse(l),n:M.night}));
const idxF=path.join(repo,'data/index.json'),idx=fs.existsSync(idxF)?rd(idxF):[];
// 版の名前は APP_VER。同じ APP_VER でもカードデータが違えば別の版として数え直す
// 王者モードの試合は、前の方式(ランダムなデッキ)の試合と混ぜないよう別に数える
let key=M.ver+(M.mode==='champ'?'-champ':'');{const e=idx.find(x=>x.key===key);if(e&&e.hash!==M.hash)key=key+'-'+M.hash}
const dir=path.join(repo,'data',key),vmF=path.join(dir,'meta.json');
const VM=fs.existsSync(vmF)?rd(vmF):{ver:M.ver,hash:M.hash,nights:[],decks:{}};
const old=readGz(path.join(dir,'games.jsonl.gz'));
// 同じ晩をやり直したときは、その晩の分を入れ替える
const keep=old.filter(g=>g.n!==M.night),all=keep.concat(tonight);
VM.nights=VM.nights.filter(x=>x.night!==M.night).concat([{night:M.night,games:M.games,errors:M.errors,cut:M.cut,sec:M.sec,workers:M.workers,level:M.level}]);
M.decks.forEach(d=>{if(!VM.decks[d.code])VM.decks[d.code]={name:d.name,src:d.src}});
VM.pj=M.pj;VM.cards=M.cards;VM.level=M.level;
wr(path.join(dir,'games.jsonl.gz'),zlib.gzipSync(all.map(g=>JSON.stringify(g)).join('\n')+'\n'));
wr(vmF,JSON.stringify(VM,null,1));
{const e=idx.find(x=>x.key===key);const v={key,ver:M.ver,hash:M.hash,first:VM.nights[0].night,last:M.night,games:all.length};if(e)Object.assign(e,v);else idx.push(v);wr(idxF,JSON.stringify(idx,null,1))}

// ===== 2. 集計 =====
const PJN={};M.pj.forEach(p=>PJN[p.n]=p.name);const CD={};M.cards.forEach(c=>CD[c.n]=c);
const deckOf=code=>{const m=code.match(/^SH1-(\d+)-(.*)$/);return{pj:+m[1],cards:m[2]?m[2].split('.').map(Number):[]}};
function stats(games){const S={n:games.length,valid:0,bad:0,why:{},turns:0,first:[0,0],fd:[[0,0],[0,0]],pj:{},mx:{},deck:{},card:{},cardPj:{},pjSide:{}};
 const inc=(o,k,w)=>{const x=o[k]||(o[k]={n:0,w:0});x.n++;x.w+=w;return x};
 for(const g of games){S.why[g.why]=(S.why[g.why]||0)+1;if(g.w!==0&&g.w!==1){S.bad++;continue}S.valid++;S.turns+=g.t;
  S.first[0]++;S.first[1]+=g.w===g.f?1:0;S.fd[g.fd][0]++;S.fd[g.fd][1]+=g.w===g.f?1:0;
  const D=g.d.map(deckOf);
  for(const i of [0,1]){const w=g.w===i?1:0,d=D[i],o=D[1-i],cs=new Set(d.cards),pl=g.p[i]||{};
   if(d.pj!==o.pj)inc(S.pj,d.pj,w);inc(S.mx,d.pj+'>'+o.pj,w);
   const ds=inc(S.deck,g.d[i],w);ds.dm=(ds.dm||0)+g.dm[i];
   inc(S.pjSide,d.pj,w);
   for(const c of cs){const x=inc(S.card,c,w);if(c in pl){x.pn=(x.pn||0)+1;x.pw=(x.pw||0)+w}(x.decks||(x.decks=new Set())).add(g.d[i])}
   // 「入っていないとき」:そのカードを入れられるプロジェクトのデッキで、入っていない側
   for(const c of M.cards)if(!cs.has(c.n)&&c.ok.includes(d.pj)){const x=S.card[c.n]||(S.card[c.n]={n:0,w:0,decks:new Set()});x.on=(x.on||0)+1;x.ow=(x.ow||0)+w}
   // プロジェクトごとの入っている・いない(プロジェクトの強さの影響を除くため)
   for(const c of M.cards)if(c.ok.includes(d.pj)){const k=c.n+'@'+d.pj,x=S.cardPj[k]||(S.cardPj[k]={i:0,iw:0,o:0,ow:0});if(cs.has(c.n)){x.i++;x.iw+=w}else{x.o++;x.ow+=w}}}}
 return S}
// 95%の幅(Wilson)
const wil=(w,n)=>{if(!n)return[0,1];const z=1.96,p=w/n,d=1+z*z/n,c=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;return[c-h,c+h]};
const pc=v=>(v*100).toFixed(1),rate=(w,n)=>n?`${pc(w/n)}%`:'-',ci=(w,n)=>{if(!n)return'-';const[a,b]=wil(w,n);return`${pc(a)}〜${pc(b)}`};
// 差の幅(正規近似)
const diff=(w1,n1,w2,n2)=>{if(n1<1||n2<1)return null;const p1=w1/n1,p2=w2/n2,se=Math.sqrt(p1*(1-p1)/n1+p2*(1-p2)/n2);return{d:p1-p2,lo:p1-p2-1.96*se,hi:p1-p2+1.96*se}};
// プロジェクトの強さの影響を除いた差:プロジェクトごとの(入っている−入っていない)を、ばらつきの逆数で重みづけして平均
function adj(S,c){let sw=0,sd=0;for(const p of M.pj){const x=S.cardPj[c+'@'+p.n];if(!x||x.i<10||x.o<10)continue;
 const p1=x.iw/x.i,p2=x.ow/x.o,v=Math.max(1e-4,p1*(1-p1)/x.i+p2*(1-p2)/x.o);sw+=1/v;sd+=(p1-p2)/v}
 if(!sw)return null;const d=sd/sw,se=1/Math.sqrt(sw);return{d,lo:d-1.96*se,hi:d+1.96*se}}
const sg=x=>x==null?'-':(x>=0?'+':'')+(x*100).toFixed(1);
const dtx=r=>r?`${sg(r.d)}(${sg(r.lo)}〜${sg(r.hi)})`:'-';
const MINN=30; // これより少ない試合数は「まだ分からない」
const judge=(w,n)=>{if(n<MINN)return'まだ分からない';const[a,b]=wil(w,n);if(a>0.55)return'強い';if(b<0.45)return'弱い';if(w/n>0.55||w/n<0.45)return'まだ分からない(幅が広い)';return''};

const S=stats(all),SP=keep.length?stats(keep):null;

// ===== 2b. 王者の入れ替え(王者モード。今晩の試合だけで比べる) =====
let CU=null;
if(M.mode==='champ'){
 const cf=path.join(repo,'decks/champions.json'),CF=fs.existsSync(cf)?rd(cf):{};CF.pj=CF.pj||{};CF.history=CF.history||[];
 const tn={};for(const g of tonight){if(g.w!==0&&g.w!==1)continue;for(const i of[0,1]){const x=tn[g.d[i]]||(tn[g.d[i]]={n:0,w:0});x.n++;x.w+=g.w===i?1:0}}
 const rows=[];
 for(const p of M.pj){const ds=M.decks.filter(d=>deckOf(d.code).pj===p.n),ch=ds.find(d=>d.src==='champ');if(!ch)continue;
  const e=CF.pj[p.n]||{code:ch.code,gen:1,since:M.night},seed=!!(e.cands&&e.cands.length),c=tn[ch.code]||{n:0,w:0};
  const cs=ds.filter(d=>d.src==='chal').map(d=>{const x=tn[d.code]||{n:0,w:0};return{d,x,r:diff(x.w,x.n,c.w,c.n)}});
  let best=null;
  // 最初の晩(候補を比べる晩):王者を含めて、勝率がいちばん高いもの
  if(seed){for(const o of cs)if(o.x.n>=MINN&&o.x.w/o.x.n>(best?best.x.w/best.x.n:(c.n?c.w/c.n:0)))best=o}
  // ふだん:王者より、はっきり勝ち越したもの(差の片側95%の下限が0より上)の中で、差がいちばん大きいもの
  else for(const o of cs){if(o.x.n<MINN||c.n<MINN||!o.r)continue;const se=(o.r.hi-o.r.lo)/(2*1.96);if(o.r.d-1.645*se>0&&(!best||o.r.d>best.r.d))best=o}
  const ne={code:e.code||ch.code,gen:e.gen||1,since:e.since||M.night};
  if(best){ne.code=best.d.code;ne.gen=(e.gen||1)+1;ne.since=M.night;
   CF.history.push({night:M.night,ver:M.ver,pj:p.n,pjName:p.name,gen:ne.gen,from:ch.code,to:best.d.code,fromRate:c.n?+(c.w/c.n).toFixed(3):null,toRate:+(best.x.w/best.x.n).toFixed(3),games:best.x.n,how:seed?'候補の比較':'挑戦',name:best.d.name})}
  CF.pj[p.n]=ne;rows.push({p,ch,c,cs,best,seed,ne,g0:e.gen||1,since0:e.since})}
 CF.updated=M.night;wr(cf,JSON.stringify(CF,null,1));CU={rows,CF}}
const prevV=idx.filter(x=>x.key!==key).sort((a,b)=>a.last<b.last?-1:1).pop();
let SV=null,VV=null;if(prevV){const pd=path.join(repo,'data',prevV.key);SV=stats(readGz(path.join(pd,'games.jsonl.gz')));try{VV=rd(path.join(pd,'meta.json'))}catch(e){}}

// ===== 3. 報告 =====
const L=[];const P=s=>L.push(s);
const pjs=M.pj.map(p=>p.n),nmC=c=>CD[c]?`No.${c} ${CD[c].name}`:`No.${c}`,nmD=code=>(VM.decks[code]&&VM.decks[code].name)||code;
const tot=VM.nights.reduce((a,x)=>a+x.sec,0);
P(`# SANOヒーローズ カードバランスの自動分析`);P('');
P(`- 版:**${M.ver}**(カードデータ ${M.hash})。この版の結果は ${VM.nights.length} 晩分を積み増し(${VM.nights[0].night}〜${M.night})`);
P(`- 試合数:**${S.n}**(今晩 ${tonight.length}、勝敗のついた試合 ${S.valid}、エラー・打ち切り ${S.bad})。AI「${M.level==='strong'?'強い':M.level}」同士、今晩 ${M.workers}並列で ${Math.round(M.sec/60)}分(1試合 平均 ${(tonight.reduce((a,g)=>a+g.ms,0)/Math.max(1,tonight.length)/1000).toFixed(2)}秒)`);
if(M.mode==='champ')P(`- デッキの集まり(今晩):**王者モード**。プロジェクトごとの王者デッキ ${M.decks.filter(d=>d.src==='champ').length}・挑戦デッキ ${M.decks.filter(d=>d.src==='chal').length}。プロジェクトを均等に選び、その中のデッキを均等に選んで、ほかのプロジェクトの王者と対戦`);
else P(`- デッキの集まり(今晩):おすすめ ${M.decks.filter(d=>d.src==='rec').length}・デッキ研究 ${M.decks.filter(d=>d.src==='res').length}・ランダム ${M.decks.filter(d=>d.src==='rand').length}(ランダムは毎晩作り直す)。プロジェクトを均等に選び、その中のデッキを均等に選んで対戦`);
P(`- 数字の横の「〜」は95%の幅(信頼区間)。試合数が ${MINN} 未満、または幅が55%・45%をまたぐものは「まだ分からない」`);
P(`- **AI同士の結果です。** 人同士の対戦では、AIが上手に使えないカードの評価などが変わることがあります`);P('');
if(M.errors||M.cut){P(`> ⚠ 今晩、エラー ${M.errors}・打ち切り ${M.cut} がありました${M.errMsgs&&M.errMsgs.length?':'+M.errMsgs.join(' / '):''}`);P('')}

// 王者デッキ
if(CU){const cnt=code=>{const m={};deckOf(code).cards.forEach(n=>m[n]=(m[n]||0)+1);return m};
 const cardsTxt=code=>Object.entries(cnt(code)).map(([n,k])=>`${nmC(+n)}${k>1?'×'+k:''}`).join('、');
 const diffTxt=(a,b)=>{const x=cnt(a),y=cnt(b),o=[],i=[];for(const n in x)for(let j=0;j<x[n]-(y[n]||0);j++)o.push('−'+nmC(+n));for(const n in y)for(let j=0;j<y[n]-(x[n]||0);j++)i.push('+'+nmC(+n));return o.concat(i).join(' ')};
 P(`## プロジェクトごとの王者デッキ(今晩)`);P('');
 P('- 王者:そのプロジェクトでいちばん強いと分かっているデッキ。相手はいつも、ほかのプロジェクトの王者');
 P('- 挑戦デッキ:王者のカードを1〜2枚入れ替えたもの。王者より、はっきり勝ち越したら(差の片側95%の下限が0より上)、次の晩から新しい王者になる');P('');
 P('| プロジェクト | 王者 | 勝率(ほかの王者と) | 95%の幅 | 試合数 | 判定 | 今晩の入れ替え |');P('|---|---|---|---|---|---|---|');
 CU.rows.slice().sort((a,b)=>(b.c.n?b.c.w/b.c.n:0)-(a.c.n?a.c.w/a.c.n:0)).forEach(({p,c,best,seed,ne,g0,since0})=>
  P(`| ${p.name} | 第${g0}代${since0?'('+since0+'〜)':''} | ${rate(c.w,c.n)} | ${ci(c.w,c.n)} | ${c.n} | ${judge(c.w,c.n)} | ${best?(seed?'候補から選び直し':'第'+ne.gen+'代に交代')+'(勝率 '+rate(best.x.w,best.x.n)+')':(seed?'候補の比較で王者のまま':'なし')} |`));
 P('');P(`### 今晩の挑戦`);P('');P('| プロジェクト | 挑戦デッキ | 勝率 | 試合数 | 王者との差 | 結果 |');P('|---|---|---|---|---|---|');
 CU.rows.forEach(({p,ch,cs,best})=>cs.forEach(o=>P(`| ${p.name} | ${o.d.src==='chal'&&o.d.name.includes(':')?o.d.name.split(':').slice(1).join(':'):o.d.name} | ${rate(o.x.w,o.x.n)} | ${o.x.n} | ${o.r?dtx(o.r):'-'} | ${best&&best.d.code===o.d.code?'**王者になる**':''} |`)));
 P('');P(`### 王者同士の相性表(今晩、行のプロジェクトから見た勝率、かっこは試合数)`);P('');
 const cm={};const chc=new Set(CU.rows.map(r=>r.ch.code));for(const g of tonight){if((g.w!==0&&g.w!==1)||!chc.has(g.d[0])||!chc.has(g.d[1]))continue;for(const i of[0,1]){const k=deckOf(g.d[i]).pj+'>'+deckOf(g.d[1-i]).pj,x=cm[k]||(cm[k]={n:0,w:0});x.n++;x.w+=g.w===i?1:0}}
 P('| | '+pjs.map(p=>PJN[p]).join(' | ')+' |');P('|---|'+pjs.map(()=>'---').join('|')+'|');
 pjs.forEach(a=>P(`| **${PJN[a]}** | `+pjs.map(b=>{if(a===b)return'-';const x=cm[a+'>'+b];return x?`${Math.round(x.w/x.n*100)}%(${x.n})`:'-'}).join(' | ')+' |'));
 P('');P(`### 次の晩の王者デッキの中身`);P('');
 CU.rows.forEach(({p,ch,best,ne})=>P(`- **${p.name}**(第${ne.gen}代${best?'、今晩交代:'+diffTxt(ch.code,ne.code):''}):${cardsTxt(ne.code)} \`${ne.code}\``));
 P('');
 // カードの採用状況
 const AC=M.allCards||M.cards,use={};CU.rows.forEach(({p,ne})=>Object.entries(cnt(ne.code)).forEach(([n,k])=>(use[n]=use[n]||[]).push(p.name+(k>1?'×'+k:''))));
 const tried=new Set(M.decks.filter(d=>d.src==='chal').flatMap(d=>deckOf(d.code).cards));
 P(`## カードの採用状況(次の晩の王者デッキ)`);P('');
 P('よく使われるカード(王者に入っているプロジェクトの数が多い順):');P('');
 Object.entries(use).sort((a,b)=>b[1].length-a[1].length||a[0]-b[0]).slice(0,20).forEach(([n,l])=>P(`- ${nmC(+n)}:${l.length}プロジェクト(${l.join('、')})`));
 const un=AC.filter(c=>!use[c.n]);
 P('');P(`使われないカード(どの王者にも入っていない ${un.length}枚。「試した」は今晩の挑戦デッキに入れて試したもの):`);P('');
 P(un.map(c=>`${nmC(c.n)}${tried.has(c.n)?'(試した)':''}`).join('、')||'なし');P('');
 if(CU.CF.history.length){P(`### 王者の入れ替えの記録(新しい順に10件)`);P('');P('| 晩 | プロジェクト | 代 | 勝率 | 入れ替えたカード |');P('|---|---|---|---|---|');
  CU.CF.history.slice(-10).reverse().forEach(h=>P(`| ${h.night} | ${h.pjName} | 第${h.gen}代(${h.how}) | ${h.fromRate!=null?pc(h.fromRate)+'% → ':''}${pc(h.toRate)}% | ${diffTxt(h.from,h.to)} |`));P('')}
}

// 目立つもの
P(`## 目立つもの`);P('');
const hiP=[],hiC=[],unk=[];
for(const p of pjs){const x=S.pj[p];if(!x)continue;const j=judge(x.w,x.n);if(j==='強い'||j==='弱い')hiP.push(`- プロジェクト **${PJN[p]}**:${j}(勝率 ${rate(x.w,x.n)}、${ci(x.w,x.n)}、${x.n}試合)`);else if(j.startsWith('まだ'))unk.push(`プロジェクト ${PJN[p]}(${rate(x.w,x.n)}、${x.n}試合)`)}
const cardRows=Object.keys(S.card).map(Number).sort((a,b)=>a-b).map(c=>{const x=S.card[c];return{c,x,a:adj(S,c),o:diff(x.w,x.n,x.ow||0,x.on||0)}});
for(const r of cardRows){const{c,x,a}=r;if(!x.n)continue;const j=judge(x.w,x.n);
 const sig=a&&(a.lo>0.03||a.hi<-0.03);
 if(j==='強い'||j==='弱い'||sig)hiC.push({s:a?Math.abs(a.d):0,t:`- **${nmC(c)}**:入っているデッキの勝率 ${rate(x.w,x.n)}(${ci(x.w,x.n)}、${x.n}試合)${j==='強い'||j==='弱い'?' → '+j:''}${a?`/ プロジェクトの影響を除いた差 ${dtx(a)}${sig?(a.d>0?' → 入れると勝ちやすい':' → 入れると負けやすい'):''}`:''}`});
 else if(j.startsWith('まだ')&&x.n>=10)unk.push(`${nmC(c)}(${rate(x.w,x.n)}、${x.n}試合)`)}
if(!hiP.length&&!hiC.length)P('- はっきり偏っているものは、まだありません');
hiP.forEach(P);hiC.sort((a,b)=>b.s-a.s).slice(0,25).forEach(r=>P(r.t));
if(unk.length){P('');P(`まだ分からない(偏っていそうだが試合数が足りない):${unk.slice(0,30).join('、')}`)}
P('');

// 変化
const chg=(title,B)=>{if(!B)return;P(`## ${title}`);P('');P('| プロジェクト | 勝率 | 前 | 差 |');P('|---|---|---|---|');
 for(const p of pjs){const x=S.pj[p],y=B.pj[p];if(!x)continue;P(`| ${PJN[p]} | ${rate(x.w,x.n)}(${x.n}) | ${y?rate(y.w,y.n)+'('+y.n+')':'-'} | ${y&&y.n&&x.n?sg(x.w/x.n-y.w/y.n):'-'} |`)}
 const cc=cardRows.filter(r=>B.card[r.c]&&B.card[r.c].n>=MINN&&r.x.n>=MINN).map(r=>{const y=B.card[r.c];return{r,y,d:r.x.w/r.x.n-y.w/y.n}}).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).slice(0,10);
 if(cc.length){P('');P('カード(入っているデッキの勝率の変化が大きい順):');cc.forEach(({r,y,d})=>P(`- ${nmC(r.c)}:${rate(r.x.w,r.x.n)} ← ${rate(y.w,y.n)}(${sg(d)})`))}
 P('')};
if(SP)chg(`前の晩までとの変化(同じ版、${keep.length}試合 → ${all.length}試合)`,SP);
if(SV)chg(`前の版(${prevV.ver}${prevV.key!==prevV.ver?'・'+prevV.hash:''}、${prevV.games}試合)との比較`,SV);
if(SV&&VV&&VV.cards){const before={};VV.cards.forEach(c=>before[c.n]=c);const ch=M.cards.filter(c=>!before[c.n]||JSON.stringify(before[c.n])!==JSON.stringify(c)).map(c=>nmC(c.n));
 if(ch.length){P(`前の版から、名前・コスト・属性・入れられるプロジェクトが変わったカード:${ch.join('、')}`);P('')}}

// プロジェクト
P(`## プロジェクトごとの勝率`);P('');P('同じプロジェクト同士の試合は除いています。');P('');
P('| プロジェクト | 勝率 | 95%の幅 | 試合数 | 判定 |');P('|---|---|---|---|---|');
pjs.slice().sort((a,b)=>{const x=S.pj[a],y=S.pj[b];return(y&&y.n?y.w/y.n:0)-(x&&x.n?x.w/x.n:0)}).forEach(p=>{const x=S.pj[p]||{n:0,w:0};P(`| ${PJN[p]} | ${rate(x.w,x.n)} | ${ci(x.w,x.n)} | ${x.n} | ${judge(x.w,x.n)} |`)});
P('');P(`### 相性表(行のプロジェクトから見た勝率、かっこは試合数)`);P('');
P('| | '+pjs.map(p=>PJN[p]).join(' | ')+' |');P('|---|'+pjs.map(()=>'---').join('|')+'|');
pjs.forEach(a=>P(`| **${PJN[a]}** | `+pjs.map(b=>{if(a===b)return'-';const x=S.mx[a+'>'+b];return x?`${Math.round(x.w/x.n*100)}%(${x.n})`:'-'}).join(' | ')+' |'));
P('');

// 先攻・後攻と試合の長さ
P(`## 先攻・後攻と試合の長さ`);P('');
P(`- 先攻の勝率:${rate(S.first[1],S.first[0])}(${ci(S.first[1],S.first[0])}、${S.first[0]}試合)`);
P(`  - 先攻1ターン目のドローなし:${rate(S.fd[0][1],S.fd[0][0])}(${S.fd[0][0]}試合)/ あり:${rate(S.fd[1][1],S.fd[1][0])}(${S.fd[1][0]}試合)`);
P(`- 平均ターン数:${S.valid?(S.turns/S.valid).toFixed(1):'-'}`);
P(`- 決着の仕方:${Object.entries(S.why).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${v}(${pc(v/S.n)}%)`).join('、')}`);
P('');

// デッキ
P(`## デッキごとの勝率(${MINN}試合以上、上位15と下位5)`);P('');
const dk=Object.entries(S.deck).filter(([,x])=>x.n>=MINN).sort((a,b)=>b[1].w/b[1].n-a[1].w/a[1].n);
const drow=([code,x])=>P(`| ${nmD(code)} | ${PJN[deckOf(code).pj]} | ${rate(x.w,x.n)} | ${ci(x.w,x.n)} | ${x.n} | ${Math.round(x.dm/x.n)} | \`${code}\` |`);
P('| デッキ | プロジェクト | 勝率 | 95%の幅 | 試合数 | 与えたダメージ(平均) | デッキコード |');P('|---|---|---|---|---|---|---|');
dk.slice(0,15).forEach(drow);if(dk.length>20)P('| … | | | | | | |');dk.slice(Math.max(15,dk.length-5)).forEach(drow);
P('');

// カード
P(`## カードごと`);P('');
P('- 入っている:そのカードが入っているデッキの勝率 / 入っていない:入れられるのに入っていないデッキの勝率');
P('- 除いた差:同じプロジェクトの中で「入っている−入っていない」を比べて平均した差(プロジェクトの強さの影響を除いた値。どちらも10試合以上のプロジェクトだけ)');
P('- 場に出た:そのカードを場に出した(アイテムは使った)試合での勝率');P('');
P('| カード | 入っている | 試合数 | 入っていない | 差 | 除いた差 | 場に出た | 採用デッキ数 | 判定 |');P('|---|---|---|---|---|---|---|---|---|');
for(const{c,x,a,o}of cardRows){if(!x.n&&!x.on)continue;P(`| ${nmC(c)} | ${rate(x.w,x.n)}(${ci(x.w,x.n)}) | ${x.n} | ${rate(x.ow||0,x.on||0)} | ${o?sg(o.d):'-'} | ${dtx(a)} | ${x.pn?rate(x.pw,x.pn)+'('+x.pn+')':'-'} | ${x.decks?x.decks.size:0} | ${x.n?judge(x.w,x.n):'まだ分からない'} |`)}
P('');
P('## 晩ごとの記録(この版)');P('');P('| 晩 | 試合数 | エラー | 打ち切り | 時間 | 並列 |');P('|---|---|---|---|---|---|');
VM.nights.forEach(x=>P(`| ${x.night} | ${x.games} | ${x.errors} | ${x.cut} | ${Math.round(x.sec/60)}分 | ${x.workers} |`));
P('');P(`(作成:tools/balance_report.js。試合ごとの記録は data/${key}/games.jsonl.gz)`);

const md=L.join('\n')+'\n';
wr(path.join(repo,'reports',M.night+'.md'),md);
wr(path.join(repo,'README.md'),md.replace('# SANOヒーローズ カードバランスの自動分析',`# SANOヒーローズ カードバランスの自動分析(最新:${M.night})\n\n過去の報告は [reports/](reports/) にあります。`));
if(!process.argv.includes('--quiet'))console.log(`報告を作成:reports/${M.night}.md(版 ${key}、${all.length}試合)`);
