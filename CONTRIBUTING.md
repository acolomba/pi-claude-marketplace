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
- `scripts/init/init.sh --deps` installs what depends on the checked-out code: the git hooks, the npm dependencies, and the codegraph index. `--packages` does the same without the index.

### Claude Code cloud sessions

Create a cloud environment for this repository only, and do not use it for sessions with other repositories. Set its setup script to:

```bash
#!/bin/bash
pi-claude-marketplace/scripts/init/cloud-env-setup.sh
```

The threads of a Claude project do not run the hooks in `.claude/settings.json` or start the servers in `.mcp.json`. They start with the npm dependencies and the git hooks that this script installed, and `CLAUDE.md` gives them the rules in `AGENTS.md`. If you need the codegraph or fallow server, open a session on the repository instead.

## Running Pi against the checkout

```bash
scripts/pi.sh --home tmp/pi-home
```

`scripts/pi.sh` starts the pinned Pi with this extension and its companion extensions. `--home PATH` keeps the Pi settings and sessions in a disposable directory. For all options, run `scripts/pi.sh --help`.

Without `--home` or `PI_CODING_AGENT_DIR`, the Pi home is `<prefix>/home`, inside the script's private npm prefix. That home starts without `auth.json` and `models.json`, so log in once with `/login` or set your provider's environment variables.

## Building the npm package

```bash
npm run build:package
```

The command writes the package to `dist/package`, and only that folder is published. It holds one JavaScript bundle for each entry of the extension, because Pi starts slowly on Windows when it loads hundreds of TypeScript files. You need no build to develop: `scripts/pi.sh`, the tests, and an install from git run the TypeScript source.

To try the build, run `pi --no-extensions --extension dist/package/extensions/pi-claude-marketplace/index.js`.

## Recording the demos

The GIFs in `demos/` are recordings of the [VHS](https://github.com/charmbracelet/vhs) tapes next to them (`demos/<name>.tape`). To record them again:

```bash
npm run demos              # every tape
npm run demos -- browse    # one tape
```

The command needs `vhs`, `ttyd`, `ffmpeg`, `node`, and `git` on `PATH`.

Each tape runs Pi in a new temporary sandbox with its own home and working directory. A recording does not read or change your Pi settings, your sessions, or your git configuration. Pi uses the scripted model of the behavioral tests, so you do not need to log in. The model's replies for a tape are in `demos/<name>.model.json`.

The tapes need network access. They add real marketplaces from GitHub, and the context7 demo calls the Context7 server.

The Context7 server needs a sign-in, which the sandbox cannot see by default. On macOS, the script can give the sandbox your Keychain, and it can start Pi in a sandbox so that you sign in once. `scripts/record-demos.sh --help` gives the two commands.

`--keep` keeps the sandboxes so you can look at them. For all options, run `scripts/record-demos.sh --help`. If you run a tape with `vhs` alone, it stops at once: the tape requires the `demo-pi` launcher, and only `npm run demos` provides it.

The GIFs are stored with Git LFS, so install `git-lfs` before you commit a new recording. Look at the GIF before you commit it.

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
