#!/usr/bin/env bash
# The setup of a Claude Code cloud environment for this repository. The
# environment's setup script runs it, and the environment keeps the result for
# later sessions. The npm dependencies can thus be older than the checkout. The
# SessionStart hook refreshes them, but the threads of a Claude project run no
# repository hooks, and for them this copy is the start.
set -euo pipefail

export CLAUDE_CODE_REMOTE=true

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.."

source scripts/init/cloud-env.sh
cloud_env_install
scripts/init/init.sh --tools
# no index: a copy of the environment could catch a half-built one
scripts/init/init.sh --packages ||
    echo "scripts/init/cloud-env-setup.sh: the npm dependencies are not installed" >&2
