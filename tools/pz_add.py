#!/usr/bin/env python3
# 盤面エディタで書き出した詰めトレカのコードを、test.html の PUZ_ADD(外部版にも入る問題)に足す
# 使い方: python3 tools/pz_add.py test.html コード.json [コード2.json …]
#   コードは1問({"id":…})でも、問題の配列でもよい。同じ id があれば置き換える。足したら node tools/puzzle_check.js test.html で確かめる
import json,sys
f=sys.argv[1];t=open(f,encoding='utf8').read()
A,Z='/*PUZ_ADD_BEGIN*/','/*PUZ_ADD_END*/'
a=t.index(A)+len(A);z=t.index(Z)
L=json.loads(t[a:z])
for p in sys.argv[2:]:
    x=json.load(open(p,encoding='utf8'))
    for q in (x if isinstance(x,list) else [x]):
        for k in ('id','lv','q','n','sp','sol'):
            if k not in q: sys.exit(f'{p}: {k} がない')
        if not q['sol']: sys.exit(f"{q['id']}: 答えがない")
        q={k:q[k] for k in ('id','lv','q','n','sp','sol')}
        L=[y for y in L if y['id']!=q['id']]+[q]
        print('足した:',q['id'],q['q'])
t=t[:a]+json.dumps(L,ensure_ascii=False,separators=(',',':'))+t[z:]
open(f,'w',encoding='utf8').write(t)
print('PUZ_ADD の問題数:',len(L))
