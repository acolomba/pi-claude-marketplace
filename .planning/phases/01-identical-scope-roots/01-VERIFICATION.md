---
phase: 01-identical-scope-roots
verified: 2026-12-18T23:10:00Z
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
  - "AGENTS.md"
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
covered_digest: "v4:sha256:b72ebd223e618ae0e29033b8625319b8d8d4a09d2ac4fb0eb82b83658f2fde01"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Run test/platform/directory-identity.test.ts and test/persistence/scope-roots.test.ts, then the symbolic-link scenarios of features/plugin/scope-roots.feature, on macOS and on Windows. Also compare a missing .pi folder spelled in two letter cases."
    expected: "Existing folders compare by device and inode and read as shared. Two letter-case spellings of one missing folder are a known limit: they compare as distinct (01-04 flagged assumption, 01-VALIDATION.md manual row)."
    why_human: "This Linux host cannot exercise case folding or other file systems."
  - test: "Start a real Pi with PI_CODING_AGENT_DIR set to a path under a linked parent, where the agent folder does not exist yet, so that the path resolves to this project's .pi folder."
    expected: "Pi starts, and the next write command refuses with scope-roots-refused (relation shared). If Pi refuses to start, the harness fallback of 01-04 Task 2 applies and nothing else changes."
    why_human: "The harness cannot show how a released Pi treats a dangling agent folder (RESEARCH A5)."
  - test: "Review the reset recheck fix (WR-02, commit 284a7769). Make the roots shared between two sweeps of one bare reset, for example by relinking .pi while the project sweep runs."
    expected: "The refused scope reports one failed row, no scope is rebuilt, and scopes already swept report what they removed. The fix report asks for human verification, because no harness step can act inside that window."
    why_human: "The race is between two sweeps of one command. It is covered by unit tests only (test/orchestrators/reset/reset.test.ts and sweep.test.ts)."
---

# Phase 1: Identical Scope Roots Verification Report

**Phase Goal:** Users can recognize a shared installation store and manage plugins without changing the other scope's data.
**Verified:** 2026-12-18T23:10:00Z
**Status:** human_needed
**Re-verification:** No, initial verification

The SUMMARY claims were not trusted. Each truth below was checked against the source and against a test run in this verification. The full `npm run check` was not rerun, as instructed.

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | When the agent directory and project `.pi` coincide, the user can identify the overlap and sees at most one installation for the same record. | VERIFIED | `persistence/scope-roots.ts` compares both roots by device and inode (`platform/directory-identity.ts`), never by string prefix. `edge/scope-roots-gate.ts` sends one `scope-roots-shared` warning for a read-only command and runs it with the user-only view. Cucumber `shared-scope-roots.feature` has scenarios for list, info, search, pending, autoapply, marketplace list and marketplace info. Each shows the record once under `[user]` with one warning. All pass. `tools.ts` and `orchestrators/edge-deps.ts` give the model tools and completion the same user-only read. |
| 2 | Scoped plugin and marketplace operations preserve the other scope's configuration, records, artifacts and plugin data. The same protection applies through symlinks, including a linked parent before `.pi` exists. | VERIFIED | The gate refuses every command that is not on the read-only or ungated list (default deny), for both scopes, before any handler runs, with one `scope-roots-refused` outcome. A dangling link, a loop or a failed read gives `uncertain`, which refuses too. `features/plugin/scope-roots.feature` covers four spellings: agent folder linked to `.pi`, `.pi` linked to the agent folder, a linked parent before the folder exists, and a dangling `.pi` link. Each refuses and changes nothing, and the dangling-link scenario repeats once. All pass. |
| 3 | In trusted and untrusted projects, loading Pi, applying configuration and automatic updates respect the same protections and process a shared store at most once per operation. | VERIFIED | `load.ts:354` warns once, reads the user scope only, and returns before autoapply and the MCP hold-back. `index.ts` sets `projectLoads` and discovery from the same one relation. `background-pass.ts`, `agent-grants-step.ts` and `option-withhold.ts` return early unless `scopeRootsDistinct`. Every event-time reader uses `projectScopeLoads`. WR-03's factory hydrate in `bridges/hooks/event-router.ts` skips the project label unless the roots are distinct. `shared-scope-roots-load.feature` has scenarios for trusted and untrusted projects, discovery and the background pass. `shared-scope-roots-invocation.feature` covers skill and command invocation. All pass. |
| 4 | With ambiguous ownership, scoped and unscoped reset preserve existing data and give the user a safe way to recover and retry. | VERIFIED | The gate treats `plugin reset` as a writing route and refuses it first, before the generation gate. `sweepScope` rechecks the roots under the scope lock and before an unlocked sweep, and throws `ScopeRootsChangedError`. The fix commit 284a7769 makes the sweep return `roots-changed`, so `sweepThenRebuild` rebuilds no scope. The refusal text names the way out (point `PI_CODING_AGENT_DIR` outside `.pi`, or start Pi from another folder), and the README and README.es carry the same guidance. Scenarios show that a repeated refused reset changes nothing, and that after Pi restarts with its own agent folder both a refused uninstall and `reset --scope project` run and move no record. The race between the two sweeps is unit-tested only (see human item 3). |
| 5 | With distinct roots, users can list, update and remove two installations of the same plugin independently, including a skills-only plugin at home. | VERIFIED (note) | The home-folder scenarios (`<home>/.pi` holding `agent/`) list both installations with no warning, and uninstalling the project one keeps the user one. The gate dispatches every command unchanged when the relation is `distinct`, and the nested roots compare as distinct (`sameDirectory` unit test). No scenario runs `update` with distinct roots. The update path was not changed by this phase, so this is a coverage note, not a gap. |

**Score:** 5/5 truths verified, 0 present but behavior-unverified.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `platform/directory-identity.ts` | `directoryIdentity`, `sameDirectory` | VERIFIED | 114 lines; dev and inode compare; missing leaf resolves through the nearest existing parent; `uncertain` for a dangling link, a loop, an unreadable path or a relative path. |
| `persistence/scope-roots.ts` | `scopeRootsRelation` | VERIFIED | Never throws. Resolves each root with `path.resolve` first (WR-01). |
| `orchestrators/scope-roots.ts` | `scopeRootsProbe`, `scopeRootsDistinct`, `projectScopeLoads` | VERIFIED | Used by the gate, the tools, `index.ts`, the background pass, the grants step, the hold-back, and every event-time reader. |
| `edge/scope-roots-gate.ts` | `runThroughScopeRootsGate`, `generationProbeFor` | VERIFIED | Wired in `edge/register.ts` around the generation gate. Default deny. A throwing probe reads `uncertain`. |
| `orchestrators/reset/sweep.ts`, `reset.ts` | recheck under the lock; no rebuild after `roots-changed` | VERIFIED | `recheckScopeRoots` throws `ScopeRootsChangedError` (`shared/errors.ts:1838`). Unit tests pass. |
| `features/plugin/*scope-roots*.feature` (4 files) | scenarios that fail without the change | VERIFIED | 53 scenarios pass in the adapter profile. |
| `PROJECT.md`, `AGENTS.md`, `README.md`, `README.es.md`, `BACKLOG.md` | D-SI-01, guidance, NESTEDROOT-01 | VERIFIED | D-SI-01 appears in `PROJECT.md` (4) and `AGENTS.md` (2). Both READMEs carry the paragraph and no version, count or path. `NESTEDROOT-01` is at `BACKLOG.md:5706`. `CHANGELOG.md` is untouched, as the plan required. |

### Key Link Verification

| From | To | Status | Details |
|------|----|--------|---------|
| `edge/register.ts` | `scope-roots-gate.ts` | WIRED | `runThroughScopeRootsGate` wraps the generation gate. Its view reaches `routeClaudePlugin`. |
| `edge/scope-roots-gate.ts` | `orchestrators/scope-roots.ts` | WIRED | The default probe. |
| `index.ts` | `orchestrators/scope-roots.ts` | WIRED | One relation per `resources_discover` feeds the load, hooks, discovery and options. |
| `event-router.ts` | `persistence/scope-roots.ts` | WIRED | The `session_start` hydrate and the factory hydrate (WR-03) both ask the relation. |
| `reset/sweep.ts` | `persistence/scope-roots.ts` | WIRED | The default `relate` of the recheck. |
| `skill-aliases.ts`, `typed-expansion.ts`, `command-tool.ts`, `command-invocation.ts`, `skill-read.ts`, `builtin-registration-step.ts` | `projectScopeLoads` | WIRED | Each replaces the bare trust answer. |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Identity, relation, probe, gate, sweep, reset, event router, sandbox unit tests | `node --import scripts/isolated-pi-home.mjs --test` on the 8 owning test files | 530 pass, 0 fail | PASS |
| Cucumber scenarios for the shared store, spellings, load and invocation (adapter profile) | `test:cucumber:profile -- --profile adapter` on the 4 feature files | 53 scenarios, 747 steps, all passed | PASS |

All runs used the harness's hermetic home. The real `~/.pi/agent` was not touched.

### Probe Execution

None declared. Step skipped.

### Requirements Coverage

| Requirement | Source Plan | Status | Evidence |
|-------------|-------------|--------|----------|
| ISO-01 | 01-01, 01-02, 01-03, 01-07, 01-08 | SATISFIED | Truth 1. |
| ISO-02 | 01-04 | SATISFIED | Truth 2: four link spellings refuse. The case-folding limit is a human item. |
| ISO-03 | 01-01, 01-02 | SATISFIED | Truth 2: the gate refuses before any write, under either trust decision. |
| ISO-04 | 01-05, 01-07 | SATISFIED | Truth 3. |
| ISO-05 | 01-02, 01-06, 01-08 | SATISFIED | Truth 4. |
| ISO-06 | 01-04 | SATISFIED | Truth 5: the home-folder controls. |

All six IDs in the plans match `REQUIREMENTS.md`, which maps ISO-01 to ISO-06 to Phase 1 only. No orphaned requirement.

### Anti-Patterns Found

No `TBD`, `FIXME` or `XXX` marker and no `fallow-ignore` marker appears in the 105 source, test and feature files that the phase changed. No stub or hollow wiring was found.

Open review findings (all Info, per `01-REVIEW-DISPOSITION.md`; none blocks the goal):

| Finding | Note |
|---------|------|
| IN-07 | A relative agent folder that starts with `..` passes the gate, then fails inside install with the D-RUT-02 containment error. The ledger fails clean. `PROJECT.md` reads as if relative paths are fully supported. The backlog entry the fix report asked for is missing. |
| IN-08 | `sweepThenRebuild` keeps sweeping the next scope after a `roots-changed` refusal. A relation that flips back to `distinct` inside that window would sweep a scope that is not rebuilt. The window is tiny, and the run reports what it removed. |
| IN-01 to IN-06 | Documentation and simplification notes. |

### Human Verification Required

1. **Case folding and other file systems (macOS and Windows).** Run the identity and relation unit tests and the symbolic-link scenarios on each host. Existing folders compare by device and inode. Two letter-case spellings of one missing folder are a known limit and compare as distinct. This host cannot test it.
2. **Pi with a dangling agent folder.** Start a real Pi with `PI_CODING_AGENT_DIR` under a linked parent that does not exist yet. Expect a start, then a refusal of the next write command. If Pi refuses to start, the 01-04 fallback applies.
3. **Reset recheck race (WR-02).** Make the roots shared between two sweeps of a bare reset. Expect one failed row for the refused scope, no rebuild, and a report of what the earlier sweeps removed.

### Gaps Summary

No gap blocks the phase goal. All five success criteria are met by code that exists, is wired, and is exercised by passing unit tests and cucumber scenarios (530 unit tests and 53 scenarios in this run). The status is `human_needed` only because of the three checks above, which cannot run on this host. Two follow-ups are worth queuing: a `BACKLOG.md` entry for the leading-`..` agent folder (IN-07), and an early `break` in the reset sweep loop on `roots-changed` (IN-08). A scenario for `update` with distinct roots would also close the coverage note on criterion 5.

---

_Verified: 2026-12-18T23:10:00Z_
_Verifier: Claude (gsd-verifier)_
