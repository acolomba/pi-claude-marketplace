#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: scripts/record-demos.sh [--keep] [--] [tape...]

Records the VHS tapes in demos/ and writes each GIF next to its tape. With
no tape named, it records every tape. Name a tape as `browse`,
`browse.tape` or `demos/browse.tape`.

Each tape runs Pi in a new temporary sandbox with its own HOME, Pi home and
working directory. Your ~/.pi, your git settings and your Pi variables stay
out of the recording. Pi uses the scripted model of the behavioral tests, so
recording needs no login. The model's replies for a tape are in
demos/<name>.model.json.

The tapes use the network: they add real marketplaces from GitHub, and a
demo can call a remote MCP server.

The pinned companion extensions are installed with your npm settings into
the prefix that scripts/pi.sh uses. PI_CM_RUNTIME_PREFIX is honored.

Needs vhs (https://github.com/charmbracelet/vhs) with ttyd and ffmpeg, and
node and git, on PATH. A tape run with vhs alone stops at its
`Require demo-pi` line, because only this script provides demo-pi.

Options:
  --keep       Keep the sandboxes and print where they are.
  -h, --help   Show this help.
USAGE
}

say() {
  echo "scripts/record-demos.sh: $*" >&2
}

keep=0
names=()

while (($# > 0)); do
  case "$1" in
    --keep)
      keep=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    --)
      shift
      names+=("$@")
      break
      ;;
    -*)
      say "unknown option: $1"
      exit 2
      ;;
    *)
      names+=("$1")
      shift
      ;;
  esac
done

repo_root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)

all_tapes() {
  local tape sep=""
  for tape in "$repo_root"/demos/*.tape; do
    tape=${tape##*/}
    printf '%s%s' "$sep" "${tape%.tape}"
    sep=" "
  done
}

tapes=()
if ((${#names[@]} == 0)); then
  for tape in $(all_tapes); do
    tapes+=("$tape")
  done
else
  for arg in "${names[@]}"; do
    name=${arg#demos/}
    name=${name%.tape}
    # A tape name never becomes a path: only letters, digits, `_` and `-`.
    case "$name" in
      ''|*[!A-Za-z0-9_-]*) name="" ;;
    esac
    if [[ -z "$name" || ! -f "$repo_root/demos/$name.tape" ]]; then
      say "no tape named $arg; the tapes are: $(all_tapes)"
      exit 2
    fi
    tapes+=("$name")
  done
fi

for tool in vhs ttyd ffmpeg node git; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    say "$tool is not on PATH"
    if [[ "$tool" == vhs ]]; then
      say "install vhs from https://github.com/charmbracelet/vhs; it needs ttyd and ffmpeg"
    fi
    exit 1
  fi
done

# The companion prefix comes from your real environment, because the
# launcher below replaces HOME and drops XDG_CACHE_HOME. Without it,
# scripts/pi.sh would install the companions again in every sandbox.
prefix="${PI_CM_RUNTIME_PREFIX:-${XDG_CACHE_HOME:-$HOME/.cache}/pi-claude-marketplace/pi-runtime}"
case "$prefix" in
  /*) ;;
  *) prefix="$PWD/$prefix" ;;
esac

# A sandbox inside the checkout would sit in its git repository and its
# project scope.
tmp_base=$(cd -- "${TMPDIR:-/tmp}" && pwd -P)
if [[ "$tmp_base" == "$repo_root" || "$tmp_base" == "$repo_root"/* ]]; then
  say "TMPDIR ($tmp_base) is the checkout or inside it; the sandboxes must be outside the repository"
  exit 2
fi

run_root=$(mktemp -d "$tmp_base/pi-cm-demos.XXXXXX")
run_root=$(cd -- "$run_root" && pwd -P)

cleanup() {
  if ((keep)); then
    say "kept the sandboxes in $run_root"
  else
    rm -rf -- "$run_root"
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Install the pinned companions once, with your own npm settings. --version
# exits as soon as scripts/pi.sh has them, and --home keeps your Pi homes
# out of it.
PI_CM_RUNTIME_PREFIX="$prefix" "$repo_root/scripts/pi.sh" \
  --home "$run_root/install-home" --version >/dev/null

write_launcher() {
  local root=$1
  {
    echo '#!/usr/bin/env bash'
    echo 'set -euo pipefail'
    printf 'export HOME=%q\n' "$root/home"
    echo 'unset XDG_CONFIG_HOME XDG_CACHE_HOME XDG_DATA_HOME XDG_STATE_HOME'
    echo 'unset GIT_CONFIG_GLOBAL GIT_CONFIG_SYSTEM GIT_CONFIG_PARAMETERS GIT_CONFIG_COUNT'
    echo 'unset GIT_SSH_COMMAND GIT_SSH GIT_ALLOW_PROTOCOL'
    echo 'for name in $(compgen -e); do'
    echo '  case "$name" in'
    echo '    GIT_CONFIG_KEY_*|GIT_CONFIG_VALUE_*|PI_*|CLAUDE_CODE_PLUGIN_*) unset "$name" ;;'
    echo '  esac'
    echo 'done'
    echo 'export GIT_CONFIG_NOSYSTEM=1 CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1 PI_OFFLINE=1'
    printf 'export PI_CM_RUNTIME_PREFIX=%q\n' "$prefix"
    printf 'exec %q --home %q --cd %q -e %q --provider faux --model faux-1 "$@"\n' \
      "$repo_root/scripts/pi.sh" "$root/home/.pi" "$root/home/work" \
      "$repo_root/features/lib/scripted-model/extension.ts"
  } >"$root/bin/demo-pi"
  chmod +x "$root/bin/demo-pi"
}

for name in "${tapes[@]}"; do
  root="$run_root/$name"
  # The scripted model appends its call log to <HOME>/harness, so it must exist.
  mkdir -p "$root/bin" "$root/home/harness" "$root/home/.pi" "$root/home/work"
  if [[ -f "$repo_root/demos/$name.model.json" ]]; then
    cp "$repo_root/demos/$name.model.json" "$root/home/harness/model-script.json"
  fi
  write_launcher "$root"

  # The first start makes one-time writes, such as pi-mcp-adapter's edit of
  # settings.json, so it happens here and not on camera.
  if ! "$root/bin/demo-pi" -p "/claude:plugin marketplace list" </dev/null >"$root/warm-up.log" 2>&1; then
    cat "$root/warm-up.log" >&2
    say "the sandboxed Pi did not start for demos/$name.tape"
    exit 1
  fi

  # Only vhs's PATH changes: vhs, ttyd and the browser keep your HOME.
  if ! (cd "$repo_root" && PATH="$root/bin:$PATH" vhs "demos/$name.tape"); then
    say "vhs failed on demos/$name.tape; restore the old GIF with: git checkout -- demos/$name.gif"
    exit 1
  fi
  say "recorded demos/$name.gif"
done
