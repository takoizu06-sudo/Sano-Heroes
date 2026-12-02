# SANOヒーローズ シミュレーター(開発メモ)

SANOヒーローズトレカ(SANO Heroes TCG)のオンラインシミュレーター。ルール・全カードの効果・デッキ構築・AI対戦・チュートリアル・カード図鑑・フレンド対戦(観戦つき)を、HTML 1ファイルで動かしている。

- 持ち主は日本語で話す。返事・画面の文言・コード内のコメントは日本語で書く
- 目標:ルールとカードごとの動作を網羅して、問題なく動くこと。将来はオンライン対戦を広げたい

## 公開しているもの
- 外部版 本番:このリポジトリの `index.html`(GitHub Pages: https://takoizu06-sudo.github.io/Sano-Heroes/ )。ログイン不要。保存はブラウザ
- 外部版 お試し:`test.html`(…/Sano-Heroes/test.html)。テスト版と同じ内容
- ほかに claude.ai のアーティファクト(本番・テスト版)がある。番号と反映の手順は非公開リポジトリ **takoizu06-sudo/sano-heroes-docs** の CLAUDE.md

## このリポジトリは公開(誰でも読める)
- **計画・本人の裁定・AIの調整やデッキ研究・AI同士の対戦の記録・反映の記録・アーティファクトの番号は、ここに置かない**。非公開リポジトリ sano-heroes-docs に置く(2026-12-02 本人の依頼で移し、ここの履歴からも消した)
- コミットメッセージにも、対戦の結果やデッキ研究の中身は書かない(「確認に合格」程度にする)
- GitHub Actions の記録も誰でも見られる。結果を画面に出さない(バランス分析は --quiet)
- 資料を読むとき・書くときは sano-heroes-docs を clone する(Claude Code では add_repo で足す)

- **このリポジトリが正**。変更はまず `test.html` に入れる。`index.html` は `python3 tools/mk_index.py`(test.html のタイトルを戻すだけ)で作る
- 外部版の2ファイルにだけ、`<title>` の直後に GoatCounter(アクセス数、サイト名 sanoheros)のタグがある。Claude のアーティファクトには入れない(外部のスクリプトを読み込めない)
- 画像は `img/<ID>.jpg`(ID は Claude 本番のアーティファクトの画像ID)。Claude のテスト版は同じ画像でも ID が違う(`tools/imgmap.py`)

## 運用ルール(本人の決めたこと)
1. 変更はまずテスト版(test.html と Claude テスト版)に入れ、本人が確認する
2. 本番は、本人が「本番に入れて」と言ったらすぐ、「今夜反映して」と言ったら日本時間の深夜3時ごろに1回だけ反映する(毎晩の定期実行はしない)
3. 本番を更新したら、外部版の index.html も必ず同じ内容にする(フレンド対戦はバージョン `APP_VER` が同じ相手としかつながらないため、ずれると対戦できない)
4. 反映の前に確認をすべて通す(下の「確認」)。1つでも失敗したら反映しない
5. 反映したら sano-heroes-docs の `docs/release.md` の「反映の記録」に1行足す

## 確認
```
npm install            # 初回だけ(playwright。版は package.json で 1.63.0 に固定。新しい版が入るとブラウザが合わず動かないため)
npx playwright install chromium   # Claude Code のクラウド環境ではブラウザが入っているので不要
sh tools/check_all.sh test.html
```
- `tools/run_tests.js`:ページ内の自動テスト runTests(136件、全カードの効果とルール、操作の記録の並び、フレンド対戦の受け取り)
- `tools/ai_games.js`:AI「普通」同士200戦でエラー・打ち切り0
- `tools/tutorial_check.js`:チュートリアル全11章を PC・スマホの画面サイズで最後まで進める
- `tools/net_test.js`:フレンド対戦(タブ同士、`#netlocal`)と観戦2人で、全員の盤面が一致するか

## Claude のアーティファクトへの反映(本番・テスト版)
手順は非公開リポジトリ sano-heroes-docs の CLAUDE.md。置換リストは `python3 tools/mk_edits.py 反映済みの外部版.html 新しい外部版.html --artifact > edits.json` で作る

## コードの注意
- ゲームの状態は全体の変数 `G`。描画は `render()`。画面の状態は `UI`
- 操作は `RECF` の関数単位で `G.acts` に記録し、リプレイ・フレンド対戦・観戦で同じ順に再生する。**`RECF` には末尾にだけ追加する**(番号がずれると過去の記録が再生できない)。足したら自動テスト S1 の並びにも足す(フレンド対戦の受け取り `NF` は RECF から自動で引く)
- 機能を足すときは、元の関数を包む形(`{const F=f;f=function(){…}}`)で足していることが多い。関数宣言の名前に代入し直すと、ほかの場所からの呼び出しにも効く
- `APP_VER` と更新情報 `CHG` を、変更のたびに更新する(テスト版は「2026.12.01b」のように末尾に英字)
- ルールの判断は sano-heroes-docs の `docs/rulebook-v8-check.md`(本人の裁定を含む)を優先する
- 外部版では `window.claude` が無い。保存はブラウザ(localStorage)、公開デッキ・不具合報告の送信・管理タブは使えない
- フレンド対戦の通信は公開MQTTサーバー(中継)。部屋コードから作った鍵で、宛先も中身も暗号にしている(roomSec・mkBus)。仕組みは sano-heroes-docs の `docs/release.md` の「フレンド対戦」「観戦モード」

## 並行して作業するとき(claude.ai のプロジェクトの会話と Claude Code)
どちらの環境からも、このリポジトリを使って作業する。ぶつからないように次を守る。
1. 作業を始める前に必ず `git pull` で最新を取り込む
2. 1つの変更が終わったら、すぐ commit して push する(直したまま置いておかない)
3. 同じ時間帯に両方の環境で `test.html` / `index.html` を直さない。迷ったら本人に「いま、もう一方で作業中か」を聞く
4. push が「ほかの変更がある」で断られたら、`git pull --rebase` で取り込み直し、確認(check_all.sh)をやり直してから push する。勝手に上書き(force push)しない
5. 役割分担:
   - **Claude Code**:機能の追加や不具合の修正などのコード作業。test.html を直し、確認を通して push するまで
   - **claude.ai のプロジェクトの会話**:Claude のテスト版・本番アーティファクトへの反映(Artifact の道具が使えるのはこちら)、「本番に入れて」「今夜反映して」への対応、資料作り(カードリスト・ルールブックなど)、デッキ研究などの相談
   - Claude Code で Artifact の道具が使える場合でも、アーティファクトの更新はどちらか一方からだけ行う(同じアーティファクトを両方から直すと版がぶつかる)
6. Claude Code で test.html を変えたら、反映をお願いするときに「どのコミットまでか」を伝えられるよう、コミットメッセージに変更内容と APP_VER を書く
7. アーティファクトへ反映する側は、反映の前に `git pull` して、反映済みの版(sano-heroes-docs の docs/release.md の最後の記録)と test.html の差分から置換リストを作る
8. 資料の正は sano-heroes-docs の docs/。claude.ai のプロジェクトの資料を直したら、そこにも同じ変更を入れて push する

## 資料
- 非公開リポジトリ sano-heroes-docs の docs/(反映の記録・ルールの照合と裁定・デッキ研究・AIの調整・各種の計画)。一覧はそちらの CLAUDE.md

## git
- ブランチ main(GitHub Pages も main / root)。コミットメッセージは日本語
