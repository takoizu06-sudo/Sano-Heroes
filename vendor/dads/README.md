# デジタル庁デザインシステムのデザイントークン

- 出どころ:npm パッケージ `@digital-go-jp/design-tokens` 2.1.0 の `dist/tokens.css`(https://github.com/digital-go-jp/design-tokens )
- 対応する Figma 版:デジタル庁デザインシステム 2.0.4〜2.18.1
- ライセンス:MIT(Copyright (c) 2023 デジタル庁)。全文は同じフォルダの `LICENSE`
- このファイルは直さない。新しい版に上げるときは、パッケージの `dist/tokens.css` と `LICENSE` で置き換える

## サイトでの使い方
- サイトは HTML 1ファイルなので、`tokens.css` の中身を `test.html` の `<style id="dads-tokens">` にそのまま埋め込んでいる
- 埋め込みは `python3 tools/dads_sync.py test.html` で行う。`--check` を付けると、ずれていないかだけを確かめる(`tools/check_all.sh` で実行)
- サイト側の色の割り当て(`--dd-*`)は test.html の「デジタル庁デザインシステムに合わせる」の段落にある。キーカラーは、トークンの `--color-key-*` を水色(light-blue)の階調に割り当てて、紺を土台にしている

# デジタル庁デザインシステムの部品(コードスニペット HTML版)

- 出どころ:https://github.com/digital-go-jp/design-system-example-components-html のコミット `bd70c65891c50cdea00897baebb7f269d3635cb6`(2026-11-18)の `src/components/<名前>/<名前>.css`
- 見本と使い方:https://design.digital.go.jp/dads/html/
- ライセンス:MIT(Copyright (c) 2025 デジタル庁)。全文は `components/LICENSE`
- 取り込んだのは、サイトで実際に使っている入力まわりの4つだけ(2026-12-07)
  - `select.css`(セレクトボックス)、`checkbox.css`(チェックボックス)、`input-text.css`(1行の入力欄)、`textarea.css`(複数行の入力欄)
  - ボタンは取り込んでいない。サイトのボタンは、すでにこの決まり(白い主ボタン、マウスを乗せると下線)に合わせて作ってあるため
- `components/` のファイルは直さない。新しい版に上げるときは、元のリポジトリの同じファイルで置き換える

## サイトでの使い方(部品)
- `python3 tools/dads_sync.py test.html` で、4つの CSS を `test.html` の `<style id="dads-components">` にそのまま埋め込む(トークンと同じ道具)
- 部品の名前(`dads-select__select` など)は、test.html の「デジタル庁の部品を入力欄に当てる」のスクリプトが、画面に出た入力欄へ自動で付ける。HTML を書くときに付けなくてよい
- 元の見本はセレクトやチェックボックスを `<span>` で包むが、サイトでは包まない(盤面やデッキ構築の並び方の指定が崩れるため)。包む代わりに、矢印と大きさだけを test.html の同じ段落の CSS で足している
