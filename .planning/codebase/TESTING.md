---
last_mapped_commit: 5960d1c02ed242faa6accd4c1ff5da8c84f2accd
last_mapped_at: 2026-10-05
---
# Testing Patterns

**Analysis Date:** 2026-12-28

## Test Framework

**Runner:**
- Node's built-in test runner (`node:test`), invoked via `node --test`
- No third-party test framework (no Jest, Vitest, Mocha)

**Assertion Library:**
- `node:assert/strict`

**Run Commands:**

```bash
npm test                 # test/{architecture,bridges,domain,edge,orchestrators,persistence,platform,shared,transaction}/**/*.test.ts plus test/index.test.ts
npm run test:unpaired    # test/architecture/**/*.test.ts plus test/{domain,platform}/**/*-fake.test.ts (the tests with no source pair)
npm run test:modules     # the paired module suites only (no architecture)
npm run test:coverage:direct -- <paths>   # one or more pairs, each run alone
npm run test:coverage:direct:all -- --shard <i>/<n>   # every n-th pair of the sorted list, starting at pair i; CI runs the shards 1/n to n/n, one per matrix leg
npm run test:coverage:direct:commit       # --staged: pairs of the staged files; every pair when shared test support, package.json, package-lock.json, tsconfig.json, scripts/test-coverage-direct.mjs, or scripts/test-reporter.mjs is staged
npm run check:commit     # pre-commit gate: check:static && test:unpaired && test:coverage:direct:commit
npm run test:integration # scripts/install-test-peers.mjs, then test/integration/**/*.test.ts
npm run test:cucumber    # scripts/install-test-peers.mjs, then the cucumber suite under the adapter profile, then the builtin profile
npm run test:e2e         # test/e2e/**/*.test.ts (PI_CM_E2E_REF=pinned, CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1)
npm run test:coverage    # rm -rf coverage, then direct coverage for every pair, then integration and e2e under --experimental-test-coverage, emits coverage/{direct,integration,e2e}.lcov
npm run check:merge      # check:static (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features, in parallel) && test:unpaired && test:integration && test:coverage:direct:all
npm run check            # check:merge && test:cucumber (no e2e)
```

Every `node --test` script and each direct-coverage pair run use `scripts/test-reporter.mjs`. A passing run prints nothing. A failing run prints Node's `spec` report, any coverage shortfall, and the count line. When `CI` is not empty, as on GitHub Actions, the reporter passes every event to Node's `spec` reporter, so passing and skipped tests, coverage tables, and counts print too.

`TEST_CONCURRENCY` env var, when set, is threaded into every `node --test` invocation as `--test-concurrency=$TEST_CONCURRENCY`.

## Test File Organization

**Location:** separate `test/` tree, not co-located with source. Mirrors the `extensions/pi-claude-marketplace/` layer structure one-to-one.

**Directory listing of `test/`:**

```
test/
├── architecture/     # architectural boundary/gate tests (grep/AST-scan the source tree)
├── bridges/
├── domain/
├── edge/
├── e2e/              # separate script (test:e2e), not part of `npm test`
├── fixtures/         # static JSON/data fixtures consumed by tests; NO .test.ts files here
├── integration/      # separate script (test:integration), not part of `npm test`
├── live-uat/         # standalone operator-run .mjs drivers, NOT .test.ts, excluded from the typed tree and from ESLint's typed project
├── orchestrators/
├── persistence/
├── platform/
├── shared/
├── transaction/
├── chmod-denial.ts   # support module: whether a chmod mode denies this process (suites provoke EACCES with it)
├── child-hooks.test.ts # the child hooks entry; only direct coverage runs it
├── fork-child.test.ts # the fork child entry; only direct coverage runs it
├── print-option.test.ts # the program that prints a secret; only direct coverage runs it
└── index.test.ts     # top-level suite for the extension factory; named as its own glob argument
```

There is **no `test/docs` directory** — do not reference one. `test/fixtures/` and `test/live-uat/` hold zero `.test.ts` suites; `live-uat/*.mjs` are standalone command-line drivers, each invoked directly with `node test/live-uat/<file>.mjs`, never imported by any module (each carries a `fallow-ignore-file unused-file` marker for that reason).

`npm test`, `npm run test:integration`, and `npm run test:e2e` share out the `.test.ts` files under `test/`, all but `test/fork-child.test.ts`, `test/child-hooks.test.ts`, and `test/print-option.test.ts`. No script names these three files: direct coverage runs each with its source, so `npm run check` does. `npm test` takes the directories `architecture,bridges,domain,edge,orchestrators,persistence,platform,shared,transaction` plus the separately-named `test/index.test.ts`, and the other two take `test/integration/` and `test/e2e/`.

**Naming:**
- `<subject>.test.ts`, e.g. `atomic-json.test.ts` for `shared/atomic-json.ts`, `reconcile-planner-purity.test.ts` for the architecture gate it enforces
- Test titles cite durable spec IDs inline (`NFR-1`, `AS-1`, `D-03`, `PI-2`) as traceability anchors — never GSD process artifacts like "Phase 12" or "Wave 3"

## Test Structure

**Suite Organization** (flat `test()` calls, no `describe` nesting — `node:test`'s `test()` is used directly):

```typescript
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { atomicWriteJson } from "../../extensions/pi-claude-marketplace/shared/atomic-json.ts";

test("happy path: write succeeds with 2-space indent + trailing newline (AS-1)", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "aj-"));
  try {
    const file = path.join(dir, "out.json");
    await atomicWriteJson(file, { ok: true, n: 7 });
    const got = await readFile(file, "utf8");
    assert.equal(got, '{\n  "ok": true,\n  "n": 7\n}\n', `unexpected JSON shape: ${JSON.stringify(got)}`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
```

**Patterns:**
- Setup/teardown: `mkdtemp` a real temp directory per test (not shared across tests), `finally { await rm(dir, { recursive: true, force: true }) }` — always real filesystem, never an in-memory fs mock
- Assertion: `assert.equal`/`assert.deepEqual`/`assert.ok`/`assert.rejects` from `node:assert/strict`, with an explicit failure-message third argument when the raw diff would be unhelpful (e.g. `` `unexpected JSON shape: ${JSON.stringify(got)}` ``)
- Concurrency/race testing: `Promise.all` over multiple candidate writes to the same path, then assert the final on-disk state is one complete valid candidate, never a torn write

## Mocking

**Framework:** `strong-mock` (a devDependency) is the mocking library, imported as `{ mock, when, verify }`. It covers ad-hoc collaborator stubbing: `mock<T>({ exactParams: true, name: "..." })` builds a typed double, `when(...)` declares expectations, and `verify(...)` asserts they were met.

Alongside it, each side-effecting port owns a reusable `*-fake.ts` module co-located with that concern's own test directory, paired with a `*-contract.ts` case set that the real port and its fake both run. Use the fake (not `strong-mock`) when a test needs stateful behavior rather than a per-call expectation:

| port | fake | shared contract | run against production by |
|---|---|---|---|
| `GitOps` | `test/platform/git-ops-fake.ts` | `test/platform/git-ops-contract.ts` | `test/platform/git.test.ts`, on real system git through `systemGitOps` in `test/platform/system-git-ops.ts` |
| `RemovalOps` | `test/platform/removal-ops-fake.ts` | `test/platform/removal-ops-contract.ts` | `test/shared/fs-utils.test.ts` |

The contract modules export a `register*Contract(factory)` function called twice — once with the production implementation, once with the fake — so a fake that drifts from the real port fails the same cases the real one passes.

**Patterns** (`test/platform/git-ops-fake.ts`, abridged):

```typescript
export interface GitOpsFakeOptions {
  readonly boundary: "memory";
  readonly remoteRefs?: Readonly<Record<string, string>>;
  readonly cloneFixture?: {
    readonly boundary: "local";
    readonly sourceDir: string;
  };
  readonly cloneError?: Error;
  readonly checkoutError?: Error;
  readonly absentCommits?: readonly string[];
}

export interface GitOpsFake {
  readonly gitOps: GitOps;
  readonly state: GitOpsFakeState;
  readFile(dir: string, filepath: string): Promise<string | null>;
}
```

- `create*Fake(options)` factory naming (`createGitOpsFake`, `createRemovalOpsFake`), each returning the production-shaped port plus the calls the test asserts against (`state.calls` for `GitOps`, `calls` for `RemovalOps`)
- Every options bag declares its boundary explicitly, and the factory **throws** when the declaration is missing or wrong (`createGitOpsFake requires the explicit memory boundary`) — the boundary is enforced at runtime, not merely documented. `boundary: "memory"` is the default discipline: no filesystem ops, no environment mutation, no subprocess spawn
- Reaching past that boundary requires a separately-named opt-in, so it cannot happen implicitly: `git-ops-fake.ts`'s `cloneFixture: { boundary: "local" }` copies a real directory with `cp`, and `removal-ops-fake.ts`'s `DelegatingRemovalOpsOptions` takes `boundary: "delegate"` plus the collaborator every unfaulted call forwards to
- Fakes import production contracts with `import type` where they can, so a support module pulls little runtime production code into the test tree. `git-ops-fake.ts` has one production value import, `GitCommandError` from `shared/errors.ts`, because its failures are the typed errors system git gives (`checkoutFailure(ref)` is `commit-missing` or `local-ref-missing`)
- Failure injection is opt-in per operation via `*Error?: Error` option fields (`cloneError`, `checkoutError`, `resolveRemoteRefError`), so a test can exercise its own try/catch around one specific seam. The `GitOps` fake also takes `absentCommits`, the commits its clones lack, and `recordedCalls(calls)` returns only the members a command called, so a test that asserts "no git call" does not list every member

**What to Mock:**
- External subprocess and network boundaries: `git` operations (`GitOps`), the hosted catalog download (`HostedManifestFetch`), and destructive filesystem removal (`RemovalOps`, injected as a port)

**What NOT to Mock:**
- The filesystem for state/config I/O — tests use real `mkdtemp` temp directories throughout, never an in-memory fs layer. `withHermeticHome` wrappers do exist and are **not** a counter-example: they delegate to `test/platform/hermetic-environment.ts`, which `mkdtemp`s a real root and repoints `HOME` and `PI_CODING_AGENT_DIR` at real directories inside it, then restores both and removes the tree. It relocates the filesystem rather than interposing a fake one. The name is per-suite rather than shared: a suite that needs one defines its own, and only `test/orchestrators/plugin/update-flow.test.ts` (imported by `update-swap.test.ts`) and `test/orchestrators/plugin/install-flow-fixture.ts` (imported by the `install-flow*` suites) export one. `createHermeticEnvironment(t, prefix)` is the variant that registers cleanup via `t.after`
- Production modules under test — dependency injection is used instead of module-mocking/monkey-patching; see CONVENTIONS.md's "Dependency injection over test-only seams" for the underlying principle (`bridges/hooks/routing-state.ts` is the non-test worked example of the same discipline)

**Public-interface testing philosophy:** tests are written against a module's exported public interface, not against internals reached by exporting them solely "for test." When testing a unit is hard through its public surface, that difficulty is treated as signal that an inner concern wants to be extracted into its own module (with its own public interface) — not a reason to widen the original module's exports to satisfy a test. Passing a dependency (e.g. `spawn`, `gitOps`, `removalOps`) into a function as a parameter is the sanctioned way to make that dependency testable, because it becomes part of the function's real public interface rather than a back door; a module-global `_setSpawnForTest`-style seam is the anti-pattern this guards against.

## Fixtures and Factories

**Test Data:**
- Static JSON/data fixtures live under `test/fixtures/` (e.g. `test/fixtures/hookify-hooks.json`, `test/fixtures/hooks-permission-request-only.json`, `test/fixtures/ralph-wiggum-hooks.json`), plus nested fixture directories like `test/fixtures/import-command/`
- Programmatic seed helpers, e.g. `test/edge/handlers/marketplace-seed.ts`, build in-memory or on-disk marketplace/plugin structures for a test to install/reconcile against

**Location:**
- `test/fixtures/` for static data. There is **no single shared helper directory** — support modules sit beside the concern they serve: `test/edge/handlers/marketplace-seed.ts`, `test/architecture/source-scan.ts` (`stripComments`/`assertNoForbiddenSurface`, the scan mechanics the architecture gates run on), `test/platform/hermetic-environment.ts`, and the `*-fake.ts`/`*-contract.ts` pairs listed under Mocking. A support module that needs its own tests gets them in the same directory.

## System Git in the Suites

Every git operation of the extension runs the user's system git (D-SG-01), so the suites run real git, with no in-process git library. Each git a suite runs besides Pi's own has a scratch environment, and a case that must not touch the network uses a stand-in host.

- **Hermetic git environment:** `features/lib/hermetic-git.ts` (`hermeticGitEnvironment`) gives every git the suites run besides Pi's (the git host's CGI, the cucumber fixture commands, and the unit and integration fixtures) a scratch `HOME`, no system config, and an empty global config. It names each variable a call may add, so no git or ssh variable of the shell that runs the suites reaches a fixture (DRV-03, SG-HRN-01). `test/architecture/hermetic-git-environment.test.ts` checks that every environment the suites build for a process they start is made from scratch (SG-HRN-04): it plants the git, ssh, proxy, and upstream variables, then asserts the exact key set of each builder.
- **System-git `GitOps`:** `test/platform/system-git-ops.ts` gives `hermeticGitProcess`, a `GitProcess` over real system git with a scratch `HOME` and its own neutral directory, `recordingGitProcess`, which also records each request, and `systemGitOps`, the production `GitOps` with each verb bound to that process. `test/platform/git.test.ts` runs the `GitOps` contract against it.
- **HTTPS git host:** `features/lib/https-git-host/` serves bare repositories over loopback HTTPS through `git http-backend` (the CGI in `cgi.ts`, the server in `server.ts`), records each request, and takes per-repository arms (an error status, a dropped connection, a required credential, a refused fetch by SHA). A run starts one per worker, before its Pi.
- **SSH stand-in:** `features/lib/ssh-git-host/` is a `bin/ssh` wrapper over a stub that a run puts first on every Pi's `PATH`. It serves the same bare repositories, so a repository a scenario publishes clones over SSH and over HTTPS alike, and it logs each launch.
- **GitHub redirect:** `features/lib/github-redirect/` is a harness Pi extension that replaces the `request` and `get` functions of `node:https` and `node:http` and `globalThis.fetch` in Pi's process, so a Pi without the GitHub base override still reaches the stand-in, and a connect proxy (`connect-proxy.ts`) carries git's own requests there (D-BG-01).
- **Agent folder spelling:** `resolveRpcSandbox` (`features/lib/pi-rpc.ts`) resolves each sandbox location to its real path, except that `RpcSandbox.keepAgentDirSpelling` passes the agent folder to Pi as the scenario spelled it, so a scenario can give Pi an agent folder through a link or a linked parent folder that does not exist yet (D-SI-01, ISO-02). The kept spelling must be absolute and normalized, and the real path of its nearest existing folder must lie inside the scratch area and outside the repository.
- **Agent folder variable left out:** `RpcSandbox.agentDirVariable: "unset"` (`features/lib/pi-rpc.ts`) leaves `PI_CODING_AGENT_DIR` out of Pi's environment, so Pi derives its agent folder and its workflow folder from the sandbox home, as for a user who never set it. That is the only way a scenario gets one workflow folder for both scopes at home (D-SI-02, WISO-01). `usePiWithAgentDirVariableUnset` (`features/support/world.ts`) starts such a Pi in the home folder, the project folder, or a second project folder. The steps are in `features/step_definitions/scope-state.steps.ts`, and each one quotes the variable: `pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset`, the same for `in this project`, and the steps that restart Pi in the home folder, in a home folder that the user marked "do not trust", and in a second project folder, with or without a companion.
- **Shared workflow folder scenarios:** `features/workflow/shared-folder.feature` holds the refusals, the links, the load warning, the `info` note, and what the workflow engine offers in a second project. `features/workflow/shared-folder-ownership.feature` holds who owns a name and which files a removal keeps, also when a command runs in another project than the home folder's. `features/workflow/shared-folder-unreadable-record.feature` holds the removals that are refused while the other side's records cannot be read. `features/workflow/storage.feature` has the control with two separate folders. A scenario can start one Pi with companions, so `storage.feature` starts it in each scenario and not in its Background. Two processes that race for the folder are an integration test, `test/integration/workflow-shared-folder-race.test.ts`, whose child process is `workflow-shared-folder-race-child.ts`.
- **Tests of the harness:** `test/architecture/` tests each of these modules: `hermetic-git-environment.test.ts`, `https-git-host-cgi.test.ts`, `https-git-host-server.test.ts`, `ssh-git-host.test.ts`, `github-redirect.test.ts`, and `github-connect-proxy.test.ts`. `test/architecture/pi-rpc-sandbox.test.ts` tests the kept spellings and the refusals of `resolveRpcSandbox`.

## Coverage

**Requirements:** There is no whole-suite unit coverage run. `npm run check:merge`, and so `npm run check`, gates `test:coverage:direct:all` (`scripts/test-coverage-direct.mjs --all --lcov coverage/direct.lcov`): each source-test pair (`extensions/pi-claude-marketplace/<path>.ts` to `test/<path>.test.ts`, checked by `test:corresponding` / `scripts/check-corresponding-tests.mjs`; `test/{architecture,e2e,integration}` are non-corresponding roots) runs alone and must reach 100% lines, functions, and branches of its own source. The merged per-pair records form `coverage/direct.lcov`, the only report SonarCloud reads. The pre-commit `check:commit` runs `test:coverage:direct:commit`, which measures only the pairs of staged files and escalates to every pair when a non-`.test.ts` file under `test/`, `package.json`, `package-lock.json`, `tsconfig.json`, or either test script is staged. Tests with no source pair (`test/architecture/**`, the `*-fake.test.ts` supplements) run through `test:unpaired`, in `check:merge` and `check:commit`. `coverage/integration.lcov` and `coverage/e2e.lcov` are partial-surface reports kept out of Sonar.

**CI shards:** The `direct-coverage` job of `ci.yml` runs `npm run test:coverage:direct:all -- --shard <i>/<n>`, one shard per matrix leg. Shard `<i>/<n>` takes every n-th pair of the sorted list, starting at pair i, so the shards `1/n` to `n/n` hold each pair exactly once. `--shard` is valid only with `--all`. Each leg checks that its own pairs all left a record, and `sonarcloud.yml` joins the reports of the legs into `coverage/direct.lcov`. The `behavioral` job splits the scenarios in the same way, with cucumber-js `--shard <i>/<n>` over `features`. `test/architecture/behavioral-shard-coverage.test.ts` requires that the shards of each profile are exactly `1/n` to `n/n`, in `ci.yml` and in `canary-pi.yml`.

**View Coverage:**

```bash
npm run test:coverage

# emits coverage/direct.lcov, coverage/integration.lcov, coverage/e2e.lcov

npm run test:coverage:direct:all   # direct.lcov only, the gated report
```

**Caveat — CRAP is switched off, and `maxCrap: 0` is what switches it off.** CRAP scoring needs Istanbul-format JSON coverage; fallow rejects `lcov` input, and Node's `c8`-style output emits `-1` columns that clamp to zero and zero out coverage for many files. So a CRAP score here would be meaningless. A `maxCrap` of `0` disables the check, and **deleting the line does not remove an inert setting: it restores fallow's own default of 30**. Fallow then scores CRAP from a `static_estimated` model and reports findings on a clean tree, which turns `npm run fallow` red inside `npm run check`. Leave the line alone. `maxCyclomatic`/`maxCognitive` are the load-bearing fallow health thresholds (see CONVENTIONS.md).

## Test Types

**Unit Tests:**
- The bulk of `test/{bridges,domain,edge,orchestrators,persistence,platform,shared,transaction}/` — exercise a single module's exported functions against real temp-directory filesystem state, with external boundaries supplied either as `strong-mock` doubles or as the concern-owned `*-fake.ts` ports

**Architecture Tests:**
- `test/architecture/` — a distinct category from unit tests: source-tree grep/AST scans (`test/architecture/source-scan.ts`'s `assertNoForbiddenSurface`, `stripComments`) that assert structural invariants hold across the whole codebase, e.g. `test/architecture/reconcile-planner-purity.test.ts` (DIFF-01: the reconcile planner's comment-stripped source names no `node:fs`, `platform/git`, `gitOps`, `notify`, save, or lock surface) and `test/architecture/no-shell-out.test.ts` (D-21 / MA-7: only the whitelisted files may import `node:child_process`). It also holds the tests of the cucumber harness modules under `features/lib/`, such as `test/architecture/pi-tui-screen.test.ts`, which pins the terminal screen model in `features/lib/pi-tui.ts`. The D-v1.0-01-11 ledger-import and NFR-5 network-free rules are not tests: they are ESLint rules (BLOCK C and BLOCK F in `eslint.config.js`) that `npm run lint` reports at the offending line.
- The reset boundary (RMV-07) is also an ESLint rule, not an architecture test: a BLOCK C zone reports at the offending import in `npm run lint` when a module outside `orchestrators/reset/` imports `orchestrators/reset/legacy/`.

**Integration Tests:**
- `test/integration/` (`npm run test:integration`) holds the cases that neither a cucumber scenario nor a unit test can observe. Put each test case where it can observe the behavior it checks:
  - A behavior that a user can see is a cucumber scenario under `features/`.
  - A behavior of one source module is a unit test in the test module that pairs with that source module under `test/`.
  - A structural invariant that must hold across the whole source tree, a contract between modules that no single source module owns, or a test of a cucumber harness module under `features/lib/` is an architecture test under `test/architecture/`.
  - A case goes in `test/integration/` only when neither a scenario nor a unit test can observe what it checks. It must be one of these:
    - Peer conformance: it runs a peer's own code (Pi, pi-mcp-adapter, pi-subagents, or the workflow engine) on what this extension writes.
    - Multi-process: two or more processes race, or one process acts on what another process left behind.
    - Internal: it reads a stored record field that no step shows, injects a fault, or checks a call or a write that must not happen. State that only an earlier release wrote belongs here only for a stored field that no step shows. What a user sees of that state is a scenario, because the earlier-release writers of the cucumber world rebuild it (`.agents/skills/cucumber/rules/world-and-stand-ins.md`).
    - Known bug: it guards a bug that has an entry in `.planning/BACKLOG.md`, until the fix lands.
  - The first comment of each integration file names its class and the behavior that cucumber does not cover. A file that guards a known bug also names the BACKLOG ID.
  - A case that fits none of these classes moves to the unit test of its source pair, or to `test/architecture/` when no single source pair owns it. If a scenario or a unit test already covers the case, delete it: first break the behavior on purpose, see that scenario or test fail, and undo the break.

**E2E Tests:**
- `test/e2e/` (`npm run test:e2e`) — exercise the extension against a real upstream ref, selected via `PI_CM_E2E_REF` (`pinned` or `main`); run with `--experimental-test-coverage` under `test:coverage:e2e`

**Live UAT (not a `.test.ts` category):**
- `test/live-uat/*.mjs` — standalone, human-invoked scripted drivers (e.g. `manifest-absence-canary.mjs`, `workflow-storage-canary.mjs`) that check runtime behavior the offline suites cannot. `engine-scratch.mjs` is not a driver: it holds the preconditions that the two workflow canaries share, and they import it. Only `manifest-absence-canary.mjs` starts a live Pi, for its host smoke. The other drivers load the extension or the host workflow engine in a Node process, and `test/live-uat/README.md` says what each one needs; run a driver manually via `node test/live-uat/<file>.mjs`. No `npm test*` script runs one, and no module outside `test/live-uat/` imports one
- `test/live-uat/search-timing.mjs` needs no live Pi (SPD-02, D-PS-06). It loads the extension in Node with a stand-in for Pi, and its `first` state starts 20 child processes that each load the extension once. It times `/claude:plugin search` and `/claude:plugin list` on a marketplace of 5,000 plugins, cloned from a git repository that the script builds, because `list` and `search` do not cache a marketplace from a local folder (D-PS-15). The states are `empty` (one search before anything is cached), `later` (the cache is current), `first` (the first search of a session), and `changed` (the first search after the catalog changed). It prints the median, the fastest, and the slowest run of each row, and each median against the budget of its row when the row has one. It exits 1 when such a row misses its budget. It refuses to start unless `PI_CODING_AGENT_DIR` is the empty `<repo>/tmp/pi-uat/search-timing/agent` directory. No check runs it, so there is no time gate. `.planning/milestones/plugin-search-phases/06-shared-status-cache/06-MEASUREMENT.md` (2026-12-15, commit `5c10c21d`) gave these medians of 20 runs, with the budget where there is one: later `quartz relay` 34.6 ms (150), later `zzqxj` 23.9 ms (150), later `e` 46.8 ms (300), later `quartz relay --available` 34.5 ms (300), later `e --available` 113.4 ms (150), later `list` 100.2 ms, first `quartz relay` 119.4 ms, changed `quartz relay` 88.4 ms, and changed `e` 142.0 ms. The one run of `e --available` with nothing cached took 15,601.7 ms

## Common Patterns

**Async Testing:**

```typescript
test("concurrent writes serialize cleanly (NFR-1 -- write-file-atomic queue)", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "aj-"));
  try {
    const candidates = [{ i: 1 }, { i: 2 }, { i: 3 }, { i: 4 }, { i: 5 }];
    await Promise.all(candidates.map((c) => atomicWriteJson(file, c)));
    // assert final state is exactly one complete candidate, never a torn write
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
```

**Error Testing:**
- Two routes force a specific failure mode through an injected seam: the fakes' per-operation `*Error?: Error` option fields (see Mocking above), or a `strong-mock` expectation stubbed to reject. Either way the test then asserts the caller's typed error class and its structured fields (`instanceof`, never message-substring matching — mirrors the production discrimination convention in CONVENTIONS.md)

---

*Testing analysis: 2026-12-28*
