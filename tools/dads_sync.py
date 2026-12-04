#!/usr/bin/env python3
"""デジタル庁デザインシステムのトークン(vendor/dads/tokens.css)を HTML に埋め込む。
使い方: python3 tools/dads_sync.py test.html          … 埋め込み直す
        python3 tools/dads_sync.py test.html --check  … ずれていたら失敗にする
埋め込み先は <style id="dads-tokens"> … </style>(無ければ最初の <style> の前に作る)
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def tokens_css():
    src = open(os.path.join(ROOT, 'vendor/dads/tokens.css'), encoding='utf-8').read()
    body = re.search(r':root\s*\{(.*?)\}', src, re.S).group(1)
    decls = [l.strip() for l in body.splitlines() if l.strip()]
    return ('/* デジタル庁デザインシステムのデザイントークン(@digital-go-jp/design-tokens 2.1.0、MIT License、Copyright (c) 2023 デジタル庁)。'
            'vendor/dads/tokens.css から tools/dads_sync.py で埋め込む。ここは直さない */\n:root{' + ''.join(decls) + '}')

def main():
    a = sys.argv[1:]
    check = '--check' in a
    f = [x for x in a if not x.startswith('--')][0]
    html = open(f, encoding='utf-8').read()
    blk = '<style id="dads-tokens">' + tokens_css() + '</style>'
    m = re.search(r'<style id="dads-tokens">.*?</style>', html, re.S)
    new = html[:m.start()] + blk + html[m.end():] if m else html.replace('<style>', blk + '\n<style>', 1)
    if check:
        if not m:
            print('dads_sync: ' + f + ' にはデザイントークンがまだありません(確認を飛ばします)')
            return
        if new != html:
            print('dads_sync: ' + f + ' のデザイントークンが vendor/dads/tokens.css と合っていません(python3 tools/dads_sync.py ' + f + ' で直す)')
            sys.exit(1)
        print('dads_sync: デザイントークンは最新です: ' + f)
        return
    if new != html:
        open(f, 'w', encoding='utf-8').write(new)
        print('dads_sync: 埋め込みました: ' + f)
    else:
        print('dads_sync: 変更なし: ' + f)

main()
