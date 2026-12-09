#!/bin/bash
# Lance tous les harnais Google Ads (TS puis Python) et résume pass/fail par dossier.
ICI="$(cd "$(dirname "$0")" && pwd)"
for d in "$ICI"/*/; do
  r=$(sh "$d/lancer.sh" 2>&1 | grep -E "^. (pass|fail) " | tr '\n' ' ')
  echo "$(basename "$d") TS: $r"
  for p in "$d"test_*.py; do
    [ -f "$p" ] || continue
    out=$(python3.12 "$p" 2>&1); rc=$?
    echo "   PY $(basename "$p"): rc=$rc $(echo "$out" | tail -1)"
  done
done
