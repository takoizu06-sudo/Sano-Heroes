#!/usr/bin/env python3
"""デジタル庁デザインシステムのトークン(vendor/dads/tokens.css)を HTML に埋め込む。
使い方: python3 tools/dads_sync.py test.html          … 埋め込み直す
        python3 tools/dads_sync.py test.html --check  … ずれていたら失敗にする
埋め込み先は <style id="dads-tokens"> … </style>(無ければ最初の <style> の前に作る)
部品の CSS(vendor/dads/components/*.css)は <style id="dads-components"> … </style>(無ければトークンの直後に作る)
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def tokens_css():
    src = open(os.path.join(ROOT, 'vendor/dads/tokens.css'), encoding='utf-8').read()
    body = re.search(r':root\s*\{(.*?)\}', src, re.S).group(1)
    decls = [l.strip() for l in body.splitlines() if l.strip()]
    return ('/* デジタル庁デザインシステムのデザイントークン(@digital-go-jp/design-tokens 2.1.0、MIT License、Copyright (c) 2023 デジタル庁)。'
            'vendor/dads/tokens.css から tools/dads_sync.py で埋め込む。ここは直さない */\n:root{' + ''.join(decls) + '}')

COMPONENTS = ['select', 'checkbox', 'input-text', 'textarea']

def components_css():
    out = ['/* デジタル庁デザインシステムの部品(design-system-example-components-html bd70c65、MIT License、Copyright (c) 2025 デジタル庁)。'
           'vendor/dads/components/ から tools/dads_sync.py で埋め込む。ここは直さない */']
    for n in COMPONENTS:
        src = open(os.path.join(ROOT, 'vendor/dads/components', n + '.css'), encoding='utf-8').read()
        out.append('/* ' + n + '.css */\n' + '\n'.join(l for l in src.splitlines() if l.strip()))
    return '\n'.join(out)

def put(html, sid, body, after=None):
    """<style id=sid> を body で置き換える。無ければ after の直後(なければ最初の <style> の前)に作る。(新しい html, 元からあったか)"""
    blk = '<style id="' + sid + '">' + body + '</style>'
    m = re.search(r'<style id="' + sid + r'">.*?</style>', html, re.S)
    if m:
        return html[:m.start()] + blk + html[m.end():], True
    if after:
        a = re.search(r'<style id="' + after + r'">.*?</style>', html, re.S)
        if a:
            return html[:a.end()] + '\n' + blk + html[a.end():], False
    return html.replace('<style>', blk + '\n<style>', 1), False

def main():
    a = sys.argv[1:]
    check = '--check' in a
    f = [x for x in a if not x.startswith('--')][0]
    html = open(f, encoding='utf-8').read()
    new, had_t = put(html, 'dads-tokens', tokens_css())
    if check:
        if not had_t:
            print('dads_sync: ' + f + ' にはデザイントークンがまだありません(確認を飛ばします)')
            return
        new, had_c = put(new, 'dads-components', components_css(), 'dads-tokens')
        if new != html and had_c:
            print('dads_sync: ' + f + ' のデザイントークンか部品が vendor/dads/ と合っていません(python3 tools/dads_sync.py ' + f + ' で直す)')
            sys.exit(1)
        if not had_c:
            new2, _ = put(html, 'dads-tokens', tokens_css())
            if new2 != html:
                print('dads_sync: ' + f + ' のデザイントークンが vendor/dads/tokens.css と合っていません(python3 tools/dads_sync.py ' + f + ' で直す)')
                sys.exit(1)
            print('dads_sync: デザイントークンは最新です(部品はまだありません): ' + f)
            return
        print('dads_sync: デザイントークンと部品は最新です: ' + f)
        return
    new, _ = put(new, 'dads-components', components_css(), 'dads-tokens')
    if new != html:
        open(f, 'w', encoding='utf-8').write(new)
        print('dads_sync: 埋め込みました: ' + f)
    else:
        print('dads_sync: 変更なし: ' + f)

main()
