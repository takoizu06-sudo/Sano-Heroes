#!/usr/bin/env python3
"""お試し版 test.html から本番の index.html を作る(タイトルを本番に戻すだけ。中身は同じ)。
使い方: python3 tools/mk_index.py   (リポジトリの一番上で)"""
import re
s = open("test.html", encoding="utf-8").read()
s2 = re.sub(r"<title>[^<]*</title>", "<title>SANOヒーローズ シミュレーター</title>", s, count=1)
assert s2 != s or "【テスト】" not in s
open("index.html", "w", encoding="utf-8").write(s2)
print("index.html を作りました")
