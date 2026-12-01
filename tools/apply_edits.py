#!/usr/bin/env python3
"""置換リスト(edits.json、複数可)を順に当てる。edit_version と同じく、old_text が1か所だけでないと止まる。
使い方: python3 tools/apply_edits.py 元.html 出力.html edits1.json [edits2.json ...]"""
import sys, json
s = open(sys.argv[1], encoding="utf-8").read()
n = 0
for f in sys.argv[3:]:
    for e in json.load(open(f, encoding="utf-8")):
        c = s.count(e["old_text"])
        if c != 1: raise SystemExit(f"{f}: old_text が {c} か所: {e['old_text'][:60]!r}")
        s = s.replace(e["old_text"], e["new_text"], 1); n += 1
open(sys.argv[2], "w", encoding="utf-8").write(s)
print(f"{n} 件を当てました → {sys.argv[2]}")
