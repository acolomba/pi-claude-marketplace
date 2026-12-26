#!/bin/bash
# The parts of `npm run check`. usage: check.sh NAME [failed|merge]
# The integration tests have 30 s limits, so they run alone. "failed" runs only
# integration and Cucumber, one after the other.
cd /home/acolomba/src/pi-claude-marketplace-tui || exit 9
export TMPDIR=/var/tmp/pbt NODE_OPTIONS=--max-old-space-size=16384
L=$TMPDIR/check-$1; rm -rf "$L"; mkdir -p "$L"; echo "logs=$L"; git rev-parse HEAD
run() { local r=0 n=$1 t=$SECONDS; shift; "$@" > "$L/$n.log" 2>&1 || r=$?; echo "$n rc=$r $((SECONDS-t))s"; [ $r = 0 ] || touch "$L/failed"; }
cuke() { run adapter npm run --silent test:cucumber:profile -- --profile adapter; run builtin npm run --silent test:cucumber:profile -- --profile builtin; }
run integration npm run --silent test:integration
if [ "$2" = failed ]; then cuke; elif [ "$2" = merge ]; then run static npm run --silent check:static; run unpaired npm run --silent test:unpaired; run direct npm run --silent test:coverage:direct:all; else
  (run static npm run --silent check:static; run unpaired npm run --silent test:unpaired; run direct npm run --silent test:coverage:direct:all) &
  cuke & wait
fi
if [ -e "$L/failed" ]; then echo "CHECK FAILED"; exit 1; fi; echo "CHECK PASSED"
