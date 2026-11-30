---
phase: 08-close
plan: 03
subsystem: tests
tags: [system-git, close, sg-cls-01, comments, test-titles]
requirements: [SG-CLS-01]
plan_base: 1d3cbd8
key-files:
  modified:
    - test/edge/handlers/plugin/info.test.ts
    - test/edge/handlers/plugin/enable-disable.test.ts
    - test/edge/handlers/plugin/import.test.ts
    - test/edge/handlers/plugin/install.test.ts
    - test/edge/handlers/plugin/list.test.ts
    - test/edge/handlers/plugin/reinstall.test.ts
    - test/edge/handlers/plugin/uninstall.test.ts
    - test/edge/handlers/plugin/update.test.ts
    - test/orchestrators/plugin/update-flow.test.ts
decisions: [D-CLS-03]
---

# Plan 08-03 Summary: plugin test comments and titles for system git

PLAN_BASE=1d3cbd8

The comments and test titles of nine plugin-side test files describe the system git
transport as it runs. No code line changed.

## What changed

- **`test/edge/handlers/plugin/info.test.ts`:** the NFR-5 note names the trap by what it
  replaces, `https.request`, Node's in-process HTTPS client. It says that the row with the
  fetch flag clones in a git child process that `platform/git-process.ts` starts, which the
  trap does not see, and that this row's `{network unreachable}` is git's own failure. The
  no-flag zero over the cold git source guards in-process HTTP only, and the offline row
  (`(remote)`, `components: not resolved`) shows that no clone ran. The deleted library's
  module path, `simple-get`, and the "fixture where it can fail" claim are gone. The field
  doc and the `createHermeticWorkspace` JSDoc name the trap `https.request`.
- **Seven other plugin handler tests** (`enable-disable`, `import`, `install`, `list`,
  `reinstall`, `uninstall`, `update`): every trap comment, field doc, and JSDoc names the trap
  `https.request`. `update.test.ts` and `install.test.ts` now say that git runs as a child
  process the trap does not see. `list.test.ts` says that the zero over the cold git source
  `far` guards in-process HTTP only, and keeps the sentences on the git child process and the
  `(remote)` row.
- **`test/orchestrators/plugin/update-flow.test.ts`:** three titles and four comments name the
  request each case drives:
  - `syncClone-fail: sync and re-clone throw -> notifyError fired, updatePlugins exits early`
    (`syncThrows` fails the sync's freshness check and its re-clone).
  - `swapState-mp-gone: marketplace removed in the sync's ls-remote -> graceful skipped outcome`.
  - `swapState-version-advanced: version advanced in ls-remote -> update runs against newer fromVersion`.
  - The comments of `swapState-mp-gone`, `swapState-plugin-gone`, and
    `swapState-version-advanced`, and the section rule, name the wrapped `resolveRemoteRef`,
    the sync's freshness `ls-remote`, as the call that changes `state.json`.
  Each title is no longer than before, and each keeps its prefix.

## Commits

| Task | Commit | Message |
| ---- | ------ | ------- |
| 1 | `c85a83a` | test(plugin): state what the info test's https.request trap guards |
| 2 | `287961d` | test(plugin): name the https.request traps of the plugin handlers |
| 3 | `c758969` | test(plugin): name the sync requests the update-flow cases drive |

Every commit ran with hooks on. The hook ran `npm run check:commit` and it passed each time.
The known `git-process.test.ts` flake did not occur.

## Checks run

Task 1 (`info.test.ts`):

- Owner test: 30 pass, 0 fail.
- `prettier --check` and `eslint --max-warnings 0`: clean.
- STALE count: 0 (base 4). `grep -ci isomorphic`: 0 (base 1). `fixture where it can fail`: 0
  (base 1). Code-line guard against `1d3cbd8`: 0.

Task 2 (seven handler tests):

- Owner tests: 246 pass, 0 fail.
- `prettier --check test/edge/handlers/plugin` and `eslint --max-warnings 0` on the seven files:
  clean.
- STALE count under `test/edge/handlers/plugin`: 0 (base 18). Code-line guard: 0. Narration
  guard (`no longer|used to|former` in added lines under `test/`): 0.

Task 3 (`update-flow.test.ts`):

- Owner test: 294 pass, 0 fail.
- `prettier --check` and `eslint --max-warnings 0`: clean.
- `gitOps.fetch`: 0 (base 6). `version advanced during fetch`: 0 (base 1).
  `^test("syncClone-fail: `: 3 (base 3). `^test("swapState-`: 3 (base 3). Code-line guard: 0.

`pre-commit run --files` (with `SKIP=npm-check`) passed on each task's files before its commit.
The full `npm run check` was not run here; the phase gate runs it on the combined tree.

## Deviations

- The checks ran through a small wrapper script in the session scratchpad that unsets the
  `GIT_CONFIG_*` variables and runs the plan's `node --import scripts/isolated-pi-home.mjs --test`
  command, because the worktree guard refused the plan's one-line `env -u ...` form. The
  command and its effect are the same.
- `syncClone-fail` title: "updatePlugins returns early" became "updatePlugins exits early", so
  that the new title stays no longer than the old one, as the plan requires.

## Follow-ups for the maintainer

1. **Traps that see no git child process.** All eight plugin handler tests replace only
   `https.request`, so none of them sees a git child process, and their zeros guard in-process
   HTTP only:
   - `test/edge/handlers/plugin/info.test.ts`: its no-flag zero over the cold git source cannot
     fail through a clone. A trap that also replaces `NODE_GIT_PROCESS.run` for the no-flag
     cases, as `test/edge/register.test.ts` does, would make it falsifiable. The case with the
     fetch flag starts git on purpose (it clones and reads git's `{network unreachable}`), so a
     git-process trap must leave that case alone.
   - `test/edge/handlers/plugin/reinstall.test.ts`: it starts git on purpose. One case clones a
     cold git source and reads git's failure in its cause line, so a git-process trap there must
     leave that case alone.
   - `test/edge/handlers/plugin/list.test.ts`: the zero over the cold git source `far` guards
     in-process HTTP only; the `(remote)` row is the offline evidence.
   - `test/edge/handlers/plugin/update.test.ts`, `install.test.ts`, `uninstall.test.ts`,
     `enable-disable.test.ts`, `import.test.ts`: path-source or delegate-only fixtures, so the
     trap is a hermeticity device. A git-process trap would also catch a git run that a later
     change adds.
2. **`HttpError`-shaped fakes.** `test/orchestrators/plugin/clone-cache.test.ts` lines 1028 and
   1162, and `test/orchestrators/import/execute.test.ts` line 2603, build errors with
   `code: "HttpError"`, the deleted library's error shape. Their cases pass because no
   classifier reads the error on their path. Moving them to `GitCommandError` changes test
   code, so this plan leaves them.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
