# カードバランスの自動分析の計画

2026-12-01 本人と決定。仕組み(道具と自動実行)は Claude Code で作る。ページ(test.html)は変えない。

**2026-12-01 実装済み**:`tools/balance_run.js`(対戦)・`tools/balance_report.js`(集計と報告)・`.github/workflows/balance.yml`。仕組みの要点は docs/release.md の「カードバランスの自動分析」。ブラウザを使わないので、自動実行では playwright を入れていない

## 決めたこと(本人)
- **毎晩**自動で回す
- 結果は**管理者だけ**が見られるように、**非公開のリポジトリ**に置く(このリポジトリは公開なので、ここには結果を置かない)

## 本人にお願いする準備(Claude Code からはできない)
1. GitHub で非公開のリポジトリを作る:`takoizu06-sudo/sano-heroes-balance`(Private、README あり)
2. そのリポジトリにだけ書き込める鍵を作る:GitHub の Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token
   - Repository access:Only select repositories → sano-heroes-balance
   - Permissions:Contents を Read and write
   - 有効期限は最長1年。切れたら作り直して下の Secret を更新する(期限の前に本人に知らせる)
3. 公開リポジトリ Sano-Heroes の Settings → Secrets and variables → Actions → New repository secret に、名前 `BALANCE_TOKEN` で鍵を登録
- 鍵の文字列は会話やファイルに書かない(本人が GitHub の画面で直接登録する)

## 動かし方(GitHub Actions)
- `.github/workflows/balance.yml`:毎晩 2:00(日本時間、cron は UTC の 17:00)に実行。手動実行(workflow_dispatch)もできるようにする
  - 3:00 の「今夜反映して」の作業とずらしている
- Node と playwright(package.json の固定版)を入れ、`tools/balance_run.js test.html` を約2時間(時間の上限を引数で)回す
- 結果を非公開リポジトリに push(BALANCE_TOKEN を使って clone → 結果を足す → commit → push)
- 失敗したら Actions の画面で分かるようにする(本人へのメール通知は GitHub の標準の設定に任せる)
- 注意:Claude GitHub App の権限によっては `.github/workflows/` の push が断られることがある。断られたら、ファイルの中身を本人に渡して、GitHub の画面から追加してもらう

## 対戦のさせ方(tools/balance_run.js)
- ブラウザを使わず、ページのゲーム処理を node の vm で読み込んで回すと速い(tools/ai_games.js・run_tests の読み込み方を参考に。描画は止める)。複数コアで並列に
- AI は「強い」同士(読みの深さで時間が変わるので、1晩の試合数は結果に記録)
- デッキの集まり:
  - おすすめデッキ3つ(RECD。2026.12.02o までは9つ)
  - docs/deck-research.md の主要デッキ
  - プロジェクトごとのランダムなデッキ(ルールに合うもの。使われにくいカードにも数字が出るように、毎晩作り直す)
- 先攻・後攻、先攻1ターン目のドローあり・なしを均等に
- 試合ごとに記録:両方のデッキ、勝敗、先攻、ターン数、各カードを場に出したか(出したターン)、与えたダメージ

## 集計と結果
- **同じバージョン(APP_VER とカードデータが同じ)のあいだは、毎晩の結果を積み増す**(数字が確かになっていく)。バージョンが変わったら新しく数え直し、前のバージョンとの比較を出す
- 非公開リポジトリに置くもの:
  - `README.md`:最新の要約(下の「要約」)。GitHub で開けばすぐ読める
  - `reports/YYYY-MM-DD.md`:その晩の報告
  - `data/<APP_VER>/games.jsonl.gz`:試合ごとの記録(積み増し用)
- 要約に書くこと:
  - プロジェクトごとの勝率と相性表(9×9、各マスの試合数つき)
  - カードごと:入っているデッキの勝率、入っていないときとの差(プロジェクトの強さの影響を除いた値も)、場に出たときの勝率、採用されたデッキの数
  - 先攻・後攻の勝率、試合の長さ(平均ターン数)
  - **目立つもの**:勝率が55%を超える・45%を下回るなど、偏りがはっきりしたカード・プロジェクト(95%の幅で判断し、試合数が少ないものは「まだ分からない」とする)
  - 前の晩・前のバージョンからの変化
- 数字には必ず試合数と、どこまで確かかの幅(95%信頼区間)を付ける。AI同士の結果で、人同士では変わりうることも書いておく

## 確認
- 手元で `node tools/balance_run.js test.html --minutes 3` を回し、集計と報告が作れることを確かめる
- 非公開リポジトリへの push は、本人の準備(上)ができてから、手動実行で1回試す
- このリポジトリの docs/release.md に仕組みの要点を書く(結果そのものは書かない)
