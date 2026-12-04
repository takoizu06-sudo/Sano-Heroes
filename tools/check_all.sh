#!/bin/sh
# 反映前の確認をまとめて行う。使い方: sh tools/check_all.sh test.html
# 1つでも失敗したら止まる(本番には入れない)
set -e
F=${1:-test.html}
python3 tools/dads_sync.py "$F" --check
node tools/run_tests.js "$F"
node tools/puzzle_check.js "$F"
node tools/ai_games.js "$F" 200
node tools/tutorial_check.js "$F" 1440x900 390x844 360x640
node tools/net_test.js "$F"
node tools/net_resume_test.js "$F"
echo "すべての確認に合格: $F"
