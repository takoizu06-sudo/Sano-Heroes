#!/usr/bin/env python3
"""2つのHTMLの差分から、Claude のアーティファクト用の置換リスト(edit_version の edits)を作る。

使い方:
  python3 tools/mk_edits.py 旧.html 新.html > edits.json
  python3 tools/mk_edits.py index.html test.html --artifact > edits.json
  (外部版の index.html → test.html の変更を Claude の本番に当てるとき。--artifact で GoatCounter の部分を除く。タイトルの違いは常に無視)

- 変わった部分の前後に、ファイル内で1か所だけになるまで文脈を足して old_text にする
- 近い変更は1つにまとめる。置換は前から順に当てる前提で、当てた結果が新.html と完全一致するかを確かめる
- edit_version は1回64件まで。多いときは分けて送る(出力の件数を見る)
- GoatCounter のタグなど外部版にしかない部分は、旧・新の両方に入っていれば差分には出ない
"""
import sys, json, difflib, re

TITLE = re.compile(r"<title>[^<]*</title>")
# 外部版にだけ入れている GoatCounter のタグ(Claude のアーティファクトには入れない)
GC = re.compile(r"<!-- アクセス数\(GoatCounter.*?</script>\s*<script>.*?</script>\n", re.S)

def hunks(a, b):
    """行単位で差分を取り、変わった行の中だけ文字単位で細かくする。(旧の開始, 旧の終了, 新しい文字列) のリスト"""
    al, bl = a.splitlines(keepends=True), b.splitlines(keepends=True)
    ao = [0]
    for l in al: ao.append(ao[-1] + len(l))
    out = []
    sm = difflib.SequenceMatcher(None, al, bl, autojunk=False)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal": continue
        sa, sb = "".join(al[i1:i2]), "".join(bl[j1:j2])
        base = ao[i1]
        if len(sa) * len(sb) < 4e8 and sa and sb:
            cm = difflib.SequenceMatcher(None, sa, sb, autojunk=False)
            for t, x1, x2, y1, y2 in cm.get_opcodes():
                if t != "equal": out.append([base + x1, base + x2, sb[y1:y2]])
        else:
            out.append([base, base + len(sa), sb])
    return out

def merge(hs, gap):
    m = []
    for h in hs:
        if m and h[0] - m[-1][1] <= gap:
            p = m[-1]; p[2] = p[2] + ORIG[p[1]:h[0]] + h[2]; p[1] = h[1]
        else: m.append(list(h))
    return m

def build(a, b, gap=40, ctx=12):
    global ORIG; ORIG = a
    hs = merge(hunks(a, b), gap)
    edits = []
    doc = a; shift = 0   # 前の置換で doc がずれた量
    for s, e, new in hs:
        s2, e2 = s + shift, e + shift
        L = R = ctx
        while True:
            ls, re_ = max(0, s2 - L), min(len(doc), e2 + R)
            old = doc[ls:re_]
            if old and doc.count(old) == 1: break
            if ls == 0 and re_ == len(doc): raise SystemExit("一意な文脈が作れません")
            L += 16; R += 16
        newt = doc[ls:s2] + new + doc[e2:re_]
        doc = doc[:ls] + newt + doc[re_:]
        shift += len(new) - (e - s)
        edits.append({"old_text": old, "new_text": newt})
    return edits, doc

if __name__ == "__main__":
    a = open(sys.argv[1], encoding="utf-8").read()
    b = open(sys.argv[2], encoding="utf-8").read()
    ta, tb = TITLE.search(a), TITLE.search(b)
    if ta and tb: b = b.replace(tb.group(0), ta.group(0), 1)   # タイトルは比べない
    # 外部版のファイルから Claude 用の置換を作るときは GoatCounter の部分を両方から外して比べる
    if "--artifact" in sys.argv: a, b = GC.sub("", a, 1), GC.sub("", b, 1)
    edits, doc = build(a, b)
    # 確認:順に当てると新と一致するか(old_text が当てる時点で1か所だけか)
    d = a
    for x in edits:
        assert d.count(x["old_text"]) == 1, "old_text が一意でない"
        d = d.replace(x["old_text"], x["new_text"], 1)
    assert d == b, "当てた結果が新と一致しない"
    json.dump(edits, sys.stdout, ensure_ascii=False)
    sys.stderr.write(f"{len(edits)} 件(edit_version は1回64件まで)。送る量 {sum(len(x['old_text'])+len(x['new_text']) for x in edits)} 文字。一致を確認済み\n")
