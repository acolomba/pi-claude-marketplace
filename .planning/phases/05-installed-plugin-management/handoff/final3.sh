#!/bin/bash
# Full evidence on the current revision. usage: final3.sh <name>
cd /home/acolomba/src/pi-claude-marketplace-tui || exit 9
export TMPDIR=/var/tmp/pbt
L=/var/tmp/pbt/$1; mkdir -p "$L" || exit 9; bad=0
rev=$(git rev-parse HEAD); echo "$rev"
git diff --quiet HEAD || { echo "tracked files changed"; exit 9; }
one(){ n=$1; shift; r=0; s=$SECONDS; "$@" > "$L/$n.log" 2>&1 || r=$?; echo "$n rc=$r $((SECONDS-s))s"; return $r; }
all(){ for p in "$@"; do wait "$p" || bad=1; done; }
one probe node scripts/tui-reference.mjs --probe || bad=1
one scenarios node scripts/tui-scenarios.mjs & a=$!; one self node scripts/tui-compare.mjs --self-test & b=$!; one testtui npm run test:tui & c=$!; all $a $b $c
one cells node /var/tmp/pbt/cells.mjs 6 "$L/cells" || bad=1; cat "$L/cells.log"
p=(); for i in 0 1 2 3 4 5; do one "cmp-$i" node scripts/tui-compare.mjs --case "$(cat "$L/cells-$i.txt")" & p+=($!); done; all "${p[@]}"
R=$(mktemp -d "$TMPDIR/browser-cases.XXXXXX"); echo "reports=$R"; echo "$rev" > "$R/revision"
st(){ f=0; [ "$1" = red ] && f=1; r=0
  TUI_CASE_FAULTS=$f npm run test:cucumber:profile -- --profile "$2" features/plugin/tui --parallel 2 --import scripts/tui-case-proof.mjs --format "message:$R/$1-$2.ndjson" --format summary > "$R/$1-$2.log" 2>&1 || r=$?
  echo "$1 $2 rc=$r $(grep -aE '^[0-9]+ scenarios' "$R/$1-$2.log")"; [ $r = $f ]; }
(st red adapter; x=$?; st red builtin && [ $x = 0 ]) & a=$!; (st green adapter; x=$?; st green builtin && [ $x = 0 ]) & b=$!; all $a $b
node scripts/tui-browser-cases.mjs --record-cases "$R" > "$R/candidate.json" 2> "$R/candidate.err" || bad=1; tail -2 "$R/candidate.err"
diff -q scripts/tui-browser-evidence.json "$R/candidate.json" && echo "ledger unchanged" || echo "LEDGER DIFFERS (review $R/candidate.json)"
one audit-reports node scripts/tui-browser-cases.mjs --audit-cases "$R" || bad=1
one audit node scripts/tui-browser-cases.mjs --audit-cases || bad=1; one test-audit node scripts/tui-browser-cases.mjs --test-audit || bad=1
[ "$(git rev-parse HEAD)" = "$rev" ] && git diff --quiet HEAD || { echo "tree changed"; bad=1; }
[ $bad = 0 ] && echo "FINAL PASSED" || { echo "FINAL FAILED"; exit 1; }
