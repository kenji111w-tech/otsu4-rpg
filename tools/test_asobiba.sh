#!/bin/bash
# あそびばのテストを まとめて走らせる。使い方：bash tools/test_asobiba.sh <PORT>（サーバーを先に起動しておく）
# 各テストの rc と結果の行を1行ずつ出す。どれか失敗なら rc=1。
cd "$(dirname "$0")/.." || exit 1
PORT=${1:?PORT を指定してください}; NAME=$(basename "$PWD" | sed 's/-rpg$//'); FAIL=0
run() { local t=$1; shift; local s=$(date +%s); local out; out=$(timeout 900 python3 tools/$t "$@" 2>&1); local rc=$?
  local last=$(echo "$out" | grep -E '^(errors|bad)' | tail -1); [ -z "$last" ] && last=$(echo "$out" | grep -v '^\[agent-proxy\]\|^- \|^If \|^Allowed\|^Use the' | tail -1)
  echo "$t rc=$rc $(( $(date +%s)-s ))秒 | ${last:0:120}"; [ $rc -ne 0 ] && FAIL=1; }
run test_miniopen.py "$PORT"
run test_playopen.py "$PORT"
run test_playdeep.py "$PORT" 60
run test_minisize.py "$PORT" "$NAME"
run test_storysize.py "$PORT" "$NAME"
run test_bossnote.py "$NAME"
if [ -f tools/test_fire.py ]; then run test_fire.py "$PORT" foam water quit; run test_fire_size.py; fi
echo "全体 rc=$FAIL"; exit $FAIL
