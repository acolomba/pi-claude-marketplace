# shared helpers for GSD queries in this worktree
export TMPDIR=/var/tmp/pbt
G=/home/acolomba/src/pi-claude-marketplace-tui/.claude/gsd-core/bin/gsd-tools.cjs
gsd_run() { node "$G" "$@"; }
PHASE_DIR=/home/acolomba/src/pi-claude-marketplace-tui/.planning/phases/05-installed-plugin-management
S=/tmp/claude-1000/s/748762790455/scratchpad
