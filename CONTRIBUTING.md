# Contributing

## General

This project welcomes issues and pull requests.

## Responsible AI contributions

The use of generative AI is welcome, provided these conditions are met:

- **Human ownership:** You as a human are responsible for the contents of your contribution.
- **Human oversight and expertise:** Please review, validate, and revise issues and pull requests with your own expertise so they reflect your personal understanding and voice.

## Development setup

Prerequisites:

- [npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/)
- [git-lfs](https://git-lfs.com/)
- [pipx](https://pipx.pypa.io/stable/) or [uv](https://docs.astral.sh/uv/)

Run this command to set up development tools and dependencies in a fresh clone or worktree.

```bash
./scripts/init/init.sh
```

It installs the npm dependencies, including the pinned Pi version, and these tools:

- [pre-commit](https://pre-commit.com/#installation)
- [gsd-core](https://github.com/open-gsd/gsd-core)
- [codegraph](https://github.com/colbymchenry/codegraph)

The script has two stages, and you can run each one alone:

- `scripts/init/init.sh --tools` installs the agent tooling: the third-party skills, gsd-core, and the fallow skills. This tooling does not depend on the checked-out code.
- `scripts/init/init.sh --deps` installs what depends on the checked-out code: the git hooks, the npm dependencies, and the codegraph index.

### Claude Code cloud sessions

Create a cloud environment for this repository only, and do not use it for sessions with other repositories. Set its setup script to:

```bash
#!/bin/bash
pi-claude-marketplace/scripts/init/cloud-env-setup.sh
```

## Running Pi against the checkout

```bash
scripts/pi.sh --home tmp/pi-home
```

`scripts/pi.sh` starts the pinned Pi with this extension and its companion extensions. `--home PATH` keeps the Pi settings and sessions in a disposable directory. For all options, run `scripts/pi.sh --help`.

Without `--home` or `PI_CODING_AGENT_DIR`, the Pi home is `<prefix>/home`, inside the script's private npm prefix. That home starts without `auth.json` and `models.json`, so log in once with `/login` or set your provider's environment variables.

## Checks

```bash
npm run check          # the full local gate
npm run test:cucumber  # behavioral tests under features/
npm run check:static   # static checks only, such as typecheck, lint, and format
npm run lint:fix       # ESLint with autofixes
npm run format         # Prettier autoformat
SKIP=npm-check${SKIP:+,$SKIP} pre-commit run --all-files
```

When a commit stages a file that the build or CI reads, the pre-commit hook runs `npm run check:commit`, a faster check that covers less than the full gate. Run `npm run check` before you open a pull request and after a merge, because a merge does not run the hook.

The integration and behavioral tests need the optional companion extensions. `npm run check` installs them into a cache under `node_modules`, never into `package.json` or `package-lock.json`, so its first run needs the npm registry. If a test reports a missing or different companion, run `node scripts/install-test-peers.mjs`. The comment at the top of that script says which versions it installs.

Every check fails on a warning. A passing check prints little, and a failing step prints its full output. With the `CI` variable set, as in GitHub Actions, every check prints its full output.
