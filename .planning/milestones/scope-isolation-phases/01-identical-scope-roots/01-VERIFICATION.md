---
phase: 01-identical-scope-roots
verified: 2026-12-19T20:20:00Z
status: human_needed
score: 5/5 must-haves verified
covered_files:
  - ".planning/PROJECT.md"
  - ".planning/phases/01-identical-scope-roots/01-01-PLAN.md"
  - ".planning/phases/01-identical-scope-roots/01-01-SUMMARY.md"
  - ".planning/phases/01-identical-scope-roots/01-02-PLAN.md"
  - ".planning/phases/01-identical-scope-roots/01-02-SUMMARY.md"
  - ".planning/phases/01-identical-scope-roots/01-03-PLAN.md"
  - ".planning/phases/01-identical-scope-roots/01-03-SUMMARY.md"
  - ".planning/phases/01-identical-scope-roots/01-04-PLAN.md"
  - ".planning/phases/01-identical-scope-roots/01-04-SUMMARY.md"
  - ".planning/phases/01-identical-scope-roots/01-05-PLAN.md"
  - ".planning/phases/01-identical-scope-roots/01-05-SUMMARY.md"
  - ".planning/phases/01-identical-scope-roots/01-06-PLAN.md"
  - ".planning/phases/01-identical-scope-roots/01-06-SUMMARY.md"
  - ".planning/phases/01-identical-scope-roots/01-07-PLAN.md"
  - ".planning/phases/01-identical-scope-roots/01-07-SUMMARY.md"
  - ".planning/phases/01-identical-scope-roots/01-08-PLAN.md"
  - ".planning/phases/01-identical-scope-roots/01-08-SUMMARY.md"
  - "README.es.md"
  - "README.md"
  - "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/tools.ts"
  - "extensions/pi-claude-marketplace/edge/register.ts"
  - "extensions/pi-claude-marketplace/edge/router.ts"
  - "extensions/pi-claude-marketplace/edge/scope-roots-gate.ts"
  - "extensions/pi-claude-marketplace/index.ts"
  - "extensions/pi-claude-marketplace/orchestrators/edge-deps.ts"
  - "extensions/pi-claude-marketplace/orchestrators/marketplace/background-pass.ts"
  - "extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/reset.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts"
  - "extensions/pi-claude-marketplace/orchestrators/scope-roots.ts"
  - "extensions/pi-claude-marketplace/persistence/scope-roots.ts"
  - "extensions/pi-claude-marketplace/platform/directory-identity.ts"
  - "features/plugin/scope-roots.feature"
  - "features/plugin/shared-scope-roots-invocation.feature"
  - "features/plugin/shared-scope-roots-load.feature"
  - "features/plugin/shared-scope-roots.feature"
covered_digest: "v4:sha256:68584479bfa7c4e28bb41a33d7e50ccf27803cff6105e6eb422ef1dcb36eec32"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 5/5
  gaps_closed: []
  gaps_remaining: []
  regressions: []
human_verification:
  - test: "Run test/platform/directory-identity.test.ts and test/persistence/scope-roots.test.ts, then the symbolic-link scenarios of features/plugin/scope-roots.feature, on macOS and on Windows. Also compare a missing .pi folder spelled in two letter cases."
    expected: "Existing folders compare by device and inode and read as shared, whatever their letter case. Two missing folders compare by the device and inode of their nearest existing parents plus the missing part of each path, so two letter-case spellings of the missing part read as distinct until the folder exists. That is a known limit (the header of platform/directory-identity.ts, 01-04 flagged assumption, 01-VALIDATION.md manual row)."
    why_human: "This Linux host cannot exercise case folding or other file systems."
audit_acknowledged:
  milestone: scope-isolation
  at: 2026-12-19
  status: human_needed
---

# Phase 1: Identical Scope Roots Verification Report

**Phase Goal:** Users can recognize a shared installation store and manage plugins without changing the other scope's data.
**Verified:** 2026-12-19T20:20:00Z
**Status:** human_needed
**Re-verification:** Yes. The earlier report (2026-12-18, commit 635c11fa) went stale because phase 2 changed files it covers.

The SUMMARY claims were not trusted. The diff from 635c11fa to HEAD was read for every covered file that moved: `index.ts`, `orchestrators/reconcile/load.ts`, `orchestrators/reset/reset.ts`, `orchestrators/reset/sweep.ts`, `persistence/scope-roots.ts`, `platform/directory-identity.ts`, `AGENTS.md`, `README.md` and `README.es.md`. No other covered source file or feature file changed. The full `npm run check` was not rerun, as instructed (it passed on 68495726, and later commits are planning records).

## What phase 2 changed in the covered files

| File | Change | Effect on phase 1 truths |
|------|--------|--------------------------|
| `platform/directory-identity.ts` | `sameDirectory` is private. A missing folder now carries the device and inode of its nearest existing parent and its missing `tail`. Two missing folders are one when those numbers and the tails match. Equal real paths also count as one while either folder is missing. `directoryRelation` (new) compares a user and a project folder and never throws. A folder that appears during the check is resolved once more, and a second miss is `uncertain` ("changed during the check"). | The four link spellings still resolve to `shared` or `uncertain`. The home-folder case stays `distinct`: `<home>/.pi/agent` against `<home>/.pi` has different tails or different paths. The old rule (one canonical path) is a subset of the new one, so no case that read as shared can read as distinct, except where the parents' numbers differ and the paths differ too, which is the case that is two folders. |
| `persistence/scope-roots.ts` | `scopeRootsRelation` calls `directoryRelation` and keeps the labels `user scope root` and `project scope root`. It still resolves each root with `path.resolve` first and never throws. | Same contract. `ScopeRootsRelation` is now an alias of `DirectoryRelation`. |
| `orchestrators/reset/sweep.ts` | `recheckScopeRoots` is still the first statement of `sweepLocked` (after the lock, before any read) and of `sweepWithoutRoot`. `ScopeRootsChangedError` still becomes one failed row and `roots-changed`. New steps run after the recheck: `requireWorkflowKeep`, the leftover workflow names, and `readOtherScopeClaims`. `SweepResult.swept` gained `keptWorkflows`. | The ISO-05 refusal is unchanged and still runs before any write. The workflow steps are phase 2. |
| `orchestrators/reset/reset.ts` | `swept.some(result.kind === "roots-changed")` at line 342 still skips every rebuild. The rows now read `result.view` and `result.keptWorkflows`. The rebuild passes `readWorkflowClaims`. | No rebuild after `roots-changed`, as before. |
| `orchestrators/reconcile/load.ts` | New required option `workflowDirs` and `warnWorkflowFolderShared`. It runs only after the `scopeRoots.kind !== "distinct"` early return and after the subagent-child return. | The shared-roots path still warns once, reads the user scope, writes nothing, and never reaches the new warning. |
| `index.ts` | Computes `workflowDirs` once per `resources_discover` through `loadWorkflowDirs` (a throw reads as `uncertain`) and passes it to the load. The one `scopeRoots` relation, `projectLoads` and discovery are untouched. | No change to the single-relation rule. |
| `AGENTS.md`, `README.md`, `README.es.md` | One paragraph on the shared workflow folder, plus the D-SI-02 amendments to Containment and Scope model. | The D-SI-01 text and the recovery guidance of phase 1 are intact. |

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | When the agent directory and project `.pi` coincide, the user can identify the overlap and sees at most one installation for the same record. | VERIFIED | `persistence/scope-roots.ts` still compares both roots by device and inode through `directoryRelation`, never by a string prefix. `edge/scope-roots-gate.ts` (unchanged) sends one `scope-roots-shared` warning and runs a read-only command with the user-only view. `shared-scope-roots.feature` passes (list, info, search, pending, autoapply, marketplace list and info). `tools.ts` and `orchestrators/edge-deps.ts` are unchanged. |
| 2 | Scoped plugin and marketplace operations preserve the other scope's configuration, records, artifacts and plugin data. The same protection applies through symlinks, including a linked parent before `.pi` exists. | VERIFIED | The gate is unchanged: default deny, with `uncertain` refused like `shared`. `scope-roots.feature` passes for the agent folder linked to `.pi`, `.pi` linked to the agent folder, the linked parent before the folder exists, and the dangling `.pi` link (with its repeat). The linked-parent spelling now resolves through the new missing-folder rule: both roots walk up to the same existing parent inode with the tail `.pi`, so they read as `shared`. A real Pi confirmed it (see Behavioral Spot-Checks). |
| 3 | In trusted and untrusted projects, loading Pi, applying configuration and automatic updates respect the same protections and process a shared store at most once per operation. | VERIFIED | `load.ts:407` still returns after the one warning and the user-only read, before autoapply and the MCP hold-back. The new workflow-folder warning sits after that return. `index.ts` still derives `projectLoads` and discovery from the one relation. `background-pass.ts`, `agent-grants-step.ts`, `option-withhold.ts` and `event-router.ts` are unchanged. `shared-scope-roots-load.feature` and `shared-scope-roots-invocation.feature` pass. |
| 4 | With ambiguous ownership, scoped and unscoped reset preserve existing data and give the user a safe way to recover and retry. | VERIFIED | The gate refuses `plugin reset` first. `sweepScope` still rechecks the roots under the scope lock and before an unlocked sweep, before any read or write, and `sweepThenRebuild` rebuilds no scope after `roots-changed` (`reset.ts:342`). The refusal text and both READMEs still name the way out. Scenarios show a repeated refused reset changes nothing, and that after Pi restarts with its own agent folder a refused uninstall and `reset --scope project` run and move no record. The race between two sweeps is now driven with the real code (see Behavioral Spot-Checks and the dropped human item). |
| 5 | With distinct roots, users can list, update and remove two installations of the same plugin independently, including a skills-only plugin at home. | VERIFIED (note) | The home-folder scenarios still pass. The new rule keeps `<home>/.pi/agent` and `<home>/.pi` apart in all three states (both exist, only `.pi` exists, neither exists), since the tails or the real paths differ. The gate dispatches unchanged when the relation is `distinct`. Coverage note kept from the earlier report: no scenario runs `update` with distinct roots, and phase 1 did not change that path. |

**Score:** 5/5 truths verified, 0 present but behavior-unverified. No truth is behavior-dependent without a passing test: the gate, the recheck, the single relation and the no-rebuild rule each have unit tests and scenarios that pass.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `platform/directory-identity.ts` | `directoryIdentity`, `directoryRelation` | VERIFIED | Device and inode compare; a missing folder carries its nearest existing parent's numbers and its tail; `uncertain` for a dangling link, a loop, an unreadable path, a relative path, or a folder that keeps changing during the check. Unit tests cover the missing-folder pairs, the two-mount case and two devices with one inode number. |
| `persistence/scope-roots.ts` | `scopeRootsRelation` | VERIFIED | Delegates to `directoryRelation`; never throws; resolves each root with `path.resolve` first. |
| `orchestrators/scope-roots.ts`, `edge/scope-roots-gate.ts` | probe, gate | VERIFIED | Unchanged since the earlier report. |
| `orchestrators/reset/sweep.ts`, `reset.ts` | recheck under the lock; no rebuild after `roots-changed` | VERIFIED | Recheck precedes the workflow-claims read and the first write. |
| `features/plugin/*scope-roots*.feature` (4 files) | scenarios that fail without the change | VERIFIED | 53 scenarios pass in the adapter profile. |
| `PROJECT.md` (D-SI-01), `AGENTS.md`, `README.md`, `README.es.md` | decision, guidance | VERIFIED | The D-SI-01 row now states the missing-folder rule (nearest existing parents with one device and inode, equal missing parts) and matches the code. Both READMEs keep the phase 1 paragraph and add the phase 2 paragraph after it. |

### Key Link Verification

| From | To | Status | Details |
|------|----|--------|---------|
| `edge/register.ts` | `scope-roots-gate.ts` | WIRED | Unchanged. |
| `index.ts` | `orchestrators/scope-roots.ts` | WIRED | One relation per `resources_discover` feeds the load, hooks, discovery and options. `workflowDirs` is a second, separate relation for the workflow folders only. |
| `reset/sweep.ts` | `persistence/scope-roots.ts` | WIRED | The default `relate` of the recheck. |
| `reset/reset.ts` | `sweep.ts` result | WIRED | `roots-changed` blocks the rebuild. |
| Event-time readers | `projectScopeLoads` | WIRED | Files unchanged. |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Identity, relation, probe, gate, reset, sweep, load, event router and entry unit tests | `node --import scripts/isolated-pi-home.mjs --test` on `test/platform/directory-identity.test.ts`, `test/persistence/scope-roots.test.ts`, `test/orchestrators/scope-roots.test.ts`, `test/edge/scope-roots-gate.test.ts`, `test/orchestrators/reset/{reset,sweep}.test.ts`, `test/orchestrators/reconcile/load.test.ts`, `test/bridges/hooks/event-router.test.ts`, `test/index.test.ts` | 669 pass, 0 fail | PASS |
| Cucumber scenarios for the shared store, spellings, load and invocation (adapter profile) | `node scripts/cucumber.mjs --profile adapter` on the 4 feature files | 53 scenarios, 747 steps, all passed | PASS |
| Real released Pi (`@earendil-works/pi-coding-agent` 1.9.1 from `node_modules`), agent folder at a missing `.pi` under a linked parent | Scratch driver `/tmp/claude-1000/s/019548235371/scratchpad/drv/run.mjs dangling`, described below | Pi started; load sent `scope-roots-shared`; the write refused with `scope-roots-refused`, relation `shared`; nothing of the extension was written | PASS |
| Same driver with Pi's own agent folder (control) | `run.mjs control` | `marketplace add` ran and recorded `fixtures` in the user scope; the project folder stayed empty | PASS |
| Reset race: real `sweepScope` for both scopes, relation `distinct` on the first recheck and `shared` on the second | Scratch copy of `test/orchestrators/reset/reset.test.ts` with one added test, run from the scratchpad (no repository file changed) | The project sweep ran; the user sweep returned `roots-changed` with one `state.json` `unreadable` row naming "became one store while the reset ran"; no scope was rebuilt; the relation was asked twice. All 31 tests of the copy passed. | PASS |

**The real-Pi run.** Everything lived in a fresh folder under the scratchpad: `sandbox-dangling-1797711355933` with `home/` and `project/`, and `home/project-link` a symbolic link to `project/`. The driver spawned `node <repo>/node_modules/@earendil-works/pi-coding-agent/dist/cli.js --mode rpc --offline --no-session --extension <repo>/extensions/pi-claude-marketplace/index.ts`, with `cwd` the project folder and a complete environment of `PATH=/usr/bin:/bin`, `HOME=<sandbox>/home`, `PI_CODING_AGENT_DIR=<sandbox>/home/project-link/.pi` (which did not exist) and `PI_OFFLINE=1`. No model was called and nothing was logged in to. After 6 seconds it wrote `{"id":"w1","type":"prompt","message":"/claude:plugin marketplace add <sandbox>/home/marketplaces/fixtures"}` to stdin. The output:

```text
{"type":"entry_appended","entry":{"type":"custom","customType":"claude-plugin","data":{"schemaVersion":1,"origin":{"kind":"load"},"severity":"warning","needsReload":false,"kind":"scope-roots-shared","relation":"shared"}, ...}}
{"type":"entry_appended","entry":{"type":"custom","customType":"claude-plugin","data":{"schemaVersion":1,"origin":{"kind":"command","commandId":"marketplace add", ...},"severity":"error","needsReload":false,"kind":"scope-roots-refused","relation":"shared"}, ...}}
{"id":"w1","type":"response","command":"prompt","success":true,"data":{"disposition":"handled"}}
```

Pi exited 0 when stdin closed. Afterwards `project/.pi` held only `auth.json` and `models-store.json`, which Pi itself wrote into its agent folder. The extension wrote no `pi-claude-marketplace` folder, no config and no state there. The control run (`PI_CODING_AGENT_DIR=<sandbox>/home/.pi-agent-own`, an existing folder) answered the same command with a `cascade` of kind `marketplace add`, `fixtures` `added`, scope `user`, and left `project/` empty.

All runs used a sandbox home or the harness's hermetic home. The real `~/.pi/agent` was not touched. The sandboxes and the scratch test stay in the scratchpad.

### Probe Execution

None declared. Step skipped.

### Requirements Coverage

| Requirement | Source Plan | Status | Evidence |
|-------------|-------------|--------|----------|
| ISO-01 | 01-01, 01-02, 01-03, 01-07, 01-08 | SATISFIED | Truth 1. |
| ISO-02 | 01-04 | SATISFIED | Truth 2: four link spellings refuse, and the linked parent was shown on a real Pi. The case-folding limit is the one human item. |
| ISO-03 | 01-01, 01-02 | SATISFIED | Truth 2: the gate refuses before any write, under either trust decision. |
| ISO-04 | 01-05, 01-07 | SATISFIED | Truth 3. |
| ISO-05 | 01-02, 01-06, 01-08 | SATISFIED | Truth 4. |
| ISO-06 | 01-04 | SATISFIED | Truth 5: the home-folder controls. |

All six IDs in the plans match `REQUIREMENTS.md`, which maps ISO-01 to ISO-06 to phase 1 only (all checked). No orphaned requirement.

### Anti-Patterns Found

No `TBD`, `FIXME` or `XXX` marker in the changed covered files. The one `fallow-ignore-next-line unused-export` in `index.ts:142` is the accepted default-export kind. No stub or hollow wiring was found. Open review findings stay Info, per `01-REVIEW-DISPOSITION.md`:

| Finding | Note |
|---------|------|
| IN-07 | A relative agent folder that starts with `..` passes the gate, then fails inside install with the D-RUT-02 containment error. The ledger fails clean. |
| IN-08 | `sweepThenRebuild` keeps sweeping the next scope after a `roots-changed` refusal, and rebuilds none. The window is tiny, and the run reports what it removed. |
| Test gap | No committed test composes the real `sweepScope` of two scopes with a relation that changes between them. The committed tests cover each half: `sweep.test.ts` drives the real recheck with a relation stub, and `reset.test.ts` drives the reset with a stubbed sweep that returns `roots-changed` after a swept project. A scratch composition of both passed in this run. A committed test would keep that proof. |

### Human Verification Required

1. **Case folding and other file systems (macOS and Windows).** Run the identity and relation unit tests and the symbolic-link scenarios on each host. Existing folders compare by device and inode. Two missing folders compare by the numbers of their nearest existing parents plus the missing part of each path, since commit 9e74882c, so two letter-case spellings of the missing part, such as `.pi` and `.PI`, read as distinct until the folder exists. This host cannot test it.

The two other items of the earlier report are closed:

- **Pi with a dangling agent folder.** Settled here with a released Pi. The evidence is in Behavioral Spot-Checks above: Pi started with `PI_CODING_AGENT_DIR` under a linked parent whose `.pi` did not exist, the load warned once, and the write command refused with relation `shared`. The fallback of 01-04 Task 2 is not needed. The cucumber scenario of the same spelling passes against the same Pi.
- **Reset recheck race (WR-02).** The race sits between two sweeps of one command, and its only seam is the relation each sweep reads. That seam is driven here with the real `sweepScope` for both scopes and a relation that is `distinct` for the first sweep and `shared` for the second: one failed row, no rebuild, and the project sweep's work reported. Relinking a folder inside the window cannot be done by a harness step, and the recheck reads the relation and nothing else, so the injected relation is the right level of evidence. Dropped as a human item. The earlier text said the race was covered by unit tests only; the committed tests cover the halves, and the follow-up above would commit the whole.

### Gaps Summary

No gap blocks the phase goal. Phase 2's edits to the covered files kept every phase 1 truth: the missing-folder rule is a superset of the old one and keeps the home-folder roots apart, the reset recheck still runs before any read or write, the load's shared-roots branch returns before the new workflow warning, and the 669 unit tests and 53 scenarios of this run pass. The status is `human_needed` only because of the case-folding check, which needs macOS and Windows. Follow-ups worth queuing: a `BACKLOG.md` entry for the leading-`..` agent folder (IN-07), an early stop in the reset sweep loop on `roots-changed` (IN-08), a unit test that composes the two real sweeps, and a scenario for `update` with distinct roots.

---

_Verified: 2026-12-19T20:20:00Z_
_Verifier: Claude (gsd-verifier)_
