#!/usr/bin/env bash
# Starts Claude Code and Pi in disposable homes, each in a session of a
# private tmux server, so that an agent can drive and read their terminal
# interfaces with plain tmux commands.
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: study.sh start claude|pi [--size COLSxROWS] [--plugins N]
       study.sh shot SESSION FILE.png
       study.sh tmux ARGUMENT...
       study.sh stop

start  Makes a disposable home, a project directory and a local marketplace
       of N plugins (45 by default), then starts the program in the tmux
       session `claude` or `pi` (100x32 by default) and prints what it made.
       Claude Code runs inside Anthropic's sandbox-runtime with no network
       and no view of your home directory, with a dummy API key. Nothing
       starts if the sandbox does not hold. Pi is this checkout's
       scripts/pi.sh, offline and with no model. Starting a program that
       is already running replaces its session and its files.
shot   Saves a picture of the session's current screen, rendered by VHS. It
       writes FILE.png and nothing else.
tmux   Runs tmux on the study's server: `study.sh tmux list-sessions`.
stop   Ends every session of the study and removes its files.

Drive a session with tmux itself, for example:
  tmux -L tui-study send-keys -t claude -l '/plugin'
  tmux -L tui-study send-keys -t claude Enter
  tmux -L tui-study capture-pane -p -t claude

TUI_STUDY_NAME (default tui-study) names the tmux server and the directory
under TMPDIR, so two studies can run side by side. CLAUDE_BIN names the
Claude Code executable when `claude` on PATH is not the one to study.

Needs tmux and node. Claude needs npx, and on Linux bubblewrap, socat and
ripgrep. shot needs vhs 2 or later.
USAGE
}

fail() {
  echo "study.sh: $*" >&2
  exit "${status:-1}"
}

need() {
  local tool
  for tool in "$@"; do
    command -v "$tool" >/dev/null 2>&1 || fail "$tool is not on PATH"
  done
}

name=${TUI_STUDY_NAME:-tui-study}
[[ "$name" =~ ^[A-Za-z0-9_-]+$ ]] || status=2 fail "TUI_STUDY_NAME may hold only letters, digits, _ and -"

skill_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
repo_root=$(git -C "$skill_dir" rev-parse --show-toplevel)
root="$(cd -- "${TMPDIR:-/tmp}" && pwd -P)/$name"
tmux=(tmux -L "$name" -f "$skill_dir/assets/tmux.conf")

# A study inside the checkout would sit in its git repository and its Pi
# project scope.
[[ "$root/" != "$repo_root"/* ]] || status=2 fail "TMPDIR is inside the checkout; the study must be outside the repository"

write_marketplace() {
  local dir=$1 count=$2 entries="" i plugin
  mkdir -p "$dir/.claude-plugin"
  for i in $(seq -w 1 "$count"); do
    plugin="study-$i"
    mkdir -p "$dir/$plugin/.claude-plugin" "$dir/$plugin/skills/demo"
    printf '{"name":"%s","version":"1.0.0","description":"Local study plugin %s"}\n' \
      "$plugin" "$i" >"$dir/$plugin/.claude-plugin/plugin.json"
    printf -- '---\nname: demo\ndescription: Local study fixture\n---\n\nSay hello.\n' \
      >"$dir/$plugin/skills/demo/SKILL.md"
    entries+="${entries:+,}{\"name\":\"$plugin\",\"source\":\"./$plugin\",\"description\":\"Local study plugin $i\"}"
  done
  printf '{"name":"tui-study","owner":{"name":"Study"},"plugins":[%s]}\n' "$entries" \
    >"$dir/.claude-plugin/marketplace.json"
}

# Writes FILE, which runs its arguments from CWD with none of your
# environment: `env -i`, then HOME and the variables named here. Both
# programs read more variables with each release, so a list of the ones to
# remove would go stale.
write_launcher() {
  local file=$1 cwd=$2 home=$3
  shift 3
  {
    echo '#!/usr/bin/env bash'
    printf 'cd %q\n' "$cwd"
    # shellcheck disable=SC2016 # the launcher expands TERM
    printf 'exec env -i PATH=%q TERM="${TERM:-xterm-256color}" COLORTERM=truecolor LANG=en_US.UTF-8 HOME=%q' \
      "$PATH" "$home"
    printf ' %q' "$@"
    echo ' "$@"'
  } >"$file"
  chmod +x "$file"
}

start_session() {
  local session=$1 size=$2 rejected
  shift 2
  "${tmux[@]}" kill-session -t "=$session" 2>/dev/null || true
  "${tmux[@]}" new-session -d -s "$session" -x "${size%x*}" -y "${size#*x}" "$(printf '%q ' "$@")"
  # A detached start hides the errors of the configuration file. Reading the
  # file again prints them.
  rejected=$("${tmux[@]}" source-file "$skill_dir/assets/tmux.conf" 2>&1) ||
    echo "study.sh: this tmux rejected a part of tmux.conf, so the study runs without it: $rejected" >&2
}

start_claude() {
  local size=$1 plugins=$2 dir="$root/claude" claude canary="" candidate version probe=0 allow_read helper port
  local command
  need tmux node npx
  claude=$(command -v "${CLAUDE_BIN:-claude}") || fail "Claude Code is not on PATH; set CLAUDE_BIN"
  claude=$(node -p 'require("node:fs").realpathSync(process.argv[1])' "$claude")
  [[ "$(dirname -- "$claude")" != "$HOME" ]] || fail "$claude is directly in your home directory"

  # A file in your real home that the sandbox must refuse to read.
  for candidate in "$HOME/.claude.json" "$HOME/.gitconfig" "$HOME/.zshrc" "$HOME/.bashrc" "$HOME/.profile"; do
    if [[ -r "$candidate" ]]; then
      canary=$candidate
      break
    fi
  done
  [[ -n "$canary" ]] || fail "found no readable file in $HOME to test the sandbox with"

  rm -rf -- "$dir"
  mkdir -p "$dir/home/.claude" "$dir/project" "$dir/tmp"
  write_marketplace "$dir/market" "$plugins"

  # On Linux, sandbox-runtime starts its own helper, apply-seccomp, inside the
  # sandbox. npx keeps it in your home, so the sandbox must show this one file.
  allow_read="\"$dir\", \"$(dirname -- "$claude")\""
  if [[ "$(uname -s)" == Linux ]]; then
    helper=$(npx --yes --package=@anthropic-ai/sandbox-runtime -c 'command -v srt') ||
      fail "npx could not fetch sandbox-runtime; its own message is above"
    helper=$(node -p 'require("node:path").resolve(require("node:fs").realpathSync(process.argv[1]),
      "../../vendor/seccomp", process.arch, "apply-seccomp")' "$helper")
    [[ -x "$helper" ]] || fail "sandbox-runtime has no helper at $helper"
    allow_read+=", \"$helper\""
  fi

  # No network, no read of your home, writes only inside the study. The
  # executable's own directory stays readable, for an installation that
  # lives in your home.
  cat >"$dir/sandbox.json" <<JSON
{
  "network": { "allowedDomains": [], "deniedDomains": [] },
  "filesystem": {
    "denyRead": ["$HOME"],
    "allowRead": [$allow_read],
    "allowWrite": ["$dir"],
    "denyWrite": []
  },
  "allowPty": true
}
JSON
  write_launcher "$dir/run" "$dir/project" "$dir/home" \
    TMPDIR="$dir/tmp" CLAUDE_CONFIG_DIR="$dir/home/.claude" \
    CLAUDE_CODE_PLUGIN_CACHE_DIR="$dir/cache" XDG_CACHE_HOME="$dir/xdg" \
    ANTHROPIC_API_KEY=sk-ant-study-dummy ANTHROPIC_BASE_URL=http://127.0.0.1:9 \
    DISABLE_AUTOUPDATER=1 CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1
  sandboxed=(npx --yes @anthropic-ai/sandbox-runtime --settings "$dir/sandbox.json" -c)

  # A network can block 1.1.1.1 by itself, and then a failed connection proves
  # nothing. So the check also tries a listener that answers outside the sandbox.
  node -e 'const server = require("node:net").createServer((socket) => socket.destroy());
    server.listen(0, "127.0.0.1", () => console.log(server.address().port));' >"$dir/port" &
  listener=$!
  trap 'kill "$listener" 2>/dev/null || true' EXIT
  for _ in {1..50}; do
    [[ ! -s "$dir/port" ]] || break
    sleep 0.1
  done
  port=$(<"$dir/port")
  (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null ||
    fail "could not reach the listener of the network check outside the sandbox. Claude Code was not started"

  # The sandbox must hold before Claude Code runs at all, even for --version.
  # The sandboxed shell expands these variables.
  # shellcheck disable=SC2016
  "${sandboxed[@]}" "$(printf '%q ' "$dir/run" bash -c '
    if head -c 1 "$1" >/dev/null 2>&1; then exit 11; fi
    if touch "$2" 2>/dev/null; then rm -f "$2"; exit 12; fi
    if (exec 3<>/dev/tcp/1.1.1.1/443) 2>/dev/null; then exit 13; fi
    if (exec 3<>"/dev/tcp/127.0.0.1/$3") 2>/dev/null; then exit 13; fi
  ' probe "$canary" "$root-escape" "$port")" || probe=$?
  kill "$listener" 2>/dev/null ||
    fail "the listener of the network check stopped early. Claude Code was not started"
  trap - EXIT
  case $probe in
    0) ;;
    11) fail "the sandbox allowed a read of your home. Claude Code was not started" ;;
    12) fail "the sandbox allowed a write outside the study. Claude Code was not started" ;;
    13) fail "the sandbox allowed a network connection. Claude Code was not started" ;;
    *) fail "sandbox-runtime could not run the checks (status $probe); its own message is above. Claude Code was not started" ;;
  esac

  version=$("${sandboxed[@]}" "$(printf '%q ' "$dir/run" "$claude" --version)") ||
    fail "sandbox-runtime could not run $claude --version; its own message is above"

  # These two files only skip Claude Code's first-run screens. A release that
  # ignores them shows those screens in the session instead.
  printf '{"theme":"dark","autoUpdates":false}\n' >"$dir/home/.claude/settings.json"
  printf '{"hasCompletedOnboarding":true,"lastOnboardingVersion":"%s","theme":"dark","projects":{"%s":{"hasTrustDialogAccepted":true}}}\n' \
    "${version%% *}" "$dir/project" >"$dir/home/.claude/.claude.json"
  "${sandboxed[@]}" "$(printf '%q ' "$dir/run" "$claude" plugin marketplace add "$dir/market")" \
    >"$dir/marketplace-add.log" 2>&1 ||
    echo "study.sh: claude plugin marketplace add failed; see $dir/marketplace-add.log" >&2

  command=("$claude")
  if [[ "$(uname -s)" == Linux ]]; then
    # bubblewrap starts a new terminal session, so the resize signal of tmux
    # does not arrive. This sends it when the size of the terminal changes.
    # shellcheck disable=SC2016 # the sandboxed shell expands these
    command=(bash -c '
      exec 3<&0
      size=$(stty size <&3)
      while sleep 0.3 && kill -0 $$ 2>/dev/null; do
        now=$(stty size <&3)
        [[ "$now" == "$size" ]] || kill -WINCH $$
        size=$now
      done >/dev/null 2>&1 &
      exec "$1" 3<&-
    ' resize "$claude")
  fi
  start_session claude "$size" "${sandboxed[@]}" "$(printf '%q ' "$dir/run" "${command[@]}")"
  cat <<REPORT
session: claude ($size)
program: $claude
version: $version
project: $dir/project
marketplace: $dir/market (tui-study, $plugins plugins, already added)
isolation: sandbox-runtime, dummy API key
checked in the sandbox before the start: your home is unreadable, a write outside the study fails, a network connection fails
REPORT
}

start_pi() {
  local size=$1 plugins=$2 dir="$root/pi"
  need tmux node
  rm -rf -- "$dir"
  mkdir -p "$dir/home/.pi/agent" "$dir/work"
  write_marketplace "$dir/market" "$plugins"
  # Pi plays its one-time intro animation until settings.json says it played.
  printf '{\n  "radiusIntroShown": true\n}\n' >"$dir/home/.pi/agent/settings.json"

  # The companion prefix comes from your real environment, because the
  # launcher replaces HOME. Without it, scripts/pi.sh would install the
  # companions again for every study.
  write_launcher "$dir/run" "$dir/work" "$dir/home" GIT_CONFIG_NOSYSTEM=1 PI_OFFLINE=1 \
    PI_CM_RUNTIME_PREFIX="${PI_CM_RUNTIME_PREFIX:-${XDG_CACHE_HOME:-$HOME/.cache}/pi-claude-marketplace/pi-runtime}"
  start_session pi "$size" "$dir/run" "$repo_root/scripts/pi.sh" --home "$dir/home/.pi" --cd "$dir/work"
  cat <<REPORT
session: pi ($size)
program: $repo_root/scripts/pi.sh
version: $(node -p 'require(process.argv[1]).version' "$repo_root/node_modules/@earendil-works/pi-coding-agent/package.json")
project: $dir/work
marketplace: $dir/market (tui-study, $plugins plugins, not added yet)
isolation: disposable home, PI_OFFLINE=1, no model, no sandbox
REPORT
}

start() {
  local program=${1-} size=100x32 plugins=45
  shift || true
  while (($# > 0)); do
    case "$1" in
      --size) size=${2-} ;;
      --plugins) plugins=${2-} ;;
      *) status=2 fail "unknown option: $1" ;;
    esac
    # A value that is missing leaves one argument, which `shift 2` would keep.
    shift 2 || shift
  done
  [[ "$size" =~ ^[1-9][0-9]{1,2}x[1-9][0-9]{0,2}$ ]] || status=2 fail "--size needs COLSxROWS, such as 100x32"
  [[ "$plugins" =~ ^[1-9][0-9]{0,2}$ ]] || status=2 fail "--plugins needs a number from 1 to 999"
  mkdir -p "$root"
  case "$program" in
    claude) start_claude "$size" "$plugins" ;;
    pi) start_pi "$size" "$plugins" ;;
    *) status=2 fail "start needs claude or pi" ;;
  esac
}

# VHS opens a terminal of the session's own size, attaches to the session
# read-only and takes the picture, so the picture is what a terminal draws.
shot() {
  local session=${1-} file=${2-} size work
  [[ -n "$session" && "$file" == *.png ]] || status=2 fail "shot needs a session and a file that ends in .png"
  need tmux vhs
  size=$("${tmux[@]}" display-message -p -t "=$session:" '#{window_width} #{window_height}')
  # A session that `start` did not make has no study directory yet.
  mkdir -p "$root" "$(dirname -- "$file")"
  file=$(cd -- "$(dirname -- "$file")" && pwd -P)/$(basename -- "$file")
  work=$(mktemp -d "$root/shot.XXXXXX")
  cat >"$work/shot.tape" <<TAPE
Output "$work/shot.ascii"
Set Shell "bash"
Set Columns ${size% *}
Set Rows ${size#* }
Set FontSize 14
Set Padding 8
Hide
Type "exec tmux -L $name attach-session -r -t =$session"
Enter
Sleep 1500ms
Show
Screenshot "$file"
Sleep 200ms
TAPE
  if ! vhs "$work/shot.tape" >"$work/vhs.log" 2>&1; then
    cat "$work/vhs.log" >&2
    fail "vhs failed; its files are in $work"
  fi
  rm -rf -- "$work"
  echo "$file"
}

case "${1-}" in
  start | shot)
    "$@"
    ;;
  tmux)
    shift
    exec "${tmux[@]}" "$@"
    ;;
  stop)
    socket=$("${tmux[@]}" display-message -p '#{socket_path}' 2>/dev/null || true)
    "${tmux[@]}" kill-server 2>/dev/null || true
    [[ ! -S "$socket" ]] || rm -f -- "$socket"
    # A program that is still exiting can write a file during the removal.
    for _ in 1 2 3 4 5; do
      rm -rf -- "$root" 2>/dev/null && break
      sleep 0.5
    done
    [[ ! -e "$root" ]] || fail "could not remove $root"
    ;;
  -h | --help) usage ;;
  *)
    usage >&2
    exit 2
    ;;
esac
