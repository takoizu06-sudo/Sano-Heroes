#!/usr/bin/env python3
"""本番とテスト版のアーティファクトの画像ID対応表を作る(画像の中身の sha256 で対応づける)。
Claude のアーティファクトは同じ画像でも本番とテスト版で ID が違う。外部版(img/)とこのリポジトリのファイルは本番の ID。
使い方:
  1. Claude で list_assets を本番・テスト版それぞれに実行し、結果の JSON を prod.json / test.json に保存
  2. python3 tools/imgmap.py prod.json test.json > imgmap.json   ({"本番ID": "テスト版ID", ...})
  3. 置き換えは python3 tools/imgmap.py --swap imgmap.json 入力.html 出力.html [--reverse]"""
import sys, json
if sys.argv[1] == "--swap":
    m = json.load(open(sys.argv[2])); s = open(sys.argv[3], encoding="utf-8").read()
    if "--reverse" in sys.argv: m = {v: k for k, v in m.items()}
    n = 0
    for a, b in m.items(): n += s.count(a); s = s.replace(a, b)
    open(sys.argv[4], "w", encoding="utf-8").write(s); print(f"{n} か所を置き換え", file=sys.stderr)
else:
    p = {x["sha256"]: x["opaque_id"] for x in json.load(open(sys.argv[1]))["assets"]}
    t = {x["sha256"]: x["opaque_id"] for x in json.load(open(sys.argv[2]))["assets"]}
    json.dump({p[h]: t[h] for h in p if h in t}, sys.stdout, indent=0)
