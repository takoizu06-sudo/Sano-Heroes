// 詰めトレカの問題を自動で作る(計画は非公開リポジトリ sano-heroes-docs の docs/puzzle-plan.md)。ページには入れない道具
// 使い方: node tools/puzzle_gen.js test.html [分数=20] [--write]
//   AI「強い」同士の対戦をたくさん回し、各ターンのメインフェイズの始めの盤面から「このターンのうちに勝つ手順」を総当たりで探す。
//   良い問題だけを選んで難しさで初級・中級・上級に分け、--write を付けると test.html の PUZ_BEGIN〜PUZ_END を置き換える。
//   ページを4つ並べて同時に探す(CPU の数に合わせる)。
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
const file=path.resolve(process.argv[2]||'test.html'),MIN=+(process.argv[3]||20),WRITE=process.argv.includes('--write');
const PER=10;// 1段階の問題数(2026-12-01 本人「問題数を絞って難易度を上げて」で 30→10)

// ===== ページの中で動かす部分 =====
function pageInit(){
 // 今の盤面でできる操作の一覧。[関数名, 引数…]。相手の選択(相手の番の選択)も同じ形で返す
 window.pzMoves=function(onlyAtk){const q=G.pend[0],me=G.a,M=[];
  if(q){const pi=owner(q);
   if(q.k==="tgt")cands(q).forEach(([a,s])=>M.push(["pTgt",a,s]));
   else if(q.k==="pick"){const seen=new Set();plist(q).forEach(([c,i])=>{if(!seen.has(c)){seen.add(c);M.push(["pPick",i])}})}
   else if(q.k==="pickpw"){const seen=new Set();G.p[q.ow].pw.forEach((x,i)=>{const k=x.c+"|"+x.u;if(!seen.has(k)){seen.add(k);M.push(["pPw",i])}})}
   else if(q.k==="attr")["活","光","絆","緑","守"].forEach(a=>M.push(["pAttr",a]));
   else if(q.k==="slot")fs(q.pi,q.only,q.c).forEach(s=>M.push(["pSlot",s]));
   else if(q.k==="yn")M.push(["pYes"]);
   else if(q.k==="y52"){M.push(["p52",true]);M.push(["p52",false])}
   else if(q.k==="play22")["f",0,1].filter(s=>!hh(q.pi,s)).forEach(s=>M.push(["p22",s]));
   else if(q.k==="redir"){M.push(["pRedir",-1]);q.opts.forEach((o,k)=>M.push(["pRedir",k]))}
   else if(q.k==="ord")ordSrcs(ordGrp(q)).forEach((x,k)=>M.push(["pOrd",k]));
   if((q.opt||q.k==="yn"||q.k==="play22")&&q.k!=="redir"&&q.k!=="y52")M.push(["pSkip"]);
   return M}
  if(G.ph!=="main"||G.over)return M;const p=G.p[me],op=1-me,blk=hs(op).some(x=>x.s==="f"&&x.h.c===24);
  // 攻撃(画面の onclick と同じ条件)
  ["f",0,1].forEach(s=>{const H=hh(me,s);if(!H||!canAtk(me,s))return;const tg=[];
   if(m42ok(me,s)){hs(op).forEach(x=>{if(!(H.m42||[]).includes(x.h.id))tg.push(x.s)})}
   else if(H.at)tg.push("f");
   else{hs(op).forEach(x=>tg.push(x.s));if(!noPj(me)&&(!G.p[op].f||(s==="f"&&H.c===64)))tg.push("p")}
   tg.forEach(t=>{if(t==="p"||hh(op,t))M.push(["attack",me,s,t])})});
  if(onlyAtk)return M;
  const seen=new Set();p.hand.forEach((c,i)=>{if(seen.has(c))return;seen.add(c);const d=CB[c];
   if(!G.added)M.push(["addPower",i]);
   if(d.t==="HERO"){if(free(p)>=costOf(me,c))slotsFor(me,c).forEach(s=>M.push(["play",i,s]))}
   else if(d.t==="ITEM"&&!blk&&free(p)>=d.cost&&canUse(c))M.push(["useItem",i])});
  const F=hh(me,"f");if(F&&F.c===70&&!F.u70&&p.life.length)M.push(["u70"]);
  if(F&&F.c===9&&!F.u9&&G.p[op].f&&hs(op).some(x=>x.s!=="f"))M.push(["s9","f"]);
  return M};
 const key=()=>JSON.stringify([G.p,G.pend,G.T,G.added,G.addN,G.ph,G.over]);
 // 深さ d までで、自分(ME)が勝つ手順を探す。相手の選択はどれを選ばれても勝てること(すべての枝)
 window.pzSolve=function(d,onlyAtk,lim){const ME=G.a;let nodes=0;const seen=new Map();
  function rec(d){if(G.over)return G.over.w===ME?[]:null;if(d<=0||nodes++>lim)return null;const k=key();if((seen.get(k)??-1)>=d)return null;seen.set(k,d);
   const M=pzMoves(onlyAtk);if(!M.length)return null;const q=G.pend[0],opp=q&&owner(q)!==ME,save=G;
   if(opp){let first=null;for(const m of M){G=JSON.parse(JSON.stringify(save));let r=null;try{globalThis[m[0]](...m.slice(1));r=rec(d-1)}catch(e){r=null}G=save;if(!r)return null;if(!first)first=[m,...r]}return first}
   for(const m of M){G=JSON.parse(JSON.stringify(save));let r=null;try{globalThis[m[0]](...m.slice(1));r=rec(d-1)}catch(e){r=null}G=save;if(r)return[m,...r]}return null}
  SIM++;try{for(let dd=1;dd<=d;dd++){const r=rec(dd);if(r)return{sol:r,nodes};if(nodes>lim)break}return{sol:null,nodes}}finally{SIM--}};
 // 盤面(G)から問題の形を取り出す(手番の人を p0 にする)
 window.pzSpec=function(seed){const a=G.a,P=i=>{const p=G.p[i],h=x=>x?(x.ov?{c:x.c,ov:x.ov}:x.c):null;return{pj:p.pj,f:h(p.f),b:[h(p.b[0]),h(p.b[1])],hand:[...p.hand],pw:p.pw.map(x=>x.c),disc:[...p.disc],life:[...p.life],deck:[...p.deck]}};
  return{t:G.t,seed,p0:P(a),p1:P(1-a)}};
 // 1つの盤面を調べる。良い問題なら情報を返す
 window.pzEval=function(sp){const keepG=G,keepC=cfg;try{
  pzSet(sp);const base=JSON.parse(JSON.stringify(G));
  const r=pzSolve(11,false,15000);if(!r.sol)return{ng:"解けない"};
  // 攻撃だけで勝てるものは捨てる
  G=JSON.parse(JSON.stringify(base));const ra=pzSolve(11,true,4000);if(ra.sol)return{ng:"攻撃だけ"};
  const sol=r.sol,n=sol.filter(m=>!["pRedir","p52"].includes(m[0])).length;if(n<4)return{ng:"短い"};
  // 攻撃以外の手(登場・アイテム・パワー・スイッチ・効果の起動)を2つ以上使わないと勝てないものだけ残す
  const prep=sol.filter(m=>["play","useItem","addPower","sw","u70","s9"].includes(m[0])).length;if(prep<2)return{ng:"簡単すぎ"};
  // 最初の一手のうち、勝てるものの割合
  G=JSON.parse(JSON.stringify(base));const M=pzMoves(false);let win=0;
  for(const m of M){G=JSON.parse(JSON.stringify(base));SIM++;try{globalThis[m[0]](...m.slice(1))}catch(e){}finally{SIM--}const rr=pzSolve(10,false,6000);if(rr.sol||(G.over&&G.over.w===0))win++;if(win>2)break}
  // 最初の一手で勝ちにつながるのが2つまで、かつ全体の1/4以下
  if(win>2||win>M.length/4)return{ng:"勝てる一手が多い"};
  // 運に左右されないか:種を変えて(山札も混ぜて)同じ手順で勝てるか
  const acts=sol.map(m=>[RECF.indexOf(m[0]),...m.slice(1)]);
  for(const s2 of [7,99,12345,777777]){const sp2=JSON.parse(JSON.stringify(sp));sp2.seed=s2;[0,1].forEach(i=>{const d=sp2["p"+i].deck;for(let j=d.length-1;j>0;j--){const k=(s2*(j+3)*2654435761>>>0)%(j+1);[d[j],d[k]]=[d[k],d[j]]}});
   let g;try{g=pzBuild(sp2,acts)}catch(e){return{ng:"再現できない"}}if(!g.over||g.over.w!==0)return{ng:"運に左右される"}}
  {let g;try{g=pzBuild(sp,acts)}catch(e){return{ng:"再現できない"}}if(!g.over||g.over.w!==0)return{ng:"再現できない"}}
  const ch=sol.filter(m=>m[0].startsWith("p")&&m[0]!=="play").length,use=sol.filter(m=>m[0]==="useItem"||m[0]==="play").length;
  const wrong=M.length?1-win/M.length:0,score=n*1.0+ch*1.2+use*0.8+prep*0.8+wrong*4;
  const cards=[...new Set([sp.p0.f,...sp.p0.b,...sp.p1.f?[sp.p1.f]:[],...sp.p1.b].filter(Boolean).map(x=>x.c??x).concat(sp.p0.hand))];
  return{ok:1,acts,n,score,M:M.length,win,cards,nodes:r.nodes}}catch(e){return{ng:"エラー "+String(e&&e.message||e).slice(0,80)}}finally{G=keepG;cfg=keepC}};
 // AI同士で1試合して、問題になりそうな盤面を集める
 window.pzHarvest=function(gi){const out=[],PJS=PJ.map(c=>c.n);const keepG=G,keepC=cfg;BATCH++;
  try{cfg={p0:PJS[gi%PJS.length],p1:PJS[(gi*7+3)%PJS.length],first:gi%2,fdraw:1,ctl:["strong","strong"],seed:1000+gi};G=null;newGame();let st=0,lastT=-1;
   while(!G.over&&st++<4000){if(G.ph==="main"&&!G.pend.length&&G.t!==lastT&&G.t>=3){lastT=G.t;const op=G.p[1-G.a];
     const heroes=hs(0).length+hs(1).length;if(op.life.length<=3&&heroes<=6&&G.p[G.a].hand.length<=7)out.push(pzSpec(gi*1000+G.t))}
    btStep()}}catch(e){}finally{BATCH--;G=keepG;cfg=keepC}return out};
}

(async()=>{const b=await chromium.launch();const W=4,T0=Date.now(),found=[],stat={};let gi=0,seen=0,lastLog=Date.now();
 const pages=[];for(let w=0;w<W;w++){const p=await b.newPage();await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.fulfill({status:404,body:''}));await p.goto('file://'+file);await p.waitForTimeout(700);await p.evaluate(pageInit);pages.push(p)}
 await Promise.all(pages.map(async p=>{while(Date.now()-T0<MIN*60000){const g=gi++;const L=await p.evaluate(i=>pzHarvest(i),g);
  for(const sp of L){if(Date.now()-T0>MIN*60000)break;seen++;const r=await p.evaluate(s=>pzEval(s),sp);if(r.ok)found.push({sp,...r});else stat[r.ng]=(stat[r.ng]||0)+1}
  if(Date.now()-lastLog>30000){lastLog=Date.now();console.log(`試合${gi} 盤面${seen} 問題${found.length} ${Math.round((Date.now()-T0)/1000)}秒`)}}}));
 console.log('\n捨てた理由:',JSON.stringify(stat));
 // 似た問題を減らす:同じ使うカードの組・同じ手順の形は1つだけ。プロジェクトの組み合わせごとの数も抑える
 const sig=new Set(),pair={},uniq=[];found.sort((x,y)=>x.score-y.score);
 for(const f of found){const s1=f.cards.slice().sort((a,b)=>a-b).join(","),s2=f.acts.map(a=>a[0]).join("-")+"|"+f.sp.p0.pj;if(sig.has(s1)||sig.has(s2))continue;const pk=f.sp.p0.pj+"-"+f.sp.p1.pj;if((pair[pk]||0)>=6)continue;sig.add(s1);sig.add(s2);pair[pk]=(pair[pk]||0)+1;uniq.push(f)}
 // 難しさの点数で3つに分ける(それぞれ最大 PER 問)
 const n=uniq.length,lv=[[],[],[]];uniq.forEach((f,i)=>lv[Math.min(2,Math.floor(i*3/Math.max(1,n)))].push(f));
 const pick=L=>{if(L.length<=PER)return L;const o=[];for(let k=0;k<PER;k++)o.push(L[Math.floor(k*L.length/PER)]);return o};
 const PUZ=[];lv.forEach((L,l)=>pick(L).forEach(f=>{const op=f.sp.p1;PUZ.push({lv:l,f,F:op.f?(op.f.c??op.f):null})}));
 const out=await pages[0].evaluate(L=>L.map(({lv,f,F},i)=>{const op=f.sp.p1;const q=`このターンのうちに勝て。相手のライフは残り${op.life.length}枚、プロジェクト「${CB[op.pj].name}」のHPは${CB[op.pj].hp}。`+(F?`相手の前衛は「${CB[F].name}」。`:"相手の前衛はいない。");
  return{id:"p"+(f.sp.seed>>>0).toString(36),lv,q,n:f.n,sp:f.sp,sol:f.acts}}),PUZ);
 console.log('問題の数:',out.length,'(初級',out.filter(x=>x.lv===0).length,'・中級',out.filter(x=>x.lv===1).length,'・上級',out.filter(x=>x.lv===2).length,')');
 fs.writeFileSync(path.join(path.dirname(file),'tools','puzzles.json'),JSON.stringify(out));
 if(WRITE){let t=fs.readFileSync(file,'utf8');const a=t.indexOf('/*PUZ_BEGIN*/'),z=t.indexOf('/*PUZ_END*/');if(a<0||z<0)throw Error('PUZ_BEGIN/PUZ_END がない');
  t=t.slice(0,a+13)+JSON.stringify(out)+t.slice(z);fs.writeFileSync(file,t);console.log(file,'の問題データを置き換えました')}
 await b.close()})();
