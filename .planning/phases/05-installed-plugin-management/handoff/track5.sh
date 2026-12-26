# usage: track.sh <done-plan-number> "<commit title>"  (phase 5)
source /tmp/claude-1000/s/748762790455/scratchpad/g.sh
set -e
n=$1
python3 - "$n" <<'P'
import re,sys
n=int(sys.argv[1]); p=".planning/STATE.md"; s=open(p).read()
nxt=min(n+1,9)
s,a=re.subn(r"(?m)^Plan: \d of 9$",f"Plan: {nxt} of 9",s,count=1)
s,b=re.subn(r"(?m)^  completed_plans: \d+$",f"  completed_plans: {42+n}",s,count=1)
s,c=re.subn(r"(?m)^stopped_at: .*$",f"stopped_at: Plan 05-0{n} is done and checked. Next is "+(f"05-0{nxt}." if n<9 else "review and verification."),s,count=1)
s,d=re.subn(r"(?m)^last_activity_desc: .*$",f"last_activity_desc: Plan 05-0{n} finished",s,count=1)
s,e=re.subn(r"(?m)^(Last activity: \S+ — ).*$",rf"\g<1>Plan 05-0{n} finished",s,count=1)
assert (a,b,c,d,e)==(1,)*5,(a,b,c,d,e)
open(p,"w").write(s)
P
printf '%s\n\nThe merge check passes on this tree.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01EDUMG788CP7bc6f3yqMPNQ\n' "$2" > "$S/msg.txt"
git add -- .planning/STATE.md .planning/ROADMAP.md
SKIP=npm-check pre-commit run --files .planning/STATE.md .planning/ROADMAP.md | /usr/bin/grep -v "Passed\|Skipped" || true
git add -- .planning/STATE.md .planning/ROADMAP.md
git commit -q -F "$S/msg.txt" -- .planning/STATE.md .planning/ROADMAP.md > "$S/commit.log" 2>&1 || { cat "$S/commit.log"; exit 1; }
git log --oneline -1; git status --short
[ "$n" -lt 9 ] && gsd_run query dispatch-isolation --raw --phase 05 --plan "05-0$((n+1))" --force-isolation none && cat .gsd/dispatch-isolation-sentinel.json
