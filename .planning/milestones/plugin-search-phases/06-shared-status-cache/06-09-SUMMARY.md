---
phase: 06-shared-status-cache
plan: 09
subsystem: cache
tags: [completion-cache, plugin-list, freshness, integration-test]

requires:
  - phase: 06-shared-status-cache
    provides: "06-03: the fact store and the list that reads it; 06-05: command tests of the drops; 06-08: completions from the same facts, and no row index"
provides:
  - "test/integration/plugin-status-freshness.test.ts: 24 cases for commands and two for changes that no command makes, each read in two loads of the extension"
  - "Comments in marketplace/update.ts and plugin/uninstall.ts that say what the drops are for"
affects: [06-10]

actuals:
  tokens: 5910
  tasks: 2
  commits: 2
plan_head_before: d5d3540e5fba866483ecd491833de6658dc24209
plan_head_after: 7d207ba09142b6d48ddccee3b4f3578c3619e2f4

tech-stack:
  added: []
  patterns:
    - "Two loads of the extension factory in one test stand for two Pi processes, and the one that did not run the command is read first"

key-files:
  created:
    - test/integration/plugin-status-freshness.test.ts
  modified:
    - extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts

key-decisions:
  - "The comment in marketplace/update.ts limits the local-folder exception to an update that finds a changed catalog, because only then does the drop run"

patterns-established: []

requirements-completed: [SCACHE-03, SCACHE-04]

coverage:
  - id: D1
    description: "After each command that SCACHE-03 names, the next list of two Pi processes shows the new row"
    requirement: SCACHE-03
    verification:
      - kind: integration
        ref: "plugin-status-freshness.test.ts: the 24 cases titled 'both Pi processes list the new rows after ...'"
        status: pass
    human_judgment: false
  - id: D2
    description: "A hand edit of a cloned catalog, and a change of a plugin in a local folder, show in the next list of two Pi processes"
    requirement: SCACHE-04
    verification:
      - kind: integration
        ref: "plugin-status-freshness.test.ts: the cases titled SCACHE-04 and D-PS-15"
        status: pass
    human_judgment: false

duration: 12min
completed: 2026-12-15
status: complete
---

# Phase 6 Plan 09: Freshness After Each Command Summary

**A new integration test shows that two Pi processes list the new rows after each command that changes a row, and after two changes made by hand. No case found an old row.**

## Performance

- **Duration:** about 12 min
- **Completed:** 2026-12-16T02:52Z
- **Tasks:** 2
- **Files:** 1 created, 2 modified
- **Time of the test file:** 22.4 s with 24 cases, 24.2 s with 26 cases, each run alone on this machine

## Accomplishments

- The test has one case for each row of the plan's table, with the rows before and after as literal text.
- Each case reads the process that did not run the command first, then the one that did.
- Two comments no longer say that a drop makes a row right. No line of code changed under `extensions/`.

## Task Commits

1. **Task 1: After each command, two Pi processes list the new rows** - `17f25820` (test)
2. **Task 2: A change by hand shows at once, and two comments say what the drops are for** - `7d207ba0` (test)

## The test on broken copies

I made the copies with `git archive` in my scratch folder and deleted them after the runs. The worktree never held a broken line. After Task 1 I ran the 24 cases, and after Task 2 all 26. The results for the first 24 were the same both times. In the first run I also read where each case failed: always at the first read after the command, in the other process. Every read before the command passed.

### Copy 1: the store ignores its check values

In `serves` of `shared/completion-cache.ts`:

```text
-      entry?.stamp === stamp &&
+      entry !== undefined &&
```

15 of 26 failed, the 14 that the table marks and the hand edit. The titles start with `both Pi processes list the new rows after`:

- `uninstall, which removes the plugin's clone`
- `uninstall, which also removes the fetched clone of another plugin`
- `update`
- `update, which refreshes the catalog of the plugin's marketplace`
- `update, which installs a dependency from another marketplace`
- `update, which moves a dependency of another marketplace`
- `reinstall`
- `fetch`
- `apply, which moves an installed plugin to its catalog`
- `a load with autoapply`
- `reset`
- `the background autoupdate`
- `marketplace add, of a marketplace that was removed`
- `marketplace update, when only a plugin's own files changed`

The other one is `both Pi processes list a hand edit of a catalog at once (SCACHE-04)`. The local-folder case passed, because nothing is stored for it (D-PS-15).

### Copy 2: the list keeps its first finished rows for each cache

In `orchestrators/plugin/list-flow.ts`, `loadPluginListPayload` became `composePayload`, with this in front of it:

```text
+const keptRows = new WeakMap<object, ReturnType<typeof composePayload>>();
+export async function loadPluginListPayload(
+  opts: PluginListPayloadOptions,
+): ReturnType<typeof composePayload> {
+  if (opts.completionCache === undefined) {
+    return composePayload(opts);
+  }
+
+  const kept = keptRows.get(opts.completionCache) ?? composePayload(opts);
+  keptRows.set(opts.completionCache, kept);
+  return kept;
+}
```

25 of 26 failed: the 14 titles above, both cases of Task 2, and these nine:

- `install`
- `install, which also installs a dependency from another marketplace`
- `prune, which removes an unused dependency`
- `disable`
- `enable`
- `import`
- `apply, which installs a declared plugin`
- `marketplace add, which installs a missing dependency`
- `marketplace remove`

Only `marketplace autoupdate, which changes no row` passed, as it must.

### Copy 3: the list caches a local folder too

The plan did not ask for this one. In `list-flow.ts`, I passed the cache for a path source as well. Only the local-folder case failed, so it does guard D-PS-15. The other 25 passed.

## What the test does not cover

- **Three kinds of marketplace have no case:** one pinned to a commit, one with submodules, and one with a hosted catalog. The plan has no case for them. Both marketplaces of the command cases are plain GitHub clones.
- `list` is the only reader. Scenarios cover `search` and the completions, in one Pi.
- The two processes are two loads of the extension in one Node process. They share the modules, so a fault that needs two real processes, such as two writes at the same moment, does not show here.
- The completions of a local-folder marketplace can be old for ten minutes after an edit of a plugin's files. That is the recorded exception (D-PS-15), and no case here reads them.
- Each case uses the user scope only.
- The last read of each case is in the process that ran the command, after the other one refreshed the cache file. So a case shows that this process notices the change, but not that it would also rebuild the file alone.

## Checks

| Check | Exit code |
|---|---|
| The test file after Task 1 (24 tests) | 0 |
| The test file after Task 2 (26 tests) | 0 |
| `npx tsc --noEmit`, ESLint on the changed files, `npm run fallow`, after each task | 0 each |
| `npm run test:corresponding`, Task 1 | 0 |
| `test/architecture/integration-suite-charter.test.ts`, Task 1 | 0 |
| Direct coverage of `marketplace/update.ts` and `plugin/uninstall.ts` | 0 each |
| Guards: one `ITSCOPE-01`, no `plugin index` in the two sources, no changed line of code in them since `9f114ec6`, no change to `test/platform`, `eslint.config.js`, or `.fallowrc.json` | the expected value each |
| `SKIP=npm-check pre-commit run --files ...`, twice for each commit | 0 each |
| The commit hook with `check:commit`, both commits | 0 each |

Not run: `npm run check`, as the plan says, so also not the rest of the integration suite beside this file, and no cucumber scenario.

## Deviations from Plan

1. **The comment in `marketplace/update.ts` claims less than the plan asked.** The plan says that for a local folder, the drop after an update keeps the completions right. The drop runs only when the update finds a changed catalog. After an edit of only a plugin's files, `marketplace update` drops nothing, and the completions can stay old for ten minutes. The comment says that.

The draft from planning agreed with the real code. I used it with a new header comment and changed no case.

## Choices the plan did not settle

- The background case waits for the notice with a real timer, every 25 ms and for ten seconds at most. The plan asks for this, but the unit test skill says not to poll. The first `input` event starts the real background pass, and no clock can be passed in.
- The titles of the cases follow the draft, such as `update, which moves a dependency of another marketplace`.

## Notes for later plans

- `marketplace update` of a local folder whose catalog did not change leaves old completions for up to ten minutes. D-PS-15 accepts the ten minutes. Documents must not say that an update always refreshes them.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

`test/integration/plugin-status-freshness.test.ts` exists, and commits `17f25820` and `7d207ba0` are in the branch.
