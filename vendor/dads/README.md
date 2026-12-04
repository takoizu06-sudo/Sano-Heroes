# デジタル庁デザインシステムのデザイントークン

- 出どころ:npm パッケージ `@digital-go-jp/design-tokens` 2.1.0 の `dist/tokens.css`(https://github.com/digital-go-jp/design-tokens )
- 対応する Figma 版:デジタル庁デザインシステム 2.0.4〜2.18.1
- ライセンス:MIT(Copyright (c) 2023 デジタル庁)。全文は同じフォルダの `LICENSE`
- このファイルは直さない。新しい版に上げるときは、パッケージの `dist/tokens.css` と `LICENSE` で置き換える

## サイトでの使い方
- サイトは HTML 1ファイルなので、`tokens.css` の中身を `test.html` の `<style id="dads-tokens">` にそのまま埋め込んでいる
- 埋め込みは `python3 tools/dads_sync.py test.html` で行う。`--check` を付けると、ずれていないかだけを確かめる(`tools/check_all.sh` で実行)
- サイト側の色の割り当て(`--dd-*`)は test.html の「デジタル庁デザインシステムに合わせる」の段落にある。キーカラーは、トークンの `--color-key-*` を水色(light-blue)の階調に割り当てて、紺を土台にしている
