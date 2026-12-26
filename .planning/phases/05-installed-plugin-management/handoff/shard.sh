#!/bin/bash
# Splits one long comparison into N runs. usage: shard.sh N NAME ID,ID,...
cd /home/acolomba/src/pi-claude-marketplace-tui || exit 9
export TMPDIR=/var/tmp/pbt
n=$1; name=$2; IFS=, read -ra ids <<< "$3"; fail=0; pids=()
for ((i=0;i<n;i++)); do
  part=(); for ((j=i;j<${#ids[@]};j+=n)); do part+=("${ids[j]}"); done
  [ ${#part[@]} = 0 ] && continue
  list=$(IFS=,; echo "${part[*]}")
  node scripts/tui-compare.mjs --case "$list" > "$TMPDIR/shard-$name-$i.log" 2>&1 & pids+=($!)
done
for i in "${!pids[@]}"; do r=0; wait "${pids[i]}" || r=$?; echo "shard $i rc=$r log=$TMPDIR/shard-$name-$i.log"; [ $r = 0 ] || fail=1; done
echo "cells asked: ${#ids[@]}, matched: $(cat "$TMPDIR"/shard-"$name"-*.log | /usr/bin/grep '"matched"' | /usr/bin/grep -vc '"failure"')"; exit $fail
